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
