import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import { gettingStartedDismissal } from '../db/schema';
import { InstanceMode } from '../instance-mode/instance-mode.service';
import type { InstanceModeName } from '../instance-mode/instance-mode';
import { PermissionService } from '../rbac/permission.service';
import type { PermissionCtx } from '../rbac/permission.service';
import { STEP_DONE, STEP_IDS } from './getting-started-steps';
import type { StepId } from './getting-started-steps';

/** What `GET /getting-started` answers: everything the checklist draws. */
export interface GettingStarted {
  mode: InstanceModeName;
  /** Whether the caller dismissed it in this Organization. */
  dismissed: boolean;
  steps: { id: StepId; done: boolean }[];
}

/**
 * The **Getting started checklist** of the caller's active Organization: its
 * steps with whether each is done, and the caller's own dismissal (spec
 * #205). Only an Owner or an Admin is shown it, so only they may read or
 * dismiss it; everyone else is refused, an Agent before it gets here.
 */
@Injectable()
export class GettingStartedService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly permissions: PermissionService,
    private readonly instanceMode: InstanceMode,
  ) {}

  /** The steps, the mode and the dismissal, scoped to the caller's active Organization. */
  async read(ctx: PermissionCtx): Promise<GettingStarted> {
    await this.assertOwnerOrAdmin(ctx);
    const organizationId = ctx.session.activeOrganizationId;
    const [done, dismissal] = await Promise.all([
      Promise.all(STEP_IDS.map((id) => STEP_DONE[id](this.db, organizationId))),
      this.db
        .select({ id: gettingStartedDismissal.gettingStartedDismissalId })
        .from(gettingStartedDismissal)
        .where(this.ownDismissal(ctx))
        .limit(1),
    ]);
    return {
      mode: this.instanceMode.mode,
      dismissed: dismissal.length > 0,
      steps: STEP_IDS.map((id, index) => ({ id, done: done[index] })),
    };
  }

  /** Hides it for the caller in their active Organization; a second time is the same. */
  async dismiss(ctx: PermissionCtx): Promise<void> {
    await this.assertOwnerOrAdmin(ctx);
    await this.db
      .insert(gettingStartedDismissal)
      .values({
        userId: ctx.user.id,
        organizationId: ctx.session.activeOrganizationId,
      })
      .onConflictDoNothing();
  }

  /** Show Getting started: undoes the caller's own dismissal there. */
  async show(ctx: PermissionCtx): Promise<void> {
    await this.assertOwnerOrAdmin(ctx);
    await this.db.delete(gettingStartedDismissal).where(this.ownDismissal(ctx));
  }

  private ownDismissal(ctx: PermissionCtx) {
    return and(
      eq(gettingStartedDismissal.userId, ctx.user.id),
      eq(
        gettingStartedDismissal.organizationId,
        ctx.session.activeOrganizationId,
      ),
    );
  }

  private async assertOwnerOrAdmin(ctx: PermissionCtx): Promise<void> {
    const caller = await this.permissions.findMember(ctx);
    if (caller.role !== 'owner' && caller.role !== 'admin') {
      throw new ForbiddenException(
        'Only owners and admins can see Getting started',
      );
    }
  }
}
