import { describe, expect, it } from "vitest";

import { perMonth } from "./per-month";

describe("perMonth", () => {
  it("writes a whole-dollar price without cents", () => {
    expect(perMonth(3400)).toBe("$34/month");
  });

  it("writes a price with cents out to the cent, never to one place", () => {
    expect(perMonth(680)).toBe("$6.80/month");
    expect(perMonth(4320)).toBe("$43.20/month");
  });
});
