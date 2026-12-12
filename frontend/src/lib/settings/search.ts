import type { IconName } from "@/lib/design/icons";

import { settingsHref, type SettingsSection } from "./sections";
import { ACCOUNT_TABS, INSTANCE_TABS, TRAEFIK_TABS } from "./tabs";

/**
 * **What ⌘K finds under Settings**: every section the reader is shown, and
 * the cards inside a section that a person looks for by their own name.
 *
 * A section is found by its label and by the words below — the things on its
 * page a person might type instead ("2fa", "domain", "invite"). A card gets a
 * row of its own only where it has an anchor on its page to land on; the
 * rest are reached through their section's words. Both tables are keyed by
 * the section's slug, so a section that is not shown takes its cards and
 * its words with it. A card's words are not repeated on its section, or
 * the section would tie with the card it holds.
 */

/** Words a section's page answers to that its label does not say. */
const SECTION_WORDS: Partial<Record<string, string>> = {
  // Nothing here: each of Account's cards has a row of its own, and the
  // card, not the page above it, is the better answer to "2fa".
  members: "people team users invite invitations roles access",
  agents: "mcp coding agent ai key claude",
  organizations: "organization switch default",
  certificates: "tls ssl cert pem",
  billing: "plan subscription upgrade downgrade invoices payment",
  "git-providers": "github gitlab gitea bitbucket repository git",
  registries: "docker image push pull registry",
  "cloud-accounts": "aws google cloud gcp",
  destinations: "s3 bucket backup storage",
  notifications: "slack discord email telegram webhook alert",
  ai: "openai anthropic model llm provider key",
  traefik: "ingress proxy",
  // Instance and Traefik have nothing here either: each tab has its row.
  maintenance: "disk docker space prune clean reclaim images",
  operator: "organizations owners plans",
  license: "enterprise activate key",
  "audit-log": "history who did activity",
  roles: "permissions custom role rbac",
  sso: "saml oidc okta identity provider scim directory",
  "forward-auth": "proxy authentication oauth2",
  branding: "white label white-label logo favicon colors",
};

/**
 * A card or a tab with an anchor on its section's page. `id` is the anchor:
 * a tab's id from `tabs.ts`, which opens that tab, or a card's element id,
 * which opens the tab holding it (its `anchors`) and scrolls to it.
 * `search.test.ts` holds each one to its page.
 */
export type SettingsCardEntry = {
  slug: string;
  id: string;
  label: string;
  icon: IconName;
  words: string;
};

export const SETTINGS_CARDS: SettingsCardEntry[] = [
  { slug: "account", id: ACCOUNT_TABS.profile, label: "Profile", icon: "user", words: "name email avatar" },
  { slug: "account", id: "password", label: "Password", icon: "lock", words: "change password security" },
  { slug: "account", id: "two-factor", label: "Two-factor", icon: "shield", words: "2fa mfa totp authenticator otp security" },
  { slug: "account", id: "sessions", label: "Sessions", icon: "monitor", words: "signed in devices sign out security" },
  { slug: "account", id: ACCOUNT_TABS.personalKeys, label: "Personal keys", icon: "key", words: "api key token cli" },
  { slug: "instance", id: INSTANCE_TABS.overview, label: "Overview", icon: "server", words: "version health runtime" },
  { slug: "instance", id: INSTANCE_TABS.address, label: "Address and domain", icon: "globe", words: "console domain public address ip dns https routing" },
  { slug: "instance", id: INSTANCE_TABS.builds, label: "Builds and previews", icon: "layers", words: "concurrent builds queue cloud runs preview lifetime" },
  { slug: "instance", id: INSTANCE_TABS.gpu, label: "GPU", icon: "cpu", words: "nvidia cuda driver" },
  { slug: "instance", id: INSTANCE_TABS.danger, label: "Danger zone", icon: "alert", words: "update restart upgrade queue" },
  { slug: "traefik", id: TRAEFIK_TABS.files, label: "Files", icon: "route", words: "traefik config yml" },
  { slug: "traefik", id: TRAEFIK_TABS.container, label: "Container", icon: "box", words: "traefik environment ports dashboard" },
  { slug: "traefik", id: TRAEFIK_TABS.dnsChallenge, label: "DNS-01 certificates", icon: "shield", words: "dns challenge wildcard certificate lets encrypt" },
  { slug: "traefik", id: TRAEFIK_TABS.requestMetrics, label: "Request metrics", icon: "activity", words: "access log rotate requests" },
  { slug: "traefik", id: TRAEFIK_TABS.danger, label: "Danger zone", icon: "alert", words: "restart traefik" },
];

export type SettingsSearchRow = {
  icon: IconName;
  name: string;
  /** "Settings" for a section, "Settings › Account" for a card in it. */
  path: string;
  words: string;
  href: string;
};

/** The rows for the sections this reader is shown, each followed by its cards. */
export function settingsSearchRows(
  sections: SettingsSection[],
): SettingsSearchRow[] {
  return sections.flatMap((section) => [
    {
      icon: section.icon,
      name: section.label,
      path: "Settings",
      words: SECTION_WORDS[section.slug] ?? "",
      href: settingsHref(section.slug),
    },
    ...SETTINGS_CARDS.filter((card) => card.slug === section.slug).map(
      (card) => ({
        icon: card.icon,
        name: card.label,
        path: `Settings › ${section.label}`,
        words: card.words,
        href: `${settingsHref(section.slug)}#${card.id}`,
      }),
    ),
  ]);
}

/** Every slug either table names, for the test that holds them to the registry. */
export const SEARCHED_SLUGS = [
  ...Object.keys(SECTION_WORDS),
  ...SETTINGS_CARDS.map((card) => card.slug),
];
