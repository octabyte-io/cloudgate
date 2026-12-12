"use client";

import { useEffect, useState } from "react";

import { Tabs } from "@/components/console/tabs";
import { Icon } from "@/lib/design/icons";

import { Frame } from "./frame";
import { GROUPS } from "./sections";

/**
 * **B — Sub-tabs.** The five groups become tabs under the page header, the
 * way an Application's Advanced tab already splits its five sub-sections. One
 * group on screen at a time; every panel `keepMounted`, so an unsaved edit
 * survives a look at another tab. The tab is in the URL's hash, so a link can
 * open "Address and domain" directly.
 */
export function VariantB() {
  const [tab, setTab] = useState(GROUPS[0].id);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    // The hash is only readable after hydration, so the first render is Overview.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (GROUPS.some((group) => group.id === hash)) setTab(hash);
    window.scrollTo({ top: 0 });
  }, []);

  function choose(next: string) {
    setTab(next);
    window.history.replaceState(null, "", `#${next}`);
  }

  return (
    <Frame>
      <Tabs value={tab} onValueChange={(next) => choose(String(next))}>
        <Tabs.Bar aria-label="Instance settings">
          {GROUPS.map((group) => (
            <Tabs.Tab key={group.id} value={group.id}>
              <Icon name={group.icon} size={15} className="text-tx-3" />
              {group.label}
            </Tabs.Tab>
          ))}
        </Tabs.Bar>
        {GROUPS.map((group) => (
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
