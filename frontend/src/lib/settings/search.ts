import type { IconName } from "@/lib/design/icons";

import { settingsHref, type SettingsSection } from "./sections";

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
  traefik: "ingress proxy dashboard ports access log",
  instance: "version update restart upgrade domain console address ip builds concurrent previews gpu health",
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
 * A card with an anchor on its section's page. `id` is the anchor, and the
 * page's card carries the same id, which `settings-search.test.ts` holds.
 */
export type SettingsCardEntry = {
  slug: string;
  id: string;
  label: string;
  icon: IconName;
  words: string;
};

export const SETTINGS_CARDS: SettingsCardEntry[] = [
  { slug: "account", id: "profile", label: "Profile", icon: "user", words: "name email avatar" },
  { slug: "account", id: "password", label: "Password", icon: "lock", words: "change password" },
  { slug: "account", id: "two-factor", label: "Two-factor", icon: "shield", words: "2fa mfa totp authenticator otp" },
  { slug: "account", id: "sessions", label: "Sessions", icon: "monitor", words: "signed in devices sign out" },
  { slug: "account", id: "personal-keys", label: "Personal keys", icon: "key", words: "api key token cli" },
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
