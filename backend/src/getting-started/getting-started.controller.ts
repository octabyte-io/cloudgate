import {
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
} from '@nestjs/common';
import type { AuthSession } from '../auth/auth.config';
import type { ValidatedRequest } from '../auth/auth.service';
import {
  CurrentSession,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';
import type { PermissionCtx } from '../rbac/permission.service';
import { GettingStartedService } from './getting-started.service';

type Session = NonNullable<ValidatedRequest['session']>;

/** The caller's permission ctx in the session's active organization. */
function toCtx(user: AuthSession['user'], session: Session): PermissionCtx {
  if (!session.activeOrganizationId) {
    throw new ForbiddenException('No active organization');
  }
  return {
    user: { id: user.id },
    session: { activeOrganizationId: session.activeOrganizationId },
  };
}

/**
 * The Getting started checklist on the Organization home (spec #205): one
 * read for all of it, and the caller's own dismissal. No statement names
 * it, so the Owner-or-Admin rule is the service's.
 */
@Controller('getting-started')
export class GettingStartedController {
  constructor(private readonly gettingStarted: GettingStartedService) {}

  @Get()
  findOne(
    @CurrentUser() user: AuthSession['user'],
    @CurrentSession() session: Session,
  ) {
    return this.gettingStarted.findOne(toCtx(user, session));
  }

  @Post('dismiss')
  @HttpCode(204)
  dismiss(
    @CurrentUser() user: AuthSession['user'],
    @CurrentSession() session: Session,
  ) {
    return this.gettingStarted.dismiss(toCtx(user, session));
  }

  @Post('show')
  @HttpCode(204)
  show(
    @CurrentUser() user: AuthSession['user'],
    @CurrentSession() session: Session,
  ) {
    return this.gettingStarted.show(toCtx(user, session));
  }
}
