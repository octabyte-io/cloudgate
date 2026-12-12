"use client";

import { useId, useState } from "react";

import { Icon } from "@/lib/design/icons";

import { Hero, HomeBelow } from "./home-below";
import { Chosen, Kbd, NoMatch, ResultList, useResultKeys } from "./result-list";
import { search, type Hit } from "./search";

/**
 * **B · Type right on the home page.** The hero becomes a real field. Results
 * drop down beneath it, over the cards, grouped the same way; nothing opens a
 * dialog. ⌘K stays as it is for every other page and searches the same index.
 */
export function VariantB({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [focused, setFocused] = useState(initialQuery !== "");
  const [current, setCurrent] = useState(0);
  const [chosen, setChosen] = useState<Hit | null>(null);
  const listId = useId();
  const groups = search(query);
  const showing = focused && query !== "";

  function choose(hit: Hit) {
    setChosen(hit);
    setFocused(false);
  }
  const onKeyDown = useResultKeys(groups, current, setCurrent, choose, () => {
    setQuery("");
    setCurrent(0);
  });

  return (
    <>
      <Hero>
        <div className="relative mx-auto w-full max-w-140 text-left">
          <label className="flex h-11.5 items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 text-lead shadow-panel focus-within:border-brand">
            <Icon name="search" size={17} className="flex-none text-tx-3" />
            <input
              autoFocus={initialQuery !== ""}
              role="combobox"
              aria-expanded={showing}
              aria-controls={listId}
              aria-label="Search Cloudgate"
              autoComplete="off"
              spellCheck={false}
              placeholder="Search Projects, Services, settings, Templates…"
              value={query}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              onChange={(event) => {
                setQuery(event.target.value);
                setCurrent(0);
                setFocused(true);
              }}
              onKeyDown={onKeyDown}
              className="min-w-0 flex-1 border-0 bg-transparent text-tx outline-none placeholder:text-tx-3"
            />
            {query === "" ? (
              <kbd className="flex-none rounded-md border border-line bg-panel-2 px-1.5 py-0.5 font-sans text-chip text-tx-3 max-hd:hidden">
                /
              </kbd>
            ) : (
              <Kbd>Esc</Kbd>
            )}
          </label>
          {showing ? (
            <div className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-line bg-panel shadow-pop">
              <div className="max-h-pal-list overflow-auto p-1.5">
                {groups.length === 0 ? (
                  <NoMatch query={query} />
                ) : (
                  <ResultList groups={groups} current={current} listId={listId} onChoose={choose} />
                )}
              </div>
            </div>
          ) : null}
        </div>
        <Chosen hit={chosen} />
      </Hero>
      <HomeBelow />
    </>
  );
}
