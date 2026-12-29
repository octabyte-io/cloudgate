import type { PoolClient } from 'pg';
import { startLegacyDatabase } from './migrations-up-to';

jest.setTimeout(180_000);

/** The pool closes a client with `end`, which `PoolClient`'s type leaves out. */
type ClosableClient = PoolClient & { end(done: () => void): void };

/**
 * `migrations-up-to.spec.ts` covers the half of the helper that needs no
 * Postgres; this is the half that does.
 *
 * A pool forgets a connection as soon as a query on it is rejected, while that
 * connection is still closing. A migration proof that ends on a refused insert
 * therefore reaches `drop()` with a pool that counts no connections and a
 * backend that is still alive. The close is held back here, so the race is
 * lost every time rather than on a busy CI runner.
 */
describe('backend/test/utils/migrations-up-to.ts', () => {
  it('drops the database only once a connection whose last query was rejected has closed', async () => {
    const legacy = await startLegacyDatabase('drop', '0000_swift_power_man');
    const errors: Error[] = [];
    legacy.pool.on('error', (error) => errors.push(error));

    const client = (await legacy.pool.connect()) as ClosableClient;
    const end = client.end.bind(client) as ClosableClient['end'];
    let closed = false;
    client.once('end', () => (closed = true));
    client.end = (done) => {
      setTimeout(() => end(done), 300);
    };
    client.release();

    await expect(legacy.pool.query('select no_such_column')).rejects.toThrow(
      /no_such_column/,
    );
    expect(legacy.pool.totalCount).toBe(0);
    expect(closed).toBe(false);

    await legacy.drop();

    expect(errors).toEqual([]);
    expect(closed).toBe(true);
  });
});
