import { Chip } from "@/components/console/chip";
import { RowTime } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { formatDay, PLAN_LABELS } from "@/lib/api/endpoints/billing";
import type { OperatorState } from "@/lib/api/endpoints/operator";
import type { Mark } from "@/lib/design/status";

import type { ProtoOrganization, ProtoPerson } from "./fixtures";

export function planLabel(org: ProtoOrganization): string {
  if (!org.plan) return "None";
  return org.plan === "enterprise" ? "Enterprise" : PLAN_LABELS[org.plan];
}

export function stateLabel(state: OperatorState): string {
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
      return "No plan";
  }
}

function stateMark(state: OperatorState): Mark | null {
  const label = stateLabel(state);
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
      return { glyph: "⊘", tone: "bad", label };
    case "lapsed":
      return { glyph: "⊘", tone: "mute", label };
    case "none":
      return null;
  }
}

export function StateValue({ state }: { state: OperatorState }) {
  const mark = stateMark(state);
  return mark ? (
    <StatusPill mark={mark} />
  ) : (
    <span className="text-tx-3">{stateLabel(state)}</span>
  );
}

/** Email verified, as a pill only when it is not: the exception is the news. */
export function VerifiedMark({ person }: { person: ProtoPerson }) {
  return person.verified ? (
    <span className="text-tx-2">Verified</span>
  ) : (
    <StatusPill mark={{ glyph: "○", tone: "warn", label: "Not verified" }} />
  );
}

export function SignIn({ iso }: { iso: string | null }) {
  return iso ? (
    <RowTime iso={iso} />
  ) : (
    <span className="text-tx-3">Not recorded yet</span>
  );
}

export function RoleChip({ role }: { role: ProtoPerson["role"] }) {
  return (
    <Chip>
      {role === "owner" ? "Owner" : role === "admin" ? "Admin" : "Member"}
    </Chip>
  );
}

export function countOf(
  org: ProtoOrganization,
  c: { used: number; allowed: number },
) {
  if (!org.plan) return `${c.used}`;
  return `${c.used} of ${c.allowed}`;
}

/** Whether a row needs an Operator's eye: the filter's "Needs attention". */
export function needsAttention(org: ProtoOrganization): boolean {
  return (
    ["payment-failing", "lapsed", "suspended"].includes(org.state.kind) ||
    org.people.some((p) => p.role === "owner" && !p.verified)
  );
}
