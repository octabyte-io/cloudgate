"use client";

import { RowLink, RowSub, RowTime } from "@/components/console/rows/cells";
import {
  organizationHref,
  planCellOf,
} from "@/features/operator/organization-facts";
import type { OperatorOrganization } from "@/lib/api/endpoints/operator";

import {
  byLastSignIn,
  needsAttention,
  NothingFound,
  serversOf,
  Standing,
  useSearch,
  type VariantProps,
} from "./shared";

/**
 * B: grouped by where each one stands, in the order an Operator acts. The
 * groups are the filter, so there is no filter control, and a sign-up with no
 * plan does not sit between two customers.
 */
export function VariantGroups({ organizations }: VariantProps) {
  const { query, found, field } = useSearch(organizations);
  const groups = groupsOf(found);

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3">
        {field}
        <p className="ml-auto text-meta text-tx-3 num">
          {found.length === organizations.length
            ? `${organizations.length} Organizations`
            : `${found.length} of ${organizations.length}`}
        </p>
      </div>
      {found.length === 0 ? <NothingFound query={query} /> : null}
      {groups.map((group) => (
        <section
          key={group.title}
          aria-label={group.title}
          className="border-b border-line last:border-b-0"
        >
          <h3 className="flex items-center gap-2 border-b border-line bg-panel-2 px-4 py-2 text-ui font-semibold text-tx-2">
            {group.title}
            <span className="font-normal text-tx-3 num">
              {group.rows.length}
            </span>
          </h3>
          <ul className="divide-y divide-line">
            {group.rows.map((row) => (
              <Entry key={row.id} row={row} />
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

function Entry({ row }: { row: OperatorOrganization }) {
  return (
    <li className="grid grid-cols-1 items-center gap-x-4 gap-y-1.5 px-4 py-2.5 text-ui transition-colors duration-100 hover:bg-panel-2 hd:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_11rem]">
      <div className="min-w-0">
        <div className="truncate">
          <RowLink href={organizationHref(row.id)} title={row.name}>
            {row.name}
          </RowLink>
        </div>
        <RowSub title={row.ownerEmail}>{row.ownerEmail}</RowSub>
      </div>
      {row.state.kind === "none" && row.ownerEmailVerified ? (
        // Its group's heading already says it has no plan.
        <div className="max-hd:hidden" />
      ) : (
        <div className="min-w-0">
          <Standing row={row} />
          {row.plan ? (
            <RowSub className="mt-0.5">
              {planCellOf(row)}, {serversOf(row)} Servers
            </RowSub>
          ) : null}
        </div>
      )}
      <div className="flex flex-wrap items-baseline gap-x-2 text-tx-2 hd:block hd:text-right">
        <p>
          {row.lastSignInAt ? (
            <>
              Signed in <RowTime iso={row.lastSignInAt} />
            </>
          ) : (
            <span className="text-tx-3">Sign-in not recorded yet</span>
          )}
        </p>
        <p className="text-meta text-tx-3">
          Created <RowTime iso={row.createdAt} />
        </p>
      </div>
    </li>
  );
}

function groupsOf(rows: OperatorOrganization[]) {
  const sorted = [...rows].sort(byLastSignIn);
  const rest = sorted.filter((row) => !needsAttention(row));
  return [
    { title: "Needs attention", rows: sorted.filter(needsAttention) },
    {
      title: "On trial",
      rows: rest.filter((row) => row.state.kind === "trial"),
    },
    {
      title: "Paying",
      rows: rest.filter((row) => !["trial", "none"].includes(row.state.kind)),
    },
    { title: "No plan", rows: rest.filter((row) => row.state.kind === "none") },
  ].filter((group) => group.rows.length > 0);
}
