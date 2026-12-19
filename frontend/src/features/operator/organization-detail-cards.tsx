import { useId, useState } from "react";

import { Card } from "@/components/console/card";
import { KVList, KVRow } from "@/components/console/kv-list";
import { RowLink } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { formatDay, formatMoney } from "@/lib/api/endpoints/billing";
import type { OperatorOrganizationDetail } from "@/lib/api/endpoints/operator";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import {
  organizationHref,
  planLabelOf,
  StateValue,
  SUSPENDED,
  usedOf,
} from "./organization-facts";

type Props = { organization: OperatorOrganizationDetail };

const dayOr = (iso: string | null, none = "None") =>
  iso ? formatDay(iso) : none;

/**
 * A suspension, as a red note under the header: the reason the customer
 * sees, and since when.
 */
export function SuspensionNote({ organization }: Props) {
  const { suspension } = organization;
  // Fades in only when a suspension lands while the page is open (Suspend
  // just answered); a page drawn already suspended shows it still.
  const [drawnWith] = useState(suspension !== null);
  if (!suspension) return null;
  return (
    <p
      role="note"
      aria-label="Suspended"
      className={cn(
        !drawnWith && "animate-fade",
        "flex flex-wrap items-center gap-2 rounded-lg border border-bad-line bg-bad-tint px-3 py-2 text-ui text-tx",
      )}
    >
      <StatusPill mark={SUSPENDED} />
      <span className="min-w-0 wrap-anywhere">{suspension.reason}</span>
      <span className="text-meta text-tx-3">
        Since {formatDay(suspension.suspendedAt)}
      </span>
    </p>
  );
}

/**
 * The Free trial row: its dates while the subscription it holds carries
 * them; "Used" with its start once they are gone; "Not eligible" for an
 * Organization that never had one but may no longer start one (it held a
 * plan, was Enterprise or was attached); "Not used" otherwise.
 */
function freeTrialOf({ billing, trialUsed }: OperatorOrganizationDetail) {
  if (billing.trialStartedAt && billing.trialEndsAt) {
    return `${formatDay(billing.trialStartedAt)} to ${formatDay(billing.trialEndsAt)}`;
  }
  if (billing.trialStartedAt) {
    return `Used, started ${formatDay(billing.trialStartedAt)}`;
  }
  return trialUsed ? "Not eligible" : "Not used";
}

/**
 * Plan, State, who pays for whom, and its billing dates (ADR-0100), with a
 * read-only link to its Stripe customer when it has one: none for an
 * Enterprise or Attached Organization.
 */
export function BillingCard({ organization }: Props) {
  const { billing, paidBy, attached } = organization;
  return (
    <Card aria-label="Billing">
      {/* The Stripe link is the card's last row, not a header action: the
          rail is narrower than a header's title and action side by side, so
          the action wrapped onto a line of its own under "Billing". */}
      <Card.Header title="Billing" headingLevel={2} />
      <Card.Body>
        <KVList>
          <KVRow label="Plan" value={planLabelOf(organization.plan)} />
          <KVRow
            label="State"
            value={<StateValue state={organization.state} />}
          />
          {paidBy ? (
            <KVRow
              label="Paid by"
              value={
                <RowLink href={organizationHref(paidBy.id)}>
                  {paidBy.name}
                </RowLink>
              }
            />
          ) : null}
          {attached.length > 0 ? (
            <KVRow
              label="Pays for"
              wrap
              value={attached.map((each, index) => (
                <span key={each.id}>
                  {index > 0 ? ", " : null}
                  <RowLink href={organizationHref(each.id)}>
                    {each.name}
                  </RowLink>
                </span>
              ))}
            />
          ) : null}
          <KVRow label="Free trial" value={freeTrialOf(organization)} />
          {/* The first subscription's start, a trial included: not a
              first payment, and "subscription" is Stripe's record. */}
          <KVRow
            label="First on a Hosted plan"
            value={dayOr(billing.firstSubscribedAt)}
          />
          <KVRow label="Add-ons" value={billing.addOns} />
          {billing.deletesOn ? (
            <KVRow label="Deleted on" value={formatDay(billing.deletesOn)} />
          ) : null}
          {billing.stripeCustomerUrl ? (
            <KVRow
              label="Stripe customer"
              value={
                <a
                  href={billing.stripeCustomerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-brand-tx underline-offset-3 hover:underline focus-visible:underline"
                >
                  Open in Stripe
                  <Icon name="ext" size={12} />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              }
            />
          ) : null}
        </KVList>
      </Card.Body>
    </Card>
  );
}

/**
 * How big it is, in counts only, and its Bought Servers: never a name or
 * anything else from inside a Project.
 */
export function UsageCard({ organization }: Props) {
  const { usage } = organization;
  const boughtServersId = useId();
  return (
    <Card aria-label="Usage">
      <Card.Header title="Usage" headingLevel={2} />
      <Card.Body>
        <KVList>
          <KVRow
            label="Servers"
            value={usedOf(organization, organization.servers)}
          />
          <KVRow
            label="Cloud Environments"
            value={usedOf(organization, organization.cloudEnvironments)}
          />
          <KVRow label="Cloud accounts" value={usage.cloudAccounts} />
          <KVRow label="Projects" value={usage.projects} />
          <KVRow label="Created" value={formatDay(organization.createdAt)} />
        </KVList>
        {usage.boughtServers.length > 0 ? (
          <div className="mt-4">
            <h3 id={boughtServersId} className="mb-1.5 text-meta text-tx-3">
              Bought Servers
            </h3>
            <ul
              aria-labelledby={boughtServersId}
              className="divide-y divide-line rounded-lg border border-line"
            >
              {usage.boughtServers.map((server) => (
                <li
                  key={server.id}
                  className="flex flex-wrap items-center gap-x-3 px-3 py-2 text-ui"
                >
                  <span className="font-mono tracking-mono text-tx">
                    {server.name}
                  </span>
                  <span className="text-tx-3">
                    {server.size} · {server.location}
                  </span>
                  <span className="ml-auto text-tx num">
                    {formatMoney(server.monthlyCents, "usd")}/mo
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
