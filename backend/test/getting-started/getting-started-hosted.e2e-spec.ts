// The Hosted instance. Set before the app module is imported: ConfigModule
// snapshots the environment on first load.
import { useHostedMode } from '../utils/hosted-mode';
useHostedMode();

import { eq } from 'drizzle-orm';
import request from 'supertest';
import { App } from 'supertest/types';

import { boughtServer, cloudAccount, server } from '../../src/db/schema';
import { MailService } from '../../src/mail/mail.service';
import {
  MailRecorder,
  openHostedSignUp,
  signUpHostedCustomer,
} from '../utils/hosted-sign-up';
import type { HostedCustomer } from '../utils/hosted-sign-up';
import { createTestApp, TestAppContext } from '../utils/test-app';

jest.setTimeout(180_000);

/**
 * The Getting started checklist on the Hosted instance (spec #205): its five
 * steps and no Self-hosted one, and the Server step done only by a Server the
 * Organization can deploy onto. Its own file because hosted mode is read once,
 * when the app module is first imported.
 */

interface GettingStarted {
  mode: string;
  steps: { id: string; done: boolean }[];
}

describe('Getting started on the Hosted instance (e2e)', () => {
  let ctx: TestAppContext;
  let http: App;
  const mail = new MailRecorder();
  let grace: HostedCustomer;
  let instanceOrganizationId: string;

  beforeAll(async () => {
    ctx = await createTestApp({
      overrideProviders: [{ provide: MailService, useValue: mail }],
    });
    http = ctx.app.getHttpServer() as App;
  });

  afterAll(async () => {
    await ctx?.teardown();
  });

  beforeEach(async () => {
    await ctx.resetDb();
    mail.clear();
    instanceOrganizationId = (await openHostedSignUp(ctx.db)).organizationId;
    grace = await signUpHostedCustomer(http, mail, {
      name: 'Grace Hopper',
      email: 'grace@example.com',
      password: 'super-secret-password',
      organizationName: 'Hopper Labs',
    });
  });

  async function read(): Promise<GettingStarted> {
    const res = await request(http)
      .get('/getting-started')
      .set('Cookie', grace.cookie);
    expect(res.status).toBe(200);
    return res.body as GettingStarted;
  }

  async function serverDone(): Promise<boolean> {
    const step = (await read()).steps.find((one) => one.id === 'server');
    if (!step) throw new Error('no server step');
    return step.done;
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
        organizationId: grace.organizationId,
        ...values,
      })
      .returning({ serverId: server.serverId });
    return row.serverId;
  }

  it('never shows the console domain, email or second Server steps', async () => {
    const body = await read();

    expect(body.mode).toBe('hosted');
    expect(body.steps.map((step) => step.id)).toEqual([
      'server',
      'deploy',
      'domain',
      'invite',
      'alerts',
    ]);
  });

  describe('Get a Server', () => {
    it('is not done before the Organization has a Server', async () => {
      expect(await serverDone()).toBe(false);
    });

    it('is done once the Organization has a Server it added', async () => {
      await addServer();

      expect(await serverDone()).toBe(true);
    });

    it('is not done by a build Server, which nothing is deployed onto', async () => {
      await addServer({ serverType: 'build' });

      expect(await serverDone()).toBe(false);
    });

    it('is not done by a Bought Server until it is Ready', async () => {
      const [bought] = await ctx.db
        .insert(boughtServer)
        .values({
          organizationId: grace.organizationId,
          name: 'helsinki-1',
          stage: 'setting_up',
          serverType: 'cax11',
          location: 'hel1',
          termsAcceptedBy: grace.id,
          termsAcceptedAt: new Date(),
        })
        .returning({ id: boughtServer.id });
      await addServer({ serverId: bought.id, name: 'helsinki-1' });
      await ctx.db
        .update(boughtServer)
        .set({ serverId: bought.id })
        .where(eq(boughtServer.id, bought.id));

      expect(await serverDone()).toBe(false);

      await ctx.db
        .update(boughtServer)
        .set({ stage: 'ready' })
        .where(eq(boughtServer.id, bought.id));

      expect(await serverDone()).toBe(true);
    });

    it('stays done while a Ready Bought Server is changing size', async () => {
      const [bought] = await ctx.db
        .insert(boughtServer)
        .values({
          organizationId: grace.organizationId,
          name: 'helsinki-1',
          stage: 'changing',
          serverType: 'cax11',
          location: 'hel1',
          termsAcceptedBy: grace.id,
          termsAcceptedAt: new Date(),
        })
        .returning({ id: boughtServer.id });
      await addServer({ serverId: bought.id, name: 'helsinki-1' });
      await ctx.db
        .update(boughtServer)
        .set({ serverId: bought.id })
        .where(eq(boughtServer.id, bought.id));

      expect(await serverDone()).toBe(true);
    });

    it('is done once the Organization has a Cloud account to deploy onto', async () => {
      await ctx.db.insert(cloudAccount).values({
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
      });

      expect(await serverDone()).toBe(true);
    });

    it("is not done by another Organization's Server", async () => {
      await addServer({ organizationId: instanceOrganizationId });

      expect(await serverDone()).toBe(false);
    });
  });
});
