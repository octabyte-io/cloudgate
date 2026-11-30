import { useState } from "react";

import { stageMark } from "@/components/console/buy/stage-mark";
import { Card } from "@/components/console/card";
import { StatusPill } from "@/components/console/status-pill";
import { useArrivedRows } from "@/components/console/use-arrived-rows";
import { Button } from "@/components/ui/button";
import type { ServerPurchase } from "@/lib/api/endpoints/bought-servers";
import { errorMessage } from "@/lib/api/error-message";
import {
  useCancelPurchase,
  useFinishPaying,
  useServerPurchases,
} from "@/lib/api/use-bought-servers";
import { centsUsd } from "@/lib/buy/buy-charges";
import { cn } from "@/lib/utils";

/**
 * The Bought Servers not made yet (ADR-0071), above the fleet: each counts
 * against the Server count from Buy, so it shows from Buy too. One waiting
 * for payment offers *Finish paying* (3D Secure, on Stripe's page) and
 * *Cancel*; a refused or dropped payment removes it, and the card says why.
 * A deleted one shows **Deleting** here, with no action, until the provider
 * has deleted everything, then goes. Nothing at all while there are none.
 */
export function PurchasesCard({ enabled }: { enabled: boolean }) {
  const purchases = useServerPurchases(enabled);
  const finish = useFinishPaying();
  const cancel = useCancelPurchase();
  const [said, setSaid] = useState<string | null>(null);

  const rows = purchases.data ?? [];
  // A purchase that turns up while the card is open (bought in another tab,
  // or a payment that went through) rises in; the ones there at first do not.
  const fresh = useArrivedRows(purchases.data?.map((row) => row.id));
  if (rows.length === 0 && said === null) return null;
  const title = rows.some((row) => row.stage === "deleting")
    ? "Servers being bought or deleted"
    : "Servers being bought";

  function finishPaying(row: ServerPurchase) {
    setSaid(null);
    finish.mutate(row.id, {
      onSuccess: (result) => {
        if (result.payUrl) window.location.assign(result.payUrl);
      },
      onError: (error) => setSaid(errorMessage(error)),
    });
  }

  function cancelPurchase(row: ServerPurchase) {
    setSaid(null);
    cancel.mutate(row.id, {
      onSuccess: () =>
        setSaid(
          `The purchase of ${row.name} was cancelled. Nothing was charged.`,
        ),
      onError: (error) => setSaid(errorMessage(error)),
    });
  }

  return (
    <Card>
      <Card.Header title={title} headingLevel={2} />
      <Card.Body className="grid gap-2.5">
        {said ? (
          <p role="status" className="animate-fade text-body text-tx-2">
            {said}
          </p>
        ) : null}
        {rows.length > 0 ? (
          // One row per purchase, divided like a list rather than run on: the
          // name over its stage and price, its actions on the right. On a
          // phone the actions drop under the name and stay with their row.
          <ul aria-label={title} className="grid divide-y divide-line">
            {rows.map((row) => (
              <li
                key={row.id}
                className={cn(
                  "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0",
                  fresh.has(row.id) && "animate-rise",
                )}
              >
                <span className="grid min-w-0 gap-1">
                  <span className="min-w-0 text-body font-medium text-tx wrap-anywhere">
                    {row.name}
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    <StatusPill mark={stageMark(row.stage)} />
                    <span className="num text-meta text-tx-2">
                      {centsUsd(row.monthlyCents)}/month
                    </span>
                  </span>
                </span>
                {row.stage === "waiting_for_payment" ? (
                  <span className="flex gap-2">
                    <Button
                      size="sm"
                      variant="pri"
                      disabled={finish.isPending}
                      onClick={() => finishPaying(row)}
                    >
                      Finish paying
                    </Button>
                    <Button
                      size="sm"
                      disabled={cancel.isPending}
                      onClick={() => cancelPurchase(row)}
                    >
                      Cancel purchase
                    </Button>
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </Card.Body>
    </Card>
  );
}
