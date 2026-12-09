// Run: node --test src/features/practice/deck.test.ts (npm test only globs src/lib).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeck, summarize, fmtInterval, reviewStreak, starOf, aheadQueue, moreNew } from './deck.ts';
import { review } from '../../lib/srs.ts';
import type { Roadmap } from '../../lib/roadmap.ts';

const data = {
  weeks: [{ id: 'w1', start: 1, end: 7 }, { id: 'w2', start: 8, end: 14 }],
  glossary: [{ id: 'token', term: 'Token', definition: 'A unit.', week: 'w1', related: [] }],
  concepts: {
    nodes: [
      { id: 'c-a', label: 'Tokens', week: 'w1', track: 'learn', glossary: 'token' },
      { id: 'c-b', label: 'Evals', week: 'w2', track: 'learn' },
    ],
    edges: [{ from: 'c-a', to: 'c-b', relation: 'feeds' }],
  },
  questions: [{ id: 'q1', q: 'Q1?', points: ['p'] }, { id: 'q2', q: 'Q2?', points: ['p'], week: 'w2' }],
  stars: [{ id: 's1', prompt: 'Owned', sample: { title: 'x', tags: '', s: 'a', t: 'b', a: 'c', r: 'd' } }, { id: 's2', prompt: 'Failure' }],
  quizzes: [{ id: 'q-w1-01', week: 'w1', kind: 'choice', q: 'Pick', options: ['a', 'b', 'c', 'd'], answer: 2, explain: 'because' }],
} as unknown as Roadmap;

const base = { data, today: '2026-12-08', planDay: 3, weekStart: (w: string) => (w === 'w1' ? 1 : 8), legacyDate: '2026-12-01' };

test('builds concept, question, story and missed cards with unlocks', () => {
  const items = {
    'star:s2': { title: 'Broke prod', s: 'S', t: 'T', a: 'A', r: 'R 30%' },
    'card:x:w1.q-w1-01': review(undefined, 1, '2026-12-08', '2026-12-08T09:00:00Z'),
    'card:x:w1.gone': review(undefined, 1, '2026-12-08', '2026-12-08T09:00:00Z'),
  };
  const deck = buildDeck({ ...base, items });
  const ids = deck.map((c) => c.id);
  assert.deepEqual(ids.sort(), ['c:c-a', 'c:c-b', 'q:q1', 'q:q2', 's:s2', 'x:w1.q-w1-01'].sort());
  const by = Object.fromEntries(deck.map((c) => [c.id, c]));
  assert.equal(by['c:c-a'].unlocked, true);
  assert.equal(by['c:c-b'].unlocked, false);
  assert.equal(by['q:q1'].unlocked, true);
  assert.equal(by['q:q2'].unlocked, false);
  assert.equal(by['c:c-a'].back.type, 'concept');
  assert.equal(by['x:w1.q-w1-01'].back.type, 'choice');
  assert.ok(by['c:c-a'].order < by['q:q1'].order, 'concepts of started weeks before un-weeked questions');
});

test('legacy flashcard rating seeds a state without a card row', () => {
  const deck = buildDeck({ ...base, items: { 'flashcard:q1': 'good' } });
  const q1 = deck.find((c) => c.id === 'q:q1')!;
  assert.equal(q1.legacy, true);
  assert.equal(q1.state?.last, '2026-12-01');
  assert.equal(q1.state?.due, '2026-12-05');
  const s = summarize(deck, '2026-12-08');
  assert.deepEqual(s.due, ['q:q1']);
  assert.equal(s.reviewedToday, 0);
});

test('summary: due, fresh limited per day, next due, mastery', () => {
  const items = { 'card:c:c-a': review(undefined, 3, '2026-12-08', '2026-12-08T09:00:00Z') };
  const deck = buildDeck({ ...base, items });
  const s = summarize(deck, '2026-12-08', 5);
  assert.deepEqual(s.due, []);
  assert.deepEqual(s.fresh, ['q:q1']);
  assert.equal(s.next?.date, '2026-12-12');
  assert.equal(s.reviewedToday, 1);
  assert.equal(s.locked, 2);
  assert.deepEqual(summarize(deck, '2026-12-08', 1).fresh, []); // one new already today
  assert.deepEqual(aheadQueue(deck, '2026-12-08'), ['c:c-a']);
  assert.deepEqual(moreNew(deck), ['q:q1']);
});

test('helpers', () => {
  assert.deepEqual([0, 1, 4, 14, 45, 120].map(fmtInterval), ['now', '1d', '4d', '2w', '6w', '4mo']);
  assert.equal(starOf({ title: ' ' }), undefined);
  assert.ok(starOf({ r: 'x' }));
  const at = (d: string) => `${d}T10:00:00Z`;
  const items = { 'card:q:q1': { ...review(undefined, 3, '2026-12-06', at('2026-12-06')), h: [[at('2026-12-06'), 3], [at('2026-12-07'), 3]] } };
  assert.deepEqual(reviewStreak(items, '2026-12-08', (x) => x.slice(0, 10)), { current: 2, today: false, total: 2 });
});
