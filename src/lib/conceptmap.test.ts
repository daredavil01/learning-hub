import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, related, crossings, type CNode } from './conceptmap.ts';

const nodes: CNode[] = [
  { id: 'tokens', col: 1, requires: [] }, { id: 'attention', col: 1, requires: [] },
  { id: 'embeddings', col: 2, requires: ['attention'] }, { id: 'prompting', col: 2, requires: ['tokens'] },
  { id: 'rag', col: 3, requires: ['embeddings'] }, { id: 'evals', col: 3, requires: ['prompting'] },
];
test('columns by week, rows reordered to remove crossings', () => {
  const naive = nodes.map((n) => ({ id: n.id, col: n.col, row: nodes.filter((m) => m.col === n.col).indexOf(n), x: 0, y: 0 }));
  assert.ok(crossings(nodes, naive) > 0);
  const l = layout(nodes);
  assert.equal(crossings(nodes, l.nodes), 0);
  assert.equal(new Set(l.nodes.filter((n) => n.col === 1).map((n) => n.x)).size, 1);
  assert.equal(l.edges.length, 4);
  assert.match(l.edges[0].d, /^M\d+,\d+ C/);
  assert.equal(l.width, 24 * 2 + 2 * 200 + 160);
});
test('related: ancestors and descendants only', () => {
  assert.deepEqual([...related(nodes, 'embeddings')].sort(), ['attention', 'embeddings', 'rag']);
});

test('neighbour: arrows move within and across columns', async () => {
  const { neighbour } = await import('./conceptmap.ts');
  const l = layout(nodes);
  const first = l.nodes.find((n) => n.col === 1 && n.row === 0)!;
  assert.equal(neighbour(l.nodes, first.id, 'up'), undefined);
  assert.equal(neighbour(l.nodes, first.id, 'down'), l.nodes.find((n) => n.col === 1 && n.row === 1)!.id);
  assert.equal(neighbour(l.nodes, first.id, 'left'), undefined);
  assert.equal(neighbour(l.nodes, first.id, 'right'), l.nodes.find((n) => n.col === 2 && n.row === 0)!.id);
  assert.equal(neighbour(l.nodes, 'nope', 'right'), undefined);
});
