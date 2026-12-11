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
  | { readonly ok: false; readonly reason: string };

/**
 * Where a named logo is fetched from: `<Logo address><sha256>.<svg|png>`
 * (ADR-0099). Only the sha256 and type come from the catalogue, and its
 * index holds them to 64 hex digits and one of two words.
 */
export function logoUrl(logoAddress: string, named: NamedLogo): string {
  return `${logoAddress}${named.sha256}.${named.type}`;
}

/**
 * Fetches the logo `named` from `logoAddress`, and returns it only if it is
 * that logo (ADR-0099):
 *
 * - through the catalogue's own fetch client, within 10 seconds;
 * - following a redirect only on the Logo address's own host, since a
 *   redirect elsewhere would make the backend dial a host no operator named;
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
  const refused = (why: string): LogoDownload => ({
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
        address = next.toString();
        continue;
      }
      if (!response.ok) {
        await response.body?.cancel();
        return refused(`it answered HTTP ${response.status}`);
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
