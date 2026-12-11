import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { settingsApi } from "@/lib/api/endpoints/settings";

const useActiveOrganizationId = vi.hoisted(() => vi.fn());

// One system boundary, replaced rather than driven: better-auth's session store,
// which `useInvalidate` reads at render. The other is `settingsApi.assignDomain`
// below — the POST itself — spied on so a test can watch whether the round trip
// was made at all.
vi.mock("@/lib/auth/client", async (original) => ({
  ...(await original<typeof import("@/lib/auth/client")>()),
  useActiveOrganizationId,
}));

const { AssignDomainCard } = await import("./console-domain-card");

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  useActiveOrganizationId.mockReset();
});

/** The card as the Platform section mounts it, plus the write it makes. */
function mount() {
  useActiveOrganizationId.mockReturnValue({
    organizationId: "org-1",
    pending: false,
  });
  const assignDomain = vi
    .spyOn(settingsApi, "assignDomain")
    .mockResolvedValue({} as never);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrap = (children: ReactNode) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  render(
    wrap(
      <AssignDomainCard
        host="console.example.com"
        https={false}
        certificateType="none"
        letsEncryptEmail={null}
      />,
    ),
  );
  return { assignDomain };
}

describe("AssignDomainCard", () => {
  it("refuses a console host Traefik would drop, at the field, without the round trip", async () => {
    // The host reaches ``Host(`<host>`)`` in `dynamic/cloudgate.yml`, and a
    // label ending in `-` is a rule Traefik discards: the console silently
    // stopped answering on the name and the operator was told nothing. The box
    // accepted anything up to 255 characters until the DTO gained the rule.
    const { assignDomain } = mount();

    fireEvent.change(screen.getByLabelText(/Host/), {
      target: { value: "console-.example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText(/Use only letters, numbers, hyphens and dots/),
    ).toBeTruthy();
    expect(assignDomain).not.toHaveBeenCalled();
  });

  it("sends a host without the whitespace it was pasted with", async () => {
    // The policy the shared rule owns rather than each form (X11-5): the
    // backend refuses surrounding whitespace in words of its own
    // (`hostSchema`: 'Domain name cannot have leading or trailing spaces'), and
    // this form resolves it instead of forwarding it — so the value that
    // reaches ``Host(`…`)`` in `dynamic/cloudgate.yml` is the one the rule was
    // applied to, and that refusal is unreachable from here rather than
    // contradicted.
    const { assignDomain } = mount();

    fireEvent.change(screen.getByLabelText(/Host/), {
      target: { value: "  console.example.com  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(assignDomain).toHaveBeenCalled());
    expect(assignDomain.mock.calls[0][0].host).toBe("console.example.com");
  });

  it("still saves an empty host, which is how the console domain is unassigned", async () => {
    // The regression the rule had to leave alone: an empty box is not a
    // malformed host but a deliberate action — the backend reads it as "no
    // console domain" and deletes `dynamic/cloudgate.yml`, which is what the
    // footer warns about.
    const { assignDomain } = mount();

    fireEvent.change(screen.getByLabelText(/Host/), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));

    // The body, not the argument list: TanStack Query hands a mutationFn its
    // own context as a second argument.
    await waitFor(() => expect(assignDomain).toHaveBeenCalled());
    expect(assignDomain.mock.calls[0][0]).toEqual({
      host: "",
      https: false,
      certificateType: "none",
      letsEncryptEmail: null,
    });
  });
});

/**
 * What a save leaves to do: nothing but DNS (spec #232).
 *
 * The backend trusts the saved domain's origin for sign-in on any plan, so the
 * card no longer warns that nobody can sign in there or names a license, an
 * env file or a restart.
 */
describe("AssignDomainCard's host hint", () => {
  const text = () => document.body.textContent ?? "";

  it("says the domain is ready once DNS resolves", () => {
    mount();

    fireEvent.change(screen.getByLabelText(/Host/), {
      target: { value: "panel.example.com" },
    });

    expect(text()).toContain(
      "Point a DNS record at this machine first. Once it resolves, the console is ready there, sign-in included.",
    );
  });

  it("says nothing about sign-in being refused, a license, TRUSTED_ORIGINS or a restart", () => {
    mount();

    expect(text()).not.toContain("Nobody can sign in");
    expect(text()).not.toContain("Trusted origins");
    expect(text()).not.toContain("TRUSTED_ORIGINS");
    expect(text()).not.toContain("license");
    expect(text()).not.toContain("restart");
  });

  it("says nothing about CLOUDGATE_API_URL, since a page on the domain dials its own origin", () => {
    mount();

    expect(text()).not.toContain("CLOUDGATE_API_URL");
  });

  it("says an empty host removes the router", () => {
    mount();

    fireEvent.change(screen.getByLabelText(/Host/), { target: { value: "" } });

    expect(text()).toContain("Leaving it empty removes the router.");
  });
});
