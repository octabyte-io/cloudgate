import type { Metadata } from "next";
import { Suspense } from "react";

import { GettingStartedPrototype } from "./_components/prototype";

export const metadata: Metadata = {
  title: "Getting started prototype",
  description:
    "Three shapes for the Getting started checklist on the Organization home: one card, a side column, or only the next step.",
};

/** Read per request, so `?show=`, `?mode=` and `?moment=` pick what is drawn. */
export const dynamic = "force-dynamic";

/**
 * A `/planning` prototype (PROTOTYPE.md): served only under `next dev`,
 * open signed out, and deleted when the Getting started checklist lands.
 */
export default function Page() {
  return (
    <Suspense>
      <GettingStartedPrototype />
    </Suspense>
  );
}
