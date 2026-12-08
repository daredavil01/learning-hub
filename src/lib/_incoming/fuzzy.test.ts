import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fuzzy, search } from './fuzzy.ts';

test('subsequence match with indices', () => {
  assert.deepEqual(fuzzy('gtd', 'Go to Dashboard')!.idx, [0, 3, 6]);
  assert.equal(fuzzy('xyz', 'Go to Dashboard'), null);
  assert.deepEqual(fuzzy('', 'anything'), { score: 0, idx: [] });
});
test('word starts and prefixes beat scattered matches', () => {
  assert.ok(fuzzy('res', 'Resources')!.score > fuzzy('res', 'Prompt rescue')!.score);
  assert.ok(fuzzy('lh', 'Log hours')!.score > fuzzy('lh', 'Glyphs')!.score);
});
test('multi-token AND', () => {
  assert.ok(fuzzy('log build', 'Log hours: build'));
  assert.equal(fuzzy('log zzz', 'Log hours: build'), null);
});
test('search ranks, uses keywords, applies boost', () => {
  const items = [
    { id: 'a', title: 'Go to Resources' },
    { id: 'b', title: 'Toggle theme', keywords: 'dark mode light' },
    { id: 'c', title: 'Go to Today' },
    { id: 'd', title: 'Go to Plan' },
  ];
  assert.equal(search(items, 'dark')[0].item.id, 'b');
  assert.equal(search(items, 'tod')[0].item.id, 'c');
  const r = search(items, 'go', (i) => (i.id === 'd' ? 100 : 0));
  assert.equal(r[0].item.id, 'd');
  assert.equal(r.length, 3);
});
