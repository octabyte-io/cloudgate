import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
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
  people: [
    { name: "Ida Rhodes", email: "ida@hopper.test" },
    { name: "Grace Hopper", email: "grace@example.com" },
  ],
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
  people: [{ name: "Lin Wu", email: "lin@example.com" }],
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

function org(
  name: string,
  fields: Partial<OperatorOrganization> = {},
): OperatorOrganization {
  return { ...HOPPER, id: `org-${name}`, name, ...fields };
}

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

/** Lists these Organizations to an Operator and waits for the table. */
async function listed(...organizations: OperatorOrganization[]) {
  api.access.mockResolvedValue({ operator: true });
  api.organizations.mockResolvedValue(organizations);
  renderSection();
  return screen.findByRole("table", { name: "Organizations on this instance" });
}

/** The words a cell reads, without a pill's decorative glyph. */
function wordsOf(cell: Element): string {
  const copy = cell.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll('[aria-hidden="true"]')
    .forEach((mark) => mark.remove());
  return copy.textContent ?? "";
}

/** The Organizations' names, top to bottom, as the table orders them. */
function namesIn(table: HTMLElement): string[] {
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("link")[0].textContent ?? "");
}

/** One Organization's cell under a column's head. */
function cellOf(table: HTMLElement, name: string, head: string): Element {
  const heads = within(table)
    .getAllByRole("columnheader")
    .map((th) => th.textContent);
  const column = heads.indexOf(head);
  expect(column, `no "${head}" column`).toBeGreaterThanOrEqual(0);
  const row = within(table).getByRole("link", { name }).closest("tr");
  expect(row).not.toBeNull();
  return within(row as HTMLElement).getAllByRole("cell")[column];
}

const sortBy = (head: string) =>
  fireEvent.click(screen.getByRole("button", { name: head }));

const search = (text: string) =>
  fireEvent.change(screen.getByLabelText("Search Organizations"), {
    target: { value: text },
  });

const show = (filter: RegExp | string) =>
  fireEvent.click(
    within(screen.getByRole("group", { name: "Show" })).getByRole("button", {
      name: filter,
    }),
  );

/**
 * The Operator page in the console (ADR-0050): only on the Hosted
 * instance and only for an Operator. Anybody else gets the not-found screen,
 * and a Self-hosted console never even asks.
 */
describe("OperatorSection", () => {
  it("lists every Organization's account facts in a table for an Operator", async () => {
    const table = await listed(HOPPER, WU);

    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((th) => th.textContent),
    ).toEqual([
      "Organization",
      "State",
      "Plan",
      "Last sign-in",
      "Servers",
      "Created",
    ]);
    const hopper = cellOf(table, "Hopper Labs", "Organization");
    expect(
      within(hopper as HTMLElement).getByText("grace@example.com"),
    ).toBeDefined();
    // Not Enterprise, not Attached: no chip by its name.
    expect(hopper.querySelector('[data-slot="chip"]')).toBeNull();
    expect(wordsOf(cellOf(table, "Hopper Labs", "State"))).toBe(
      "Payment failing",
    );
    expect(wordsOf(cellOf(table, "Hopper Labs", "Plan"))).toBe("Business");
    expect(wordsOf(cellOf(table, "Hopper Labs", "Servers"))).toBe("2 of 4");
    expect(
      cellOf(table, "Hopper Labs", "Created")
        .querySelector("time")
        ?.getAttribute("dateTime"),
    ).toBe("2026-10-01T09:00:00.000Z");

    const wu = cellOf(table, "Wu Contracting", "Organization");
    expect(within(wu as HTMLElement).getByText("Enterprise")).toBeDefined();
    expect(wordsOf(cellOf(table, "Wu Contracting", "Plan"))).toBe("Enterprise");
    expect(wordsOf(cellOf(table, "Wu Contracting", "State"))).toBe("Suspended");
    expect(wordsOf(cellOf(table, "Wu Contracting", "Servers"))).toBe("0 of 10");
  });

  it('shows each Organization\'s Last sign-in, and "Not recorded yet" where it has none', async () => {
    const table = await listed(HOPPER, { ...WU, lastSignInAt: null });

    expect(
      cellOf(table, "Hopper Labs", "Last sign-in")
        .querySelector("time")
        ?.getAttribute("dateTime"),
    ).toBe("2026-12-10T08:12:00.000Z");
    expect(wordsOf(cellOf(table, "Wu Contracting", "Last sign-in"))).toBe(
      "Not recorded yet",
    );
  });

  it("marks an owner whose email is not verified, and no other", async () => {
    const table = await listed(HOPPER, { ...WU, ownerEmailVerified: false });

    // Under the owner's address in the Organization cell, not a column.
    expect(
      within(cellOf(table, "Wu Contracting", "Organization") as HTMLElement).getByText(
        "Email not verified",
      ),
    ).toBeDefined();
    expect(
      within(cellOf(table, "Hopper Labs", "Organization") as HTMLElement).queryByText(
        "Email not verified",
      ),
    ).toBeNull();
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

  it("stacks each Organization into label and value rows on a phone", async () => {
    // jsdom lays nothing out, so the table container reports what a phone
    // did: a table wider than its card (`data-table.test.tsx`).
    const at = (scroll: number, client: number) => ({
      scrollWidth: scroll,
      clientWidth: client,
    });
    for (const key of ["scrollWidth", "clientWidth"] as const) {
      Object.defineProperty(HTMLElement.prototype, key, {
        configurable: true,
        get(this: HTMLElement) {
          return this.dataset.slot === "table-container"
            ? at(900, 358)[key]
            : 0;
        },
      });
    }
    try {
      api.access.mockResolvedValue({ operator: true });
      api.organizations.mockResolvedValue([HOPPER]);
      renderSection();

      const stack = await screen.findByRole("list", {
        name: "Organizations on this instance",
      });
      expect(screen.queryByRole("table")).toBeNull();
      const item = stack.querySelector("li") as HTMLElement;
      expect(
        within(item).getByRole("link", { name: "Hopper Labs" }),
      ).toBeDefined();
      expect(
        [...item.querySelectorAll("dt")].map((dt) => dt.textContent),
      ).toEqual([
        "State",
        "Plan",
        "Last sign-in",
        "Servers",
        "Created",
      ]);
    } finally {
      // The widths are `Element.prototype`'s, so the override is the only
      // own property here: dropping it puts jsdom's back.
      for (const key of ["scrollWidth", "clientWidth"]) {
        Reflect.deleteProperty(HTMLElement.prototype, key);
      }
    }
  });
});

describe("OperatorSection: sort", () => {
  const ADA = org("Ada Corp", {
    lastSignInAt: "2026-12-01T10:00:00.000Z",
    servers: { used: 3, allowed: 4 },
    createdAt: "2026-09-01T09:00:00.000Z",
  });
  const CERN = org("Cern Group", {
    lastSignInAt: null,
    servers: { used: 1, allowed: 4 },
    createdAt: "2026-11-01T09:00:00.000Z",
  });
  const BYTE = org("Byte Works", {
    lastSignInAt: "2026-12-12T10:00:00.000Z",
    servers: { used: 7, allowed: 10 },
    createdAt: "2026-10-01T09:00:00.000Z",
  });

  it("orders by Last sign-in, newest first, with none recorded last", async () => {
    const table = await listed(ADA, CERN, BYTE);

    expect(namesIn(table)).toEqual(["Byte Works", "Ada Corp", "Cern Group"]);
    expect(
      within(table)
        .getByRole("columnheader", { name: "Last sign-in" })
        .getAttribute("aria-sort"),
    ).toBe("descending");
  });

  it("sorts by name", async () => {
    const table = await listed(CERN, ADA, BYTE);

    sortBy("Organization");
    expect(namesIn(table)).toEqual(["Ada Corp", "Byte Works", "Cern Group"]);
    sortBy("Organization");
    expect(namesIn(table)).toEqual(["Cern Group", "Byte Works", "Ada Corp"]);
  });

  it("sorts by Servers", async () => {
    const table = await listed(ADA, CERN, BYTE);

    sortBy("Servers");
    expect(namesIn(table)).toEqual(["Cern Group", "Ada Corp", "Byte Works"]);
  });

  it("sorts by Created", async () => {
    const table = await listed(CERN, BYTE, ADA);

    sortBy("Created");
    expect(namesIn(table)).toEqual(["Ada Corp", "Byte Works", "Cern Group"]);
  });

  it("sorts by Last sign-in, oldest first, on a second click", async () => {
    const table = await listed(ADA, CERN, BYTE);

    sortBy("Last sign-in");
    expect(namesIn(table)).toEqual(["Cern Group", "Ada Corp", "Byte Works"]);
  });
});

describe("OperatorSection: search", () => {
  it("finds an Organization by a person's email who is not its owner", async () => {
    const table = await listed(HOPPER, WU);

    search("ida@hopper");

    expect(namesIn(table)).toEqual(["Hopper Labs"]);
    expect(screen.getByText("1 of 2")).toBeDefined();
  });

  it("finds an Organization by a person's name, its own name, or its owner's email", async () => {
    const table = await listed(HOPPER, WU);

    search("ida rhodes");
    expect(namesIn(table)).toEqual(["Hopper Labs"]);
    search("WU CONTR");
    expect(namesIn(table)).toEqual(["Wu Contracting"]);
    search("lin@example");
    expect(namesIn(table)).toEqual(["Wu Contracting"]);
    search("");
    expect(namesIn(table)).toEqual(["Hopper Labs", "Wu Contracting"]);
    expect(screen.getByText("2 Organizations")).toBeDefined();
  });

  it("says so when no Organization matches", async () => {
    await listed(HOPPER, WU);

    search("nobody@nowhere.test");

    expect(
      screen.getByText(
        "No Organization or person in one matches “nobody@nowhere.test”.",
      ),
    ).toBeDefined();
  });
});

describe("OperatorSection: filter", () => {
  const TRIALING = org("Trialing", {
    state: { kind: "trial", endsAt: "2026-12-20T09:00:00.000Z" },
  });
  const PAYING = org("Paying", { state: { kind: "paid" } });
  const ENDING = org("Ending", {
    state: { kind: "ends", endsAt: "2026-12-20T09:00:00.000Z" },
  });
  const FAILING = org("Failing", { state: { kind: "payment-failing" } });
  const LAPSED = org("Lapsed", { plan: null, state: { kind: "lapsed" } });
  const SUSPENDED = org("Suspended", { state: { kind: "suspended" } });
  const UNVERIFIED = org("Unverified", {
    plan: null,
    state: { kind: "none" },
    ownerEmailVerified: false,
  });
  const ALL = [
    TRIALING,
    PAYING,
    ENDING,
    FAILING,
    LAPSED,
    SUSPENDED,
    UNVERIFIED,
  ];
  const sorted = (names: string[]) => [...names].sort();

  it("shows all of them at first", async () => {
    const table = await listed(...ALL);

    expect(sorted(namesIn(table))).toEqual(sorted(ALL.map((o) => o.name)));
    expect(
      within(screen.getByRole("group", { name: "Show" }))
        .getByRole("button", { name: "All" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
  });

  it("narrows to the Organizations on a free trial", async () => {
    const table = await listed(...ALL);

    show("Trial");

    expect(namesIn(table)).toEqual(["Trialing"]);
  });

  it("narrows to the Organizations paying for their plan", async () => {
    const table = await listed(...ALL);

    show("Paid");

    expect(sorted(namesIn(table))).toEqual(["Ending", "Paying"]);
  });

  it("counts and narrows to those needing attention: payment failing, lapsed, suspended, or an unverified owner", async () => {
    const table = await listed(...ALL);

    expect(
      within(screen.getByRole("group", { name: "Show" })).getByRole("button", {
        name: "Needs attention (4)",
      }),
    ).toBeDefined();
    show(/Needs attention/);

    expect(sorted(namesIn(table))).toEqual([
      "Failing",
      "Lapsed",
      "Suspended",
      "Unverified",
    ]);
  });

  it("applies the search within the filter", async () => {
    const table = await listed(
      ...ALL,
      org("Quiet Trial", {
        state: { kind: "trial", endsAt: "2026-12-20T09:00:00.000Z" },
        people: [{ name: "Alan Turing", email: "alan@quiet.test" }],
      }),
    );

    show("Trial");
    search("alan@");

    expect(namesIn(table)).toEqual(["Quiet Trial"]);
  });
});

describe("OperatorSection: Plan and State in plain words", () => {
  const ENDS = "2026-12-05T09:00:00.000Z";
  const day = formatDay(ENDS);

  it.each<[string, Partial<OperatorOrganization>, string, string]>([
    ["Fresh", { plan: null, state: { kind: "none" } }, "None", "None"],
    [
      "Trialing",
      { state: { kind: "trial", endsAt: ENDS } },
      "Business",
      `Trial, ends ${day}`,
    ],
    ["Paying", { plan: "starter", state: { kind: "paid" } }, "Starter", "Paid"],
    [
      "Failing",
      { state: { kind: "payment-failing" } },
      "Business",
      "Payment failing",
    ],
    [
      "Ending",
      { state: { kind: "ends", endsAt: ENDS } },
      "Business",
      `Ends on ${day}`,
    ],
    [
      "Moving",
      { state: { kind: "moves-to-starter", on: ENDS } },
      "Business",
      `Moves to Starter on ${day}`,
    ],
    ["Gone", { plan: null, state: { kind: "lapsed" } }, "None", "Lapsed"],
  ])("shows %s in plain words", async (name, fields, plan, state) => {
    const table = await listed(org(name, fields));

    expect(wordsOf(cellOf(table, name, "Plan"))).toBe(plan);
    expect(wordsOf(cellOf(table, name, "State"))).toBe(state);
    expect(table.textContent).not.toMatch(/past_due|trialing|canceled/);
  });
});

describe("OperatorSection: a row opens its detail page", () => {
  it("links each Organization's name to its detail page", async () => {
    const table = await listed(HOPPER, WU);

    expect(
      within(table)
        .getByRole("link", { name: "Hopper Labs" })
        .getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-hopper");
    expect(
      within(table)
        .getByRole("link", { name: "Wu Contracting" })
        .getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-wu");
  });

  it("offers no write on any row: Suspend, Lift, Enterprise and Forward abuse report are on the detail page", async () => {
    const table = await listed(HOPPER, WU);

    for (const row of within(table).getAllByRole("row").slice(1)) {
      expect(within(row).queryAllByRole("button")).toHaveLength(0);
    }
  });
});

/**
 * Paying and Attached Organizations (ADR-0059): the list stays flat; an
 * Attached row is marked "Paid by" by its name with its share of the pool, a
 * Paying row the whole pool and how many it pays for. Nothing on the page
 * attaches, detaches or re-points one.
 */
describe("OperatorSection: Paying and Attached Organizations", () => {
  const ACME = org("Acme", {
    plan: "business",
    state: { kind: "paid" },
    servers: { used: 5, allowed: 10 },
    attached: [
      { id: "org-turing", name: "Turing Works" },
      { id: "org-babbage", name: "Babbage & Co" },
    ],
  });
  const TURING = org("Turing Works", {
    id: "org-turing",
    plan: "business",
    state: { kind: "paid" },
    servers: { used: 2, allowed: 10 },
    paidBy: { id: "org-acme", name: "Acme" },
  });
  const BABBAGE = org("Babbage & Co", {
    ...TURING,
    id: "org-babbage",
    name: "Babbage & Co",
    state: { kind: "suspended" },
    servers: { used: 1, allowed: 10 },
  });

  it("keeps the list flat, a Paying row with the whole pool and Attached rows with their share", async () => {
    const table = await listed(ACME, TURING, BABBAGE);

    // One row each, none nested under another.
    expect(within(table).getAllByRole("row")).toHaveLength(4);

    expect(wordsOf(cellOf(table, "Acme", "Plan"))).toBe("Business, pays for 2");
    expect(wordsOf(cellOf(table, "Acme", "Servers"))).toBe("5 of 10");

    expect(
      within(
        cellOf(table, "Turing Works", "Organization") as HTMLElement,
      ).getByText("Paid by Acme"),
    ).toBeDefined();
    expect(wordsOf(cellOf(table, "Turing Works", "Plan"))).toBe("Business");
    expect(wordsOf(cellOf(table, "Turing Works", "State"))).toBe("Paid");
    expect(wordsOf(cellOf(table, "Turing Works", "Servers"))).toBe(
      "2 of Acme's 10",
    );
    expect(wordsOf(cellOf(table, "Babbage & Co", "State"))).toBe("Suspended");
    expect(wordsOf(cellOf(table, "Babbage & Co", "Servers"))).toBe(
      "1 of Acme's 10",
    );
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
