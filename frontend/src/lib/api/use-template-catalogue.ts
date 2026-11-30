import { useQuery } from "@tanstack/react-query";

import { templatesApi } from "@/lib/api/endpoints/templates";
import { keys } from "@/lib/api/keys";

/**
 * The Template catalogue and the saved copy it came from.
 *
 * `staleTime` is an hour, far longer than anything else in this app: the
 * backend re-checks the catalogue at most once an hour anyway, so asking
 * sooner can only return the same copy.
 *
 * **An empty answer is evidence of an empty catalogue.** An unreachable one
 * with no saved copy is a 502 or 504, so this query's `error` and its
 * `data.templates.length === 0` are two different states.
 */
export function useTemplateCatalogue() {
  return useQuery({
    queryKey: keys.templates.catalogue(),
    queryFn: () => templatesApi.list(),
    staleTime: 60 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });
}
