"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Segmented } from "@/components/console/segmented";
import { ThemeToggle } from "@/components/console/theme-toggle";

import { seededClient } from "./fixtures";
import { CheckedProvider } from "./sections";
import { VariantA } from "./variant-a-spy";
import { VariantB } from "./variant-b-tabs";
import { VariantC } from "./variant-c-groups";

type Variant = "a" | "b" | "c";

const VARIANTS: { value: Variant; label: string }[] = [
  { value: "a", label: "A · On this page" },
  { value: "b", label: "B · Sub-tabs" },
  { value: "c", label: "C · Find and fold" },
];

/**
 * The prototype's own strip (variant and theme), then Settings → Instance as
 * the chosen variant draws it. `?v=b` opens a variant directly, for screenshots.
 */
export function Prototype() {
  const [client] = useState(seededClient);
  const [variant, setVariant] = useState<Variant>("a");

  useEffect(() => {
    const v = new URLSearchParams(window.location.search).get("v");
    // The query is only readable after hydration, so the first render is A.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (v === "a" || v === "b" || v === "c") setVariant(v);
  }, []);

  function choose(next: Variant) {
    setVariant(next);
    const url = new URL(window.location.href);
    url.searchParams.set("v", next);
    url.hash = "";
    window.history.replaceState(null, "", url);
    window.scrollTo({ top: 0 });
  }

  return (
    <QueryClientProvider client={client}>
      <CheckedProvider>
        <div
          data-proto-strip
          className="flex flex-wrap items-center gap-3 border-b border-line bg-panel px-pad py-2.5"
        >
          <span className="text-meta font-medium text-tx-3">Prototype · Settings navigation</span>
          <Segmented
            label="Variant"
            options={VARIANTS}
            value={variant}
            onChange={(next) => choose(next as Variant)}
          />
          <span className="ml-auto">
            <ThemeToggle />
          </span>
        </div>
        {variant === "a" ? <VariantA /> : variant === "b" ? <VariantB /> : <VariantC />}
      </CheckedProvider>
    </QueryClientProvider>
  );
}
