import { setTimeout as sleep } from 'node:timers/promises';

import { Inject, Injectable, Logger } from '@nestjs/common';
import type { OnModuleDestroy } from '@nestjs/common';
import { eq, notInArray } from 'drizzle-orm';

import { DRIZZLE } from '../db/drizzle.module';
import type { DrizzleDB } from '../db/drizzle.module';
import type { FetchClient } from '../git-providers/fetch.provider';
import { FETCH_CLIENT } from '../git-providers/fetch.provider';
import { readCatalogueFile } from './check';
import type { NamedLogo, TemplateLogo } from './check';
import { downloadLogo, LOGO_MEDIA_TYPES, logoFetchUrl } from './logo-download';
import { templateCatalogue } from './template-catalogue.schema';
import { templateLogo } from './template-logo.schema';

/**
 * How long a logo that could not be fetched is not asked for again, and how
 * long a browser keeps the generic icon served in its place (ADR-0099).
 */
export const LOGO_HOLD_MS = 10 * 60 * 1000;

/** How many logos a warm-up fetches at once (ADR-0099). */
export const WARM_UP_FETCHES = 4;

/**
 * How long a warm-up waits after a 429 or 5xx that sent no `Retry-After`,
 * doubled for each one in a row, up to {@link LOGO_HOLD_MS}.
 */
export const WARM_UP_BACK_OFF_MS = 5_000;

/**
 * How many times a warm-up asks for one logo the Logo address answers 429 or
 * 5xx: a burst of 429s must not leave logos unfetched, and a logo that is
 * never anything but busy must not keep a warm-up going for good.
 */
export const WARM_UP_ATTEMPTS = 5;

/** One shared fetch: the logo, and whether the Logo address said to back off. */
interface Fetched {
  readonly logo: TemplateLogo | null;
  readonly busy?: { readonly retryAfterMs: number | null };
}

/**
 * **A format-3 catalogue's logos** (ADR-0099): each fetched once from the
 * Logo address, checked against the name the catalogue gave it, and kept in
 * `template_logo` by its sha256.
 *
 * A fetch that fails holds that logo off from requests for ten minutes,
 * however many arrive, and requests arriving while a logo is being fetched
 * share that one fetch. Both are kept in memory: losing them on a restart costs one
 * more fetch per logo, and the address is the Logo address's own, never one
 * a request names.
 *
 * Once a new catalogue copy is saved, {@link warmUp} drops the logos no
 * saved copy names and fetches, in the background, every one it names that
 * is not kept, through the same shared fetch and checks a request's
 * {@link logo} goes through ({@link fetchShared}), and asks again for one
 * the Logo address answered busy once it has backed off.
 */
@Injectable()
export class TemplateLogos implements OnModuleDestroy {
  private readonly logger = new Logger(TemplateLogos.name);

  /** Fetches in flight, by each logo's fetch address. */
  private readonly fetching = new Map<string, Promise<Fetched>>();

  /** The warm-ups, one after another; settles once the last has. */
  private warming: Promise<void> = Promise.resolve();

  /**
   * The newest warm-up's: aborted when a newer one starts or the app shuts
   * down, which ends its back-off at once and stops it at its next logo.
   */
  private warmUpRun = new AbortController();

  private closed = false;

  /**
   * When each logo that could not be fetched may be asked for again, by its
   * fetch address.
   */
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
    return (await this.fetchShared(named, logoAddress)).logo;
  }

  /**
   * After a new catalogue copy is saved: removes each kept logo no saved
   * copy names, then fetches each of `named` not kept from `logoAddress`,
   * {@link WARM_UP_FETCHES} at a time, backing off after a 429 or 5xx for
   * its `Retry-After` or {@link WARM_UP_BACK_OFF_MS} and then asking for
   * that logo again, up to {@link WARM_UP_ATTEMPTS} times. Runs in the
   * background and never throws, so the catalogue list neither waits for it
   * nor fails with it; a newer copy's warm-up takes over from this one.
   */
  warmUp(named: readonly NamedLogo[], logoAddress: string | null): void {
    if (this.closed) return;
    this.warmUpRun.abort();
    const run = new AbortController();
    this.warmUpRun = run;
    this.warming = this.warming
      .then(() => this.warm(run.signal, named, logoAddress))
      .catch((error: unknown) => {
        this.logger.warn(
          `The template logos were not fetched in advance: ${error instanceof Error ? error.message : String(error)}`,
        );
      });
  }

  /** Ends a warm-up at its next logo, and waits for its fetches in flight. */
  async onModuleDestroy(): Promise<void> {
    this.closed = true;
    this.warmUpRun.abort();
    await this.warming;
  }

  private async warm(
    stop: AbortSignal,
    named: readonly NamedLogo[],
    logoAddress: string | null,
  ): Promise<void> {
    if (stop.aborted) return;
    await this.removeUnnamed();
    if (logoAddress === null || stop.aborted) return;

    const kept = new Set(
      (
        await this.db.select({ sha256: templateLogo.sha256 }).from(templateLogo)
      ).map((row) => row.sha256),
    );
    // A logo the Logo address answered busy goes back on the end of the
    // queue, to be asked again once the back-off has passed.
    const queue = [
      ...new Map(named.map((logo) => [logo.sha256, logo])).values(),
    ]
      .filter((logo) => !kept.has(logo.sha256))
      .map((logo) => ({ logo, attempt: 1 }));

    /** When the next fetch may start, by `performance.now()`. */
    let resumeAt = 0;
    let backOffMs = WARM_UP_BACK_OFF_MS;
    const fetchNext = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const { logo: one, attempt } = next;
        while (!stop.aborted && performance.now() < resumeAt) {
          await sleep(resumeAt - performance.now(), undefined, {
            signal: stop,
          }).catch(() => undefined);
        }
        if (stop.aborted) return;
        // A retry is the warm-up's own, after its own back-off: the
        // ten-minute hold its busy answer set is for the logo route.
        const { logo, busy } = await this.fetchShared(one, logoAddress, {
          overHold: attempt > 1,
        });
        if (busy) {
          if (attempt < WARM_UP_ATTEMPTS) {
            queue.push({ logo: one, attempt: attempt + 1 });
          }
          const waitMs = Math.min(busy.retryAfterMs ?? backOffMs, LOGO_HOLD_MS);
          if (busy.retryAfterMs === null) {
            backOffMs = Math.min(backOffMs * 2, LOGO_HOLD_MS);
          }
          resumeAt = Math.max(resumeAt, performance.now() + waitMs);
        } else if (logo) {
          backOffMs = WARM_UP_BACK_OFF_MS;
        }
      }
    };
    await Promise.all(Array.from({ length: WARM_UP_FETCHES }, fetchNext));
  }

  /**
   * Removes each kept logo no saved catalogue copy names. A copy this
   * Cloudgate cannot read names logos it cannot know, so then nothing is
   * removed.
   */
  private async removeUnnamed(): Promise<void> {
    const copies = await this.db
      .select({ body: templateCatalogue.body })
      .from(templateCatalogue);
    const named = new Set<string>();
    for (const copy of copies) {
      const read = readCatalogueFile(Buffer.from(copy.body, 'base64'));
      if (!read.ok) return;
      for (const entry of read.entries) {
        if (entry.logo) named.add(entry.logo.sha256);
      }
    }
    await this.db
      .delete(templateLogo)
      .where(
        named.size > 0
          ? notInArray(templateLogo.sha256, [...named])
          : undefined,
      );
  }

  /**
   * Fetches the logo `named` and keeps it, unless it is held off or kept
   * already, and says whether the Logo address said to back off; a fetch
   * already in flight for it is shared. The one way a logo is fetched, for
   * a request and the warm-up alike. With `overHold`, a logo held off is
   * fetched anyway: the warm-up's retry.
   */
  private fetchShared(
    named: NamedLogo,
    logoAddress: string,
    { overHold = false }: { readonly overHold?: boolean } = {},
  ): Promise<Fetched> {
    const address = logoFetchUrl(logoAddress, named);
    const until = this.heldUntil.get(address);
    if (until !== undefined && !overHold) {
      if (Date.now() < until) return Promise.resolve({ logo: null });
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
  ): Promise<Fetched> {
    // Read again inside the shared fetch: a request that found nothing kept
    // just before another's fetch finished must not fetch a second time.
    const kept = await this.kept(named);
    if (kept) return { logo: kept };
    const download = await downloadLogo(this.fetchClient, logoAddress, named);
    if (!download.ok) {
      this.logger.warn(download.reason);
      this.heldUntil.set(address, Date.now() + LOGO_HOLD_MS);
      return { logo: null, busy: download.busy };
    }
    // A logo that could not be kept is still the logo the index named, so it
    // is served as fetched: failing here would make every request sharing
    // this fetch a 500, where ADR-0099 promises a logo or the generic icon.
    // Not held off either, so the next request fetches and tries again.
    try {
      await this.db
        .insert(templateLogo)
        .values({
          sha256: named.sha256,
          type: named.type,
          body: Buffer.from(download.logo.bytes).toString('base64'),
        })
        .onConflictDoNothing();
    } catch (error) {
      this.logger.warn(
        `The logo ${named.sha256}.${named.type} was fetched but not kept: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
    // A retry over the hold brought it back: it is no longer held off.
    this.heldUntil.delete(address);
    return { logo: download.logo };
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
