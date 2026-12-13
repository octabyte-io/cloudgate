import { RowTime } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { formatDay, PLAN_LABELS } from "@/lib/api/endpoints/billing";
import type {
  OperatorCount,
  OperatorOrganization,
  OperatorPlan,
  OperatorState,
} from "@/lib/api/endpoints/operator";
import type { Mark } from "@/lib/design/status";

/**
 * The account facts the Operator list and an Organization's detail page
 * both read, in the same plain words (ADR-0050, ADR-0100).
 */

/** Where an Organization's detail page is. */
export function organizationHref(organizationId: string): string {
  return `/settings/operator/organizations/${organizationId}`;
}

export const SUSPENDED: Mark = { glyph: "⊘", tone: "bad", label: "Suspended" };

/**
 * An owner who never confirmed their address: on the Hosted instance, an
 * abandoned sign-up rather than a customer (ADR-0100). Only the exception is
 * marked; a verified owner carries nothing.
 */
export const NOT_VERIFIED: Mark = {
  glyph: "○",
  tone: "warn",
  label: "Email not verified",
};

/**
 * A **Last sign-in**, a person's or an Organization's (ADR-0100): none is
 * "Not recorded yet", never "Never", since sign-ins before it shipped were
 * not kept.
 */
export function LastSignIn({ iso }: { iso: string | null }) {
  return iso ? (
    <RowTime iso={iso} />
  ) : (
    <span className="text-tx-3">Not recorded yet</span>
  );
}

/** The State as a pill in its plain words; "None" stays a plain word. */
export function StateValue({ state }: { state: OperatorState }) {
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
export function planCellOf(row: OperatorOrganization): string {
  if (row.paidBy) return `Paid by ${row.paidBy.name}`;
  const plan = planLabelOf(row.plan);
  return row.attached.length > 0
    ? `${plan}, pays for ${row.attached.length}`
    : plan;
}

/** Starter, Business, Enterprise, or None. */
export function planLabelOf(plan: OperatorPlan | null): string {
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
export function usedOf(
  row: OperatorOrganization,
  count: OperatorCount,
): string {
  return row.paidBy
    ? `${count.used} of ${row.paidBy.name}'s ${count.allowed}`
    : `${count.used} of ${count.allowed}`;
}
