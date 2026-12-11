import { z } from "zod";

import { SettingsCard } from "@/components/console/settings-card";

import { hostnameField } from "@/lib/forms/hostname";

import { useInstanceGate, usePlatformMutations } from "./use-platform";

/**
 * Point the console at a hostname.
 *
 * The form is four fields because the route takes four, and the interesting one
 * is the **empty host**: clearing it makes `updateServerTraefik` call
 * `removeConfig('cloudgate')`, which deletes `dynamic/cloudgate.yml`. That is a
 * real action rather than a blank field, so the footer says it rather than
 * leaving somebody to find out by pressing Save on a form they were only
 * looking at.
 *
 * **Saving is the whole job, once DNS resolves.** The backend trusts the saved
 * domain's origin for sign-in on any plan, read from this row on every request
 * (spec #232), so the hint says what is left to do and nothing more.
 */
export function AssignDomainCard({
  host,
  https,
  certificateType,
  letsEncryptEmail,
}: {
  host: string | null;
  https: boolean;
  certificateType: "letsencrypt" | "none" | "custom";
  letsEncryptEmail: string | null;
}) {
  const mutations = usePlatformMutations();
  // `POST /settings/assign-domain` takes instance authority (ADR-0013).
  const gate = useInstanceGate();

  const schema = z
    .object({
      // No `empty` sentence, because an empty box is not a malformed host
      // here: it is the "no console domain" state the footer describes, and
      // the backend admits it for the same reason. `max(255)` is this card's
      // own and predates the rule — the route has no length limit, so it is
      // the one thing this field is stricter about than the endpoint it posts
      // to.
      host: hostnameField({ example: "console.example.com" }).max(255),
      https: z.boolean(),
      certificateType: z.enum(["none", "letsencrypt", "custom"]),
      letsEncryptEmail: z.union([
        z.email("That is not an email address."),
        z.literal(""),
      ]),
    })
    .refine(
      (values) =>
        values.certificateType !== "letsencrypt" ||
        values.letsEncryptEmail !== "",
      {
        error: "Let's Encrypt needs an address to send expiry warnings to.",
        path: ["letsEncryptEmail"],
      },
    )
    .refine((values) => !values.https || values.certificateType !== "none", {
      error: "HTTPS with no issuer has nothing to serve a certificate from.",
      path: ["certificateType"],
    });

  return (
    <SettingsCard
      gate={gate}
      title="Console domain"
      lede="The hostname this console is served on, and how its certificate is issued."
      schema={schema}
      fields={(values) => [
        {
          kind: "text",
          name: "host",
          label: "Host",
          optional: true,
          mono: true,
          placeholder: "console.example.com",
          hint: values.host.trim()
            ? "Point a DNS record at this machine first. Once it resolves, the console is ready there, sign-in included."
            : "Point a DNS record at this machine first. Leaving it empty removes the router.",
        },
        { kind: "switch", name: "https", label: "Serve it over HTTPS" },
        {
          kind: "select",
          name: "certificateType",
          label: "Certificate",
          options: [
            { value: "none", label: "None" },
            { value: "letsencrypt", label: "Let's Encrypt" },
            { value: "custom", label: "One of your own certificates" },
          ],
          hint:
            values.certificateType === "custom"
              ? "Traefik picks a matching certificate from the ones on the Certificates screen."
              : undefined,
        },
        {
          kind: "text",
          name: "letsEncryptEmail",
          label: "Let's Encrypt email",
          when: (current) => current.certificateType === "letsencrypt",
          hint: "Where expiry warnings go. Stored in Traefik's ACME configuration.",
        },
      ]}
      defaultValues={{
        host: host ?? "",
        https,
        certificateType,
        letsEncryptEmail: letsEncryptEmail ?? "",
      }}
      submit={(values) =>
        mutations.assignDomain.mutateAsync({
          host: values.host,
          https: values.https,
          certificateType: values.certificateType,
          letsEncryptEmail:
            values.letsEncryptEmail === "" ? null : values.letsEncryptEmail,
        })
      }
      savedMessage="The console's domain is saved."
      footer="Saving rewrites dynamic/cloudgate.yml, which Traefik picks up within seconds. Saving with the host empty deletes that file, and the console stops being served on a name."
    />
  );
}
