import type { IconName } from "@/lib/design/icons";

/**
 * The prototype's whole search index, as fixture rows.
 *
 * In the real build every row but `setting` and `action` comes from an
 * endpoint (the way `palette-sources.ts` already reads Projects, Environments
 * and Servers); `setting` rows come from a table beside `SETTINGS_SECTIONS`,
 * one line per card a person might look for. Only the shape is settled here.
 */

export type SearchKind =
  | "action"
  | "page"
  | "setting"
  | "project"
  | "environment"
  | "service"
  | "server"
  | "template";

export type SearchEntry = {
  kind: SearchKind;
  icon: IconName;
  name: string;
  /** Where it lives: "Settings › Account". Shown quieter, before the name. */
  path?: string;
  /** The line that tells two same-named things apart. */
  hint?: string;
  /** Words a person might type that are not in the name. Never shown. */
  keywords?: string;
  href: string;
};

export const KINDS: { kind: SearchKind; label: string; prefix: string }[] = [
  { kind: "action", label: "Actions", prefix: "do" },
  { kind: "page", label: "Pages", prefix: "go" },
  { kind: "setting", label: "Settings", prefix: "set" },
  { kind: "project", label: "Projects", prefix: "proj" },
  { kind: "environment", label: "Environments", prefix: "env" },
  { kind: "service", label: "Services", prefix: "svc" },
  { kind: "server", label: "Servers", prefix: "srv" },
  { kind: "template", label: "Templates", prefix: "tpl" },
];

const S = (
  slug: string,
  section: string,
  name: string,
  anchor: string,
  keywords: string,
  icon: IconName = "cog",
): SearchEntry => ({
  kind: "setting",
  icon,
  name,
  path: `Settings › ${section}`,
  keywords,
  // The sub-tab rides in the query, the card in the hash: the settings
  // sub-tabs thread owns the tab ids, this only links to them.
  href: anchor ? `/settings/${slug}#${anchor}` : `/settings/${slug}`,
});

export const ENTRIES: SearchEntry[] = [
  // Actions: verbs that open the same dialog the page's own button opens.
  { kind: "action", icon: "plus", name: "Create a Project", keywords: "new project add", href: "/projects?new=1" },
  { kind: "action", icon: "plus", name: "Add a Server", keywords: "new server connect ssh", href: "/servers?add=1" },
  { kind: "action", icon: "users", name: "Invite a member", keywords: "invite add teammate user email", href: "/settings/members?invite=1" },
  { kind: "action", icon: "book", name: "Deploy a Template", keywords: "new template marketplace", href: "/templates" },
  { kind: "action", icon: "key", name: "Create a personal key", keywords: "api token key", href: "/settings/account?tab=keys&new=1" },

  // Pages: the Organization rail, read off `nav.ts` as ⌘K's go: already is.
  { kind: "page", icon: "home", name: "Organization home", href: "/" },
  { kind: "page", icon: "hdd", name: "Servers", href: "/servers" },
  { kind: "page", icon: "folder", name: "Projects", href: "/projects" },
  { kind: "page", icon: "book", name: "Templates", href: "/templates" },
  { kind: "page", icon: "rocket", name: "Deployments", href: "/deployments" },
  { kind: "page", icon: "activity", name: "Monitoring", href: "/monitoring" },
  { kind: "page", icon: "globe", name: "Requests", href: "/requests" },
  { kind: "page", icon: "cog", name: "Settings", href: "/settings" },
  { kind: "page", icon: "buoy", name: "Help & support", href: "/help" },

  // Settings: every section, and the cards inside the long ones.
  S("account", "Account", "Profile", "profile", "name email avatar", "user"),
  S("account", "Account", "Password", "password", "change password reset", "lock"),
  S("account", "Account", "Two-factor", "two-factor", "2fa mfa totp authenticator otp", "shield"),
  S("account", "Account", "Sessions", "sessions", "signed in devices sign out logout", "monitor"),
  S("account", "Account", "Personal keys", "keys", "api key token cli", "key"),
  S("members", "Members", "Members", "", "people team users roles", "users"),
  S("members", "Members", "Invitations", "invitations", "invite pending email", "mail"),
  S("members", "Members", "Teams", "teams", "group", "users"),
  S("agents", "Agents", "Agents", "", "mcp coding agent ai key", "cpu"),
  S("organizations", "Organizations", "Organizations", "", "switch org default", "building"),
  S("certificates", "Certificates", "Certificates", "", "tls ssl cert pem", "shield"),
  S("billing", "Billing", "Current plan", "plan", "subscription upgrade downgrade price", "cash"),
  S("billing", "Billing", "Invoices", "invoices", "receipt payment", "cash"),
  S("git-providers", "Git providers", "Git providers", "", "github gitlab gitea bitbucket repository", "branch"),
  S("registries", "Registries", "Registries", "", "docker image push pull", "box"),
  S("cloud-accounts", "Cloud accounts", "Cloud accounts", "", "aws google gcp", "cloud"),
  S("destinations", "Destinations", "Destinations", "", "s3 bucket backup storage", "hdd"),
  S("notifications", "Notifications", "Notifications", "", "slack discord email telegram webhook alert", "mail"),
  S("ai", "AI", "AI provider", "", "openai anthropic model llm key", "spark"),
  S("traefik", "Traefik", "Traefik", "", "ingress proxy dashboard ports", "route"),
  S("traefik", "Traefik", "Rotate Traefik's access log", "access-log", "logs rotate", "route"),
  S("instance", "Instance", "This instance", "overview", "version update release", "server"),
  S("instance", "Instance › Address and domain", "Console domain", "network", "domain dns https url hostname", "globe"),
  S("instance", "Instance › Address and domain", "Public address", "network", "ip server address", "globe"),
  S("instance", "Instance › Builds and previews", "Concurrent builds", "builds", "queue parallel build", "layers"),
  S("instance", "Instance › Builds and previews", "Requested preview lifetime", "builds", "preview ttl expire", "clock"),
  S("instance", "Instance › GPU", "GPU support", "gpu", "nvidia cuda driver", "cpu"),
  S("instance", "Instance › Danger zone", "Update or restart", "danger", "upgrade restart update", "refresh"),
  S("maintenance", "Maintenance", "Disk usage", "disk", "docker space storage", "hdd"),
  S("maintenance", "Maintenance", "Reclaim disk", "reclaim", "prune clean docker images", "broom"),
  S("license", "License", "License key", "", "enterprise activate", "key"),
  S("audit-log", "Audit log", "Audit log", "", "history who did activity", "list"),
  S("roles", "Roles", "Roles", "", "permissions custom role rbac", "sliders"),
  S("sso", "Single sign-on", "Identity providers", "", "sso saml oidc okta google", "key"),
  S("sso", "Single sign-on", "Directory provisioning (SCIM)", "scim", "scim directory sync", "users"),
  S("forward-auth", "Forward auth", "Forward auth", "", "proxy authentication oauth2", "globe"),
  S("branding", "Branding", "Branding", "", "white label logo favicon colors", "palette"),

  // Projects and Environments: the endpoints ⌘K already reads.
  { kind: "project", icon: "folder", name: "storefront", hint: "The shop and its checkout", href: "/projects/p1" },
  { kind: "project", icon: "folder", name: "billing-api", hint: "Invoices and payments", href: "/projects/p2" },
  { kind: "project", icon: "folder", name: "internal-tools", hint: "Project", href: "/projects/p3" },
  { kind: "environment", icon: "list", name: "production", path: "storefront / ", href: "/environments/e1" },
  { kind: "environment", icon: "list", name: "staging", path: "storefront / ", href: "/environments/e2" },
  { kind: "environment", icon: "list", name: "production", path: "billing-api / ", href: "/environments/e3" },

  // Services: the one kind ⌘K cannot read today (one request per Environment).
  { kind: "service", icon: "box", name: "web", path: "storefront / production / ", hint: "Application", href: "/applications/a1" },
  { kind: "service", icon: "box", name: "checkout", path: "storefront / production / ", hint: "Application", href: "/applications/a2" },
  { kind: "service", icon: "db", name: "postgres", path: "storefront / production / ", hint: "PostgreSQL", href: "/databases/d1" },
  { kind: "service", icon: "db", name: "redis", path: "billing-api / production / ", hint: "Redis", href: "/databases/d2" },
  { kind: "service", icon: "layers", name: "metabase", path: "internal-tools / ", hint: "Compose stack", href: "/compose/c1" },
  { kind: "service", icon: "box", name: "invoice-worker", path: "billing-api / production / ", hint: "Application", href: "/applications/a3" },

  // Servers.
  { kind: "server", icon: "hdd", name: "edge-fra-1", hint: "49.12.80.14 · deploy server", href: "/servers/s1" },
  { kind: "server", icon: "hdd", name: "build-01", hint: "10.0.0.4 · build server", href: "/servers/s2" },

  // Templates: the catalogue `GET /templates` already answers.
  { kind: "template", icon: "book", name: "PostgreSQL", hint: "Database", keywords: "postgres sql db", href: "/templates/postgresql" },
  { kind: "template", icon: "book", name: "Plausible Analytics", hint: "Analytics", keywords: "stats web analytics", href: "/templates/plausible" },
  { kind: "template", icon: "book", name: "n8n", hint: "Automation", keywords: "workflow zapier", href: "/templates/n8n" },
  { kind: "template", icon: "book", name: "Metabase", hint: "Analytics", keywords: "bi dashboard", href: "/templates/metabase" },
  { kind: "template", icon: "book", name: "Uptime Kuma", hint: "Monitoring", keywords: "status uptime", href: "/templates/uptime-kuma" },
];
