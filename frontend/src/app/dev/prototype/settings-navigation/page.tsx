import type { Metadata } from "next";

import { Prototype } from "./_components/prototype";

export const metadata: Metadata = {
  title: "Prototype: settings navigation",
  description:
    "Three ways to find a section on a long settings page, on Settings → Instance with its real cards.",
};

/**
 * A `/planning` prototype (PROTOTYPE.md): Settings → Instance drawn three
 * ways, from the real cards fed fixture data. Delete it once a direction lands.
 */
export default function Page() {
  return <Prototype />;
}
