import request from 'supertest';
import type { App } from 'supertest/types';

import { templateCatalogue, templateLogo } from '../../src/db/schema';
import { FETCH_CLIENT } from '../../src/git-providers/fetch.provider';
import { RemoteExecService } from '../../src/remote/remote-exec.service';
import { createTestApp } from '../utils/test-app';
import type { TestAppContext } from '../utils/test-app';
import {
  CatalogueHost,
  catalogueFile,
  LATEST,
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

/** A square SVG of 96 bytes whose rect is `n` × 10 wide. */
const rectSvg = (n: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="${n * 10}" height="${n * 10}"/></svg>`;

/** The sha256 of `rectSvg(1)` to `rectSvg(6)`, from `sha256sum` (§1.7). */
const RECT_SVG_SHA256 = [
  '5e21b58aab53881b491e76c00b954d359add02d836de5c8451a944d5f5a95011',
  '8769aa42c2f507c9394e79558508b56095e4876f6331152c1888df50a79ddc66',
  '8ccc6d9e877ca18969c19f3f807aa6c3812f8fcae2e91917112854cfc305d4f3',
  '12462efe44eeb15b1186aff1932fcd06ac2cc95e29b4da0a454db3119b670a39',
  '30a9a1c9461526889a95139441d7a744c042a3338d88e74d06d43cab88f41cd3',
  '2125f674ffded414fd25f0a3b1df1f2e10acc6039726878ca5248c9d515ee3c2',
];

/** Waits for `done` to hold, checking every 50 ms for at most 20 seconds. */
async function eventually(
  done: () => boolean | Promise<boolean>,
): Promise<void> {
  const until = performance.now() + 20_000;
  while (!(await done())) {
    if (performance.now() > until) throw new Error('never came to hold');
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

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

    it('is served as fetched when keeping it in the database fails, never a 500', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      host.logos.set(`${LOGOS}${SQUARE_SVG_SHA256}.svg`, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });
      const insert = ctx.db.insert.bind(ctx.db);
      jest.spyOn(ctx.db, 'insert').mockImplementation(((table: unknown) =>
        table === templateLogo
          ? {
              values: () => ({
                onConflictDoNothing: () =>
                  Promise.reject(new Error('the database went away')),
              }),
            }
          : insert(table as typeof templateLogo)) as typeof ctx.db.insert);

      const res = await logo();

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/svg+xml');
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
      // Nothing was kept on the way to being served.
      expect(await ctx.db.select().from(templateLogo)).toEqual([]);
    });

    it('is fetched once for many requests arriving together', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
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

    it('is the generic icon when the Logo address redirects from https to http on its own host, which is never asked', async () => {
      catalogueNaming({ sha256: hash(8), size: 98, type: 'svg' });
      const address = `${LOGOS}${hash(8)}.svg`;
      const downgraded = `http://cgt.octabyte.io/logos/${hash(8)}.svg`;
      host.logos.set(address, { redirect: downgraded });
      host.logos.set(downgraded, {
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

      // Arriving while the fetch is in flight, they share it.
      const together = await Promise.all([logo(), logo(), logo(), logo()]);
      together.forEach(expectGenericIcon);
      // Arriving once it has failed, within the ten minutes, they are held.
      clock.mockReturnValue(start + 5 * MINUTE);
      const held = await Promise.all([logo(), logo(), logo(), logo()]);
      held.forEach(expectGenericIcon);
      expect(host.logosAsked()).toEqual([address]);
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

  /**
   * Once a new copy is saved, every logo it names that is not held is
   * fetched in the background, four at a time (ADR-0099).
   */
  describe('the warm-up', () => {
    const ids = [1, 2, 3, 4, 5, 6].map((n) => `app-${n}`);

    /** The official catalogue holding `app-1`…`app-6`, each logo as `named(n)` gives it. */
    function catalogueOfSix(
      named: (n: number) => { sha256: string; size: number; type: 'svg' },
    ) {
      host.served = {
        body: namedLogoCatalogueFile(
          Object.fromEntries(ids.map((id, i) => [id, named(i + 1)])),
          ...ids.map((id) => webTemplate(id, { name: `App ${id}` })),
        ),
      };
    }

    const list = () => request(server).get('/templates').set('Cookie', cookie);

    it('holds every logo of a new copy without any logo being asked for, four fetched at a time', async () => {
      catalogueOfSix((n) => ({
        sha256: RECT_SVG_SHA256[n - 1],
        size: 96,
        type: 'svg',
      }));
      RECT_SVG_SHA256.forEach((sha256, i) =>
        host.logos.set(`${LOGOS}${sha256}.svg`, {
          body: rectSvg(i + 1),
          contentType: 'image/svg+xml',
        }),
      );
      host.logoDelayMs = 200;

      expect((await list()).status).toBe(200);
      await eventually(
        async () => (await ctx.db.select().from(templateLogo)).length === 6,
      );

      expect(
        (await ctx.db.select().from(templateLogo)).sort((a, b) =>
          a.sha256.localeCompare(b.sha256),
        ),
      ).toEqual(
        RECT_SVG_SHA256.map((sha256, i) => ({
          sha256,
          type: 'svg',
          body: Buffer.from(rectSvg(i + 1)).toString('base64'),
        })).sort((a, b) => a.sha256.localeCompare(b.sha256)),
      );
      expect(host.logosAsked()).toHaveLength(6);
      expect(host.mostLogosInFlight).toBe(4);
    });

    /** When the Logo address was asked for the logo named `hash(n)`. */
    const askedAt = (n: number) =>
      host.logoAsks.find((ask) => ask.url === `${LOGOS}${hash(n)}.svg`)!.at;

    it('waits the Retry-After of a 429 before its next fetch', async () => {
      catalogueOfSix((n) => ({ sha256: hash(10 + n), size: 96, type: 'svg' }));
      host.logos.set(`${LOGOS}${hash(11)}.svg`, {
        status: 429,
        headers: { 'retry-after': '1' },
        // Its retry is answered for good, so the warm-up ends in this test.
        then: { status: 404 },
      });
      for (const n of [12, 13, 14, 15, 16]) {
        host.logos.set(`${LOGOS}${hash(n)}.svg`, { status: 404 });
        // Answered after the 429, so app-5 and app-6 come after it.
        host.logoDelays.set(`${LOGOS}${hash(n)}.svg`, 300);
      }

      expect((await list()).status).toBe(200);
      await eventually(() => host.logoAsks.length === 7);

      // app-2…app-4 were asked beside app-1; app-5 and app-6 only once its
      // second had passed, and before the five a 429 waits without one.
      for (const n of [15, 16]) {
        expect(askedAt(n) - askedAt(11)).toBeGreaterThanOrEqual(1000);
        expect(askedAt(n) - askedAt(11)).toBeLessThan(4000);
      }
    });

    it('fetches a logo answered 429 again after its Retry-After and holds it, while the logo route keeps its ten-minute hold', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      const address = `${LOGOS}${SQUARE_SVG_SHA256}.svg`;
      host.logos.set(address, {
        status: 429,
        headers: { 'retry-after': '1' },
        then: { body: SQUARE_SVG, contentType: 'image/svg+xml' },
      });

      expect((await list()).status).toBe(200);
      await eventually(() => host.logoAsks.length === 1);
      // Within the hold, a request is the generic icon and asks nothing.
      expectGenericIcon(await logo());
      expect(host.logosAsked()).toEqual([address]);
      await eventually(
        async () => (await ctx.db.select().from(templateLogo)).length === 1,
      );

      expect(host.logosAsked()).toEqual([address, address]);
      expect(host.logoAsks[1].at - host.logoAsks[0].at).toBeGreaterThanOrEqual(
        1000,
      );
      expect(await ctx.db.select().from(templateLogo)).toEqual([
        {
          sha256: SQUARE_SVG_SHA256,
          type: 'svg',
          body: Buffer.from(SQUARE_SVG).toString('base64'),
        },
      ]);
      const res = await logo();
      expect(res.status).toBe(200);
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
    });

    it('asks for a logo that is only ever answered 429 five times, then leaves it', async () => {
      catalogueNaming({ sha256: hash(50), size: 96, type: 'svg' });
      const address = `${LOGOS}${hash(50)}.svg`;
      host.logos.set(address, {
        status: 429,
        headers: { 'retry-after': '0' },
      });

      expect((await list()).status).toBe(200);
      await eventually(() => host.logoAsks.length === 5);
      await new Promise((resolve) => setTimeout(resolve, 500));

      expect(host.logosAsked()).toEqual(Array(5).fill(address));
      expect(await ctx.db.select().from(templateLogo)).toEqual([]);
    });

    it('waits five seconds after a 5xx that sends no Retry-After before its next fetch', async () => {
      catalogueOfSix((n) => ({ sha256: hash(20 + n), size: 96, type: 'svg' }));
      host.logos.set(`${LOGOS}${hash(21)}.svg`, {
        status: 503,
        // Its retry is answered for good, so the warm-up ends in this test.
        then: { status: 404 },
      });
      for (const n of [22, 23, 24, 25, 26]) {
        host.logos.set(`${LOGOS}${hash(n)}.svg`, { status: 404 });
        // Answered after the 503, so app-5 and app-6 come after it.
        host.logoDelays.set(`${LOGOS}${hash(n)}.svg`, 300);
      }

      expect((await list()).status).toBe(200);
      await eventually(() => host.logoAsks.length === 7);

      for (const n of [25, 26]) {
        expect(askedAt(n) - askedAt(21)).toBeGreaterThanOrEqual(5000);
      }
    });

    it('shares its fetch with a request for a logo it is fetching', async () => {
      catalogueNaming(SQUARE_SVG_LOGO);
      host.logos.set(`${LOGOS}${SQUARE_SVG_SHA256}.svg`, {
        body: SQUARE_SVG,
        contentType: 'image/svg+xml',
      });
      host.logoDelayMs = 500;

      expect((await list()).status).toBe(200);
      await eventually(() => host.logoAsks.length === 1);
      const res = await logo();

      expect(res.status).toBe(200);
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
      expect(host.logosAsked()).toHaveLength(1);
    });

    it('removes each kept logo that no saved catalogue copy names', async () => {
      const MIRRORED = 'https://mirror.example.internal/catalogue.zip';
      await ctx.db.insert(templateCatalogue).values({
        sourceUrl: MIRRORED,
        release: null,
        body: namedLogoCatalogueFile(
          { 'app-9': { sha256: hash(42), size: 96, type: 'svg' } },
          webTemplate('app-9'),
        ).toString('base64'),
        fetchedAt: '2026-12-01T00:00:00.000Z',
        checkedAt: '2026-12-01T00:00:00.000Z',
        problem: null,
      });
      const kept = (sha256: string) => ({
        sha256,
        type: 'svg' as const,
        body: 'PHN2Zy8+',
      });
      await ctx.db
        .insert(templateLogo)
        .values([kept(hash(41)), kept(hash(42)), kept(hash(43))]);
      catalogueNaming({ sha256: hash(41), size: 96, type: 'svg' });

      expect((await list()).status).toBe(200);
      await eventually(
        async () => (await ctx.db.select().from(templateLogo)).length === 2,
      );

      expect(
        (await ctx.db.select().from(templateLogo))
          .map((row) => row.sha256)
          .sort(),
      ).toEqual([hash(41), hash(42)]);
      expect(host.logosAsked()).toEqual([]);
    });

    it('does not hold up the catalogue list while every logo is still being fetched', async () => {
      catalogueOfSix((n) => ({ sha256: hash(30 + n), size: 96, type: 'svg' }));
      for (const n of [31, 32, 33, 34, 35, 36]) {
        host.logos.set(`${LOGOS}${hash(n)}.svg`, { status: 404 });
      }
      host.logoDelayMs = 5000;

      const started = performance.now();
      const res = await list();

      expect(res.status).toBe(200);
      expect(
        (res.body as { templates: { id: string }[] }).templates.map(
          (t) => t.id,
        ),
      ).toEqual(ids);
      expect(performance.now() - started).toBeLessThan(4000);
    });
  });

  /**
   * An install upgraded to a Cloudgate that reads format 3 keeps working on
   * the format-2 copy it saved before, until its next check (ADR-0099).
   */
  describe('a format-2 saved copy', () => {
    it('serves its logos from inside the zip while it stands, asking neither the catalogue address nor the Logo address', async () => {
      const checkedAt = new Date(Date.now() - 23 * 60 * MINUTE).toISOString();
      await ctx.db.insert(templateCatalogue).values({
        sourceUrl: LATEST,
        release: 'v1',
        body: catalogueFile(webTemplate('uptime-kuma')).toString('base64'),
        fetchedAt: checkedAt,
        checkedAt,
        problem: null,
      });

      const res = await logo();

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toBe('image/svg+xml');
      expect(res.headers['cache-control']).toBe(
        'public, max-age=31536000, immutable',
      );
      expect(Buffer.from(res.body as Buffer).toString('utf8')).toBe(SQUARE_SVG);
      // Read from the saved copy: no check, and no logo fetched.
      expect(host.asked).toEqual([]);
    });

    it('serves the logos of a format-2 copy just fetched from inside the zip, asking the Logo address nothing', async () => {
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
