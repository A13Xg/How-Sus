/**
 * feed.js — Helpers for the static corroboration feed
 * (public/data/corroboration-feed.json, written by
 * scripts/refresh-corroboration-feed.mjs).
 *
 * The refresh script stores `link` and `publishedAt`; the analysis code reads
 * `url` and `date`. normalizeFeedEntry() maps between the two and drops any
 * non-http(s) link so it can never reach an href.
 */

/**
 * safeHttpUrl — returns the canonical href for http(s) URLs, otherwise null.
 * @param {string} value
 * @returns {string|null}
 */
export function safeHttpUrl(value) {
  if (!value || typeof value !== 'string') return null;
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

/**
 * normalizeFeedEntry — adds `url` and `date` aliases to a raw feed entry.
 * @param {object} entry
 * @returns {object}
 */
export function normalizeFeedEntry(entry) {
  if (!entry || typeof entry !== 'object') return entry;
  return {
    ...entry,
    url: safeHttpUrl(entry.url ?? entry.link),
    date: entry.date ?? entry.publishedAt ?? null,
  };
}

/**
 * parseFeedDate — epoch ms for a feed date string, or null if unparseable.
 * @param {string} value
 * @returns {number|null}
 */
export function parseFeedDate(value) {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * computeSourceFreshness — evaluates how fresh the matched feed entries are.
 *
 * Score: 100 for an average age < 1 day, decaying linearly to 0 at 90 days.
 *
 * @param {Array} feedEntries - (normalized) feed entries
 * @param {number} [now=Date.now()]
 * @returns {{ score: number, label: string, newestDate: string|null, oldestDate: string|null, avgDaysOld?: number }}
 */
export function computeSourceFreshness(feedEntries, now = Date.now()) {
  if (!feedEntries || feedEntries.length === 0) {
    return { score: 0, label: 'No sources', newestDate: null, oldestDate: null };
  }

  const dated = feedEntries
    .map((e) => ({ date: e?.date, t: parseFeedDate(e?.date) }))
    .filter((d) => d.t !== null);

  if (dated.length === 0) return { score: 30, label: 'Unknown date', newestDate: null, oldestDate: null };

  const avgDays = dated.reduce((acc, d) => acc + Math.max(0, (now - d.t) / 86_400_000), 0) / dated.length;
  const score = Math.max(0, Math.round(100 - (avgDays / 90) * 100));
  const label =
    avgDays < 1 ? 'Very fresh (< 1 day)' :
    avgDays < 7 ? 'Recent (< 1 week)' :
    avgDays < 30 ? 'Moderate (< 1 month)' :
    avgDays < 90 ? 'Aging (< 3 months)' :
    'Stale (> 3 months)';

  // Sort newest first by parsed timestamp (not lexically)
  dated.sort((a, b) => b.t - a.t);
  return {
    score,
    label,
    newestDate: dated[0].date,
    oldestDate: dated[dated.length - 1].date,
    avgDaysOld: Math.round(avgDays),
  };
}

/** Tokens too common (or too URL-ish) to count as evidence of a topic match. */
const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'has', 'was', 'were', 'are',
  'but', 'not', 'you', 'your', 'our', 'they', 'their', 'his', 'her', 'its', 'who', 'what',
  'when', 'where', 'which', 'will', 'would', 'can', 'could', 'should', 'about', 'after',
  'over', 'into', 'than', 'then', 'them', 'there', 'been', 'more', 'most', 'some', 'all',
  'any', 'out', 'new', 'one', 'two', 'also', 'just', 'said', 'says', 'how', 'why',
  'www', 'com', 'org', 'net', 'http', 'https', 'html', 'htm', 'php', 'index', 'amp',
]);

/**
 * tokenizeText — lowercased content tokens (>= 3 chars, no stop words, max 128).
 * @param {string} value
 * @returns {string[]}
 */
export function tokenizeText(value) {
  return [...new Set(
    String(value || '')
      .toLowerCase()
      .replace(/https?:\/\//g, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length >= 3 && !STOPWORDS.has(t) && !/^\d+$/.test(t)),
  )].slice(0, 128);
}

/**
 * selectFeedEntries — ranks feed entries by keyword overlap with `text`.
 *
 * Only entries that share at least `minOverlap` content tokens are returned;
 * unrelated headlines are never padded in as "matches".
 *
 * @param {object|null} feedData - parsed corroboration-feed.json
 * @param {string} text
 * @param {number} [limit=10]
 * @param {number} [minOverlap=2]
 * @returns {{ entries: Array, matchedKeywords: string[] }}
 */
export function selectFeedEntries(feedData, text, limit = 10, minOverlap = 2) {
  const entries = Array.isArray(feedData?.entries) ? feedData.entries.map(normalizeFeedEntry) : [];
  const tokens = tokenizeText(text);
  if (!entries.length || !tokens.length) return { entries: [], matchedKeywords: [] };

  const matchSet = new Set();
  const scored = entries
    .map((entry) => {
      const hay = new Set(tokenizeText(`${entry?.title || ''} ${entry?.snippet || ''}`));
      const hits = tokens.filter((t) => hay.has(t));
      return { entry, hits };
    })
    .filter((item) => item.hits.length >= minOverlap)
    .sort((a, b) => b.hits.length - a.hits.length)
    .slice(0, limit);

  scored.forEach((item) => item.hits.forEach((h) => matchSet.add(h)));
  return {
    entries: scored.map((item) => ({ ...item.entry, matchedTerms: item.hits })),
    matchedKeywords: [...matchSet].slice(0, 20),
  };
}

/**
 * buildFeedTimeline — a timeline made only of real timestamps: publication
 * times of matched feed headlines (oldest first) and the scan itself.
 *
 * @param {Array} feedEntries - normalized, matched feed entries
 * @param {number} [now=Date.now()]
 * @returns {Array<{label:string, detail:string, time:string}>}
 */
export function buildFeedTimeline(feedEntries, now = Date.now()) {
  const dated = (feedEntries || [])
    .map((e) => ({ e, t: parseFeedDate(e?.date) }))
    .filter((d) => d.t !== null)
    .sort((a, b) => a.t - b.t)
    .slice(-4);
  const events = dated.map(({ e, t }) => ({
    label: `Related headline · ${e.source || 'feed'}`,
    detail: String(e.title || '').slice(0, 120),
    time: new Date(t).toLocaleString(),
  }));
  events.push({
    label: 'Scan completed',
    detail: dated.length
      ? `${dated.length} dated related headline${dated.length !== 1 ? 's' : ''} in the corroboration feed`
      : 'No related headlines in the corroboration feed',
    time: new Date(now).toLocaleString(),
  });
  return events;
}

/**
 * smoothedConsistency — 0-100 consistency from supporting vs conflicting
 * evidence weight, pulled toward 50 when there is little evidence (a prior of
 * `prior` weight split evenly), so one weak signal cannot swing it to 0 or 100.
 *
 * @param {number} supportWeight
 * @param {number} conflictWeight
 * @param {number} [prior=2]
 * @returns {number}
 */
export function smoothedConsistency(supportWeight, conflictWeight, prior = 2) {
  const s = Math.max(0, supportWeight || 0);
  const c = Math.max(0, conflictWeight || 0);
  return Math.round(50 + (50 * (s - c)) / (s + c + prior));
}
