import { useMemo, useState } from "react";

import { Chip } from "@/components/console/chip";
import { EmptyState } from "@/components/console/empty-state";
import { RowTime } from "@/components/console/rows/cells";
import { SearchInput } from "@/components/console/search-input";
import { StatusPill } from "@/components/console/status-pill";
import { Button } from "@/components/ui/button";
import { formatDay, PLAN_LABELS } from "@/lib/api/endpoints/billing";
import type {
  OperatorCount,
  OperatorOrganization,
  OperatorPlan,
  OperatorState,
} from "@/lib/api/endpoints/operator";
import type { Mark } from "@/lib/design/status";

/** Which write the Operator opened, on which Organization. */
export type Acting = {
  kind: "suspend" | "lift" | "enterprise" | "abuse";
  organization: OperatorOrganization;
};

/**
 * Every Organization as one entry: who it is and its standing on the first
 * line, its counts on the second, its writes on the right.
 *
 * It used to be a twelve-column `DataTable`, which never fitted its card at
 * any width a laptop has, so every row stacked into twelve label and value
 * lines and an Operator scrolled a screen per Organization. The facts are
 * short and few, so they sit side by side here and wrap, and the two that
 * change how the Operator reads the rest (Enterprise and a suspension) sit
 * by the name. The list keeps `created` order, oldest first, as the table's
 * default sort had it; the search narrows it by name or owner.
 */
export function OrganizationList({
  organizations,
  act,
}: {
  organizations: OperatorOrganization[];
  act: (acting: Acting) => void;
}) {
  const [query, setQuery] = useState("");
  const ordered = useMemo(
    () =>
      [...organizations].sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [organizations],
  );
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? ordered.filter(
        (row) =>
          row.name.toLowerCase().includes(needle) ||
          row.ownerEmail.toLowerCase().includes(needle),
      )
    : ordered;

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
          placeholder="Search name or owner"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          wrapperClassName="max-w-100"
        />
        <p className="ml-auto text-meta text-tx-3 num">
          {shown.length === ordered.length
            ? `${ordered.length} ${ordered.length === 1 ? "Organization" : "Organizations"}`
            : `${shown.length} of ${ordered.length}`}
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="px-4 py-6 text-center text-ui text-tx-3">
          No Organization’s name or owner matches “{query.trim()}”.
        </p>
      ) : (
        <ul
          aria-label="Organizations on this instance"
          className="divide-y divide-line"
        >
          {shown.map((row) => (
            <OrganizationEntry key={row.id} row={row} act={act} />
          ))}
        </ul>
      )}
    </>
  );
}

function OrganizationEntry({
  row,
  act,
}: {
  row: OperatorOrganization;
  act: (acting: Acting) => void;
}) {
  return (
    <li
      aria-label={row.name}
      className="px-4 py-4 transition-colors duration-100 hover:bg-panel-2"
    >
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
        <div className="min-w-0 grow basis-60">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body font-semibold wrap-anywhere text-tx">
              {row.name}
            </h3>
            {row.enterprise ? <Chip variant="brand">Enterprise</Chip> : null}
          </div>
          <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 text-ui text-tx-2">
            {row.ownerName ? (
              <>
                <span className="truncate text-tx">{row.ownerName}</span>
                <span aria-hidden="true" className="text-tx-4">
                  ·
                </span>
              </>
            ) : null}
            <span className="truncate" title={row.ownerEmail}>
              {row.ownerEmail}
            </span>
            {row.ownerEmailVerified ? null : <StatusPill mark={NOT_VERIFIED} />}
            <span aria-hidden="true" className="text-tx-4">
              ·
            </span>
            <span className="text-tx-3">
              Created <RowTime iso={row.createdAt} />
            </span>
          </p>
        </div>
        <Actions row={row} act={act} />
      </div>

      {row.suspension ? (
        <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-bad-line bg-bad-tint px-3 py-2 text-ui text-tx">
          <StatusPill mark={SUSPENDED} />
          <span className="min-w-0 wrap-anywhere">{row.suspension.reason}</span>
        </p>
      ) : null}

      <dl className="mt-3.5 flex flex-wrap gap-x-8 gap-y-3">
        <Fact term="Plan">{planCellOf(row)}</Fact>
        <Fact term="State">
          <StateValue state={row.state} />
        </Fact>
        <Fact term="Trial used">{row.trialUsed ? "Yes" : "No"}</Fact>
        <Fact term="Last sign-in">
          {row.lastSignInAt ? (
            <RowTime iso={row.lastSignInAt} />
          ) : (
            <span className="text-tx-3">Not recorded yet</span>
          )}
        </Fact>
        <Fact term="Members" num>
          {row.memberCount}
        </Fact>
        <Fact term="Servers" num>
          {usedOf(row, row.servers)}
        </Fact>
        <Fact term="Cloud Environments" num>
          {usedOf(row, row.cloudEnvironments)}
        </Fact>
      </dl>
    </li>
  );
}

/** One account fact: its name small and quiet, its value under it. */
function Fact({
  term,
  num,
  children,
}: {
  term: string;
  num?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div data-fact={term} className="min-w-0">
      <dt className="text-meta text-tx-3">{term}</dt>
      <dd
        className={
          num ? "mt-0.5 text-ui text-tx num" : "mt-0.5 text-ui text-tx"
        }
      >
        {children}
      </dd>
    </div>
  );
}

function Actions({
  row,
  act,
}: {
  row: OperatorOrganization;
  act: (acting: Acting) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Button
        type="button"
        size="sm"
        onClick={() => act({ kind: "abuse", organization: row })}
      >
        Forward abuse report
      </Button>
      <Button
        type="button"
        size="sm"
        onClick={() => act({ kind: "enterprise", organization: row })}
      >
        Enterprise
      </Button>
      {row.suspension ? (
        <Button
          type="button"
          size="sm"
          onClick={() => act({ kind: "lift", organization: row })}
        >
          Lift suspension
        </Button>
      ) : (
        <Button
          type="button"
          size="sm"
          variant="dngr"
          onClick={() => act({ kind: "suspend", organization: row })}
        >
          Suspend
        </Button>
      )}
    </div>
  );
}

const SUSPENDED: Mark = { glyph: "⊘", tone: "bad", label: "Suspended" };

/**
 * An owner who never confirmed their address: on the Hosted instance, an
 * abandoned sign-up rather than a customer (ADR-0100). Only the exception is
 * marked; a verified owner carries nothing.
 */
const NOT_VERIFIED: Mark = {
  glyph: "○",
  tone: "warn",
  label: "Email not verified",
};

/** The State as a pill in its plain words; "None" stays a plain word. */
function StateValue({ state }: { state: OperatorState }) {
  const mark = stateMarkOf(state);
  return mark ? <StatusPill mark={mark} /> : <>{stateLabelOf(state)}</>;
}

function stateMarkOf(state: OperatorState): Mark | null {
  const label = stateLabelOf(state);
  switch (state.kind) {
    case "paid":
      return { glyph: "●", tone: "ok", label };
    case "trial":
      return { glyph: "●", tone: "info", label };
    case "ends":
    case "moves-to-starter":
      return { glyph: "○", tone: "warn", label };
    case "payment-failing":
      return { glyph: "✕", tone: "bad", label };
    case "suspended":
      return SUSPENDED;
    case "lapsed":
      return { glyph: "⊘", tone: "mute", label };
    case "none":
      return null;
  }
}

/**
 * The Plan (ADR-0059): "Paid by <Paying Organization>" for an Attached
 * Organization, "Business, pays for N" for a Paying one, else its plan.
 */
function planCellOf(row: OperatorOrganization): string {
  if (row.paidBy) return `Paid by ${row.paidBy.name}`;
  const plan = planLabelOf(row.plan);
  return row.attached.length > 0
    ? `${plan}, pays for ${row.attached.length}`
    : plan;
}

/** Starter, Business, Enterprise, or None. */
function planLabelOf(plan: OperatorPlan | null): string {
  if (!plan) return "None";
  return plan === "enterprise" ? "Enterprise" : PLAN_LABELS[plan];
}

/** The State in plain words, never a Stripe status. */
function stateLabelOf(state: OperatorState): string {
  switch (state.kind) {
    case "trial":
      return `Trial, ends ${formatDay(state.endsAt)}`;
    case "ends":
      return `Ends on ${formatDay(state.endsAt)}`;
    case "moves-to-starter":
      return `Moves to Starter on ${formatDay(state.on)}`;
    case "paid":
      return "Paid";
    case "payment-failing":
      return "Payment failing";
    case "lapsed":
      return "Lapsed";
    case "suspended":
      return "Suspended";
    case "none":
      return "None";
  }
}

/**
 * What it holds against what it may hold. An Attached Organization's is its
 * own share against its Paying Organization's whole pool, "2 of Acme's 10";
 * a Paying Organization's counts are already the whole pool's.
 */
function usedOf(row: OperatorOrganization, count: OperatorCount): string {
  return row.paidBy
    ? `${count.used} of ${row.paidBy.name}'s ${count.allowed}`
    : `${count.used} of ${count.allowed}`;
}
