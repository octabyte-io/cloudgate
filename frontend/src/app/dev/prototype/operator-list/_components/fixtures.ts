import type {
  OperatorOrganization,
  OperatorState,
} from "@/lib/api/endpoints/operator";

/**
 * Made-up Organizations. The mix is the Hosted instance's own: a few that pay,
 * a few on trial, and more that signed up and never took a plan. The awkward
 * cases are here on purpose: a long name with a long address, an Attached
 * Organization, an unverified owner, a suspension, and a sign-in never recorded.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms: number) => new Date(Date.now() - ms).toISOString();

type Seed = Pick<OperatorOrganization, "id" | "name" | "ownerEmail"> &
  Partial<OperatorOrganization> & { signedIn: number | null; age: number };

function organization({ signedIn, age, ...seed }: Seed): OperatorOrganization {
  return {
    ownerName: "",
    ownerEmailVerified: true,
    memberCount: 1,
    people: [{ name: "", email: seed.ownerEmail }],
    plan: null,
    state: { kind: "none" },
    trialUsed: false,
    servers: { used: 0, allowed: 0 },
    cloudEnvironments: { used: 0, allowed: 0 },
    enterprise: false,
    suspension: null,
    paidBy: null,
    attached: [],
    ...seed,
    createdAt: ago(age),
    lastSignInAt: signedIn === null ? null : ago(signedIn),
  };
}

const trial = (days: number): OperatorState => ({
  kind: "trial",
  endsAt: ago(-days * DAY),
});

export function organizations(): OperatorOrganization[] {
  return [
    organization({
      id: "northwind",
      name: "Northwind Studio",
      ownerEmail: "maya@northwind.example",
      signedIn: 4 * MINUTE,
      age: 38 * DAY,
    }),
    organization({
      id: "harbor",
      name: "Harbor Analytics",
      ownerEmail: "ops@harbor.example",
      signedIn: 26 * MINUTE,
      age: 210 * DAY,
      plan: "business",
      state: { kind: "paid" },
      servers: { used: 4, allowed: 5 },
      cloudEnvironments: { used: 2, allowed: 5 },
      memberCount: 6,
      attached: [{ id: "harbor-labs", name: "Harbor Labs" }],
    }),
    organization({
      id: "tidewater",
      name: "Tidewater",
      ownerEmail: "ines@tidewater.example",
      signedIn: 3 * HOUR,
      age: 11 * DAY,
      plan: "business",
      state: trial(19),
      servers: { used: 1, allowed: 3 },
      cloudEnvironments: { used: 1, allowed: 3 },
      memberCount: 2,
    }),
    organization({
      id: "fernway",
      name: "My Organization",
      ownerEmail: "marketing.department@fernway-industries.example",
      signedIn: null,
      age: 19 * HOUR,
      ownerEmailVerified: false,
    }),
    organization({
      id: "lattice",
      name: "Lattice & Loom",
      ownerEmail: "tom@latticeloom.example",
      signedIn: 9 * HOUR,
      age: 95 * DAY,
      plan: "starter",
      state: { kind: "payment-failing" },
      servers: { used: 3, allowed: 3 },
      cloudEnvironments: { used: 0, allowed: 3 },
    }),
    organization({
      id: "harbor-labs",
      name: "Harbor Labs",
      ownerEmail: "ops@harbor.example",
      signedIn: 2 * DAY,
      age: 120 * DAY,
      plan: "business",
      state: { kind: "paid" },
      servers: { used: 1, allowed: 5 },
      paidBy: { id: "harbor", name: "Harbor Analytics" },
      memberCount: 3,
    }),
    organization({
      id: "quarry",
      name: "Quarry Freight and Logistics International",
      ownerEmail: "it.infrastructure@quarryfreight.example",
      signedIn: 1 * DAY,
      age: 300 * DAY,
      plan: "enterprise",
      state: { kind: "paid" },
      enterprise: true,
      servers: { used: 14, allowed: 20 },
      cloudEnvironments: { used: 6, allowed: 10 },
      memberCount: 22,
    }),
    organization({
      id: "pinebox",
      name: "Pinebox",
      ownerEmail: "sam@pinebox.example",
      signedIn: 5 * DAY,
      age: 160 * DAY,
      plan: "business",
      state: { kind: "moves-to-starter", on: ago(-8 * DAY) },
      servers: { used: 2, allowed: 3 },
    }),
    organization({
      id: "oakline",
      name: "Oakline",
      ownerEmail: "hello@oakline.example",
      signedIn: 6 * DAY,
      age: 24 * DAY,
    }),
    organization({
      id: "copperfield",
      name: "Copperfield Games",
      ownerEmail: "dev@copperfield.example",
      signedIn: 17 * DAY,
      age: 75 * DAY,
      state: { kind: "suspended" },
      plan: "starter",
      suspension: {
        reason: "Outbound port scan, no answer to two warnings.",
        suspendedAt: ago(3 * DAY),
      },
      servers: { used: 1, allowed: 3 },
    }),
    organization({
      id: "brightside",
      name: "Brightside Clinic",
      ownerEmail: "admin@brightside.example",
      signedIn: 41 * DAY,
      age: 130 * DAY,
      state: { kind: "lapsed" },
      servers: { used: 2, allowed: 0 },
    }),
    organization({
      id: "marlow",
      name: "Marlow Test",
      ownerEmail: "jo@marlow.example",
      signedIn: null,
      age: 33 * DAY,
    }),
  ];
}
