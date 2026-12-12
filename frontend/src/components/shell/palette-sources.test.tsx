import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const servers = vi.hoisted(() => vi.fn());
const projects = vi.hoisted(() => vi.fn());
const environments = vi.hoisted(() => vi.fn());
const services = vi.hoisted(() => vi.fn());
const templates = vi.hoisted(() => vi.fn());

// The five endpoints are the boundary; the session is only here to say which
// Organization is active.
vi.mock("@/lib/api/endpoints/servers", () => ({
  serversApi: { list: () => servers() },
}));
vi.mock("@/lib/api/endpoints/projects", () => ({
  projectsApi: { list: () => projects() },
}));
vi.mock("@/lib/api/endpoints/environments", () => ({
  environmentsApi: {
    listByProject: (id: string) => environments(id),
    listServices: () => services(),
  },
}));
vi.mock("@/lib/api/endpoints/templates", () => ({
  templatesApi: { list: () => templates() },
}));
vi.mock("@/lib/auth/client", () => ({
  useActiveOrganizationId: () => ({ organizationId: "org_1", pending: false }),
}));
const reader = vi.hoisted(() => ({ hosted: false, operator: false }));
vi.mock("@/features/operator/use-operator", () => ({
  useIsOperator: () => ({ ...reader, pending: false }),
}));
// Whether buying a Server is offered: the instance's mode, then the offer.
const about = vi.hoisted(() => vi.fn());
const offer = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api/endpoints/settings", () => ({
  settingsApi: { about: () => about() },
}));
vi.mock("@/lib/api/endpoints/bought-servers", () => ({
  boughtServersApi: { offer: () => offer() },
}));

const { usePaletteSources } = await import("./palette-sources");
type PaletteKind = import("./palette-sources").PaletteKind;
type PaletteResult = import("./palette-sources").PaletteResult;

afterEach(cleanup);
beforeEach(() => {
  reader.hosted = false;
  reader.operator = false;
  about.mockReset().mockResolvedValue({ mode: "self-hosted" });
  offer.mockReset().mockResolvedValue({ offered: false });
  servers.mockReset().mockResolvedValue([]);
  projects.mockReset().mockResolvedValue([]);
  environments.mockReset().mockResolvedValue([]);
  services.mockReset().mockResolvedValue([]);
  templates.mockReset().mockResolvedValue({ templates: [], copy: {} });
});

function sources() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const { result } = renderHook(() => usePaletteSources(true), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return result;
}

/**
 * Which kinds the palette could not read. An empty list and a refused
 * one both arrive as no rows, and only the first may be called "none yet".
 */
describe("usePaletteSources", () => {
  it("names nothing unavailable when every list answered, even empty", async () => {
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.unavailable).toEqual([]);
  });

  it("names Servers when their list is refused", async () => {
    servers.mockRejectedValue(new Error("403 Forbidden"));
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.unavailable).toEqual(["srv"]);
  });

  it("names Environments too when the Project list they hang off fails", async () => {
    projects.mockRejectedValue(new Error("403 Forbidden"));
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.unavailable).toEqual(["proj", "env"]);
  });

  it("names Environments when one Project's list of them fails", async () => {
    projects.mockResolvedValue([{ projectId: "p1", name: "ui-main" }]);
    environments.mockRejectedValue(new Error("500"));
    const result = sources();

    await waitFor(() => expect(result.current.unavailable).toEqual(["env"]));
  });

  it("names Services when their list is refused", async () => {
    services.mockRejectedValue(new Error("403 Forbidden"));
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.unavailable).toEqual(["svc"]);
  });

  it("names Templates when the catalogue cannot be reached", async () => {
    templates.mockRejectedValue(new Error("502"));
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(result.current.unavailable).toEqual(["tpl"]);
  });
});

/**
 * A Service is named by where it is, since three Environments may each have
 * a `web`, and opens on its own screen whatever its kind.
 */
describe("usePaletteSources svc: and tpl:", () => {
  it("puts its Project and Environment in front of a Service", async () => {
    projects.mockResolvedValue([{ projectId: "p1", name: "storefront" }]);
    environments.mockResolvedValue([
      { environmentId: "e1", name: "production" },
    ]);
    services.mockResolvedValue([
      {
        serviceType: "postgres",
        serviceId: "d1",
        name: "db",
        appName: "storefront-db-x1",
        environmentId: "e1",
      },
    ]);
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(
      result.current.results.find((row) => row.kind === "svc"),
    ).toMatchObject({
      name: "db",
      path: "storefront / production / ",
      hint: "PostgreSQL",
      href: "/databases/postgres/d1",
    });
  });

  it("opens a Template on the catalogue, as its card does", async () => {
    templates.mockResolvedValue({
      templates: [{ id: "n8n", name: "n8n", tags: ["Automation"] }],
      copy: {},
    });
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(
      result.current.results.find((row) => row.kind === "tpl"),
    ).toMatchObject({ name: "n8n", hint: "Automation", href: "/templates?template=n8n" });
  });
});

/**
 * `set:` offers the sections the settings index shows this reader, and no
 * others: a page the reader cannot open is not a result.
 */
describe("usePaletteSources set: settings", () => {
  const settings = (result: ReturnType<typeof sources>) =>
    result.current.results
      .filter((row) => row.kind === "set")
      .map((row) => row.href);

  it("offers every card with an anchor, landing on it", () => {
    expect(settings(sources())).toContain("/settings/account#two-factor");
  });

  it("offers the platform host's sections on a Self-hosted instance", () => {
    expect(settings(sources())).toContain("/settings/instance");
  });

  it("offers a customer on the Hosted instance neither the host's sections nor the Operator page", () => {
    reader.hosted = true;
    const hrefs = settings(sources());
    expect(hrefs).not.toContain("/settings/instance");
    expect(hrefs).not.toContain("/settings/operator");
    expect(hrefs).toContain("/settings/members");
  });

  it("offers an Operator on the Hosted instance both", () => {
    reader.hosted = true;
    reader.operator = true;
    const hrefs = settings(sources());
    expect(hrefs).toContain("/settings/instance");
    expect(hrefs).toContain("/settings/operator");
  });
});

/**
 * `go:` reads the rail's table, so it offers Requests exactly where the rail
 * does: to everybody, the Hosted instance's customers included, since Requests
 * reads each Server's own access log.
 */
describe("usePaletteSources go: pages", () => {
  const pages = (result: ReturnType<typeof sources>) =>
    result.current.results
      .filter((row) => row.kind === "go")
      .map((row) => row.name);

  it("offers Requests on a Self-hosted instance", () => {
    expect(pages(sources())).toContain("Requests");
  });

  it("offers Requests to a customer on the Hosted instance", () => {
    reader.hosted = true;
    expect(pages(sources())).toContain("Requests");
  });

  it("offers Requests to an Operator on the Hosted instance", () => {
    reader.hosted = true;
    reader.operator = true;
    expect(pages(sources())).toContain("Requests");
  });

  it("offers no Bought Servers page on a Self-hosted instance", async () => {
    const result = sources();

    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(pages(result)).not.toContain("Bought Servers");
    expect(offer).not.toHaveBeenCalled();
  });

  it("offers no Bought Servers page on the Hosted instance while buying is not offered", async () => {
    about.mockResolvedValue({ mode: "hosted" });
    const result = sources();

    await waitFor(() => expect(offer).toHaveBeenCalled());
    await waitFor(() => expect(result.current.pending).toBe(false));
    expect(pages(result)).not.toContain("Bought Servers");
  });

  it("offers the Bought Servers page on the Hosted instance with buying offered", async () => {
    about.mockResolvedValue({ mode: "hosted" });
    offer.mockResolvedValue({ offered: true });
    const result = sources();

    await waitFor(() => expect(pages(result)).toContain("Bought Servers"));
    expect(
      result.current.results.find((row) => row.name === "Bought Servers"),
    ).toMatchObject({ kind: "go", href: "/bought-servers" });
  });
});

/**
 * The order rows come back in. The name counts most and its start most of
 * all, so a word that only begins another word in a name ranks below one that
 * begins the name, and the unshown words still find a row.
 */
describe("filterPalette", () => {
  const row = (kind: PaletteKind, name: string, words?: string): PaletteResult => ({
    kind,
    icon: "cog",
    name,
    hint: "",
    words,
    href: `/${kind}/${name}`,
  });

  it("ranks a name that starts with the term above one with it in a later word", async () => {
    const { filterPalette } = await import("./palette-sources");
    const { groups } = filterPalette(
      [row("set", "Git providers"), row("go", "Projects")],
      "pro",
    );
    expect(groups.map((group) => group.kind)).toEqual(["go", "set"]);
  });

  it("needs every word typed, each anywhere in the row", async () => {
    const { filterPalette } = await import("./palette-sources");
    const { results } = filterPalette(
      [row("set", "Two-factor", "2fa totp"), row("set", "Password")],
      "two 2fa",
    );
    expect(results.map((each) => each.name)).toEqual(["Two-factor"]);
  });

  it("shows five of a kind for a bare query and all of them for its prefix", async () => {
    const { filterPalette } = await import("./palette-sources");
    const many = [1, 2, 3, 4, 5, 6, 7].map((n) => row("srv", `edge-${n}`));
    expect(filterPalette(many, "edge").groups).toEqual([
      expect.objectContaining({ kind: "srv", more: 2 }),
    ]);
    expect(filterPalette(many, "srv: edge").results).toHaveLength(7);
  });
});
