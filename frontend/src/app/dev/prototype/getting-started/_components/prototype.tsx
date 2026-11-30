"use client";

import { useSearchParams } from "next/navigation";

import { PageHeader } from "@/components/console/page-header";
import { Tabs } from "@/components/console/tabs";
import { ThemeToggle } from "@/components/console/theme-toggle";

import type { Mode, Moment } from "./fixtures";
import { VariantA, VariantB, VariantC, type VariantProps } from "./variants";

const VARIANTS = [
  {
    id: "a",
    label: "A · One checklist card",
    note: "Every step is a row in one card on top of the home; the next step opens in place.",
    render: (p: VariantProps) => <VariantA {...p} />,
  },
  {
    id: "b",
    label: "B · Steps beside the home",
    note: "The list is a narrow column on the right; the next step's work is its own wide card.",
    render: (p: VariantProps) => <VariantB {...p} />,
  },
  {
    id: "c",
    label: "C · Only the next step",
    note: "One big next step with its ways side by side, and the whole list as a strip of marks.",
    render: (p: VariantProps) => <VariantC {...p} />,
  },
] as const;

/**
 * Three shapes for the Getting started checklist, as tabs.
 * `?show=a` renders one variant alone (for a screenshot);
 * `&mode=self` is a Self-hosted instance; `&moment=server` is an Organization
 * with no Server yet (Hosted only: a Self-hosted platform host counts at once).
 */
export function GettingStartedPrototype() {
  const params = useSearchParams();
  const mode: Mode = params.get("mode") === "self" ? "self" : "hosted";
  const moment: Moment =
    params.get("moment") === "server" ? "server" : "deploy";
  const props = { mode, moment };
  const show = VARIANTS.find((v) => v.id === params.get("show"));
  if (show) return show.render(props);

  return (
    <div className="flex flex-col gap-6 py-8">
      <div className="mx-auto flex w-full max-w-col flex-wrap items-start justify-between gap-4 px-4 sm:px-6">
        <PageHeader
          className="mb-0"
          title="Getting started checklist"
          lede="Three shapes for the first steps an Organization's home shows."
        />
        <ThemeToggle className="mt-1" />
      </div>
      <Tabs defaultValue="a">
        <div className="mx-auto w-full max-w-col px-4 sm:px-6">
          <Tabs.Bar>
            {VARIANTS.map((v) => (
              <Tabs.Tab key={v.id} value={v.id}>
                {v.label}
              </Tabs.Tab>
            ))}
          </Tabs.Bar>
        </div>
        {VARIANTS.map((v) => (
          <Tabs.Panel key={v.id} value={v.id} className="flex flex-col gap-4">
            <p className="mx-auto w-full max-w-col px-4 text-body text-tx-2 sm:px-6">
              {v.note}
            </p>
            <div className="border-y border-line">{v.render(props)}</div>
          </Tabs.Panel>
        ))}
      </Tabs>
    </div>
  );
}
