// Unit tests for a Guild's look (crest, frame, motto). Run: npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanStyle, CRESTS, FRAMES } from '../src/style.js';

test('defaults when nothing or junk is given', () => {
  assert.deepEqual(cleanStyle(undefined), { crest: 'igris', frame: 'ornate', motto: '' });
  assert.deepEqual(cleanStyle('not json'), { crest: 'igris', frame: 'ornate', motto: '' });
  assert.deepEqual(cleanStyle({ crest: 'nope', frame: 'gold' }), { crest: 'igris', frame: 'ornate', motto: '' });
});

test('keeps a valid choice and reads a JSON string', () => {
  assert.deepEqual(cleanStyle({ crest: 'raikan', frame: 'sigil', motto: 'Clear more' }), { crest: 'raikan', frame: 'sigil', motto: 'Clear more' });
  assert.deepEqual(cleanStyle('{"crest":"baran","frame":"plain"}'), { crest: 'baran', frame: 'plain', motto: '' });
});

test('the motto is text only, trimmed, at most 40 characters', () => {
  const m = cleanStyle({ motto: '  line\u0007one\n' + 'x'.repeat(60) }).motto;
  assert.equal(m.length, 40);
  assert.ok(!/[\u0000-\u001f\u007f]/.test(m));
  assert.equal(cleanStyle({ motto: 12 }).motto, '');
});

test('the lists match the app: eight crests, three frames', () => {
  assert.equal(CRESTS.length, 8);
  assert.deepEqual(FRAMES, ['ornate', 'sigil', 'plain']);
});
