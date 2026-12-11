import { checkFolders, encodeCatalogue } from '../../../src/templates/check';
import { readZip } from '../../../src/templates/check/catalogue-zip';

import { ghost, INSTANCE, png, SQUARE_SVG } from './catalogue.fixture';
import type { Folder } from './catalogue.fixture';

/**
 * Building a catalogue from template folders: the format-3 zip and logos
 * `encodeCatalogue` publishes (ADR-0099), and `checkFolders`, the check
 * `template check` and `template pack` run on a folder, logos inside.
 */

const MB = 1024 * 1024;

/** A folder's files as `template pack` reads them from disk: bytes. */
const bytesOf = (folder: Folder) =>
  Object.fromEntries(
    Object.entries(folder.files).map(([path, content]) => [
      path,
      typeof content === 'string'
        ? Buffer.from(content, 'utf8')
        : Buffer.from(content.base64, 'base64'),
    ]),
  );

/** A zip's files by path, read with no limit worth meeting. */
function unzipped(zip: Uint8Array): Record<string, Buffer> {
  const read = readZip(zip, {
    maxEntries: 1000,
    maxTotalBytes: 10 * MB,
    fileCap: () => MB,
  });
  if (!read.ok) throw new Error(read.reason);
  return Object.fromEntries(
    read.files.map(({ path, bytes }) => [path, Buffer.from(bytes)]),
  );
}

describe('encodeCatalogue', () => {
  /** sha256 of the fixtures' logos, worked out with `sha256sum`. */
  const SQUARE_SVG_SHA256 =
    '6709d14b3fb75e05478113ae5cf98234c578af8266ca37a156d1331eb1473ed6';
  const PNG_8_SHA256 =
    '3d56ef6ee7ad4d4d23126b9d5661b15cd85b5c64de914e1b228be4af739ccddb';

  const folders = [
    { ...ghost({ id: 'ghost' }), revision: 'aaa' },
    {
      ...ghost({
        id: 'blog',
        files: { 'logo.svg': null, 'logo.png': png(8, 8) },
      }),
      revision: 'bbb',
    },
    { ...ghost({ id: 'mirror' }), revision: 'ccc' },
  ].map(({ id, revision, files }) => ({
    id,
    revision,
    files: bytesOf({ id, files }),
  }));

  it('writes format 3, naming each logo by its sha256, size and type and holding none', () => {
    const files = unzipped(encodeCatalogue(folders).zip);

    expect(JSON.parse(files['catalogue.json'].toString('utf8'))).toEqual({
      format: 3,
      templates: [
        {
          id: 'ghost',
          revision: 'aaa',
          logo: { sha256: SQUARE_SVG_SHA256, size: 98, type: 'svg' },
        },
        {
          id: 'blog',
          revision: 'bbb',
          logo: { sha256: PNG_8_SHA256, size: 33, type: 'png' },
        },
        {
          id: 'mirror',
          revision: 'ccc',
          logo: { sha256: SQUARE_SVG_SHA256, size: 98, type: 'svg' },
        },
      ],
    });
    expect(
      Object.keys(files).filter((path) => path.includes('/logo.')),
    ).toEqual([]);
    expect(files['templates/blog/cloudgate.yaml'].toString('utf8')).toBe(
      ghost().files['cloudgate.yaml'],
    );
  });

  it('gives each distinct logo once, named <sha256>.<svg|png>', () => {
    const { logos } = encodeCatalogue(folders);

    expect(logos.map(({ name, bytes }) => [name, Buffer.from(bytes)])).toEqual([
      [`${SQUARE_SVG_SHA256}.svg`, Buffer.from(SQUARE_SVG)],
      [`${PNG_8_SHA256}.png`, Buffer.from(png(8, 8).base64, 'base64')],
    ]);
  });

  it('refuses a folder holding no logo or both, which checkFolders hides first', () => {
    const both = {
      id: 'ghost',
      revision: 'r',
      files: bytesOf(ghost({ files: { 'logo.png': png(8, 8) } })),
    };

    expect(() => encodeCatalogue([both])).toThrow(
      'ghost holds both logo.svg and logo.png',
    );
  });

  it("leaves the website's files and the test values out", () => {
    const files = unzipped(
      encodeCatalogue([
        {
          id: 'ghost',
          revision: 'r',
          files: {
            ...bytesOf(ghost()),
            'index.md': Buffer.from('# Ghost'),
            'screenshots/home.png': Buffer.from(png(4, 4).base64, 'base64'),
            'test-values.yaml': Buffer.from('LICENCE: ABCD-1234\n'),
            'test-values.yml': Buffer.from('LICENCE: ABCD-1234\n'),
          },
        },
      ]).zip,
    );

    expect(Object.keys(files).sort()).toEqual([
      'catalogue.json',
      'templates/ghost/cloudgate.yaml',
      'templates/ghost/docker-compose.yml',
      'templates/ghost/files/config.production.json',
      'templates/ghost/template.yaml',
    ]);
  });
});

describe('checkFolders', () => {
  it('checks folders as the format-2 zip they make, logos inside', () => {
    const result = checkFolders(
      [
        { id: 'ghost', revision: 'aaa', files: bytesOf(ghost()) },
        {
          id: 'blog',
          revision: 'bbb',
          files: bytesOf(
            ghost({ files: { 'logo.svg': null, 'logo.png': png(8, 4) } }),
          ),
        },
      ],
      INSTANCE,
    );

    expect(
      result.ok && result.offered.map(({ id, revision }) => [id, revision]),
    ).toEqual([['ghost', 'aaa']]);
    expect(result.ok && result.hidden).toEqual([
      { id: 'blog', reason: 'logo.png is 8×4; a logo must be square' },
    ]);
  });

  it("leaves the website's files and the test values out", () => {
    const result = checkFolders(
      [
        {
          id: 'ghost',
          revision: 'r',
          files: {
            ...bytesOf(ghost()),
            'index.md': Buffer.from('# Ghost'),
            'screenshots/home.png': Buffer.from(png(4, 4).base64, 'base64'),
            'test-values.yaml': Buffer.from('LICENCE: ABCD-1234\n'),
            'test-values.yml': Buffer.from('LICENCE: ABCD-1234\n'),
          },
        },
      ],
      INSTANCE,
    );

    expect(result.ok && result.offered.map(({ id }) => id)).toEqual(['ghost']);
  });

  it('keeps any other stray file, so the check names it', () => {
    const result = checkFolders(
      [
        {
          id: 'ghost',
          revision: 'r',
          files: {
            ...bytesOf(ghost()),
            'compose.yaml': Buffer.from('services: {}\n'),
          },
        },
      ],
      INSTANCE,
    );

    expect(!result.ok && result.reason).toBe(
      'The catalogue holds templates/ghost/compose.yaml, a second compose file; a template has at most one, docker-compose.yaml or docker-compose.yml',
    );
  });
});
