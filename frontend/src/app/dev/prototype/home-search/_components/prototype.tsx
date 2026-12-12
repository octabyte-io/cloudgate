"use client";

import { useEffect, useState } from "react";

import { Page } from "@/components/console/page";
import { Segmented } from "@/components/console/segmented";
import { ThemeToggle } from "@/components/console/theme-toggle";

import { VariantA } from "./variant-a-palette";
import { VariantB } from "./variant-b-dropdown";
import { VariantC } from "./variant-c-page";

type Variant = "a" | "b" | "c";

const VARIANTS: { value: Variant; label: string }[] = [
  { value: "a", label: "A · Bigger ⌘K" },
  { value: "b", label: "B · Dropdown" },
  { value: "c", label: "C · Results page" },
];

const SAMPLES = ["pro", "two-factor", "domain", "postgres", "invite"];

/**
 * The prototype's strip (variant, a few sample queries, theme), then the home
 * page as the chosen variant draws it. `?v=b&q=two` opens one directly, for
 * screenshots.
 */
export function Prototype() {
  const [variant, setVariant] = useState<Variant>("a");
  const [query, setQuery] = useState("");
  const [round, setRound] = useState(0);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const v = params.get("v");
    // Only readable after hydration, so the first render is A with no query.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (v === "a" || v === "b" || v === "c") setVariant(v);
    setQuery(params.get("q") ?? "");
    setRound((n) => n + 1);
  }, []);

  function update(next: { v?: Variant; q?: string }) {
    const v = next.v ?? variant;
    const q = next.q ?? query;
    setVariant(v);
    setQuery(q);
    setRound((n) => n + 1);
    const url = new URL(window.location.href);
    url.searchParams.set("v", v);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }

  const key = `${variant}-${round}`;
  return (
    <>
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-pad py-2.5">
        <span className="text-meta font-medium text-tx-3">Prototype · Home search</span>
        <Segmented label="Variant" options={VARIANTS} value={variant} onChange={(v) => update({ v })} />
        <span className="flex flex-wrap items-center gap-1.5 text-meta text-tx-3">
          Try
          {SAMPLES.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => update({ q: sample })}
              className="rounded-md border border-line px-1.5 py-0.5 font-mono text-tx-2 hover:bg-raise"
            >
              {sample}
            </button>
          ))}
        </span>
        <span className="ml-auto">
          <ThemeToggle />
        </span>
      </div>
      <Page className="w-full">
        {variant === "a" ? (
          <VariantA key={key} initialQuery={query} />
        ) : variant === "b" ? (
          <VariantB key={key} initialQuery={query} />
        ) : (
          <VariantC key={key} initialQuery={query} />
        )}
      </Page>
    </>
  );
}
