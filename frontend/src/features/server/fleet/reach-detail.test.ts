import { describe, expect, it } from "vitest";

import { reachDetail } from "./fleet-aside";

describe("reachDetail", () => {
  it("says out of how many and what the rest are, not the figure again", () => {
    expect(reachDetail({ reachable: 3, unreachable: 1, unchecked: 1 }, 5)).toBe(
      "of 5 · 1 not reachable · 1 not checked",
    );
  });

  it("says all of them when every Server was reached", () => {
    expect(reachDetail({ reachable: 2, unreachable: 0, unchecked: 0 }, 2)).toBe(
      "all of them",
    );
  });

  it("says none yet with no Servers", () => {
    expect(reachDetail({ reachable: 0, unreachable: 0, unchecked: 0 }, 0)).toBe(
      "none yet",
    );
  });
});
