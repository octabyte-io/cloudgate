import { useId } from "react";

import { Checkbox } from "@/components/ui/checkbox";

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

/**
 * What ADR-0071 has the purchase screen say plainly beside every Buy: a
 * deleted Bought Server takes its data with it, for good, and an unpaid one
 * is deleted. A quiet line under Buy rather than a red box: buyers read the
 * red box as an error, and its "backups" as Cloudgate's own volume and
 * database backups. What happens to the Server's own backups is said in the
 * Backups section, while they are on (`ExtrasCard`).
 */
export function BuyDeletionLine() {
  return (
    <p className="text-meta text-tx-3">
      Deleting a Bought Server deletes its data, and can&rsquo;t be undone. If a
      payment fails, it&rsquo;s deleted 7 days later.
    </p>
  );
}
