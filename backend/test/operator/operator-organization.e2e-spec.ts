// The Hosted instance. Set before the app module is imported: ConfigModule
// snapshots the environment on first load.
import { useHostedMode } from '../utils/hosted-mode';
useHostedMode();

import { and, eq } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';

import { account, user } from '../../src/auth/auth.schema';
import {
  boughtServer,
  boughtServerLine,
} from '../../src/bought-servers/bought-server.schema';
import { subscription } from '../../src/cloud/billing/billing.schema';
import { STRIPE_API } from '../../src/cloud/billing/stripe-api';
import {
  cloudAccount,
  environment,
  server as serverTable,
} from '../../src/db/schema';
import { InstanceMode } from '../../src/instance-mode/instance-mode.service';
import { MailService } from '../../src/mail/mail.service';
import {
  member,
  organization,
} from '../../src/organizations/organizations.schema';
import { fakeStripe } from '../utils/fake-stripe';
import {
  HOSTED_STAFF,
  MailRecorder,
  openHostedSignUp,
  signUpHostedCustomer,
} from '../utils/hosted-sign-up';
import type { HostedCustomer } from '../utils/hosted-sign-up';
import { signUpMember } from '../utils/test-auth';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(180_000);

const DAY = 24 * 60 * 60 * 1000;

const OPERATOR_REFUSAL =
  'Only an owner or admin of the Instance organization can use the Operator page';

/**
 * What the detail adds to the list's facts, in groups later tickets add to.
 * `people` is on the list too, as names and emails for its search; the
 * detail gives each person in full.
 */
const DETAIL_GROUPS = ['billing', 'usage', 'people', 'history'];

const BILLING_FIELDS = [
  'addOns',
  'deletesOn',
  'firstSubscribedAt',
  'stripeCustomerId',
  'stripeCustomerUrl',
  'trialEndsAt',
  'trialStartedAt',
].sort();

interface Detail {
  id: string;
  name: string;
  billing: {
    trialStartedAt: string | null;
    trialEndsAt: string | null;
    firstSubscribedAt: string | null;
    addOns: number;
    deletesOn: string | null;
    stripeCustomerId: string | null;
    stripeCustomerUrl: string | null;
  };
  usage: {
    cloudAccounts: number;
    projects: number;
    boughtServers: Array<{
      id: string;
      name: string;
      size: string;
      location: string;
      monthlyCents: number;
    }>;
  };
  people: Array<{
    id: string;
    name: string;
    email: string;
    role: string;
    emailVerified: boolean;
    twoFactorEnabled: boolean;
    signInMethods: string[];
    joinedAt: string;
    lastSignInAt: string | null;
  }>;
  enterprise: boolean;
  paidBy: { id: string; name: string } | null;
  attached: Array<{ id: string; name: string }>;
  [fact: string]: unknown;
}

/**
 * One Organization's detail page, as an Operator reads it (ADR-0050,
 * amended by ADR-0100): the list's account facts, plus its billing dates,
 * its Stripe customer, and how big it is in counts. Never anything from
 * inside a Project. Refused as the list is.
 */
describe('The Operator Organization detail (e2e)', () => {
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
    jest.restoreAllMocks();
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

  const detail = (organizationId: string, cookie = staffCookie) =>
    request(http)
      .get(`/operator/organizations/${organizationId}`)
      .set('Cookie', cookie);

  async function detailOf(organizationId: string): Promise<Detail> {
    const res = await detail(organizationId);
    expect(res.status).toBe(200);
    return res.body as Detail;
  }

  /**
   * Arrangement only: Hopper Labs on Starter with one Add-on, two Servers,
   * a Project holding a Cloud Environment on one Cloud account, and one
   * Bought Server live beside one deleted.
   */
  async function givenHopperLabsHoldings() {
    await ctx.db.insert(subscription).values({
      organizationId: grace.organizationId,
      stripeCustomerId: 'cus_1',
      stripeSubscriptionId: 'sub_1',
      plan: 'starter',
      status: 'active',
      addOns: 1,
      firstSubscribedAt: new Date('2026-09-01T10:00:00.000Z'),
    });
    await ctx.db.insert(serverTable).values([
      {
        name: 'box-1',
        ipAddress: '203.0.113.10',
        port: 22,
        organizationId: grace.organizationId,
      },
      {
        name: 'box-2',
        ipAddress: '203.0.113.11',
        port: 22,
        organizationId: grace.organizationId,
      },
    ]);
    const project = await request(http)
      .post('/projects')
      .set('Cookie', grace.cookie)
      .send({ name: 'shop' });
    expect(project.status).toBe(201);
    const [account] = await ctx.db
      .insert(cloudAccount)
      .values({
        organizationId: grace.organizationId,
        name: 'Production AWS',
        cloud: 'aws',
        cloudId: '123456789012',
        accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
        secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
        deployRoleArn: 'arn:aws:iam::123456789012:role/cloudgate-deploy',
        taskExecutionRoleArn:
          'arn:aws:iam::123456789012:role/cloudgate-task-execution',
        externalId: 'external-id-1',
        policyVersion: 3,
        lastCheckedAt: new Date().toISOString(),
        lastCheckResult: 'passed',
      })
      .returning();
    await ctx.db.insert(environment).values({
      name: 'cloud',
      projectId: (project.body as { projectId: string }).projectId,
      deployTarget: {
        kind: 'cloud',
        cloudAccountId: account.cloudAccountId,
        region: 'eu-central-1',
      },
    });
  }

  /** Arrangement only: a Bought Server of Hopper Labs with its lines. */
  async function givenBoughtServer(input: {
    name: string;
    stage: typeof boughtServer.$inferInsert.stage;
    lines: Array<{ kind: 'server' | 'backups'; cents: number }>;
  }): Promise<string> {
    const [row] = await ctx.db
      .insert(boughtServer)
      .values({
        organizationId: grace.organizationId,
        name: input.name,
        stage: input.stage,
        serverType: 'cpx22',
        location: 'hel1',
        backups: input.lines.some((line) => line.kind === 'backups'),
        termsAcceptedBy: grace.id,
        termsAcceptedAt: new Date(),
      })
      .returning({ id: boughtServer.id });
    await ctx.db.insert(boughtServerLine).values(
      input.lines.map((line) => ({
        boughtServerId: row.id,
        kind: line.kind,
        stripePriceId: `price_${input.name}_${line.kind}`,
        monthlyCents: line.cents,
      })),
    );
    return row.id;
  }

  describe('for an Operator', () => {
    it("returns the list's facts with the billing and usage facts, in exactly those fields", async () => {
      await givenHopperLabsHoldings();
      const web = await givenBoughtServer({
        name: 'web-1',
        stage: 'ready',
        lines: [
          { kind: 'server', cents: 1499 },
          { kind: 'backups', cents: 300 },
        ],
      });
      await givenBoughtServer({
        name: 'gone-1',
        stage: 'deleted',
        lines: [{ kind: 'server', cents: 999 }],
      });
      const listed = (
        (
          await request(http)
            .get('/operator/organizations')
            .set('Cookie', staffCookie)
        ).body as Array<Record<string, unknown>>
      ).find((row) => row.id === grace.organizationId);
      expect(listed).toBeDefined();

      const res = await detail(grace.organizationId);

      expect(res.status).toBe(200);
      const body = res.body as Detail;
      expect(Object.keys(body).sort()).toEqual(
        [...new Set([...Object.keys(listed!), ...DETAIL_GROUPS])].sort(),
      );
      expect(body).toMatchObject(listed!);
      expect(Object.keys(body.billing).sort()).toEqual(BILLING_FIELDS);
      expect(body.billing).toEqual({
        trialStartedAt: null,
        trialEndsAt: null,
        firstSubscribedAt: '2026-09-01T10:00:00.000Z',
        addOns: 1,
        deletesOn: null,
        stripeCustomerId: 'cus_1',
        stripeCustomerUrl: 'https://dashboard.stripe.com/test/customers/cus_1',
      });
      expect(body.usage).toEqual({
        cloudAccounts: 1,
        projects: 1,
        boughtServers: [
          {
            id: web,
            name: 'web-1',
            size: 'cpx22',
            location: 'hel1',
            monthlyCents: 1799,
          },
        ],
      });
    });

    it("gives a trial's start and end, and no Stripe link without a Stripe customer", async () => {
      await ctx.db.insert(subscription).values({
        organizationId: grace.organizationId,
        stripeCustomerId: 'cus_trial',
        stripeSubscriptionId: 'sub_trial',
        plan: 'business',
        status: 'trialing',
        firstSubscribedAt: new Date('2026-12-01T09:00:00.000Z'),
        trialEndsAt: new Date('2026-12-31T09:00:00.000Z'),
      });
      await ctx.db.insert(subscription).values({
        organizationId: lin.organizationId,
        enterprise: true,
        enterpriseServers: 10,
        enterpriseCloudEnvironments: 5,
        firstEnterpriseAt: new Date(),
      });

      expect((await detailOf(grace.organizationId)).billing).toMatchObject({
        trialStartedAt: '2026-12-01T09:00:00.000Z',
        trialEndsAt: '2026-12-31T09:00:00.000Z',
        firstSubscribedAt: '2026-12-01T09:00:00.000Z',
        stripeCustomerUrl:
          'https://dashboard.stripe.com/test/customers/cus_trial',
      });
      expect((await detailOf(lin.organizationId)).billing).toEqual({
        trialStartedAt: null,
        trialEndsAt: null,
        firstSubscribedAt: null,
        addOns: 0,
        deletesOn: null,
        stripeCustomerId: null,
        stripeCustomerUrl: null,
      });
    });

    it('still gives the start of a free trial it used once the subscription it holds carries no trial dates', async () => {
      await ctx.db.insert(subscription).values({
        organizationId: grace.organizationId,
        stripeCustomerId: 'cus_after_trial',
        stripeSubscriptionId: 'sub_second',
        plan: 'starter',
        status: 'active',
        firstSubscribedAt: new Date('2026-06-01T09:00:00.000Z'),
        trialStartedSentAt: new Date('2026-06-01T09:00:05.000Z'),
        trialEndsAt: null,
      });

      expect((await detailOf(grace.organizationId)).billing).toMatchObject({
        trialStartedAt: '2026-06-01T09:00:00.000Z',
        trialEndsAt: null,
        firstSubscribedAt: '2026-06-01T09:00:00.000Z',
      });
    });

    it('gives no Stripe link to an Enterprise Organization, even with a Stripe customer left from before', async () => {
      await ctx.db.insert(subscription).values({
        organizationId: grace.organizationId,
        stripeCustomerId: 'cus_before_enterprise',
        enterprise: true,
        enterpriseServers: 10,
        enterpriseCloudEnvironments: 5,
        firstEnterpriseAt: new Date(),
      });

      const { billing, enterprise } = await detailOf(grace.organizationId);

      expect(enterprise).toBe(true);
      expect(billing.stripeCustomerUrl).toBeNull();
    });

    it('gives no Stripe link to an Attached Organization, even with a Stripe customer left from before', async () => {
      await ctx.db
        .update(organization)
        .set({ paidByOrganizationId: grace.organizationId })
        .where(eq(organization.id, lin.organizationId));
      await ctx.db.insert(subscription).values({
        organizationId: lin.organizationId,
        stripeCustomerId: 'cus_before_attached',
        firstAttachedAt: new Date(),
      });

      const { billing, paidBy } = await detailOf(lin.organizationId);

      expect(paidBy).toMatchObject({ id: grace.organizationId });
      expect(billing.stripeCustomerUrl).toBeNull();
    });

    it('gives a lapsed Organization the day it is deleted, and none while it is suspended', async () => {
      const lapsedAt = new Date(Date.now() - 10 * DAY);
      await ctx.db.insert(subscription).values({
        organizationId: grace.organizationId,
        stripeCustomerId: 'cus_lapsed',
        status: 'canceled',
        firstSubscribedAt: new Date(Date.now() - 60 * DAY),
        lapsedAt,
      });

      expect((await detailOf(grace.organizationId)).billing.deletesOn).toBe(
        new Date(lapsedAt.getTime() + 30 * DAY).toISOString(),
      );

      await ctx.db
        .update(subscription)
        .set({ suspendedAt: new Date(), suspendedReason: 'Abuse' })
        .where(eq(subscription.organizationId, grace.organizationId));
      expect(
        (await detailOf(grace.organizationId)).billing.deletesOn,
      ).toBeNull();
    });

    it('names the Organization that pays for it, and the ones it pays for', async () => {
      await ctx.db
        .update(organization)
        .set({ paidByOrganizationId: grace.organizationId })
        .where(eq(organization.id, lin.organizationId));
      await ctx.db.insert(subscription).values({
        organizationId: lin.organizationId,
        firstAttachedAt: new Date(),
      });

      expect(await detailOf(lin.organizationId)).toMatchObject({
        paidBy: { id: grace.organizationId, name: 'Hopper Labs' },
        attached: [],
      });
      expect(await detailOf(grace.organizationId)).toMatchObject({
        paidBy: null,
        attached: [{ id: lin.organizationId, name: 'Wu Contracting' }],
      });
    });

    it('lists every person with their role, email verified, sign-in method, 2FA, join date and last sign-in, newest sign-in first, and never an Agent', async () => {
      const ida = await signUpMember(http, grace.cookie, {
        email: 'ida@example.com',
        name: 'Ida Rhodes',
        role: 'admin',
      });
      const agent = await request(http)
        .post('/agents')
        .set('Cookie', grace.cookie)
        .send({ name: 'deploy-bot' });
      expect(agent.status).toBe(201);
      const agentId = (agent.body as { agent: { id: string } }).agent.id;
      // Arrangement only: fixed facts to read back, and an Agent row that
      // somehow carries the newest sign-in of all.
      await ctx.db
        .update(user)
        .set({ lastSignInAt: new Date('2026-12-10T08:12:00.000Z') })
        .where(eq(user.id, grace.id));
      await ctx.db
        .update(user)
        .set({
          lastSignInAt: new Date('2026-12-12T15:21:00.000Z'),
          twoFactorEnabled: true,
          emailVerified: false,
        })
        .where(eq(user.id, ida.id));
      await ctx.db
        .update(user)
        .set({ lastSignInAt: new Date('2026-12-13T06:58:00.000Z') })
        .where(eq(user.id, agentId));
      await ctx.db
        .update(member)
        .set({ createdAt: new Date('2026-10-01T09:00:00.000Z') })
        .where(eq(member.userId, grace.id));
      await ctx.db
        .update(member)
        .set({ createdAt: new Date('2026-11-02T09:00:00.000Z') })
        .where(
          and(
            eq(member.userId, ida.id),
            eq(member.organizationId, grace.organizationId),
          ),
        );

      const { people } = await detailOf(grace.organizationId);

      expect(people).toEqual([
        {
          id: ida.id,
          name: 'Ida Rhodes',
          email: 'ida@example.com',
          role: 'admin',
          emailVerified: false,
          twoFactorEnabled: true,
          signInMethods: ['password'],
          joinedAt: '2026-11-02T09:00:00.000Z',
          lastSignInAt: '2026-12-12T15:21:00.000Z',
        },
        {
          id: grace.id,
          name: 'Grace Hopper',
          email: 'grace@example.com',
          role: 'owner',
          emailVerified: true,
          twoFactorEnabled: false,
          signInMethods: ['password'],
          joinedAt: '2026-10-01T09:00:00.000Z',
          lastSignInAt: '2026-12-10T08:12:00.000Z',
        },
      ]);
      expect(JSON.stringify(people)).not.toContain(agentId);
    });

    it("reads a person's sign-in method from their account rows, and lists one who never signed in last", async () => {
      // Arrangement only: a person who signs in through their Organization's
      // SSO provider and has no password, and one with both.
      const [ada] = await ctx.db
        .insert(user)
        .values({
          firstName: 'Ada',
          lastName: 'Lovelace',
          email: 'ada@example.com',
          emailVerified: true,
          updatedAt: new Date(),
        })
        .returning({ id: user.id });
      await ctx.db.insert(member).values({
        organizationId: grace.organizationId,
        userId: ada.id,
        role: 'member',
        createdAt: new Date('2026-11-05T09:00:00.000Z'),
      });
      const now = new Date();
      await ctx.db.insert(account).values([
        {
          providerId: 'hopper-okta',
          accountId: 'okta|ada',
          userId: ada.id,
          createdAt: now,
          updatedAt: now,
        },
        {
          providerId: 'hopper-okta',
          accountId: 'okta|grace',
          userId: grace.id,
          createdAt: now,
          updatedAt: now,
        },
      ]);

      const { people } = await detailOf(grace.organizationId);

      expect(
        people.map(({ email, signInMethods, lastSignInAt }) => ({
          email,
          signInMethods,
          signedIn: lastSignInAt !== null,
        })),
      ).toEqual([
        {
          email: 'grace@example.com',
          signInMethods: ['password', 'sso'],
          signedIn: true,
        },
        { email: 'ada@example.com', signInMethods: ['sso'], signedIn: false },
      ]);
    });

    it('shows nothing from inside a Project: no Server address, Project, Environment or Cloud account', async () => {
      await givenHopperLabsHoldings();

      const res = await detail(grace.organizationId);

      expect(res.status).toBe(200);
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('203.0.113');
      expect(text).not.toContain('shop');
      expect(text).not.toContain('Production AWS');
      expect(text).not.toContain('123456789012');
      expect(text).not.toContain('eu-central-1');
    });

    it('answers 404 for an Organization that does not exist', async () => {
      const res = await detail('org_does_not_exist');

      expect(res.status).toBe(404);
    });

    it('records nothing in any audit log for viewing', async () => {
      const before = await request(http)
        .get('/audit-logs')
        .set('Cookie', staffCookie);

      expect((await detail(grace.organizationId)).status).toBe(200);

      const after = await request(http)
        .get('/audit-logs')
        .set('Cookie', staffCookie);
      expect(before.status).toBe(200);
      expect(after.body).toEqual(before.body);
    });
  });

  describe('for anybody else', () => {
    it('refuses an owner of another Organization, even for their own', async () => {
      for (const id of [lin.organizationId, grace.organizationId]) {
        const res = await detail(id, grace.cookie);

        expect(res.status).toBe(403);
        expect(res.body).toMatchObject({ message: OPERATOR_REFUSAL });
      }
    });

    it('refuses a member of the Instance organization below admin', async () => {
      const member = await signUpMember(http, staffCookie, {
        email: 'ops-member@octabyte.test',
        role: 'member',
      });

      const res = await detail(grace.organizationId, member.cookie);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ message: OPERATOR_REFUSAL });
    });

    it("refuses an Agent key, even one of the Instance organization's", async () => {
      const created = await request(http)
        .post('/agents')
        .set('Cookie', staffCookie)
        .send({ name: 'ops-bot' });
      expect(created.status).toBe(201);
      const { key } = created.body as { key: string };

      const res = await request(http)
        .get(`/operator/organizations/${grace.organizationId}`)
        .set('x-api-key', key);

      expect(res.status).toBe(403);
      expect(res.body).toMatchObject({ code: 'AGENT_NOT_ALLOWED_HERE' });
    });

    it('refuses a caller who is not signed in', async () => {
      const res = await request(http).get(
        `/operator/organizations/${grace.organizationId}`,
      );

      expect(res.status).toBe(401);
    });
  });

  describe('on a Self-hosted instance', () => {
    it('does not exist, even for the Instance organization owner', async () => {
      jest
        .spyOn(ctx.app.get(InstanceMode), 'isHosted', 'get')
        .mockReturnValue(false);

      const res = await detail(grace.organizationId);

      expect(res.status).toBe(404);
    });
  });
});
