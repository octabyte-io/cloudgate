import { useState } from "react";

import { SearchInput } from "@/components/console/search-input";
import { StatusPill } from "@/components/console/status-pill";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import {
  NOT_VERIFIED,
  StateValue,
  usedOf,
} from "@/features/operator/organization-facts";

export type VariantProps = { organizations: OperatorOrganization[] };

/** Its name, its owner's email, or any person's name or email in it. */
export function matches(row: OperatorOrganization, query: string): boolean {
  const needle = query.trim().toLowerCase();
  return [
    row.name,
    row.ownerEmail,
    ...row.people.flatMap((person) => [person.name, person.email]),
  ].some((text) => text.toLowerCase().includes(needle));
}

export function needsAttention(row: OperatorOrganization): boolean {
  return (
    ["payment-failing", "lapsed", "suspended"].includes(row.state.kind) ||
    !row.ownerEmailVerified
  );
}

/** Newest Last sign-in first; none recorded last. */
export function byLastSignIn(a: OperatorOrganization, b: OperatorOrganization) {
  return (b.lastSignInAt ?? "").localeCompare(a.lastSignInAt ?? "");
}

/**
 * Where it stands, as one mark. An unverified owner takes the place of "None",
 * which is what such an Organization's State always is.
 */
export function Standing({ row }: { row: OperatorOrganization }) {
  if (row.state.kind !== "none") return <StateValue state={row.state} />;
  if (!row.ownerEmailVerified) return <StatusPill mark={NOT_VERIFIED} />;
  return <span className="text-tx-3">No plan</span>;
}

/** "0 of 0" says nothing, so an Organization that may hold none says so. */
export function serversOf(row: OperatorOrganization): string {
  return row.servers.used === 0 && row.servers.allowed === 0
    ? "None"
    : usedOf(row, row.servers);
}

export function useSearch(organizations: OperatorOrganization[]) {
  const [query, setQuery] = useState("");
  return {
    query,
    found: organizations.filter((row) => matches(row, query)),
    field: (
      <SearchInput
        label="Search Organizations"
        placeholder="Search name, person or email"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        wrapperClassName="max-w-100"
      />
    ),
  };
}

export function NothingFound({ query }: { query: string }) {
  return (
    <p className="px-4 py-6 text-center text-ui text-tx-3">
      {query.trim()
        ? `No Organization or person in one matches “${query.trim()}”.`
        : "No Organization is in this group."}
    </p>
  );
}
