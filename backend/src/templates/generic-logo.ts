import type { TemplateLogo } from './check';

/**
 * The generic template icon (ADR-0099): what the logo route serves for a
 * logo it cannot get, so the Templates screen never shows a broken image.
 * Shipped with the backend, so it needs no request, and drawn in one
 * mid-grey that reads on both the console's light and dark themes.
 */
export const GENERIC_TEMPLATE_LOGO: TemplateLogo = {
  mediaType: 'image/svg+xml',
  bytes: Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" stroke="#8b8f98" stroke-width="3">' +
      '<rect x="8" y="8" width="20" height="20" rx="4"/>' +
      '<rect x="36" y="8" width="20" height="20" rx="4"/>' +
      '<rect x="8" y="36" width="20" height="20" rx="4"/>' +
      '<rect x="36" y="36" width="20" height="20" rx="4"/>' +
      '</svg>',
    'utf8',
  ),
};
