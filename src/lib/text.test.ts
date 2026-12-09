import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fill } from './text.ts';

test('fill replaces known placeholders and keeps unknown ones', () => {
  assert.equal(fill('{days} days, {x}', { days: 60 }), '60 days, {x}');
  assert.equal(fill('at most ${budget}', { budget: 20 }), 'at most $20');
});
