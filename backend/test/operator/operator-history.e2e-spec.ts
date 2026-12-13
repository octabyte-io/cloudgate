// The Hosted instance. Set before the app module is imported: ConfigModule
// snapshots the environment on first load.
import { useHostedMode } from '../utils/hosted-mode';
useHostedMode();

import request from 'supertest';
import { App } from 'supertest/types';

import { STRIPE_API } from '../../src/cloud/billing/stripe-api';
import { MailService } from '../../src/mail/mail.service';
import { fakeStripe } from '../utils/fake-stripe';
import {
  HOSTED_STAFF,
  MailRecorder,
  openHostedSignUp,
  signUpHostedCustomer,
} from '../utils/hosted-sign-up';
import type { HostedCustomer } from '../utils/hosted-sign-up';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(180_000);

const REASON = 'Crypto mining on a Bought Server after two warnings.';

interface HistoryEntry {
  id: string;
  at: string;
  operatorEmail: string;
  type: string;
  detail: Record<string, unknown>;
}

/**
 * An Organization's Operator history on its detail page (ADR-0050, amended
 * by ADR-0100): every Operator write on it, read from its own audit log,
 * newest first. A customer's own audit rows are never part of it.
 */
describe('The Operator history of an Organization (e2e)', () => {
  let ctx: TestAppContext;
  let http: App;
  let staffCookie: string;
  let grace: HostedCustomer;
  let lin: HostedCustomer;
  const mail = new MailRecorder();

  beforeAll(async () => {
    ctx = await createTestApp({
      overrideProviders: [
        { provide: STRIPE_API, useValue: fakeStripe() },
        { provide: MailService, useValue: mail },
      ],
    });
    http = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx?.teardown();
  });

  beforeEach(async () => {
    await ctx.resetDb();
    mail.clear();
    await openHostedSignUp(ctx.db);
    staffCookie = await signIn(HOSTED_STAFF.email, HOSTED_STAFF.password);
    grace = await signUpHostedCustomer(http, mail, {
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'super-secret-password',
      organizationName: 'Hopper Labs',
    });
    lin = await signUpHostedCustomer(http, mail, {
      name: 'Lin Wu',
      email: 'lin@example.com',
      password: 'super-secret-password',
      organizationName: 'Wu Contracting',
    });
  });

  async function signIn(email: string, password: string): Promise<string> {
    const res = await request(http)
      .post('/api/auth/sign-in/email')
      .send({ email, password });
    expect(res.status).toBe(200);
    return (res.headers['set-cookie'] as unknown as string[])
      .map((entry) => entry.split(';')[0])
      .join('; ');
  }

  async function suspend(organizationId: string): Promise<void> {
    const res = await request(http)
      .post(`/operator/organizations/${organizationId}/suspension`)
      .set('Cookie', staffCookie)
      .send({ reason: REASON });
    expect(res.status).toBe(200);
  }

  async function lift(organizationId: string): Promise<void> {
    const res = await request(http)
      .delete(`/operator/organizations/${organizationId}/suspension`)
      .set('Cookie', staffCookie);
    expect(res.status).toBe(204);
  }

  async function historyOf(organizationId: string): Promise<HistoryEntry[]> {
    const res = await request(http)
      .get(`/operator/organizations/${organizationId}`)
      .set('Cookie', staffCookie);
    expect(res.status).toBe(200);
    return (res.body as { history: HistoryEntry[] }).history;
  }

  it('lists a suspension and its lift, newest first, with the Operator and the reason', async () => {
    await suspend(grace.organizationId);
    await lift(grace.organizationId);

    const history = await historyOf(grace.organizationId);

    expect(
      history.map(({ operatorEmail, type, detail }) => ({
        operatorEmail,
        type,
        detail,
      })),
    ).toEqual([
      {
        operatorEmail: HOSTED_STAFF.email,
        type: 'liftSuspension',
        detail: {},
      },
      {
        operatorEmail: HOSTED_STAFF.email,
        type: 'suspendOrganization',
        detail: { reason: REASON },
      },
    ]);
    expect(Date.parse(history[0].at)).toBeGreaterThanOrEqual(
      Date.parse(history[1].at),
    );
  });

  it('is empty for an Organization no Operator has acted on', async () => {
    expect(await historyOf(grace.organizationId)).toEqual([]);
  });

  it("never lists the customer's own audit rows, even on the Organization itself", async () => {
    const renamed = await request(http)
      .patch(`/organizations/${grace.organizationId}`)
      .set('Cookie', grace.cookie)
      .send({ name: 'Hopper Industries' });
    expect(renamed.status).toBe(200);
    const project = await request(http)
      .post('/projects')
      .set('Cookie', grace.cookie)
      .send({ name: 'shop' });
    expect(project.status).toBe(201);
    const own = await request(http)
      .get('/audit-logs')
      .set('Cookie', grace.cookie);
    expect(own.status).toBe(200);
    expect(JSON.stringify(own.body)).toContain('Hopper Industries');

    expect(await historyOf(grace.organizationId)).toEqual([]);
  });

  it("never lists an Operator's write on another Organization", async () => {
    await suspend(lin.organizationId);

    expect(await historyOf(grace.organizationId)).toEqual([]);
    expect(
      (await historyOf(lin.organizationId)).map((entry) => entry.type),
    ).toEqual(['suspendOrganization']);
  });
});
