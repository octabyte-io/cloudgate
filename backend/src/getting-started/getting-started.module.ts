import { Module } from '@nestjs/common';
import { GettingStartedController } from './getting-started.controller';
import { GettingStartedService } from './getting-started.service';

/**
 * The Getting started checklist's read and dismissal. `PermissionService`
 * and `InstanceMode` are both `@Global()`, so this imports nothing.
 */
@Module({
  controllers: [GettingStartedController],
  providers: [GettingStartedService],
})
export class GettingStartedModule {}
