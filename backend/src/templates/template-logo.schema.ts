import { pgTable, text } from 'drizzle-orm/pg-core';

/**
 * The Template logos this install has fetched from its Logo address
 * (ADR-0099), one row per logo, keyed by its sha256. A row exists only once
 * the fetched bytes matched the sha256 and size a saved catalogue named, so
 * a logo is fetched once and served from here from then on.
 *
 * Kept beside `template_catalogue` rather than on disk, so a database backup
 * restores the logos with the catalogue copy that names them.
 *
 * **Its key is the sha256, not a `nanoidPk`.** A logo is only ever looked up
 * by the hash a catalogue names it by, two templates with the same logo
 * share one row, and a generated id would need a unique index on the hash to
 * say the same; `template_catalogue`'s address key is the precedent.
 */
export const templateLogo = pgTable('template_logo', {
  /** The logo's sha256, lowercase hex, as the catalogue named it. */
  sha256: text('sha256').primaryKey(),
  /** `svg` or `png`, as the catalogue named it: what it is served as. */
  type: text('type', { enum: ['svg', 'png'] }).notNull(),
  /**
   * The logo's bytes, at most 100 KB, as base64, for the reason
   * `template_catalogue.body` gives: a PNG is not UTF-8, and Drizzle's
   * `pg-core` has no built-in `bytea`.
   */
  body: text('body').notNull(),
});

export type TemplateLogoRow = typeof templateLogo.$inferSelect;
