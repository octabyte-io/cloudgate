import { settingsHref } from "./sections";

/**
 * The tabs of the settings screens long enough to have them (`SectionTabs`),
 * by id. A tab's id is its address, `/settings/<slug>#<id>`, so it is
 * declared here once and every link into a tab names it from here: rename a
 * tab's label freely, never its id.
 */
export const INSTANCE_TABS = {
  overview: "overview",
  address: "address",
  builds: "builds",
  gpu: "gpu",
  danger: "danger-zone",
} as const;

export const TRAEFIK_TABS = {
  files: "files",
  container: "container",
  dnsChallenge: "dns-challenge",
  requestMetrics: "request-metrics",
  danger: "danger-zone",
} as const;

export const ACCOUNT_TABS = {
  profile: "profile",
  security: "security",
  personalKeys: "personal-keys",
} as const;

/** A link to one tab of a settings screen. */
export function settingsTabHref(slug: string, tab: string): string {
  return `${settingsHref(slug)}#${tab}`;
}
