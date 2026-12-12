"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Menu } from "@/components/console/menu";
import { Tabs } from "@/components/console/tabs";
import { Icon, type IconName } from "@/lib/design/icons";

export type OverflowTab = { id: string; label: string; icon: IconName };

/** Room kept for the More trigger, in px, measured off the drawn one. */
const MORE_FALLBACK = 96;

/**
 * A tab bar that never scrolls sideways. Every tab is measured once in a hidden
 * row; the bar shows as many as fit its width and the rest go under **More**,
 * a menu at the end of the strip. The current tab is never under More, so the
 * strip always says where you are.
 */
export function OverflowTabBar({
  tabs,
  value,
  onChoose,
  label,
}: {
  tabs: OverflowTab[];
  value: string;
  onChoose: (id: string) => void;
  label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const measure = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(tabs.length);

  useLayoutEffect(() => {
    const outer = box.current;
    const ruler = measure.current;
    if (!outer || !ruler) return;
    function read() {
      if (!outer || !ruler) return;
      const widths = [...ruler.children].map((child) => (child as HTMLElement).offsetWidth);
      const more = widths.pop() ?? MORE_FALLBACK;
      const room = outer.clientWidth;
      const total = widths.reduce((sum, width) => sum + width + 2, 0);
      if (total <= room) {
        setFit(tabs.length);
        return;
      }
      let used = more;
      let count = 0;
      for (const width of widths) {
        if (used + width + 2 > room) break;
        used += width + 2;
        count += 1;
      }
      setFit(Math.max(1, count));
    }
    read();
    const observer = new ResizeObserver(read);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [tabs]);

  // The current tab is always on the strip: when it would be under More it
  // takes the last visible slot, and the tab it displaces goes under More.
  const first = tabs.slice(0, fit);
  const chosen = tabs.find((tab) => tab.id === value);
  const shown =
    chosen && !first.includes(chosen) ? [...first.slice(0, -1), chosen] : first;
  const hidden = tabs.filter((tab) => !shown.includes(tab));

  const tabClass = "flex h-full flex-none items-center gap-1.5 px-3 text-body font-medium";

  return (
    <div ref={box} className="relative">
      {/* The ruler: every tab at its natural width, plus More, never seen. */}
      <div
        ref={measure}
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
                className="flex h-thead flex-none items-center gap-1.5 px-3 text-body font-medium text-tx-2 hover:text-tx"
              >
                More ({hidden.length})
                <Icon name="chevD" size={15} className="text-tx-3" />
              </button>
            }
          >
            {hidden.map((tab) => (
              <Menu.Item
                key={tab.id}
                icon={tab.icon}
                onClick={() => onChoose(tab.id)}
              >
                {tab.label}
              </Menu.Item>
            ))}
          </Menu>
        ) : null}
      </div>
    </div>
  );
}
