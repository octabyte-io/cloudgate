"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Tabs } from "@/components/console/tabs";

import { DetailRail, DetailStacked } from "./detail-views";
import { ORGANIZATIONS } from "./fixtures";
import { ListEntries } from "./list-entries";
import { ListTable } from "./list-table";

const VIEWS = [
  { id: "list-a", label: "List A · Table" },
  { id: "list-b", label: "List B · Entries" },
  { id: "detail-a", label: "Detail A · Stacked" },
  { id: "detail-b", label: "Detail B · Rail" },
] as const;

type View = (typeof VIEWS)[number]["id"];

/**
 * The four variants as tabs, the view and the open Organization in the
 * address so a screenshot or a link lands on one. A list row opens the detail
 * variant that pairs with it (A with A, B with B).
 */
export function Prototype() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const view = (VIEWS.find((v) => v.id === params.get("view"))?.id ??
    "list-a") as View;
  const org =
    ORGANIZATIONS.find((o) => o.id === params.get("org")) ?? ORGANIZATIONS[0];
  const pair = view.endsWith("b") ? "b" : "a";
  const hrefOf = (id: string) => `${pathname}?view=detail-${pair}&org=${id}`;
  const backHref = `${pathname}?view=list-${pair}`;

  return (
    <Tabs
      value={view}
      onValueChange={(next) =>
        router.replace(`${pathname}?view=${String(next)}&org=${org.id}`)
      }
    >
      <Tabs.Bar>
        {VIEWS.map((v) => (
          <Tabs.Tab key={v.id} value={v.id}>
            {v.label}
          </Tabs.Tab>
        ))}
      </Tabs.Bar>
      <Tabs.Panel value="list-a">
        <ListTable hrefOf={hrefOf} />
      </Tabs.Panel>
      <Tabs.Panel value="list-b">
        <ListEntries hrefOf={hrefOf} />
      </Tabs.Panel>
      <Tabs.Panel value="detail-a">
        <DetailStacked org={org} backHref={backHref} hrefOf={hrefOf} />
      </Tabs.Panel>
      <Tabs.Panel value="detail-b">
        <DetailRail org={org} backHref={backHref} hrefOf={hrefOf} />
      </Tabs.Panel>
    </Tabs>
  );
}
