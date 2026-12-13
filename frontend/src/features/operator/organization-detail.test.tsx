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

import { ApiError } from "@/lib/api/api-error";
import { formatDay } from "@/lib/api/endpoints/billing";
import type { OperatorOrganizationDetail } from "@/lib/api/endpoints/operator";

const mode = vi.hoisted(() => ({
  current: { data: "hosted" as "hosted" | "self-hosted", isPending: false },
}));
const api = vi.hoisted(() => ({
  access: vi.fn(),
  organization: vi.fn(),
  suspend: vi.fn(),
  lift: vi.fn(),
  setEnterprise: vi.fn(),
}));
const abuseApi = vi.hoisted(() => ({
  reports: vi.fn(() => Promise.resolve([])),
  forward: vi.fn(),
  close: vi.fn(),
  powerOff: vi.fn(),
  powerOn: vi.fn(),
}));
const invalidated = vi.hoisted(() => vi.fn());
const invalidatedDetail = vi.hoisted(() => vi.fn());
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
    operatorOrganization: invalidatedDetail,
    operatorAbuseReports: invalidated,
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error(NOT_FOUND);
  },
}));

const { OrganizationDetail } = await import("./organization-detail");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  for (const fn of Object.values(api)) fn.mockReset();
  abuseApi.forward.mockReset();
  invalidated.mockReset();
  invalidatedDetail.mockReset();
  mode.current = { data: "hosted", isPending: false };
});

const HOPPER: OperatorOrganizationDetail = {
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
  billing: {
    trialStartedAt: "2026-09-01T10:00:00.000Z",
    trialEndsAt: "2026-10-01T10:00:00.000Z",
    firstSubscribedAt: "2026-09-01T10:00:00.000Z",
    addOns: 1,
    deletesOn: null,
    stripeCustomerId: "cus_R2x8LmQ4",
    stripeCustomerUrl:
      "https://dashboard.stripe.com/test/customers/cus_R2x8LmQ4",
  },
  usage: {
    cloudAccounts: 1,
    projects: 3,
    boughtServers: [
      {
        id: "bs-1",
        name: "web-1",
        size: "cpx22",
        location: "hel1",
        monthlyCents: 1799,
      },
    ],
  },
  // Out of order on purpose: the card sorts by last sign-in itself.
  people: [
    {
      id: "u-ada",
      name: "Ada Lovelace",
      email: "ada@example.com",
      role: "member",
      emailVerified: true,
      twoFactorEnabled: false,
      signInMethods: ["sso"],
      joinedAt: "2026-11-05T09:00:00.000Z",
      lastSignInAt: null,
    },
    {
      id: "u-grace",
      name: "Grace Hopper",
      email: "grace@example.com",
      role: "owner",
      emailVerified: true,
      twoFactorEnabled: true,
      signInMethods: ["password", "sso"],
      joinedAt: "2026-10-01T09:00:00.000Z",
      lastSignInAt: "2026-12-10T08:12:00.000Z",
    },
    {
      id: "u-ida",
      name: "Ida Rhodes",
      email: "ida@example.com",
      role: "admin",
      emailVerified: false,
      twoFactorEnabled: false,
      signInMethods: ["password"],
      joinedAt: "2026-11-02T09:00:00.000Z",
      lastSignInAt: "2026-12-12T15:21:00.000Z",
    },
  ],
  history: [],
};

const WU: OperatorOrganizationDetail = {
  ...HOPPER,
  id: "org-wu",
  name: "Wu Contracting",
  ownerEmail: "lin@example.com",
  ownerName: "Lin Wu",
  plan: "enterprise",
  state: { kind: "suspended" },
  servers: { used: 0, allowed: 10 },
  cloudEnvironments: { used: 0, allowed: 5 },
  enterprise: true,
  suspension: {
    reason: "Crypto mining against the terms",
    suspendedAt: "2026-11-01T09:00:00.000Z",
  },
  billing: {
    trialStartedAt: null,
    trialEndsAt: null,
    firstSubscribedAt: null,
    addOns: 0,
    deletesOn: null,
    stripeCustomerId: null,
    stripeCustomerUrl: null,
  },
  usage: { cloudAccounts: 0, projects: 0, boughtServers: [] },
};

function wrapper({ children }: { children: React.ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Renders the page, catching the not-found it throws for anybody else. */
function renderDetail(organizationId: string): { notFound: () => boolean } {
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
      <OrganizationDetail organizationId={organizationId} />
    </Boundary>,
    { wrapper },
  );
  return { notFound: () => thrown };
}

function asOperatorOn(detail: OperatorOrganizationDetail) {
  api.access.mockResolvedValue({ operator: true });
  api.organization.mockResolvedValue(detail);
}

/** A card's value under one of its labels, glyphs left out. */
async function factIn(card: string, label: string): Promise<string> {
  const region = await screen.findByRole("region", { name: card });
  const term = within(region).getByText(label, { selector: "dt" });
  const value = term.nextElementSibling as HTMLElement;
  const copy = value.cloneNode(true) as HTMLElement;
  copy
    .querySelectorAll('[aria-hidden="true"]')
    .forEach((mark) => mark.remove());
  return copy.textContent ?? "";
}

/** The page's header, once the Organization has loaded. */
async function header() {
  const title = await screen.findByRole("heading", { level: 1 });
  return within(title.closest("header") as HTMLElement);
}

/**
 * One Organization's detail page (ADR-0100): its name, State, Enterprise
 * and the writes in the header, Billing and Usage in the rail.
 */
describe("OrganizationDetail", () => {
  it("heads the page with its name, State, Enterprise, owner and the four writes", async () => {
    asOperatorOn(WU);
    renderDetail("org-wu");

    const top = await header();
    expect(top.getByRole("heading", { level: 1 }).textContent).toBe(
      "Wu Contracting",
    );
    expect(
      top.getByText("Enterprise", { selector: "[data-slot='chip']" }),
    ).toBeDefined();
    expect(
      top.getByText(
        "Account facts, people and Operator history for the Organization Lin Wu owns.",
      ),
    ).toBeDefined();
    for (const name of [
      "Forward abuse report",
      "Enterprise",
      "Lift suspension",
    ]) {
      expect(top.getByRole("button", { name })).toBeDefined();
    }
    expect(top.queryByRole("button", { name: "Suspend" })).toBeNull();
    expect(api.organization).toHaveBeenCalledWith("org-wu");
    expect(
      screen.getByRole("link", { name: /Organizations/ }).getAttribute("href"),
    ).toBe("/settings/operator");
  });

  it("shows a suspension as a red note with its reason and date", async () => {
    asOperatorOn(WU);
    renderDetail("org-wu");

    const note = await screen.findByRole("note", { name: "Suspended" });
    expect(note.textContent).toContain("Crypto mining against the terms");
    expect(note.textContent).toContain(
      `Since ${formatDay("2026-11-01T09:00:00.000Z")}`,
    );
  });

  it("shows no suspension note, and Suspend, for an Organization that is not suspended", async () => {
    asOperatorOn(HOPPER);
    renderDetail("org-hopper");

    expect(
      (await header()).getByRole("button", { name: "Suspend" }),
    ).toBeDefined();
    expect(screen.queryByRole("note", { name: "Suspended" })).toBeNull();
  });

  it("lists the billing facts, with Open in Stripe at the customer's own link", async () => {
    asOperatorOn({
      ...HOPPER,
      billing: { ...HOPPER.billing, deletesOn: "2026-12-20T09:00:00.000Z" },
    });
    renderDetail("org-hopper");

    expect(await factIn("Billing", "Plan")).toBe("Business");
    expect(await factIn("Billing", "State")).toBe("Payment failing");
    expect(await factIn("Billing", "Free trial")).toBe(
      `${formatDay("2026-09-01T10:00:00.000Z")} to ${formatDay("2026-10-01T10:00:00.000Z")}`,
    );
    expect(await factIn("Billing", "First on a Hosted plan")).toBe(
      formatDay("2026-09-01T10:00:00.000Z"),
    );
    expect(await factIn("Billing", "Add-ons")).toBe("1");
    expect(await factIn("Billing", "Deleted on")).toBe(
      formatDay("2026-12-20T09:00:00.000Z"),
    );
    const stripe = within(
      await screen.findByRole("region", { name: "Billing" }),
    ).getByRole("link", { name: "Open in Stripe" });
    expect(stripe.getAttribute("href")).toBe(
      "https://dashboard.stripe.com/test/customers/cus_R2x8LmQ4",
    );
  });

  it("hides Open in Stripe and the deletion day when there is neither", async () => {
    asOperatorOn(WU);
    renderDetail("org-wu");

    const billing = await screen.findByRole("region", { name: "Billing" });
    expect(
      within(billing).queryByRole("link", { name: "Open in Stripe" }),
    ).toBeNull();
    expect(within(billing).queryByText("Deleted on")).toBeNull();
    expect(await factIn("Billing", "Free trial")).toBe("Not eligible");
    expect(await factIn("Billing", "First on a Hosted plan")).toBe("None");
  });

  it("says a free trial was used, and when it started, once the subscription it holds carries no trial dates", async () => {
    asOperatorOn({
      ...HOPPER,
      trialUsed: true,
      billing: {
        ...HOPPER.billing,
        trialStartedAt: "2026-06-01T09:00:00.000Z",
        trialEndsAt: null,
        firstSubscribedAt: "2026-06-01T09:00:00.000Z",
      },
    });
    renderDetail("org-hopper");

    expect(await factIn("Billing", "Free trial")).toBe(
      `Used, started ${formatDay("2026-06-01T09:00:00.000Z")}`,
    );
  });

  it("links Paid by and Pays for to those Organizations' detail pages", async () => {
    asOperatorOn({
      ...HOPPER,
      paidBy: { id: "org-acme", name: "Acme" },
    });
    renderDetail("org-hopper");
    const billing = await screen.findByRole("region", { name: "Billing" });
    expect(
      within(billing).getByRole("link", { name: "Acme" }).getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-acme");
    cleanup();

    asOperatorOn({
      ...HOPPER,
      attached: [
        { id: "org-turing", name: "Turing Works" },
        { id: "org-babbage", name: "Babbage & Co" },
      ],
    });
    renderDetail("org-hopper");
    const paying = await screen.findByRole("region", { name: "Billing" });
    expect(
      within(paying)
        .getByRole("link", { name: "Turing Works" })
        .getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-turing");
    expect(
      within(paying)
        .getByRole("link", { name: "Babbage & Co" })
        .getAttribute("href"),
    ).toBe("/settings/operator/organizations/org-babbage");
  });

  it("lists the usage counts and its Bought Servers", async () => {
    asOperatorOn(HOPPER);
    renderDetail("org-hopper");

    expect(await factIn("Usage", "Servers")).toBe("2 of 4");
    expect(await factIn("Usage", "Cloud Environments")).toBe("1 of 4");
    expect(await factIn("Usage", "Cloud accounts")).toBe("1");
    expect(await factIn("Usage", "Projects")).toBe("3");
    const bought = within(
      await screen.findByRole("list", { name: "Bought Servers" }),
    ).getByRole("listitem");
    expect(bought.textContent).toContain("web-1");
    expect(bought.textContent).toContain("cpx22 · hel1");
    expect(bought.textContent).toContain("$17.99/mo");
  });

  it("lists its people by last sign-in, newest first, with role, email verified, sign-in method, 2FA and join date", async () => {
    asOperatorOn(HOPPER);
    renderDetail("org-hopper");

    const people = await screen.findByRole("region", { name: "People" });
    expect(
      within(people).getByText("3 people in this Organization."),
    ).toBeDefined();
    const table = within(people).getByRole("table", {
      name: "People in this Organization",
    });
    const rows = within(table)
      .getAllByRole("row")
      .slice(1)
      .map((row) =>
        within(row)
          .getAllByRole("cell")
          .map((cell) => {
            const copy = cell.cloneNode(true) as HTMLElement;
            copy
              .querySelectorAll('[aria-hidden="true"]')
              .forEach((mark) => mark.remove());
            return copy.textContent;
          }),
      );
    expect(rows.map((cells) => cells.slice(0, 5))).toEqual([
      [
        "Ida Rhodesida@example.com",
        "admin",
        "Email not verified",
        "Password",
        "Off",
      ],
      [
        "Grace Hoppergrace@example.com",
        "owner",
        "Verified",
        "Password and SSO",
        "On",
      ],
      ["Ada Lovelaceada@example.com", "member", "Verified", "SSO", "Off"],
    ]);
    expect(rows[2][5]).toBe("Not recorded yet");
    const unverified = within(table).getByText("Email not verified", {
      selector: "[data-slot='status-pill']",
    });
    expect(unverified.className).toContain("text-warn");
    const graceRow = within(table)
      .getByText("Grace Hopper")
      .closest("tr") as HTMLElement;
    for (const iso of [
      "2026-12-10T08:12:00.000Z",
      "2026-10-01T09:00:00.000Z",
    ]) {
      expect(graceRow.querySelector(`time[datetime="${iso}"]`)).not.toBeNull();
    }
  });

  it("is not found for a person who is not an Operator, and reads nothing", async () => {
    api.access.mockResolvedValue({ operator: false });

    const page = renderDetail("org-hopper");

    await waitFor(() => expect(page.notFound()).toBe(true));
    expect(api.organization).not.toHaveBeenCalled();
  });

  it("is not found on a Self-hosted instance, without asking the backend anything", async () => {
    mode.current = { data: "self-hosted", isPending: false };

    const page = renderDetail("org-hopper");

    await waitFor(() => expect(page.notFound()).toBe(true));
    expect(api.access).not.toHaveBeenCalled();
    expect(api.organization).not.toHaveBeenCalled();
  });

  it("says in place that an Organization that does not exist is not here, with a way back to the list", async () => {
    api.access.mockResolvedValue({ operator: true });
    api.organization.mockRejectedValue(
      new ApiError(404, "Organization not found"),
    );

    const page = renderDetail("org-gone");

    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe(
      "That Organization is not here.",
    );
    expect(
      screen
        .getByRole("link", { name: "Go to Organizations" })
        .getAttribute("href"),
    ).toBe("/settings/operator");
    expect(page.notFound()).toBe(false);
  });

  it("names the owner by their address when they gave no name", async () => {
    asOperatorOn({ ...WU, ownerName: "" });
    renderDetail("org-wu");

    expect(
      (await header()).getByText(
        "Account facts, people and Operator history for the Organization lin@example.com owns.",
      ),
    ).toBeDefined();
  });
});

describe("OrganizationDetail: suspend and lift", () => {
  it("suspends with the reason typed, and asks for one first", async () => {
    asOperatorOn(HOPPER);
    api.suspend.mockResolvedValue({
      reason: "Phishing pages",
      suspendedAt: "2026-11-04T09:00:00.000Z",
    });
    renderDetail("org-hopper");

    fireEvent.click((await header()).getByRole("button", { name: "Suspend" }));
    const dialog = await screen.findByRole("dialog");
    const confirm = within(dialog).getByRole("button", {
      name: "Suspend Organization",
    });
    fireEvent.click(confirm);
    expect(
      await within(dialog).findByText("Give the reason the customer will see"),
    ).toBeDefined();
    expect(api.suspend).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: "  Phishing pages " },
    });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(api.suspend).toHaveBeenCalledWith("org-hopper", "Phishing pages"),
    );
    await waitFor(() => expect(invalidated).toHaveBeenCalled());
  });

  it("shows the backend's refusal in the dialog", async () => {
    asOperatorOn(HOPPER);
    api.suspend.mockRejectedValue(
      new ApiError(409, "The Instance organization cannot be suspended"),
    );
    renderDetail("org-hopper");

    fireEvent.click((await header()).getByRole("button", { name: "Suspend" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Reason/), {
      target: { value: "Abuse" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Suspend Organization" }),
    );

    expect(
      await within(dialog).findByText(
        /The Instance organization cannot be suspended/,
      ),
    ).toBeDefined();
  });

  it("lifts a suspension", async () => {
    asOperatorOn(WU);
    api.lift.mockResolvedValue(undefined);
    renderDetail("org-wu");

    fireEvent.click(
      (await header()).getByRole("button", { name: "Lift suspension" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Lift suspension" }),
    );

    await waitFor(() => expect(api.lift).toHaveBeenCalledWith("org-wu"));
  });

  it("says suspending a Paying Organization leaves its Attached Organizations running", async () => {
    asOperatorOn({
      ...HOPPER,
      attached: [
        { id: "org-turing", name: "Turing Works" },
        { id: "org-babbage", name: "Babbage & Co" },
      ],
    });
    renderDetail("org-hopper");

    fireEvent.click((await header()).getByRole("button", { name: "Suspend" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(
        "Its 2 Attached Organizations are not suspended.",
      ),
    ).toBeDefined();
  });
});

describe("OrganizationDetail: Forward abuse report", () => {
  it("forwards the report typed to this Organization, and asks for one first", async () => {
    asOperatorOn(HOPPER);
    abuseApi.forward.mockResolvedValue({});
    renderDetail("org-hopper");

    fireEvent.click(
      (await header()).getByRole("button", { name: "Forward abuse report" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("24 hours to answer");
    const confirm = within(dialog).getByRole("button", {
      name: "Forward report",
    });
    fireEvent.click(confirm);
    expect(
      await within(dialog).findByText(
        "Paste the report the customer should answer",
      ),
    ).toBeDefined();
    expect(abuseApi.forward).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Report/), {
      target: { value: " Port scan from your Server. " },
    });
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(abuseApi.forward).toHaveBeenCalledWith(
        "org-hopper",
        "Port scan from your Server.",
      ),
    );
    await waitFor(() => expect(invalidated).toHaveBeenCalled());
  });

  it("refreshes this Organization's detail once forwarded, so Operator history shows the report", async () => {
    asOperatorOn(HOPPER);
    abuseApi.forward.mockResolvedValue({});
    renderDetail("org-hopper");

    fireEvent.click(
      (await header()).getByRole("button", { name: "Forward abuse report" }),
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Report/), {
      target: { value: "Port scan from your Server." },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Forward report" }),
    );

    await waitFor(() =>
      expect(invalidatedDetail).toHaveBeenCalledWith("org-hopper"),
    );
  });
});

describe("OrganizationDetail: Enterprise and its counts", () => {
  async function openEnterprise() {
    fireEvent.click(
      (await header()).getByRole("button", { name: "Enterprise" }),
    );
    return screen.findByRole("dialog");
  }

  it("switches Enterprise on with the counts typed", async () => {
    asOperatorOn(HOPPER);
    api.setEnterprise.mockResolvedValue({
      enterprise: true,
      servers: 8,
      cloudEnvironments: 1,
    });
    renderDetail("org-hopper");

    const dialog = await openEnterprise();
    const toggle = within(dialog).getByRole("switch", { name: /Enterprise/ });
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(toggle);
    const servers = within(dialog).getByLabelText("Servers");
    // Starts from what it already uses.
    expect((servers as HTMLInputElement).value).toBe("2");
    fireEvent.change(servers, { target: { value: "8" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.setEnterprise).toHaveBeenCalledWith("org-hopper", {
        enterprise: true,
        servers: 8,
        cloudEnvironments: 1,
      }),
    );
    await waitFor(() => expect(invalidated).toHaveBeenCalled());
  });

  it("starts an Enterprise Organization from its agreement's counts and switches it off", async () => {
    asOperatorOn(WU);
    api.setEnterprise.mockResolvedValue({
      enterprise: false,
      servers: 0,
      cloudEnvironments: 0,
    });
    renderDetail("org-wu");

    const dialog = await openEnterprise();
    expect(
      (within(dialog).getByLabelText("Servers") as HTMLInputElement).value,
    ).toBe("10");
    fireEvent.click(within(dialog).getByRole("switch", { name: /Enterprise/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(api.setEnterprise).toHaveBeenCalledWith("org-wu", {
        enterprise: false,
      }),
    );
  });

  it("says before saving that a free trial refuses Enterprise, and shows the refusal", async () => {
    const endsAt = "2026-12-05T09:00:00.000Z";
    asOperatorOn({ ...HOPPER, state: { kind: "trial", endsAt } });
    api.setEnterprise.mockRejectedValue(
      new ApiError(
        409,
        "Hopper Labs is on a free trial, which charges its card when the trial ends. The trial must end before the Organization can be Enterprise, so it is not billed twice",
      ),
    );
    renderDetail("org-hopper");

    const dialog = await openEnterprise();
    fireEvent.click(within(dialog).getByRole("switch", { name: /Enterprise/ }));
    expect(
      within(dialog).getByText(
        `Refused while it is on a free trial: the trial charges its card on ${formatDay(endsAt)}, so it must end first, or the Organization would be billed twice.`,
      ),
    ).toBeDefined();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    expect(
      await within(dialog).findByText(
        /is on a free trial, which charges its card/,
      ),
    ).toBeDefined();
  });

  it("names every Attached Organization that freezes when Enterprise is turned off", async () => {
    asOperatorOn({
      ...HOPPER,
      plan: "enterprise",
      enterprise: true,
      servers: { used: 5, allowed: 8 },
      attached: [
        { id: "org-turing", name: "Turing Works" },
        { id: "org-babbage", name: "Babbage & Co" },
      ],
    });
    renderDetail("org-hopper");

    const dialog = await openEnterprise();
    fireEvent.click(within(dialog).getByRole("switch", { name: /Enterprise/ }));
    expect(
      within(dialog).getByText(
        /Its Attached Organizations freeze with it: Turing Works and Babbage & Co\./,
      ),
    ).toBeDefined();
  });

  it("measures Enterprise counts against the whole pool", async () => {
    asOperatorOn({
      ...HOPPER,
      plan: null,
      servers: { used: 5, allowed: 10 },
      attached: [
        { id: "org-turing", name: "Turing Works" },
        { id: "org-babbage", name: "Babbage & Co" },
      ],
    });
    renderDetail("org-hopper");

    const dialog = await openEnterprise();
    fireEvent.click(within(dialog).getByRole("switch", { name: /Enterprise/ }));

    expect(
      (within(dialog).getByLabelText("Servers") as HTMLInputElement).value,
    ).toBe("5");
    expect(
      within(dialog).getByText(
        "It and the 2 Organizations it pays for have 5 together. Fewer refuses only the next one in any of them; nothing stops.",
      ),
    ).toBeDefined();
  });
});

describe("OrganizationDetail: Operator history", () => {
  /** Each entry of the history card: what was done, then by whom and the reason. */
  async function historyEntries(): Promise<string[]> {
    const card = await screen.findByRole("region", {
      name: "Operator history",
    });
    return within(card)
      .getAllByRole("listitem")
      .map((item) => item.textContent ?? "");
  }

  it("lists every Operator write newest first, with the Operator, when, and the reason or detail", async () => {
    asOperatorOn({
      ...HOPPER,
      history: [
        {
          id: "h4",
          at: "2026-12-09T10:00:00.000Z",
          operatorEmail: "sam@octabyte.example",
          type: "liftSuspension",
          detail: {},
        },
        {
          id: "h3",
          at: "2026-12-08T09:00:00.000Z",
          operatorEmail: "ops@octabyte.example",
          type: "suspendOrganization",
          detail: { reason: "Crypto mining after two warnings." },
        },
        {
          id: "h2",
          at: "2026-12-07T18:20:00.000Z",
          operatorEmail: "ops@octabyte.example",
          type: "powerOffBoughtServer",
          detail: {
            serverId: "bs-1",
            serverName: "web-1",
            reason: "Mining traffic reported by the provider.",
          },
        },
        {
          id: "h1",
          at: "2026-01-04T12:00:00.000Z",
          operatorEmail: "sam@octabyte.example",
          type: "setEnterprise",
          detail: { enterprise: true, servers: 25, cloudEnvironments: 15 },
        },
      ],
    });
    renderDetail("org-hopper");

    const entries = await historyEntries();
    expect(entries).toHaveLength(4);
    expect(entries[0]).toContain("Lifted the suspension");
    expect(entries[0]).toContain("sam@octabyte.example");
    expect(entries[1]).toContain("Suspended");
    expect(entries[1]).toContain("ops@octabyte.example");
    expect(entries[1]).toContain("Crypto mining after two warnings.");
    expect(entries[2]).toContain("Powered off a Bought Server");
    expect(entries[2]).toContain(
      "web-1 · Mining traffic reported by the provider.",
    );
    expect(entries[3]).toContain("Set Enterprise");
    expect(entries[3]).toContain("25 Servers · 15 Cloud Environments");
    const when = within(
      await screen.findByRole("region", { name: "Operator history" }),
    ).getAllByRole("time");
    expect(when.map((t) => t.getAttribute("datetime"))).toEqual([
      "2026-12-09T10:00:00.000Z",
      "2026-12-08T09:00:00.000Z",
      "2026-12-07T18:20:00.000Z",
      "2026-01-04T12:00:00.000Z",
    ]);
  });

  it("words every Operator write, the Instance organization's pricing and machine writes included", async () => {
    const entry = (
      id: string,
      type: string,
      detail: Record<string, unknown>,
    ) => ({
      id,
      at: "2026-12-09T10:00:00.000Z",
      operatorEmail: "ops@octabyte.example",
      type,
      detail,
    });
    asOperatorOn({
      ...HOPPER,
      history: [
        entry("h1", "setServerMarkup", { from: 20, to: 25 }),
        entry("h2", "setMarginFloor", { from: 10, to: 15 }),
        entry("h3", "deleteOrphanMachine", {
          providerServerId: 4711,
          name: "cg-web-1",
          location: "hel1",
          labels: {},
          machineDeleted: true,
          volumeIds: [],
          primaryIpIds: [],
        }),
        entry("h4", "closeAbuseReport", { abuseReportId: "ar-1" }),
        entry("h5", "powerOnBoughtServer", {
          serverId: "bs-1",
          serverName: "web-1",
        }),
        entry("h6", "repriceBoughtServers", {
          servers: [
            {
              id: "bs-1",
              name: "web-1",
              fromMonthlyCents: 1499,
              toMonthlyCents: 1599,
            },
          ],
        }),
        entry("h7", "forwardAbuseReport", { report: "Port scanning." }),
      ],
    });
    renderDetail("org-hopper");

    const entries = await historyEntries();
    expect(entries[0]).toContain("Changed the Server markup");
    expect(entries[0]).toContain("20% → 25%");
    expect(entries[1]).toContain("Changed the margin floor");
    expect(entries[1]).toContain("10% → 15%");
    expect(entries[2]).toContain("Deleted a machine nothing owns");
    expect(entries[2]).toContain("cg-web-1 · hel1");
    expect(entries[3]).toContain("Closed an abuse report");
    expect(entries[4]).toContain("Powered on a Bought Server");
    expect(entries[5]).toContain("Repriced Bought Servers");
    expect(entries[6]).toContain("Forwarded an abuse report");
    for (const raw of [
      "setServerMarkup",
      "setMarginFloor",
      "deleteOrphanMachine",
      "closeAbuseReport",
      "powerOnBoughtServer",
      "repriceBoughtServers",
      "forwardAbuseReport",
    ]) {
      expect(entries.join("\n")).not.toContain(raw);
    }
  });

  it("says no Operator has acted on an Organization none has", async () => {
    asOperatorOn(HOPPER);
    renderDetail("org-hopper");

    const card = await screen.findByRole("region", {
      name: "Operator history",
    });
    expect(
      within(card).getByText("No Operator has acted on this Organization."),
    ).toBeDefined();
    expect(within(card).queryByRole("listitem")).toBeNull();
  });
});
