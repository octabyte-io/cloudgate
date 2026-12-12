"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/lib/design/icons";
import { cn } from "@/lib/utils";

import { Frame } from "./frame";
import { GROUPS } from "./sections";

const ALL = GROUPS.flatMap((group) => group.cards.map((card) => ({ ...card, group: group.id })));

/**
 * Which card the reader is on: the last one whose top has passed a line a
 * third of the way down the window. At the foot of the page, the last card,
 * since a short last card never reaches that line.
 */
function useCurrent() {
  const [current, setCurrent] = useState(ALL[0].id);
  useEffect(() => {
    function read() {
      const line = window.innerHeight / 3;
      let found = ALL[0].id;
      for (const card of ALL) {
        const el = document.getElementById(card.id);
        if (el && el.getBoundingClientRect().top <= line) found = card.id;
      }
      const atFoot =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setCurrent(atFoot ? ALL[ALL.length - 1].id : found);
    }
    read();
    window.addEventListener("scroll", read, { passive: true });
    window.addEventListener("resize", read);
    return () => {
      window.removeEventListener("scroll", read);
      window.removeEventListener("resize", read);
    };
  }, []);
  return current;
}

/**
 * **A — On this page.** Today's single scroll, kept whole, with the cards cut
 * into five headed groups and a sticky list of them beside it that follows the
 * reader. On a phone the list becomes a sticky row of group chips.
 */
export function VariantA() {
  const current = useCurrent();
  const currentGroup = ALL.find((card) => card.id === current)?.group;

  // Keep the phone's current chip in view as the row scrolls under the reader.
  useEffect(() => {
    const chip = document.querySelector<HTMLElement>(`[data-chip="${currentGroup}"]`);
    const row = chip?.parentElement;
    if (chip && row) row.scrollTo({ left: chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2 });
  }, [currentGroup]);

  return (
    <Frame
      aside={
        <nav aria-label="On this page" className="max-cols:hidden">
          <div className="sticky top-6.5">
            <p className="mb-1 px-2.5 text-meta font-medium text-tx-3">On this page</p>
            <ul className="grid gap-2.5 border-l border-line">
              {GROUPS.map((group) => (
                <li key={group.id}>
                  <a
                    href={`#${group.id}`}
                    className={cn(
                      "-ml-px block border-l-2 border-transparent px-2.5 py-0.5 text-ui font-medium",
                      currentGroup === group.id ? "text-tx" : "text-tx-2 hover:text-tx",
                    )}
                  >
                    {group.label}
                  </a>
                  {group.cards.length > 1 ? (
                    <ul className="mt-0.5 grid">
                      {group.cards.map((card) => (
                        <li key={card.id}>
                          <a
                            href={`#${card.id}`}
                            aria-current={current === card.id ? "location" : undefined}
                            className={cn(
                              "-ml-px block border-l-2 py-0.75 pr-2 pl-5 text-meta",
                              current === card.id
                                ? "border-brand text-brand-tx"
                                : "border-transparent text-tx-3 hover:text-tx",
                            )}
                          >
                            {card.title}
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </nav>
      }
    >
      <nav
        aria-label="On this page"
        className="no-scrollbar sticky top-0 z-10 -mx-pad mb-4 flex gap-1.5 overflow-x-auto border-b border-line bg-ground px-pad py-2 cols:hidden"
      >
        {GROUPS.map((group) => (
          <a
            key={group.id}
            data-chip={group.id}
            href={`#${group.id}`}
            aria-current={currentGroup === group.id ? "location" : undefined}
            className={cn(
              "flex h-7.5 flex-none items-center gap-1.5 rounded-pill border px-3 text-ui font-medium",
              currentGroup === group.id
                ? "border-brand-ring bg-brand-tint text-brand-tx"
                : "border-line bg-panel text-tx-2",
            )}
          >
            <Icon name={group.icon} size={14} />
            {group.label}
          </a>
        ))}
      </nav>

      <div className="grid gap-9">
        {GROUPS.map((group) => (
          <section key={group.id} aria-labelledby={`${group.id}-h`} className="grid gap-4">
            <div id={group.id} className="scroll-mt-16 cols:scroll-mt-6.5">
              <h2 id={`${group.id}-h`} className="flex items-center gap-2 text-sect text-tx">
                <Icon name={group.icon} size={18} className="text-tx-3" />
                {group.label}
              </h2>
              <p className="mt-1 text-body text-tx-2">{group.lede}</p>
            </div>
            {group.cards.map((card) => (
              <div key={card.id} id={card.id} className="scroll-mt-16 cols:scroll-mt-6.5">
                {card.render()}
              </div>
            ))}
          </section>
        ))}
      </div>
    </Frame>
  );
}
