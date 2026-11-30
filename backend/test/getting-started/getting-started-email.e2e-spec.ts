import request from 'supertest';
import { App } from 'supertest/types';

import { MailService } from '../../src/mail/mail.service';
import { MailRecorder } from '../utils/hosted-sign-up';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(120_000);

/**
 * The Getting started checklist's email step on a Self-hosted instance that
 * has a mail sender (spec #205). Its own file because ConfigModule snapshots
 * the environment when app.module is first imported, so MAIL_PROVIDER cannot
 * vary within one suite; `getting-started.e2e-spec.ts` reads it unset.
 */
describe('Getting started with a mail sender (e2e)', () => {
  let ctx: TestAppContext;
  let http: App;
  const providerBefore = process.env.MAIL_PROVIDER;

  beforeAll(async () => {
    process.env.MAIL_PROVIDER = 'smtp';
    // The sender itself is the boundary: nothing here should reach a mail server.
    ctx = await createTestApp({
      overrideProviders: [
        { provide: MailService, useValue: new MailRecorder() },
      ],
    });
    http = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx.teardown();
    if (providerBefore === undefined) delete process.env.MAIL_PROVIDER;
    else process.env.MAIL_PROVIDER = providerBefore;
  });

  beforeEach(async () => {
    await ctx.resetDb();
  });

  it('ticks Set up email once a mail sender is set, answering only yes or no', async () => {
    const signUp = await request(http).post('/api/auth/sign-up/email').send({
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'super-secret-password',
    });
    expect(signUp.status).toBe(200);

    const res = await request(http)
      .get('/getting-started')
      .set('Cookie', signUp.headers['set-cookie']);

    expect(res.status).toBe(200);
    const steps = (res.body as { steps: unknown[] }).steps;
    expect(steps).toContainEqual({ id: 'email', done: true });
    // Never the settings themselves.
    expect(JSON.stringify(res.body)).not.toContain('smtp');
  });
});
