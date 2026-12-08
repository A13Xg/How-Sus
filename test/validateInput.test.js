import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateInput } from '../src/lib/validateInput.js';

test('validateInput accepts valid input of each type', () => {
  assert.equal(validateInput({ type: 'url', value: 'example.com/a' }), null);
  assert.equal(validateInput({ type: 'text', value: 'A sentence long enough.' }), null);
  assert.equal(validateInput({ type: 'code', value: 'ls -la' }), null);
  assert.equal(validateInput({ type: 'image', value: '', file: {} }), null);
  assert.equal(validateInput({ type: 'file', value: '', file: {} }), null);
});

test('validateInput rejects empty, short or malformed input', () => {
  assert.match(validateInput({ type: 'url', value: '  ' }), /enter a URL/);
  assert.match(validateInput({ type: 'url', value: 'http://exa mple' }), /valid URL/);
  assert.match(validateInput({ type: 'text', value: 'short' }), /too short/);
  assert.match(validateInput({ type: 'code', value: 'ls' }), /too short/);
  assert.match(validateInput({ type: 'image', value: '', file: null }), /image/);
  assert.match(validateInput({ type: 'file', value: 'x' }), /file/);
});
