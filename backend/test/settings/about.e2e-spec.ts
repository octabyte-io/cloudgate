import { sql } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';
import { webServerSettings } from '../../src/settings/settings.schema';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(120_000);

/**
 * `GET /settings/about` names the API address for the host it was asked on.
 *
 * The live screens and the CLI's log streams dial `apiUrl` directly. It used
 * to be `CLOUDGATE_API_URL` whatever the host, so on a saved console domain a
 * socket left for the install address, whose cookie the console domain's
 * session never reaches, and every live screen stayed blank. Traefik now sends
 * the socket paths on the console host to the backend (#233), so a request
 * that arrived there is answered with the console's own origin.
 */

/** What `deploy/install.sh` writes: the API on the install address. */
const API_URL = 'http://203.0.113.10:4000';
const CONSOLE_HOST = 'console.example.com';

process.env.CLOUDGATE_API_URL = API_URL;

describe('About (e2e)', () => {
  let ctx: TestAppContext;
  let server: App;

  /** The console domain as Settings → Instance saves it. */
  const saveConsoleDomain = async (host: string | null, https: boolean) => {
    await ctx.db.delete(webServerSettings);
    await ctx.db.insert(webServerSettings).values({ host, https });
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    server = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    delete process.env.CLOUDGATE_API_URL;
    await ctx.teardown();
  });

  beforeEach(async () => {
    await ctx.resetDb();
  });

  it('answers CLOUDGATE_API_URL and no console origin when no console domain is saved', async () => {
    await saveConsoleDomain(null, false);

    const res = await request(server)
      .get('/settings/about')
      .set('Host', '203.0.113.10:3000');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      apiUrl: API_URL,
      consoleOrigin: null,
    });
  });

  it('answers the console origin as apiUrl for a request that arrived on the console host', async () => {
    await saveConsoleDomain(CONSOLE_HOST, true);

    const res = await request(server)
      .get('/settings/about')
      .set('Host', CONSOLE_HOST);

    expect(res.body).toMatchObject({
      apiUrl: 'https://console.example.com',
      consoleOrigin: 'https://console.example.com',
    });
  });

  it('reads the host through the forwarded host when the console proxied the request', async () => {
    await saveConsoleDomain(CONSOLE_HOST, false);

    // What Next's `/backend` rewrite sends: its own loopback hop as Host, the
    // browser's host in x-forwarded-host.
    const res = await request(server)
      .get('/settings/about')
      .set('Host', '127.0.0.1:4000')
      .set('X-Forwarded-Host', 'Console.Example.com');

    expect(res.body).toMatchObject({
      apiUrl: 'http://console.example.com',
      consoleOrigin: 'http://console.example.com',
    });
  });

  it("matches the console host with its scheme's default port on it, as a URL reads it", async () => {
    await saveConsoleDomain(CONSOLE_HOST, true);

    // The same host a browser names without a port: the console's
    // `pageApiOrigin` compares the two the same way.
    const res = await request(server)
      .get('/settings/about')
      .set('Host', 'Console.Example.com:443');

    expect(res.body).toMatchObject({
      apiUrl: 'https://console.example.com',
      consoleOrigin: 'https://console.example.com',
    });
  });

  it('answers no console origin, not a 500, for a saved host no URL can hold', async () => {
    // Settings refuses such a host on save; a row written before that rule,
    // or by hand, still must not take the public answer down with it.
    await saveConsoleDomain('not a host', true);

    const res = await request(server)
      .get('/settings/about')
      .set('Host', 'not a host');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ apiUrl: API_URL, consoleOrigin: null });
  });

  it('answers CLOUDGATE_API_URL, with the console origin beside it, for a request on any other host', async () => {
    await saveConsoleDomain(CONSOLE_HOST, true);

    const res = await request(server)
      .get('/settings/about')
      .set('Host', '127.0.0.1:4000')
      .set('X-Forwarded-Host', '203.0.113.10:3000');

    expect(res.body).toMatchObject({
      apiUrl: API_URL,
      consoleOrigin: 'https://console.example.com',
    });
  });

  it('still answers, with no console origin and CLOUDGATE_API_URL, when the settings read fails', async () => {
    await saveConsoleDomain(CONSOLE_HOST, true);
    // The read fails the way it does with the database down; renamed back
    // below so the teardown's truncate finds the table.
    await ctx.db.execute(
      sql`ALTER TABLE web_server_settings RENAME TO web_server_settings_away`,
    );
    try {
      const res = await request(server)
        .get('/settings/about')
        .set('Host', CONSOLE_HOST);

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        product: 'cloudgate',
        apiUrl: API_URL,
        consoleOrigin: null,
      });
    } finally {
      await ctx.db.execute(
        sql`ALTER TABLE web_server_settings_away RENAME TO web_server_settings`,
      );
    }
  });
});
