// Tiny fuzzy matcher for the command palette: every query token must appear as an in-order subsequence.
// Scores reward word starts, runs of consecutive characters and prefixes; returns matched indices for <mark>.

export type Match = { score: number; idx: number[] };
const isBoundary = (t: string, i: number) => i === 0 || /[\s\-_:/.·(]/.test(t[i - 1]) || (/[a-z]/.test(t[i - 1]) && /[A-Z]/.test(t[i]));

function matchToken(tok: string, text: string): Match | null {
  const lo = text.toLowerCase();
  let best: Match | null = null;
  // Try every occurrence of the first char as a start; greedy after that. O(n·m), fine for < 1k items.
  for (let s = lo.indexOf(tok[0]); s !== -1; s = lo.indexOf(tok[0], s + 1)) {
    const idx = [s];
    let score = isBoundary(text, s) ? 10 : 1;
    if (s === 0) score += 6;
    let j = s;
    for (let k = 1; k < tok.length; k++) {
      const n = lo.indexOf(tok[k], j + 1);
      if (n === -1) { score = -1; break; }
      score += n === j + 1 ? 6 : isBoundary(text, n) ? 8 : 1;
      score -= Math.min(3, (n - j - 1) * 0.2);
      idx.push(n);
      j = n;
    }
    if (score >= 0 && (!best || score > best.score)) best = { score, idx };
  }
  return best;
}

export function fuzzy(query: string, text: string): Match | null {
  const toks = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!toks.length) return { score: 0, idx: [] };
  let score = 0;
  const idx = new Set<number>();
  for (const t of toks) {
    const m = matchToken(t, text);
    if (!m) return null;
    score += m.score;
    m.idx.forEach((i) => idx.add(i));
  }
  return { score: score - text.length * 0.02, idx: [...idx].sort((a, b) => a - b) };
}

export type Searchable = { id: string; title: string; keywords?: string };
/** Rank items: title match beats keyword match; `boost` (e.g. recency) breaks near-ties. */
export function search<T extends Searchable>(items: T[], q: string, boost: (t: T) => number = () => 0, limit = 50) {
  const out: { item: T; score: number; idx: number[] }[] = [];
  for (const item of items) {
    const t = fuzzy(q, item.title);
    const k = !t && item.keywords ? fuzzy(q, item.keywords) : null;
    const m = t ?? (k && { score: k.score * 0.6, idx: [] });
    if (m) out.push({ item, score: m.score + boost(item), idx: m.idx });
  }
  return out.sort((a, b) => b.score - a.score || a.item.title.length - b.item.title.length).slice(0, limit);
}
