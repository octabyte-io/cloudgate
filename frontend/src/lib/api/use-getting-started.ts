import { useMutation, useQuery } from "@tanstack/react-query";

import {
  gettingStartedApi,
  type GettingStarted,
} from "@/lib/api/endpoints/getting-started";
import { keys } from "@/lib/api/keys";
import { useInvalidate } from "@/lib/api/use-invalidate";
import { useActiveMemberRole, useActiveOrganizationId } from "@/lib/auth/client";

/**
 * The Getting started checklist and the caller's dismissal of it, read by
 * the Organization home and Help & support (spec #205); here rather than in
 * a feature because both read it.
 *
 * **Asked only by an Owner or an Admin.** The route refuses everyone else,
 * so for them this read would only ever be a 403 on every home visit. The
 * role read is a hint about whether to ask, never the authority: the route
 * is, and a refusal renders nothing either way. Not `usePermission`, because
 * no statement names this, which is the same reason the backend checks the
 * role in its service.
 *
 * **Asked again while the deploy step is the open one** (#210). Its tick is
 * a Deployment that succeeded, and two of its three ways happen outside the
 * console (a terminal, an AI agent), so no mutation here can invalidate it.
 * So it polls every {@link DEPLOY_POLL_MS} while that step is next and the
 * card is shown, the same self-cancelling `refetchInterval` the Deployments
 * feeds use, and stops by itself once the answer moves on. It also asks
 * again on window focus, even inside the 30-second `staleTime`: the console's
 * defaults switch that off for SSH-backed reads, but this one is a few rows
 * of the database, and coming back from the terminal is exactly when the
 * answer has changed. Not a socket: there is no Organization-wide Deployment
 * event to listen to.
 */
export function useGettingStarted() {
  const { organizationId } = useActiveOrganizationId();
  const role = useActiveMemberRole().data?.role;
  const shown = role === "owner" || role === "admin";
  return useQuery({
    queryKey: keys.gettingStarted(organizationId),
    queryFn: gettingStartedApi.findOne,
    enabled: organizationId !== null && shown,
    refetchOnWindowFocus: "always",
    refetchInterval: (query) =>
      waitingOnDeploy(query.state.data) ? DEPLOY_POLL_MS : false,
  });
}

/** Slow enough not to be a load, fast enough that a finished deploy ticks soon. */
const DEPLOY_POLL_MS = 10_000;

/** Whether the card is up with the deploy step as its next one. */
function waitingOnDeploy(read: GettingStarted | undefined): boolean {
  if (!read || read.dismissed) return false;
  return read.steps.find((step) => !step.done)?.id === "deploy";
}

/** Dismiss: hides it for the caller in this Organization. */
export function useDismissGettingStarted() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: gettingStartedApi.dismiss,
    onSettled: () => invalidate.gettingStarted(),
  });
}

/** Show Getting started: brings it back for the caller in this Organization. */
export function useShowGettingStarted() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: gettingStartedApi.show,
    onSettled: () => invalidate.gettingStarted(),
  });
}
