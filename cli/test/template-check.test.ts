import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, inflateRawSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import { run } from '../src/run.js';

/**
 * `cloudgate template check` and `template pack` are thin doors onto the
 * backend's Template check and catalogue builder: they read a folder or a
 * catalogue.zip, hand it to that code, print the answer and exit by it. The
 * check's own rules are tested where they live
 * (`backend/test/templates/check/`); this proves the commands reach that
 * same code, by reasons only it gives, and exit 0 or 1 by its answer.
 */
function check(path: string) {
  return cloudgate('template', 'check', path);
}

async function cloudgate(...argv: string[]) {
  const out = { stdout: '', stderr: '' };
  const code = await run({
    argv,
    env: {},
    cwd: tmpdir(),
    stdinIsTTY: false,
    stdoutIsTTY: false,
    stderrIsTTY: false,
    stdout: (text) => (out.stdout += text),
    stderr: (text) => (out.stderr += text),
    fetch: () => Promise.reject(new Error('the check makes no request')),
    prompter: {
      ask: () => Promise.reject(new Error('never asked')),
    } as never,
    now: () => new Date('2026-11-10T12:00:00Z'),
  });
  return { code, ...out };
}

/** A template folder named `id`, needing Cloudgate `needs`. */
function templateFolder(parent: string, id: string, needs = '0.1.0'): string {
  const folder = join(parent, id);
  mkdirSync(folder, { recursive: true });
  writeFileSync(
    join(folder, 'template.yaml'),
    `name: Uptime Kuma\ndescription: Monitoring.\ntags: [monitoring]\ncloudgate: ${needs}\n`,
  );
  writeFileSync(
    join(folder, 'cloudgate.yaml'),
    'version: 1\nservices:\n  app:\n    kind: web\n    source: { image: "louislam/uptime-kuma:1.23" }\n',
  );
  writeFileSync(
    join(folder, 'logo.svg'),
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"></svg>',
  );
  return folder;
}

describe('template check', () => {
  it('exits 0 when the check offers every template in the folder', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));

    const result = await check(templateFolder(parent, 'uptime-kuma'));

    expect(result.code).toBe(0);
    expect(result.stdout).toBe('✓ uptime-kuma\n');
  });

  it("exits 1 with the check's own reason when it hides one", async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    templateFolder(parent, 'uptime-kuma');
    templateFolder(parent, 'future', '999.0.0');

    const result = await check(parent);

    expect(result.code).toBe(1);
    expect(result.stdout).toMatch(
      /^✓ uptime-kuma\n✗ future: needs Cloudgate 999\.0\.0 or newer; this is \d+\.\d+\.\d+\S*\n$/,
    );
  });

  it("passes a folder holding the website's index.md and screenshots", async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const folder = templateFolder(parent, 'uptime-kuma');
    writeFileSync(join(folder, 'index.md'), '# Uptime Kuma\n');
    mkdirSync(join(folder, 'screenshots'));
    writeFileSync(join(folder, 'screenshots', 'shot.png'), PNG_SIGNATURE);

    const result = await check(folder);

    expect(result.code).toBe(0);
    expect(result.stdout).toBe('✓ uptime-kuma\n');
  });

  it('passes a folder holding the test-values.yaml that template try reads', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const folder = templateFolder(parent, 'uptime-kuma');
    writeFileSync(join(folder, 'test-values.yaml'), 'LICENCE: ABCD-1234\n');

    const result = await check(folder);

    expect(result.code).toBe(0);
    expect(result.stdout).toBe('✓ uptime-kuma\n');
  });

  it('passes a template that signs in with only a password, on a Domain and path it names (#140)', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const folder = templateFolder(parent, 'sftpgo');
    writeFileSync(
      join(folder, 'template.yaml'),
      `name: SFTPGo
description: File transfer.
tags: [files]
cloudgate: 0.1.0
compose: app
inputs:
  ADMIN_PASSWORD: { generate: password }
domains:
  - { service: web, port: 8080 }
signIn:
  password: ADMIN_PASSWORD
  path: /web/admin
  domain: web
`,
    );
    writeFileSync(
      join(folder, 'cloudgate.yaml'),
      'version: 1\nservices:\n  app: { kind: compose, managed: console }\n',
    );
    writeFileSync(
      join(folder, 'docker-compose.yml'),
      'services:\n  web:\n    image: drakkan/sftpgo:v2.6\n    environment:\n      SFTPGO_DEFAULT_ADMIN_PASSWORD: ${ADMIN_PASSWORD}\n',
    );

    const result = await check(folder);

    expect(result.stdout).toBe('✓ sftpgo\n');
    expect(result.code).toBe(0);
  });

  describe('spellings (ADR-0090)', () => {
    /** A compose template folder spelling its YAML files the other way. */
    function spelledYml(parent: string, id: string): string {
      const folder = join(parent, id);
      mkdirSync(folder, { recursive: true });
      writeFileSync(
        join(folder, 'template.yml'),
        'name: Ghost\ndescription: A blog.\ntags: [blog]\ncloudgate: 0.1.0\ncompose: app\ndomains:\n  - { service: ghost, port: 2368 }\n',
      );
      writeFileSync(
        join(folder, 'cloudgate.yml'),
        'version: 1\nservices:\n  app: { kind: compose, managed: console }\n',
      );
      writeFileSync(
        join(folder, 'docker-compose.yaml'),
        'services:\n  ghost:\n    image: ghost:5.96.0\n',
      );
      writeFileSync(join(folder, 'test-values.yml'), '{}\n');
      writeFileSync(
        join(folder, 'logo.svg'),
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"></svg>',
      );
      return folder;
    }

    it('passes a template folder spelling template.yml, cloudgate.yml, docker-compose.yaml and test-values.yml', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const folder = spelledYml(parent, 'ghost');

      expect(await check(folder)).toMatchObject({
        code: 0,
        stdout: '✓ ghost\n',
      });
      expect(await check(parent)).toMatchObject({
        code: 0,
        stdout: '✓ ghost\n',
      });
    });

    it('refuses a folder holding both spellings of one file, naming both', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const folder = templateFolder(parent, 'uptime-kuma');
      writeFileSync(join(folder, 'cloudgate.yml'), 'version: 1\n');

      const result = await check(folder);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        'templates/uptime-kuma/cloudgate.yaml and templates/uptime-kuma/cloudgate.yml',
      );
    });

    it('refuses a folder holding test-values.yaml and test-values.yml, naming both', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const folder = templateFolder(parent, 'uptime-kuma');
      writeFileSync(join(folder, 'test-values.yaml'), '{}\n');
      writeFileSync(join(folder, 'test-values.yml'), '{}\n');

      const result = await check(folder);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        'uptime-kuma holds both test-values.yaml and test-values.yml',
      );
    });

    it('still refuses any other spelling', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const folder = templateFolder(parent, 'uptime-kuma');
      writeFileSync(
        join(folder, 'Template.yaml'),
        readFileSync(join(folder, 'template.yaml')),
      );
      rmSync(join(folder, 'template.yaml'));

      const result = await check(parent);

      expect(result.code).toBe(1);
      expect(result.stderr).toContain('templates/uptime-kuma/Template.yaml');
    });
  });

  describe('logos', () => {
    /** uptime-kuma's folder with `logo.svg` replaced by `files`. */
    function withLogo(files: Record<string, string | Uint8Array>): string {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const folder = templateFolder(parent, 'uptime-kuma');
      rmSync(join(folder, 'logo.svg'));
      for (const [name, content] of Object.entries(files)) {
        writeFileSync(join(folder, name), content);
      }
      return folder;
    }

    it.each([
      [
        'not square',
        {
          'logo.svg':
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 4"></svg>',
        },
        'logo.svg is 8×4; a logo must be square',
      ],
      [
        'not a PNG though named one',
        { 'logo.png': 'not a png' },
        'logo.png is not a PNG image',
      ],
      [
        'both SVG and PNG',
        { 'logo.svg': SVG_16, 'logo.png': PNG_8 },
        'has both logo.svg and logo.png; logo.png is only for a template with no SVG',
      ],
    ])('hides a template whose logo is %s', async (_, files, reason) => {
      const result = await check(withLogo(files));

      expect(result.code).toBe(1);
      expect(result.stdout).toBe(`✗ uptime-kuma: ${reason}\n`);
    });

    it('refuses the whole folder over a logo over 100 KB', async () => {
      const result = await check(
        withLogo({
          'logo.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><!--${'x'.repeat(101 * 1024)}--></svg>`,
        }),
      );

      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        'The catalogue holds templates/uptime-kuma/logo.svg, which is larger than 100 KB',
      );
    });

    it('refuses the whole folder over a logo that is neither SVG nor PNG', async () => {
      const result = await check(withLogo({ 'logo.jpg': 'jpeg' }));

      expect(result.code).toBe(1);
      expect(result.stderr).toContain(
        'The catalogue holds templates/uptime-kuma/logo.jpg, which is not a file a template holds',
      );
    });
  });

  it("refuses the whole folder over a stray file at a template's root", async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    templateFolder(parent, 'uptime-kuma');
    writeFileSync(join(templateFolder(parent, 'ghost'), 'notes.txt'), 'todo');

    const result = await check(parent);

    expect(result.code).toBe(1);
    // Refused whole: not even the sound template is printed.
    expect(result.stdout).toBe('');
    expect(result.stderr).toContain(
      'The catalogue holds templates/ghost/notes.txt, which is not a file a template holds',
    );
  });

  it('refuses the whole folder over a script under files/, even one template.yaml lists', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const folder = templateFolder(parent, 'uptime-kuma');
    writeFileSync(
      join(folder, 'template.yaml'),
      `${readFileSync(join(folder, 'template.yaml'), 'utf8')}files:\n  - path: run.sh\n`,
    );
    mkdirSync(join(folder, 'files'));
    writeFileSync(join(folder, 'files', 'run.sh'), 'echo hi\n');

    const result = await check(folder);

    expect(result.code).toBe(1);
    expect(result.stderr).toContain(
      'The catalogue holds templates/uptime-kuma/files/run.sh, which is not a kind of config file',
    );
  });

  it('refuses a catalogue.json, naming catalogue.zip', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const file = join(parent, 'catalogue.json');
    writeFileSync(file, JSON.stringify({ format: 1, templates: {} }));

    const result = await check(file);

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('this Cloudgate reads a catalogue.zip');
  });

  it('checks a catalogue.zip like the folder it was built from', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const file = join(parent, 'catalogue.zip');
    writeFileSync(
      file,
      formatTwoZip(
        ['uptime-kuma', 'future'].map((id) => ({
          id,
          files: filesOf(
            templateFolder(parent, id, id === 'future' ? '999.0.0' : '0.1.0'),
          ),
        })),
      ),
    );

    const fromZip = await check(file);
    const fromFolder = await check(parent);

    expect(fromZip.code).toBe(1);
    expect(fromZip.stdout).toMatch(
      /^✓ uptime-kuma\n✗ future: needs Cloudgate 999\.0\.0/,
    );
    expect(fromZip).toEqual(fromFolder);
  });
});

describe('template pack', () => {
  describe('format 3 (ADR-0099)', () => {
    it("writes each template's logo into catalogue.json by its sha256, size and type, and no logo into the zip", async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const templates = join(parent, 'templates');
      templateFolder(templates, 'uptime-kuma');
      writeFileSync(
        join(templateFolder(templates, 'ghost'), 'logo.svg'),
        SVG_16,
      );
      const blog = templateFolder(templates, 'blog');
      rmSync(join(blog, 'logo.svg'));
      writeFileSync(join(blog, 'logo.png'), PNG_8);
      const zip = join(parent, 'catalogue.zip');

      const packed = await cloudgate(
        'template',
        'pack',
        templates,
        zip,
        '--revision',
        'abc123',
      );

      expect(packed.code).toBe(0);
      const entries = zipEntries(readFileSync(zip));
      expect(JSON.parse(entries['catalogue.json'].toString('utf8'))).toEqual({
        format: 3,
        templates: [
          {
            id: 'blog',
            revision: 'abc123',
            logo: { sha256: PNG_8_SHA256, size: 33, type: 'png' },
          },
          {
            id: 'ghost',
            revision: 'abc123',
            logo: { sha256: SVG_16_SHA256, size: 66, type: 'svg' },
          },
          {
            id: 'uptime-kuma',
            revision: 'abc123',
            logo: { sha256: SVG_8_SHA256, size: 64, type: 'svg' },
          },
        ],
      });
      expect(
        Object.keys(entries).filter((path) => /\/logo\.(svg|png)$/.test(path)),
      ).toEqual([]);
      expect(Object.keys(entries)).toContain(
        'templates/uptime-kuma/template.yaml',
      );
    });

    it('writes each distinct logo once beside the zip, as logos/<sha256>.<svg|png>', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const templates = join(parent, 'templates');
      // uptime-kuma and kuma-mirror share one logo.
      templateFolder(templates, 'uptime-kuma');
      templateFolder(templates, 'kuma-mirror');
      writeFileSync(
        join(templateFolder(templates, 'ghost'), 'logo.svg'),
        SVG_16,
      );
      const blog = templateFolder(templates, 'blog');
      rmSync(join(blog, 'logo.svg'));
      writeFileSync(join(blog, 'logo.png'), PNG_8);
      const out = join(parent, 'site');
      mkdirSync(out);
      const zip = join(out, 'catalogue.zip');

      const packed = await cloudgate('template', 'pack', templates, zip);

      expect(packed.code).toBe(0);
      const logos = join(out, 'logos');
      expect(readdirSync(logos).sort()).toEqual([
        `${PNG_8_SHA256}.png`,
        `${SVG_8_SHA256}.svg`,
        `${SVG_16_SHA256}.svg`,
      ]);
      expect(readFileSync(join(logos, `${PNG_8_SHA256}.png`))).toEqual(
        Buffer.from(PNG_8),
      );
      expect(readFileSync(join(logos, `${SVG_16_SHA256}.svg`), 'utf8')).toBe(
        SVG_16,
      );
    });

    it('writes no logos folder when a template is hidden', async () => {
      const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
      const templates = join(parent, 'templates');
      templateFolder(templates, 'uptime-kuma');
      templateFolder(templates, 'future', '999.0.0');
      const zip = join(parent, 'catalogue.zip');

      const result = await cloudgate('template', 'pack', templates, zip);

      expect(result.code).toBe(1);
      expect(existsSync(zip)).toBe(false);
      expect(existsSync(join(parent, 'logos'))).toBe(false);
    });
  });

  it('writes a catalogue.zip of the templates template check offers', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const templates = join(parent, 'templates');
    templateFolder(templates, 'uptime-kuma');
    const ghost = templateFolder(templates, 'ghost');
    writeFileSync(join(ghost, 'index.md'), '# Ghost\n');
    const zip = join(parent, 'catalogue.zip');

    const packed = await cloudgate(
      'template',
      'pack',
      templates,
      zip,
      '--revision',
      'abc123',
    );
    const checked = await check(templates);

    expect(packed.code).toBe(0);
    expect(packed.stdout).toBe('✓ ghost\n✓ uptime-kuma\n');
    expect(packed.stderr).toContain(`Packed 2 templates into ${zip}`);
    expect(checked).toMatchObject({
      code: 0,
      stdout: '✓ ghost\n✓ uptime-kuma\n',
    });
    // The website's file stayed in the repository, out of the zip.
    expect(Object.keys(zipEntries(readFileSync(zip)))).toEqual([
      'catalogue.json',
      'templates/ghost/cloudgate.yaml',
      'templates/ghost/template.yaml',
      'templates/uptime-kuma/cloudgate.yaml',
      'templates/uptime-kuma/template.yaml',
    ]);
  });

  it('leaves the test-values.yaml that template try reads out of the zip', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const templates = join(parent, 'templates');
    const ghost = templateFolder(templates, 'ghost');
    writeFileSync(join(ghost, 'test-values.yaml'), 'LICENCE: ABCD-1234\n');
    const zip = join(parent, 'catalogue.zip');

    const packed = await cloudgate(
      'template',
      'pack',
      templates,
      zip,
      '--revision',
      'abc123',
    );

    expect(packed.code).toBe(0);
    expect(packed.stdout).toBe('✓ ghost\n');
    // A zip's names are never compressed.
    expect(readFileSync(zip).includes('test-values.yaml')).toBe(false);
  });

  it('packs a folder spelled template.yml and cloudgate.yml, leaving test-values.yml out', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const templates = join(parent, 'templates');
    const ghost = templateFolder(templates, 'ghost');
    for (const name of ['template', 'cloudgate']) {
      writeFileSync(
        join(ghost, `${name}.yml`),
        readFileSync(join(ghost, `${name}.yaml`)),
      );
      rmSync(join(ghost, `${name}.yaml`));
    }
    writeFileSync(join(ghost, 'test-values.yml'), 'LICENCE: ABCD-1234\n');
    const zip = join(parent, 'catalogue.zip');

    const packed = await cloudgate('template', 'pack', templates, zip);

    expect(packed.code).toBe(0);
    expect(packed.stdout).toBe('✓ ghost\n');
    // A zip's names are never compressed.
    expect(readFileSync(zip).includes('templates/ghost/template.yml')).toBe(
      true,
    );
    expect(readFileSync(zip).includes('test-values.yml')).toBe(false);
  });

  it('refuses and writes nothing when a template is hidden', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const templates = join(parent, 'templates');
    templateFolder(templates, 'uptime-kuma');
    templateFolder(templates, 'future', '999.0.0');
    const zip = join(parent, 'catalogue.zip');

    const result = await cloudgate('template', 'pack', templates, zip);

    expect(result.code).toBe(1);
    expect(result.stdout).toMatch(/✗ future: needs Cloudgate 999\.0\.0/);
    expect(result.stderr).toContain(`${zip} was not written`);
    expect(existsSync(zip)).toBe(false);
  });

  it('refuses and writes nothing when the folder holds a stray file', async () => {
    const parent = mkdtempSync(join(tmpdir(), 'cloudgate-templates-'));
    const folder = templateFolder(parent, 'uptime-kuma');
    writeFileSync(join(folder, 'notes.txt'), 'todo');
    const zip = join(parent, 'catalogue.zip');

    const result = await cloudgate('template', 'pack', folder, zip);

    expect(result.code).toBe(1);
    expect(result.stderr).toContain('templates/uptime-kuma/notes.txt');
    expect(existsSync(zip)).toBe(false);
  });
});

/** A square SVG logo other than {@link templateFolder}'s 8×8 one. */
const SVG_16 =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"></svg>';

/** An 8×8 PNG's signature and IHDR chunk, all the check reads of one. */
const PNG_8 = Uint8Array.from([
  137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 8, 0,
  0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0,
]);

/** The logos' sha256, worked out once with `sha256sum`, not by the code under test. */
const SVG_8_SHA256 =
  '62570159d876ad3c4559a8bb58739c227ef0169cc53cecd9a10bb065413710d9';
const SVG_16_SHA256 =
  '7f98e14382f2fa116681cc55ac38a63c467ccfc99c7b67c7a1d78ec2b89b3ea9';
const PNG_8_SHA256 =
  '3d56ef6ee7ad4d4d23126b9d5661b15cd85b5c64de914e1b228be4af739ccddb';

/**
 * A zip's files by path, read from its central directory with `node:zlib`:
 * the test's own reader, so the packed zip is not read back by the code
 * that wrote it.
 */
function zipEntries(zip: Buffer): Record<string, Buffer> {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const files: Record<string, Buffer> = {};
  for (let index = 0; index < count; index++) {
    const method = zip.readUInt16LE(at + 10);
    const packedSize = zip.readUInt32LE(at + 20);
    const nameLength = zip.readUInt16LE(at + 28);
    const extraLength = zip.readUInt16LE(at + 30);
    const commentLength = zip.readUInt16LE(at + 32);
    const local = zip.readUInt32LE(at + 42);
    const name = zip.toString('utf8', at + 46, at + 46 + nameLength);
    const start =
      local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const packed = zip.subarray(start, start + packedSize);
    files[name] = method === 0 ? Buffer.from(packed) : inflateRawSync(packed);
    at += 46 + nameLength + extraLength + commentLength;
  }
  return files;
}

/**
 * A format-2 `catalogue.zip` (ADR-0072) of `folders`, logos inside, every
 * entry stored: the test's own writer, since `template pack` publishes
 * format 3, logos beside the zip, and a format-2 zip holds them inside.
 */
function formatTwoZip(
  folders: readonly { id: string; files: Record<string, Uint8Array> }[],
): Buffer {
  const entries: [string, Buffer][] = [
    [
      'catalogue.json',
      Buffer.from(
        JSON.stringify({
          format: 2,
          templates: folders.map(({ id }) => ({ id, revision: 'abc123' })),
        }),
      ),
    ],
    ...folders.flatMap(({ id, files }) =>
      Object.entries(files).map(([path, bytes]): [string, Buffer] => [
        `templates/${id}/${path}`,
        Buffer.from(bytes),
      ]),
    ),
  ];
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [path, bytes] of entries) {
    const name = Buffer.from(path, 'utf8');
    const crc = crc32(bytes);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(bytes.byteLength, 18);
    local.writeUInt32LE(bytes.byteLength, 22);
    local.writeUInt16LE(name.byteLength, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(bytes.byteLength, 20);
    central.writeUInt32LE(bytes.byteLength, 24);
    central.writeUInt16LE(name.byteLength, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, bytes);
    centrals.push(central, name);
    offset += 30 + name.byteLength + bytes.byteLength;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.byteLength, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** The first bytes of every PNG; enough for a screenshot nobody reads. */
const PNG_SIGNATURE = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]);

/** A template folder's files, by their path inside it (no subfolders). */
function filesOf(folder: string): Record<string, Uint8Array> {
  return Object.fromEntries(
    readdirSync(folder).map((name) => [name, readFileSync(join(folder, name))]),
  );
}
