"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/console/search-input";
import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import { Frame } from "./frame";
import { GROUPS, type ProtoCard } from "./sections";

function matches(card: ProtoCard, query: string) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = `${card.title} ${card.keywords}`.toLowerCase();
  return words.every((word) => hay.includes(word));
}

/**
 * **C — Find and fold.** Every group folds to one row that says what is set
 * inside it, so the whole page fits on one screen closed. A field over the top
 * finds a card by its name or what it controls ("https", "restart", "ttl"),
 * opening its group and showing only the cards that match.
 */
export function VariantC() {
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";

  const shown = GROUPS.map((group) => ({
    ...group,
    cards: searching ? group.cards.filter((card) => matches(card, query)) : group.cards,
  })).filter((group) => group.cards.length > 0);

  const allOpen = GROUPS.every((group) => open.has(group.id));

  function toggle(id: string) {
    setOpen((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <Frame>
      <div className="mb-4.5 flex flex-wrap items-center gap-2.5">
        <SearchInput
          label="Find a setting"
          placeholder="Find a setting: domain, restart, GPU…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Button
          variant="gh"
          disabled={searching}
          onClick={() => setOpen(allOpen ? new Set() : new Set(GROUPS.map((group) => group.id)))}
        >
          <Icon name={allOpen ? "chevU" : "chevD"} size={15} />
          {allOpen ? "Collapse all" : "Expand all"}
        </Button>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl border border-line bg-panel px-4 py-6 text-center text-body text-tx-2">
          No setting on this page matches “{query.trim()}”.
        </p>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3">
          {shown.map((group) => {
            const expanded = searching || open.has(group.id);
            const panelId = `${group.id}-panel`;
            return (
              <section
                key={group.id}
                aria-labelledby={`${group.id}-h`}
                className={cn(
                  "min-w-0 rounded-xl border border-line",
                  expanded ? "bg-panel-2" : "bg-panel shadow-panel",
                )}
              >
                <h2 id={`${group.id}-h`}>
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={panelId}
                    disabled={searching}
                    onClick={() => toggle(group.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left hover:bg-raise disabled:hover:bg-transparent"
                  >
                    <Icon name={group.icon} size={18} className="flex-none text-tx-3" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-body font-medium text-tx">{group.label}</span>
                      <span className="block truncate text-meta text-tx-3">
                        {expanded
                          ? group.lede
                          : group.cards.map((card) => card.value).filter(Boolean).join("  ·  ")}
                      </span>
                    </span>
                    <span className="flex-none text-meta text-tx-3 max-hd:hidden">
                      {group.cards.length === 1 ? "1 card" : `${group.cards.length} cards`}
                    </span>
                    <Icon
                      name="chevD"
                      size={16}
                      className={cn(
                        "flex-none text-tx-3 transition-transform duration-150",
                        expanded && "rotate-180",
                      )}
                    />
                  </button>
                </h2>
                {expanded ? (
                  <div id={panelId} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4 px-3 pb-3 hd:px-4 hd:pb-4">
                    {group.cards.map((card) => (
                      <div key={card.id}>{card.render()}</div>
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      )}
    </Frame>
  );
}
