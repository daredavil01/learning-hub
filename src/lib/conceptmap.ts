// Concept map layout: one column per week, rows ordered by the barycenter heuristic to cut edge crossings.
// Pure; the component renders the result as SVG. ~60 nodes, no dependencies.

export type CNode = { id: string; col: number; requires: string[] };
export type Placed = { id: string; col: number; row: number; x: number; y: number };
export type Dims = { colW?: number; rowH?: number; pad?: number; nodeW?: number };

export function layout(nodes: CNode[], dims: Dims = {}) {
  const { colW = 200, rowH = 56, pad = 24, nodeW = 160 } = dims;
  const cols = new Map<number, string[]>();
  for (const n of nodes) cols.set(n.col, [...(cols.get(n.col) ?? []), n.id]);
  const keys = [...cols.keys()].sort((a, b) => a - b);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const succ = new Map<string, string[]>();
  for (const n of nodes) for (const r of n.requires) if (byId.has(r)) succ.set(r, [...(succ.get(r) ?? []), n.id]);
  const rowOf = new Map<string, number>();
  const place = () => keys.forEach((k) => cols.get(k)!.forEach((id, i) => rowOf.set(id, i)));
  place();
  const bary = (ids: string[], fallback: number) =>
    ids.length ? ids.reduce((a, id) => a + rowOf.get(id)!, 0) / ids.length : fallback;
  for (let pass = 0; pass < 4; pass++) {
    const order = pass % 2 === 0 ? keys.slice(1) : keys.slice(0, -1).reverse();
    for (const k of order) {
      const col = cols.get(k)!;
      const nb = (id: string) => (pass % 2 === 0 ? byId.get(id)!.requires.filter((r) => byId.has(r)) : succ.get(id) ?? []);
      col.sort((a, b) => bary(nb(a), rowOf.get(a)!) - bary(nb(b), rowOf.get(b)!));
      col.forEach((id, i) => rowOf.set(id, i));
    }
  }
  const colIndex = new Map(keys.map((k, i) => [k, i]));
  const placed: Placed[] = nodes.map((n) => ({
    id: n.id, col: n.col, row: rowOf.get(n.id)!,
    x: pad + colIndex.get(n.col)! * colW, y: pad + rowOf.get(n.id)! * rowH,
  }));
  const at = new Map(placed.map((p) => [p.id, p]));
  const edges = nodes.flatMap((n) => n.requires.filter((r) => at.has(r)).map((r) => {
    const a = at.get(r)!, b = at.get(n.id)!;
    const x1 = a.x + nodeW, y1 = a.y + rowH / 2 - 8, x2 = b.x, y2 = b.y + rowH / 2 - 8;
    const mx = (x1 + x2) / 2;
    return { from: r, to: n.id, d: `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}` };
  }));
  const maxRows = Math.max(0, ...[...cols.values()].map((c) => c.length));
  return { nodes: placed, edges, width: pad * 2 + (keys.length - 1) * colW + nodeW, height: pad * 2 + maxRows * rowH };
}

/** Everything a concept depends on and everything that depends on it: the hover highlight. */
export function related(nodes: CNode[], id: string): Set<string> {
  const req = new Map(nodes.map((n) => [n.id, n.requires]));
  const dep = new Map<string, string[]>();
  for (const n of nodes) for (const r of n.requires) dep.set(r, [...(dep.get(r) ?? []), n.id]);
  const out = new Set([id]);
  const walk = (start: string, next: (x: string) => string[]) => {
    const stack = [start];
    while (stack.length) for (const m of next(stack.pop()!)) if (!out.has(m)) { out.add(m); stack.push(m); }
  };
  walk(id, (x) => req.get(x) ?? []);
  walk(id, (x) => dep.get(x) ?? []);
  return out;
}

export const crossings = (nodes: CNode[], placed: Placed[]) => {
  const p = new Map(placed.map((x) => [x.id, x]));
  const es = nodes.flatMap((n) => n.requires.filter((r) => p.has(r)).map((r) => [p.get(r)!, p.get(n.id)!] as const));
  let c = 0;
  for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
    const [a, b] = es[i], [e, f] = es[j];
    if (a.col === e.col && b.col === f.col && (a.row - e.row) * (b.row - f.row) < 0) c++;
  }
  return c;
};

/** Arrow-key navigation on the map: left/right = nearest row in the neighbouring column, up/down = same column. */
export function neighbour(placed: Placed[], id: string, dir: 'left' | 'right' | 'up' | 'down'): string | undefined {
  const me = placed.find((p) => p.id === id);
  if (!me) return undefined;
  const cols = [...new Set(placed.map((p) => p.col))].sort((a, b) => a - b);
  if (dir === 'up' || dir === 'down') {
    const want = me.row + (dir === 'up' ? -1 : 1);
    return placed.find((p) => p.col === me.col && p.row === want)?.id;
  }
  const ci = cols.indexOf(me.col) + (dir === 'left' ? -1 : 1);
  if (ci < 0 || ci >= cols.length) return undefined;
  const inCol = placed.filter((p) => p.col === cols[ci]);
  return inCol.reduce((best, p) => (Math.abs(p.row - me.row) < Math.abs(best.row - me.row) ? p : best), inCol[0])?.id;
}
