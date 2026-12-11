import { Logger } from '@nestjs/common';
import { asc } from 'drizzle-orm';

import type { DrizzleDB } from '../db/drizzle.module';
import { webServerSettings } from './settings.schema';

const logger = new Logger('ConsoleOrigin');

/**
 * The origin a browser on the console domain sends.
 *
 * No port, and that is the install's contract rather than a guess: the routers
 * `createWebServerConfig` writes sit on Traefik's `web` and `websecure`
 * entrypoints, which `deploy/install.sh` publishes on 80 and 443 — the default
 * ports, which an origin omits. `new URL` is what lower-cases the host, the way
 * the browser does before better-auth compares it.
 */
export function consoleOriginOf(host: string, https: boolean): string {
  return new URL(`${https ? 'https' : 'http'}://${host}`).origin;
}

/**
 * The saved console domain's origin, read from the web-server settings row on
 * every call so a change or a clear takes effect at once; `null` when no
 * console domain is saved. The one reader of that row for the sign-in gate
 * (`trustedOriginsNow`) and `GET /settings/about` alike.
 *
 * A plain select rather than `SettingsService.getWebServerSettings`, which
 * *creates* the row when it is missing: an anonymous request must not write.
 *
 * A failed read answers `null` too, and so does a stored host no URL can hold:
 * the origin is left out of the trusted list rather than failing the request,
 * the way `resolveTrustedOrigins` falls back to the configured list, and the
 * public answer still comes while the database is down. It runs on every
 * `/api/auth` request, so a failure is one warning line, never a stack.
 */
export async function savedConsoleOrigin(
  db: DrizzleDB,
): Promise<string | null> {
  try {
    // The singleton, picked the way `SettingsService.getWebServerSettings`
    // picks it.
    const [row] = await db
      .select({
        host: webServerSettings.host,
        https: webServerSettings.https,
      })
      .from(webServerSettings)
      .orderBy(asc(webServerSettings.createdAt))
      .limit(1);
    return row?.host ? consoleOriginOf(row.host, row.https) : null;
  } catch (error) {
    logger.warn(
      `Could not read the console domain, so its origin is left out: ${String(error)}`,
    );
    return null;
  }
}

/**
 * Whether `requestHost` names the console domain's host, both read as a URL
 * reads them: lower case, and the scheme's default port dropped, so
 * `Console.Example.com:443` is `https://console.example.com`'s host. The
 * console's `pageApiOrigin` (`frontend/server/api-origin.mjs`) is the same
 * rule, so a page and the CLI are handed the same address for the same host.
 * A host no URL can hold matches nothing.
 */
export function isConsoleHost(
  consoleOrigin: string,
  requestHost: string,
): boolean {
  try {
    const consoleUrl = new URL(consoleOrigin);
    return (
      new URL(`${consoleUrl.protocol}//${requestHost.trim()}`).host ===
      consoleUrl.host
    );
  } catch {
    return false;
  }
}
