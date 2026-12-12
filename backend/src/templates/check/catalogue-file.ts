import { parse } from 'yaml';
import { z } from 'zod';

import {
  CATALOGUE_INDEX,
  CATALOGUE_MAX_BYTES,
  CATALOGUE_MAX_ENTRIES,
  CATALOGUE_UNPACKED_MAX_BYTES,
  CONFIG_FILES,
  TEMPLATE_CONFIG_FILES_MAX_BYTES,
  TEMPLATES_FOLDER,
  eitherSpelling,
  fileCap,
  folderFile,
  twoSpellings,
} from './catalogue-layout';
import { readZip } from './catalogue-zip';
import type { ZipFile } from './catalogue-zip';
import { configPathProblem } from './template-files';
import { LOGO_MAX_BYTES } from './template-logo';
import type { NamedLogo } from './template-logo';

/**
 * `catalogue.zip`, the one file each `cg-templates` release publishes
 * (ADR-0072, amending ADR-0062's `catalogue.json`):
 *
 * ```
 * catalogue.json                { "format": 2, "templates": [ { "id": "ghost", "revision": "<commit>" } ] }
 * templates/ghost/template.yaml
 * templates/ghost/cloudgate.yaml
 * templates/ghost/docker-compose.yml
 * templates/ghost/files/…
 * templates/ghost/logo.svg
 * ```
 *
 * A template is its folder, file by file under the folder's own paths, so
 * the check reads exactly what an author wrote. The index names which
 * folders are templates and carries what a folder cannot: the revision.
 *
 * Format 3 (ADR-0099) moves the logo out: the index names each template's
 * logo by its sha256, size and type, the folder holds no `logo.svg` or
 * `logo.png`, and the install fetches it from its Logo address.
 *
 * The one JSON file holding every file's text was replaced because it does
 * not scale: at a few hundred templates, logos written as base64 push it
 * past its 10 MB cap, and a catalogue over the cap is refused, so new
 * templates would quietly stop reaching installs. Reading `cg-templates`
 * live from `main` was rejected in #1403 (ADR-0072 says why).
 *
 * `templates` is a list rather than a map keyed by id because a JSON map
 * cannot hold a key twice: `JSON.parse` keeps the last, so a duplicated id
 * would vanish before anything could refuse it.
 */

/**
 * The format whose folders hold their logos (ADR-0072): still read, so an
 * install upgraded past it serves its saved copy until its next check, and
 * the format a folder is checked as, logos and all (`checkFolders`).
 */
export const LOGOS_INSIDE_FORMAT = 2;

/**
 * The format whose index names each logo by its content and whose zip holds
 * none (ADR-0099): what `cloudgate template pack` publishes.
 */
export const LOGOS_NAMED_FORMAT = 3;

export { CATALOGUE_MAX_BYTES };

/** A file's content as the Template check reads it: text, or a PNG's bytes. */
export type CatalogueFileContent = string | { readonly base64: string };

/** One template, read out of the zip: its id, revision and folder. */
export interface CatalogueEntry {
  readonly id: string;
  /** The last catalogue commit that changed the folder. */
  readonly revision: string;
  /** Its logo as a format-3 index names it; absent in format 2, whose folder holds it. */
  readonly logo?: NamedLogo;
  /** By path inside the folder, `/`-separated. */
  readonly files: Readonly<Record<string, CatalogueFileContent>>;
}

const listed = {
  id: z.string(),
  revision: z.string().min(1, 'must not be empty'),
};

/**
 * A logo as the index names it. The sha256 and type are the only parts of
 * the address the backend fetches a logo from that come from the
 * catalogue, so they are held to exactly 64 lowercase hex digits and one of
 * two words: nothing a template author writes can reach the address.
 */
const namedLogo = z.strictObject({
  sha256: z
    .string()
    .regex(/^[0-9a-f]{64}$/, 'must be a sha256 in lowercase hex'),
  size: z.int().min(1).max(LOGO_MAX_BYTES),
  type: z.enum(['svg', 'png']),
});

const indexes = {
  [LOGOS_INSIDE_FORMAT]: z.strictObject({
    format: z.literal(LOGOS_INSIDE_FORMAT),
    templates: z.array(z.strictObject(listed)),
  }),
  [LOGOS_NAMED_FORMAT]: z.strictObject({
    format: z.literal(LOGOS_NAMED_FORMAT),
    templates: z.array(z.strictObject({ ...listed, logo: namedLogo })),
  }),
};

type Index =
  | z.infer<(typeof indexes)[typeof LOGOS_INSIDE_FORMAT]>
  | z.infer<(typeof indexes)[typeof LOGOS_NAMED_FORMAT]>;

export type CatalogueRead =
  | { readonly ok: true; readonly entries: readonly CatalogueEntry[] }
  | { readonly ok: false; readonly reason: string };

/**
 * The catalogue's templates, or the one reason the zip is refused as a
 * whole. Everything ADR-0072 lists is checked here, before any template is:
 * the zip's own safety, that it holds nothing but the files a template has,
 * that the index and the folders name the same templates, and every config
 * file's kind, text and size, and that its `template.yaml` lists it.
 *
 * What is left to the per-template check is what hides one template alone:
 * whether its files are a template this Cloudgate can offer.
 */
export function readCatalogueFile(bytes: Uint8Array): CatalogueRead {
  const refuse = (reason: string): CatalogueRead => ({
    ok: false,
    reason: `The catalogue ${reason}`,
  });
  if (bytes.byteLength > CATALOGUE_MAX_BYTES) {
    return refuse(
      `is ${megabytes(bytes.byteLength)} MB; a catalogue is at most ${megabytes(CATALOGUE_MAX_BYTES)} MB`,
    );
  }
  if (looksLikeJson(bytes)) {
    return refuse(
      'is a catalogue.json, the format before ADR-0072; this Cloudgate reads a catalogue.zip',
    );
  }
  // Every template folder the zip names, its folder entries included: the
  // reader returns files only, so a folder holding none would otherwise
  // pass unnamed by the index.
  const folderIds = new Set<string>();
  const zip = readZip(bytes, {
    maxEntries: CATALOGUE_MAX_ENTRIES,
    maxTotalBytes: CATALOGUE_UNPACKED_MAX_BYTES,
    fileCap: (path) => {
      const cap = fileCap(path);
      const rest = path.slice(TEMPLATES_FOLDER.length);
      if (typeof cap === 'number' && rest.includes('/')) {
        folderIds.add(rest.slice(0, rest.indexOf('/')));
      }
      return cap;
    },
  });
  if (!zip.ok) return refuse(zip.reason);

  const indexFile = zip.files.find((file) => file.path === CATALOGUE_INDEX);
  if (!indexFile) return refuse(`has no ${CATALOGUE_INDEX}`);
  const read = readIndex(indexFile.bytes);
  if (!read.ok) return refuse(read.reason);

  const folders = new Map<string, Record<string, CatalogueFileContent>>();
  for (const file of zip.files) {
    if (file.path === CATALOGUE_INDEX) continue;
    const rest = file.path.slice(TEMPLATES_FOLDER.length);
    const id = rest.slice(0, rest.indexOf('/'));
    const inFolder = rest.slice(id.length + 1);
    if (read.index.format === LOGOS_NAMED_FORMAT && isLogo(inFolder)) {
      return refuse(
        `holds ${file.path}, which a format-${LOGOS_NAMED_FORMAT} catalogue does not hold; its ${CATALOGUE_INDEX} names each logo`,
      );
    }
    const content = contentOf(file, inFolder);
    if (typeof content === 'object' && 'refused' in content) {
      return refuse(content.refused);
    }
    const folder = folders.get(id) ?? {};
    folder[inFolder] = content;
    folders.set(id, folder);
  }

  const named = new Set<string>();
  for (const { id } of read.index.templates) {
    if (named.has(id)) return refuse(`names the template ${id} twice`);
    named.add(id);
    if (!folders.has(id)) {
      return refuse(`names the template ${id}, which has no folder`);
    }
  }
  for (const id of folderIds) {
    if (!named.has(id)) {
      return refuse(
        `holds ${TEMPLATES_FOLDER}${id}/, which ${CATALOGUE_INDEX} does not name`,
      );
    }
  }
  for (const [id, files] of folders) {
    const both = twoSpellings(files);
    if (both) {
      const [a, b] = both.map((path) => `${TEMPLATES_FOLDER}${id}/${path}`);
      return refuse(
        `holds ${a} and ${b}, two spellings of one file; a template folder holds one`,
      );
    }
    const problem = configFilesProblem(files);
    if (problem) return refuse(`holds ${TEMPLATES_FOLDER}${id}/${problem}`);
  }

  const templates: readonly Omit<CatalogueEntry, 'files'>[] =
    read.index.templates;
  return {
    ok: true,
    entries: templates.map((template) => ({
      ...template,
      files: folders.get(template.id) ?? {},
    })),
  };
}

/** A logo at a template folder's root, which only format 2 holds. */
function isLogo(inFolder: string): boolean {
  return inFolder === 'logo.svg' || inFolder === 'logo.png';
}

function readIndex(
  bytes: Uint8Array,
): { ok: true; index: Index } | { ok: false; reason: string } {
  let document: unknown;
  try {
    document = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    );
  } catch {
    return { ok: false, reason: `has a ${CATALOGUE_INDEX} that is not JSON` };
  }
  const format =
    document !== null && typeof document === 'object' && 'format' in document
      ? document.format
      : undefined;
  const schema =
    format === LOGOS_INSIDE_FORMAT || format === LOGOS_NAMED_FORMAT
      ? indexes[format]
      : undefined;
  if (format !== undefined && !schema) {
    return {
      ok: false,
      reason: `is format ${JSON.stringify(format)}; this Cloudgate reads formats ${LOGOS_INSIDE_FORMAT} and ${LOGOS_NAMED_FORMAT}`,
    };
  }
  const result = (schema ?? indexes[LOGOS_INSIDE_FORMAT]).safeParse(document);
  if (!result.success) {
    const issue = result.error.issues[0];
    const at = issue.path.map(String).join('.');
    return {
      ok: false,
      reason: `has a ${CATALOGUE_INDEX} that is not a valid index${at ? ` at ${at}` : ''}: ${issue.message}`,
    };
  }
  return { ok: true, index: result.data };
}

/**
 * A file's content: a PNG logo as its bytes, everything else as UTF-8 text
 * with no NUL, or why the zip is refused. Text is required here rather than
 * in the per-template check because a binary where text belongs is not a
 * mistake in a template but a file that is not what its name says.
 */
function contentOf(
  file: ZipFile,
  inFolder: string,
): CatalogueFileContent | { refused: string } {
  if (inFolder === 'logo.png') {
    return { base64: Buffer.from(file.bytes).toString('base64') };
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(file.bytes);
  } catch {
    return { refused: `holds ${file.path}, which is not UTF-8 text` };
  }
  if (text.includes('\0')) {
    return { refused: `holds ${file.path}, which is not text: it has a NUL` };
  }
  return text;
}

/**
 * Why the folder's config files cannot ship, as the rest of a sentence
 * after the folder's path; null when they can. Every one must be listed in
 * its `template.yaml`, at a path the files rule accepts, and together they
 * are at most 1 MB.
 *
 * Only `files` is read from `template.yaml` here, leniently: one that cannot
 * be read is the per-template check's to explain, and here it lists nothing,
 * so a folder whose `template.yaml` is broken may ship no config file.
 */
function configFilesProblem(
  files: Readonly<Record<string, CatalogueFileContent>>,
): string | null {
  const templateYaml = folderFile(files, 'template');
  const found = templateYaml && 'path' in templateYaml ? templateYaml : null;
  const listed = listedFiles(found?.content);
  let total = 0;
  for (const [path, content] of Object.entries(files)) {
    if (!path.startsWith(CONFIG_FILES)) continue;
    const below = path.slice(CONFIG_FILES.length);
    if (!listed.has(below)) {
      return `${path}, which its ${found?.path ?? eitherSpelling('template')} does not list in files`;
    }
    const problem = configPathProblem(below);
    if (problem) return `${path}, whose path ${problem}`;
    total += Buffer.byteLength(content as string, 'utf8');
  }
  return total > TEMPLATE_CONFIG_FILES_MAX_BYTES
    ? `${CONFIG_FILES}, whose files come to ${megabytes(total)} MB; one template's config files are at most ${megabytes(TEMPLATE_CONFIG_FILES_MAX_BYTES)} MB`
    : null;
}

/** The paths `template.yaml`'s `files` lists; none when it cannot be read. */
function listedFiles(templateYaml: CatalogueFileContent | undefined) {
  const paths = new Set<string>();
  if (typeof templateYaml !== 'string') return paths;
  let document: unknown;
  try {
    document = parse(templateYaml, { logLevel: 'silent', maxAliasCount: 100 });
  } catch {
    return paths;
  }
  const files = (document as { files?: unknown } | null)?.files;
  if (!Array.isArray(files)) return paths;
  for (const file of files as unknown[]) {
    const path = (file as { path?: unknown } | null)?.path;
    if (typeof path === 'string') paths.add(path);
  }
  return paths;
}

/** A file whose first non-blank character opens a JSON object. */
function looksLikeJson(bytes: Uint8Array): boolean {
  for (const byte of bytes) {
    if (byte === 0x20 || byte === 0x09 || byte === 0x0a || byte === 0x0d) {
      continue;
    }
    return byte === 0x7b;
  }
  return false;
}

function megabytes(bytes: number): string {
  return String(Math.round((bytes / (1024 * 1024)) * 10) / 10);
}
