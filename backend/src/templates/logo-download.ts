import { createHash } from 'node:crypto';

import type { FetchClient } from '../git-providers/fetch.provider';
import { readCapped, REDIRECTS } from './catalogue-download';
import { LOGO_MAX_BYTES } from './check';
import type { NamedLogo, TemplateLogo } from './check';

/** How long one logo fetch may take, redirects and body included. */
export const LOGO_TIMEOUT_MS = 10_000;

/** Redirects followed on the Logo address's own host. */
const MAX_REDIRECTS = 5;

/** The content type each logo type is fetched and served as. */
export const LOGO_MEDIA_TYPES = {
  svg: 'image/svg+xml',
  png: 'image/png',
} as const satisfies Record<NamedLogo['type'], TemplateLogo['mediaType']>;

/** What one fetch of a logo came to: the logo the index named, or why not. */
export type LogoDownload =
  | { readonly ok: true; readonly logo: TemplateLogo }
  | {
      readonly ok: false;
      readonly reason: string;
      /**
       * Set when the Logo address answered 429 or a 5xx, so a run of
       * fetches backs off before the next: how long its `Retry-After`
       * asks for, or null when it sent none or one that cannot be read.
       */
      readonly busy?: { readonly retryAfterMs: number | null };
    };

/**
 * Where a named logo is fetched from: `<Logo address><sha256>.<svg|png>`
 * (ADR-0099). Only the sha256 and type come from the catalogue, and its
 * index holds them to 64 hex digits and one of two words.
 */
export function logoUrl(logoAddress: string, named: NamedLogo): string {
  return `${logoAddress}${named.sha256}.${named.type}`;
}

/**
 * How long a `Retry-After` header asks a client to wait, in milliseconds:
 * whole seconds, or an HTTP date (RFC 9110 §10.2.3). Null for no header or
 * one that is neither; a date already past is no wait.
 */
export function retryAfterMs(
  header: string | null,
  now = Date.now(),
): number | null {
  const value = header?.trim();
  if (!value) return null;
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  // An HTTP date names its day and month; `Date.parse` alone reads `-5` as a year.
  const at = /[a-z]/i.test(value) ? Date.parse(value) : Number.NaN;
  return Number.isNaN(at) ? null : Math.max(0, at - now);
}

/**
 * Fetches the logo `named` from `logoAddress`, and returns it only if it is
 * that logo (ADR-0099):
 *
 * - through the catalogue's own fetch client, within 10 seconds;
 * - following a redirect only on the Logo address's own host, since a
 *   redirect elsewhere would make the backend dial a host no operator named,
 *   and never from https to http;
 * - with the content type the index names, so a page served in its place
 *   is not kept as a logo;
 * - reading at most 100 KB, counted while streaming, and refusing a larger
 *   `content-length` before the body;
 * - kept only when its size and sha256 are the ones the index names.
 */
export async function downloadLogo(
  fetchClient: FetchClient,
  logoAddress: string,
  named: NamedLogo,
): Promise<LogoDownload> {
  const url = logoUrl(logoAddress, named);
  const { host } = new URL(url);
  const mediaType = LOGO_MEDIA_TYPES[named.type];
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, LOGO_TIMEOUT_MS);
  const refused = (
    why: string,
  ): Extract<LogoDownload, { readonly ok: false }> => ({
    ok: false,
    reason: `The logo ${url} was not kept: ${why}`,
  });

  try {
    let address = url;
    for (let hop = 0; ; hop++) {
      const response = await fetchClient(address, {
        redirect: 'manual',
        signal: controller.signal,
      });
      const location = response.headers.get('location');
      if (REDIRECTS.has(response.status) && location) {
        await response.body?.cancel();
        if (hop === MAX_REDIRECTS) return refused('too many redirects');
        const next = new URL(location, address);
        if (
          next.host !== host ||
          (next.protocol !== 'https:' && next.protocol !== 'http:')
        ) {
          return refused(`it redirected off ${host}`);
        }
        // An https address's answer is not taken over plain http: anyone on
        // the path could then serve the logo, or the redirect, in its place.
        if (
          new URL(address).protocol === 'https:' &&
          next.protocol === 'http:'
        ) {
          return refused('it redirected from https to http');
        }
        address = next.toString();
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        const failure = refused(`it answered HTTP ${response.status}`);
        if (response.status !== 429 && response.status < 500) return failure;
        return {
          ...failure,
          busy: {
            retryAfterMs: retryAfterMs(response.headers.get('retry-after')),
          },
        };
      }
      const served = response.headers
        .get('content-type')
        ?.split(';')[0]
        .trim()
        .toLowerCase();
      if (served !== mediaType) {
        await response.body?.cancel();
        return refused(
          `it is ${served ?? 'of no type'}, and the catalogue names ${mediaType}`,
        );
      }
      const bytes = await readCapped(response, controller, LOGO_MAX_BYTES);
      if (bytes === null) {
        return refused(`it is larger than ${LOGO_MAX_BYTES / 1024} KB`);
      }
      if (bytes.byteLength !== named.size) {
        return refused(
          `it is ${bytes.byteLength} bytes, and the catalogue names ${named.size}`,
        );
      }
      if (createHash('sha256').update(bytes).digest('hex') !== named.sha256) {
        return refused('its sha256 is not the one the catalogue names');
      }
      return { ok: true, logo: { mediaType, bytes } };
    }
  } catch (error) {
    return refused(
      timedOut
        ? `it did not answer within ${LOGO_TIMEOUT_MS / 1000} seconds`
        : error instanceof Error
          ? error.message
          : String(error),
    );
  } finally {
    clearTimeout(timer);
  }
}
