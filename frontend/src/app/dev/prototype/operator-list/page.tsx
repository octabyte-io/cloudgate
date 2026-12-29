import type { Metadata } from "next";

import { Prototype } from "./_components/prototype";

export const metadata: Metadata = {
  title: "Prototype: Operator Organizations list",
};

/**
 * The Operator page's Organizations list, redrawn three ways beside the one it
 * replaces. The list on the page today is a six-column `DataTable` that needs
 * more width than settings leaves it, so on a laptop every row stacks.
 * Deleted when the picked one lands.
 */
export default function OperatorListPrototypePage() {
  return <Prototype />;
}
