/**
 * The backend's Template check (`backend/src/templates/check`), bundled into
 * the CLI from its source so that `cloudgate template check` and an Instance
 * judge a template by one checker (spec #1356, "One checker, three callers"),
 * and `cloudgate template pack` builds the `catalogue.zip` with the same
 * builder the check is written against (ADR-0072, ADR-0099).
 *
 * The specifier is an alias, not a package: `build.mjs` and
 * `vitest.config.ts` both point it at that directory. It is declared here by
 * hand, and only as far as the CLI uses it, because this package cannot
 * type-check the backend's source: the backend is CommonJS, not strict, and
 * reaches Nest and Drizzle through the Project config parser. ADR-0046's
 * `api-schemas` route would mean moving that whole parser out of the backend,
 * which is its own decision. What keeps this declaration honest is
 * `test/template-check.test.ts`, which runs the real check through it.
 */
declare module 'cloudgate-template-check' {
  import type { InputRule } from 'cloudgate-template-setup';

  /**
   * A Template the check offers, as far as `template try` reads it: its
   * `template.yaml` fields and its compose part's files.
   */
  export interface Template {
    /** The folder name. */
    readonly id: string;
    /** The Config name of the compose entry, when the template has one. */
    readonly compose?: string;
    readonly inputs: Readonly<Record<string, InputRule>>;
    readonly domains: readonly {
      readonly service: string;
      readonly port: number;
      readonly path: string;
    }[];
    readonly files: readonly {
      readonly path: string;
      /** The entry it belongs to; the compose entry when absent. */
      readonly entry?: string;
      readonly mount?: string;
    }[];
    /** `docker-compose.yml` as written; null when there is no compose part. */
    readonly composeFile: string | null;
    /** The files under `files/`, by their path below it. */
    readonly configFiles: Readonly<Record<string, string>>;
  }

  export type CatalogueCheck =
    | {
        readonly ok: true;
        readonly offered: readonly Template[];
        readonly hidden: readonly {
          readonly id: string;
          readonly reason: string;
        }[];
      }
    | { readonly ok: false; readonly reason: string };

  /**
   * The verdict on a `catalogue.zip`'s bytes: the zip refused whole (a
   * legacy `catalogue.json`, an unsafe zip, or one holding a file no template
   * has), or each template offered or hidden with its reason.
   */
  export function checkCatalogue(
    bytes: Uint8Array,
    instance: { readonly cloudgateVersion: string },
  ): CatalogueCheck;

  /** One template folder to publish: its id (the folder name) and files. */
  export interface CatalogueFolder {
    readonly id: string;
    /** The catalogue commit it is published at. */
    readonly revision: string;
    /** By `/`-separated path inside the folder. */
    readonly files: Readonly<Record<string, Uint8Array>>;
  }

  /**
   * The Template check's answer on `folders`, read as the zip they make,
   * logos inside: what `template check <folder>` prints, and what
   * `template pack` requires before it writes anything.
   */
  export function checkFolders(
    folders: readonly CatalogueFolder[],
    instance: { readonly cloudgateVersion: string },
  ): CatalogueCheck;

  /** A logo published beside the catalogue, named by its content. */
  export interface PublishedLogo {
    /** `<sha256>.svg` or `<sha256>.png`. */
    readonly name: string;
    readonly bytes: Uint8Array;
  }

  /**
   * The format-3 `catalogue.zip` holding `folders` (ADR-0099), naming each
   * logo by its sha256, size and type and holding none, and each distinct
   * logo once. The website's files and the test values are left out; every
   * other file is kept. Throws on a folder without exactly one logo, which
   * `checkFolders` hides first.
   */
  export function encodeCatalogue(folders: readonly CatalogueFolder[]): {
    readonly zip: Uint8Array;
    readonly logos: readonly PublishedLogo[];
  };

  /**
   * Whether a path inside a template folder is one a folder may hold and a
   * catalogue leaves out: the website's (`index.md`, `screenshots/…`) and
   * `test-values.yaml` or `test-values.yml`.
   */
  export function isLeftOutOfCatalogue(pathInFolder: string): boolean;

  /** A template folder's YAML files that may end `.yaml` or `.yml` (ADR-0090). */
  export type FolderYaml =
    'template' | 'cloudgate' | 'docker-compose' | 'test-values';

  /** `name`'s two spellings, `.yaml` first. */
  export function spellingsOf(name: FolderYaml): readonly [string, string];

  /**
   * The file `name` in a folder's `files` (by path inside the folder), under
   * whichever spelling it has: null when it has neither, and the two paths
   * when it has both, which a folder may not (ADR-0090).
   */
  export function folderFile<T>(
    files: Readonly<Record<string, T>>,
    name: FolderYaml,
  ):
    | { readonly path: string; readonly content: T }
    | { readonly both: readonly [string, string] }
    | null;
}

/**
 * The version of the Cloudgate whose check is bundled (`backend/package.json`),
 * stamped in by `build.mjs` and `vitest.config.ts`. A template needing a newer
 * Cloudgate is hidden by this check, as it would be by that Instance.
 */
declare const __CLOUDGATE_CHECK_VERSION__: string;
