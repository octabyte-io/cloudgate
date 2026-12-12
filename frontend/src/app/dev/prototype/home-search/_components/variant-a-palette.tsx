"use client";

import { useId, useState } from "react";

import { Modal } from "@/components/console/modal";
import { DialogTitle } from "@/components/ui/dialog";
import { Icon } from "@/lib/design/icons";

import { Hero, HomeBelow } from "./home-below";
import { Chosen, Kbd, NoMatch, ResultList, useResultKeys } from "./result-list";
import { search, type Hit } from "./search";

/**
 * **A · One ⌘K, searching everything.** The home field stays a button that
 * opens the palette (as `quick-search.tsx` argues), and the palette is what
 * grows: Services, Templates, every settings card and a few actions join
 * Projects, Environments and Servers, grouped under a heading per kind. ⌘K
 * from any page finds the same things.
 */
export function VariantA({ initialQuery }: { initialQuery: string }) {
  const [open, setOpen] = useState(initialQuery !== "");
  const [query, setQuery] = useState(initialQuery);
  const [current, setCurrent] = useState(0);
  const [chosen, setChosen] = useState<Hit | null>(null);
  const listId = useId();
  const groups = search(query);

  function choose(hit: Hit) {
    setChosen(hit);
    setOpen(false);
  }
  const onKeyDown = useResultKeys(groups, current, setCurrent, choose, () => setOpen(false));

  return (
    <>
      <Hero>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mx-auto flex h-11.5 w-full max-w-140 items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 text-left text-lead text-tx-3 shadow-panel transition-colors duration-100 hover:border-line-2 hover:text-tx-2"
        >
          <Icon name="search" size={17} className="flex-none" />
          <span className="min-w-0 flex-1 truncate">Search anything: Services, settings, Templates…</span>
          <kbd className="flex-none rounded-md border border-line bg-panel-2 px-1.5 py-0.5 font-sans text-chip text-tx-3 max-hd:hidden">
            ⌘K
          </kbd>
        </button>
        <Chosen hit={chosen} />
      </Hero>
      <HomeBelow />

      <Modal
        open={open}
        onOpenChange={setOpen}
        showCloseButton={false}
        className="top-pal-top max-h-none overflow-visible data-open:animate-none data-closed:animate-none sm:max-w-pal"
      >
        <DialogTitle className="sr-only">Search Cloudgate</DialogTitle>
        <div className="flex h-13 items-center gap-2.5 border-b border-line px-3">
          <Icon name="search" size={17} className="text-tx-3" />
          <input
            autoFocus
            role="combobox"
            aria-expanded={groups.length > 0}
            aria-controls={listId}
            aria-label="Search Cloudgate"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search Projects, Services, Servers, Templates, settings…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCurrent(0);
            }}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 border-0 bg-transparent text-lead text-tx outline-none placeholder:text-tx-3"
          />
          <Kbd>Esc</Kbd>
        </div>
        <div className="max-h-pal-list overflow-auto p-1.5">
          {query === "" ? (
            <p className="px-3.5 py-6.5 text-center text-body text-tx-2">
              Type a name, a setting like “two-factor”, or a Template.
            </p>
          ) : groups.length === 0 ? (
            <NoMatch query={query} />
          ) : (
            <ResultList groups={groups} current={current} listId={listId} onChoose={choose} />
          )}
        </div>
        <div className="flex items-center gap-3.5 border-t border-line bg-panel-2 px-3.5 py-2.25 text-meta text-tx-3">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to navigate
          </span>
          <span className="flex items-center gap-1 max-hd:hidden">
            <Kbd>↵</Kbd> to open
          </span>
          <span className="flex items-center gap-1">
            <Kbd>Esc</Kbd> to dismiss
          </span>
        </div>
      </Modal>
    </>
  );
}
