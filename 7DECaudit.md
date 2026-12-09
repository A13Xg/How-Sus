# How-Sus repository audit (7 Dec 2026)

Repository: `A13Xg/How-Sus` (public). Default branch: `main`. Audit branch: `audit/7DEC`.

## 1. Summary

**Stack:** a client-side React 19 single-page app built with Vite 8 (Rolldown), using framer-motion, jsPDF (which pulls in DOMPurify and html2canvas) and exifr. There is no backend. It deploys to GitHub Pages through `.github/workflows/deploy.yml`. A scheduled workflow (`refresh-data.yml`) runs `scripts/refresh-corroboration-feed.mjs` every 12 hours and commits `public/data/corroboration-feed.json` to `main`.

**Overall health:** the app builds, but `npm run lint` fails with 16 errors. There are no tests and no CI that runs on pull requests. Most of the logic sits in one 3,500-line `src/App.jsx`. Several heuristics in this "security analyzer" are wrong in ways that matter: substring domain matching, random numbers that feed the score, and feed fields that never match. The dependency tree has 14 known advisories (1 critical, 9 high). No secrets were found in the tree or in history.

**Top 5 issues**
1. **SEC-01:** Trusted-domain checks use substring matching. `bbc.com.evil.xyz` and `notreuters.com` are scored as "Trusted source" (base score 90).
2. **DEP-01:** 14 npm advisories, including vite <=8.1.5, postcss, dompurify <=3.4.18, cross-spawn (critical) and zod.
3. **SEC-02:** The downloadable HTML report puts user and LLM-controlled strings into HTML without escaping.
4. **BUG-01 / BUG-02:** The corroboration feed's `link` and `publishedAt` fields are read as `url` and `date`, so "Source freshness" is always "Unknown date". The URL "Domain age" is `Math.random()` and changes the score on every scan.
5. **CI-01 / TEST-01:** No lint, build or test CI on PRs, no tests, and lint is red on `main`.

## 2. Baseline (before any change, Node v24.13.0 / npm 11.6.2)

| Command | Result |
|---|---|
| `npm ci` | OK (181 packages) |
| `npm run lint` | **FAIL**: 16 errors (10× `motion` unused under `no-unused-vars`, 2× `process` undefined in `vite.config.js`, 2× `react-hooks/set-state-in-effect` at `src/App.jsx:3146` and `src/components/Header.jsx:43`, 1× `react-hooks/purity` at `src/components/VisualizationSection.jsx:57`, plus 1 more `motion`) |
| `npm run build` | OK, with a warning: main chunk 788 kB (>500 kB) |
| `npm test` | Not defined (no test suite) |
| `npm audit` | 14 vulnerabilities (1 low, 3 moderate, 9 high, 1 critical) |

`npm outdated` (wanted/latest): vite 8.0.8→8.4.1, react/react-dom 19.2.5→19.3.1, @vitejs/plugin-react 6.0.1→6.3.1, eslint 9.39.4→10.16.0 (major), @eslint/js →10.0.1 (major), framer-motion 12.38.0→15.0.1 (major), globals 17.5→17.15, eslint-plugin-react-hooks 7.0.1→7.1.1.

GitHub Actions: `deploy.yml` last ran on 2026-05-07. `refresh-data.yml` runs twice daily and succeeds.

## 3. Existing PRs

All 11 open PRs are Dependabot security or version bumps to `package-lock.json`. #19 also changes `package.json`. No two PRs bump the same package. Trial-merged on top of `main`, they build cleanly. #16 and #19 conflict in the lockfile with the other bumps, and the conflicts were resolved hunk-by-hunk in favour of the newer version.

| # | Title | Decision | Reason |
|---|---|---|---|
| 9 | Bump nanoid 3.3.11 → 3.3.18 | Fold in | Fixes GHSA for nanoid <=3.3.17. #19 (vite) then raises it to 3.3.20. |
| 10 | Bump postcss 8.5.9 → 8.5.28 | Fold in | Fixes 4 postcss advisories (<=8.5.22). #19 then raises it to 8.5.31. |
| 11 | Bump js-yaml 4.1.1 → 4.3.2 | Fold in | Fixes js-yaml 4.0.0–4.3.1 advisory. |
| 12 | Bump fflate 0.8.2 → 0.8.3 | Fold in | Fixes fflate advisory (jsPDF dependency). |
| 14 | Bump @humanfs/node 0.16.7 → 0.16.8 | Fold in | Fixes moderate advisory. |
| 15 | Bump browserslist 4.28.2 → 4.28.9 | Fold in | Fixes browserslist <=4.28.6 advisory. |
| 16 | Bump baseline-browser-mapping 2.10.18 → 2.11.22 | Fold in | Fixes the advisory. Lockfile conflict with #15 resolved to 2.11.22. |
| 17 | Bump brace-expansion 1.1.14 → 1.1.21 | Fold in | Fixes brace-expansion <=1.1.20 advisory. |
| 18 | Bump source-map-js 1.2.1 → 1.2.2 | Fold in | Fixes DoS advisory. |
| 19 | Bump vite 8.0.8 → 8.3.4 | Fold in | Fixes 7 vite/launch-editor advisories. Lockfile conflict resolved, `npm ci` and build verified. |
| 20 | Bump dompurify 3.3.3 → 3.4.17 | Fold in, then bump further | 3.4.17 is still inside the advisory range (<=3.4.18), so it is raised to the newest patched version in a follow-up commit. |

## 4. Findings

### SEC-01: Trusted / legitimate domain checks use substring matching
- **Severity:** High
- **Location:** `src/App.jsx:1185`, `src/App.jsx:1062`, `src/App.jsx:1184`, `src/App.jsx:1883`, `src/App.jsx:143-152`
- **Description:** `isTrusted = TRUSTED_DOMAINS.some((d) => domain.includes(d))` treats any host that *contains* a trusted domain as trusted. For example, `bbc.com.attacker.xyz`, `reuters.com-login.top` and `notcnn.com` all get base score 90 and the label "Trusted source". The same kind of bug has three more forms. Brand impersonation uses `PHISHING_LEGITIMATE_DOMAINS.has(domain)`, so legitimate subdomains like `accounts.google.com` are flagged as phishing. `hostname.replace('www.', '')` strips the first `www.` anywhere in the name. The link extractor's `h.endsWith(t)` matches `.ru` against `guru`.
- **Evidence:** Reading the code: `'bbc.com.evil.xyz'.includes('bbc.com') === true`.
- **Recommended action:** Match exact domains or `.`-bounded suffixes, strip only a leading `www.`, and check TLDs with a leading dot.
- **Plan:** Auto-fix in PR (pure logic, covered by new unit tests).
- **Status:** Fixed in 33f494a (new `src/lib/domain.js`, unit-tested in `test/domain.test.js`)

### SEC-02: HTML report export interpolates unescaped content
- **Severity:** Medium
- **Location:** `src/components/ResultsPanel.jsx:748-829`
- **Description:** `buildHTML` writes `inputLabel`, finding labels and values, source labels and the AI summary straight into an HTML string that the user downloads and opens from `file://`. The URL or text input can come from a crafted `#share=` link (`src/App.jsx:3141-3150`), and the AI summary is LLM output. Either can inject markup or script into the saved report.
- **Evidence:** ``row([... `${f.label}` ..., `${f.value}`])``, `<p>${results.aiAnalysis.summary}</p>`, `<strong>Input:</strong> ${inputLabel}`.
- **Recommended action:** HTML-escape every interpolated value. Also delay `URL.revokeObjectURL` until after the download starts (`ResultsPanel.jsx:828`, `App.jsx:3372`).
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 60bacc7 (`src/lib/html.js` escapeHtml; delayed revoke also in the CSV export, 33f494a)

### SEC-03: Privacy claims are inaccurate
- **Severity:** Medium
- **Location:** `src/components/Footer.jsx:55`, `README.md` (Limitations section)
- **Description:** The footer says "No data leaves your browser". In fact every URL scan sends the URL to `api.microlink.io` (`src/App.jsx:3283-3314`), the update check calls `api.github.com`, and optional AI analysis sends content to OpenAI or Google.
- **Evidence:** `fetch(\`https://api.microlink.io/?url=...\`)` runs unconditionally for URL scans.
- **Recommended action:** Correct the footer and README wording. Whether to make the Microlink screenshot opt-in is a product decision, so it stays a recommendation.
- **Plan:** Auto-fix the wording in PR. Opt-in screenshot: Recommend only.
- **Status:** Fixed. Footer in cf139e8, README in 3dd4d28; follow-up: Microlink screenshots are now opt-in (off by default, Settings → Privacy & Data)

### DEP-01: Vulnerable dependencies
- **Severity:** High (1 critical, 9 high in total)
- **Location:** `package-lock.json`
- **Description:** `npm audit` reports @babel/core, @humanfs/node, baseline-browser-mapping, brace-expansion, browserslist, cross-spawn (critical), dompurify, fflate, js-yaml, nanoid, postcss, source-map-js, vite and zod. Almost all of them are build-time dependencies. dompurify ships to the browser through jsPDF.
- **Evidence:** See the Baseline section.
- **Recommended action:** Fold in #9–#20, then run `npm audit fix` for the remaining ones (cross-spawn, zod, @babel/core, and dompurify ≥ patched).
- **Plan:** Auto-fix in PR.
- **Status:** Fixed: PRs #9–#20 folded in, then bec35a5 (`npm audit fix`, dompurify 3.5.1). `npm audit` now reports 0 vulnerabilities

### DEP-02: Major upgrades available
- **Severity:** Low
- **Location:** `package.json`
- **Description:** framer-motion 12→15, eslint/@eslint/js 9→10. Both are majors with API or config changes. The animation changes can only be checked visually.
- **Recommended action:** Apply in-range minor updates now. Try eslint 10 if peer dependencies allow it, and leave framer-motion 15 for a human to check visually.
- **Plan:** In-range updates: Auto-fix. Majors: Recommend only, unless they verify cleanly.
- **Status:** Fixed: in-range updates in bec35a5; ESLint 10 in 63d5755; follow-up: framer-motion 15.0.2 (no breaking change applies; the score-gauge `strokeDashoffset` animation was checked in headless Chrome and renders the expected value)

### BUG-01: Feed entry fields never match, so freshness and source links are dead
- **Severity:** Medium
- **Location:** `src/App.jsx:563-590`, `src/App.jsx:728-755`, `src/App.jsx:884-922`
- **Description:** The feed JSON entries have `link` and `publishedAt` (`scripts/refresh-corroboration-feed.mjs:48-55`), but the app reads `entry.url` and `entry.date`. As a result "Source freshness" is always "Unknown date" (score 30), and feed article links and publish dates never appear. `computeSourceFreshness` also sorts RFC-822 date strings lexically and labels the first one as `newestDate`, which is wrong.
- **Evidence:** `Object.keys(feed.entries[0])` gives `source,title,link,publishedAt,snippet,tier`.
- **Recommended action:** Normalise feed entries (`url ← link`, `date ← publishedAt`), keep only http(s) links, and sort by parsed timestamp.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 33f494a (`src/lib/feed.js`, unit-tested)

### BUG-02: URL "Domain age" is a random number that changes the score
- **Severity:** Medium
- **Location:** `src/App.jsx:1191`, `src/App.jsx:1201`, `src/App.jsx:1269-1285`
- **Description:** `domainAgeDays = Math.floor(Math.random() * 3000) + 100`. It is shown as "Domain age (est.) ~N years", marked "good" when over 1 year, and feeds the base score (`60 + domainAgeDays/100`). The same URL therefore gets a different score on every scan, and the user sees a fabricated domain age.
- **Recommended action:** Remove the random value. Show the domain age as "Unknown (WHOIS unavailable)" with info status, keep the WHOIS links, and use a fixed neutral base (70, about the old mean).
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 33f494a

### BUG-03: "New version available" banner shows forever after any commit
- **Severity:** Medium
- **Location:** `src/lib/updateChecker.js:20-48`, `src/App.jsx:3161-3164`, `src/App.jsx:3412`
- **Description:** The stored SHA is only written when it is absent and never updated on dismiss. After the first visit, every later commit to `main`, including the automated feed refresh every 12 hours, makes the banner appear on every page load permanently. The banner links to `/releases`, but the repo has no releases.
- **Recommended action:** Check only commits that touch `src/` (`/commits?sha=main&path=src&per_page=1`), store the SHA when the banner is dismissed, and link to the commit history.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in cf139e8

### BUG-04: Scan history labels code scans as "Image"
- **Severity:** Low
- **Location:** `src/App.jsx:3321-3326`
- **Description:** The `inputSummary` fallback for anything other than url or text is `file?.name ?? 'Image'`, so code-snippet scans are recorded as "Image".
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 33f494a

### BUG-05: Pseudo source IDs are rendered as links
- **Severity:** Low
- **Location:** `src/components/ResultsPanel.jsx:234-235`
- **Description:** Only `'text-analysis'` is excluded, so `date-filter`, `image-exif` and `image-hash` become links to `https://image-exif/` and similar.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 60bacc7

### BUG-06: Curly-quote regexes lost their smart quotes
- **Severity:** Low
- **Location:** `src/App.jsx:949`, `src/App.jsx:1487`, `src/App.jsx:1531`, `src/App.jsx:1640`
- **Description:** `[""]` contains two ASCII `"` characters (verified with `od -c`), even though the comments promise `“”`. As a result, typographic quotes in pasted articles are never detected as citations.
- **Plan:** Auto-fix in PR (use `[“”"]`).
- **Status:** Fixed in 33f494a

### BUG-07: Placeholder / wrong links in UI
- **Severity:** Low
- **Location:** `src/components/Footer.jsx:15-16`, `src/components/ResultsPanel.jsx:744`
- **Description:** The footer has a "Contact" link to `contact@howsus.example.com` (a placeholder) and a "Privacy" link to `#privacy` (no such anchor). The PDF footer names `howsus.github.io`, but the app is at `a13xg.github.io/How-Sus`.
- **Plan:** Auto-fix in PR (link to GitHub issues and the README privacy section, and fix the domain).
- **Status:** Fixed in cf139e8 (footer links) and 60bacc7 (PDF footer domain)

### BUG-08: 64-bit Mach-O magic missing
- **Severity:** Low
- **Location:** `src/App.jsx:2063-2084`
- **Description:** Only the 32-bit Mach-O magics `FEEDFACE` and `CEFAEDFE` are present. The common 64-bit `FEEDFACF` and `CFFAEDFE` signatures go undetected as executables.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 33f494a

### QUAL-01: Lint fails on main (16 errors)
- **Severity:** Medium
- **Location:** `eslint.config.js`, `vite.config.js:6,12`, `src/App.jsx:3146`, `src/components/Header.jsx:43`, `src/components/VisualizationSection.jsx:57`, and 10 components that import `motion`
- **Description:** Core `no-unused-vars` does not see `<motion.div>` JSX usage. The Vite config uses Node globals under browser globals. There are two setState-in-effect cases (share-link restore and Header modal init) and `Math.random()` during render in the skeleton.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in b6110eb (and 63d5755 for the new ESLint 10 rule). `npm run lint` now passes with 0 problems

### QUAL-02: Monolithic `App.jsx` (3,504 lines)
- **Severity:** Low
- **Location:** `src/App.jsx`
- **Description:** All analyzers, constants and the root component live in one file, which makes them untestable and hard to review.
- **Recommended action:** Extract pure helpers into `src/lib/`. This PR extracts the domain, feed and HTML-escaping helpers it fixes (so they can be tested). A full split of the analyzers is left as a recommendation.
- **Plan:** Partial auto-fix. The rest is Recommend only (large mechanical move with UI-only verification).
- **Status:** Partially fixed: domain, feed and HTML helpers extracted to `src/lib/`. Deferred: full split of the analyzers

### QUAL-03: Simulated data presented as findings
- **Severity:** Medium
- **Location:** `src/App.jsx:319-383` (`generateDuplicates`), `src/App.jsx:397-409` (`generateTimeline`), `src/App.jsx:501-636` and `src/App.jsx:638-785` (cross-check sources such as "NewsWire Digest" and "Independent Blog")
- **Description:** The "similar sources" list, engagement levels, timeline times and many cross-check "sources" are generated from a hash of the domain or from `Math.random()`. In the UI they look like real observations. For a tool about authenticity, this is misleading.
- **Recommended action:** Label them clearly as simulated or illustrative, or remove them. That is a product decision.
- **Plan:** Recommend only.
- **Status:** Fixed in follow-up: fabricated data removed rather than labelled. `generateDuplicates` and the random timeline are gone; URL cross-check entries now come only from measured signals (trusted list, HTTPS, suspicious domain/URL wording) and real feed matches (at least two shared content terms, no padding with unrelated headlines); text cross-check sources are named as heuristics; the timeline uses real feed timestamps; consistency is smoothed toward 50 on thin evidence

### PERF-01: 788 kB main bundle
- **Severity:** Low
- **Location:** `src/components/ResultsPanel.jsx:28`
- **Description:** jsPDF (with html2canvas and DOMPurify) is imported eagerly but only used when the user clicks "PDF".
- **Recommended action:** Lazy-load jsPDF with `import()` inside the click handler.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in 60bacc7 (main chunk 788 kB → 551 kB; jsPDF is now a 399 kB on-demand chunk)

### TEST-01: No automated tests
- **Severity:** Medium
- **Location:** repo-wide (`wiki/Developer-Guide.md:146` says "No automated test suite currently")
- **Recommended action:** Add a zero-dependency `node --test` suite for the pure libraries (sentiment, readability, dark patterns, formality, code analyzer) and the new domain, feed and escape helpers.
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in a4d2f6b (18 tests). Adding them also found a gap: the classic `bash -i >& /dev/tcp/…` reverse shell was not detected despite the README's claim, so a detection rule was added

### CI-01: No CI for pull requests or pushes
- **Severity:** Medium
- **Location:** `.github/workflows/`
- **Description:** Only the deploy and data-refresh workflows exist. Nothing runs lint or build on PRs, and there is no Dependabot config file (security updates arrive, but GitHub Actions are not tracked).
- **Recommended action:** Add `ci.yml` (lint, test, build on Node 20.19 and 22, with npm cache, read-only permissions and concurrency), `.github/dependabot.yml` (npm and github-actions), and CodeQL (public repo).
- **Plan:** Auto-fix in PR.
- **Status:** Fixed in e674f27

### CI-02: Refreshed feed data is never deployed
- **Severity:** Medium
- **Location:** `.github/workflows/refresh-data.yml:24-36`, `.github/workflows/deploy.yml:3-6`
- **Description:** The refresh job pushes with `GITHUB_TOKEN`. Pushes made with `GITHUB_TOKEN` do not trigger other workflows, so `deploy.yml` (on `push`) has not run since 2026-05-07. The live site still serves a May feed while `main` gets 2 commits a day.
- **Evidence:** `gh run list --workflow deploy.yml` shows the last run on 2026-05-07, while `refresh-data` runs succeed daily.
- **Recommended action:** Add `workflow_run: { workflows: ["Refresh Corroboration Feed"], types: [completed] }` to `deploy.yml`, or have the refresh job call `gh workflow run deploy.yml` (needs `actions: write`).
- **Plan:** Recommend only. The audit rules forbid extending deploy workflows.
- **Status:** Fixed at merge: `deploy.yml` now also runs on `workflow_run` after a successful "Refresh Corroboration Feed" on `main` (deploy Node bumped to 22)

### CI-03: Data-refresh commit noise and a dead Reuters feed
- **Severity:** Low
- **Location:** `.github/workflows/refresh-data.yml`, `scripts/refresh-corroboration-feed.mjs:12`
- **Description:** More than 470 of the 517 commits on `main` are `chore(data): refresh corroboration feed`. The Reuters feed URL returns HTTP 404 on every run (`feedStatus`), yet the README advertises Reuters as a source.
- **Recommended action:** Commit the feed to a separate data branch, or build it at deploy time. Replace or remove the Reuters source; which source to use is an editorial choice.
- **Plan:** Recommend only. The docs are corrected to say Reuters is currently failing.
- **Status:** Fixed: Reuters replaced by The Guardian World RSS at merge; follow-up: the feed is now fetched at build time by `deploy.yml` (every 12 h and on push) and `refresh-data.yml` is removed, so feed updates no longer create commits. The script refuses to overwrite the committed fallback snapshot with an empty feed

### DOC-01: README / wiki inaccuracies
- **Severity:** Low
- **Location:** `README.md`, `wiki/AI-Analysis-Setup.md:27,42,46`, `wiki/Developer-Guide.md:146`
- **Description:**
  - The README says Node 18+, but Vite 8 requires `^20.19.0 || >=22.12.0`.
  - The Gemini default is documented as `gemini-1.5-flash`, but the code uses `gemini-2.0-flash`.
  - The README has a License badge and links a `LICENSE` file that does not exist.
  - There are no test or CI docs.
  - Microlink is not disclosed in the privacy notes.
- **Plan:** Auto-fix in PR (no screenshots exist yet, so they are added too).
- **Status:** Fixed in 3dd4d28

### LIC-01: No LICENSE file
- **Severity:** Low
- **Location:** repo root
- **Description:** The README declares the MIT License, but no `LICENSE` file exists. GitHub reports `license: null`, so the code is legally "all rights reserved".
- **Recommended action:** The owner adds a `LICENSE` file with their chosen licence and copyright line.
- **Plan:** Recommend only (a legal decision). The README wording is adjusted and the broken badge removed.
- **Status:** Fixed in follow-up: MIT `LICENSE` added (the licence the README always declared), `license` field in `package.json`, README badge and section restored

### HYG-01: Stray `changes.bundle` in history
- **Severity:** Info
- **Location:** git history (added and then removed around commit `11f1dba`)
- **Description:** A git bundle was committed and later removed. It is not in the tree, and no secrets were found in a history grep (`sk-…`, `AIza…`, `ghp_…`, private keys).
- **Plan:** Recommend only (no history rewrite).
- **Status:** Deferred: informational, no action needed

### A11Y-01: Escape key resets results even while typing
- **Severity:** Low
- **Location:** `src/lib/useKeyboardShortcuts.js:15`
- **Description:** Pressing Escape anywhere, including inside the text area, clears the completed scan. Shift+Enter bypasses InputSection validation.
- **Plan:** Recommend only (UX decision).
- **Status:** Fixed at merge: Escape inside a field now only leaves the field, and Shift+Enter uses the same validation as the Scan button (`src/lib/validateInput.js`, tested)

## 5. Action plan

1. Fold in Dependabot PRs #9–#12 and #14–#20, then run `npm audit fix` and in-range updates.
2. Fix lint: ESLint config, the setState-in-effect cases and the impure render.
3. Fix SEC-01: extract `src/lib/domain.js` with suffix-safe matching and use it everywhere.
4. Fix SEC-02: escape the HTML export and delay the object-URL revoke.
5. Fix BUG-01: feed normalisation and freshness sorting.
6. Fix BUG-02: remove the random domain age.
7. Fix BUG-03: update checker scoped to `src/`, store the SHA on dismiss, link to commits.
8. Fix BUG-04 to BUG-08 and SEC-03 (privacy wording).
9. Fix PERF-01: lazy-load jsPDF.
10. Add the `node --test` suite and an `npm test` script.
11. Add the CI workflow, `dependabot.yml` and CodeQL.
12. Update the README and wiki, add screenshots and badges.
13. Verify (clean install, lint, test, build, preview smoke), watch CI, and update this doc with statuses and the outcome.

## 6. Outcome

Audit PR: #21 (`audit/7DEC`). Before is `main` at 8326303; after is the head of `audit/7DEC`. Node 24.13 locally; CI on Node 20.19 and 22.

| Check | Before | After |
|---|---|---|
| `npm ci` | OK | OK |
| `npm run lint` | FAIL (16 errors) | PASS (0 problems, ESLint 10) |
| `npm test` | not defined | PASS (20/20, `node --test`) |
| `npm run build` | OK, 788 kB main chunk | OK, 551 kB main chunk (+399 kB lazy jsPDF chunk) |
| `npm audit` | 14 vulns (1 critical, 9 high) | 0 vulnerabilities |
| Preview smoke (`vite preview`) | n/a | `/` and `/data/corroboration-feed.json` return 200. Home, URL scan and text scan render with no page errors (headless Chromium) |
| GitHub CI | none for PRs | `CI` (Node 20.19 and 22) and `CodeQL` green |

Totals: 25 findings. 23 fixed (CI-02 and A11Y-01 at merge; SEC-03, DEP-02, QUAL-03, CI-03 and LIC-01 in the follow-up), 1 partially fixed (QUAL-02: helpers extracted, analyzers not split) and 1 informational with no action needed (HYG-01). See each finding's Status line.

Additional observation from the screenshots: on text scans, the "Duplicate Detection Network" and "Verification Timeline" cards keep showing loading skeletons, because text results have no duplicates or timeline (`src/components/VisualizationSection.jsx`). This is cosmetic and left for a UX pass.

### Follow-up (deferred items)

Decisions taken by the maintainer's delegate: MIT licence; remove fabricated data rather than label it; build the feed at deploy time instead of committing it; make Microlink opt-in; upgrade framer-motion to 15.

Further problems found and fixed while doing this:
- The custom trusted / blocked domain lists in Settings were saved but never used by the analyzer. URL scans now honour them (a blocked entry wins).
- The "Animations" setting did nothing. It now forces reduced motion app-wide through `MotionConfig`; on, it follows the OS preference.
- The update-check interval setting did nothing. The check now repeats at the chosen interval.
- Ctrl+K focused `#url-input`, which did not exist. The URL field now has that id.
- URL scans flagged "Language formality" as critical from a few slug words (e.g. bbc.com). It is now informational unless the URL itself contains slang or shouting.
- Feed matching no longer counts stop words or URL fragments (`www`, `com`, `html`) as topic matches.

Verification: lint 0 problems, `npm test` 24/24, build OK, `npm audit` 0 vulnerabilities. Headless Chrome against `vite preview`: URL (trusted and suspicious), text scans and the Settings drawer render with no page errors; gauge offset matches the score; Escape in a field keeps results, Escape outside resets, Ctrl+K focuses the URL field. README screenshots re-captured.
