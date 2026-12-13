// The Hosted instance. Set before the app module is imported: ConfigModule
// snapshots the environment on first load.
import { useHostedMode } from '../utils/hosted-mode';
useHostedMode();

import { eq } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';

import { user } from '../../src/auth/auth.schema';
import { MailService } from '../../src/mail/mail.service';
import { PASSING_TURNSTILE } from '../utils/fake-turnstile';
import {
  HOSTED_STAFF,
  MailRecorder,
  openHostedSignUp,
  signUpHostedCustomer,
} from '../utils/hosted-sign-up';
import { createTestApp, TestAppContext } from '../utils/test-app';
import { totpFromUri } from '../utils/totp';

jest.setTimeout(120_000);

/**
 * A person's **Last sign-in** (ADR-0100): the time their newest session
 * started, written as the session is created, so every sign-in method sets
 * it and an ordinary request writes nothing. An Agent never has one, and a
 * Hosted sign-up nobody confirmed has none, since it never started a session.
 */
describe('Last sign-in on the Hosted instance (e2e)', () => {
  let ctx: TestAppContext;
  let server: App;
  const mail = new MailRecorder();

  beforeAll(async () => {
    ctx = await createTestApp({
      overrideProviders: [{ provide: MailService, useValue: mail }],
    });
    server = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx?.teardown();
  });

  beforeEach(async () => {
    await ctx.resetDb();
    mail.clear();
    await openHostedSignUp(ctx.db);
  });

  async function signIn(email: string, password: string): Promise<string> {
    const res = await request(server)
      .post('/api/auth/sign-in/email')
      .send({ email, password });
    expect(res.status).toBe(200);
    return (res.headers['set-cookie'] as unknown as string[])
      .map((entry) => entry.split(';')[0])
      .join('; ');
  }

  async function lastSignInOf(
    email: string,
    by: 'email' | 'id' = 'email',
  ): Promise<Date | null> {
    const [row] = await ctx.db
      .select({ lastSignInAt: user.lastSignInAt })
      .from(user)
      .where(eq(by === 'email' ? user.email : user.id, email));
    expect(row).toBeDefined();
    return row.lastSignInAt;
  }

  it('records the time of a password sign-in', async () => {
    expect(await lastSignInOf(HOSTED_STAFF.email)).toBeNull();
    const before = Date.now();

    await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);

    const after = Date.now();
    const at = await lastSignInOf(HOSTED_STAFF.email);
    expect(at).not.toBeNull();
    expect(at!.getTime()).toBeGreaterThanOrEqual(before - 1);
    expect(at!.getTime()).toBeLessThanOrEqual(after + 1);
  });

  it('moves on a second sign-in and stays put through ordinary requests', async () => {
    const cookie = await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);
    const first = await lastSignInOf(HOSTED_STAFF.email);

    await new Promise((resolve) => setTimeout(resolve, 20));
    for (const path of ['/api/auth/get-session', '/organizations/active']) {
      const res = await request(server).get(path).set('Cookie', cookie);
      expect(res.status).toBe(200);
    }
    expect(await lastSignInOf(HOSTED_STAFF.email)).toEqual(first);

    await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);

    const second = await lastSignInOf(HOSTED_STAFF.email);
    expect(second!.getTime()).toBeGreaterThan(first!.getTime());
  });

  /** The cookies a response set, as one `Cookie` header. */
  const cookiesOf = (res: request.Response): string =>
    ((res.headers['set-cookie'] as unknown as string[] | undefined) ?? [])
      .map((entry) => entry.split(';')[0])
      .join('; ');

  /**
   * Signs in as staff and turns 2FA on through the account routes, the way
   * the console does. Returns the TOTP URI and the session cookie
   * verify-totp rotated to.
   */
  async function givenTwoFactorOn(): Promise<{
    totpURI: string;
    cookie: string;
  }> {
    const cookie = await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);
    const enable = await request(server)
      .post('/users/me/2fa/enable')
      .set('Cookie', cookie)
      .send({ password: HOSTED_STAFF.password });
    expect(enable.status).toBe(200);
    const { totpURI } = enable.body as { totpURI: string };
    const verify = await request(server)
      .post('/users/me/2fa/verify')
      .set('Cookie', cookie)
      .send({ code: totpFromUri(totpURI) });
    expect(verify.status).toBe(200);
    return { totpURI, cookie: cookiesOf(verify) };
  }

  /** A password sign-in for someone with 2FA on: the challenge, not a session. */
  async function startTwoFactorSignIn(cookie = ''): Promise<request.Response> {
    const res = await request(server)
      .post('/api/auth/sign-in/email')
      .set('Cookie', cookie)
      .send({ email: HOSTED_STAFF.email, password: HOSTED_STAFF.password });
    expect(res.status).toBe(200);
    return res;
  }

  const pause = () => new Promise((resolve) => setTimeout(resolve, 20));

  it('stays put when 2FA is turned on and off, which hands out new sessions but is no sign-in', async () => {
    const cookie = await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);
    const signedIn = await lastSignInOf(HOSTED_STAFF.email);
    await pause();

    const enable = await request(server)
      .post('/users/me/2fa/enable')
      .set('Cookie', cookie)
      .send({ password: HOSTED_STAFF.password });
    expect(enable.status).toBe(200);
    const { totpURI } = enable.body as { totpURI: string };
    const verify = await request(server)
      .post('/users/me/2fa/verify')
      .set('Cookie', cookie)
      .send({ code: totpFromUri(totpURI) });
    expect(verify.status).toBe(200);
    const disable = await request(server)
      .post('/users/me/2fa/disable')
      .set('Cookie', cookiesOf(verify))
      .send({ password: HOSTED_STAFF.password });
    expect(disable.status).toBe(200);

    expect(await lastSignInOf(HOSTED_STAFF.email)).toEqual(signedIn);
  });

  it('stays put through an abandoned 2FA challenge', async () => {
    await givenTwoFactorOn();
    const before = await lastSignInOf(HOSTED_STAFF.email);
    await pause();

    const challenge = await startTwoFactorSignIn();

    expect(challenge.body).toMatchObject({ twoFactorRedirect: true });
    expect(await lastSignInOf(HOSTED_STAFF.email)).toEqual(before);
  });

  it('moves once the second factor completes the sign-in', async () => {
    const { totpURI } = await givenTwoFactorOn();
    const before = await lastSignInOf(HOSTED_STAFF.email);
    await pause();
    const challenge = await startTwoFactorSignIn();
    expect(await lastSignInOf(HOSTED_STAFF.email)).toEqual(before);

    const completed = await request(server)
      .post('/api/auth/two-factor/verify-totp')
      .set('Cookie', cookiesOf(challenge))
      .send({ code: totpFromUri(totpURI, Date.now() + 30_000) });

    expect(completed.status).toBe(200);
    const after = await lastSignInOf(HOSTED_STAFF.email);
    expect(after!.getTime()).toBeGreaterThan(before!.getTime());
  });

  it('moves on a password sign-in from a trusted device, which skips the second factor', async () => {
    const { totpURI } = await givenTwoFactorOn();
    const challenge = await startTwoFactorSignIn();
    const trusted = await request(server)
      .post('/api/auth/two-factor/verify-totp')
      .set('Cookie', cookiesOf(challenge))
      .send({
        code: totpFromUri(totpURI, Date.now() + 30_000),
        trustDevice: true,
      });
    expect(trusted.status).toBe(200);
    const trustCookie = cookiesOf(trusted)
      .split('; ')
      .filter((entry) => entry.includes('trust_device'))
      .join('; ');
    expect(trustCookie).not.toBe('');
    const before = await lastSignInOf(HOSTED_STAFF.email);
    await pause();

    const again = await startTwoFactorSignIn(trustCookie);

    expect(again.body).not.toMatchObject({ twoFactorRedirect: true });
    const after = await lastSignInOf(HOSTED_STAFF.email);
    expect(after!.getTime()).toBeGreaterThan(before!.getTime());
  });

  it('stays put through a password change that signs out every other session', async () => {
    const cookie = await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);
    const before = await lastSignInOf(HOSTED_STAFF.email);
    await pause();

    const changed = await request(server)
      .post('/api/auth/change-password')
      .set('Cookie', cookie)
      .send({
        currentPassword: HOSTED_STAFF.password,
        newPassword: 'a-brand-new-password',
        revokeOtherSessions: true,
      });

    expect(changed.status).toBe(200);
    expect((changed.body as { token: string | null }).token).toBeTruthy();
    expect(await lastSignInOf(HOSTED_STAFF.email)).toEqual(before);
  });

  it('records the sign-in that following the confirmation link starts', async () => {
    const signUp = await request(server)
      .post('/api/auth/sign-up/email')
      .set(PASSING_TURNSTILE)
      .send({
        name: 'Grace Hopper',
        email: 'grace@example.com',
        password: 'super-secret-password',
        organizationName: 'Hopper Labs',
      });
    expect(signUp.status).toBe(200);

    const followed = await request(server).get(
      mail.confirmationLink('grace@example.com'),
    );

    expect(followed.status).toBeLessThan(400);
    expect(followed.headers['set-cookie']).toBeDefined();
    expect(await lastSignInOf('grace@example.com')).not.toBeNull();
  });

  it('leaves an unconfirmed sign-up with none, even after a refused sign-in', async () => {
    const signUp = await request(server)
      .post('/api/auth/sign-up/email')
      .set(PASSING_TURNSTILE)
      .send({
        name: 'Lin Wu',
        email: 'lin@example.com',
        password: 'super-secret-password',
        organizationName: 'Wu Contracting',
      });
    expect(signUp.status).toBe(200);
    const refused = await request(server)
      .post('/api/auth/sign-in/email')
      .send({ email: 'lin@example.com', password: 'super-secret-password' });
    expect(refused.status).toBe(403);

    expect(await lastSignInOf('lin@example.com')).toBeNull();
  });

  it('never gives an Agent one, however it is used', async () => {
    const grace = await signUpHostedCustomer(server, mail, {
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'super-secret-password',
      organizationName: 'Hopper Labs',
    });
    const created = await request(server)
      .post('/agents')
      .set('Cookie', grace.cookie)
      .send({ name: 'deploy-bot' });
    expect(created.status).toBe(201);
    const { key, agent } = created.body as {
      key: string;
      agent: { id: string };
    };

    const used = await request(server)
      .post('/mcp')
      .set('Accept', 'application/json, text/event-stream')
      .set('Content-Type', 'application/json')
      .set('MCP-Protocol-Version', '2025-06-18')
      .set('Authorization', `Bearer ${key}`)
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'list_projects', arguments: {} },
      });
    const session = await request(server)
      .get('/api/auth/get-session')
      .set('x-api-key', key);

    expect(used.status).toBe(200);
    expect(session.status).toBeGreaterThanOrEqual(400);
    expect(await lastSignInOf(agent.id, 'id')).toBeNull();
  });
});
