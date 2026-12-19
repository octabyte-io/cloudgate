import { useMemo, useState } from "react";

import { Chip } from "@/components/console/chip";
import { DataTable, type Column } from "@/components/console/data-table";
import { EmptyState } from "@/components/console/empty-state";
import { RowLink, RowSub, RowTime } from "@/components/console/rows/cells";
import { SearchInput } from "@/components/console/search-input";
import { Segmented } from "@/components/console/segmented";
import { StatusPill } from "@/components/console/status-pill";
import { useSwapFade } from "@/components/console/use-swap-fade";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";

import {
  LastSignIn,
  NOT_VERIFIED,
  organizationHref,
  planCellOf,
  StateValue,
  usedOf,
} from "./organization-facts";

/** The one filter: everything, a free trial, paying, or needing attention. */
type Filter = "all" | "trial" | "paid" | "attention";

/**
 * Every Organization as one table row (spec #249, prototype List A): who it
 * is (with a mark when its owner never confirmed their email), its State,
 * Plan, Last sign-in, Servers and when it was created. Its name opens its detail page,
 * where the writes and everything else are (ADR-0100); a row has no buttons.
 *
 * It is sorted by Last sign-in, newest first, so a dormant customer sinks and
 * one nobody has signed in to since sign-ins were recorded sits last. The
 * search matches its name and any person's name or email in it, so the
 * Organization a support email came from is found whoever wrote it. The
 * filter narrows to a free trial, to paying, or to what needs an Operator.
 *
 * It replaced an entry list that put twelve facts on every row; Members,
 * Cloud Environments, Trial used and a suspension's reason are on the detail
 * page now. On a phone `DataTable` stacks each row into label and value
 * lines of its own accord.
 */
export function OrganizationList({
  organizations,
}: {
  organizations: OperatorOrganization[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const needle = query.trim().toLowerCase();
  const shown = useMemo(
    () =>
      organizations.filter(
        (row) => matchesFilter(row, filter) && matchesSearch(row, needle),
      ),
    [organizations, filter, needle],
  );
  const attention = organizations.filter(needsAttention).length;
  // The rows fade in place when the filter changes, as Bought Servers' do.
  // Never on the search: it answers on every keystroke.
  const swap = useSwapFade<HTMLDivElement>(filter);

  if (organizations.length === 0) {
    return (
      <EmptyState icon="building" title="No Organizations yet">
        Every Organization on this instance is listed here once it is created.
      </EmptyState>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        <SearchInput
          label="Search Organizations"
          placeholder="Search name, person or email"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          wrapperClassName="max-w-100"
        />
        <Segmented<Filter>
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "trial", label: "Trial" },
            { value: "paid", label: "Paid" },
            { value: "attention", label: `Needs attention (${attention})` },
          ]}
        />
        <p className="ml-auto text-meta text-tx-3 num">
          {shown.length === organizations.length
            ? `${organizations.length} ${organizations.length === 1 ? "Organization" : "Organizations"}`
            : `${shown.length} of ${organizations.length}`}
        </p>
      </div>
      <div ref={swap}>
        <DataTable
          label="Organizations on this instance"
          columns={COLUMNS}
          rows={shown}
          getRowId={(row) => row.id}
          defaultSort={{ id: "last-sign-in", dir: "desc" }}
          empty={
            <p className="px-4 py-6 text-center text-ui text-tx-3">
              {needle
                ? `No Organization or person in one matches “${query.trim()}”.`
                : "No Organization is in this group."}
            </p>
          }
        />
      </div>
    </>
  );
}

const COLUMNS: Column<OperatorOrganization>[] = [
  {
    id: "name",
    head: "Organization",
    tone: "key",
    compare: (a, b) => a.name.localeCompare(b.name),
    cell: (row) => (
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-1.5">
          <RowLink href={organizationHref(row.id)}>{row.name}</RowLink>
          {row.enterprise ? <Chip variant="brand">Enterprise</Chip> : null}
          {row.paidBy ? <Chip>Paid by {row.paidBy.name}</Chip> : null}
        </div>
        <RowSub title={row.ownerEmail}>{row.ownerEmail}</RowSub>
        {/* Only the exception is marked, under the address it is about: a
            column of its own read "Verified" on nearly every row and was the
            one that pushed the table past the settings column's width, so
            every row stacked. */}
        {row.ownerEmailVerified ? null : (
          <div className="mt-1">
            <StatusPill mark={NOT_VERIFIED} />
          </div>
        )}
      </div>
    ),
  },
  {
    id: "state",
    head: "State",
    cell: (row) => <StateValue state={row.state} />,
  },
  // Plan and Servers may wrap ("Business, pays for 3", "2 of Acme's 10"), so
  // a laptop-width settings column keeps the table instead of stacking it.
  {
    id: "plan",
    head: "Plan",
    className: "min-w-24 whitespace-normal",
    cell: (row) => planCellOf(row),
  },
  {
    id: "last-sign-in",
    head: "Last sign-in",
    // None recorded sorts as the oldest, so newest first puts it last.
    compare: (a, b) =>
      (a.lastSignInAt ?? "").localeCompare(b.lastSignInAt ?? ""),
    cell: (row) => <LastSignIn iso={row.lastSignInAt} />,
  },
  {
    id: "servers",
    head: "Servers",
    tone: "num",
    className: "min-w-20 whitespace-normal",
    compare: (a, b) => a.servers.used - b.servers.used,
    cell: (row) => usedOf(row, row.servers),
  },
  {
    id: "created",
    head: "Created",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
    cell: (row) => <RowTime iso={row.createdAt} />,
  },
];

/** Its name, its owner's email, or any person's name or email in it. */
function matchesSearch(row: OperatorOrganization, needle: string): boolean {
  if (!needle) return true;
  return [
    row.name,
    row.ownerEmail,
    ...row.people.flatMap((person) => [person.name, person.email]),
  ].some((text) => text.toLowerCase().includes(needle));
}

function matchesFilter(row: OperatorOrganization, filter: Filter): boolean {
  switch (filter) {
    case "all":
      return true;
    case "trial":
      return row.state.kind === "trial";
    case "paid":
      // Paying for its plan now, a cancellation or a move down still ahead.
      return (
        row.state.kind === "paid" ||
        row.state.kind === "ends" ||
        row.state.kind === "moves-to-starter"
      );
    case "attention":
      return needsAttention(row);
  }
}

/**
 * Whether an Operator should look at it first (spec #249): its payment is
 * failing, it lapsed, it is suspended, or its owner never confirmed their
 * email.
 */
function needsAttention(row: OperatorOrganization): boolean {
  return (
    row.state.kind === "payment-failing" ||
    row.state.kind === "lapsed" ||
    row.state.kind === "suspended" ||
    !row.ownerEmailVerified
  );
}
