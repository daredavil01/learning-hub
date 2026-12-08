import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendLine, describeCapture, noteLine, parseCapture } from './capture.ts';

const P = ['Anthropic', 'OpenAI', 'Gemini', 'Other'];

test('hours', () => {
  assert.deepEqual(parseCapture('45m build', P), { kind: 'hours', track: 'build', minutes: 45, note: '' });
  assert.deepEqual(parseCapture('1.5h learn', P), { kind: 'hours', track: 'learn', minutes: 90, note: '' });
  assert.deepEqual(parseCapture('+30 min interview two pointers', P), { kind: 'hours', track: 'interview', minutes: 30, note: 'two pointers' });
  assert.deepEqual(parseCapture('2 hours DSA', P), { kind: 'hours', track: 'interview', minutes: 120, note: '' });
  assert.equal(parseCapture('1,5h learn', P).kind, 'hours');
  // Not a known track, or out of range: falls through to a note.
  assert.equal(parseCapture('45m walking', P).kind, 'note');
  assert.equal(parseCapture('0m build', P).kind, 'note');
  assert.equal(parseCapture('30h build', P).kind, 'note');
});

test('spend', () => {
  assert.deepEqual(parseCapture('$2.40 openai embeddings', P), { kind: 'spend', amount: 2.4, provider: 'OpenAI', note: 'embeddings' });
  assert.deepEqual(parseCapture('$2 anth', P), { kind: 'spend', amount: 2, provider: 'Anthropic', note: '' });
  assert.deepEqual(parseCapture('$0.5 cloudflare workers', P), { kind: 'spend', amount: 0.5, provider: 'Other', note: 'cloudflare workers' });
  assert.equal(parseCapture('$0 openai', P).kind, 'note');
  assert.equal(parseCapture('$abc', P).kind, 'note');
});

test('stuck and notes', () => {
  assert.deepEqual(parseCapture('stuck: lychee rate limits', P), { kind: 'stuck', text: 'lychee rate limits' });
  assert.deepEqual(parseCapture('Stuck - auth loop'), { kind: 'stuck', text: 'auth loop' });
  assert.deepEqual(parseCapture('  contextual BM25 beat plain BM25  '), { kind: 'note', text: 'contextual BM25 beat plain BM25' });
  assert.deepEqual(parseCapture('   '), { kind: 'empty' });
});

test('preview text and note lines', () => {
  assert.equal(describeCapture(parseCapture('45m build', P), 17), 'Log 45 min · Build');
  assert.equal(describeCapture(parseCapture('90m learn', P), 17), 'Log 1 h 30 min · Learn');
  assert.equal(describeCapture(parseCapture('$2.4 openai x', P), 17), 'Spend $2.40 · OpenAI · “x”');
  assert.equal(describeCapture(parseCapture('stuck: x'), 3), 'Day 3 log · Stuck');
  assert.equal(noteLine({ kind: 'stuck', text: 'x' }), 'Stuck: x');
  assert.equal(appendLine('', 'a'), 'a');
  assert.equal(appendLine('a\n\n', 'b'), 'a\nb');
});
