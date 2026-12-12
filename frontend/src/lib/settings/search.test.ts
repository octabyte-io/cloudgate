import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { SEARCHED_SLUGS, SETTINGS_CARDS, settingsSearchRows } from "./search";
import { SETTINGS_SECTIONS } from "./sections";
import { ACCOUNT_TABS, INSTANCE_TABS, TRAEFIK_TABS } from "./tabs";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "../..");

/** Where each section's cards are drawn, for the anchors it names. */
const CARD_SOURCES: Record<string, string> = {
  account: "features/settings/account/account-section.tsx",
  instance: "features/settings/platform/instance-section.tsx",
  traefik: "features/settings/platform/traefik-section.tsx",
};

/** Each section's tab ids: an anchor that is one opens the tab itself. */
const TAB_IDS: Record<string, readonly string[]> = {
  account: Object.values(ACCOUNT_TABS),
  instance: Object.values(INSTANCE_TABS),
  traefik: Object.values(TRAEFIK_TABS),
};

describe("the settings search tables", () => {
  it("name only sections the registry has", () => {
    const slugs = SETTINGS_SECTIONS.map((section) => section.slug);
    expect(SEARCHED_SLUGS.filter((slug) => !slugs.includes(slug))).toEqual([]);
  });

  // An anchor ⌘K lands on that the page does not carry is a result that
  // opens the page at its top and says nothing.
  it("name only anchors their section's page carries", () => {
    const missing = SETTINGS_CARDS.filter((card) => {
      const source = CARD_SOURCES[card.slug];
      if (!source) return true;
      if (TAB_IDS[card.slug]?.includes(card.id)) return false;
      return !readFileSync(join(SRC, source), "utf8").includes(`id="${card.id}"`);
    }).map((card) => `${card.slug}#${card.id}`);
    expect(missing).toEqual([]);
  });

  it("follow each section with its own cards, and leave a hidden section's out", () => {
    const account = SETTINGS_SECTIONS.find((section) => section.slug === "account");
    const members = SETTINGS_SECTIONS.find((section) => section.slug === "members");
    const rows = settingsSearchRows([members!]);
    expect(rows.map((row) => row.href)).toEqual(["/settings/members"]);

    const withCards = settingsSearchRows([account!]).map((row) => row.href);
    expect(withCards[0]).toBe("/settings/account");
    expect(withCards).toContain("/settings/account#two-factor");
  });
});
