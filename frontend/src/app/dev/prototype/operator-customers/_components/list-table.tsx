import { Card } from "@/components/console/card";
import { Chip } from "@/components/console/chip";
import { DataTable, type Column } from "@/components/console/data-table";
import { RowLink, RowSub, RowTime } from "@/components/console/rows/cells";

import {
  countOf,
  planLabel,
  SignIn,
  StateValue,
  VerifiedMark,
} from "./bits";
import { byLastSignIn, useListFilter } from "./list-filter";
import {
  lastSignInOf,
  ORGANIZATIONS,
  ownerOf,
  type ProtoOrganization,
} from "./fixtures";

/**
 * Variant A: a sortable table. One line per Organization, the facts an
 * Operator scans across many (State, last sign-in) in columns, everything
 * else on the detail page. No buttons on the row: the name opens the page.
 */
export function ListTable({ hrefOf }: { hrefOf: (id: string) => string }) {
  const { shown, bar } = useListFilter(ORGANIZATIONS);
  const columns: Column<ProtoOrganization>[] = [
    {
      id: "name",
      head: "Organization",
      tone: "key",
      compare: (a, b) => a.name.localeCompare(b.name),
      cell: (org) => (
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <RowLink href={hrefOf(org.id)}>{org.name}</RowLink>
            {org.enterprise ? <Chip variant="brand">Enterprise</Chip> : null}
            {org.paidBy ? <Chip>Paid by {org.paidBy.name}</Chip> : null}
          </div>
          <RowSub title={ownerOf(org).email}>{ownerOf(org).email}</RowSub>
        </div>
      ),
    },
    {
      id: "state",
      head: "State",
      cell: (org) => <StateValue state={org.state} />,
    },
    { id: "plan", head: "Plan", cell: (org) => planLabel(org) },
    {
      id: "owner-email",
      head: "Owner email",
      cell: (org) => <VerifiedMark person={ownerOf(org)} />,
    },
    {
      id: "signin",
      head: "Last sign-in",
      compare: byLastSignIn,
      cell: (org) => <SignIn iso={lastSignInOf(org)} />,
    },
    {
      id: "servers",
      head: "Servers",
      tone: "num",
      compare: (a, b) => a.servers.used - b.servers.used,
      cell: (org) => countOf(org, org.servers),
    },
    {
      id: "created",
      head: "Created",
      compare: (a, b) => a.createdAt.localeCompare(b.createdAt),
      cell: (org) => <RowTime iso={org.createdAt} />,
    },
  ];
  return (
    <Card>
      <Card.Header
        title="Organizations"
        sub="Account facts only. Open one for its people, billing and history."
        headingLevel={2}
      />
      <Card.Body flush>
        {bar}
        <DataTable
          label="Organizations on this instance"
          columns={columns}
          rows={shown}
          getRowId={(org) => org.id}
          defaultSort={{ id: "signin", dir: "desc" }}
          empty={
            <p className="px-4 py-6 text-center text-ui text-tx-3">
              No Organization matches.
            </p>
          }
        />
      </Card.Body>
    </Card>
  );
}
