import { and, asc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import { user } from '../auth/auth.schema';
import { boughtServer } from '../bought-servers/bought-server.schema';
import { cloudAccount } from '../cloud-accounts/cloud-account.schema';
import type { DrizzleDB } from '../db/drizzle.module';
import { deployment } from '../deployments/deployment.schema';
import { serviceScope } from '../deployments/service-scope';
import { domain } from '../domains/domain.schema';
import { hasGeneratedHostShape } from '../domains/generated-host';
import { environment } from '../environments/environment.schema';
import { notification } from '../notifications/notification.schema';
import { invitation, member } from '../organizations/organizations.schema';
import { project } from '../projects/project.schema';
import { server } from '../servers/server.schema';
import { webServerSettings } from '../settings/settings.schema';

/**
 * When each **Getting started checklist** step is done, read from the
 * Organization's own rows (spec #205, "When a step is done"). Never ticked by
 * hand and never stored, so a step done anywhere (the console, the CLI, an
 * Agent) ticks the same way.
 *
 * Plain functions, one per step, because each is one `exists` read (or a
 * fact the service already holds) and none needs anything injected.
 */

/** The Hosted steps, in the order the checklist shows them. */
export const HOSTED_STEP_IDS = [
  'server',
  'deploy',
  'domain',
  'invite',
  'alerts',
] as const;

/**
 * The Self-hosted steps, in order: the Hosted five, with the console domain
 * and email after Deploy, and the optional second Server last. Which of them
 * is optional is the console's to draw; every one is read the same way.
 */
export const SELF_HOSTED_STEP_IDS = [
  'server',
  'deploy',
  'console-domain',
  'email',
  'domain',
  'invite',
  'alerts',
  'second-server',
] as const;

export type StepId = (typeof SELF_HOSTED_STEP_IDS)[number];

/**
 * The Self-hosted steps about the Instance itself rather than the
 * Organization: answered only to a caller who holds the Instance's
 * authority (ADR-0013, ADR-0077), the one person who can act on them. An
 * Owner of a second Organization neither can nor should learn them.
 */
export const INSTANCE_STEP_IDS: readonly StepId[] = ['console-domain', 'email'];

/** What every step's rule is read from. */
export interface StepFacts {
  db: DrizzleDB;
  organizationId: string;
  isHosted: boolean;
  /**
   * Whether this Instance can send email (`canSendMail`): a yes or no, never
   * the settings, which stay install configuration.
   */
  canSendMail: boolean;
}

const any = async (rows: Promise<unknown[]>) => (await rows).length > 0;

/**
 * Whether the Organization has a Server it can deploy onto: any deploy
 * Server it added, and a **Bought Server** only once Ready
 * (`server-readiness.ts` holds a deploy to one back until then), or while a
 * Ready one is `changing` size, which it comes back from Ready. A build
 * Server is not one. `also` narrows which Servers count.
 */
function hasDeployServer(db: DrizzleDB, organizationId: string, also?: SQL) {
  return any(
    db
      .select({ serverId: server.serverId })
      .from(server)
      .leftJoin(boughtServer, eq(boughtServer.serverId, server.serverId))
      .where(
        and(
          eq(server.organizationId, organizationId),
          eq(server.serverType, 'deploy'),
          or(
            isNull(boughtServer.id),
            inArray(boughtServer.stage, ['ready', 'changing']),
          ),
          also,
        ),
      )
      .limit(1),
  );
}

/**
 * Get a Server: a Server the Organization can deploy onto. On a Self-hosted
 * instance the platform host is one from the first sign-in (an absent
 * `serverId` deploys there, ADR-0053's Self-hosted rule), so it is always
 * done; the console shows the Same-machine warning beside it. The Hosted
 * instance refuses the platform host, so there a Server counts, or a Cloud
 * account: a Deploy target as `cloudgate deploy --new-project` takes one,
 * so an Organization that deploys only to its cloud finishes the checklist.
 */
export async function hasServer({ db, organizationId, isHosted }: StepFacts) {
  if (!isHosted) return true;
  if (await hasDeployServer(db, organizationId)) return true;
  return any(
    db
      .select({ cloudAccountId: cloudAccount.cloudAccountId })
      .from(cloudAccount)
      .where(eq(cloudAccount.organizationId, organizationId))
      .limit(1),
  );
}

/**
 * Add a second Server: a Server the Same-machine warning does not apply to,
 * so a Service can live apart from Cloudgate's own machine. `sameMachine` is
 * the warning's own answer, stored on the row when its address is saved.
 */
export function hasSecondServer({ db, organizationId }: StepFacts) {
  return hasDeployServer(db, organizationId, eq(server.sameMachine, false));
}

/**
 * Set the console domain and HTTPS: the Instance has a console domain, and
 * serves it with HTTPS. Instance-wide, so every Organization reads the same
 * answer. The first row is the singleton, as `getWebServerSettings` reads it.
 */
export async function hasConsoleDomain({ db }: StepFacts) {
  const [settings] = await db
    .select({ host: webServerSettings.host, https: webServerSettings.https })
    .from(webServerSettings)
    .orderBy(asc(webServerSettings.createdAt))
    .limit(1);
  return Boolean(settings?.host) && settings.https;
}

/** Set up email: `MAIL_PROVIDER` is set, read once by the service. */
export function hasEmail({ canSendMail }: StepFacts) {
  return Promise.resolve(canSendMail);
}

/**
 * Deploy your first app: one of its Services has a Deployment that
 * succeeded. Only a record a Service owns itself counts; a backup or a
 * schedule run that succeeded deployed nothing.
 */
export function hasDeployed({ db, organizationId }: StepFacts) {
  // Every Service as one relation, scoped through environment → project.
  const service = serviceScope(db);
  return any(
    db
      .select({ deploymentId: deployment.deploymentId })
      .from(deployment)
      .innerJoin(
        service,
        eq(
          service.serviceId,
          sql`coalesce(${deployment.applicationId}, ${deployment.composeId}, ${deployment.postgresId}, ${deployment.mysqlId}, ${deployment.bucketId}, ${deployment.redisId})`,
        ),
      )
      .innerJoin(
        environment,
        eq(environment.environmentId, service.environmentId),
      )
      .innerJoin(project, eq(project.projectId, environment.projectId))
      .where(
        and(
          eq(project.organizationId, organizationId),
          eq(deployment.status, 'done'),
        ),
      )
      .limit(1),
  );
}

/**
 * Add your own domain: one of its Services has a Domain that is not a
 * generated host. "Generated" is the host's shape alone
 * ({@link hasGeneratedHostShape}), not its Service's appName: a Template
 * setup names its hosts after the Template, so an appName rule took a
 * Template's generated host for one of the person's own. Read in two parts
 * because that shape is one rule in TypeScript rather than a second copy
 * of it in SQL.
 */
export async function hasOwnDomain({ db, organizationId }: StepFacts) {
  // Every Service as one relation, scoped through environment → project.
  const service = serviceScope(db);
  const rows = await db
    .select({ host: domain.host })
    .from(domain)
    .innerJoin(
      service,
      eq(
        service.serviceId,
        sql`coalesce(${domain.applicationId}, ${domain.composeId}, ${domain.bucketId})`,
      ),
    )
    .innerJoin(
      environment,
      eq(environment.environmentId, service.environmentId),
    )
    .innerJoin(project, eq(project.projectId, environment.projectId))
    .where(eq(project.organizationId, organizationId));
  return rows.some((row) => !hasGeneratedHostShape(row.host));
}

/**
 * Invite a teammate: a second person is a Member, or an invitation is
 * pending. An Agent is a Member that is not a person, so it never counts.
 */
export async function hasTeammate({ db, organizationId }: StepFacts) {
  const [people] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(member)
    .innerJoin(user, eq(user.id, member.userId))
    .where(
      and(eq(member.organizationId, organizationId), eq(user.kind, 'human')),
    );
  if (people.count > 1) return true;
  return any(
    db
      .select({ id: invitation.id })
      .from(invitation)
      .where(
        and(
          eq(invitation.organizationId, organizationId),
          eq(invitation.status, 'pending'),
          gt(invitation.expiresAt, new Date()),
        ),
      )
      .limit(1),
  );
}

/** Get alerts when something breaks: it has a notification destination. */
export function hasAlerts({ db, organizationId }: StepFacts) {
  return any(
    db
      .select({ notificationId: notification.notificationId })
      .from(notification)
      .where(eq(notification.organizationId, organizationId))
      .limit(1),
  );
}

/** Each step's rule, by id. */
export const STEP_DONE: Record<StepId, (facts: StepFacts) => Promise<boolean>> =
  {
    server: hasServer,
    deploy: hasDeployed,
    'console-domain': hasConsoleDomain,
    email: hasEmail,
    domain: hasOwnDomain,
    invite: hasTeammate,
    alerts: hasAlerts,
    'second-server': hasSecondServer,
  };

/**
 * The steps this Instance's mode shows, in order; on a Self-hosted instance
 * the {@link INSTANCE_STEP_IDS} only to a caller who holds its authority.
 */
export function stepIdsFor(
  isHosted: boolean,
  holdsInstanceAuthority: boolean,
): readonly StepId[] {
  if (isHosted) return HOSTED_STEP_IDS;
  if (holdsInstanceAuthority) return SELF_HOSTED_STEP_IDS;
  return SELF_HOSTED_STEP_IDS.filter((id) => !INSTANCE_STEP_IDS.includes(id));
}
