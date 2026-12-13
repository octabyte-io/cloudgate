import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/console/page-header";
import { ThemeToggle } from "@/components/console/theme-toggle";

import { Prototype } from "./_components/prototype";

export const metadata: Metadata = {
  title: "Prototype · Operator Organizations",
  description:
    "Planning prototype: the Operator page's Organizations list and its new detail page, two variants each.",
};

/**
 * A `/planning` prototype (PROTOTYPE.md) for the Operator page's redesigned
 * Organizations list and the new per-Organization detail page (ADR-0100).
 * Fixtures only; it reads and writes nothing. Deleted when the feature lands.
 */
export default function OperatorCustomersPrototype() {
  return (
    <div className="mx-auto flex w-full max-w-col flex-col gap-5 px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          className="mb-0"
          title="Operator · Organizations"
          lede="Two list layouts and two detail page layouts, on fixture data."
        />
        <ThemeToggle className="mt-1" />
      </div>
      <Suspense>
        <Prototype />
      </Suspense>
    </div>
  );
}
