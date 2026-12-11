import request from 'supertest';
import { App } from 'supertest/types';
import { templateLogo } from '../../src/db/schema';
import { FETCH_CLIENT } from '../../src/git-providers/fetch.provider';
import { RemoteExecService } from '../../src/remote/remote-exec.service';
import { createTestApp, TestAppContext } from '../utils/test-app';
import {
  CatalogueHost,
  catalogueFile,
  LOGOS,
  namedLogoCatalogueFile,
  SQUARE_SVG,
  SQUARE_SVG_SHA256,
  webTemplate,
} from './catalogue-host.fixture';
import { png } from './check/catalogue.fixture';

jest.setTimeout(120_000);

/**
 * A format-3 catalogue's logos (ADR-0099), on the official catalogue and so
 * the official Logo address: the backend fetches each logo itself from
 * `<Logo address><sha256>.<svg|png>`, keeps it only when it is the logo the
 * index named, and serves it at the same logo route as a format-2 copy's.
 * A logo it cannot get is the generic icon, and that logo is not asked for
 * again for ten minutes.
 *
 * Both catalogue settings are cleared at module scope, before
 * `createTestApp` requires `AppModule`, because `ConfigModule.forRoot` snapshots
 * `process.env` on that first import; restored in `afterAll`.
 *
 * A failed fetch is held in memory for ten minutes across this file's tests,
 * so each test that makes one names a logo of its own ({@link hash}).
 */
const urlBefore = process.env.CLOUDGATE_TEMPLATES_URL;
const oldUrlBefore = process.env.CLOUDGATE_TEMPLATES_BASE_URL;
const logosUrlBefore = process.env.CLOUDGATE_TEMPLATES_LOGOS_URL;
delete process.env.CLOUDGATE_TEMPLATES_URL;
delete process.env.CLOUDGATE_TEMPLATES_BASE_URL;
delete process.env.CLOUDGATE_TEMPLATES_LOGOS_URL;

const owner = {
  name: 'Grace Hopper',
  email: 'grace@example.com',
  password: 'super-secret-password',
};

const MINUTE = 60 * 1000;
const KB = 1024;

/** A distinct sha256-shaped name, for a logo that is never served right. */
const hash = (n: number) => n.toString(16).padStart(2, '0').repeat(32);

/** {@link SQUARE_SVG} as a format-3 index names it. */
const SQUARE_SVG_LOGO = {
  sha256: SQUARE_SVG_SHA256,
  size: 98,
  type: 'svg',
} as const;

/** `png(64, 64)`'s 33 bytes and their sha256, from `hashlib` (§1.7). */
const PNG_64 = png(64, 64);
const PNG_64_SHA256 =
  'dfd94ec40f54b3d6e1a0619f6cdf3928f1cbcb615d9b1229ec8863f9e628ed03';

describe('Template logos fetched from the Logo address (e2e)', () => {
  let ctx: TestAppContext;
  let server: App;
  let cookie: string[];
  const host = new CatalogueHost();

  beforeAll(async () => {
    ctx = await createTestApp({
      overrideProviders: [
        { provide: FETCH_CLIENT, useValue: host.fetch },
        {
          provide: RemoteExecService,
          useValue: { execAsync: jest.fn(), execAsyncRemote: jest.fn() },
        },
      ],
    });
    server = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx.teardown();
    if (urlBefore !== undefined)
      process.env.CLOUDGATE_TEMPLATES_URL = urlBefore;
    if (oldUrlBefore !== undefined)
      process.env.CLOUDGATE_TEMPLATES_BASE_URL = oldUrlBefore;
    if (logosUrlBefore !== undefined)
      process.env.CLOUDGATE_TEMPLATES_LOGOS_URL = logosUrlBefore;
  });

  beforeEach(async () => {
    await ctx.resetDb();
    host.reset();
    const res = await request(server)
      .post('/api/auth/sign-up/email')
      .send(owner);
    expect(res.status).toBe(200);
    cookie = res.headers['set-cookie'] as unknown as string[];
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  const logo = (id = 'uptime-kuma') =>
    request(server)
      .get(`/templates/${id}/logo`)
      .set('Cookie', cookie)
      .buffer(true);

  /** The official catalogue holding Uptime Kuma, its logo named as given. */
  function catalogueNaming(named: {
    sha256: string;
    size: number;
    type: 'svg' | 'png';
  }) {
    host.served = {
      body: namedLogoCatalogueFile(
        { 'uptime-kuma': named },
        webTemplate('uptime-kuma'),
      ),
    };
  }

  /** The generic template icon, cached for ten minutes. */
  function expectGenericIcon(res: request.Response) {
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/svg+xml');
    expect(res.headers['cache-control']).toBe('max-age=600');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    );
    const body = Buffer.from(res.body as Buffer).toString('utf8');
    expect(body).toMatch(/^<svg /);
    expect(body).not.toBe(SQUARE_SVG);
  }

  /**
   * The logo route answers the generic icon, and a second request within
   * the ten minutes asks the Logo address nothing more.
   */
  async function expectRefused(address: string) {
    expectGenericIcon(await logo());
    expectGenericIcon(await logo());
    expect(host.logosAsked()).toEqual([address]);
    expect(await ctx.db.select().from(templateLogo)).toEqual([]);
  }

  describe('a logo it does not hold', () => {
    it('is fetched once from exactly <Logo address><sha256>.svg, kept, and served from the table from then on', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      const address = `${LOGOS}${SQUARE_SVG_SHA256}.svg`;
      host.logos.set(address, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });

      const first = await logo();
      host.logos.clear();
      const second = await logo();

      for (const res of [first, second]) {
        expect(res.status).toBe(200);
        expect(res.headers['content-type']).toBe('image/svg+xml');
        expect(res.headers['cache-control']).toBe(
          'public, max-age=31536000, immutable',
        );
        expect(res.headers['x-content-type-options']).toBe('nosniff');
        expect(res.headers['content-security-policy']).toBe(
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        );
        expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(
          SQUARE_SVG,
        );
      }
      expect(host.logosAsked()).toEqual([address]);
      expect(await ctx.db.select().from(templateLogo)).toEqual([
        {
          sha256: SQUARE_SVG_SHA256,
          type: 'svg',
          body: Buffer.from(SQUARE_SVG).toString('base64'),
        },
      ]);
    });

    it('is fetched as <sha256>.png for a PNG, and served as image/png with no SVG policy', async () => {
      catalogueNaming({ sha256: PNG_64_SHA256, size: 33, type: 'png' });
      host.logos.set(`${LOGOS}${PNG_64_SHA256}.png`, {
        body: Buffer.from(PNG_64.base64, 'base64'),
        contentType: 'image/png',
      });

      const res = await logo();

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/png');
      expect(res.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
      expect(res.headers['content-security-policy']).toBeUndefined();
      expect(
        Buffer.from(res.body as Buffer).equals(
          Buffer.from(PNG_64.base64, 'base64'),
        ),
      ).toBe(true);
    });

    it('is fetched through a redirect on the Logo address’s own host', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      const address = `${LOGOS}${SQUARE_SVG_SHA256}.svg`;
      const moved = 'https://cgt.octabyte.io/moved/logo.svg';
      host.logos.set(address, { redirect: moved });
      host.logos.set(moved, { body: SQUARE_SVG, contentType: 'image/svg+xml' });

      const res = await logo();

      expect(res.status).toBe(200);
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
      expect(host.logosAsked()).toEqual([address, moved]);
    });

    it('is fetched once for many requests arriving together', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      await request(server).get('/templates').set('Cookie', cookie);
      host.logos.set(`${LOGOS}${SQUARE_SVG_SHA256}.svg`, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });

      const answers = await Promise.all([logo(), logo(), logo(), logo()]);

      expect(answers.map((res) => res.status)).toEqual([200, 200, 200, 200]);
      expect(host.logosAsked()).toHaveLength(1);
    });
  });

  /**
   * Each fetch that does not bring back the logo the index named: the
   * generic icon, cached for ten minutes, nothing kept, and no second fetch.
   */
  describe('a logo it cannot get', () => {
    it('is the generic icon when the bytes are not the sha256 the index names', async () => {
      const named = { ...SQUARE_SVG_LOGO, sha256: hash(1) };
      catalogueNaming(named);
      const address = `${LOGOS}${hash(1)}.svg`;
      host.logos.set(address, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });

      await expectRefused(address);
    });

    it('is the generic icon when the bytes are not the size the index names', async () => {
      const other =
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>';
      // `sha256sum` of `other`'s 92 bytes, named with a size one short.
      const otherSha256 =
        '7af010b5dc614ed9a1f9d183e3d186588c3ba3399cc0be9fd6ac76a13154bc59';
      catalogueNaming({ sha256: otherSha256, size: 91, type: 'svg' });
      const address = `${LOGOS}${otherSha256}.svg`;
      host.logos.set(address, { body: other, contentType: 'image/svg+xml' });

      await expectRefused(address);
    });

    it('is the generic icon over 100 KB by content-length, before any of the body is read', async () => {
      catalogueNaming({ sha256: hash(2), size: 2 * KB, type: 'svg' });
      const address = `${LOGOS}${hash(2)}.svg`;
      host.logos.set(address, {
        declares: 100 * KB + 1,
        contentType: 'image/svg+xml',
      });

      await expectRefused(address);
      expect(host.logoChunksRead).toBe(0);
    });

    it('is the generic icon over 100 KB with no content-length, cut off while streaming', async () => {
      catalogueNaming({ sha256: hash(3), size: 2 * KB, type: 'svg' });
      const address = `${LOGOS}${hash(3)}.svg`;
      host.logos.set(address, { endless: true, contentType: 'image/svg+xml' });

      await expectRefused(address);
      // 16 KB chunks: the seventh passes 100 KB, and nothing is read past it.
      expect(host.logoChunksRead).toBe(7);
    });

    it('is the generic icon when the Logo address redirects to another host, which is never asked', async () => {
      catalogueNaming({ sha256: hash(4), size: 98, type: 'svg' });
      const address = `${LOGOS}${hash(4)}.svg`;
      const elsewhere = `https://elsewhere.example/${hash(4)}.svg`;
      host.logos.set(address, { redirect: elsewhere });
      host.logos.set(elsewhere, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });

      await expectRefused(address);
    });

    it('is the generic icon when the content type is not the one the index names', async () => {
      catalogueNaming({ sha256: hash(5), size: 98, type: 'png' });
      const address = `${LOGOS}${hash(5)}.png`;
      host.logos.set(address, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });

      await expectRefused(address);
    });

    it('is the generic icon on an error status', async () => {
      catalogueNaming({ sha256: hash(6), size: 98, type: 'svg' });
      const address = `${LOGOS}${hash(6)}.svg`;
      host.logos.set(address, { status: 429 });

      await expectRefused(address);
    });

    it('is the generic icon when the Logo address does not answer within ten seconds', async () => {
      catalogueNaming({ sha256: hash(7), size: 98, type: 'svg' });
      const address = `${LOGOS}${hash(7)}.svg`;
      host.logos.set(address, { hangs: true });

      await expectRefused(address);
    });
  });

  describe('the ten-minute hold', () => {
    it('asks for a refused logo once however many requests arrive, and again only after ten minutes', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      const address = `${LOGOS}${SQUARE_SVG_SHA256}.svg`;
      host.logos.set(address, { status: 503 });
      const start = Date.now();
      const clock = jest.spyOn(Date, 'now');

      const together = await Promise.all([logo(), logo(), logo(), logo()]);
      together.forEach(expectGenericIcon);
      clock.mockReturnValue(start + 10 * MINUTE - 1000);
      expectGenericIcon(await logo());
      expect(host.logosAsked()).toEqual([address]);

      host.logos.set(address, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });
      clock.mockReturnValue(start + 10 * MINUTE + 1000);
      const after = await logo();

      expect(after.status).toBe(200);
      expect(Buffer.from(after.body as Buffer).toString('utf8')).toBe(
        SQUARE_SVG,
      );
      expect(host.logosAsked()).toEqual([address, address]);
    });
  });

  describe('a format-2 saved copy', () => {
    it('serves its logos from inside the zip, asking the Logo address nothing', async () => {
      host.served = { body: catalogueFile(webTemplate('uptime-kuma')) };

      const res = await logo();

      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
      expect(host.logosAsked()).toEqual([]);
    });
  });
});
