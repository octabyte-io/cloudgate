"use client";

import { useState } from "react";

import { Chip } from "@/components/console/chip";
import { KVList, KVRow } from "@/components/console/kv-list";
import { RowLink, RowSub, RowTime } from "@/components/console/rows/cells";
import {
  LastSignIn,
  organizationHref,
  planCellOf,
  usedOf,
} from "@/features/operator/organization-facts";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";
import { cn } from "@/lib/utils";

import {
  byLastSignIn,
  NothingFound,
  serversOf,
  Standing,
  useSearch,
  type VariantProps,
} from "./shared";

/**
 * C: the list on the left, the picked Organization's facts on the right. Every
 * fact the list response carries is shown without leaving the page; the writes
 * stay on the detail page (ADR-0100). A phone has no room for the panel, so
 * there each row is a link to the detail page.
 */
export function VariantPreview({ organizations }: VariantProps) {
  const { query, found, field } = useSearch(organizations);
  const [picked, setPicked] = useState<string | null>(null);
  const rows = [...found].sort(byLastSignIn);
  const current = rows.find((row) => row.id === picked) ?? rows[0];

  return (
    <div className="hd:grid hd:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="min-w-0 border-line hd:border-r">
        <div className="flex border-b border-line px-4 py-3">{field}</div>
        {rows.length === 0 ? <NothingFound query={query} /> : null}
        <ul className="divide-y divide-line">
          {rows.map((row) => {
            const on = row.id === current?.id;
            return (
              <li key={row.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(row.id)}
                  className={cn(
                    "block w-full px-4 py-2.5 text-left text-ui transition-colors duration-100 max-hd:hidden",
                    on ? "bg-brand-tint" : "hover:bg-panel-2",
                  )}
                >
                  <Summary row={row} name={row.name} />
                </button>
                <div className="px-4 py-2.5 text-ui hd:hidden">
                  <Summary
                    row={row}
                    name={
                      <RowLink href={organizationHref(row.id)}>
                        {row.name}
                      </RowLink>
                    }
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      {current ? <Facts row={current} /> : null}
    </div>
  );
}

function Summary({
  row,
  name,
}: {
  row: OperatorOrganization;
  name: React.ReactNode;
}) {
  return (
    <>
      <span className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1 truncate font-medium text-tx">
          {name}
        </span>
        <span className="flex-none text-meta text-tx-3">
          {row.lastSignInAt ? <RowTime iso={row.lastSignInAt} /> : "No sign-in"}
        </span>
      </span>
      <span className="mt-1 flex items-center text-ui">
        <Standing row={row} />
      </span>
    </>
  );
}

function Facts({ row }: { row: OperatorOrganization }) {
  return (
    <section
      aria-label={row.name}
      aria-live="polite"
      className="sticky top-0 min-w-0 self-start p-4 max-hd:hidden"
    >
      <h3 className="text-lead font-semibold wrap-anywhere text-tx">
        {row.name}
      </h3>
      <RowSub title={row.ownerEmail}>{row.ownerEmail}</RowSub>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-ui">
        {/* "No plan" is the Plan row's to say. */}
        {row.state.kind === "none" && row.ownerEmailVerified ? null : (
          <Standing row={row} />
        )}
        {row.enterprise ? <Chip variant="brand">Enterprise</Chip> : null}
        {row.paidBy ? <Chip>Paid by {row.paidBy.name}</Chip> : null}
      </div>
      {row.suspension ? (
        <p className="mt-2 text-ui wrap-anywhere text-tx-2">
          {row.suspension.reason}
        </p>
      ) : null}
      <KVList className="mt-3">
        <KVRow label="Plan" value={planCellOf(row)} />
        <KVRow
          label="Last sign-in"
          value={<LastSignIn iso={row.lastSignInAt} />}
        />
        <KVRow label="Servers" value={serversOf(row)} />
        <KVRow
          label="Cloud Environments"
          value={
            row.cloudEnvironments.used + row.cloudEnvironments.allowed === 0
              ? "None"
              : usedOf(row, row.cloudEnvironments)
          }
        />
        <KVRow label="Members" value={row.memberCount} />
        <KVRow label="Created" value={<RowTime iso={row.createdAt} />} />
      </KVList>
      <p className="mt-3 text-ui">
        <RowLink href={organizationHref(row.id)}>Open Organization</RowLink>
      </p>
    </section>
  );
}
