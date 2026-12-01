import { useState } from "react";

/**
 * The ids in a list that turned up after the list was first read, so a row
 * a mutation (or a refetch) added can take `animate-rise` while the rows that
 * were there when the screen drew do not move (design-system.md, Motion:
 * "the hook for **one** row's motion").
 *
 * `ids` is `undefined` while the list is still in flight. The first answer is
 * only remembered; every later answer that differs marks what is new in it.
 * A row keeps its id in the set until the next answer, which does not replay
 * the animation: it runs once, when the row mounts.
 *
 * Kept in state and adjusted during render (React's "storing information from
 * previous renders"), not in a ref, so a double render cannot lose a row.
 */
export function useArrivedRows(
  ids: readonly string[] | undefined,
): ReadonlySet<string> {
  const key = ids?.join("\u0000");
  const [seen, setSeen] = useState<{
    key: string | undefined;
    known: ReadonlySet<string> | null;
    fresh: ReadonlySet<string>;
  }>({ key: undefined, known: null, fresh: NONE });

  if (ids !== undefined && key !== seen.key) {
    const known = new Set(ids);
    const prior = seen.known;
    const fresh =
      prior === null ? NONE : new Set(ids.filter((id) => !prior.has(id)));
    setSeen({ key, known, fresh });
    return fresh;
  }
  return seen.fresh;
}

const NONE: ReadonlySet<string> = new Set();
