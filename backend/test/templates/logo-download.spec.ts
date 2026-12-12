import { retryAfterMs } from '../../src/templates/logo-download';

describe('retryAfterMs', () => {
  /** 07:27:30 UTC on 21 October 2015, thirty seconds before RFC 9110's example date. */
  const now = Date.UTC(2015, 9, 21, 7, 27, 30);

  it('reads whole seconds as that many thousand milliseconds', () => {
    expect(retryAfterMs('120', now)).toBe(120_000);
  });

  it('reads an HTTP date as the time left until it', () => {
    expect(retryAfterMs('Wed, 21 Oct 2015 07:28:00 GMT', now)).toBe(30_000);
  });

  it('reads an HTTP date already past as no wait', () => {
    expect(retryAfterMs('Wed, 21 Oct 2015 07:27:00 GMT', now)).toBe(0);
  });

  it('returns null for no header, or one that is neither seconds nor a date', () => {
    expect(retryAfterMs(null, now)).toBeNull();
    expect(retryAfterMs('soon', now)).toBeNull();
    expect(retryAfterMs('-5', now)).toBeNull();
  });
});
