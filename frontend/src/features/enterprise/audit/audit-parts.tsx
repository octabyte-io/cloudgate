import { MetaStrip } from "@/components/console/meta-strip";
import { RowSub } from "@/components/console/rows/cells";
import { StatusPill } from "@/components/console/status-pill";
import { Button } from "@/components/ui/button";
import type {
  AuditLogEntry,
  AuditOutcome,
  AuditScope,
} from "@/lib/api/endpoints/audit-logs";
import type { Mark } from "@/lib/design/status";

import { ActorName, actorLabel, auditActor } from "./audit-actor";
import { OUTCOME_LABELS } from "./audit-filters";

/*
 * The audit log's cells and the strips over its table, apart from the section
 * so the section stays a composition.
 */

/**
 * Who acted: an Agent by name with an "Agent" marker and its role, a person by
 * address and role. An Agent's address is never rendered — see `auditActor`.
 */
export function WhoCell({ entry }: { entry: AuditLogEntry }) {
  const actor = auditActor(entry);
  return (
    <span className="block min-w-0">
      <ActorName actor={actor} />
      <RowSub>{actor.role}</RowSub>
    </span>
  );
}

/**
 * Most entries succeeded, so that is said quietly and the two exceptions get a
 * pill: a trail is read for what was refused or failed, and twenty-five green
 * pills would bury the one that was not.
 */
const OUTCOME_MARKS: Record<Exclude<AuditOutcome, "succeeded">, Mark> = {
  refused: { glyph: "⊘", tone: "warn", label: "refused" },
  failed: { glyph: "✕", tone: "bad", label: "failed" },
};

export function OutcomeCell({ outcome }: { outcome: AuditOutcome }) {
  if (outcome === "succeeded") {
    return <span className="text-tx-3">{OUTCOME_LABELS.succeeded}</span>;
  }
  const mark = OUTCOME_MARKS[outcome];
  return mark ? <StatusPill mark={mark} /> : <>{outcome}</>;
}

/**
 * Says the list is one actor's, because `?userId=` has no control of its own
 * to show it. The actor is named from a row when there is one; an empty
 * page names nobody rather than printing an id.
 */
export function OneActorStrip({
  logs,
  onShowEveryone,
}: {
  logs: AuditLogEntry[];
  onShowEveryone: () => void;
}) {
  const who = logs[0] ? actorLabel(auditActor(logs[0])) : "one member";
  return (
    <MetaStrip>
      Showing only the entries of {who}.{" "}
      <Button type="button" size="xs" variant="qt" onClick={onShowEveryone}>
        Show everyone
      </Button>
    </MetaStrip>
  );
}

/**
 * Where the entries of deleted Organizations are, in one line.
 *
 * `count` is `null` for a caller without instance authority: they are told who
 * can read those entries and nothing about how many there are, since the
 * number would describe other Organizations. A reader who can see them gets
 * the count and a way there — and nothing at all when there are none, which is
 * every single-Organization install that has never deleted one.
 */
export function DeletedOrganizationsStrip({
  scope,
  count,
  onSwitch,
}: {
  scope: AuditScope;
  count: number | null;
  onSwitch: (next: AuditScope) => void;
}) {
  if (scope === "deleted-organizations") {
    return (
      <MetaStrip>
        These entries survived the deletion of their Organization. Only an owner
        or admin of the instance organization can read them.{" "}
        <Button
          type="button"
          size="xs"
          variant="qt"
          onClick={() => onSwitch("organization")}
        >
          Back to this Organization
        </Button>
      </MetaStrip>
    );
  }
  if (count === null) {
    return (
      <MetaStrip>
        Entries recorded in an Organization that has since been deleted are
        kept, and only an owner or admin of the instance organization can read
        them.
      </MetaStrip>
    );
  }
  if (count === 0) return null;
  return (
    <MetaStrip>
      <strong className="num">{count}</strong> more{" "}
      {count === 1 ? "entry was" : "entries were"} recorded in Organizations
      that have since been deleted, and this list cannot show{" "}
      {count === 1 ? "it" : "them"}.{" "}
      <Button
        type="button"
        size="xs"
        variant="qt"
        onClick={() => onSwitch("deleted-organizations")}
      >
        Show {count === 1 ? "it" : "them"}
      </Button>
    </MetaStrip>
  );
}
