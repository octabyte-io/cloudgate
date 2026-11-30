import { useMutation, useQuery } from "@tanstack/react-query";

import {
  templatesApi,
  type SetupForm,
  type TemplateSetupInput,
} from "@/lib/api/endpoints/templates";
import { keys } from "@/lib/api/keys";
import { useInvalidate } from "@/lib/api/use-invalidate";
import { useActiveOrganizationId } from "@/lib/auth/client";

/**
 * The setup form for one template: in one Project, or ({@link NEW_PROJECT})
 * for a new one. Idle until either is picked.
 *
 * `askAgain`, given the form read so far, says how many milliseconds until
 * it is read again, or `false` for not again; the get-started wizard asks
 * again while a Bought Server's generated host is still to come.
 */
export function useSetupForm(
  templateId: string,
  projectId: string | null,
  {
    askAgain,
  }: { askAgain?: (form: SetupForm | undefined) => number | false } = {},
) {
  const { organizationId } = useActiveOrganizationId();
  return useQuery({
    queryKey: keys.templates.setupForm(
      organizationId,
      templateId,
      projectId ?? "",
    ),
    queryFn: () =>
      templatesApi.setupForm(
        templateId,
        projectId === NEW_PROJECT ? null : (projectId ?? ""),
      ),
    enabled: organizationId !== null && projectId !== null,
    refetchInterval: askAgain
      ? (query) => askAgain(query.state.data)
      : undefined,
  });
}

/**
 * The Project picker's value for "New Project from a template" (#1376). A
 * Project id is a nanoid, which never spells it.
 */
export const NEW_PROJECT = "new-project";

/**
 * Sets a Template up; the caller goes to the Plan it opened. A new Project
 * from a template is a Project and an Environment the lists have not seen.
 */
export function useSetUpTemplate() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: TemplateSetupInput) => templatesApi.setUp(input),
    onSuccess: (_result, input) =>
      "newProject" in input ? invalidate.project() : undefined,
  });
}
