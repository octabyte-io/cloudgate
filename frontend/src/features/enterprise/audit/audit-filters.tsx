import { cloneElement, useState } from "react";

import { Picker } from "@/components/console/picker";
import { SearchInput } from "@/components/console/search-input";
import { Toolbar, ToolbarGap } from "@/components/console/toolbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AUDIT_ACTIONS,
  AUDIT_OUTCOMES,
  AUDIT_RESOURCE_TYPES,
  type AuditAction,
  type AuditActorKind,
  type AuditOutcome,
  type AuditResourceType,
} from "@/lib/api/endpoints/audit-logs";

export type AuditFilterState = {
  userEmail: string;
  actor: AuditActorKind | "";
  resourceName: string;
  action: AuditAction | "";
  resourceType: AuditResourceType | "";
  outcome: AuditOutcome | "";
  from: string;
  to: string;
};

export const EMPTY_FILTERS: AuditFilterState = {
  userEmail: "",
  actor: "",
  resourceName: "",
  action: "",
  resourceType: "",
  outcome: "",
  from: "",
  to: "",
};

/**
 * The filter row, built from `listAuditLogsSchema` and nothing else.
 *
 * **The two text filters and the two pickers do not behave the same way**, and
 * that is stated on the controls rather than left to be discovered: `userEmail`
 * and `resourceName` are `ilike '%…%'` substring matches, while `action` and
 * `resourceType` are exact and closed. So the text boxes say "contains" and the
 * pickers offer exactly the vocabulary the trail writes, straight from the DTO's
 * own enums.
 *
 * The enums here are **the DTO's**, and they hold what the trail
 * writes and nothing more: every entry it records is filterable here, and no
 * option names a kind or action that nothing writes — which is what the Kind
 * picker used to be for twenty-seven of its thirty options.
 *
 * `userId` is in the schema and is deliberately not offered as a control: it
 * is an exact match on a nanoid, and a filter you can only use by pasting an id
 * out of a database is a control that looks usable and is not. It arrives by
 * link instead — `?userId=` on the page's address, from the Agents section —
 * and `AuditSection` says so above the table.
 *
 * **Outcome** is exact and closed like the other pickers: `succeeded`,
 * `refused` or `failed`. Its value lives in the page's address (`?outcome=`)
 * rather than in local state, so a link can open the trail on one Agent's
 * refusals; `AuditSection` does that plumbing and this control does not know.
 *
 * **Actor** is the one way to find the rows the platform wrote with no
 * caller, an expired Requested preview's teardown among them: they have no
 * address, so "Email contains" can never match one. Exact and closed, like
 * the other pickers.
 *
 * The dates are `datetime-local` inputs and are sent as ISO strings, because
 * `from`/`to` are `z.coerce.date()`. A native picker rather than a component:
 * this is one bounded range on one screen, and it is the one control on it that
 * the operating system already renders in the reader's own locale and calendar.
 *
 * **Below the `hd` breakpoint the exact filters fold behind a Filters button**.
 * Six labelled controls wrapped raggedly at 390px and filled the first
 * screen before any entry. The two "contains" boxes stay out, since they are
 * the filters someone reaches for first; the button says how many of the folded
 * ones are set, so a narrowed trail never looks like the whole one. At `hd` and
 * up the group is `display: contents` and the row is exactly as it was.
 */
export function AuditFilters({
  value,
  onChange,
}: {
  value: AuditFilterState;
  onChange: (next: AuditFilterState) => void;
}) {
  const set = <K extends keyof AuditFilterState>(
    key: K,
    next: AuditFilterState[K],
  ) => onChange({ ...value, [key]: next });

  const dirty = Object.values(value).some((entry) => entry !== "");
  const [open, setOpen] = useState(false);
  const folded = FOLDED.filter((key) => value[key] !== "").length;

  // Two rows: the free-text searches and Clear on one, the six exact filters
  // in a grid under them. Labels sit above their control, so the controls line
  // up in columns instead of wrapping as label-and-control pairs of six widths.
  return (
    <div className="grid gap-3 border-b border-line px-4 py-3">
      <Toolbar>
        <SearchInput
          label="Filter by who did it"
          placeholder="Email contains…"
          value={value.userEmail}
          onChange={(event) => set("userEmail", event.target.value)}
        />
        <SearchInput
          label="Filter by what it was done to"
          placeholder="Name contains…"
          value={value.resourceName}
          onChange={(event) => set("resourceName", event.target.value)}
        />
        <Button
          type="button"
          size="sm"
          className="hd:hidden"
          aria-expanded={open}
          aria-controls={MORE_ID}
          onClick={() => setOpen((was) => !was)}
        >
          {folded > 0 ? `Filters (${folded})` : "Filters"}
        </Button>
        <ToolbarGap />
        <Button
          type="button"
          size="sm"
          variant="qt"
          aria-disabled={dirty ? undefined : true}
          onClick={() => dirty && onChange(EMPTY_FILTERS)}
        >
          Clear filters
        </Button>
      </Toolbar>
      <div
        id={MORE_ID}
        data-open={open || undefined}
        className="grid grid-cols-[repeat(auto-fill,minmax(var(--spacing-pick),1fr))] gap-x-3 gap-y-2.5 max-hd:hidden max-hd:data-open:grid max-hd:data-open:animate-fade"
      >
        <Labelled label="Actor">
          <Picker
            value={value.actor}
            onValueChange={(next) => set("actor", next as AuditActorKind | "")}
            options={[
              { value: "", label: "Anyone" },
              { value: "platform", label: "The platform" },
            ]}
          />
        </Labelled>
        <Labelled label="Action">
          <Picker
            value={value.action}
            onValueChange={(next) => set("action", next as AuditAction | "")}
            options={[{ value: "", label: "Any action" }, ...ACTION_OPTIONS]}
          />
        </Labelled>
        <Labelled label="Kind">
          <Picker
            value={value.resourceType}
            onValueChange={(next) =>
              set("resourceType", next as AuditResourceType | "")
            }
            options={[{ value: "", label: "Any kind" }, ...KIND_OPTIONS]}
          />
        </Labelled>
        <Labelled label="Outcome">
          <Picker
            value={value.outcome}
            onValueChange={(next) => set("outcome", next as AuditOutcome | "")}
            options={[{ value: "", label: "Any outcome" }, ...OUTCOME_OPTIONS]}
          />
        </Labelled>
        <Labelled label="From">
          <Input
            type="datetime-local"
            value={value.from}
            onChange={(event) => set("from", event.target.value)}
          />
        </Labelled>
        <Labelled label="To">
          <Input
            type="datetime-local"
            value={value.to}
            onChange={(event) => set("to", event.target.value)}
          />
        </Labelled>
      </div>
    </div>
  );
}

const MORE_ID = "audit-filters-more";

/** The filters the Filters button folds away below `hd`. */
const FOLDED = [
  "actor",
  "action",
  "resourceType",
  "outcome",
  "from",
  "to",
] as const satisfies readonly (keyof AuditFilterState)[];

/**
 * A label beside a control that is not an `<input>`.
 *
 * `Picker` is a **button**, so it cannot be labelled by wrapping it — a `<label>`
 * around a button labels nothing. `htmlFor`/`id` is the wiring that works for
 * both, which is why the id is generated here rather than left to the caller.
 */
function Labelled({
  label,
  children,
}: {
  label: string;
  children: React.ReactElement<{ id?: string }>;
}) {
  const id = `audit-filter-${label.toLowerCase()}`;
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={id} className="text-meta text-tx-2">
        {label}
      </label>
      {cloneElement(children, { id })}
    </div>
  );
}

/**
 * The two vocabularies, **sorted** rather than in the DTO's own order.
 *
 * `design-system.md` says a list past ~20 options wants a filterable control
 * rather than a `Picker`, and the resource types are well over that line. The rule
 * was written for the unbounded case — a git connection's repositories, which
 * nobody can guess the contents of. This is the opposite: a **closed, fixed
 * vocabulary of known words**, and Base UI's Select brings typeahead, so
 * typing `dep` lands on `deployment`. Sorting is what makes that true; the DTO's
 * order is the order somebody wrote the union in, which is meaningless to a
 * person hunting for `sshKey`.
 */
const ACTION_OPTIONS = [...AUDIT_ACTIONS]
  .sort((a, b) => a.localeCompare(b))
  .map((action) => ({ value: action, label: action }));

const KIND_OPTIONS = [...AUDIT_RESOURCE_TYPES]
  .sort((a, b) => a.localeCompare(b))
  .map((kind) => ({ value: kind, label: kind }));

/**
 * The three outcomes in the schema's order, which is also the reading order —
 * the usual case first. Capitalised as words, because unlike an action or a
 * kind nobody types these to find them.
 */
export const OUTCOME_LABELS: Record<AuditOutcome, string> = {
  succeeded: "Succeeded",
  refused: "Refused",
  failed: "Failed",
};

const OUTCOME_OPTIONS = AUDIT_OUTCOMES.map((outcome) => ({
  value: outcome,
  label: OUTCOME_LABELS[outcome],
}));

/**
 * A `datetime-local` value as the ISO string the DTO coerces.
 *
 * The input hands back local wall-clock time with no zone (`2026-08-06T14:30`),
 * so `new Date` reads it as local — which is what somebody typing a time means —
 * and `toISOString` puts it in the zone the backend compares in. An unparseable
 * value yields `undefined` rather than `Invalid Date`, which would otherwise
 * reach the query string as the literal text and come back a 400.
 */
export function toIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
