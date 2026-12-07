import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHostname, hostMatchesDomain, hostMatchesAny, getTld, hasTld } from '../src/lib/domain.js';

test('normalizeHostname strips only a leading www. and trailing dot', () => {
  assert.equal(normalizeHostname('WWW.BBC.com.'), 'bbc.com');
  assert.equal(normalizeHostname('awww.example.com'), 'awww.example.com');
  assert.equal(normalizeHostname('news.www.example.com'), 'news.www.example.com');
  assert.equal(normalizeHostname(undefined), '');
});

test('hostMatchesDomain accepts exact and subdomain matches', () => {
  assert.ok(hostMatchesDomain('bbc.com', 'bbc.com'));
  assert.ok(hostMatchesDomain('www.bbc.com', 'bbc.com'));
  assert.ok(hostMatchesDomain('news.bbc.co.uk', 'bbc.co.uk'));
  assert.ok(hostMatchesDomain('accounts.google.com', 'google.com'));
});

test('hostMatchesDomain rejects look-alike hosts', () => {
  assert.ok(!hostMatchesDomain('bbc.com.evil.xyz', 'bbc.com'));
  assert.ok(!hostMatchesDomain('notreuters.com', 'reuters.com'));
  assert.ok(!hostMatchesDomain('reuters.com-login.top', 'reuters.com'));
  assert.ok(!hostMatchesDomain('', 'bbc.com'));
});

test('hostMatchesAny works with arrays and sets', () => {
  assert.ok(hostMatchesAny('bit.ly', ['t.co', 'bit.ly']));
  assert.ok(hostMatchesAny('mail.paypal.com', new Set(['paypal.com'])));
  assert.ok(!hostMatchesAny('paypal-secure.com', new Set(['paypal.com'])));
  assert.ok(!hostMatchesAny('microsoft.co', ['t.co']));
});

test('TLD helpers compare whole labels', () => {
  assert.equal(getTld('Example.RU'), 'ru');
  assert.ok(hasTld('evil.ru', ['ru']));
  assert.ok(!hasTld('example.guru', ['ru']));
  assert.ok(!hasTld('omega.com', ['ga']));
});
