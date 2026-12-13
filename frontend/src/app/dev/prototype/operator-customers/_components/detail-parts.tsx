import { Card } from "@/components/console/card";
import { DataTable, type Column } from "@/components/console/data-table";
import { KVList, KVRow } from "@/components/console/kv-list";
import { RowLink, RowSub, RowTime } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { Button } from "@/components/ui/button";
import { formatDay } from "@/lib/api/endpoints/billing";
import { usd } from "@/lib/format/money";

import {
  countOf,
  planLabel,
  RoleChip,
  SignIn,
  StateValue,
  VerifiedMark,
} from "./bits";
import type { ProtoOrganization, ProtoPerson } from "./fixtures";

const day = (iso: string | null) => (iso ? formatDay(iso) : "None");

/** Every person member, never an Agent: who they are and how they sign in. */
export function PeopleCard({ org }: { org: ProtoOrganization }) {
  const columns: Column<ProtoPerson>[] = [
    {
      id: "name",
      head: "Person",
      tone: "key",
      compare: (a, b) => a.name.localeCompare(b.name),
      cell: (p) => (
        <div className="min-w-0">
          <div className="text-tx">{p.name}</div>
          <RowSub title={p.email}>{p.email}</RowSub>
        </div>
      ),
    },
    { id: "role", head: "Role", cell: (p) => <RoleChip role={p.role} /> },
    { id: "email", head: "Email", cell: (p) => <VerifiedMark person={p} /> },
    { id: "method", head: "Sign-in", cell: (p) => p.method },
    {
      id: "2fa",
      head: "2FA",
      cell: (p) =>
        p.twoFactor ? "On" : <span className="text-tx-3">Off</span>,
    },
    {
      id: "last",
      head: "Last sign-in",
      compare: (a, b) =>
        (a.lastSignInAt ?? "").localeCompare(b.lastSignInAt ?? ""),
      cell: (p) => <SignIn iso={p.lastSignInAt} />,
    },
    { id: "joined", head: "Joined", cell: (p) => <RowTime iso={p.joinedAt} /> },
  ];
  return (
    <Card>
      <Card.Header
        title="People"
        sub={`${org.people.length} ${org.people.length === 1 ? "person" : "people"}. Agents are not listed.`}
        headingLevel={2}
      />
      <Card.Body flush>
        <DataTable
          label="People in this Organization"
          columns={columns}
          rows={org.people}
          getRowId={(p) => p.id}
          defaultSort={{ id: "last", dir: "desc" }}
        />
      </Card.Body>
    </Card>
  );
}

export function BillingCard({
  org,
  hrefOf,
}: {
  org: ProtoOrganization;
  hrefOf: (id: string) => string;
}) {
  return (
    <Card>
      <Card.Header
        title="Billing"
        headingLevel={2}
        actions={
          org.stripeCustomerId ? (
            <a
              href={`https://dashboard.stripe.com/customers/${org.stripeCustomerId}`}
              target="_blank"
              rel="noreferrer"
              className="text-ui font-medium text-brand-tx hover:underline"
            >
              Open in Stripe
            </a>
          ) : null
        }
      />
      <Card.Body>
        <KVList>
          <KVRow label="Plan" value={planLabel(org)} />
          <KVRow label="State" value={<StateValue state={org.state} />} />
          {org.paidBy ? (
            <KVRow
              label="Paid by"
              value={
                <RowLink href={hrefOf(org.paidBy.id)}>
                  {org.paidBy.name}
                </RowLink>
              }
            />
          ) : null}
          {org.attached.length ? (
            <KVRow
              label="Pays for"
              value={org.attached.map((a) => (
                <RowLink key={a.id} href={hrefOf(a.id)}>
                  {a.name}
                </RowLink>
              ))}
            />
          ) : null}
          <KVRow
            label="Free trial"
            value={
              org.trialStartedAt
                ? `${day(org.trialStartedAt)} to ${day(org.trialEndsAt)}`
                : org.trialUsed
                  ? "Not eligible"
                  : "Not used"
            }
          />
          <KVRow label="First paid" value={day(org.firstPaidAt)} />
          <KVRow label="Add-ons" value={org.addOns} />
          {org.deletesOn ? (
            <KVRow label="Deleted on" value={day(org.deletesOn)} />
          ) : null}
        </KVList>
      </Card.Body>
    </Card>
  );
}

export function UsageCard({ org }: { org: ProtoOrganization }) {
  return (
    <Card>
      <Card.Header title="Usage" headingLevel={2} />
      <Card.Body>
        <KVList>
          <KVRow label="Servers" value={countOf(org, org.servers)} />
          <KVRow
            label="Cloud Environments"
            value={countOf(org, org.cloudEnvironments)}
          />
          <KVRow label="Cloud accounts" value={org.cloudAccounts} />
          <KVRow label="Projects" value={org.projects} />
          <KVRow label="Created" value={day(org.createdAt)} />
        </KVList>
        {org.boughtServers.length ? (
          <div className="mt-4">
            <h3 className="mb-1.5 text-meta text-tx-3">Bought Servers</h3>
            <ul className="divide-y divide-line rounded-lg border border-line">
              {org.boughtServers.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center gap-x-3 px-3 py-2 text-ui"
                >
                  <span className="font-mono tracking-mono text-tx">
                    {s.name}
                  </span>
                  <span className="text-tx-3">
                    {s.size} · {s.location}
                  </span>
                  <span className="ml-auto text-tx num">
                    {usd(s.monthly)}/mo
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card.Body>
    </Card>
  );
}

export function HistoryCard({ org }: { org: ProtoOrganization }) {
  return (
    <Card>
      <Card.Header
        title="Operator history"
        sub="Every Operator act on this Organization, newest first."
        headingLevel={2}
      />
      <Card.Body flush>
        {org.history.length === 0 ? (
          <p className="px-4 py-5 text-ui text-tx-3">
            No Operator has acted on this Organization.
          </p>
        ) : (
          <ol className="divide-y divide-line">
            {org.history.map((h) => (
              <li key={h.id} className="px-4 py-3">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-ui font-medium text-tx">{h.act}</span>
                  <span className="text-meta text-tx-3">
                    {h.operator} · <RowTime iso={h.at} />
                  </span>
                </div>
                {h.detail ? (
                  <p className="mt-0.5 text-ui text-tx-2 wrap-anywhere">
                    {h.detail}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        )}
      </Card.Body>
    </Card>
  );
}

export function SuspensionBanner({ org }: { org: ProtoOrganization }) {
  if (!org.suspension) return null;
  return (
    <p className="flex flex-wrap items-center gap-2 rounded-lg border border-bad-line bg-bad-tint px-3 py-2 text-ui text-tx">
      <StatusPill mark={{ glyph: "⊘", tone: "bad", label: "Suspended" }} />
      <span className="min-w-0 wrap-anywhere">{org.suspension.reason}</span>
      <span className="text-meta text-tx-3">
        Since {day(org.suspension.suspendedAt)}
      </span>
    </p>
  );
}

export function Actions({ org }: { org: ProtoOrganization }) {
  return (
    <>
      <Button type="button" size="sm">
        Forward abuse report
      </Button>
      <Button type="button" size="sm">
        Enterprise
      </Button>
      {org.suspension ? (
        <Button type="button" size="sm">
          Lift suspension
        </Button>
      ) : (
        <Button type="button" size="sm" variant="dngr">
          Suspend
        </Button>
      )}
    </>
  );
}
