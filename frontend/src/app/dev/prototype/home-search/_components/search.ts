import { ENTRIES, KINDS, type SearchEntry, type SearchKind } from "./fixture";

/**
 * Ranking, kept simple on purpose: a name that starts with the term beats a
 * word in the name that does, which beats the term anywhere in the name, which
 * beats a keyword or the path. Every word typed must match somewhere.
 */
function score(entry: SearchEntry, words: string[]): number {
  const name = entry.name.toLowerCase();
  const rest = `${entry.path ?? ""} ${entry.hint ?? ""} ${entry.keywords ?? ""}`.toLowerCase();
  let total = 0;
  for (const word of words) {
    if (name.startsWith(word)) total += 8;
    else if (new RegExp(`\\b${escape(word)}`).test(name)) total += 6;
    else if (name.includes(word)) total += 4;
    else if (new RegExp(`\\b${escape(word)}`).test(rest)) total += 2;
    else if (rest.includes(word)) total += 1;
    else return 0;
  }
  return total;
}

function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export type Hit = SearchEntry & { score: number };
export type HitGroup = { kind: SearchKind; label: string; hits: Hit[]; more: number };

/** Hits grouped by kind, the group holding the best hit first. */
export function search(query: string, perGroup = 4): HitGroup[] {
  const prefixed = /^([a-z]+):\s*(.*)$/i.exec(query);
  const only = KINDS.find((each) => each.prefix === prefixed?.[1]?.toLowerCase());
  const term = (only ? prefixed![2] : query).trim().toLowerCase();
  if (term === "" && !only) return [];
  const words = term.split(/\s+/).filter(Boolean);

  const groups = KINDS.filter((each) => !only || each.kind === only.kind)
    .map((each) => {
      const all = ENTRIES.filter((entry) => entry.kind === each.kind)
        .map((entry) => ({ ...entry, score: words.length ? score(entry, words) : 1 }))
        .filter((hit) => hit.score > 0)
        .sort((a, b) => b.score - a.score);
      const limit = only ? 40 : perGroup;
      return { kind: each.kind, label: each.label, hits: all.slice(0, limit), more: Math.max(0, all.length - limit) };
    })
    .filter((group) => group.hits.length > 0);

  return groups.sort((a, b) => b.hits[0].score - a.hits[0].score);
}

export function flat(groups: HitGroup[]): Hit[] {
  return groups.flatMap((group) => group.hits);
}
