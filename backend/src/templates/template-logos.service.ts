import { Inject, Injectable, Logger } from '@nestjs/common';
import { eq } from 'drizzle-orm';

import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import type { FetchClient } from '../git-providers/fetch.provider';
import { FETCH_CLIENT } from '../git-providers/fetch.provider';
import type { NamedLogo, TemplateLogo } from './check';
import { downloadLogo, LOGO_MEDIA_TYPES, logoUrl } from './logo-download';
import { templateLogo } from './template-logo.schema';

/**
 * How long a logo that could not be fetched is not asked for again, and how
 * long a browser keeps the generic icon served in its place (ADR-0099).
 */
export const LOGO_HOLD_MS = 10 * 60 * 1000;

/**
 * **A format-3 catalogue's logos** (ADR-0099): each fetched once from the
 * Logo address, checked against the name the catalogue gave it, and kept in
 * `template_logo` by its sha256.
 *
 * A fetch that fails holds that logo off for ten minutes, however many
 * requests arrive, and requests arriving while a logo is being fetched share
 * that one fetch. Both are kept in memory: losing them on a restart costs one
 * more fetch per logo, and the address is the Logo address's own, never one
 * a request names.
 */
@Injectable()
export class TemplateLogos {
  private readonly logger = new Logger(TemplateLogos.name);

  /** Fetches in flight, by logo address. */
  private readonly fetching = new Map<string, Promise<TemplateLogo | null>>();

  /** When each logo that could not be fetched may be asked for again, by logo address. */
  private readonly heldUntil = new Map<string, number>();

  constructor(
    @Inject(FETCH_CLIENT) private readonly fetchClient: FetchClient,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * The logo `named`: kept, or fetched from `logoAddress` now. Null when it
   * cannot be had: no Logo address, a fetch that failed within the last ten
   * minutes, or one that fails now.
   */
  async logo(
    named: NamedLogo,
    logoAddress: string | null,
  ): Promise<TemplateLogo | null> {
    const kept = await this.kept(named);
    if (kept) return kept;
    if (logoAddress === null) return null;
    return this.fetch(named, logoAddress);
  }

  /**
   * Fetches the logo `named` and keeps it, unless it is held off or kept
   * already; a fetch already in flight for it is shared. The one way a
   * logo is fetched.
   */
  fetch(named: NamedLogo, logoAddress: string): Promise<TemplateLogo | null> {
    const address = logoUrl(logoAddress, named);
    const until = this.heldUntil.get(address);
    if (until !== undefined) {
      if (Date.now() < until) return Promise.resolve(null);
      this.heldUntil.delete(address);
    }
    const inFlight = this.fetching.get(address);
    if (inFlight) return inFlight;
    const pending = this.fetchAndKeep(named, logoAddress, address).finally(
      () => {
        this.fetching.delete(address);
      },
    );
    this.fetching.set(address, pending);
    return pending;
  }

  private async fetchAndKeep(
    named: NamedLogo,
    logoAddress: string,
    address: string,
  ): Promise<TemplateLogo | null> {
    // Read again inside the shared fetch: a request that found nothing kept
    // just before another's fetch finished must not fetch a second time.
    const kept = await this.kept(named);
    if (kept) return kept;
    const download = await downloadLogo(this.fetchClient, logoAddress, named);
    if (!download.ok) {
      this.logger.warn(download.reason);
      this.heldUntil.set(address, Date.now() + LOGO_HOLD_MS);
      return null;
    }
    await this.db
      .insert(templateLogo)
      .values({
        sha256: named.sha256,
        type: named.type,
        body: Buffer.from(download.logo.bytes).toString('base64'),
      })
      .onConflictDoNothing();
    return download.logo;
  }

  private async kept(named: NamedLogo): Promise<TemplateLogo | null> {
    const [row] = await this.db
      .select({ type: templateLogo.type, body: templateLogo.body })
      .from(templateLogo)
      .where(eq(templateLogo.sha256, named.sha256));
    if (!row) return null;
    return {
      mediaType: LOGO_MEDIA_TYPES[row.type],
      bytes: Buffer.from(row.body, 'base64'),
    };
  }
}
