/**
 * domain.js — Hostname helpers used by URL / link analysis.
 *
 * All matching is done on whole DNS labels so that look-alike hosts such as
 * `bbc.com.evil.xyz` or `notreuters.com` are NOT treated as `bbc.com` /
 * `reuters.com`.
 */

/**
 * normalizeHostname — lowercases a hostname, drops a trailing dot and a
 * single leading `www.` label.
 * @param {string} hostname
 * @returns {string}
 */
export function normalizeHostname(hostname) {
  return String(hostname || '')
    .toLowerCase()
    .replace(/\.$/, '')
    .replace(/^www\./, '');
}

/**
 * hostMatchesDomain — true when `host` equals `domain` or is a subdomain of it.
 * @param {string} host   - e.g. "news.bbc.co.uk"
 * @param {string} domain - e.g. "bbc.co.uk"
 * @returns {boolean}
 */
export function hostMatchesDomain(host, domain) {
  const h = normalizeHostname(host);
  const d = normalizeHostname(domain);
  if (!h || !d) return false;
  return h === d || h.endsWith(`.${d}`);
}

/**
 * hostMatchesAny — true when `host` matches any domain in `domains`.
 * @param {string} host
 * @param {Iterable<string>} domains
 * @returns {boolean}
 */
export function hostMatchesAny(host, domains) {
  for (const d of domains) {
    if (hostMatchesDomain(host, d)) return true;
  }
  return false;
}

/**
 * getTld — last DNS label of a hostname (without the dot).
 * @param {string} host
 * @returns {string}
 */
export function getTld(host) {
  const h = normalizeHostname(host);
  const idx = h.lastIndexOf('.');
  return idx === -1 ? h : h.slice(idx + 1);
}

/**
 * hasTld — true when the host's TLD is one of `tlds` (given without dots).
 * @param {string} host
 * @param {string[]} tlds
 * @returns {boolean}
 */
export function hasTld(host, tlds) {
  return tlds.includes(getTld(host));
}
