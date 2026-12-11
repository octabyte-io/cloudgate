/**
 * Where this instance reads its **Template catalogue** from, or why it reads
 * none (ADR-0062, ADR-0066).
 */

/**
 * The official catalogue: the newest `cg-templates` release's one
 * `catalogue.zip` (ADR-0072; ADR-0062's `catalogue.json` before it).
 */
export const DEFAULT_TEMPLATES_URL =
  'https://github.com/octabyte-io/cg-templates/releases/latest/download/catalogue.zip';

/**
 * The `cg-templates` directory's page for each Template, by its id: the
 * public website the same repository builds from its template folders,
 * served by GitHub Pages at its custom domain, cgt.octabyte.io, rather
 * than the repository's project address.
 */
export const TEMPLATES_DIRECTORY_URL = 'https://cgt.octabyte.io/templates/';

/**
 * A Template's page in the `cg-templates` directory, when the catalogue it
 * was read from is the official one. A mirror may hold the same templates,
 * but an address set by its operator says nothing about which, and a
 * private catalogue's templates have no page there: null for any address
 * but the official one, and the console falls back to the template's own
 * links.
 */
export function directoryPage(
  sourceUrl: string,
  templateId: string,
): string | null {
  if (sourceUrl !== DEFAULT_TEMPLATES_URL) return null;
  return `${TEMPLATES_DIRECTORY_URL}${encodeURIComponent(templateId)}/`;
}

/**
 * The official catalogue's **Logo address** (ADR-0099): `cg-templates`
 * publishes every logo there as `<sha256>.<svg|png>` and never deletes or
 * overwrites one, so every catalogue version finds its own.
 */
export const DEFAULT_LOGOS_URL = 'https://cgt.octabyte.io/logos/';

/**
 * The Logo address, from the catalogue address and
 * `CLOUDGATE_TEMPLATES_LOGOS_URL` as validated by `env.schema.ts`: the
 * setting when it is set; else the official logos for the official
 * catalogue (the test {@link directoryPage} uses), and none for any other
 * address, since a mirror's or a private catalogue's logos need not be the
 * official ones. With none, a format-3 catalogue's logos are the generic
 * icon.
 */
export function logoAddress(settings: {
  readonly catalogueUrl: string;
  readonly logosUrl: string | undefined;
}): string | null {
  if (settings.logosUrl) return settings.logosUrl;
  return settings.catalogueUrl === DEFAULT_TEMPLATES_URL
    ? DEFAULT_LOGOS_URL
    : null;
}

/**
 * ADR-0066's sentence, word for word: what the startup log and the templates
 * screen say while only the old setting is set.
 */
export const OLD_TEMPLATES_SETTING_MESSAGE =
  '`CLOUDGATE_TEMPLATES_BASE_URL` is no longer read. Set `CLOUDGATE_TEMPLATES_URL`, or remove the old setting to use the official catalogue.';

/** What the templates screen says on `CLOUDGATE_TEMPLATES_URL=off`. */
export const TEMPLATES_OFF_MESSAGE =
  'Templates are turned off on this instance: CLOUDGATE_TEMPLATES_URL is off. Remove the setting to use the official catalogue, or set it to the address of a catalogue.zip.';

export type CatalogueSource =
  | { readonly on: true; readonly url: string }
  | { readonly on: false; readonly message: string };

/**
 * The catalogue address from the two settings, as validated by `env.schema.ts`.
 *
 * - `CLOUDGATE_TEMPLATES_URL` set: it wins, `off` included, whatever the old
 *   setting says.
 * - Only `CLOUDGATE_TEMPLATES_BASE_URL` set: off. Its operator may have
 *   pointed it at an internal mirror on a network that blocks GitHub, and
 *   switching them to the official catalogue would override that choice.
 * - Neither: the official catalogue.
 */
export function catalogueSource(settings: {
  readonly url: string | undefined;
  readonly oldBaseUrl: string | undefined;
}): CatalogueSource {
  if (settings.url === 'off') {
    return { on: false, message: TEMPLATES_OFF_MESSAGE };
  }
  if (settings.url) return { on: true, url: settings.url };
  if (settings.oldBaseUrl) {
    return { on: false, message: OLD_TEMPLATES_SETTING_MESSAGE };
  }
  return { on: true, url: DEFAULT_TEMPLATES_URL };
}
