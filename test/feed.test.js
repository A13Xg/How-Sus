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

import { tokenizeText, selectFeedEntries, buildFeedTimeline, smoothedConsistency } from '../src/lib/feed.js';

const FEED = {
  entries: [
    { source: 'BBC World', title: 'Earthquake strikes northern Japan coast', snippet: 'A strong earthquake hit Japan', link: 'https://bbc.co.uk/1', publishedAt: 'Sun, 06 Dec 2026 12:00:00 GMT', tier: 1 },
    { source: 'NPR News', title: 'Senate passes budget bill', snippet: 'The bill now goes to the house', link: 'https://npr.org/2', publishedAt: 'Sat, 05 Dec 2026 12:00:00 GMT', tier: 1 },
  ],
};

test('tokenizeText drops stop words, URL noise and numbers', () => {
  assert.deepEqual(tokenizeText('https://www.example.com/the-news/2026/index.html'), ['example', 'news']);
});

test('selectFeedEntries returns only real overlaps, never unrelated padding', () => {
  const hit = selectFeedEntries(FEED, 'Massive earthquake in Japan today');
  assert.equal(hit.entries.length, 1);
  assert.equal(hit.entries[0].source, 'BBC World');
  assert.deepEqual(hit.entries[0].matchedTerms.sort(), ['earthquake', 'japan']);
  assert.equal(hit.entries[0].url, 'https://bbc.co.uk/1');
  assert.equal(selectFeedEntries(FEED, 'Recipe for banana bread').entries.length, 0);
  assert.equal(selectFeedEntries(FEED, 'japan').entries.length, 0, 'one shared term is not enough');
  assert.equal(selectFeedEntries(null, 'japan earthquake').entries.length, 0);
});

test('buildFeedTimeline uses only real timestamps, oldest first, then the scan', () => {
  const now = Date.parse('2026-12-07T12:00:00Z');
  const events = buildFeedTimeline(FEED.entries.map((e) => ({ ...e, date: e.publishedAt })), now);
  assert.equal(events.length, 3);
  assert.match(events[0].label, /NPR News/);
  assert.match(events[1].label, /BBC World/);
  assert.equal(events[2].label, 'Scan completed');
  assert.equal(buildFeedTimeline([], now).length, 1);
});

test('smoothedConsistency stays near 50 on thin evidence', () => {
  assert.equal(smoothedConsistency(0, 0), 50);
  assert.ok(smoothedConsistency(0.5, 0) < 65);
  assert.ok(smoothedConsistency(4, 0) > 80);
  assert.ok(smoothedConsistency(0, 4) < 20);
  assert.equal(smoothedConsistency(1, 1), 50);
});
