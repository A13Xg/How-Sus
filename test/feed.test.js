import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeFeedEntry, computeSourceFreshness, safeHttpUrl } from '../src/lib/feed.js';

test('normalizeFeedEntry maps link/publishedAt to url/date', () => {
  const e = normalizeFeedEntry({ title: 't', link: 'https://example.com/a', publishedAt: 'Sun, 06 Dec 2026 22:43:46 GMT' });
  assert.equal(e.url, 'https://example.com/a');
  assert.equal(e.date, 'Sun, 06 Dec 2026 22:43:46 GMT');
  assert.equal(e.title, 't');
});

test('normalizeFeedEntry drops non-http links', () => {
  assert.equal(normalizeFeedEntry({ link: 'javascript:alert(1)' }).url, null);
  assert.equal(normalizeFeedEntry({ link: 'data:text/html,hi' }).url, null);
  assert.equal(safeHttpUrl('not a url'), null);
});

test('computeSourceFreshness handles empty and undated input', () => {
  assert.equal(computeSourceFreshness([]).label, 'No sources');
  assert.equal(computeSourceFreshness([{ date: null }]).label, 'Unknown date');
});

test('computeSourceFreshness sorts by parsed time, newest first', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const r = computeSourceFreshness([
    { date: 'Fri, 04 Dec 2026 12:00:00 GMT' },
    { date: 'Sun, 06 Dec 2026 12:00:00 GMT' },
    { date: 'Mon, 30 Nov 2026 12:00:00 GMT' },
  ], now);
  assert.equal(r.newestDate, 'Sun, 06 Dec 2026 12:00:00 GMT');
  assert.equal(r.oldestDate, 'Mon, 30 Nov 2026 12:00:00 GMT');
  assert.equal(r.avgDaysOld, 4); // (3 + 1 + 7) / 3 days
  assert.equal(r.label, 'Recent (< 1 week)');
  assert.ok(r.score > 90 && r.score < 100);
});
