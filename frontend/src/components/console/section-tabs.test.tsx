import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SectionTabs, type SectionTab } from "./section-tabs";

const TABS: SectionTab[] = [
  { id: "overview", label: "Overview", icon: "info", content: <p>Version card</p> },
  { id: "address", label: "Address and domain", icon: "globe", lede: "Where it is reached.", content: <p>Domain card</p> },
  { id: "danger-zone", label: "Danger zone", icon: "alert", anchors: ["restart"], content: <p>Restart card</p> },
];

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("SectionTabs", () => {
  it("draws no strip for one tab, only its content", () => {
    render(<SectionTabs label="Instance settings" tabs={TABS.slice(0, 1)} />);

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("Version card")).toBeDefined();
  });

  it("opens on the first tab when the URL names none", () => {
    render(<SectionTabs label="Instance settings" tabs={TABS} />);

    expect(screen.getByRole("tablist", { name: "Instance settings" })).toBeDefined();
    expect(screen.getByRole("tab", { name: "Overview" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Version card")).toBeDefined();
  });

  it("opens the tab the URL's hash names", () => {
    window.history.replaceState(null, "", "#address");
    render(<SectionTabs label="Instance settings" tabs={TABS} />);

    expect(screen.getByRole("tab", { name: "Address and domain" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Where it is reached.")).toBeDefined();
  });

  it("writes the chosen tab into the URL, and keeps the others mounted", () => {
    render(<SectionTabs label="Instance settings" tabs={TABS} />);

    fireEvent.click(screen.getByRole("tab", { name: "Danger zone" }));

    expect(window.location.hash).toBe("#danger-zone");
    expect(screen.getByRole("tab", { name: "Danger zone" }).getAttribute("aria-selected")).toBe("true");
    // Hidden, not unmounted: an unsaved edit on another tab survives.
    expect(screen.getByText("Version card", { selector: "p" })).toBeDefined();
  });

  it("opens the tab holding an anchor the hash names", () => {
    window.history.replaceState(null, "", "#restart");
    render(<SectionTabs label="Instance settings" tabs={TABS} />);

    expect(screen.getByRole("tab", { name: "Danger zone" }).getAttribute("aria-selected")).toBe("true");
  });

  it("falls back to the first tab for a hash it does not know", () => {
    window.history.replaceState(null, "", "#nowhere");
    render(<SectionTabs label="Instance settings" tabs={TABS} />);

    expect(screen.getByRole("tab", { name: "Overview" }).getAttribute("aria-selected")).toBe("true");
  });
});
