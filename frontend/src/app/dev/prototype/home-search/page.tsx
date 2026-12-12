import type { Metadata } from "next";

import { Prototype } from "./_components/prototype";

export const metadata: Metadata = {
  title: "Prototype: home search",
  description:
    "Three ways for the home page's search to find everything: Services, Templates, settings, pages and actions as well as Projects, Environments and Servers.",
};

/**
 * A `/planning` prototype (PROTOTYPE.md): the Organization home's search,
 * three ways, over a fixture index. Delete it once a direction lands.
 */
export default function Page() {
  return <Prototype />;
}
