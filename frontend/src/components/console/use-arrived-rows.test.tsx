import { renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useArrivedRows } from "./use-arrived-rows";

describe("useArrivedRows", () => {
  it("marks nothing while the list is in flight or on its first answer", () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] | undefined }) => useArrivedRows(ids),
      { initialProps: { ids: undefined as string[] | undefined } },
    );
    expect(result.current.size).toBe(0);

    rerender({ ids: ["a", "b"] });
    expect(result.current.size).toBe(0);
  });

  it("marks only the ids a later answer adds", () => {
    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) => useArrivedRows(ids),
      { initialProps: { ids: ["a", "b"] } },
    );
    rerender({ ids: ["c", "a", "b"] });
    expect([...result.current]).toEqual(["c"]);

    // The same answer again keeps what it marked, so a re-render is quiet.
    rerender({ ids: ["c", "a", "b"] });
    expect([...result.current]).toEqual(["c"]);

    rerender({ ids: ["a", "b"] });
    expect(result.current.size).toBe(0);
  });
});
