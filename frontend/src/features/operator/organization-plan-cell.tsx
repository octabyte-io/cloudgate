import { RowSub } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import type {
  OperatorOrganization,
  OperatorState,
} from "@/lib/api/endpoints/operator";
import type { Mark } from "@/lib/design/status";
import { dayOf } from "@/lib/format/time";

import {
  NOT_VERIFIED,
  planCellOf,
  planLabelOf,
  StateValue,
} from "./organization-facts";

/**
 * The Organizations list's Plan column: the State as a pill, the Plan under
 * it, and a mark when the owner never confirmed their email.
 *
 * State and Plan were a column each, and State carried its date in the pill.
 * "Moves to Starter on September 30" was then the widest thing in the table
 * and one of the reasons it never fitted beside the settings list, so here the
 * date is on the Plan's line. The detail page has the room and keeps
 * `StateValue`'s whole sentence.
 */
export function PlanCell({ row }: { row: OperatorOrganization }) {
  const line = planLineOf(row);
  return (
    <div className="flex flex-col items-start gap-0.5">
      <ShortState row={row} />
      {row.ownerEmailVerified ? null : <StatusPill mark={NOT_VERIFIED} />}
      {line ? (
        <RowSub className="max-w-40" title={line}>
          {line}
        </RowSub>
      ) : null}
    </div>
  );
}

function ShortState({ row }: { row: OperatorOrganization }) {
  if (row.state.kind === "none") {
    // An unverified owner's mark is the news; "No plan" over it adds nothing.
    return row.ownerEmailVerified ? (
      <span className="text-tx-3">No plan</span>
    ) : null;
  }
  const mark = datelessMarkOf(row.state);
  return mark ? <StatusPill mark={mark} /> : <StateValue state={row.state} />;
}

/** A State that has a date, without it; null for one that has none. */
function datelessMarkOf(state: OperatorState): Mark | null {
  switch (state.kind) {
    case "trial":
      return { glyph: "●", tone: "info", label: "Trial" };
    case "ends":
      return { glyph: "○", tone: "warn", label: "Ending" };
    case "moves-to-starter":
      return { glyph: "○", tone: "warn", label: "Moves to Starter" };
    default:
      return null;
  }
}

/** Who pays for it, or its Plan with the day its State turns on; else null. */
function planLineOf(row: OperatorOrganization): string | null {
  if (row.paidBy) return `Paid by ${row.paidBy.name}`;
  if (!row.plan) return null;
  switch (row.state.kind) {
    case "trial":
    case "ends":
      return `${planLabelOf(row.plan)} until ${dayOf(row.state.endsAt)}`;
    case "moves-to-starter":
      return `${planLabelOf(row.plan)} until ${dayOf(row.state.on)}`;
    default:
      return planCellOf(row);
  }
}
