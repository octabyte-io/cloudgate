/**
 * The API's public origin, from `CLOUDGATE_API_URL` (ADR-0082).
 *
 * The browser dials the six gateways there directly — the console proxies no
 * WebSockets — so this is the one address a page needs that is not its own,
 * except on a saved console domain, where Traefik routes the gateways and a
 * page dials its own origin ({@link pageApiOrigin}). It is read when the
 * console starts, not when it is built: one build serves every instance, and
 * changing the address is a restart.
 *
 * Here rather than in `src/lib/config.ts` because `server.mjs` refuses a bad
 * value before Next is even prepared, and it runs as plain Node with no
 * TypeScript; the root layout reads it through the same function, so the two
 * cannot disagree about what is acceptable.
 *
 * **Refused, not defaulted, when it is missing.** A default of
 * `http://localhost:4000` is what the old build-time variable fell back to, and
 * it produced a console that signs in and serves REST while every live feed
 * dials the operator's own machine. Anything but `http:` or `https:` is
 * refused too: the gateways are dialled on `ws:` or `wss:`, and there is no
 * other scheme to swap.
 *
 * @param {string | undefined} value
 * @returns {string} the origin, with no trailing slash or path
 */
export function apiOriginFrom(value) {
  const trimmed = value?.trim();
  if (!trimmed) {
    throw new Error(
      "CLOUDGATE_API_URL is not set. Set it to the API's public address, such as http://203.0.113.10:4000, in /etc/default/cloudgate-console on an install, then start the console again.",
    );
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    parsed = null;
  }
  if (!parsed || (parsed.protocol !== "http:" && parsed.protocol !== "https:")) {
    throw new Error(
      `CLOUDGATE_API_URL must be an http:// or https:// address, such as http://203.0.113.10:4000, not ${JSON.stringify(value)}.`,
    );
  }
  return parsed.origin;
}

/**
 * The API origin a page is handed, chosen per request: the saved console
 * domain's own origin when the request arrived on that host, and the origin
 * the console was started with (`CLOUDGATE_API_URL`) anywhere else.
 *
 * On the console domain Traefik sends the six socket paths to the API, so the
 * page dials its own origin and carries the session cookie the domain's
 * sign-in set. On the install address nothing routes those paths, so the
 * started origin stays the answer there, and a DNS mistake on the domain never
 * takes the install address's live screens with it.
 *
 * @param {string} started the origin the console was started with
 * @param {string | null | undefined} requestHost the request's `Host`
 * @param {string | null} consoleOrigin the saved console domain's origin
 * @returns {string}
 */
export function pageApiOrigin(started, requestHost, consoleOrigin) {
  if (!consoleOrigin || !requestHost) return started;
  return isConsoleHost(consoleOrigin, requestHost) ? consoleOrigin : started;
}

/**
 * Whether `requestHost` names the console domain's host, both read as a URL
 * reads them: lower case, and the scheme's default port dropped, so
 * `Console.Example.com:443` is `https://console.example.com`'s host. The
 * backend's `isConsoleHost` (`backend/src/settings/console-origin.ts`) is the
 * same rule for `GET /settings/about`, so the page and the CLI are handed the
 * same address for the same host. A host no URL can hold matches nothing.
 *
 * @param {string} consoleOrigin
 * @param {string} requestHost
 * @returns {boolean}
 */
function isConsoleHost(consoleOrigin, requestHost) {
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

/** How long one read of the console domain serves every page rendered after it. */
const CONSOLE_ORIGIN_TTL_MS = 5_000;
/** A read that has not answered by then is a failed one: a page waits on it. */
const CONSOLE_ORIGIN_TIMEOUT_MS = 2_000;

/**
 * A reader of the saved console domain's origin, off the backend's
 * `GET /settings/about` over loopback.
 *
 * **Cached briefly** because every page render asks, and a saved domain
 * changes about never; five seconds is short enough that a page opened just
 * after a save already dials the new domain. **`null` when the read fails**,
 * so a backend that is down or too old to answer `consoleOrigin` leaves every
 * page on `CLOUDGATE_API_URL`, the address that worked before.
 *
 * @param {{ url: string, fetch?: typeof fetch, now?: () => number }} options
 * @returns {() => Promise<string | null>}
 */
export function consoleOriginReader({
  url,
  fetch: fetchFn = fetch,
  now = Date.now,
}) {
  /** @type {{ at: number, value: Promise<string | null> } | null} */
  let cached = null;

  async function read() {
    try {
      const res = await fetchFn(url, {
        cache: "no-store",
        signal: AbortSignal.timeout(CONSOLE_ORIGIN_TIMEOUT_MS),
      });
      if (!res.ok) return null;
      const body = await res.json();
      return typeof body?.consoleOrigin === "string" ? body.consoleOrigin : null;
    } catch {
      return null;
    }
  }

  return () => {
    const at = now();
    if (!cached || at - cached.at >= CONSOLE_ORIGIN_TTL_MS) {
      cached = { at, value: read() };
    }
    return cached.value;
  };
}
