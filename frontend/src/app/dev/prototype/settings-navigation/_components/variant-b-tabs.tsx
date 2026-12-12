"use client";

import { useEffect, useState } from "react";

import { Tabs } from "@/components/console/tabs";

import { Frame } from "./frame";
import { OverflowTabBar } from "./overflow-tabs";
import { GROUPS, type ProtoGroup } from "./sections";

/**
 * **B — Sub-tabs**, as chosen, with its two rules:
 *
 * 1. **No bar for one group.** A page whose cards make one group draws them
 *    straight under its header, as today: a strip with one tab is a label
 *    pretending to be a choice.
 * 2. **No sideways scroll.** Tabs that do not fit the column go under More.
 *
 * Every panel is `keepMounted`, so an unsaved edit survives a look at another
 * tab, and the tab is the URL's hash (`#network`), so a link, or a search
 * result, can open it directly. The ids are the contract; the labels may move.
 */
export function VariantB() {
  const [tab, setTab] = useState(GROUPS[0].id);
  const [groups, setGroups] = useState<ProtoGroup[]>(GROUPS);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // The URL is only readable after hydration, so the first render is the full page.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (params.get("groups") === "1") setGroups(GROUPS.slice(4, 5));
    const hash = window.location.hash.slice(1);
    if (GROUPS.some((group) => group.id === hash)) setTab(hash);
    window.scrollTo({ top: 0 });
  }, []);

  function choose(next: string) {
    setTab(next);
    window.history.replaceState(null, "", `#${next}`);
  }

  if (groups.length < 2) {
    return (
      <Frame>
        <div className="grid gap-5.5">
          {groups[0].cards.map((card) => (
            <div key={card.id}>{card.render()}</div>
          ))}
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      <Tabs value={tab} onValueChange={(next) => choose(String(next))}>
        <OverflowTabBar
          label="Instance settings"
          tabs={groups.map(({ id, label, icon }) => ({ id, label, icon }))}
          value={tab}
          onChoose={choose}
        />
        {groups.map((group) => (
          <Tabs.Panel key={group.id} value={group.id} keepMounted className="pt-4.5">
            <p className="mb-4.5 text-body text-tx-2">{group.lede}</p>
            <div className="grid gap-5.5">
              {group.cards.map((card) => (
                <div key={card.id}>{card.render()}</div>
              ))}
            </div>
          </Tabs.Panel>
        ))}
      </Tabs>
    </Frame>
  );
}
