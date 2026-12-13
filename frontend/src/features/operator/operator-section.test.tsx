import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { Component } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { formatDay } from "@/lib/api/endpoints/billing";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";

const mode = vi.hoisted(() => ({
  current: { data: "hosted" as "hosted" | "self-hosted", isPending: false },
}));
const api = vi.hoisted(() => ({
  access: vi.fn(),
  organizations: vi.fn(),
  // The Bought Servers section under the list; its own tests are
  // `bought-servers-section.test.tsx`.
  boughtServers: vi.fn(() =>
    Promise.resolve({
      exchangeRate: null,
      costsRead: true,
      marginFloorPercent: 10,
      servers: [],
    }),
  ),
  // Machines nothing owns, under it: `orphan-machines-section.test.tsx`.
  orphanMachines: vi.fn(() => Promise.resolve([])),
  boughtServerSettings: vi.fn(() =>
    Promise.resolve({
      markupPercent: 20,
      marginFloorPercent: 10,
      reverseDnsDomain: "servers.octabyte.test",
    }),
  ),
}));
// The open abuse reports (#1401) between the two sections; their own tests
// are `abuse-reports.test.tsx`, and Forward abuse report is on the detail
// page (`organization-detail.test.tsx`).
const abuseApi = vi.hoisted(() => ({
  reports: vi.fn(() => Promise.resolve([])),
  forward: vi.fn(),
  close: vi.fn(),
  powerOff: vi.fn(),
  powerOn: vi.fn(),
}));
const invalidated = vi.hoisted(() => vi.fn());
const NOT_FOUND = "NEXT_NOT_FOUND";

vi.mock("@/lib/api/use-instance-mode", () => ({
  useInstanceMode: () => mode.current,
}));
vi.mock("@/lib/api/endpoints/operator", () => ({ operatorApi: api }));
vi.mock("@/lib/api/endpoints/operator-abuse", () => ({
  operatorAbuseApi: abuseApi,
}));
vi.mock("@/lib/api/use-invalidate", () => ({
  useInvalidate: () => ({
    operatorOrganizations: invalidated,
    operatorAbuseReports: invalidated,
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error(NOT_FOUND);
  },
}));

const { OperatorSection } = await import("./operator-section");
const { useIsOperator } = await import("./use-operator");

afterEach(() => {
  cleanup();
  api.access.mockReset();
  api.organizations.mockReset();
  invalidated.mockReset();
  mode.current = { data: "hosted", isPending: false };
});

const HOPPER: OperatorOrganization = {
  id: "org-hopper",
  name: "Hopper Labs",
  createdAt: "2026-10-01T09:00:00.000Z",
  ownerEmail: "grace@example.com",
  ownerName: "Grace Hopper",
  ownerEmailVerified: true,
  lastSignInAt: "2026-12-10T08:12:00.000Z",
  memberCount: 2,
  plan: "business",
  state: { kind: "payment-failing" },
  trialUsed: true,
  servers: { used: 2, allowed: 4 },
  cloudEnvironments: { used: 1, allowed: 4 },
  enterprise: false,
  suspension: null,
  paidBy: null,
  attached: [],
};

const WU: OperatorOrganization = {
  id: "org-wu",
  name: "Wu Contracting",
  createdAt: "2026-10-02T09:00:00.000Z",
  ownerEmail: "lin@example.com",
  ownerName: "Lin Wu",
  ownerEmailVerified: true,
  lastSignInAt: "2026-11-01T08:00:00.000Z",
  memberCount: 1,
  plan: "enterprise",
  state: { kind: "suspended" },
  trialUsed: true,
  servers: { used: 0, allowed: 10 },
  cloudEnvironments: { used: 0, allowed: 5 },
  enterprise: true,
  suspension: {
    reason: "Crypto mining against the terms",
    suspendedAt: "2026-11-01T09:00:00.000Z",
  },
  paidBy: null,
  attached: [],
};

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Renders the section, catching the not-found the page throws for a non-Operator. */
function renderSection(): { notFound: () => boolean } {
  let thrown = false;
  class Boundary extends Component<
    { children: React.ReactNode },
    { failed: boolean }
  > {
    state = { failed: false };
    static getDerivedStateFromError() {
      return { failed: true };
    }
    componentDidCatch(error: Error) {
      if (error.message === NOT_FOUND) thrown = true;
    }
    render() {
      return this.state.failed ? null : this.props.children;
    }
  }
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(
    <Boundary>
      <OperatorSection />
    </Boundary>,
    { wrapper },
  );
  return { notFound: () => thrown };
}

/** The value under an account fact's name, on one Organization's entry. */
function factOf(row: HTMLElement, term: string): string | undefined {
  const value = row.querySelector(`[data-fact="${term}"] dd`);
  if (!value) return undefined;
  // A State pill's glyph is decoration (aria-hidden); the word is the State.
  const copy = value.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll('[aria-hidden="true"]')
    .forEach((mark) => mark.remove());
  return copy.textContent ?? undefined;
}

/**
 * The Operator page in the console (ADR-0050): only on the Hosted
 * instance and only for an Operator. Anybody else gets the not-found screen,
 * and a Self-hosted console never even asks.
 */
describe("OperatorSection", () => {
  it("lists every Organization's account facts for an Operator", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([HOPPER, WU]);

    renderSection();

    const table = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    const hopper = within(table).getByText("Hopper Labs").closest("li");
    expect(hopper).not.toBeNull();
    const cells = within(hopper as HTMLElement);
    expect(cells.getByText("grace@example.com")).toBeDefined();
    expect(cells.getByText("Business")).toBeDefined();
    expect(cells.getByText("Payment failing")).toBeDefined();
    expect(cells.getByText("2 of 4")).toBeDefined();
    expect(cells.getByText("1 of 4")).toBeDefined();
    // Not Enterprise: no chip by its name.
    expect(
      (hopper as HTMLElement).querySelector('[data-slot="chip"]'),
    ).toBeNull();

    const wu = within(
      within(table).getByText("Wu Contracting").closest("li") as HTMLElement,
    );
    // The chip by its name, and its Plan.
    expect(wu.getAllByText("Enterprise")).toHaveLength(2);
    expect(wu.getByText("0 of 10")).toBeDefined();
    expect(wu.getByText("Yes")).toBeDefined();
  });

  it('shows each Organization\'s Last sign-in, and "Not recorded yet" where it has none', async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([
      HOPPER,
      { ...WU, lastSignInAt: null },
    ]);

    renderSection();

    const list = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    const hopper = within(list).getByText("Hopper Labs").closest("li");
    const signedIn = (hopper as HTMLElement).querySelector(
      '[data-fact="Last sign-in"] time',
    );
    expect(signedIn?.getAttribute("dateTime")).toBe("2026-12-10T08:12:00.000Z");
    const wu = within(list).getByText("Wu Contracting").closest("li");
    expect(factOf(wu as HTMLElement, "Last sign-in")).toBe("Not recorded yet");
  });

  it("marks an owner whose email is not verified, and no other", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([
      HOPPER,
      { ...WU, ownerEmailVerified: false },
    ]);

    renderSection();

    const list = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    const wu = within(
      within(list).getByText("Wu Contracting").closest("li") as HTMLElement,
    );
    expect(wu.getByText("Lin Wu")).toBeDefined();
    expect(wu.getByText("Email not verified")).toBeDefined();
    const hopper = within(
      within(list).getByText("Hopper Labs").closest("li") as HTMLElement,
    );
    expect(hopper.getByText("Grace Hopper")).toBeDefined();
    expect(hopper.queryByText("Email not verified")).toBeNull();
  });

  it("is not found for a person who is not an Operator, and lists nothing", async () => {
    api.access.mockResolvedValue({ operator: false });

    const section = renderSection();

    await waitFor(() => expect(section.notFound()).toBe(true));
    expect(api.organizations).not.toHaveBeenCalled();
  });

  it("is not found on a Self-hosted instance, without asking the backend anything", async () => {
    mode.current = { data: "self-hosted", isPending: false };

    const section = renderSection();

    await waitFor(() => expect(section.notFound()).toBe(true));
    expect(api.access).not.toHaveBeenCalled();
    expect(api.organizations).not.toHaveBeenCalled();
  });
});

describe("OperatorSection: Plan, State and Trial used", () => {
  const ENDS = "2026-12-05T09:00:00.000Z";
  const day = formatDay(ENDS);

  function org(
    name: string,
    fields: Partial<OperatorOrganization>,
  ): OperatorOrganization {
    return { ...HOPPER, id: `org-${name}`, name, ...fields };
  }

  it.each<[string, Partial<OperatorOrganization>, string, string, string]>([
    [
      "Fresh",
      { plan: null, state: { kind: "none" }, trialUsed: false },
      "None",
      "None",
      "No",
    ],
    [
      "Trialing",
      { state: { kind: "trial", endsAt: ENDS } },
      "Business",
      `Trial, ends ${day}`,
      "Yes",
    ],
    [
      "Paying",
      { plan: "starter", state: { kind: "paid" } },
      "Starter",
      "Paid",
      "Yes",
    ],
    [
      "Failing",
      { state: { kind: "payment-failing" } },
      "Business",
      "Payment failing",
      "Yes",
    ],
    [
      "Ending",
      { state: { kind: "ends", endsAt: ENDS } },
      "Business",
      `Ends on ${day}`,
      "Yes",
    ],
    [
      "Moving",
      { state: { kind: "moves-to-starter", on: ENDS } },
      "Business",
      `Moves to Starter on ${day}`,
      "Yes",
    ],
    [
      "Gone",
      { plan: null, state: { kind: "lapsed" } },
      "None",
      "Lapsed",
      "Yes",
    ],
  ])(
    "shows %s in plain words",
    async (name, fields, plan, state, trialUsed) => {
      api.access.mockResolvedValue({ operator: true });
      api.organizations.mockResolvedValue([org(name, fields)]);
      renderSection();

      const list = await screen.findByRole("list", {
        name: "Organizations on this instance",
      });
      const row = within(list).getByText(name).closest("li") as HTMLElement;
      const cellUnder = (term: string) => factOf(row, term);
      expect(cellUnder("Plan")).toBe(plan);
      expect(cellUnder("State")).toBe(state);
      expect(cellUnder("Trial used")).toBe(trialUsed);
      expect(row.textContent).not.toMatch(/past_due|trialing|canceled/);
    },
  );
});

describe("OperatorSection: a row opens its detail page", () => {
  async function rowOf(name: string) {
    const table = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    return within(within(table).getByText(name).closest("li") as HTMLElement);
  }

  it("links each Organization's name to its detail page", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([HOPPER, WU]);
    renderSection();

    const hopper = await rowOf("Hopper Labs");
    expect(
      hopper.getByRole("link", { name: "Hopper Labs" }).getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-hopper");
    const wu = await rowOf("Wu Contracting");
    expect(
      wu.getByRole("link", { name: "Wu Contracting" }).getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-wu");
  });

  it("offers no write on any row: Suspend, Lift, Enterprise and Forward abuse report are on the detail page", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([HOPPER, WU]);
    renderSection();

    const table = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    expect(within(table).queryAllByRole("button")).toHaveLength(0);
  });

  it("shows a suspension and its reason on the row", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([HOPPER, WU]);
    renderSection();

    const wu = await rowOf("Wu Contracting");
    // The State, and the chip beside the reason.
    expect(wu.getAllByText("Suspended")).toHaveLength(2);
    expect(wu.getByText("Crypto mining against the terms")).toBeDefined();
    const hopper = await rowOf("Hopper Labs");
    expect(hopper.queryByText("Suspended")).toBeNull();
  });
});

/**
 * Paying and Attached Organizations (ADR-0059): the list stays flat; an
 * Attached row reads "Paid by" with its share of the pool, a Paying row the
 * whole pool and how many it pays for, and the Enterprise and suspension
 * boxes name or count the Attached Organizations. Nothing on the page
 * attaches, detaches or re-points one.
 */
describe("OperatorSection: Paying and Attached Organizations", () => {
  const ACME: OperatorOrganization = {
    ...HOPPER,
    id: "org-acme",
    name: "Acme",
    plan: "business",
    state: { kind: "paid" },
    servers: { used: 5, allowed: 10 },
    cloudEnvironments: { used: 3, allowed: 10 },
    attached: [
      { id: "org-turing", name: "Turing Works" },
      { id: "org-babbage", name: "Babbage & Co" },
    ],
  };
  const TURING: OperatorOrganization = {
    ...HOPPER,
    id: "org-turing",
    name: "Turing Works",
    plan: "business",
    state: { kind: "paid" },
    trialUsed: true,
    servers: { used: 2, allowed: 10 },
    cloudEnvironments: { used: 0, allowed: 10 },
    paidBy: { id: "org-acme", name: "Acme" },
  };
  const BABBAGE: OperatorOrganization = {
    ...TURING,
    id: "org-babbage",
    name: "Babbage & Co",
    state: { kind: "suspended" },
    servers: { used: 1, allowed: 10 },
    suspension: {
      reason: "Spam relay",
      suspendedAt: "2026-11-01T09:00:00.000Z",
    },
  };

  async function cellsOf(name: string) {
    const list = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    const row = within(list).getByText(name).closest("li") as HTMLElement;
    return (term: string) => factOf(row, term);
  }

  it("keeps the list flat, a Paying row with the whole pool and Attached rows with their share", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organizations.mockResolvedValue([ACME, TURING, BABBAGE]);
    renderSection();

    const table = await screen.findByRole("list", {
      name: "Organizations on this instance",
    });
    // One row each, none nested under another.
    expect(within(table).getAllByRole("listitem")).toHaveLength(3);

    const acme = await cellsOf("Acme");
    expect(acme("Plan")).toBe("Business, pays for 2");
    expect(acme("Servers")).toBe("5 of 10");
    expect(acme("Cloud Environments")).toBe("3 of 10");

    const turing = await cellsOf("Turing Works");
    expect(turing("Plan")).toBe("Paid by Acme");
    expect(turing("State")).toBe("Paid");
    expect(turing("Trial used")).toBe("Yes");
    expect(turing("Servers")).toBe("2 of Acme's 10");
    expect(turing("Cloud Environments")).toBe("0 of Acme's 10");

    const babbage = await cellsOf("Babbage & Co");
    expect(babbage("Plan")).toBe("Paid by Acme");
    expect(babbage("State")).toBe("Suspended");
    expect(babbage("Servers")).toBe("1 of Acme's 10");
  });
});

describe("useIsOperator", () => {
  function Probe() {
    const { operator, pending } = useIsOperator();
    return (
      <p>{pending ? "pending" : operator ? "operator" : "not an operator"}</p>
    );
  }

  it("answers yes only on the Hosted instance, for a person the backend says is one", async () => {
    api.access.mockResolvedValue({ operator: true });
    render(<Probe />, { wrapper });
    expect(await screen.findByText("operator")).toBeDefined();
    cleanup();

    mode.current = { data: "self-hosted", isPending: false };
    render(<Probe />, { wrapper });
    expect(screen.getByText("not an operator")).toBeDefined();
    expect(api.access).toHaveBeenCalledTimes(1);
  });
});
