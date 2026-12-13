import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { keys } from "@/lib/api/keys";

/**
 * Every Operator write is recorded in an Organization's audit log
 * (`OperatorService.recordWrite`), so every one shows in that Organization's
 * Operator history (#253). A write hook that refreshes only its own section
 * leaves an Organization's detail page, cached for the query client's
 * `staleTime`, showing a history without it. This census enumerates every
 * `useMutation` the Operator page declares, from its own hook modules, and
 * holds each to refreshing the detail pages.
 */

const HOOK_MODULES = ["use-operator.ts", "use-operator-abuse.ts"] as const;

/** Every endpoint call answers at once: the census is about what follows. */
const answering = () => new Proxy({}, { get: () => () => Promise.resolve({}) });

vi.mock("@/lib/api/endpoints/operator", () => ({ operatorApi: answering() }));
vi.mock("@/lib/api/endpoints/operator-abuse", () => ({
  operatorAbuseApi: answering(),
}));
vi.mock("@/lib/auth/client", () => ({
  authClient: {},
  useActiveOrganizationId: () => ({ organizationId: "org-operator" }),
}));
vi.mock("@/lib/realtime/gateways", () => ({ endAllTerminals: () => {} }));

/** The `use…` functions in a module's source whose body calls `useMutation`. */
function writeHooksOf(file: string): string[] {
  const source = readFileSync(join(__dirname, file), "utf8");
  const declarations = source.split(/^export function /m).slice(1);
  return declarations
    .filter((body) => body.includes("useMutation("))
    .map((body) => body.slice(0, body.indexOf("(")));
}

const WRITE_HOOKS = HOOK_MODULES.flatMap((file) =>
  writeHooksOf(file).map((name) => ({ file, name })),
);

afterEach(cleanup);

describe("every Operator write refreshes the Organization detail pages", () => {
  it("finds the Operator page's write hooks, and only those", () => {
    // The enumeration itself: a parsing slip that finds nothing would pass
    // every case below vacuously.
    expect(WRITE_HOOKS.map((hook) => hook.name).sort()).toEqual(
      [
        "useApplyReprice",
        "useCloseAbuseReport",
        "useDeleteOrphanMachine",
        "useForwardAbuseReport",
        "useLiftSuspension",
        "usePowerOff",
        "usePowerOn",
        "useSetBoughtServerSettings",
        "useSetEnterprise",
        "useSuspendOrganization",
      ].sort(),
    );
  });

  it.each(WRITE_HOOKS)(
    "$name leaves no Organization's detail page fresh",
    async ({ file, name }) => {
      const hooks = (await import(`./${file.replace(/\.ts$/, "")}`)) as Record<
        string,
        () => { mutateAsync: (vars: unknown) => Promise<unknown> }
      >;
      const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
      });
      const detail = keys.operatorOrganization("org-someone");
      queryClient.setQueryData(detail, { id: "org-someone" });
      const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={queryClient}>
          {children}
        </QueryClientProvider>
      );

      const { result } = renderHook(() => hooks[name](), { wrapper });
      await act(() => result.current.mutateAsync({}));

      expect(queryClient.getQueryState(detail)?.isInvalidated).toBe(true);
    },
  );
});
