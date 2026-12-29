"use client";

import { useState } from "react";

import { Card } from "@/components/console/card";
import { Page } from "@/components/console/page";
import { PageHeader } from "@/components/console/page-header";
import { Segmented } from "@/components/console/segmented";
import { ThemeToggle } from "@/components/console/theme-toggle";
import { useHydrated } from "@/components/shell/use-hydrated";
import { OrganizationList } from "@/features/operator/organization-list";

import { organizations } from "./fixtures";
import { VariantGroups } from "./variant-groups";
import { VariantPreview } from "./variant-preview";
import { VariantTable } from "./variant-table";

const VARIANTS = {
  a: { label: "A: Table that fits", List: VariantTable },
  b: { label: "B: Groups", List: VariantGroups },
  c: { label: "C: List and facts", List: VariantPreview },
  now: { label: "Today", List: OrganizationList },
};

type Variant = keyof typeof VARIANTS;

/** The stamps are relative to now, so nothing renders before hydration. */
export function Prototype() {
  return useHydrated() ? <Screen /> : null;
}

/**
 * The list inside the real page's measure: the scope rail's column, the page
 * gutters and settings' own section list, each empty but as wide as it is in
 * the console. The width left over is the whole question.
 */
function Screen() {
  const [variant, setVariant] = useState<Variant>("a");
  const [rows] = useState(organizations);
  const { List } = VARIANTS[variant];

  return (
    <div className="min-h-dvh bg-ground">
      <div className="flex min-h-top flex-wrap items-center gap-3 border-b border-line bg-panel px-4 py-2">
        <Segmented<Variant>
          label="Variant"
          value={variant}
          onChange={setVariant}
          className="h-auto flex-wrap"
          options={(Object.keys(VARIANTS) as Variant[]).map((value) => ({
            value,
            label: VARIANTS[value].label,
          }))}
        />
        <ThemeToggle className="ml-auto" />
      </div>
      <div className="rail:grid rail:grid-cols-[var(--spacing-rail)_minmax(0,1fr)]">
        <div aria-hidden className="border-r border-line bg-panel max-rail:hidden" />
        <Page className="grid w-full gap-x-8 cols:grid-cols-[var(--spacing-subnav)_minmax(0,1fr)]">
          <div aria-hidden className="grid content-start gap-px max-cols:hidden">
            {["Organization", "Members", "Billing", "Operator"].map((label) => (
              <p
                key={label}
                className="flex h-8 items-center rounded-md px-2.5 text-ui font-medium text-tx-2 last:bg-raise last:text-tx"
              >
                {label}
              </p>
            ))}
          </div>
          <div className="min-w-0">
            <PageHeader
              title="Operator"
              icon="building"
              lede="Every Organization on this instance: its owner, plan and what it uses, never what is inside its Projects."
            />
            <Card>
              <Card.Header
                title="Organizations"
                sub="Account facts only. Supporting a customer inside their Projects means being invited as a member."
                headingLevel={2}
              />
              <Card.Body flush>
                <List key={variant} organizations={rows} />
              </Card.Body>
            </Card>
          </div>
        </Page>
      </div>
    </div>
  );
}
