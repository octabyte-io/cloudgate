import { createHash } from 'node:crypto';

import { LOGOS_INSIDE_FORMAT, LOGOS_NAMED_FORMAT } from './catalogue-file';
import {
  CATALOGUE_INDEX,
  TEMPLATES_FOLDER,
  isLeftOutOfCatalogue,
} from './catalogue-layout';
import { writeZip } from './catalogue-zip';
import type { ZipFile } from './catalogue-zip';
import { checkCatalogue } from './template-check';
import type { CatalogueCheck, CheckingInstance } from './template-check';

/**
 * Building a **Template catalogue** from template folders: what
 * `cloudgate template pack` publishes and what `template check` and
 * `template try` make of a folder, with the builder Cloudgate's own check is
 * written against, so `cg-templates` CI never keeps a second zip writer.
 *
 * A catalogue is published as format 3 (ADR-0099): the zip names each
 * template's logo by its content and holds none, and the logos are
 * published beside it, each as `<sha256>.<svg|png>`. At about 750 templates
 * the logos were 8.4 MB of a 10 MB catalogue, and a catalogue over the cap
 * is refused, so new templates would quietly stop reaching installs.
 *
 * A folder is still checked as the format-2 zip it makes, logos inside,
 * because every logo rule (square, at most 100 KB, SVG or PNG, not both) is
 * the check's, and only a zip holding the logo lets the check read it.
 */

/** The format `encodeCatalogue` publishes. */
export const PUBLISHED_FORMAT = LOGOS_NAMED_FORMAT;

/** One template folder to publish: its id (the folder name) and its files. */
export interface CatalogueFolder {
  readonly id: string;
  readonly revision: string;
  /** By path inside the folder, `/`-separated. */
  readonly files: Readonly<Record<string, Uint8Array>>;
}

/** A logo published beside the catalogue, named by its content. */
export interface PublishedLogo {
  /** `<sha256>.svg` or `<sha256>.png`, the sha256 in lowercase hex. */
  readonly name: string;
  readonly bytes: Uint8Array;
}

/** A format-3 catalogue: the `catalogue.zip`, and each distinct logo once. */
export interface PublishedCatalogue {
  readonly zip: Uint8Array;
  readonly logos: readonly PublishedLogo[];
}

const LOGOS = { 'logo.svg': 'svg', 'logo.png': 'png' } as const;

/**
 * The format-3 `catalogue.zip` holding `folders`, and their logos:
 *
 * ```
 * catalogue.json   { "format": 3, "templates": [ { "id": "ghost", "revision": "<commit>",
 *                    "logo": { "sha256": "<hex>", "size": 2048, "type": "svg" } } ] }
 * templates/ghost/…   every file but the logo
 * ```
 *
 * The website's `index.md` and `screenshots/`, and the test values
 * `template try` reads, are left out; every other file is kept, so a stray
 * one is refused by the reader rather than dropped unseen.
 *
 * Every folder must hold exactly one of `logo.svg` and `logo.png`: the index
 * has room for one. Callers check the folders first ({@link checkFolders}),
 * which hides a template with none or both, so this throws rather than
 * publish a template whose logo it cannot name.
 */
export function encodeCatalogue(
  folders: readonly CatalogueFolder[],
): PublishedCatalogue {
  const logos = new Map<string, Uint8Array>();
  const templates = folders.map(({ id, revision, files }) => {
    const present = Object.keys(LOGOS).filter((path) =>
      Object.hasOwn(files, path),
    ) as (keyof typeof LOGOS)[];
    if (present.length !== 1) {
      throw new Error(
        `${id} holds ${present.length === 0 ? 'no logo' : 'both logo.svg and logo.png'}; check the folders before packing them`,
      );
    }
    const bytes = files[present[0]];
    const type = LOGOS[present[0]];
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    logos.set(`${sha256}.${type}`, bytes);
    return { id, revision, logo: { sha256, size: bytes.byteLength, type } };
  });
  return {
    zip: zipOf(
      { format: PUBLISHED_FORMAT, templates },
      folders,
      (path) => !Object.hasOwn(LOGOS, path),
    ),
    logos: [...logos].map(([name, bytes]) => ({ name, bytes })),
  };
}

/**
 * The Template check's answer on `folders`, read as the format-2 zip they
 * make, logos inside: what `cloudgate template check <folder>` prints, and
 * what `template pack` requires of every template before it writes anything.
 */
export function checkFolders(
  folders: readonly CatalogueFolder[],
  instance: CheckingInstance,
): CatalogueCheck {
  const index = {
    format: LOGOS_INSIDE_FORMAT,
    templates: folders.map(({ id, revision }) => ({ id, revision })),
  };
  return checkCatalogue(
    zipOf(index, folders, () => true),
    instance,
  );
}

/** A zip of `index` and the files of `folders` that `keep` keeps. */
function zipOf(
  index: unknown,
  folders: readonly CatalogueFolder[],
  keep: (pathInFolder: string) => boolean,
): Uint8Array {
  const files: ZipFile[] = [
    { path: CATALOGUE_INDEX, bytes: Buffer.from(JSON.stringify(index)) },
  ];
  for (const folder of folders) {
    for (const [path, bytes] of Object.entries(folder.files)) {
      if (isLeftOutOfCatalogue(path) || !keep(path)) continue;
      files.push({ path: `${TEMPLATES_FOLDER}${folder.id}/${path}`, bytes });
    }
  }
  return writeZip(files);
}
