import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import {
  boughtServersApi,
  type BoughtServerRow,
  type BoughtServerStage,
} from "@/lib/api/endpoints/bought-servers";
import { keys } from "@/lib/api/keys";
import { useInvalidate } from "@/lib/api/use-invalidate";
import { useActiveOrganizationId } from "@/lib/auth/client";

import { PURCHASES_POLL_MS } from "../server/buy/use-bought-servers";

/** The stages of a Bought Server still on its way to Ready. */
const MAKING: ReadonlySet<BoughtServerStage> = new Set([
  "waiting_for_payment",
  "creating",
  "setting_up",
]);

/** Back from a paid Checkout: Stripe's word on the payment is seconds away. */
function backFromCheckout(): boolean {
  try {
    return (
      new URLSearchParams(window.location.search).get("checkout") === "success"
    );
  } catch {
    return false;
  }
}

/**
 * The Bought Server the Getting started Server step is waiting for, newest
 * first, and the step's own read again once it is no longer being made: the
 * checklist's read is invalidated by nothing else, and "Get a Server" is done
 * only once a Bought Server is Ready (spec #205).
 *
 * The Bought Servers list, under its one key, asked again every few seconds
 * while one is Creating or Setting up, as the Bought Servers page asks it.
 * Waiting for payment waits on the buyer, which can take days, so it is
 * followed only while a payment is known to be on its way: back from a paid
 * Checkout, or after a Buy answered here (`follow`).
 */
export function useServerBeingMade(enabled: boolean): {
  making: BoughtServerRow | undefined;
  follow: () => void;
  following: boolean;
} {
  const { organizationId } = useActiveOrganizationId();
  const invalidate = useInvalidate();
  const [following, setFollowing] = useState(backFromCheckout);
  const list = useQuery({
    queryKey: keys.boughtServers.list(organizationId),
    queryFn: () => boughtServersApi.list(),
    enabled: enabled && organizationId !== null,
    refetchInterval: (query) => {
      const stage = beingMade(query.state.data)?.stage;
      if (stage === undefined) return false;
      return stage !== "waiting_for_payment" || following
        ? PURCHASES_POLL_MS
        : false;
    },
  });
  const making = beingMade(list.data);

  // It is Ready (or gone): the step, and the home's Servers, read again.
  const was = useRef(making?.id);
  useEffect(() => {
    if (was.current !== undefined && making === undefined) {
      void invalidate.gettingStarted();
      void invalidate.server();
    }
    was.current = making?.id;
  }, [making, invalidate]);

  return { making, follow: () => setFollowing(true), following };
}

/** The newest Bought Server still being made; the list is oldest first. */
function beingMade(
  rows: readonly BoughtServerRow[] | undefined,
): BoughtServerRow | undefined {
  return rows?.findLast((row) => MAKING.has(row.stage));
}
