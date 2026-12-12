"use client";

import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import { flat, type Hit, type HitGroup } from "./search";

/**
 * The grouped list every variant shares: a quiet heading per kind, then its
 * rows. One flat index runs through all the groups, so ↑ and ↓ cross from
 * Settings into Projects without stopping.
 */
export function ResultList({
  groups,
  current,
  listId,
  onChoose,
  dense = true,
}: {
  groups: HitGroup[];
  current: number;
  listId: string;
  onChoose: (hit: Hit) => void;
  dense?: boolean;
}) {
  const starts = groups.map((_, at) =>
    groups.slice(0, at).reduce((n, group) => n + group.hits.length, 0),
  );
  return (
    <div id={listId} role="listbox" aria-label="Results">
      {groups.map((group, at) => (
        <div key={group.kind} role="group" aria-label={group.label}>
          <div className="flex items-baseline px-2.5 pt-2.25 pb-1.25 text-meta font-medium text-tx-3">
            <span className="flex-1">{group.label}</span>
            {group.more > 0 ? <span className="font-normal">{group.more} more</span> : null}
          </div>
          {group.hits.map((hit, offset) => {
            const index = starts[at] + offset;
            return (
              <ResultRow
                key={`${hit.kind}-${hit.href}-${hit.name}`}
                id={`${listId}-${index}`}
                hit={hit}
                current={index === current}
                dense={dense}
                onChoose={() => onChoose(hit)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

export function ResultRow({
  id,
  hit,
  current,
  dense,
  onChoose,
}: {
  id: string;
  hit: Hit;
  current: boolean;
  dense: boolean;
  onChoose: () => void;
}) {
  // A settings row's path is "Settings › Account"; with the group heading
  // already saying Settings, the row says only where inside.
  const path = hit.kind === "setting" ? hit.path?.replace(/^Settings › /, "") : hit.path;
  return (
    <button
      type="button"
      id={id}
      role="option"
      aria-selected={current}
      tabIndex={-1}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onChoose}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 text-left text-body text-tx hover:bg-raise",
        dense ? "h-9.5" : "h-10.5",
        current && "bg-raise",
      )}
    >
      <Icon name={hit.icon} size={15} className="flex-none text-tx-3" />
      <span className="min-w-0 flex-1 truncate">
        {hit.kind === "setting" ? (
          <>
            {hit.name}
            {path && path !== hit.name ? <span className="ml-2 text-meta text-tx-3">{path}</span> : null}
          </>
        ) : (
          <>
            {path ? <span className="text-tx-3">{path}</span> : null}
            {hit.name}
          </>
        )}
      </span>
      {hit.hint && hit.kind !== "setting" ? (
        <span className="flex-none truncate text-meta text-tx-3 max-hd:hidden">{hit.hint}</span>
      ) : null}
      {current ? <Icon name="chevR" size={13} className="flex-none text-tx-4" /> : null}
    </button>
  );
}

/** The keys every variant's field answers to. */
export function useResultKeys(
  groups: HitGroup[],
  current: number,
  setCurrent: (next: number) => void,
  onChoose: (hit: Hit) => void,
  onEscape: () => void,
) {
  const hits = flat(groups);
  return (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && hits.length) {
      event.preventDefault();
      setCurrent((current + 1) % hits.length);
    } else if (event.key === "ArrowUp" && hits.length) {
      event.preventDefault();
      setCurrent((current - 1 + hits.length) % hits.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const hit = hits[Math.min(current, hits.length - 1)];
      if (hit) onChoose(hit);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onEscape();
    }
  };
}

export function NoMatch({ query }: { query: string }) {
  return (
    <p className="px-3.5 py-6.5 text-center text-body wrap-anywhere text-tx-2">
      Nothing matches “{query}”. Search covers Projects, Environments, Services, Servers, Templates,
      settings and pages.
    </p>
  );
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-sm border border-line bg-panel px-1 py-0.5 text-chip font-medium text-tx-2">
      {children}
    </kbd>
  );
}

/** Where a choice would go. The prototype never navigates. */
export function Chosen({ hit }: { hit: Hit | null }) {
  if (!hit) return null;
  return (
    <p className="mx-auto mt-3 max-w-140 text-center text-meta text-tx-3">
      Would open <span className="font-mono text-tx-2">{hit.href}</span>
    </p>
  );
}
