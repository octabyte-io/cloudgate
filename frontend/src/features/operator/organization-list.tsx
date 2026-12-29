import { useMemo, useState } from "react";

import { DataTable, type Column } from "@/components/console/data-table";
import { EmptyState } from "@/components/console/empty-state";
import { RowLink, RowSub } from "@/components/console/rows/cells";
import { SearchInput } from "@/components/console/search-input";
import { Segmented } from "@/components/console/segmented";
import { useSwapFade } from "@/components/console/use-swap-fade";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import { dayOf, timeExact } from "@/lib/format/time";

import { LastSignIn, organizationHref } from "./organization-facts";
import { PlanCell } from "./organization-plan-cell";

/** The one filter: everything, a free trial, paying, or needing attention. */
type Filter = "all" | "trial" | "paid" | "attention";

/**
 * Every Organization as one table row (spec #249): who it is, its Plan with
 * its State (and a mark when its owner never confirmed their email), Last
 * sign-in, Servers and when it was created. Its name opens its detail page,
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
            { value: "attention", label: `Attention (${attention})` },
          ]}
        />
        <p className="ml-auto text-meta text-tx-3 num">
          {shown.length === organizations.length
            ? `${organizations.length} ${organizations.length === 1 ? "Organization" : "Organizations"}`
            : `${shown.length} of ${organizations.length}`}
        </p>
      </div>
      <div ref={swap} className="@container">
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

/**
 * **The table has to fit beside the settings list**, or `DataTable` stacks it
 * and a laptop gets a phone's layout. Six columns never did. So the
 * Organization column truncates and takes the slack, State and Plan share one
 * column, and where the card is narrower still Created and then Servers give
 * way: both are on the detail page. Hidden in the table only: the stack a
 * phone gets drops a column's classes and lists them all.
 */
const COLUMNS: Column<OperatorOrganization>[] = [
  {
    id: "name",
    head: "Organization",
    tone: "key",
    truncate: true,
    compare: (a, b) => a.name.localeCompare(b.name),
    cell: (row) => (
      <>
        <div className="truncate">
          <RowLink href={organizationHref(row.id)} title={row.name}>
            {row.name}
          </RowLink>
        </div>
        <RowSub title={row.ownerEmail}>{row.ownerEmail}</RowSub>
      </>
    ),
  },
  {
    id: "plan",
    head: "Plan",
    cell: (row) => <PlanCell row={row} />,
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
    className: "@max-xl:hidden",
    compare: (a, b) => a.servers.used - b.servers.used,
    cell: (row) => <ServersCell row={row} />,
  },
  {
    id: "created",
    head: "Created",
    className: "@max-2xl:hidden",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
    cell: (row) => (
      <time dateTime={row.createdAt} title={timeExact(row.createdAt)}>
        {dayOf(row.createdAt)}
      </time>
    ),
  },
];

/**
 * "2 of 4", or "None" for one that holds none and may hold none. Whose pool an
 * Attached Organization's count is against is under its Plan: "Paid by Acme".
 */
function ServersCell({ row }: { row: OperatorOrganization }) {
  const { used, allowed } = row.servers;
  return used === 0 && allowed === 0 ? (
    <span className="text-tx-3">None</span>
  ) : (
    `${used} of ${allowed}`
  );
}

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
