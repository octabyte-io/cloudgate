import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  and,
  asc,
  count,
  desc,
  eq,
  inArray,
  like,
  notInArray,
  sql,
} from 'drizzle-orm';
import { deletionDueAt } from '../cloud/billing/lapse-clock';
import {
  account,
  auditLog,
  boughtServer,
  boughtServerLine,
  cloudAccount,
  member,
  project,
  subscription,
  user,
} from '../db/schema';
import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import { OCTABYTE_MARK, OperatorService } from './operator.service';
import type { OperatorCtx, OperatorOrganizationView } from './operator.service';
import { stripeCustomerUrlOf } from './stripe-dashboard';

/**
 * Stages in which a Bought Server is no longer the Organization's: deleted,
 * or never made.
 */
const GONE_STAGES = ['deleted', 'failed'] as const;

/** Its billing dates and its Stripe customer, as the detail page's rail shows them. */
export interface OperatorBillingView {
  /**
   * When its one free trial began: its first subscription, the only one a
   * trial comes with. Known from the trial dates of the subscription it
   * holds, or, once those are gone, from the "trial started" mark that
   * outlives them. Null when it never had a trial.
   */
  trialStartedAt: Date | null;
  /** Stripe's `trial_end` for the subscription it holds, or null. */
  trialEndsAt: Date | null;
  /** When its first Stripe subscription began, a trial included. */
  firstSubscribedAt: Date | null;
  addOns: number;
  /**
   * The day a lapsed Organization is deleted (ADR-0052); null when it has
   * not lapsed, and while a suspension stops the clock.
   */
  deletesOn: Date | null;
  stripeCustomerId: string | null;
  /**
   * The read-only link to that customer in Stripe's dashboard; null without
   * one, and always for an Enterprise or Attached Organization.
   */
  stripeCustomerUrl: string | null;
}

/** One of its Bought Servers: an account fact, never anything on the machine. */
export interface OperatorOrganizationBoughtServer {
  id: string;
  name: string;
  /** The provider's size code, `cpx22`. */
  size: string;
  /** The provider's Location code, `hel1`. */
  location: string;
  /** Every line's current price together, in US cents a month. */
  monthlyCents: number;
}

/** How big it is, in counts only: never a name from inside a Project. */
export interface OperatorUsageView {
  cloudAccounts: number;
  projects: number;
  /** Oldest first; a deleted or failed one is not listed. */
  boughtServers: OperatorOrganizationBoughtServer[];
}

/**
 * How a person signs in, from their `account` rows: `password` for
 * better-auth's own credential row, `sso` for a row an SSO provider made.
 */
export type OperatorSignInMethod = 'password' | 'sso';

/** better-auth's `providerId` on the account row that holds a password. */
const PASSWORD_PROVIDER = 'credential';

/** One person member, never an Agent: account facts only (ADR-0100). */
export interface OperatorOrganizationPerson {
  /** Their `user.id`. */
  id: string;
  /** First and last name; '' when they gave none. */
  name: string;
  email: string;
  /** Their role in this Organization: owner, admin, member or a custom one. */
  role: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  /** Password first; empty for a person with no way to sign in. */
  signInMethods: OperatorSignInMethod[];
  /** When they became a member of this Organization. */
  joinedAt: Date;
  /** Their **Last sign-in**, or null: "Not recorded yet". */
  lastSignInAt: Date | null;
}

/**
 * One Operator write on the Organization, from its own audit log: the rows
 * `OperatorService.recordWrite` marks as Octabyte's.
 */
export interface OperatorHistoryEntry {
  id: string;
  at: Date;
  /** The Operator's sign-in address when they wrote it. */
  operatorEmail: string;
  /** The write, as `recordWrite` names it: `suspendOrganization`, `liftSuspension`… */
  type: string;
  /** What the write carried (a reason, counts, a report), without the mark. */
  detail: Record<string, unknown>;
}

/**
 * One Organization as its detail page reads it (ADR-0100): the list's facts,
 * then one group per card. Account facts only.
 */
export interface OperatorOrganizationDetail extends OperatorOrganizationView {
  billing: OperatorBillingView;
  usage: OperatorUsageView;
  /** Newest Last sign-in first, those with none last. */
  people: OperatorOrganizationPerson[];
  /** Every Operator write on it, newest first. */
  history: OperatorHistoryEntry[];
}

/**
 * The Operator's detail read of one Organization (ADR-0050, amended by
 * ADR-0100), behind the same Operator check as the list: Hosted only, 404 on
 * a Self-hosted instance, 403 for anybody else, 404 for an Organization that
 * does not exist. Viewing is not audited.
 */
@Injectable()
export class OperatorOrganization {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly operator: OperatorService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Reads one Organization for its detail page: the list's facts, then its
   * billing, usage, person members and Operator history. Operator-scoped
   * through `OperatorService.organizationView`, which refuses a non-Operator
   * (403), a Self-hosted instance (404) and an unknown Organization (404)
   * before anything else is read.
   */
  async read(
    ctx: OperatorCtx,
    organizationId: string,
  ): Promise<OperatorOrganizationDetail> {
    const view = await this.operator.organizationView(ctx, organizationId);
    const [billing, usage, people, history] = await Promise.all([
      this.billingOf(view),
      this.usageOf(organizationId),
      this.peopleOf(organizationId),
      this.historyOf(organizationId),
    ]);
    return { ...view, billing, usage, people, history };
  }

  private async peopleOf(
    organizationId: string,
  ): Promise<OperatorOrganizationPerson[]> {
    const rows = await this.db
      .select({
        id: user.id,
        name: sql<string>`trim(${user.firstName} || ' ' || ${user.lastName})`,
        email: user.email,
        role: member.role,
        emailVerified: user.emailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        joinedAt: member.createdAt,
        lastSignInAt: user.lastSignInAt,
      })
      .from(member)
      .innerJoin(user, eq(user.id, member.userId))
      .where(
        and(eq(member.organizationId, organizationId), eq(user.kind, 'human')),
      )
      .orderBy(
        sql`${desc(user.lastSignInAt)} nulls last`,
        asc(member.createdAt),
        asc(user.id),
      );
    if (rows.length === 0) return [];

    const accounts = await this.db
      .selectDistinct({
        userId: account.userId,
        providerId: account.providerId,
      })
      .from(account)
      .where(
        inArray(
          account.userId,
          rows.map((row) => row.id),
        ),
      );
    const methodsOf = (userId: string): OperatorSignInMethod[] => {
      const held = accounts.filter((row) => row.userId === userId);
      const methods: OperatorSignInMethod[] = [];
      if (held.some((row) => row.providerId === PASSWORD_PROVIDER)) {
        methods.push('password');
      }
      if (held.some((row) => row.providerId !== PASSWORD_PROVIDER)) {
        methods.push('sso');
      }
      return methods;
    };
    return rows.map((row) => ({
      ...row,
      twoFactorEnabled: row.twoFactorEnabled ?? false,
      signInMethods: methodsOf(row.id),
    }));
  }

  /**
   * Its billing dates and Stripe customer. No Stripe link for an Enterprise
   * or an Attached Organization, which Stripe does not bill, even when a
   * `stripeCustomerId` is left from a subscription it held before.
   */
  private async billingOf(
    view: OperatorOrganizationView,
  ): Promise<OperatorBillingView> {
    const [row] = await this.db
      .select({
        stripeCustomerId: subscription.stripeCustomerId,
        status: subscription.status,
        addOns: subscription.addOns,
        firstSubscribedAt: subscription.firstSubscribedAt,
        trialEndsAt: subscription.trialEndsAt,
        trialStartedSentAt: subscription.trialStartedSentAt,
        paymentFailedAt: subscription.paymentFailedAt,
        lapseWarnedAt: subscription.lapseWarnedAt,
        lapsedAt: subscription.lapsedAt,
        deletionWarnedAt: subscription.deletionWarnedAt,
        suspendedAt: subscription.suspendedAt,
      })
      .from(subscription)
      .where(eq(subscription.organizationId, view.id))
      .limit(1);
    const stripeCustomerId = row?.stripeCustomerId ?? null;
    const billedByStripe = !view.enterprise && view.paidBy === null;
    return {
      trialStartedAt:
        row?.trialEndsAt || row?.trialStartedSentAt
          ? row.firstSubscribedAt
          : null,
      trialEndsAt: row?.trialEndsAt ?? null,
      firstSubscribedAt: row?.firstSubscribedAt ?? null,
      addOns: row?.addOns ?? 0,
      deletesOn: row && !row.suspendedAt ? deletionDueAt(row) : null,
      stripeCustomerId,
      stripeCustomerUrl: billedByStripe
        ? stripeCustomerUrlOf(
            this.config.get<string>('STRIPE_SECRET_KEY'),
            stripeCustomerId,
          )
        : null,
    };
  }

  /**
   * The Operator writes on it, from its own audit log (ADR-0050): only rows
   * whose metadata carries {@link OCTABYTE_MARK}, which no customer write can
   * put there, and only those naming this Organization, so the Instance
   * organization's copies of writes on others are not its own.
   */
  private async historyOf(
    organizationId: string,
  ): Promise<OperatorHistoryEntry[]> {
    const rows = await this.db
      .select({
        id: auditLog.auditLogId,
        at: auditLog.createdAt,
        operatorEmail: auditLog.userEmail,
        metadata: auditLog.metadata,
      })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.organizationId, organizationId),
          eq(auditLog.resourceType, 'organization'),
          eq(auditLog.resourceId, organizationId),
          // `recordWrite` spreads the mark first, so the JSON starts with it.
          like(
            auditLog.metadata,
            `${JSON.stringify(OCTABYTE_MARK).slice(0, -1)}%`,
          ),
        ),
      )
      .orderBy(desc(auditLog.createdAt));
    return rows.flatMap((row) => {
      const metadata = JSON.parse(row.metadata ?? '{}') as Record<
        string,
        unknown
      >;
      const { actedBy, type, ...detail } = metadata;
      if (actedBy !== OCTABYTE_MARK.actedBy || typeof type !== 'string') {
        return [];
      }
      return [
        {
          id: row.id,
          at: row.at,
          operatorEmail: row.operatorEmail ?? '',
          type,
          detail,
        },
      ];
    });
  }

  private async usageOf(organizationId: string): Promise<OperatorUsageView> {
    const prices = this.db
      .select({
        boughtServerId: boughtServerLine.boughtServerId,
        monthlyCents:
          sql<number>`sum(${boughtServerLine.monthlyCents})::int`.as(
            'monthly_cents',
          ),
      })
      .from(boughtServerLine)
      .groupBy(boughtServerLine.boughtServerId)
      .as('prices');

    const [[accounts], [projects], boughtServers] = await Promise.all([
      this.db
        .select({ count: count() })
        .from(cloudAccount)
        .where(eq(cloudAccount.organizationId, organizationId)),
      this.db
        .select({ count: count() })
        .from(project)
        .where(eq(project.organizationId, organizationId)),
      this.db
        .select({
          id: boughtServer.id,
          name: boughtServer.name,
          size: boughtServer.serverType,
          location: boughtServer.location,
          monthlyCents: prices.monthlyCents,
        })
        .from(boughtServer)
        .leftJoin(prices, eq(prices.boughtServerId, boughtServer.id))
        .where(
          and(
            eq(boughtServer.organizationId, organizationId),
            notInArray(boughtServer.stage, [...GONE_STAGES]),
          ),
        )
        .orderBy(asc(boughtServer.createdAt), asc(boughtServer.id)),
    ]);
    return {
      cloudAccounts: accounts?.count ?? 0,
      projects: projects?.count ?? 0,
      boughtServers: boughtServers.map((row) => ({
        ...row,
        monthlyCents: row.monthlyCents ?? 0,
      })),
    };
  }
}
