import {
  QueryClient,
  QueryClientProvider,
  focusManager,
} from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  BoughtServerCatalogue,
  BoughtServerRow,
  TodayView,
} from "@/lib/api/endpoints/bought-servers";
import type { GettingStarted } from "@/lib/api/endpoints/getting-started";
import { makeQueryClient } from "@/lib/api/query-client";

const grants = vi.hoisted(() => ({ project: true, server: true }));
const role = vi.hoisted(() => ({ current: "owner" }));
const checklist = vi.hoisted(() => ({
  findOne: vi.fn(),
  dismiss: vi.fn(),
  show: vi.fn(),
}));
const instanceMode = vi.hoisted(() => ({ current: "hosted" }));
const bought = vi.hoisted(() => ({
  offer: vi.fn(),
  catalogue: vi.fn(),
  today: vi.fn(),
  buy: vi.fn(),
  list: vi.fn(),
}));
const catalogue = vi.hoisted(() => ({ list: vi.fn() }));
const stars = vi.hoisted(() => ({
  current: [] as { id: string; label: string; href: string }[],
}));

vi.mock("./use-home-data", () => ({
  useHomeData: () => ({
    servers: { data: [], isPending: false, error: null, isError: false },
    projects: { data: [], isPending: false, error: null, isError: false },
    shownServers: [],
    shownProjects: [],
    serverReach: { reachable: 0, unreachable: 0, unchecked: 0 },
    environmentCount: () => undefined,
  }),
}));

vi.mock("@/lib/auth/client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth/client")>()),
  useActiveOrganizationId: () => ({ organizationId: "org-1", pending: false }),
  useActiveMemberRole: () => ({
    data: { role: role.current },
    isPending: false,
  }),
}));
vi.mock("@/lib/api/endpoints/getting-started", () => ({
  gettingStartedApi: checklist,
}));
// The Same-machine warning asks the mode for itself, failing closed.
vi.mock("@/lib/api/use-instance-mode", () => ({
  useInstanceMode: () => ({ data: instanceMode.current }),
}));

// The Hosted instance, where the Server step offers a Bought Server.
vi.mock("@/lib/api/endpoints/settings", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/endpoints/settings")>()),
  settingsApi: { about: () => Promise.resolve({ mode: "hosted" }) },
}));
vi.mock("@/lib/api/endpoints/bought-servers", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@/lib/api/endpoints/bought-servers")
  >()),
  boughtServersApi: bought,
}));
// The browser's time zone is where the suggestions are worked out from.
vi.mock("@/lib/buy/where-you-are", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/buy/where-you-are")>()),
  browserTimeZone: () => "Europe/Berlin",
}));

vi.mock("@/lib/api/endpoints/templates", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/endpoints/templates")>()),
  templatesApi: catalogue,
}));

vi.mock("@/components/shell/recents", () => ({ useRecents: () => [] }));
vi.mock("@/components/shell/favourites", () => ({
  useStarred: () => stars.current,
}));

vi.mock("@/lib/auth/use-permission", () => ({
  usePermission: (statement: Record<string, string[]>) => ({
    allowed: "server" in statement ? grants.server : grants.project,
    pending: false,
  }),
}));

// The two create flows are the list screens' own, and reach the session stack
// and the router; this is about whether the home page offers them.
vi.mock("@/features/project/project-form-modal", () => ({
  ProjectFormModal: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="New Project" /> : null,
}));
vi.mock("@/features/server/fleet/add-server-modal", () => ({
  AddServerModal: ({ open }: { open: boolean }) =>
    open ? <div role="dialog" aria-label="Add a Server" /> : null,
}));
vi.mock("@/features/ssh-keys/manage-keys-modal", () => ({
  ManageKeysModal: () => null,
}));
vi.mock("./quick-search", () => ({ QuickSearch: () => null }));

const { OrganizationHome } = await import("./organization-home");
const { PURCHASES_POLL_MS } = await import("@/lib/api/use-bought-servers");

/** The checklist as `GET /getting-started` answers it, with these steps done. */
function answer(done: string[] = [], dismissed = false): GettingStarted {
  return {
    mode: "hosted",
    dismissed,
    steps: (["server", "deploy", "domain", "invite", "alerts"] as const).map(
      (id) => ({ id, done: done.includes(id) }),
    ),
  };
}

/** The Self-hosted steps, in the order the backend answers them. */
const SELF_HOSTED_STEPS = [
  "server",
  "deploy",
  "console-domain",
  "email",
  "domain",
  "invite",
  "alerts",
  "second-server",
] as const;

/**
 * A fresh Self-hosted install's read: the platform host is its Server from
 * the first sign-in, so "server" is done, and these steps besides.
 */
function selfHostedAnswer(done: string[] = []): GettingStarted {
  return {
    mode: "self-hosted",
    dismissed: false,
    steps: SELF_HOSTED_STEPS.map((id) => ({
      id,
      done: id === "server" || done.includes(id),
    })),
  };
}

/**
 * Two places a 4 GB size can be bought: Nuremberg, nearest Berlin, and
 * Helsinki, further and cheaper.
 */
const CATALOGUE: BoughtServerCatalogue = {
  locations: [
    {
      id: "hel1",
      city: "Helsinki",
      country: "FI",
      latitude: 60.17,
      longitude: 24.94,
    },
    {
      id: "nbg1",
      city: "Nuremberg",
      country: "DE",
      latitude: 49.45,
      longitude: 11.08,
    },
  ],
  sizes: [
    {
      id: "cx23",
      family: "shared",
      architecture: "x86",
      vcpus: 2,
      memoryGb: 4,
      diskGb: 40,
      offers: [
        { locationId: "nbg1", available: true, monthly: 9, backupsMonthly: 2 },
        { locationId: "hel1", available: true, monthly: 6, backupsMonthly: 2 },
      ],
    },
  ],
  storage: { minGb: 10, maxGb: 10240, perGbMonthly: 0.09 },
  images: [
    {
      id: "ubuntu-24.04",
      label: "Ubuntu 24.04",
      architectures: ["x86", "arm"],
    },
  ],
  defaultImage: "ubuntu-24.04",
};

/** Today's charge with no plan yet: Buy starts the Starter Free trial in Checkout. */
const TODAY: TodayView = {
  state: "start-trial",
  plan: { name: "Starter", monthlyCents: 1500, todayCents: 0 },
  addOn: null,
  today: 420,
  monthly: 600,
  currency: "usd",
  from: Date.UTC(2026, 10, 10, 12) / 1000,
  to: Date.UTC(2026, 11, 10, 12) / 1000,
  prorationDate: 1_794_000_000,
};

/** A Bought Server at `stage`, as the Bought Servers list answers it. */
function boughtRow(stage: BoughtServerRow["stage"]): BoughtServerRow {
  return {
    id: "bs_1",
    serverId: stage === "setting_up" || stage === "ready" ? "bs_1" : null,
    name: "helsinki-1",
    stage,
    size: null,
    location: null,
    backups: false,
    monthlyCents: 600,
  };
}

/** A catalogue entry as `GET /templates` answers it. */
function template(id: string, name: string, description: string) {
  return {
    id,
    revision: "r1",
    name,
    description,
    version: null,
    tags: [],
    links: {},
    logo: `/backend/templates/${id}/logo?rev=r1`,
    runsOn: ["server"],
    page: null,
  };
}

/** Lets an answered read reach the screen before asserting what is not on it. */
const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

/** The home under a query cache of its own, as the console renders it. */
function renderHome() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <OrganizationHome />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  role.current = "owner";
  instanceMode.current = "hosted";
  checklist.findOne.mockReset().mockResolvedValue(answer(["server"]));
  checklist.dismiss.mockReset().mockResolvedValue(undefined);
  checklist.show.mockReset().mockResolvedValue(undefined);
  bought.offer.mockReset().mockResolvedValue({ offered: true });
  bought.catalogue.mockReset().mockResolvedValue(CATALOGUE);
  bought.today.mockReset().mockResolvedValue(TODAY);
  bought.buy.mockReset();
  bought.list.mockReset().mockResolvedValue([]);
  catalogue.list.mockReset().mockResolvedValue({
    templates: [
      template("ghost", "Ghost", "Publishing"),
      template("n8n", "n8n", "Workflow automation"),
      template("plausible", "Plausible", "Privacy-friendly analytics"),
      template("uptime-kuma", "Uptime Kuma", "Status pages and uptime checks"),
    ],
    copy: {
      fetchedAt: "2026-11-30T00:00:00Z",
      checkedAt: "2026-11-30T00:00:00Z",
      problem: null,
    },
  });
  stars.current = [];
  grants.project = true;
  grants.server = true;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * On a new
 * instance the home page is the first screen the owner sees, and its empty
 * Servers and Projects cards said what the thing was and offered no way to make
 * one — the only controls were two 24px "All" buttons.
 */
describe("OrganizationHome with nothing in it", () => {
  it("offers New Project and Add a Server on the empty cards", () => {
    renderHome();

    fireEvent.click(screen.getByRole("button", { name: "New Project" }));
    expect(screen.getByRole("dialog", { name: "New Project" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Add a Server" }));
    expect(screen.getByRole("dialog", { name: "Add a Server" })).toBeTruthy();
  });

  it("holds both off, saying why, for a role that can create neither", () => {
    grants.project = false;
    grants.server = false;
    renderHome();

    for (const name of ["New Project", "Add a Server"]) {
      const button = screen.getByRole("button", { name });
      // §3.10 — an off action keeps its place and can say why it is off.
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.getAttribute("title")).toMatch(
        /^Your role in this Organization cannot/,
      );
      fireEvent.click(button);
    }

    // Nothing opened.
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

/**
 * A star was shown
 * only on the header it was clicked on. Home lists them beside Recents.
 */
describe("OrganizationHome's Starred card", () => {
  it("links each starred resource by its path", () => {
    stars.current = [
      {
        id: "env-1",
        label: "ui-main / staging",
        href: "/environments/env-1",
      },
    ];
    renderHome();

    // By text rather than by name: jsdom drops the space that ends the
    // "ui-main / " prefix span when it computes an accessible name.
    const row = screen.getByRole("link", { name: /staging/ });
    expect(row.textContent).toBe("ui-main / staging");
    expect(row.getAttribute("href")).toBe("/environments/env-1");
  });

  it("says how to star something when nothing is starred", () => {
    renderHome();

    expect(screen.getByRole("heading", { name: "Starred" })).toBeTruthy();
    expect(
      screen.getByText(/^Star a Server, a Project or an Environment/),
    ).toBeTruthy();
  });
});

/**
 * A "This
 * Organization" strip under the cards said the Servers and Projects counts a
 * second time. The cards' headers are where those counts live.
 */
describe("OrganizationHome's counts", () => {
  it("says each count once, on its card", () => {
    renderHome();

    expect(screen.queryByText("This Organization")).toBeNull();
    expect(screen.getAllByText("0 total · 0 reachable")).toHaveLength(1);
    expect(screen.getAllByText("0 total")).toHaveLength(1);
  });
});

/**
 * The Getting started checklist (spec #205, prototype variant A): one card on
 * top of the home, a row per step, the next one opened in place.
 */
describe("OrganizationHome's Getting started checklist", () => {
  async function card(): Promise<HTMLElement> {
    const heading = await screen.findByRole("heading", {
      name: "Getting started",
    });
    return heading.closest("section") as HTMLElement;
  }

  it("shows an Owner the steps, with the next undone one opened and the only primary button", async () => {
    renderHome();
    const list = await card();

    expect(within(list).getByText("1 of 5 done")).toBeTruthy();
    const next = within(list)
      .getByText("Deploy your first app")
      .closest("li") as HTMLElement;
    expect(next.getAttribute("aria-current")).toBe("step");
    const current = within(list)
      .getAllByRole("listitem")
      .filter((step) => step.hasAttribute("aria-current"));
    expect(current).toEqual([next]);
    const primary = within(list)
      .getAllByRole("link")
      .filter((link) => link.dataset.variant === "pri");
    // Opened into its three ways, the deploy step holds its actions in its
    // body rather than a button of its own, and no other row has a primary.
    expect(primary.filter((link) => !next.contains(link))).toEqual([]);
    expect(
      within(next).queryByRole("link", { name: "Deploy an app" }),
    ).toBeNull();
  });

  it("opens each undone step's screen from its row", async () => {
    renderHome();
    const list = await card();

    const href = (name: string) =>
      within(list).getByRole("link", { name }).getAttribute("href");
    expect(href("Add a domain")).toBe("/projects");
    expect(href("Invite")).toBe("/settings/members");
    expect(href("Set up alerts")).toBe("/settings/notifications");
    // A done step has nothing left to press.
    expect(
      within(list).queryByRole("link", { name: "Buy a Server" }),
    ).toBeNull();
  });

  it("opens the Templates from the deploy step's row while it is not yet the next one", async () => {
    checklist.findOne.mockResolvedValue(answer());
    renderHome();
    const list = await card();

    expect(
      within(list)
        .getByRole("link", { name: "Deploy an app" })
        .getAttribute("href"),
    ).toBe("/templates");
    expect(
      within(list)
        .queryAllByRole("tab")
        .map((tab) => tab.textContent),
    ).not.toContain("With your AI agent");
  });

  it("is hidden from a Member, and not asked for", async () => {
    role.current = "member";
    renderHome();

    expect(screen.getByRole("heading", { name: "Servers" })).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
    expect(checklist.findOne).not.toHaveBeenCalled();
  });

  it("stays dismissed once dismissed", async () => {
    renderHome();
    const list = await card();
    checklist.findOne.mockResolvedValue(answer(["server"], true));

    fireEvent.click(within(list).getByRole("button", { name: "Dismiss" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Getting started" }),
      ).toBeNull(),
    );
    expect(checklist.dismiss).toHaveBeenCalledTimes(1);

    cleanup();
    renderHome();
    await waitFor(() => expect(checklist.findOne).toHaveBeenCalledTimes(3));
    await settled();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
  });

  it("is gone once every step is done", async () => {
    checklist.findOne.mockResolvedValue(
      answer(["server", "deploy", "domain", "invite", "alerts"]),
    );
    renderHome();

    await waitFor(() => expect(checklist.findOne).toHaveBeenCalled());
    await settled();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
  });
});

/**
 * The Self-hosted checklist (#211): the platform host is the Server, with the
 * Same-machine warning beside it, and the console domain, email and optional
 * second Server steps are added.
 */
describe("OrganizationHome's Getting started checklist on a Self-hosted instance", () => {
  beforeEach(() => {
    instanceMode.current = "self-hosted";
    checklist.findOne.mockResolvedValue(selfHostedAnswer());
  });

  async function row(title: string): Promise<HTMLElement> {
    return (await screen.findByText(title)).closest("li") as HTMLElement;
  }

  it("shows a fresh install's first Owner the Server done, with the Same-machine warning beside it", async () => {
    renderHome();
    const server = await row("Get a Server");

    expect(within(server).getByText("Done")).toBeTruthy();
    expect(within(server).getByRole("note").textContent).toMatch(
      /^Cloudgate itself runs on this machine\. If the machine is lost, the Services on it and all of Cloudgate's records go with it/,
    );
    expect(
      within(server)
        .getByRole("link", { name: "Add a Server" })
        .getAttribute("href"),
    ).toBe("/servers");
  });

  it("opens Settings → Instance from the console domain step", async () => {
    renderHome();
    const consoleDomain = await row("Set the console domain and HTTPS");

    expect(
      within(consoleDomain)
        .getByRole("link", { name: "Open Instance settings" })
        .getAttribute("href"),
    ).toBe("/settings/instance#address");
  });

  it("names MAIL_PROVIDER and the SMTP or Resend settings while this Instance cannot send email", async () => {
    renderHome();
    const email = await row("Set up email");

    expect(within(email).getByText(/cannot send email yet/)).toBeTruthy();
    const settings = within(email).getByLabelText(
      "Mail settings for the install",
    ).textContent;
    for (const name of [
      "MAIL_PROVIDER=smtp",
      "MAIL_FROM_ADDRESS=",
      "SMTP_SERVER=",
      "SMTP_PORT=",
      "SMTP_USERNAME=",
      "SMTP_PASSWORD=",
      "RESEND_API_KEY=",
    ]) {
      expect(settings).toContain(name);
    }
  });

  it("ticks email and names no settings once a mail sender is set", async () => {
    checklist.findOne.mockResolvedValue(selfHostedAnswer(["email"]));
    renderHome();
    const email = await row("Set up email");

    expect(within(email).getByText("Done")).toBeTruthy();
    expect(
      within(email).getByText("This Instance can send email."),
    ).toBeTruthy();
    expect(within(email).queryByText(/MAIL_PROVIDER/)).toBeNull();
  });

  it("marks Add a second Server Optional and never counts it in N of M", async () => {
    renderHome();
    const second = await row("Add a second Server");

    expect(within(second).getByText("Optional")).toBeTruthy();
    expect(screen.getByText("1 of 7 done")).toBeTruthy();
    expect(second.hasAttribute("aria-current")).toBe(false);
  });

  it("is gone once every required step is done, the second Server still not added", async () => {
    checklist.findOne.mockResolvedValue(
      selfHostedAnswer([
        "deploy",
        "console-domain",
        "email",
        "domain",
        "invite",
        "alerts",
      ]),
    );
    renderHome();

    await waitFor(() => expect(checklist.findOne).toHaveBeenCalled());
    await settled();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
  });

  it("never shows the console domain, email or second Server steps, nor the warning, on the Hosted instance", async () => {
    instanceMode.current = "hosted";
    checklist.findOne.mockResolvedValue(answer(["server"]));
    renderHome();
    await screen.findByRole("heading", { name: "Getting started" });

    for (const title of [
      "Set the console domain and HTTPS",
      "Set up email",
      "Add a second Server",
    ]) {
      expect(screen.queryByText(title)).toBeNull();
    }
    expect(screen.queryByRole("note")).toBeNull();
  });
});

/** The Server step's Buy, named for the Free trial it starts once Today is in. */
const BUY = /^Buy (this Server|and start Free trial)$/;

/**
 * The Hosted Server step opened in place (#209): Closest and Cheapest with
 * Cheapest picked, Buy this Server, and the two other ways to a Server.
 */
describe("OrganizationHome's Getting started Server step on the Hosted instance", () => {
  async function serverStep(): Promise<HTMLElement> {
    const heading = await screen.findByRole("heading", {
      name: "Getting started",
    });
    const list = heading.closest("section") as HTMLElement;
    return within(list).getByText("Get a Server").closest("li") as HTMLElement;
  }

  beforeEach(() => {
    checklist.findOne.mockResolvedValue(answer());
  });

  it("opens on Closest and Cheapest, with Cheapest picked", async () => {
    renderHome();
    const step = await serverStep();

    const cards = within(
      await within(step).findByRole("list", { name: "Suggested Servers" }),
    ).getAllByRole("button");
    expect(cards.map((card) => card.textContent)).toEqual([
      expect.stringMatching(/^ClosestNuremberg/),
      expect.stringMatching(/^CheapestHelsinki/),
    ]);
    expect(cards.map((card) => card.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
    ]);
    // The step's own button gives way to its body's Buy.
    expect(
      within(step).queryByRole("link", { name: "Buy a Server" }),
    ).toBeNull();
  });

  it("names the support address at the foot of the checklist", async () => {
    renderHome();
    const step = await serverStep();
    const list = step.closest("section") as HTMLElement;

    expect(
      within(list)
        .getByRole("link", { name: "support@octabyte.io" })
        .getAttribute("href"),
    ).toBe("mailto:support@octabyte.io");
  });

  it("says what Buy starts and charges, as the Buy screen does", async () => {
    renderHome();
    const step = await serverStep();

    expect(
      await within(step).findByText(/^The Server is charged today, to /),
    ).toBeTruthy();
  });

  it("says Buy also starts the Starter plan, free for 30 days, and what it costs after", async () => {
    renderHome();
    const step = await serverStep();

    expect(
      await within(step).findByText(/^Buying also starts the/),
    ).toHaveProperty(
      "textContent",
      "Buying also starts the Starter plan, free for 30 days.",
    );
    fireEvent.click(within(step).getByRole("button", { name: "Starter plan" }));
    const note = await screen.findByRole("dialog");
    expect(note.textContent).toContain(
      "Buying this Server also starts the Starter plan",
    );
    expect(note.textContent).toContain(
      "You need a plan to use any Server on Cloudgate.",
    );
    expect(note.textContent).toMatch(
      /The Starter plan is free for 30 days, until (10 December|December 10)\. After that, it.s \$15 a month\./,
    );
    expect(
      within(step).getByRole("button", { name: "Buy and start Free trial" }),
    ).toBeTruthy();
  });

  it("buys the picked Server through the Buy screen's purchase and Checkout, coming back to the home", async () => {
    const went = vi.fn();
    vi.stubGlobal("location", {
      search: "",
      set href(url: string) {
        went(url);
      },
    });
    bought.buy.mockResolvedValue({
      id: "bs_1",
      stage: "waiting_for_payment",
      payUrl: "https://checkout.stripe.com/c/pay/cs_1",
    });
    renderHome();
    const step = await serverStep();
    const buy = await within(step).findByRole("button", {
      name: "Buy and start Free trial",
    });
    await waitFor(() => expect(bought.today).toHaveBeenCalled());

    // Not before the terms are accepted, as on the Buy screen.
    expect(buy.getAttribute("aria-disabled")).toBe("true");
    expect(
      within(step).getByText("Tick the box to accept the terms."),
    ).toBeTruthy();
    fireEvent.click(within(step).getByRole("checkbox"));
    await waitFor(() =>
      expect(buy.getAttribute("aria-disabled")).not.toBe("true"),
    );
    fireEvent.click(buy);

    await waitFor(() => expect(bought.buy).toHaveBeenCalledTimes(1));
    expect(bought.buy).toHaveBeenCalledWith({
      serverType: "cx23",
      location: "hel1",
      image: "ubuntu-24.04",
      backups: false,
      termsAccepted: true,
      prorationDate: 1_794_000_000,
      returnTo: "/",
    });
    await waitFor(() =>
      expect(went).toHaveBeenCalledWith(
        "https://checkout.stripe.com/c/pay/cs_1",
      ),
    );
  });

  it("opens the Buy screen for other places and sizes", async () => {
    renderHome();
    const step = await serverStep();

    const other = await within(step).findByRole("link", {
      name: "Other places and sizes",
    });
    expect(other.getAttribute("href")).toBe("/servers/buy");
  });

  it("opens Add a Server for a machine of your own", async () => {
    renderHome();
    const step = await serverStep();

    fireEvent.click(
      await within(step).findByRole("button", { name: "Use my own machine" }),
    );

    expect(screen.getByRole("dialog", { name: "Add a Server" })).toBeTruthy();
  });

  it("makes Use my own machine the step's primary button when no Server is offered for sale", async () => {
    bought.offer.mockResolvedValue({ offered: false });
    renderHome();
    const step = await serverStep();

    const own = await within(step).findByRole("button", {
      name: "Use my own machine",
    });
    expect(own.dataset.variant).toBe("pri");
    expect(
      within(step).queryByRole("link", { name: "Other places and sizes" }),
    ).toBeNull();
  });

  it("keeps Use my own machine the smaller choice beside Buy", async () => {
    renderHome();
    const step = await serverStep();

    await within(step).findByRole("button", { name: BUY });
    expect(
      within(step).getByRole("button", { name: "Use my own machine" }).dataset
        .variant,
    ).toBeUndefined();
  });

  it("shows a Bought Server being made as in progress, and ticks the step once it is Ready", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    bought.list.mockResolvedValue([boughtRow("setting_up")]);
    renderHome();
    const step = await serverStep();

    expect(await within(step).findByText("helsinki-1")).toBeTruthy();
    expect(within(step).getByText("Setting up")).toBeTruthy();
    expect(within(step).queryByRole("button", { name: BUY })).toBeNull();

    // It becomes Ready: the Organization now has a Server to deploy onto.
    bought.list.mockResolvedValue([boughtRow("ready")]);
    checklist.findOne.mockResolvedValue(answer(["server"]));
    await vi.advanceTimersByTimeAsync(PURCHASES_POLL_MS);

    const heading = screen.getByRole("heading", { name: "Getting started" });
    const list = heading.closest("section") as HTMLElement;
    expect(await within(list).findByText("1 of 5 done")).toBeTruthy();
    const done = within(list)
      .getByText("Get a Server")
      .closest("li") as HTMLElement;
    expect(within(done).getByText("Done")).toBeTruthy();
    expect(within(done).queryByText("helsinki-1")).toBeNull();
  });

  it("follows a purchase back from a paid Checkout until its payment lands", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.stubGlobal("location", { search: "?checkout=success", href: "/" });
    bought.list.mockResolvedValue([boughtRow("waiting_for_payment")]);
    renderHome();
    const step = await serverStep();

    expect(await within(step).findByText("Waiting for payment")).toBeTruthy();

    bought.list.mockResolvedValue([boughtRow("creating")]);
    await vi.advanceTimersByTimeAsync(PURCHASES_POLL_MS);

    expect(await within(step).findByText("Creating")).toBeTruthy();
  });
});

/**
 * The deploy step opened (spec #205, #210): three ways, the AI agent's first,
 * each with text to copy that names this console's origin.
 */
describe("OrganizationHome's opened deploy step", () => {
  async function deployStep(): Promise<HTMLElement> {
    const title = await screen.findByText("Deploy your first app");
    return title.closest("li") as HTMLElement;
  }

  /** What a well shows, as selecting all of it would copy it. */
  function wellText(step: HTMLElement, name: string): string {
    return within(step).getByLabelText(name).textContent ?? "";
  }

  it("offers a Template, the terminal and an AI agent, opened on the AI agent", async () => {
    renderHome();
    const step = await deployStep();

    expect(
      within(step)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["With your AI agent", "From a Template", "From your terminal"]);
    expect(
      within(step)
        .getByRole("tab", { name: "With your AI agent" })
        .getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("opens the Get started wizard for each of three Templates, and offers every Template", async () => {
    renderHome();
    const step = await deployStep();
    fireEvent.click(within(step).getByRole("tab", { name: "From a Template" }));

    const tiles = await within(step).findAllByRole("link", {
      name: /^Deploy /,
    });
    expect(
      tiles.map((tile) => [
        tile.getAttribute("aria-label"),
        tile.getAttribute("href"),
      ]),
    ).toEqual([
      ["Deploy Uptime Kuma", "/get-started?template=uptime-kuma"],
      ["Deploy n8n", "/get-started?template=n8n"],
      ["Deploy Plausible", "/get-started?template=plausible"],
    ]);
    expect(
      within(step)
        .getByRole("link", { name: "Browse every Template" })
        .getAttribute("href"),
    ).toBe("/templates");
  });

  it("copies the agent prompt the well shows, which logs in to this console's origin with --new-project --no-input", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderHome();
    const step = await deployStep();

    const shown = wellText(step, "Prompt for an AI agent");
    expect(shown).toContain(
      `\`cloudgate login --instance ${window.location.origin}\``,
    );
    expect(shown).toContain(
      "`cloudgate deploy --new-project <this folder's name> --no-input`",
    );
    fireEvent.click(
      within(step).getByRole("button", { name: "Copy the prompt" }),
    );
    await within(step).findByRole("button", { name: "prompt copied" });
    expect(writeText).toHaveBeenCalledWith(shown);
  });

  it("copies the terminal commands the well shows, which log in to this console's origin", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    renderHome();
    const step = await deployStep();
    fireEvent.click(
      within(step).getByRole("tab", { name: "From your terminal" }),
    );

    const shown = wellText(step, "Commands to deploy from a terminal");
    expect(shown).toContain(
      `cloudgate login --instance ${window.location.origin}\n`,
    );
    fireEvent.click(
      within(step).getByRole("button", { name: "Copy the commands" }),
    );
    await within(step).findByRole("button", { name: "commands copied" });
    expect(writeText).toHaveBeenCalledWith(shown);
  });

  it("links Connect an Agent to Settings → Agents", async () => {
    renderHome();
    const step = await deployStep();

    expect(
      within(step)
        .getByRole("link", { name: "Connect an Agent" })
        .getAttribute("href"),
    ).toBe("/settings/agents");
  });
});

/**
 * The deploy step ticks from the backend's rows (spec #205), and a CLI or
 * agent deploy happens outside the console, so nothing here invalidates the
 * read: the open step has to ask again on its own. Rendered under the
 * console's own query defaults, which switch focus refetching off.
 */
describe("OrganizationHome's deploy step after a Deployment elsewhere", () => {
  function renderAsTheConsole() {
    return render(
      <QueryClientProvider client={makeQueryClient()}>
        <OrganizationHome />
      </QueryClientProvider>,
    );
  }

  afterEach(() => {
    vi.useRealTimers();
    focusManager.setFocused(undefined);
  });

  it("ticks within a few seconds while the deploy step is the open one", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    renderAsTheConsole();
    await screen.findByText("1 of 5 done");
    checklist.findOne.mockResolvedValue(answer(["server", "deploy"]));

    await vi.advanceTimersByTimeAsync(10_000);

    expect(await screen.findByText("2 of 5 done")).toBeTruthy();
    const deploy = screen
      .getByText("Deploy your first app")
      .closest("li") as HTMLElement;
    expect(within(deploy).getByText("Done")).toBeTruthy();
    expect(within(deploy).queryByRole("tab")).toBeNull();
  });

  it("ticks when the operator comes back to the console's tab", async () => {
    renderAsTheConsole();
    await screen.findByText("1 of 5 done");
    checklist.findOne.mockResolvedValue(answer(["server", "deploy"]));

    focusManager.setFocused(false);
    focusManager.setFocused(true);

    expect(await screen.findByText("2 of 5 done")).toBeTruthy();
  });

  it("does not ask again once the deploy step is no longer the open one", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    checklist.findOne.mockResolvedValue(answer(["server", "deploy"]));
    renderAsTheConsole();
    await screen.findByText("2 of 5 done");

    await vi.advanceTimersByTimeAsync(60_000);

    expect(checklist.findOne).toHaveBeenCalledTimes(1);
  });
});
