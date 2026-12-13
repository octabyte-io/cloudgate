import { api } from "../client";

import type { BillingPlan } from "./billing";
import type { BoughtServerStage } from "./bought-servers";

/**
 * `operator/operator.controller.ts` — the Operator page's API (ADR-0050).
 * **Hosted only**: on a Self-hosted instance every route
 * answers 404.
 *
 * An Operator is an owner or admin of the Instance organization, a person and
 * never an Agent. `access` may be asked by anyone signed in and answers whether
 * they are one; `organizations` refuses everybody else with a 403.
 *
 * The list is account facts only — nothing from inside a Project.
 */

/** One counted kind: what the Organization holds against what it may hold. */
export type OperatorCount = { used: number; allowed: number };

export type OperatorOrganization = {
  id: string;
  name: string;
  createdAt: string;
  ownerEmail: string;
  /** The owner's first and last name; "" when they gave none. */
  ownerName: string;
  /** false: a Hosted sign-up nobody confirmed. */
  ownerEmailVerified: boolean;
  /**
   * The Organization's **Last sign-in** (ADR-0100): the newest of its
   * people's, never an Agent's; null when none is recorded yet.
   */
  lastSignInAt: string | null;
  /** People only; an Agent is not counted. */
  memberCount: number;
  /**
   * Every person member's name and email, what the list's search matches;
   * newest Last sign-in first, never an Agent.
   */
  people: OperatorListedPerson[];
  /** The plan it holds now — Enterprise included — or null for None. */
  plan: OperatorPlan | null;
  /** Where it stands, from Cloudgate's own records, never a Stripe status. */
  state: OperatorState;
  /** Whether it has had its one free trial, or can no longer have one. */
  trialUsed: boolean;
  servers: OperatorCount;
  cloudEnvironments: OperatorCount;
  enterprise: boolean;
  /** The Operator's suspension and the reason the customer sees, or null. */
  suspension: OperatorSuspension | null;
  /**
   * The Paying Organization of an **Attached Organization** (ADR-0059), or
   * null for one that pays for itself. Attached, its Plan and State are its
   * payer's (its State its own only when suspended or lapsed), and its counts
   * are its own share against the payer's whole pool.
   */
  paidBy: OperatorNamedOrganization | null;
  /**
   * The Organizations it pays for, oldest first; empty for none. Non-empty,
   * its counts are the whole pool's.
   */
  attached: OperatorNamedOrganization[];
};

/** A person member as the list carries them: only what its search matches. */
export type OperatorListedPerson = {
  /** First and last name; "" when they gave none. */
  name: string;
  email: string;
};

/**
 * `operator-organization.service.ts` — one Organization as its detail page
 * reads it (ADR-0100): the list's facts, then one group per card, its people
 * in full. Account facts only.
 */
export type OperatorOrganizationDetail = Omit<
  OperatorOrganization,
  "people"
> & {
  billing: OperatorBilling;
  usage: OperatorUsage;
  /** Every person member, never an Agent; newest last sign-in first. */
  people: OperatorOrganizationPerson[];
  /** Every Operator write on it, newest first. */
  history: OperatorHistoryEntry[];
};

/** One Operator write on the Organization, from its own audit log. */
export type OperatorHistoryEntry = {
  id: string;
  at: string;
  /** The Operator's sign-in address when they wrote it. */
  operatorEmail: string;
  /** The write: `suspendOrganization`, `liftSuspension`, `setEnterprise`… */
  type: string;
  /** What the write carried (a reason, counts, a report). */
  detail: Record<string, unknown>;
};

/** Its billing dates and its Stripe customer. */
export type OperatorBilling = {
  /** When its one free trial began; null when it had none. */
  trialStartedAt: string | null;
  /** Its end, while the subscription it holds still carries it; else null. */
  trialEndsAt: string | null;
  /** When its first Stripe subscription began, a trial included. */
  firstSubscribedAt: string | null;
  addOns: number;
  /** The day a lapsed Organization is deleted; null otherwise, and while suspended. */
  deletesOn: string | null;
  stripeCustomerId: string | null;
  /**
   * Read-only, to the customer in Stripe's dashboard; test mode for a test
   * key. Null without one, and for an Enterprise or Attached Organization.
   */
  stripeCustomerUrl: string | null;
};

/** How big it is, in counts only. */
export type OperatorUsage = {
  cloudAccounts: number;
  projects: number;
  /** Oldest first; deleted ones are not listed. */
  boughtServers: OperatorOrganizationBoughtServer[];
};

/** One of its Bought Servers, as the Usage card lists it. */
export type OperatorOrganizationBoughtServer = {
  id: string;
  name: string;
  /** The provider's size code, `cpx22`. */
  size: string;
  /** The provider's Location code, `hel1`. */
  location: string;
  /** Every line's current price together, US cents a month. */
  monthlyCents: number;
};

/** How a person signs in, read from their account rows. */
export type OperatorSignInMethod = "password" | "sso";

/** One person member of the Organization, as the People card lists them. */
export type OperatorOrganizationPerson = {
  id: string;
  /** First and last name; '' when they gave none. */
  name: string;
  email: string;
  /** Their role in the Organization: owner, admin, member or a custom one. */
  role: string;
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  /** Password first; empty for a person with no way to sign in. */
  signInMethods: OperatorSignInMethod[];
  /** When they joined the Organization. */
  joinedAt: string;
  /** Their Last sign-in; null reads "Not recorded yet". */
  lastSignInAt: string | null;
};

/** Another Organization a row names. */
export type OperatorNamedOrganization = { id: string; name: string };

export type OperatorSuspension = { reason: string; suspendedAt: string };

/** `operator-state.ts` `OperatorPlan`: Starter, Business or Enterprise. */
export type OperatorPlan = BillingPlan | "enterprise";

/**
 * `operator-state.ts` `OperatorState`: one fact about where the
 * Organization stands, with the date it needs.
 */
export type OperatorState =
  | { kind: "trial"; endsAt: string }
  | { kind: "ends"; endsAt: string }
  | { kind: "moves-to-starter"; on: string }
  | { kind: "paid" }
  | { kind: "payment-failing" }
  | { kind: "lapsed" }
  | { kind: "suspended" }
  | { kind: "none" };

/**
 * An Operator's Enterprise switch: on with the agreement's counts, or
 * off, which needs none.
 */
export type OperatorEnterpriseChange =
  | { enterprise: true; servers: number; cloudEnvironments: number }
  | { enterprise: false };

/** The marker and its counts as they now stand; 0/0 when off. */
export type OperatorEnterprise = {
  enterprise: boolean;
  servers: number;
  cloudEnvironments: number;
};

/** A Bought Server's real margin at the day's rate (`margin.ts`). */
export type OperatorMargin = {
  /** The provider's EUR cost in US cents, at the day's rate. */
  costCents: number;
  /** The price less that cost, in US cents; negative is a loss. */
  marginCents: number;
  /** Percent of the price, to one decimal. */
  marginPercent: number;
};

/**
 * One **Bought Server** on the Operator page: account facts only
 * (ADR-0050). The provider's size and Location codes are an Operator's to
 * see, never a customer's.
 */
export type OperatorBoughtServer = {
  id: string;
  name: string;
  organization: OperatorNamedOrganization;
  serverType: string;
  location: string;
  stage: BoughtServerStage;
  /** Every line's current price together, US cents a month. */
  monthlyCents: number;
  providerServerId: number | null;
  /** Null with no rate, no EUR price, or nothing billed any more. */
  margin: OperatorMargin | null;
  belowFloor: boolean;
  /** An Operator's power-off for abuse and its reason (#1401), or null. */
  poweredOff: { at: string; reason: string } | null;
  createdAt: string;
};

/** The day's ECB euro reference rate, the one every margin on the page uses. */
export type OperatorDayRate = { usdPerEur: number; on: string };

/** `GET /operator/bought-servers`. */
export type OperatorBoughtServers = {
  exchangeRate: OperatorDayRate | null;
  /** Whether the provider's EUR price list could be read. */
  costsRead: boolean;
  marginFloorPercent: number;
  /** Newest first. */
  servers: OperatorBoughtServer[];
};

/** The Server markup, the margin floor, and the reverse-DNS domain. */
export type BoughtServerSettings = {
  markupPercent: number;
  marginFloorPercent: number;
  /** Null while unset: the machines keep the provider's default name. */
  reverseDnsDomain: string | null;
};

/** A change to either setting, whole percent. */
export type BoughtServerSettingsChange = {
  markupPercent?: number;
  marginFloorPercent?: number;
};

/**
 * One machine nothing owns (#1402): in the provider's account with
 * Cloudgate's labels, and no live Bought Server behind it, as the hourly
 * check last found it.
 */
export type OperatorOrphanMachine = {
  /** The machine's id at the provider. */
  providerServerId: number;
  name: string;
  /** The provider's Location code, `hel1`. */
  location: string;
  /** Which Organization and Server it was made for. */
  labels: Record<string, string>;
  /** When the provider made it: its age. */
  createdAt: string;
  /** When the hourly check first found it, and emailed the Operators. */
  foundAt: string;
  seenAt: string;
};

/**
 * One Bought Server in a reprice preview, and as it was applied (#1400):
 * `rise` starts on `startsAt`, 30 days on; `fall` applies at once;
 * `unchanged` already sells at the list price; `unpriceable` is off the
 * list; `not-repriceable` is in a stage that cannot be repriced.
 */
export type RepricePreview = {
  id: string;
  name: string;
  organization: OperatorNamedOrganization;
  stage: BoughtServerStage;
  status: "rise" | "fall" | "unchanged" | "unpriceable" | "not-repriceable";
  /** Every line's current price together, US cents a month. */
  oldMonthlyCents: number;
  newMonthlyCents: number | null;
  startsAt: string | null;
  lines: Array<{
    kind: "server" | "backups" | "storage";
    oldMonthlyCents: number;
    newMonthlyCents: number;
  }>;
};

/** One Bought Server to reprice, at the new price its preview showed. */
export type RepriceConfirm = { id: string; newMonthlyCents: number };

export const operatorApi = {
  access: () => api.get<{ operator: boolean }>("/operator/access"),

  organizations: () =>
    api.get<OperatorOrganization[]>("/operator/organizations"),

  /** One Organization's detail page; 404 for one that does not exist. */
  organization: (organizationId: string) =>
    api.get<OperatorOrganizationDetail>(
      `/operator/organizations/${organizationId}`,
    ),

  /**
   * Suspends the Organization: it is frozen with "Suspended. Contact
   * Octabyte" and `reason`, and its owners are emailed. 409 when it already
   * is, or for the Instance organization.
   */
  suspend: (organizationId: string, reason: string) =>
    api.post<OperatorSuspension>(
      `/operator/organizations/${organizationId}/suspension`,
      { reason },
    ),

  /** Lifts the suspension; a lapse, if any, still freezes it. 409 when none. */
  lift: (organizationId: string) =>
    api.delete<unknown>(`/operator/organizations/${organizationId}/suspension`),

  /**
   * Switches Enterprise on with its Server and Cloud Environment counts, which
   * become the allowance, or off, back to needing a Hosted plan.
   * 409 `STRIPE_SUBSCRIPTION_ACTIVE` switching on over a live Stripe
   * subscription, a free trial included.
   */
  setEnterprise: (organizationId: string, change: OperatorEnterpriseChange) =>
    api.put<OperatorEnterprise>(
      `/operator/organizations/${organizationId}/enterprise`,
      change,
    ),

  /** Every Bought Server with its real margin; Operators only. */
  boughtServers: () =>
    api.get<OperatorBoughtServers>("/operator/bought-servers"),

  boughtServerSettings: () =>
    api.get<BoughtServerSettings>("/operator/bought-servers/settings"),

  /**
   * Sets the Server markup and/or the margin floor. A markup prices new
   * purchases and new lines only. Audited in the Instance organization.
   */
  setBoughtServerSettings: (change: BoughtServerSettingsChange) =>
    api.put<BoughtServerSettings>("/operator/bought-servers/settings", change),

  /** The machines nothing owns, as the hourly check last found them. */
  orphanMachines: () =>
    api.get<OperatorOrphanMachine[]>("/operator/bought-servers/orphans"),

  /**
   * Deletes a machine nothing owns, with its Volume and Primary IPs.
   * Audited in the Instance organization.
   */
  deleteOrphanMachine: (providerServerId: number) =>
    api.delete<void>(`/operator/bought-servers/orphans/${providerServerId}`),

  /**
   * Each chosen Bought Server's old price and its price at the current list
   * and Server markup. Changes nothing.
   */
  previewReprice: (ids: string[]) =>
    api.post<RepricePreview[]>("/operator/bought-servers/reprice/preview", {
      ids,
    }),

  /**
   * Applies the previewed reprice: a rise from 30 days on, a fall at once;
   * each Organization's owners are emailed. 409 `PRICES_CHANGED` when a
   * price is no longer the one previewed, changing nothing.
   */
  reprice: (servers: RepriceConfirm[]) =>
    api.post<RepricePreview[]>("/operator/bought-servers/reprice", {
      servers,
    }),
};
