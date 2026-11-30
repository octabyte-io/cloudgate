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

const role = vi.hoisted(() => ({ current: "owner" }));
const checklist = vi.hoisted(() => ({
  findOne: vi.fn(),
  dismiss: vi.fn(),
  show: vi.fn(),
}));
const push = vi.hoisted(() => vi.fn());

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
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const { HelpScreen } = await import("./help-screen");

/** The checklist's read, dismissed or not, with nothing done. */
const read = (dismissed: boolean) => ({
  mode: "hosted",
  dismissed,
  steps: ["server", "deploy", "domain", "invite", "alerts"].map((id) => ({
    id,
    done: false,
  })),
});

function renderHelp() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <HelpScreen />
    </QueryClientProvider>,
  );
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 20));

beforeEach(() => {
  role.current = "owner";
  push.mockReset();
  checklist.findOne.mockReset().mockResolvedValue(read(false));
  checklist.show.mockReset().mockResolvedValue(undefined);
});
afterEach(cleanup);

describe("HelpScreen", () => {
  it("names the support address as a mail link", () => {
    renderHelp();
    expect(
      screen.getByRole("heading", { level: 1, name: "Help & support" }),
    ).toBeTruthy();
    const email = screen.getByRole("link", { name: "Email support" });
    expect(email.getAttribute("href")).toBe("mailto:support@octabyte.io");
    expect(
      screen
        .getByRole("link", { name: "support@octabyte.io" })
        .getAttribute("href"),
    ).toBe("mailto:support@octabyte.io");
  });

  it("opens the user guide in a new tab", () => {
    renderHelp();
    const guides = screen
      .getByRole("heading", { name: "Guides" })
      .closest("section");
    expect(guides).toBeTruthy();
    const guide = within(guides as HTMLElement).getByRole("link", {
      name: /User guide/,
    });
    expect(guide.getAttribute("href")).toBe(
      "https://cloudgate.octabyte.io/docs/guide/get-started",
    );
    expect(guide.getAttribute("target")).toBe("_blank");
    expect(guide.getAttribute("rel")).toContain("noopener");
  });
});

describe("HelpScreen's Show Getting started", () => {
  it("brings the dismissed checklist back and goes to the Organization home", async () => {
    checklist.findOne.mockResolvedValue(read(true));
    renderHelp();

    fireEvent.click(
      await screen.findByRole("button", { name: "Show Getting started" }),
    );

    await waitFor(() => expect(push).toHaveBeenCalledWith("/"));
    expect(checklist.show).toHaveBeenCalledTimes(1);
  });

  it("is not offered while the checklist is not dismissed", async () => {
    renderHelp();

    await waitFor(() => expect(checklist.findOne).toHaveBeenCalled());
    await settled();
    expect(
      screen.queryByRole("button", { name: "Show Getting started" }),
    ).toBeNull();
  });

  it("is not offered to a Member, who is not shown the checklist", async () => {
    role.current = "member";
    renderHelp();

    await settled();
    expect(checklist.findOne).not.toHaveBeenCalled();
    expect(
      screen.queryByRole("button", { name: "Show Getting started" }),
    ).toBeNull();
  });
});
