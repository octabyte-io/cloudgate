import { eq } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';

import { ApplicationsService } from '../../src/applications/applications.service';
import {
  deployment,
  domain,
  invitation,
  notification,
  server,
  webServerSettings,
} from '../../src/db/schema';
import { EnvironmentsService } from '../../src/environments/environments.service';
import type { PermissionCtx } from '../../src/rbac/permission.service';
import { ProjectsService } from '../../src/projects/projects.service';
import {
  createOrganization,
  secondOrganizationOwner,
  signUpMember,
} from '../utils/test-auth';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(120_000);

// No mail sender on this Instance, so the email step is not done here; it is
// done in `getting-started-email.e2e-spec.ts`, which sets one. Its own file
// because ConfigModule snapshots the environment when app.module is first
// imported, so MAIL_PROVIDER cannot vary within one suite.
const providerBefore = process.env.MAIL_PROVIDER;
delete process.env.MAIL_PROVIDER;

/**
 * The Getting started checklist's one read and its dismissal (spec #205).
 * Every step is done from data, so each test writes the row the step's rule
 * names and reads the step back; nothing is ticked by a route.
 */

const owner = {
  name: 'Grace Hopper',
  email: 'grace@example.com',
  password: 'super-secret-password',
};

/** The Owner-or-Admin refusal, hand-written (§1.7). */
const REFUSAL = 'Only owners and admins can see Getting started';

/**
 * The Self-hosted steps, in the spec's order: the Hosted five with the
 * console domain and email after Deploy, and the optional second Server last.
 * The Hosted instance's own are `getting-started-hosted.e2e-spec.ts`'s.
 */
const SELF_HOSTED_STEPS = [
  'server',
  'deploy',
  'console-domain',
  'email',
  'domain',
  'invite',
  'alerts',
  'second-server',
];

interface GettingStarted {
  mode: string;
  dismissed: boolean;
  steps: { id: string; done: boolean }[];
}

describe('Getting started (e2e)', () => {
  let ctx: TestAppContext;
  let http: App;
  let ownerCookie: string;
  let ownerId: string;
  let organizationId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    http = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx.teardown();
    if (providerBefore !== undefined) {
      process.env.MAIL_PROVIDER = providerBefore;
    }
  });

  beforeEach(async () => {
    await ctx.resetDb();
    const res = await request(http).post('/api/auth/sign-up/email').send(owner);
    expect(res.status).toBe(200);
    ownerCookie = res.headers['set-cookie'];
    ownerId = (res.body as { user: { id: string } }).user.id;
    const active = await request(http)
      .get('/organizations/active')
      .set('Cookie', ownerCookie);
    organizationId = (active.body as { id: string }).id;
  });

  async function read(cookie = ownerCookie): Promise<GettingStarted> {
    const res = await request(http)
      .get('/getting-started')
      .set('Cookie', cookie);
    expect(res.status).toBe(200);
    return res.body as GettingStarted;
  }

  async function done(step: string, cookie = ownerCookie): Promise<boolean> {
    const found = (await read(cookie)).steps.find((one) => one.id === step);
    if (!found) throw new Error(`no ${step} step`);
    return found.done;
  }

  const ownerCtx = (): PermissionCtx => ({
    user: { id: ownerId },
    session: { activeOrganizationId: organizationId },
  });

  /** A Project, an Environment and one Application in it, through the services. */
  async function application(appName = 'web') {
    const project = await ctx.app
      .get(ProjectsService)
      .create(ownerCtx(), { name: 'shop' });
    const environment = await ctx.app
      .get(EnvironmentsService)
      .create(ownerCtx(), {
        name: 'production',
        projectId: project.projectId,
      });
    return ctx.app.get(ApplicationsService).create(ownerCtx(), {
      name: 'Web',
      appName,
      environmentId: environment.environmentId,
    });
  }

  async function addServer(
    values: Partial<typeof server.$inferInsert> = {},
  ): Promise<string> {
    const [row] = await ctx.db
      .insert(server)
      .values({
        name: 'frankfurt-1',
        ipAddress: '203.0.113.10',
        port: 22,
        organizationId,
        ...values,
      })
      .returning({ serverId: server.serverId });
    return row.serverId;
  }

  describe('the read', () => {
    it('answers the eight Self-hosted steps in order, with the mode and no dismissal', async () => {
      const body = await read();

      expect(body.steps.map((step) => step.id)).toEqual(SELF_HOSTED_STEPS);
      expect(body.mode).toBe('self-hosted');
      expect(body.dismissed).toBe(false);
      for (const step of ['deploy', 'domain', 'invite', 'alerts']) {
        expect(await done(step)).toBe(false);
      }
    });

    it('answers an Admin', async () => {
      const admin = await signUpMember(http, ownerCookie, {
        email: 'ada@example.com',
        role: 'admin',
      });

      expect((await read(admin.cookie)).steps).toHaveLength(8);
    });

    it('refuses a Member', async () => {
      const ida = await signUpMember(http, ownerCookie, { role: 'member' });

      const res = await request(http)
        .get('/getting-started')
        .set('Cookie', ida.cookie);

      expect(res.status).toBe(403);
      expect((res.body as { message: string }).message).toBe(REFUSAL);
    });

    // A Reader and an Operator are the Agent roles that may read (an Agent
    // holds no other); the Operator may also deploy, the most an Agent may.
    it.each([
      ['a Reader', 'agentReader'],
      ['an Operator, the Agent role that may do the most', 'agentOperator'],
    ])('refuses %s', async (_who, role) => {
      const created = await request(http)
        .post('/agents')
        .set('Cookie', ownerCookie)
        .send({ name: 'deploy-bot', role });
      expect(created.status).toBe(201);

      const res = await request(http)
        .get('/getting-started')
        .set('x-api-key', (created.body as { key: string }).key);

      expect(res.status).toBe(403);
    });

    it("answers the console domain and email steps to an Owner who holds the Instance's authority", async () => {
      const ids = (await read()).steps.map((step) => step.id);

      expect(ids).toContain('console-domain');
      expect(ids).toContain('email');
    });

    it("leaves the console domain and email steps out for the Owner of a second Organization, who holds no authority over the Instance's", async () => {
      const mallory = await secondOrganizationOwner(http, ctx.db, ownerCookie);

      expect((await read(mallory.cookie)).steps.map((step) => step.id)).toEqual(
        SELF_HOSTED_STEPS.filter(
          (id) => id !== 'console-domain' && id !== 'email',
        ),
      );
    });
  });

  describe('Get a Server', () => {
    it("is done from the first sign-in, the platform host counting as the Organization's Server", async () => {
      expect(await done('server')).toBe(true);
    });
  });

  describe('Deploy your first app', () => {
    it('is done once one of its Services has a Deployment that succeeded', async () => {
      const app = await application();
      await ctx.db.insert(deployment).values({
        applicationId: app.applicationId,
        title: 'Build',
        status: 'error',
        logPath: '/logs/failed.log',
      });

      expect(await done('deploy')).toBe(false);

      await ctx.db.insert(deployment).values({
        applicationId: app.applicationId,
        title: 'Build',
        status: 'done',
        logPath: '/logs/done.log',
      });

      expect(await done('deploy')).toBe(true);
    });
  });

  describe('Add your own domain', () => {
    it('is done by a Domain that is not a generated host', async () => {
      const app = await application('web');
      // The shape `DomainsService` generates: the appName, six hex digits, the
      // Server's address dashed, on sslip.io.
      await ctx.db.insert(domain).values({
        host: 'web-3fa9c1-203-0-113-10.sslip.io',
        applicationId: app.applicationId,
      });

      expect(await done('domain')).toBe(false);

      await ctx.db.insert(domain).values({
        host: 'shop.example.com',
        applicationId: app.applicationId,
      });

      expect(await done('domain')).toBe(true);
    });

    it("is not done by a generated host named after a Template rather than its Service's appName", async () => {
      const app = await application('web');
      // A Template setup names the host after the Template (`uptime-kuma`),
      // not the appName Cloudgate gave the Service.
      await ctx.db.insert(domain).values({
        host: 'uptime-kuma-3fa9c1-203-0-113-10.sslip.io',
        applicationId: app.applicationId,
      });

      expect(await done('domain')).toBe(false);
    });
  });

  describe('Invite a teammate', () => {
    it('is done while an invitation is pending', async () => {
      const invite = await request(http)
        .post('/organizations/invitations')
        .set('Cookie', ownerCookie)
        .send({ email: 'ida@example.com', role: 'member' });
      expect(invite.status).toBe(201);

      expect(await done('invite')).toBe(true);
    });

    it('is done once a second person is a Member', async () => {
      const ida = await signUpMember(http, ownerCookie, { role: 'member' });
      expect(
        (
          await ctx.db
            .select({ status: invitation.status })
            .from(invitation)
            .where(eq(invitation.id, ida.invitationId))
        )[0].status,
      ).toBe('accepted');

      expect(await done('invite')).toBe(true);
    });

    it('is not done by an Agent', async () => {
      const created = await request(http)
        .post('/agents')
        .set('Cookie', ownerCookie)
        .send({ name: 'deploy-bot' });
      expect(created.status).toBe(201);

      expect(await done('invite')).toBe(false);
    });
  });

  describe('Get alerts when something breaks', () => {
    it('is done once the Organization has a notification destination', async () => {
      await ctx.db.insert(notification).values({
        name: 'ops',
        notificationType: 'slack',
        organizationId,
      });

      expect(await done('alerts')).toBe(true);
    });
  });

  describe('Set the console domain and HTTPS', () => {
    it('is done once the Instance has a console domain with HTTPS', async () => {
      await ctx.db
        .insert(webServerSettings)
        .values({ host: 'cloudgate.example.com', https: false });

      expect(await done('console-domain')).toBe(false);

      await ctx.db.update(webServerSettings).set({ https: true });

      expect(await done('console-domain')).toBe(true);
    });
  });

  describe('Set up email', () => {
    it('is not done while no mail sender is set', async () => {
      expect(await done('email')).toBe(false);
    });
  });

  describe('Add a second Server', () => {
    it('is done by a Server the Same-machine warning does not apply to', async () => {
      await addServer({
        name: 'this-box',
        ipAddress: '127.0.0.1',
        sameMachine: true,
      });

      expect(await done('second-server')).toBe(false);

      await addServer();

      expect(await done('second-server')).toBe(true);
    });

    it('is not done by a build Server, which nothing is deployed onto', async () => {
      await addServer({ serverType: 'build' });

      expect(await done('second-server')).toBe(false);
    });

    it("is not done by another Organization's Server", async () => {
      const other = await createOrganization(http, ctx.db, ownerCookie, {
        name: 'Elsewhere',
      });
      expect(other.status).toBe(201);
      await addServer({ organizationId: (other.body as { id: string }).id });

      expect(await done('second-server')).toBe(false);
    });
  });

  describe('dismissal', () => {
    async function dismiss(cookie = ownerCookie) {
      const res = await request(http)
        .post('/getting-started/dismiss')
        .set('Cookie', cookie);
      expect(res.status).toBe(204);
    }

    it('hides it for the person who dismissed it, and not for another Admin', async () => {
      const admin = await signUpMember(http, ownerCookie, {
        email: 'ada@example.com',
        role: 'admin',
      });

      await dismiss();

      expect((await read()).dismissed).toBe(true);
      expect((await read(admin.cookie)).dismissed).toBe(false);
    });

    it("hides it in that Organization only, not in the person's other one", async () => {
      await dismiss();
      const other = await createOrganization(http, ctx.db, ownerCookie, {
        name: 'Elsewhere',
      });
      expect(other.status).toBe(201);
      const switched = await request(http)
        .post('/api/auth/organization/set-active')
        .set('Cookie', ownerCookie)
        .send({ organizationId: (other.body as { id: string }).id });
      expect(switched.status).toBe(200);

      expect((await read()).dismissed).toBe(false);
    });

    it('is undone by Show Getting started', async () => {
      await dismiss();
      // A second dismissal is the same dismissal.
      await dismiss();

      const shown = await request(http)
        .post('/getting-started/show')
        .set('Cookie', ownerCookie);

      expect(shown.status).toBe(204);
      expect((await read()).dismissed).toBe(false);
    });

    it("refuses a Member's dismissal", async () => {
      const ida = await signUpMember(http, ownerCookie, { role: 'member' });

      const res = await request(http)
        .post('/getting-started/dismiss')
        .set('Cookie', ida.cookie);

      expect(res.status).toBe(403);
      expect((res.body as { message: string }).message).toBe(REFUSAL);
    });
  });
});
