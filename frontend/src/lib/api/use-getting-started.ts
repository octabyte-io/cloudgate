import { useMutation, useQuery } from "@tanstack/react-query";

import { gettingStartedApi } from "@/lib/api/endpoints/getting-started";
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
 */
export function useGettingStarted() {
  const { organizationId } = useActiveOrganizationId();
  const role = useActiveMemberRole().data?.role;
  const shown = role === "owner" || role === "admin";
  return useQuery({
    queryKey: keys.gettingStarted(organizationId),
    queryFn: gettingStartedApi.read,
    enabled: organizationId !== null && shown,
  });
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
