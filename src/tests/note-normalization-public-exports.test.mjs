import assert from 'node:assert/strict';
import test from 'node:test';
import * as api from '../lib/ai/note-normalization/index.ts';

test('the runtime public module exposes only the existing normalization function', () => {
  assert.deepEqual(Object.keys(api), ['normalizeNote']);
});
