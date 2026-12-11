import request from 'supertest';
import { App } from 'supertest/types';
import * as schema from '../../src/db/schema';
import { RemoteExecService } from '../../src/remote/remote-exec.service';
import type { ExecResult } from '../../src/remote/remote-exec.service';
import type { FileConfig } from '../../src/traefik/config/file-types';
import { TraefikWriterService } from '../../src/traefik/traefik-writer.service';
import { withArgvExec } from '../utils/exec-double';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(120_000);

/**
 * A saved console domain is trusted for sign-in on any plan (spec #232).
 *
 * The Console domain form wrote the routers, Traefik obtained a real
 * certificate, the toast said "saved" — and every request from the new origin
 * was refused `403 INVALID_ORIGIN`, because better-auth trusted only
 * `BETTER_AUTH_URL`'s origin, `TRUSTED_ORIGINS` and the owners' runtime
 * allowlist, the last behind an enterprise license. Now the saved domain's
 * origin is on the list the gate reads, on every request, for as long as it is
 * the saved one: no license, no `TRUSTED_ORIGINS`, no owner's list written.
 *
 * **Every flag is checked against the gate it predicts.** `consoleOrigin` on the
 * settings row is computed by `isOriginTrustedNow`, so each case also signs in
 * from that origin for real and expects the answer the flag gave.
 */

/** The console's own origin — trusted for free, and not the console domain. */
const BASE_ORIGIN = 'http://203.0.113.10:3000';
const CONSOLE_HOST = 'console.example.com';
const OTHER_HOST = 'panel.example.com';

// Set before createTestApp requires AppModule — ConfigModule snapshots the env
// on that first import, and the snapshot is what both AuthModule and
// SettingsService read. `TRUSTED_ORIGINS` empty, as `deploy/install.sh` leaves
// it.
process.env.BETTER_AUTH_URL = BASE_ORIGIN;
process.env.TRUSTED_ORIGINS = '';
// better-auth skips the origin check entirely under NODE_ENV=test, so the
// sign-ins below would answer 200 to every origin and prove nothing. The same
// arrangement as `test/auth/trusted-origins.e2e-spec.ts`, restored in afterAll.
const nodeEnvBefore = process.env.NODE_ENV;
process.env.NODE_ENV = 'development';

const owner = {
  name: 'Grace Hopper',
  email: 'grace@example.com',
  password: 'super-secret-password',
};

/** The field under test, off a settings response. */
const consoleOrigin = (res: { body: unknown }): unknown =>
  (res.body as { consoleOrigin?: unknown }).consoleOrigin;

const ok = (stdout: string): ExecResult => ({
  stdout,
  stderr: '',
  exitCode: 0,
});

describe('Console origin (e2e)', () => {
  let ctx: TestAppContext;
  let server: App;
  let cookie: string;

  // No Traefik to ask, so the save's router check answers `unavailable` at
  // once rather than dialling the machine running the suite.
  const remoteExec = withArgvExec({
    execAsync: jest.fn<Promise<ExecResult>, [string]>(() =>
      Promise.resolve(ok('')),
    ),
    execAsyncRemote: jest.fn<Promise<ExecResult>, [string, string]>(() =>
      Promise.resolve(ok('')),
    ),
  });

  // The routers are another suite's business; this suite is about the row.
  const traefikWriter = {
    loadOrCreateConfig: jest.fn<Promise<FileConfig>, [string]>(() =>
      Promise.resolve({ http: { routers: {}, services: {} } }),
    ),
    writeConfig: jest.fn<Promise<void>, [string, FileConfig]>(() =>
      Promise.resolve(),
    ),
    removeConfig: jest.fn<Promise<void>, [string]>(() => Promise.resolve()),
  };

  /** A credentialed sign-in, the browser case better-auth checks the origin of. */
  const signInFrom = (origin: string) =>
    request(server)
      .post('/api/auth/sign-in/email')
      .set('Origin', origin)
      .set('Cookie', 'cloudgate.probe=1')
      .send({ email: owner.email, password: owner.password });

  const assign = (host: string, https: boolean) =>
    request(server)
      .post('/settings/assign-domain')
      .set('Cookie', cookie)
      .send({ host, https, certificateType: https ? 'custom' : 'none' });

  const readRow = () =>
    request(server).get('/settings/web-server').set('Cookie', cookie);

  beforeAll(async () => {
    ctx = await createTestApp({
      overrideProviders: [
        { provide: RemoteExecService, useValue: remoteExec },
        { provide: TraefikWriterService, useValue: traefikWriter },
      ],
    });
    server = ctx.app.getHttpServer() as App;
    const res = await request(server)
      .post('/api/auth/sign-up/email')
      .send(owner);
    expect(res.status).toBe(200);
    cookie = res.headers['set-cookie'];
  });

  afterAll(async () => {
    await ctx.teardown();
    if (nodeEnvBefore === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = nodeEnvBefore;
  });

  /** The runtime allowlist of every owner, which no save may write to. */
  const ownersLists = async () =>
    (
      await ctx.db
        .select({ trustedOrigins: schema.user.trustedOrigins })
        .from(schema.user)
    ).map((row) => row.trustedOrigins ?? []);

  it('refuses sign-in from a domain before it is saved', async () => {
    await assign('', false);

    const signIn = await signInFrom('https://console.example.com');
    expect(signIn.status).toBe(403);
    expect(signIn.body).toMatchObject({ code: 'INVALID_ORIGIN' });
  });

  it("accepts sign-in from the saved domain's origin with no license, no TRUSTED_ORIGINS and no owner's list written", async () => {
    const license = await request(server)
      .get('/license/status')
      .set('Cookie', cookie);
    expect(license.body).toMatchObject({ licensed: false });

    const saved = await assign(CONSOLE_HOST, true);

    expect(saved.status).toBe(200);
    expect(consoleOrigin(saved)).toEqual({
      origin: 'https://console.example.com',
      trusted: true,
    });
    // The read the Console routing card renders from says the same thing.
    expect(consoleOrigin(await readRow())).toEqual({
      origin: 'https://console.example.com',
      trusted: true,
    });
    expect((await signInFrom('https://console.example.com')).status).toBe(200);
    expect(await ownersLists()).toEqual([[]]);
  });

  it('trusts the scheme the domain is saved with, and not the other', async () => {
    await assign(CONSOLE_HOST, false);

    expect((await signInFrom('http://console.example.com')).status).toBe(200);
    expect((await signInFrom('https://console.example.com')).status).toBe(403);
  });

  it('refuses the old origin once the domain is changed, and accepts the new one', async () => {
    await assign(CONSOLE_HOST, true);
    const changed = await assign(OTHER_HOST, true);

    expect(consoleOrigin(changed)).toEqual({
      origin: 'https://panel.example.com',
      trusted: true,
    });
    const old = await signInFrom('https://console.example.com');
    expect(old.status).toBe(403);
    expect(old.body).toMatchObject({ code: 'INVALID_ORIGIN' });
    expect((await signInFrom('https://panel.example.com')).status).toBe(200);
  });

  it('refuses the origin once the domain is cleared, and answers null', async () => {
    await assign(CONSOLE_HOST, true);
    const cleared = await assign('', false);

    expect(cleared.status).toBe(200);
    expect(consoleOrigin(cleared)).toBeNull();
    expect(consoleOrigin(await readRow())).toBeNull();
    const signIn = await signInFrom('https://console.example.com');
    expect(signIn.status).toBe(403);
    expect(signIn.body).toMatchObject({ code: 'INVALID_ORIGIN' });
    expect(await ownersLists()).toEqual([[]]);
  });
});
