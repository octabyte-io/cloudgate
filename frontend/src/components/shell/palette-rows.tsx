import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import {
  PREFIXES,
  type PaletteKind,
  type PaletteResult,
} from "./palette-sources";

/**
 * What the command palette's list is made of.
 *
 * Split from `command-palette.tsx` because the two halves change for different
 * reasons: that file is the combobox's keyboard and focus behaviour — the part
 * that was wrong three times over — and this one is four rows of markup.
 */

/** What to type. The empty state is an instruction, not an apology. */
export function Tips() {
  return (
    <>
      <Label>Search tips</Label>
      {PREFIXES.map((prefix) => (
        <p
          key={prefix.prefix}
          className="flex h-9.5 items-center gap-2.5 rounded-md px-2.5 text-body text-tx"
        >
          <Icon name={prefix.icon} size={15} className="text-tx-3" />
          <span className="flex-none font-mono text-meta text-brand-tx">
            {prefix.prefix}:
          </span>
          <span className="min-w-0 flex-1 truncate">{prefix.description}</span>
        </p>
      ))}
    </>
  );
}

/**
 * What an empty list says, and the one thing it must never do is point
 * at a prefix that cannot help. It used to offer "Try a prefix — proj:, env: or
 * srv:" to everything, a query that already had one included.
 *
 * So a prefixed query names what was searched — and whether there is anything
 * of that kind at all, because "No Server matches" on an instance with no
 * Servers sends the operator off to try another spelling. But "none yet" only
 * when the list was actually read: a source that failed or was refused has
 * told us nothing, and "Add one" to someone who may not see the Servers that
 * exist is advice about the wrong problem. A bare query says what ⌘K covers.
 */
export function noMatch(
  all: PaletteResult[],
  unavailable: PaletteKind[],
  kind: PaletteKind | null,
  query: string,
): string {
  const missing = new Intl.ListFormat("en", { type: "conjunction" }).format(
    PREFIXES.filter((prefix) => unavailable.includes(prefix.prefix)).map(
      (prefix) => prefix.plural,
    ),
  );

  // `kind` is only ever one of PREFIXES' own, so this finds it whenever it is set.
  const each = PREFIXES.find((prefix) => prefix.prefix === kind);
  if (!each) {
    const searched = `Nothing matches “${query}”. ⌘K searches Projects, Environments, Services, Servers, Templates, settings and pages.`;
    return missing ? `${searched} ${missing} could not be loaded.` : searched;
  }

  if (unavailable.includes(each.prefix)) {
    return `${each.plural} could not be loaded, so ⌘K cannot search them right now.`;
  }
  if (!all.some((row) => row.kind === each.prefix)) return each.noneYet;
  // As typed, not as `filterPalette` folded it for matching.
  const term = query.slice(query.indexOf(":") + 1).trim();
  return `No ${each.noun} matches “${term}”.`;
}

/**
 * What a row's kind is called. Every row sits under its kind now (a heading
 * in a bare query, the prefix in a typed one), so a row never says it
 * itself; this is what a hint that only repeats it is compared with.
 */
export function kindWord(kind: PaletteKind): string {
  const noun = PREFIXES.find((prefix) => prefix.prefix === kind)?.noun ?? kind;
  return noun.charAt(0).toUpperCase() + noun.slice(1);
}

export function Row({
  id,
  index,
  result,
  current,
  onChoose,
}: {
  id: string;
  index: number;
  result: PaletteResult;
  current: boolean;
  onChoose: () => void;
}) {
  // An Environment's hint is the word "Environment", a page's is "page": under
  // the kind's own heading they would say it twice.
  const hint =
    result.hint.toLowerCase() === kindWord(result.kind).toLowerCase()
      ? null
      : result.hint;
  return (
    <button
      type="button"
      id={id}
      role="option"
      aria-selected={current}
      data-index={index}
      // The input keeps focus for the whole interaction, so this is never
      // tabbed to — arrow keys move the highlight instead.
      tabIndex={-1}
      onClick={onChoose}
      className={cn(
        "flex h-9.5 w-full items-center gap-2.5 rounded-md px-2.5 text-left text-body text-tx hover:bg-raise",
        current && "bg-raise",
      )}
    >
      <Icon name={result.icon} size={15} className="flex-none text-tx-3" />
      <span className="min-w-0 flex-1 truncate">
        {result.path ? <span className="text-tx-3">{result.path}</span> : null}
        {result.name}
      </span>
      {hint ? (
        <span className="flex-none truncate text-meta text-tx-3 max-hd:hidden">
          {hint}
        </span>
      ) : null}
    </button>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-2 px-2.5 pt-2.25 pb-1.25 text-meta font-medium text-tx-3">
      {children}
    </div>
  );
}

/**
 * The heading over one kind's rows in a bare query, and how to see the rest
 * of them: the kind's own prefix, which lists only that kind.
 */
export function GroupLabel({ kind, more }: { kind: PaletteKind; more: number }) {
  const each = PREFIXES.find((prefix) => prefix.prefix === kind);
  return (
    <Label>
      <span className="flex-1">{each?.plural ?? kind}</span>
      {more > 0 ? (
        <span className="font-normal">
          {more} more ·{" "}
          <span className="font-mono text-brand-tx">{kind}:</span>
        </span>
      ) : null}
    </Label>
  );
}

export function Kbd({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "rounded-sm border border-line bg-panel px-1 py-0.5 text-chip font-medium text-tx-2",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
