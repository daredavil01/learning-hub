import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doneAt, dsaCount, isDone, noteText, splitKey, stamp, supabase } from './store.ts';

test('readers accept v0 and v1 shapes', () => {
  assert.equal(isDone(true), true);
  assert.equal(isDone({ at: '2026-12-08T10:00:00Z' }), true);
  assert.equal(isDone({ at: 'x', skipped: true }), false);
  assert.equal(isDone({ at: 'x', reading: true }), false);
  assert.equal(isDone(undefined), false);
  assert.equal(doneAt(true), undefined);
  assert.equal(doneAt({ at: 'x' }), 'x');
  assert.equal(noteText('hi'), 'hi');
  assert.equal(noteText({ text: 'hi' }), 'hi');
  assert.equal(noteText(undefined), '');
  assert.equal(dsaCount(3), 3);
  assert.equal(dsaCount({ n: 4 }), 4);
  assert.equal(dsaCount(undefined), 0);
});

test('stamp and keys', () => {
  const s = stamp({ level: 'ok' });
  assert.equal(s.level, 'ok');
  assert.ok(!Number.isNaN(Date.parse(s.at)));
  assert.deepEqual(splitKey('card:q:rag'), ['card', 'q:rag']);
  assert.equal(supabase, null); // no env in tests
});
