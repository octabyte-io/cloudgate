import { and, eq, gt, isNull, or, sql } from 'drizzle-orm';
import { user } from '../auth/auth.schema';
import { boughtServer } from '../bought-servers/bought-server.schema';
import type { DrizzleDB } from '../db/drizzle.module';
import { deployment } from '../deployments/deployment.schema';
import { serviceScope } from '../deployments/service-scope';
import { domain } from '../domains/domain.schema';
import { isGeneratedHost } from '../domains/generated-host';
import { environment } from '../environments/environment.schema';
import { notification } from '../notifications/notification.schema';
import { invitation, member } from '../organizations/organizations.schema';
import { project } from '../projects/project.schema';
import { server } from '../servers/server.schema';

/**
 * When each **Getting started checklist** step is done, read from the
 * Organization's own rows (spec #205, "When a step is done"). Never ticked by
 * hand and never stored, so a step done anywhere (the console, the CLI, an
 * Agent) ticks the same way.
 *
 * Plain functions over the database, one per step, because each is one
 * `exists` read and none needs anything injected.
 */

/** The Hosted steps, in the order the checklist shows them. */
export const STEP_IDS = [
  'server',
  'deploy',
  'domain',
  'invite',
  'alerts',
] as const;

export type StepId = (typeof STEP_IDS)[number];

const any = async (rows: Promise<unknown[]>) => (await rows).length > 0;

/**
 * Get a Server: a Server the Organization can deploy onto. Any deploy Server
 * it added, and a **Bought Server** only once Ready (`server-readiness.ts`
 * holds a deploy to one back until then). A build Server is not one.
 */
export function hasServer(db: DrizzleDB, organizationId: string) {
  return any(
    db
      .select({ serverId: server.serverId })
      .from(server)
      .leftJoin(boughtServer, eq(boughtServer.serverId, server.serverId))
      .where(
        and(
          eq(server.organizationId, organizationId),
          eq(server.serverType, 'deploy'),
          or(isNull(boughtServer.id), eq(boughtServer.stage, 'ready')),
        ),
      )
      .limit(1),
  );
}

/**
 * Deploy your first app: one of its Services has a Deployment that
 * succeeded. Only a record a Service owns itself counts; a backup or a
 * schedule run that succeeded deployed nothing.
 */
export function hasDeployed(db: DrizzleDB, organizationId: string) {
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
 * generated host. Read in two parts because "generated" is a pattern over
 * the host and its Service's appName ({@link isGeneratedHost}), which is
 * one rule in TypeScript rather than a second copy of it in SQL.
 */
export async function hasOwnDomain(db: DrizzleDB, organizationId: string) {
  // Every Service as one relation, scoped through environment → project.
  const service = serviceScope(db);
  const rows = await db
    .select({ host: domain.host, appName: service.appName })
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
  return rows.some((row) => !isGeneratedHost(row.host, String(row.appName)));
}

/**
 * Invite a teammate: a second person is a Member, or an invitation is
 * pending. An Agent is a Member that is not a person, so it never counts.
 */
export async function hasTeammate(db: DrizzleDB, organizationId: string) {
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
export function hasAlerts(db: DrizzleDB, organizationId: string) {
  return any(
    db
      .select({ notificationId: notification.notificationId })
      .from(notification)
      .where(eq(notification.organizationId, organizationId))
      .limit(1),
  );
}

/** Each step's rule, by id. */
export const STEP_DONE: Record<
  StepId,
  (db: DrizzleDB, organizationId: string) => Promise<boolean>
> = {
  server: hasServer,
  deploy: hasDeployed,
  domain: hasOwnDomain,
  invite: hasTeammate,
  alerts: hasAlerts,
};
