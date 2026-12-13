import type {
  OperatorCount,
  OperatorNamedOrganization,
  OperatorPlan,
  OperatorState,
  OperatorSuspension,
} from "@/lib/api/endpoints/operator";

/**
 * Prototype fixtures for the redesigned Operator Organizations list and its
 * detail page (planning, ADR-0100). The awkward cases on purpose: an
 * unconfirmed sign-up, an owner who never signs in while admins do, a
 * suspension, an Attached Organization, a lapse with its deletion date, and a
 * person whose last sign-in predates the column ("Not recorded yet").
 */

export type ProtoPerson = {
  id: string;
  name: string;
  email: string;
  role: "owner" | "admin" | "member";
  verified: boolean;
  twoFactor: boolean;
  method: "Password" | "SSO";
  joinedAt: string;
  /** null: not recorded yet. */
  lastSignInAt: string | null;
};

export type ProtoHistory = {
  id: string;
  at: string;
  operator: string;
  act: string;
  detail?: string;
};

export type ProtoBoughtServer = {
  id: string;
  name: string;
  size: string;
  location: string;
  monthly: number;
};

export type ProtoOrganization = {
  id: string;
  name: string;
  createdAt: string;
  plan: OperatorPlan | null;
  state: OperatorState;
  trialUsed: boolean;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
  firstPaidAt: string | null;
  addOns: number;
  deletesOn: string | null;
  stripeCustomerId: string | null;
  servers: OperatorCount;
  cloudEnvironments: OperatorCount;
  cloudAccounts: number;
  projects: number;
  enterprise: boolean;
  suspension: OperatorSuspension | null;
  paidBy: OperatorNamedOrganization | null;
  attached: OperatorNamedOrganization[];
  people: ProtoPerson[];
  boughtServers: ProtoBoughtServer[];
  history: ProtoHistory[];
};

export function ownerOf(org: ProtoOrganization): ProtoPerson {
  return org.people.find((p) => p.role === "owner") ?? org.people[0];
}

/** The newest sign-in of any of its people, or null when none is recorded. */
export function lastSignInOf(org: ProtoOrganization): string | null {
  return org.people.reduce<string | null>(
    (latest, p) =>
      p.lastSignInAt && (!latest || p.lastSignInAt > latest)
        ? p.lastSignInAt
        : latest,
    null,
  );
}

const person = (
  over: Partial<ProtoPerson> & Pick<ProtoPerson, "id" | "name" | "email">,
): ProtoPerson => ({
  role: "member",
  verified: true,
  twoFactor: false,
  method: "Password",
  joinedAt: "2026-06-02T09:00:00Z",
  lastSignInAt: "2026-12-10T08:12:00Z",
  ...over,
});

const base = {
  trialUsed: true,
  trialStartedAt: null,
  trialEndsAt: null,
  firstPaidAt: null,
  addOns: 0,
  deletesOn: null,
  stripeCustomerId: "cus_R2x8LmQ4",
  cloudAccounts: 0,
  projects: 0,
  enterprise: false,
  suspension: null,
  paidBy: null,
  attached: [],
  boughtServers: [],
  history: [],
} satisfies Partial<ProtoOrganization>;

export const ORGANIZATIONS: ProtoOrganization[] = [
  {
    ...base,
    id: "org_acme",
    name: "Acme Ltd",
    createdAt: "2026-03-14T10:02:00Z",
    plan: "business",
    state: { kind: "paid" },
    trialStartedAt: "2026-03-14T10:20:00Z",
    trialEndsAt: "2026-04-13T10:20:00Z",
    firstPaidAt: "2026-04-13T10:20:00Z",
    addOns: 2,
    servers: { used: 4, allowed: 5 },
    cloudEnvironments: { used: 2, allowed: 5 },
    cloudAccounts: 2,
    projects: 7,
    attached: [{ id: "org_acme_labs", name: "Acme Labs" }],
    people: [
      person({
        id: "p1",
        name: "Dana Whitfield",
        email: "dana@acme.example",
        role: "owner",
        twoFactor: true,
        joinedAt: "2026-03-14T10:02:00Z",
        lastSignInAt: "2026-09-02T16:40:00Z",
      }),
      person({
        id: "p2",
        name: "Omar Siddiqui",
        email: "omar@acme.example",
        role: "admin",
        method: "SSO",
        twoFactor: true,
        lastSignInAt: "2026-12-13T06:58:00Z",
      }),
      person({
        id: "p3",
        name: "Lena Brandt",
        email: "lena@acme.example",
        role: "admin",
        method: "SSO",
        lastSignInAt: "2026-12-12T15:21:00Z",
      }),
      person({
        id: "p4",
        name: "Kai Moreno",
        email: "kai@acme.example",
        method: "SSO",
        lastSignInAt: null,
      }),
    ],
    boughtServers: [
      {
        id: "bs1",
        name: "acme-build-1",
        size: "8 vCPU · 16 GB",
        location: "Falkenstein",
        monthly: 32.4,
      },
    ],
    history: [
      {
        id: "h1",
        at: "2026-10-02T11:04:00Z",
        operator: "ops@octabyte.example",
        act: "Forwarded an abuse report",
        detail: "Outbound port scan from acme-build-1. Closed 2026-10-03.",
      },
    ],
  },
  {
    ...base,
    id: "org_acme_labs",
    name: "Acme Labs",
    createdAt: "2026-07-21T08:44:00Z",
    plan: "business",
    state: { kind: "paid" },
    stripeCustomerId: null,
    servers: { used: 1, allowed: 5 },
    cloudEnvironments: { used: 0, allowed: 5 },
    projects: 2,
    paidBy: { id: "org_acme", name: "Acme Ltd" },
    people: [
      person({
        id: "p5",
        name: "Dana Whitfield",
        email: "dana@acme.example",
        role: "owner",
        twoFactor: true,
        lastSignInAt: "2026-09-02T16:40:00Z",
      }),
    ],
  },
  {
    ...base,
    id: "org_northwind",
    name: "Northwind Analytics",
    createdAt: "2026-12-01T13:30:00Z",
    plan: "starter",
    state: { kind: "trial", endsAt: "2026-12-31T13:42:00Z" },
    trialStartedAt: "2026-12-01T13:42:00Z",
    trialEndsAt: "2026-12-31T13:42:00Z",
    servers: { used: 1, allowed: 3 },
    cloudEnvironments: { used: 0, allowed: 3 },
    projects: 1,
    people: [
      person({
        id: "p6",
        name: "Priya Raman",
        email: "priya@northwind.example",
        role: "owner",
        joinedAt: "2026-12-01T13:30:00Z",
        lastSignInAt: "2026-12-11T19:03:00Z",
      }),
    ],
  },
  {
    ...base,
    id: "org_pending",
    name: "j.doe's Organization",
    createdAt: "2026-12-11T22:15:00Z",
    plan: null,
    state: { kind: "none" },
    trialUsed: false,
    stripeCustomerId: null,
    servers: { used: 0, allowed: 0 },
    cloudEnvironments: { used: 0, allowed: 0 },
    people: [
      person({
        id: "p7",
        name: "John Doe",
        email: "j.doe.signup@mail.example",
        role: "owner",
        verified: false,
        joinedAt: "2026-12-11T22:15:00Z",
        lastSignInAt: null,
      }),
    ],
  },
  {
    ...base,
    id: "org_fabrikam",
    name: "Fabrikam Studio",
    createdAt: "2026-05-09T07:10:00Z",
    plan: "starter",
    state: { kind: "payment-failing" },
    firstPaidAt: "2026-06-08T07:30:00Z",
    trialStartedAt: "2026-05-09T07:30:00Z",
    trialEndsAt: "2026-06-08T07:30:00Z",
    servers: { used: 3, allowed: 3 },
    cloudEnvironments: { used: 1, allowed: 3 },
    cloudAccounts: 1,
    projects: 4,
    people: [
      person({
        id: "p8",
        name: "Marco Bellini",
        email: "marco@fabrikam.example",
        role: "owner",
        lastSignInAt: "2026-11-29T10:00:00Z",
      }),
      person({
        id: "p9",
        name: "Sofia Nunes",
        email: "sofia@fabrikam.example",
        lastSignInAt: "2026-12-09T12:30:00Z",
      }),
    ],
  },
  {
    ...base,
    id: "org_tailspin",
    name: "Tailspin Toys",
    createdAt: "2026-02-03T15:00:00Z",
    plan: "starter",
    state: { kind: "suspended" },
    firstPaidAt: "2026-02-03T15:20:00Z",
    servers: { used: 2, allowed: 3 },
    cloudEnvironments: { used: 0, allowed: 3 },
    projects: 3,
    suspension: {
      reason: "Crypto mining on a Bought Server after two warnings.",
      suspendedAt: "2026-12-08T09:00:00Z",
    },
    people: [
      person({
        id: "p10",
        name: "Ray Tan",
        email: "ray@tailspin.example",
        role: "owner",
        lastSignInAt: "2026-12-08T09:30:00Z",
      }),
    ],
    history: [
      {
        id: "h2",
        at: "2026-12-08T09:00:00Z",
        operator: "ops@octabyte.example",
        act: "Suspended",
        detail: "Crypto mining on a Bought Server after two warnings.",
      },
      {
        id: "h3",
        at: "2026-12-07T18:20:00Z",
        operator: "ops@octabyte.example",
        act: "Powered off a Bought Server",
        detail: "tailspin-1 · Mining traffic reported by the provider.",
      },
      {
        id: "h4",
        at: "2026-11-30T10:00:00Z",
        operator: "sam@octabyte.example",
        act: "Forwarded an abuse report",
        detail: "Mining traffic reported by the provider. Deadline 2026-12-03.",
      },
    ],
  },
  {
    ...base,
    id: "org_contoso",
    name: "Contoso Health",
    createdAt: "2025-11-20T09:00:00Z",
    plan: "enterprise",
    state: { kind: "paid" },
    enterprise: true,
    stripeCustomerId: null,
    servers: { used: 18, allowed: 25 },
    cloudEnvironments: { used: 9, allowed: 15 },
    cloudAccounts: 3,
    projects: 22,
    people: [
      person({
        id: "p11",
        name: "Grace Liu",
        email: "grace@contoso.example",
        role: "owner",
        method: "SSO",
        twoFactor: true,
        lastSignInAt: "2026-12-12T09:10:00Z",
      }),
      person({
        id: "p12",
        name: "Ben Okafor",
        email: "ben@contoso.example",
        role: "admin",
        method: "SSO",
        lastSignInAt: "2026-12-13T05:00:00Z",
      }),
    ],
    history: [
      {
        id: "h5",
        at: "2026-01-04T12:00:00Z",
        operator: "sam@octabyte.example",
        act: "Set Enterprise",
        detail: "25 Servers · 15 Cloud Environments",
      },
    ],
  },
  {
    ...base,
    id: "org_wingtip",
    name: "Wingtip",
    createdAt: "2026-08-17T11:00:00Z",
    plan: null,
    state: { kind: "lapsed" },
    deletesOn: "2026-12-29T00:00:00Z",
    trialStartedAt: "2026-08-17T11:10:00Z",
    trialEndsAt: "2026-09-16T11:10:00Z",
    servers: { used: 1, allowed: 0 },
    cloudEnvironments: { used: 0, allowed: 0 },
    projects: 1,
    people: [
      person({
        id: "p13",
        name: "Alex Kim",
        email: "alex@wingtip.example",
        role: "owner",
        lastSignInAt: "2026-11-02T08:00:00Z",
      }),
    ],
  },
];
