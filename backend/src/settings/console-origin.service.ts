import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isOriginTrustedNow } from '../auth/auth.config';
import type { Auth } from '../auth/auth.config';
import { AUTH } from '../auth/auth.constants';
import type { Env } from '../common/config/env.schema';
import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import { consoleOriginOf } from './console-origin';

/**
 * The console domain as a browser signing in on it sees it, and whether the
 * backend will let that browser in.
 */
export interface ConsoleOriginTrust {
  /** What a browser on the console domain sends in `Origin`. */
  origin: string;
  /**
   * Whether better-auth accepts a request from {@link origin} right now. The
   * saved console domain's origin is on the gate's list in every mode
   * (`trustedOriginsNow`), so this is `false` only when the settings row could
   * not be read there, and then every sign-in on the console domain is refused
   * `403 INVALID_ORIGIN`.
   */
  trusted: boolean;
}

/**
 * Answers whether the console domain's origin is trusted, for the settings row
 * the Console domain and Console routing cards render.
 *
 * The answer is asked of the gate itself (`isOriginTrustedNow`) rather than
 * assumed from the row, so the flag and the refusal cannot disagree.
 *
 * Its own injectable rather than a `SettingsService` method because it is the
 * one thing on the settings row that has to reach into auth; everything else
 * there is the row.
 */
@Injectable()
export class ConsoleOriginService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    @Inject(AUTH) private readonly auth: Auth,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /** `null` when no console domain is set — there is nothing to sign in on. */
  async trustOf(row: {
    host: string | null;
    https: boolean;
  }): Promise<ConsoleOriginTrust | null> {
    if (!row.host) return null;
    const origin = consoleOriginOf(row.host, row.https);
    // The same two keys `AuthModule` hands `createAuth`, read from the same
    // validated snapshot, so the list asked here is the list the gate uses.
    const trusted = await isOriginTrustedNow(
      this.auth,
      this.db,
      {
        baseURL: this.config.get('BETTER_AUTH_URL', { infer: true }),
        trustedOrigins: this.config.get('TRUSTED_ORIGINS', { infer: true }),
      },
      origin,
    );
    return { origin, trusted };
  }
}
