import { OCTABYTE_CONTACT } from "@/lib/contact";
import { cn } from "@/lib/utils";

import { TEXT_LINK } from "./text-link";

/**
 * Where to write when something goes wrong, said where a new customer is
 * most likely to get stuck (the Getting started checklist, the get-started
 * wizard, the Bought Server pages), so the address is in front of them before
 * they go looking for Help & support. `OCTABYTE_CONTACT`, as every other
 * "Contact us" names.
 */
export function SupportLine({ className }: { className?: string }) {
  return (
    <p className={cn("text-meta text-tx-2", className)}>
      Need help? Email{" "}
      <a href={`mailto:${OCTABYTE_CONTACT}`} className={TEXT_LINK}>
        {OCTABYTE_CONTACT}
      </a>
      .
    </p>
  );
}
