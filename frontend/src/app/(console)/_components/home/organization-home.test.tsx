import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { GettingStarted } from "@/lib/api/endpoints/getting-started";

const grants = vi.hoisted(() => ({ project: true, server: true }));
const role = vi.hoisted(() => ({ current: "owner" }));
const checklist = vi.hoisted(() => ({
  read: vi.fn(),
  dismiss: vi.fn(),
  show: vi.fn(),
}));
const instanceMode = vi.hoisted(() => ({ current: "hosted" }));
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
  checklist.read.mockReset().mockResolvedValue(answer(["server"]));
  checklist.dismiss.mockReset().mockResolvedValue(undefined);
  checklist.show.mockReset().mockResolvedValue(undefined);
  stars.current = [];
  grants.project = true;
  grants.server = true;
});
afterEach(cleanup);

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
    expect(primary.map((link) => link.textContent)).toEqual(["Deploy an app"]);
  });

  it("opens each undone step's screen from its row", async () => {
    renderHome();
    const list = await card();

    const href = (name: string) =>
      within(list).getByRole("link", { name }).getAttribute("href");
    expect(href("Deploy an app")).toBe("/templates");
    expect(href("Add a domain")).toBe("/projects");
    expect(href("Invite")).toBe("/settings/members");
    expect(href("Set up alerts")).toBe("/settings/notifications");
    // A done step has nothing left to press.
    expect(
      within(list).queryByRole("link", { name: "Buy a server" }),
    ).toBeNull();
  });

  it("offers a Bought Server first on the Hosted instance", async () => {
    checklist.read.mockResolvedValue(answer());
    renderHome();
    const list = await card();

    const buy = within(list).getByRole("link", { name: "Buy a server" });
    expect(buy.getAttribute("href")).toBe("/servers/buy");
    expect(within(list).getByText("0 of 5 done")).toBeTruthy();
  });

  it("is hidden from a Member, and not asked for", async () => {
    role.current = "member";
    renderHome();

    expect(screen.getByRole("heading", { name: "Servers" })).toBeTruthy();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
    expect(checklist.read).not.toHaveBeenCalled();
  });

  it("stays dismissed once dismissed", async () => {
    renderHome();
    const list = await card();
    checklist.read.mockResolvedValue(answer(["server"], true));

    fireEvent.click(within(list).getByRole("button", { name: "Dismiss" }));

    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Getting started" }),
      ).toBeNull(),
    );
    expect(checklist.dismiss).toHaveBeenCalledTimes(1);

    cleanup();
    renderHome();
    await waitFor(() => expect(checklist.read).toHaveBeenCalledTimes(3));
    await settled();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
  });

  it("is gone once every step is done", async () => {
    checklist.read.mockResolvedValue(
      answer(["server", "deploy", "domain", "invite", "alerts"]),
    );
    renderHome();

    await waitFor(() => expect(checklist.read).toHaveBeenCalled());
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
    checklist.read.mockResolvedValue(selfHostedAnswer());
  });

  async function row(title: string): Promise<HTMLElement> {
    return (await screen.findByText(title)).closest("li") as HTMLElement;
  }

  it("shows a fresh install's first Owner the Server done, with the Same-machine warning beside it", async () => {
    renderHome();
    const server = await row("Get a Server");

    expect(within(server).getByText("Done")).toBeTruthy();
    expect(within(server).getByRole("note").textContent).toMatch(
      /^Cloudgate itself runs on this machine\. If the machine is lost, the apps on it and all of Cloudgate's records go with it/,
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
    ).toBe("/settings/instance");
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
    checklist.read.mockResolvedValue(selfHostedAnswer(["email"]));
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
    checklist.read.mockResolvedValue(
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

    await waitFor(() => expect(checklist.read).toHaveBeenCalled());
    await settled();
    expect(
      screen.queryByRole("heading", { name: "Getting started" }),
    ).toBeNull();
  });

  it("never shows the console domain, email or second Server steps, nor the warning, on the Hosted instance", async () => {
    instanceMode.current = "hosted";
    checklist.read.mockResolvedValue(answer(["server"]));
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
