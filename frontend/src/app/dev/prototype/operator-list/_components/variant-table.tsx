"use client";

import { useState } from "react";

import { DataTable, type Column } from "@/components/console/data-table";
import { RowLink, RowSub } from "@/components/console/rows/cells";
import { Segmented } from "@/components/console/segmented";
import { StatusPill } from "@/components/console/status-pill";
import {
  LastSignIn,
  organizationHref,
  planCellOf,
  planLabelOf,
} from "@/features/operator/organization-facts";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import { timeExact } from "@/lib/format/time";

import {
  needsAttention,
  NothingFound,
  serversOf,
  Standing,
  useSearch,
  type VariantProps,
} from "./shared";

type Filter = "all" | "trial" | "paid" | "attention";

/**
 * A: the same table, made to fit. The Organization column truncates and takes
 * the slack, and State and Plan are one column, so what the table needs is
 * under what settings leaves it at every width that has a section list.
 */
export function VariantTable({ organizations }: VariantProps) {
  const { query, found, field } = useSearch(organizations);
  const [filter, setFilter] = useState<Filter>("all");
  const shown = found.filter((row) => inFilter(row, filter));

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        {field}
        <Segmented<Filter>
          label="Show"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "trial", label: "Trial" },
            { value: "paid", label: "Paid" },
            {
              value: "attention",
              label: `Attention (${organizations.filter(needsAttention).length})`,
            },
          ]}
        />
      </div>
      <DataTable
        label="Organizations on this instance"
        columns={COLUMNS}
        rows={shown}
        getRowId={(row) => row.id}
        defaultSort={{ id: "last-sign-in", dir: "desc" }}
        empty={<NothingFound query={query} />}
      />
    </>
  );
}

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
        <RowSub title={row.ownerEmail} className="font-normal">
          {row.ownerEmail}
        </RowSub>
      </>
    ),
  },
  {
    id: "plan",
    head: "Plan",
    cell: (row) => (
      <>
        <ShortStanding row={row} />
        {row.plan ? (
          <RowSub className="mt-0.5 max-w-40" title={planLineOf(row)}>
            {planLineOf(row)}
          </RowSub>
        ) : null}
      </>
    ),
  },
  {
    id: "last-sign-in",
    head: "Last sign-in",
    compare: (a, b) =>
      (a.lastSignInAt ?? "").localeCompare(b.lastSignInAt ?? ""),
    cell: (row) => <LastSignIn iso={row.lastSignInAt} />,
  },
  {
    id: "servers",
    head: "Servers",
    tone: "num",
    compare: (a, b) => a.servers.used - b.servers.used,
    cell: (row) =>
      row.servers.used + row.servers.allowed === 0 ? (
        <span className="text-tx-3">None</span>
      ) : row.paidBy ? (
        // Whose pool it is is under its Plan, two columns to the left.
        `${row.servers.used} of ${row.servers.allowed}`
      ) : (
        serversOf(row)
      ),
  },
  {
    id: "created",
    head: "Created",
    compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
    cell: (row) => <CreatedDay iso={row.createdAt} />,
  },
];

/**
 * The State without its date, which is on the line under it: "Moves to Starter
 * on September 30" as one pill was the widest thing in the table.
 */
function ShortStanding({ row }: { row: OperatorOrganization }) {
  if (row.state.kind === "trial")
    return <StatusPill mark={{ glyph: "●", tone: "info", label: "Trial" }} />;
  if (row.state.kind === "ends")
    return <StatusPill mark={{ glyph: "○", tone: "warn", label: "Ending" }} />;
  if (row.state.kind === "moves-to-starter")
    return (
      <StatusPill
        mark={{ glyph: "○", tone: "warn", label: "Moves to Starter" }}
      />
    );
  return <Standing row={row} />;
}

/** The Plan, with the date its State turns on or who pays for it. */
function planLineOf(row: OperatorOrganization): string {
  if (row.paidBy) return `Paid by ${row.paidBy.name}`;
  if (row.state.kind === "trial" || row.state.kind === "ends")
    return `${planLabelOf(row.plan)} until ${shortDay(row.state.endsAt)}`;
  if (row.state.kind === "moves-to-starter")
    return `${planLabelOf(row.plan)} until ${shortDay(row.state.on)}`;
  return planCellOf(row);
}

/** Always a day: how many hours old a new sign-up is changes nothing here. */
function CreatedDay({ iso }: { iso: string }) {
  return (
    <time dateTime={iso} title={timeExact(iso)}>
      {shortDay(iso)}
    </time>
  );
}

function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en", {
    day: "numeric",
    month: "short",
  });
}

function inFilter(row: OperatorOrganization, filter: Filter): boolean {
  if (filter === "trial") return row.state.kind === "trial";
  if (filter === "paid")
    return ["paid", "ends", "moves-to-starter"].includes(row.state.kind);
  return filter === "all" || needsAttention(row);
}
