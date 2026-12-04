import Link from "next/link";
import { useId, useMemo, useState } from "react";

import { BuyDeletionLine, BuyTerms } from "@/components/console/buy/buy-terms";
import { TEXT_LINK } from "@/components/console/text-link";
import { stageMark } from "@/components/console/buy/stage-mark";
import { StarterPlanInfo } from "@/components/console/buy/starter-plan-info";
import { SuggestionCards } from "@/components/console/buy/suggestion-cards";
import { LinkButton } from "@/components/console/link-button";
import { Skeleton } from "@/components/console/skeleton";
import { StatusPill } from "@/components/console/status-pill";
import { Button } from "@/components/ui/button";
import type {
  BoughtServerCatalogue,
  BoughtServerRow,
  BoughtServerStage,
} from "@/lib/api/endpoints/bought-servers";
import { errorMessage } from "@/lib/api/error-message";
import { useBoughtServerOffer } from "@/lib/api/use-bought-server-offer";
import {
  useBoughtServerCatalogue,
  useBoughtServerToday,
  useBuyServer,
} from "@/lib/api/use-bought-servers";
import {
  TICK_TERMS,
  addOnNote,
  todayText,
  trialDaysOf,
} from "@/lib/buy/buy-charges";
import { SUGGESTED_MEMORY_GB } from "@/lib/buy/buy-model";
import { closestAndCheapest } from "@/lib/buy/suggestions";
import { useBuyForm } from "@/lib/buy/use-buy-form";
import { useWhereYouAre } from "@/lib/buy/use-where-you-are";
import { byDistance } from "@/lib/buy/where-you-are";

import { useServerBeingMade } from "./use-server-being-made";

/** Where Checkout and a bank's check send the buyer back to: the Organization home. */
const HOME = "/";

const LINK = TEXT_LINK;

/**
 * The Hosted Server step opened in place (spec #205, prototype variant A's
 * `ServerOffer`): **Closest and Cheapest** with Cheapest picked, Buy this
 * Server, what Buy starts and charges, then the Buy screen for every other
 * place and size and Add a Server for a machine of the buyer's own.
 *
 * Buy is the Buy screen's own purchase (`useBuyServer`, the same terms box
 * and Today read), with the home as where Checkout returns: with no plan it
 * goes on to Checkout, which starts Starter, and a Server charged at once
 * stays here, shown being made.
 */
export function ServerOffer({
  onUseOwnMachine,
}: {
  onUseOwnMachine: () => void;
}) {
  const offer = useBoughtServerOffer();
  const catalogue = useBoughtServerCatalogue(offer.offered);
  const being = useServerBeingMade(offer.offered);

  const others = (
    <p className="text-ui text-tx-2">
      <Link href="/servers/buy" className={LINK}>
        Other places and sizes
      </Link>
      {" · "}
      <button type="button" className={LINK} onClick={onUseOwnMachine}>
        Use my own machine
      </button>
    </p>
  );
  // With nothing to buy, a machine of the buyer's own is the step's one way
  // on, so it is the primary button the next step always has.
  const ownMachine = (
    <div>
      <Button
        variant="pri"
        size="sm"
        data-variant="pri"
        onClick={onUseOwnMachine}
      >
        Use my own machine
      </Button>
    </div>
  );

  if (!offer.pending && !offer.offered) return ownMachine;
  if (being.making) {
    return (
      <ServerBeingMade row={being.making} confirming={being.following} />
    );
  }
  if (catalogue.error) {
    return (
      <div className="grid gap-3">
        <p className="text-ui text-tx-2">{errorMessage(catalogue.error)}</p>
        {ownMachine}
      </div>
    );
  }
  if (!catalogue.data) {
    return (
      <div className="grid gap-2.5 sm:grid-cols-2" aria-busy="true">
        <Skeleton className="h-row" />
        <Skeleton className="h-row" />
      </div>
    );
  }
  return (
    <Offer
      catalogue={catalogue.data}
      others={others}
      ownMachine={ownMachine}
      onBought={being.follow}
    />
  );
}

/** What each stage of a Bought Server on its way says, after its name and stage. */
const MAKING_LINE: Partial<Record<BoughtServerStage, string>> = {
  waiting_for_payment: "Waiting for your payment.",
  creating: "Being started; this usually takes a minute or two.",
  setting_up: "Cloudgate is setting it up.",
};

/**
 * A Bought Server being made, in place of the offer: its name, its stage
 * and a line on what is happening. One waiting for payment the buyer has
 * not finished goes on to the Bought Servers page, whose Finish paying
 * finishes it.
 */
function ServerBeingMade({
  row,
  confirming,
}: {
  row: BoughtServerRow;
  /** A payment is known to be on its way, so it is being confirmed, not waited for. */
  confirming: boolean;
}) {
  const waiting = row.stage === "waiting_for_payment";
  return (
    // A live region, so a stage moving on is announced without moving focus.
    <div aria-live="polite" className="grid justify-items-start gap-2">
      <p className="flex min-w-0 flex-wrap items-center gap-2.5">
        <span className="min-w-0 text-body font-medium wrap-anywhere text-tx">
          {row.name}
        </span>
        <StatusPill mark={stageMark(row.stage)} />
      </p>
      <p className="text-ui text-tx-2">
        {waiting && confirming
          ? "Payment made and being confirmed with Stripe, which usually takes a few seconds."
          : MAKING_LINE[row.stage]}
      </p>
      {waiting && !confirming ? (
        <LinkButton href="/bought-servers" size="sm" variant="pri">
          Finish paying
        </LinkButton>
      ) : null}
    </div>
  );
}

/** The suggestions and Buy, once the catalogue is in. */
function Offer({
  catalogue,
  others,
  ownMachine,
  onBought,
}: {
  catalogue: BoughtServerCatalogue;
  /** The smaller ways on beside Buy. */
  others: React.ReactNode;
  /** Use my own machine as the primary, for when nothing can be bought. */
  ownMachine: React.ReactNode;
  /** A Buy was answered: the Server it made is followed here until Ready. */
  onBought: () => void;
}) {
  const { where } = useWhereYouAre();
  const ordered = useMemo(
    () => byDistance(catalogue.locations, where.guess),
    [catalogue.locations, where.guess],
  );
  const { closest, cheapest } = useMemo(
    () => closestAndCheapest(ordered, catalogue.sizes, SUGGESTED_MEMORY_GB),
    [ordered, catalogue.sizes],
  );
  // Opens on Cheapest, as every Buy form does (`openingSuggestion`).
  const form = useBuyForm(catalogue, cheapest);
  const [terms, setTerms] = useState(false);
  const today = useBoughtServerToday(form.missing === null ? form.choice : null);
  const buy = useBuyServer();
  const whyId = useId();

  if (!closest && !cheapest) {
    return (
      <div className="grid gap-3">
        <p className="text-ui text-tx-2">
          Use a machine of your own, or try again later: no Server can be
          bought right now.
        </p>
        {ownMachine}
      </div>
    );
  }

  const why =
    form.missing ??
    (terms ? null : TICK_TERMS) ??
    (today.error
      ? errorMessage(today.error)
      : !today.data
        ? "Working out today's charge."
        : null);

  function press() {
    if (why !== null || !form.choice || !today.data) return;
    buy.mutate(
      {
        ...form.choice,
        termsAccepted: true,
        prorationDate: today.data.prorationDate,
        returnTo: HOME,
      },
      {
        // Checkout, or a bank's check: the page to pay on. Charged at once,
        // the Server shows being made right here.
        onSuccess: (result) => {
          if (result.payUrl) window.location.href = result.payUrl;
          else onBought();
        },
      },
    );
  }

  return (
    <div className="grid gap-3">
      <SuggestionCards
        closest={closest}
        cheapest={cheapest}
        chosen={{
          locationId: form.location?.id ?? null,
          sizeId: form.size?.id ?? null,
        }}
        onChoose={form.chooseSuggestion}
      />
      {today.data?.plan ? (
        <p className="text-ui text-tx-2">
          Buying also starts the{" "}
          <StarterPlanInfo today={today.data}>
            {today.data.plan.name} plan
          </StarterPlanInfo>
          {trialDaysOf(today.data) !== null
            ? `, free for ${trialDaysOf(today.data)} days.`
            : "."}
        </p>
      ) : null}
      {today.data ? (
        <p className="text-ui text-tx-2">{todayText(today.data)}</p>
      ) : null}
      {today.data?.addOn ? (
        <p className="text-meta text-tx-2">{addOnNote(today.data)}</p>
      ) : null}
      <BuyTerms accepted={terms} onAcceptedChange={setTerms} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Button
          variant="pri"
          disabled={why !== null || buy.isPending}
          aria-describedby={whyId}
          onClick={press}
        >
          {today.data?.state === "start-trial"
            ? "Buy and start Free trial"
            : "Buy this Server"}
        </Button>
        <p id={whyId} className="text-meta text-tx-3">
          {buy.error ? errorMessage(buy.error) : why}
        </p>
      </div>
      <BuyDeletionLine />
      {others}
    </div>
  );
}
