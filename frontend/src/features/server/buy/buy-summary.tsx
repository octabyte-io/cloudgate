import { useRouter } from "next/navigation";
import { useState } from "react";

import { BuyDeletionLine, BuyTerms } from "@/components/console/buy/buy-terms";
import { StarterPlanInfo } from "@/components/console/buy/starter-plan-info";
import { Card } from "@/components/console/card";
import { useSwapFade } from "@/components/console/use-swap-fade";
import { Button } from "@/components/ui/button";
import type {
  BuyChoice,
  PurchaseResult,
  TodayView,
} from "@/lib/api/endpoints/bought-servers";
import { errorMessage } from "@/lib/api/error-message";
import {
  useBoughtServerToday,
  useBuyServer,
} from "@/lib/api/use-bought-servers";
import {
  TICK_TERMS,
  addOnNote,
  centsUsd,
  todayText,
} from "@/lib/buy/buy-charges";
import { wholeUsd } from "@/lib/buy/buy-model";
import type { SummaryLine } from "@/lib/buy/use-buy-form";

/** The Add-on's summary line: what it adds, and how many for more than one. */
export function addOnLabel(quantity: number): string {
  return quantity === 1
    ? "Add-on: room for 1 more Server"
    : `${quantity} Add-ons: room for ${quantity} more Servers`;
}

/** The plan's summary line, whose words open what the plan is (`StarterPlanInfo`). */
function planLabel(name: string): string {
  return `${name} plan`;
}

/**
 * The lines the plan state adds beside the Server's own (#1392): the plan
 * Checkout starts, with no plan, and the Add-on a full Server count needs.
 * Whole dollars, like the Server's lines.
 */
function planLines(today: TodayView | undefined): SummaryLine[] {
  if (!today) return [];
  const lines: SummaryLine[] = [];
  if (today.plan) {
    lines.push({
      label: planLabel(today.plan.name),
      monthly: today.plan.monthlyCents / 100,
    });
  }
  if (today.addOn) {
    lines.push({
      label: addOnLabel(today.addOn.quantity),
      monthly: (today.addOn.monthlyCents * today.addOn.quantity) / 100,
    });
  }
  return lines;
}

/**
 * The summary that stays in view (layout A): a price line for the Server
 * and each extra, with the plan and an Add-on when the plan state brings
 * them (the plan's words open what it is), the monthly total, the Today
 * box, the terms box, **Buy**, and the line ADR-0071 puts beside it on what
 * deleting a Bought Server takes with it.
 *
 * Buying works whatever the plan state (#1392): with no plan, Buy goes on
 * to Checkout, which starts Starter (in its Free trial when that is
 * available); a full Server count adds an Add-on, with a note saying why.
 * A Buy that can't be pressed says why: what is still to pick first, then
 * the terms box. Pressed on a plan, it charges at once; the purchase then
 * shows under Servers, waiting for payment (3D Secure) or being made.
 *
 * The get-started wizard buys from here too, with its own `returnTo` and
 * `onBought`, so the buyer comes back to the wizard rather than Servers.
 */
export function BuySummary({
  lines,
  missing,
  choice,
  returnTo,
  onBought,
}: {
  lines: SummaryLine[];
  /** What the customer still has to pick or fix, or null once the choice can be bought. */
  missing: string | null;
  /** The size and Location, and backups and extra storage when chosen, once the size can be bought there. */
  choice: BuyChoice | null;
  /** Where Checkout or a bank's check sends the browser back to; Servers when left out. */
  returnTo?: string;
  /** What follows a Buy answered; left out, Checkout when it starts a plan, else Servers. */
  onBought?: (result: PurchaseResult) => void;
}) {
  const router = useRouter();
  const [terms, setTerms] = useState(false);
  const today = useBoughtServerToday(missing === null ? choice : null);
  const buy = useBuyServer();

  const shown = lines.length > 0 ? today.data : undefined;
  const allLines = [...lines, ...planLines(shown)];
  const total = allLines.reduce((sum, line) => sum + line.monthly, 0);
  // A new size, Location or image fades the total's new figure in; the lines
  // above change with it and stay still, since one moving thing is enough.
  // Keyed on the Server's own line, not the total, so typing a storage size
  // does not replay it per keystroke.
  const totalRef = useSwapFade<HTMLElement>(lines[0]?.label);
  const why =
    missing ??
    (terms ? null : TICK_TERMS) ??
    (today.error
      ? errorMessage(today.error)
      : !today.data
        ? "Working out today's charge."
        : null);
  const state = today.data?.state;
  const checkout = state === "start-trial" || state === "start-plan";

  function press() {
    if (why !== null || !choice || !today.data) return;
    buy.mutate(
      {
        ...choice,
        termsAccepted: true,
        prorationDate: today.data.prorationDate,
        ...(returnTo ? { returnTo } : {}),
      },
      {
        onSuccess: (result) => {
          if (onBought) onBought(result);
          // With no plan, the plan starts in Checkout; the Server waits for it.
          else if (checkout && result.payUrl)
            window.location.href = result.payUrl;
          else router.push("/servers");
        },
      },
    );
  }

  return (
    <Card className="cols:sticky cols:top-4">
      <Card.Header title="Summary" headingLevel={2} />
      <Card.Body className="grid gap-3">
        {lines.length === 0 ? (
          <p className="text-ui text-tx-3">Pick a location and a size.</p>
        ) : (
          <dl className="grid gap-1.5 text-ui">
            {allLines.map((line) => (
              <div key={line.label} className="flex justify-between gap-2.5">
                <dt className="text-tx-2">
                  {shown?.plan && line.label === planLabel(shown.plan.name) ? (
                    <StarterPlanInfo today={shown}>
                      {line.label}
                    </StarterPlanInfo>
                  ) : (
                    line.label
                  )}
                </dt>
                <dd className="num text-tx">{wholeUsd(line.monthly)}</dd>
              </div>
            ))}
            <div className="mt-1 flex justify-between gap-2.5 border-t border-line pt-2 text-body font-semibold">
              <dt>Total per month</dt>
              <dd ref={totalRef} className="num">
                {wholeUsd(total)}
              </dd>
            </div>
          </dl>
        )}
        {shown?.addOn ? (
          <p className="text-meta text-tx-2">{addOnNote(shown)}</p>
        ) : null}
        {shown ? <TodayBox today={shown} /> : null}
        <BuyTerms accepted={terms} onAcceptedChange={setTerms} />
        <div className="grid gap-1.5">
          <Button
            variant="pri"
            disabled={why !== null || buy.isPending}
            aria-describedby="buy-why"
            onClick={press}
          >
            {state === "start-trial" ? "Buy and start Free trial" : "Buy"}
          </Button>
          <p id="buy-why" className="text-meta text-tx-3">
            {buy.error ? errorMessage(buy.error) : why}
          </p>
        </div>
        <BuyDeletionLine />
      </Card.Body>
    </Card>
  );
}

/** What Buy charges now, the dates it covers, and what comes after. */
function TodayBox({ today }: { today: TodayView }) {
  return (
    <div
      aria-label="Today"
      className="grid animate-fade gap-1 rounded-md border border-line bg-panel-2 p-2.5"
    >
      <p className="flex justify-between gap-2.5 text-body font-semibold">
        <span>Today</span>
        <span className="num">{centsUsd(today.today)}</span>
      </p>
      <p className="text-meta text-tx-2">{todayText(today)}</p>
    </div>
  );
}
