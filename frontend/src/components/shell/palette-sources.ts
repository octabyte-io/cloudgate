import { useQueries, useQuery } from "@tanstack/react-query";

import { environmentsApi } from "@/lib/api/endpoints/environments";
import { projectsApi } from "@/lib/api/endpoints/projects";
import { serversApi } from "@/lib/api/endpoints/servers";
import { keys } from "@/lib/api/keys";
import {
  serviceKindIcon,
  serviceKindLabel,
} from "@/components/console/rows/service-row";
import { useIsOperator } from "@/features/operator/use-operator";
import { useSeesPlatformHost } from "@/features/operator/use-sees-platform-host";
import { NO_PLACE, templatesHref } from "@/features/templates/setup-place";
import { templatesApi } from "@/lib/api/endpoints/templates";
import { useBoughtServerOffer } from "@/lib/api/use-bought-server-offer";
import { useActiveOrganizationId } from "@/lib/auth/client";
import type { IconName } from "@/lib/design/icons";
import { settingsGroups } from "@/lib/settings/sections";
import { settingsSearchRows } from "@/lib/settings/search";

import { organizationNav, type OrganizationFacts } from "./nav";
import { serviceHref } from "./service-href";

/**
 * What ⌘K searches (e-console.html:2306-2400).
 *
 * Every row here comes from an endpoint, which is the whole reason the typed
 * prefixes are worth building: the palette can never offer something that is not
 * really there. Nothing is hand-written except the prefix list itself, and even
 * `go:`'s pages are read off the Organization nav table — so a phase that adds a
 * screen makes it findable by adding one row to `nav.ts`.
 *
 * Settings rows are the exception, and still not hand-written per page: they
 * are the sections `useSettingsGroups` shows this reader, with the words and
 * anchors `lib/settings/search.ts` keeps beside the section registry.
 *
 * ## Services, and the one prefix still missing
 *
 * `svc:` reads `GET /environments/services`, one request for every Service in
 * the Organization the reader may see. Before that route there was no
 * Organization-wide read of them, and walking each Environment's `findOne`
 * would have been one request per Environment. `dep:` is still out:
 * Deployments are listable only by an owner id, and the Deployments page is
 * where they are searched. `run:` and `acct:` belonged to the unbuilt
 * provisioning work and are out for good.
 */

export type PaletteKind =
  | "proj"
  | "env"
  | "svc"
  | "srv"
  | "tpl"
  | "set"
  | "go";

export type PaletteResult = {
  kind: PaletteKind;
  icon: IconName;
  name: string;
  /**
   * Where it lives, drawn quieter in front of the name: "storefront /
   * production / " for a Service, "Account" for a settings card.
   */
  path?: string;
  /** The line that tells two same-named things apart. Never decoration. */
  hint: string;
  /** Words it answers to that it does not show ("2fa"). Matched, never drawn. */
  words?: string;
  href: string;
};

/**
 * Everything the palette says about a kind, in one row per prefix: the tip, and
 * the words an empty result uses. The order breaks a tie between kinds that
 * match equally well, so the things you own come first and settings last:
 * "pro" is the Projects page before Account › Profile.
 */
export const PREFIXES: {
  prefix: PaletteKind;
  icon: IconName;
  description: string;
  /** "No Server matches …". */
  noun: string;
  /** "Servers could not be loaded …", and the heading over a kind's rows. */
  plural: string;
  /** Said only when the source answered, and answered with nothing. */
  noneYet: string;
}[] = [
  {
    prefix: "proj",
    icon: "folder",
    description: "Search Projects",
    noun: "Project",
    plural: "Projects",
    noneYet: "No Projects yet. Create one under Projects.",
  },
  {
    prefix: "env",
    icon: "list",
    description: "Search Environments",
    noun: "Environment",
    plural: "Environments",
    noneYet: "No Environments yet. Create one inside a Project.",
  },
  {
    prefix: "svc",
    icon: "box",
    description: "Search Services",
    noun: "Service",
    plural: "Services",
    noneYet: "No Services yet. Add one inside an Environment.",
  },
  {
    prefix: "srv",
    icon: "hdd",
    description: "Search Servers",
    noun: "Server",
    plural: "Servers",
    noneYet: "No Servers yet. Add one under Servers.",
  },
  {
    prefix: "tpl",
    icon: "book",
    description: "Search Templates",
    noun: "Template",
    plural: "Templates",
    noneYet: "The Template catalogue is empty.",
  },

  {
    prefix: "go",
    icon: "search",
    description: "Jump to a page",
    noun: "page",
    plural: "Pages",
    // Unreachable while the Organization nav table has any page in it.
    noneYet: "No pages to jump to.",
  },  {
    prefix: "set",
    icon: "cog",
    description: "Search settings",
    noun: "setting",
    plural: "Settings",
    // Unreachable: Account is shown to everybody.
    noneYet: "No settings to search.",
  },
];

/**
 * Every Organization-scope destination, from the one table that defines them,
 * with the rail's conditional rows decided the same way.
 */
function pages(facts: OrganizationFacts): PaletteResult[] {
  return organizationNav(facts).flatMap((entry) =>
    (entry.kind === "item" || entry.kind === "group") && entry.tab !== undefined
      ? [
          {
            kind: "go" as const,
            icon: entry.icon,
            name: entry.label,
            hint: "page",
            href: entry.tab,
          },
        ]
      : [],
  );
}

/**
 * Fetched only while the palette is open, and cached after that — so the first
 * ⌘K of a session costs requests and every later one costs none.
 */
export function usePaletteSources(open: boolean): {
  results: PaletteResult[];
  pending: boolean;
  /**
   * The kinds whose rows could not be read — a refused or failed request.
   * Their absence from `results` says nothing about whether any exist, so an
   * empty result must not say "none yet" for them: a role without
   * `server: ['read']` gets a 403 here on an instance full of Servers.
   */
  unavailable: PaletteKind[];
} {
  const { organizationId } = useActiveOrganizationId();
  const enabled = open && organizationId !== null;

  const servers = useQuery({
    queryKey: keys.servers.list(organizationId),
    queryFn: () => serversApi.list(),
    enabled,
  });

  const projects = useQuery({
    queryKey: keys.projects.list(organizationId),
    queryFn: () => projectsApi.list(),
    enabled,
  });

  // Every Service in the Organization in one read, named by Environment id;
  // the Environment lists below supply the names that make a path of it.
  const services = useQuery({
    queryKey: keys.environments.services(organizationId),
    queryFn: () => environmentsApi.listServices(),
    enabled,
  });

  // The catalogue, under the Templates screen's own key and lifetime
  // (`useTemplateCatalogue`), so whichever reads it first serves the other.
  const templates = useQuery({
    queryKey: keys.templates.catalogue(),
    queryFn: () => templatesApi.list(),
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    enabled: open,
  });

  // The Bought Servers page, offered only where buying is. Asked whether the
  // palette is open or not, since the rail asks it too and the answer is cached.
  const boughtServerOffered = useBoughtServerOffer().offered;

  // The settings sections this reader is shown, decided the way the settings
  // index decides them (`useSettingsGroups`): the Operator page for an
  // Operator only, the platform host's pages for whoever sees that host.
  const { operator } = useIsOperator();
  const { sees: platformHost } = useSeesPlatformHost();
  const settings = settingsSearchRows(
    settingsGroups({ operator, platformHost }).flatMap(
      (group) => group.sections,
    ),
  );

  // Environments are listed per Project — `GET /environments` takes a
  // `projectId` and there is no org-wide route — so this is one request per
  // Project, fanned out rather than chained.
  const rows = projects.data ?? [];
  const environments = useQueries({
    queries: rows.map((project) => ({
      queryKey: keys.environments.byProject(organizationId, project.projectId),
      queryFn: () => environmentsApi.listByProject(project.projectId),
      enabled,
    })),
    combine: (results) => ({
      byProject: results.map((result) => result.data ?? []),
      pending: results.some((result) => result.isPending),
      failed: results.some((result) => result.isError),
    }),
  });

  /** "storefront / production / ", for a Service's path. */
  const environmentPath = new Map<string, string>();
  environments.byProject.forEach((list, index) => {
    for (const environment of list) {
      environmentPath.set(
        environment.environmentId,
        `${rows[index]?.name ?? ""} / ${environment.name} / `,
      );
    }
  });

  const results: PaletteResult[] = [
    ...rows.map(
      (project): PaletteResult => ({
        kind: "proj",
        icon: "folder",
        name: project.name,
        hint: project.description || "Project",
        href: `/projects/${project.projectId}`,
      }),
    ),
    ...environments.byProject.flatMap((list, index) =>
      list.map(
        (environment): PaletteResult => ({
          kind: "env",
          icon: "list",
          // The Project in front, because "production" on its own names nothing.
          name: `${rows[index]?.name ?? ""} / ${environment.name}`,
          hint: "Environment",
          href: `/environments/${environment.environmentId}`,
        }),
      ),
    ),
    ...(services.data ?? []).map(
      (service): PaletteResult => ({
        kind: "svc",
        icon: serviceKindIcon(service.serviceType),
        name: service.name,
        // Where it is, because three Environments may each have a `web`.
        path: environmentPath.get(service.environmentId),
        hint: serviceKindLabel(service.serviceType),
        words: service.appName,
        href: serviceHref(service),
      }),
    ),
    ...(servers.data ?? []).map(
      (server): PaletteResult => ({
        kind: "srv",
        icon: "hdd",
        name: server.name,
        hint: `${server.ipAddress} · ${server.serverType} server`,
        href: `/servers/${server.serverId}`,
      }),
    ),
    ...(templates.data?.templates ?? []).map(
      (template): PaletteResult => ({
        kind: "tpl",
        icon: "book",
        name: template.name,
        hint: template.tags[0] ?? "Template",
        words: `${template.id} ${template.tags.join(" ")}`,
        // The catalogue opens a Template from its query, as each card does.
        href: templatesHref(NO_PLACE, template.id),
      }),
    ),
    ...settings.map(
      (row): PaletteResult => ({
        kind: "set",
        icon: row.icon,
        name: row.name,
        // "Account › " in front of a card; a section is under the heading alone.
        path:
          row.path === "Settings"
            ? undefined
            : `${row.path.replace(/^Settings › /, "")} › `,
        hint: "",
        words: row.words,
        href: row.href,
      }),
    ),
    ...pages({ boughtServerOffered }),
  ];

  // Environments hang off the Project list, so a Project list that failed is
  // an Environment list nobody could ask for.
  const unavailable: PaletteKind[] = [
    ...(projects.isError ? (["proj", "env"] as const) : []),
    ...(!projects.isError && environments.failed ? (["env"] as const) : []),
    ...(services.isError ? (["svc"] as const) : []),
    ...(servers.isError ? (["srv"] as const) : []),
    ...(templates.isError ? (["tpl"] as const) : []),
  ];

  return {
    results,
    pending:
      servers.isPending ||
      projects.isPending ||
      environments.pending ||
      services.isPending ||
      templates.isPending,
    unavailable,
  };
}

/** How many rows the list will show. Past this, typing is faster than scrolling. */
const LIMIT = 40;

/**
 * How many rows one kind shows when the query names no kind: enough to find
 * what was meant, few enough that one kind cannot push every other off the
 * list. Its prefix shows the rest.
 */
const PER_KIND = 5;

export type PaletteGroup = {
  kind: PaletteKind;
  results: PaletteResult[];
  /** Rows of this kind that matched and are not shown. */
  more: number;
};

export type PaletteQuery = {
  /** The prefix that was typed, if it was one we know. */
  kind: PaletteKind | null;
  /** What is left after the prefix. */
  term: string;
  /** Every row shown, in the order shown: `groups` flattened. */
  results: PaletteResult[];
  /** The rows under a heading per kind, the kind with the best match first. */
  groups: PaletteGroup[];
};

/**
 * How well a row answers the words typed, or 0 when one of them is nowhere
 * in it. The name counts most, and its start most of all: "pro" puts the
 * Projects page above Git *pro*viders. The path, the hint and the unshown
 * words count least, so "2fa" still finds Two-factor.
 */
export function matchScore(row: PaletteResult, words: string[]): number {
  const name = row.name.toLowerCase();
  const rest =
    `${row.path ?? ""} ${row.hint} ${row.words ?? ""}`.toLowerCase();
  let total = 0;
  for (const word of words) {
    if (name.startsWith(word)) total += 8;
    else if (startsAWord(name, word)) total += 6;
    else if (name.includes(word)) total += 4;
    else if (startsAWord(rest, word)) total += 2;
    else if (rest.includes(word)) total += 1;
    else return 0;
  }
  return total;
}

function startsAWord(text: string, word: string): boolean {
  let at = text.indexOf(word);
  while (at !== -1) {
    if (at === 0 || !/[a-z0-9]/.test(text[at - 1])) return true;
    at = text.indexOf(word, at + 1);
  }
  return false;
}

export function filterPalette(
  all: PaletteResult[],
  query: string,
): PaletteQuery {
  const match = /^([a-z]+):\s*(.*)$/i.exec(query);
  const typed = match?.[1].toLowerCase();
  const kind =
    PREFIXES.find((each) => each.prefix === typed)?.prefix ?? null;
  const term = (kind ? (match?.[2] ?? "") : query).trim().toLowerCase();
  const words = term.split(/\s+/).filter(Boolean);

  const groups = PREFIXES.filter((each) => kind === null || each.prefix === kind)
    .map((each) => {
      const scored = all
        .filter((row) => row.kind === each.prefix)
        .map((row) => ({ row, score: words.length ? matchScore(row, words) : 1 }))
        .filter((hit) => hit.score > 0)
        // Stable, so equal matches keep the order their source gave them.
        .sort((a, b) => b.score - a.score);
      const shown = kind === null ? PER_KIND : LIMIT;
      return {
        group: {
          kind: each.prefix,
          results: scored.slice(0, shown).map((hit) => hit.row),
          more: Math.max(0, scored.length - shown),
        },
        best: scored[0]?.score ?? 0,
      };
    })
    .filter(({ group }) => group.results.length > 0)
    // Stable too: a tie between kinds keeps PREFIXES' order.
    .sort((a, b) => b.best - a.best)
    .map(({ group }) => group);

  // The cap is on rows drawn, so a long list is cut at its tail, not its kinds.
  let room = LIMIT;
  const capped = groups
    .map((group) => {
      const results = group.results.slice(0, Math.max(room, 0));
      room -= results.length;
      return {
        ...group,
        results,
        more: group.more + group.results.length - results.length,
      };
    })
    .filter((group) => group.results.length > 0);

  return {
    kind,
    term,
    results: capped.flatMap((group) => group.results),
    groups: capped,
  };
}
