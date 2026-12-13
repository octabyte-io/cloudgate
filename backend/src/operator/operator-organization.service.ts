import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, count, eq, notInArray, sql } from 'drizzle-orm';
import { subscription } from '../cloud/billing/billing.schema';
import { deletionDueAt } from '../cloud/billing/lapse-clock';
import {
  boughtServer,
  boughtServerLine,
  cloudAccount,
  project,
} from '../db/schema';
import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import { OperatorService } from './operator.service';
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
   * trial comes with. Null when the subscription it holds had none.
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
  /** The read-only link to that customer in Stripe's dashboard, or null. */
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
 * One Organization as its detail page reads it (ADR-0100): the list's facts,
 * then one group per card. Account facts only.
 */
export interface OperatorOrganizationDetail extends OperatorOrganizationView {
  billing: OperatorBillingView;
  usage: OperatorUsageView;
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

  async read(
    ctx: OperatorCtx,
    organizationId: string,
  ): Promise<OperatorOrganizationDetail> {
    const view = await this.operator.organizationView(ctx, organizationId);
    const [billing, usage] = await Promise.all([
      this.billingOf(organizationId),
      this.usageOf(organizationId),
    ]);
    return { ...view, billing, usage };
  }

  private async billingOf(
    organizationId: string,
  ): Promise<OperatorBillingView> {
    const [row] = await this.db
      .select({
        stripeCustomerId: subscription.stripeCustomerId,
        status: subscription.status,
        addOns: subscription.addOns,
        firstSubscribedAt: subscription.firstSubscribedAt,
        trialEndsAt: subscription.trialEndsAt,
        paymentFailedAt: subscription.paymentFailedAt,
        lapseWarnedAt: subscription.lapseWarnedAt,
        lapsedAt: subscription.lapsedAt,
        deletionWarnedAt: subscription.deletionWarnedAt,
        suspendedAt: subscription.suspendedAt,
      })
      .from(subscription)
      .where(eq(subscription.organizationId, organizationId))
      .limit(1);
    const stripeCustomerId = row?.stripeCustomerId ?? null;
    return {
      trialStartedAt: row?.trialEndsAt ? row.firstSubscribedAt : null,
      trialEndsAt: row?.trialEndsAt ?? null,
      firstSubscribedAt: row?.firstSubscribedAt ?? null,
      addOns: row?.addOns ?? 0,
      deletesOn: row && !row.suspendedAt ? deletionDueAt(row) : null,
      stripeCustomerId,
      stripeCustomerUrl: stripeCustomerUrlOf(
        this.config.get<string>('STRIPE_SECRET_KEY'),
        stripeCustomerId,
      ),
    };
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
