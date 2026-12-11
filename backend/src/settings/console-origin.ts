import type { DrizzleDB } from '../db/drizzle.module';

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
 * console domain is saved.
 *
 * A failed read answers `null` too: the origin is left out of the trusted list
 * rather than failing the request, the way `resolveTrustedOrigins` falls back to
 * the configured list.
 */
export async function savedConsoleOrigin(
  db: DrizzleDB,
): Promise<string | null> {
  try {
    // The singleton, picked the way `SettingsService.getWebServerSettings`
    // picks it.
    const row = await db.query.webServerSettings.findFirst({
      columns: { host: true, https: true },
      orderBy: (settings, { asc }) => [asc(settings.createdAt)],
    });
    return row?.host ? consoleOriginOf(row.host, row.https) : null;
  } catch (error) {
    console.error('Failed to read the console domain:', error);
    return null;
  }
}
