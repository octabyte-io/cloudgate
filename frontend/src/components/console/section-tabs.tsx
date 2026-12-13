"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import { Menu } from "@/components/console/menu";
import { Tabs } from "@/components/console/tabs";
import { Icon, type IconName } from "@/lib/design/icons";

export type SectionTab = {
  /**
   * The tab's address: the page's URL with `#<id>` opens it. **Links elsewhere
   * in the console are written against these ids**, so rename a label freely
   * and an id never.
   */
  id: string;
  label: string;
  icon: IconName;
  /**
   * Ids of things inside this tab that a link may name instead of the tab, such
   * as a card's anchor (`/settings/account#two-factor`): the hash opens this
   * tab, and the page can then scroll to the card.
   */
  anchors?: readonly string[];
  /** One line under the strip, saying what the tab holds. */
  lede?: string;
  content: React.ReactNode;
};

/** The URL's hash without its `#`, read live so a back or forward lands on its tab. */
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}
const readHash = () => window.location.hash.slice(1);
const noHash = () => "";

/**
 * A long settings screen cut into tabs under its header.
 *
 * - **One tab draws no strip.** Its content goes straight under the header, as
 *   a screen with no tabs would: a strip with one tab is a label pretending to
 *   be a choice.
 * - **The strip never scrolls sideways.** The tabs that do not fit its width
 *   go under **More**, at its end; the current tab is always on the strip.
 * - **The current tab is the URL's hash**, so a link can open one directly and
 *   a reload keeps it. A hash naming one of a tab's `anchors` opens that tab.
 *   An unknown or missing hash is the first tab.
 * - **Every panel stays mounted**, so an unsaved edit survives a look at
 *   another tab.
 */
export function SectionTabs({
  label,
  tabs,
}: {
  /** The strip's accessible name, e.g. "Instance settings". */
  label: string;
  tabs: SectionTab[];
}) {
  const hash = useSyncExternalStore(subscribe, readHash, noHash);
  const current = (
    tabs.find((tab) => tab.id === hash) ??
    tabs.find((tab) => tab.anchors?.includes(hash)) ??
    tabs[0]
  )?.id;

  const choose = useCallback((id: string) => {
    window.history.replaceState(null, "", `#${id}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);

  if (tabs.length < 2) {
    return <div className="grid gap-5.5">{tabs[0]?.content}</div>;
  }

  return (
    <Tabs value={current} onValueChange={(next) => choose(String(next))}>
      <OverflowBar label={label} tabs={tabs} value={current} onChoose={choose} />
      {tabs.map((tab) => (
        <Tabs.Panel key={tab.id} value={tab.id} keepMounted className="pt-4.5">
          {tab.lede ? (
            <p className="mb-4.5 text-body text-tx-2">{tab.lede}</p>
          ) : null}
          <div className="grid gap-5.5">{tab.content}</div>
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}

/** The gap `Tabs.Bar` puts between two tabs (`gap-0.5`). */
const TAB_GAP = 2;

const tabClass = "flex h-full flex-none items-center gap-1.5 px-3 text-body font-medium";

/**
 * Every tab is drawn once, unseen, at its natural width; the strip then shows
 * as many as fit its box, leaving room for More, and the box is watched so a
 * resize re-cuts it. Before the first measurement every tab is shown.
 */
function OverflowBar({
  label,
  tabs,
  value,
  onChoose,
}: {
  label: string;
  tabs: SectionTab[];
  value: string | undefined;
  onChoose: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const ruler = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(tabs.length);

  useLayoutEffect(() => {
    const outer = box.current;
    const measure = ruler.current;
    if (!outer || !measure) return;
    function read() {
      if (!outer || !measure) return;
      const widths = [...measure.children].map(
        (child) => (child as HTMLElement).offsetWidth,
      );
      const more = widths.pop() ?? 0;
      const room = outer.clientWidth;
      // jsdom, and a box not laid out yet, measure nothing: show every tab.
      if (room === 0) return setFit(tabs.length);
      const all = widths.reduce((sum, width) => sum + width + TAB_GAP, 0);
      if (all <= room) return setFit(tabs.length);
      let used = more;
      let count = 0;
      for (const width of widths) {
        if (used + width + TAB_GAP > room) break;
        used += width + TAB_GAP;
        count += 1;
      }
      setFit(Math.max(1, count));
    }
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [tabs]);

  const first = tabs.slice(0, fit);
  const chosen = tabs.find((tab) => tab.id === value);
  const shown =
    chosen && !first.includes(chosen) ? [...first.slice(0, -1), chosen] : first;
  const hidden = tabs.filter((tab) => !shown.includes(tab));

  return (
    // `contain-inline-size`: the strip's own width must never size the box it
    // is measured against. Without it, the first render (every tab shown)
    // widened the settings column to the strip's natural width, the box then
    // measured that width, every tab "fit", and on a phone the whole screen
    // ran off its right edge with no More.
    <div ref={box} className="relative [contain:inline-size]">
      <div
        ref={ruler}
        aria-hidden="true"
        className="pointer-events-none invisible absolute flex h-0 overflow-hidden whitespace-nowrap"
      >
        {tabs.map((tab) => (
          <span key={tab.id} className={tabClass}>
            <Icon name={tab.icon} size={15} />
            {tab.label}
          </span>
        ))}
        <span className={tabClass}>
          More (9)
          <Icon name="chevD" size={15} />
        </span>
      </div>

      <div className="flex border-b border-line">
        <Tabs.Bar aria-label={label} className="w-auto overflow-visible border-b-0">
          {shown.map((tab) => (
            <Tabs.Tab key={tab.id} value={tab.id}>
              <Icon name={tab.icon} size={15} className="text-tx-3" />
              {tab.label}
            </Tabs.Tab>
          ))}
        </Tabs.Bar>
        {hidden.length > 0 ? (
          <Menu
            align="end"
            trigger={
              <button
                type="button"
                className="flex h-thead flex-none items-center gap-1.5 px-3 text-body font-medium text-tx-2 transition-colors duration-100 hover:text-tx data-popup-open:text-tx"
              >
                More ({hidden.length})
                <Icon name="chevD" size={15} className="text-tx-3" />
              </button>
            }
          >
            {hidden.map((tab) => (
              <Menu.Item key={tab.id} icon={tab.icon} onClick={() => onChoose(tab.id)}>
                {tab.label}
              </Menu.Item>
            ))}
          </Menu>
        ) : null}
      </div>
    </div>
  );
}
