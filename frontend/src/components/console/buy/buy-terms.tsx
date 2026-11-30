import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";

import { BuyNote } from "./buy-note";

/**
 * The terms box every Buy has beside it: Buy is held until it is ticked,
 * and sends `termsAccepted` then. Shared by the summary and the Getting
 * started checklist's Server step, so both accept the same words.
 */
export function BuyTerms({
  accepted,
  onAcceptedChange,
}: {
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
}) {
  const termsId = useId();
  return (
    <div className="flex items-start gap-2.5">
      <Checkbox
        id={termsId}
        checked={accepted}
        onCheckedChange={(next) => onAcceptedChange(next === true)}
      />
      <label htmlFor={termsId} className="text-meta text-tx-2">
        I accept Octabyte&rsquo;s terms and acceptable-use policy. Octabyte is
        not responsible for lost data or machines, whatever the cause, and I
        keep my own backups.
      </label>
    </div>
  );
}

/** The warning ADR-0071 puts beside every Buy: a deleted Bought Server takes its data with it. */
export function BuyDeletionWarning() {
  return (
    <BuyNote tone="bad">
      Deleting a Bought Server deletes its data and backups, and can&rsquo;t be
      undone. If a payment fails, your Bought Servers are deleted 7 days later.
    </BuyNote>
  );
}
