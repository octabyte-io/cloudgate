"use client";

import { useId, useState } from "react";

import { Card, CardBody, CardHeader } from "@/components/console/card";
import { Icon } from "@/lib/design/icons";

import { KINDS } from "./fixture";
import { Hero, HomeBelow } from "./home-below";
import { Chosen, Kbd, NoMatch, ResultRow, useResultKeys } from "./result-list";
import { flat, search, type Hit } from "./search";

/**
 * **C · The home page becomes the results.** The hero is a real field, and
 * typing swaps the cards below it for a card per kind, each showing more
 * rows than a dropdown can, with "Show all" narrowing to one kind. Clearing
 * the field brings the home cards back.
 */
export function VariantC({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [current, setCurrent] = useState(0);
  const [chosen, setChosen] = useState<Hit | null>(null);
  const listId = useId();
  const groups = search(query, 6);
  const hits = flat(groups);

  function choose(hit: Hit) {
    setChosen(hit);
  }
  const onKeyDown = useResultKeys(groups, current, setCurrent, choose, () => {
    setQuery("");
    setCurrent(0);
  });

  return (
    <>
      <Hero>
        <label className="mx-auto flex h-11.5 w-full max-w-140 items-center gap-2.5 rounded-lg border border-line bg-panel px-3.5 text-left text-lead shadow-panel focus-within:border-brand">
          <Icon name="search" size={17} className="flex-none text-tx-3" />
          <input
            autoFocus={initialQuery !== ""}
            role="combobox"
            aria-expanded={query !== ""}
            aria-controls={listId}
            aria-label="Search Cloudgate"
            autoComplete="off"
            spellCheck={false}
            placeholder="Search Projects, Services, settings, Templates…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setCurrent(0);
            }}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 border-0 bg-transparent text-tx outline-none placeholder:text-tx-3"
          />
          {query === "" ? null : <Kbd>Esc</Kbd>}
        </label>
        {query !== "" ? (
          <p className="mt-2.5 text-meta text-tx-3">
            {hits.length === 0
              ? "No results"
              : `${hits.length + groups.reduce((n, g) => n + g.more, 0)} results in ${groups.length} kinds`}
          </p>
        ) : null}
        <Chosen hit={chosen} />
      </Hero>

      {query === "" ? (
        <HomeBelow />
      ) : groups.length === 0 ? (
        <Card>
          <CardBody>
            <NoMatch query={query} />
          </CardBody>
        </Card>
      ) : (
        <div id={listId} role="listbox" aria-label="Results" className="grid items-start gap-4.5 cols:grid-cols-2">
          {groups.map((group) => {
            const start = hits.indexOf(group.hits[0]);
            const prefix = KINDS.find((each) => each.kind === group.kind)?.prefix;
            return (
              <Card key={group.kind} role="group" aria-label={group.label}>
                <CardHeader
                  title={group.label}
                  sub={`${group.hits.length + group.more} found`}
                  actions={
                    group.more > 0 ? (
                      <button
                        type="button"
                        className="text-meta text-brand-tx hover:underline"
                        onClick={() => setQuery(`${prefix}: ${query.replace(/^[a-z]+:\s*/i, "")}`)}
                      >
                        Show all
                      </button>
                    ) : null
                  }
                />
                <CardBody>
                  <div className="-mx-2 -my-1.5">
                    {group.hits.map((hit, offset) => (
                      <ResultRow
                        key={`${hit.kind}-${hit.href}-${hit.name}`}
                        id={`${listId}-${start + offset}`}
                        hit={hit}
                        current={start + offset === current}
                        dense={false}
                        onChoose={() => choose(hit)}
                      />
                    ))}
                  </div>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
