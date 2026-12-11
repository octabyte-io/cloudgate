import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { About } from 'api-schemas';

import type { Env } from '../common/config/env.schema';
import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import { InstanceMode } from '../instance-mode/instance-mode.service';
import { isConsoleHost, savedConsoleOrigin } from './console-origin';
import { CLOUDGATE_VERSION } from './version';

/** Just the headers {@link AboutService.about} reads. */
export interface AboutRequestHeaders {
  host?: string;
  'x-forwarded-host'?: string;
}

/**
 * The public "this is a Cloudgate" answer: the product, the server version,
 * the API's origin for the host it was asked on, the saved console domain's
 * origin and the instance mode.
 *
 * The console domain is the one thing here off the database, and a failed
 * read of it answers as if none were saved: the answer still comes while the
 * database is down, which is when the CLI most needs to tell a Cloudgate from
 * anything else, and `CLOUDGATE_API_URL` is the address that works then.
 */
@Injectable()
export class AboutService {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly instanceMode: InstanceMode,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /** What `GET /settings/about` answers; public, so nothing else off the install. */
  async about(headers: AboutRequestHeaders): Promise<Required<About>> {
    const configured = this.config.get('CLOUDGATE_API_URL', { infer: true });
    const consoleOrigin = await savedConsoleOrigin(this.db);
    const onConsoleHost =
      consoleOrigin !== null &&
      isConsoleHost(consoleOrigin, hostArrivedOn(headers));
    return {
      product: 'cloudgate',
      version: CLOUDGATE_VERSION,
      apiUrl: onConsoleHost
        ? consoleOrigin
        : configured
          ? new URL(configured).origin
          : null,
      consoleOrigin,
      mode: this.instanceMode.mode,
    };
  }
}

/**
 * The host the browser used. Through the console's `/backend` rewrite that is
 * `x-forwarded-host`, which Next stamps with it, and the request's own `Host`
 * is the console's loopback hop; asked directly, it is `Host`. Only the first
 * hop of a chain is the browser's; `isConsoleHost` compares it with the domain.
 *
 * Believing a forged `x-forwarded-host` is harmless here: the answer is
 * public, and a forger only changes which address *its own* answer names.
 */
function hostArrivedOn(headers: AboutRequestHeaders): string {
  return (headers['x-forwarded-host'] || headers.host || '')
    .split(',')[0]
    .trim();
}
