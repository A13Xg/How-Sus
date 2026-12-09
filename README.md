# HowSus — Security & Authenticity Analyzer

> A client-side, browser-based tool to analyze the authenticity and security of URLs, text, code snippets, images, and files. Runs on GitHub Pages with no backend of its own.

[![CI](https://github.com/A13Xg/How-Sus/actions/workflows/ci.yml/badge.svg)](https://github.com/A13Xg/How-Sus/actions/workflows/ci.yml)
[![CodeQL](https://github.com/A13Xg/How-Sus/actions/workflows/codeql.yml/badge.svg)](https://github.com/A13Xg/How-Sus/actions/workflows/codeql.yml)
[![GitHub Pages](https://img.shields.io/badge/Live%20App-GitHub%20Pages-blue)](https://a13xg.github.io/How-Sus/)
![Node](https://img.shields.io/badge/node-%5E20.19%20%7C%7C%20%3E%3D22.12-339933?logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

| Home | URL scan |
|------|----------|
| ![HowSus home screen](docs/screenshots/home.png) | ![URL scan results](docs/screenshots/url-scan.png) |
| **Text scan** | **Mobile** |
| ![Text scan results](docs/screenshots/text-scan.png) | <img src="docs/screenshots/mobile.png" alt="HowSus on a mobile viewport" width="260"> |

---

## What It Does

HowSus analyzes content using multiple heuristic engines running entirely in your browser:

- **URL Security** — HTTPS/TLS check, short URL detection, phishing brand impersonation, typosquatting (Levenshtein edit distance), IP-only hosting, bulletproof TLD detection, notification abuse patterns, security header notes
- **Text Analysis** — suspicious keyword detection, caps ratio, sentiment scoring, readability, dark patterns, named entities, claim density, formality, email header analysis (SPF/DKIM/DMARC), link extraction, encoding/obfuscation detector (base64, hex, zero-width chars)
- **Code Analysis** — static analysis for Bash/sh, Python, and PowerShell: 40+ suspicious patterns including reverse shells, credential theft, privilege escalation, obfuscation, C2 patterns, and more
- **Image Forensics** — 12+ point pipeline: EXIF extraction (aperture, ISO, GPS, copyright, artist, user comment), SHA-256 fingerprint, MIME sniffing, LSB steganography detection, AI-generation signals, saturation analysis, metadata date cross-validation
- **File Inspection** — magic byte detection, entropy analysis, SHA-256 hash, string extraction (embedded URLs, emails), suspicious filename patterns, archive detection
- **AI Analysis** — optional, using your own OpenAI or Google Gemini API key (processed in your browser, not stored)
- **Risk Score Breakdown** — visual bar chart showing critical/warning/good/info signal distribution
- **Transparent Results** — every finding shows the exact evidence and full data-path trace; critical findings highlighted with red borders

---

## Features

| Feature | Description |
|---------|-------------|
| 🔗 URL Security | HTTPS, typosquatting, phishing brands, IP hosting, bulletproof TLDs, short URL detection |
| 📝 Text Analysis | 39 suspicious keywords, CAPS, sentiment, readability, dark patterns, named entities, claim density |
| 💻 Code Analysis | Bash/Python/PowerShell static analysis — 40+ patterns, reverse shells, C2, obfuscation |
| 🖼 Image Forensics | 12+ point pipeline: EXIF, SHA-256, MIME sniff, canvas LSB steganography, saturation |
| 📁 File Inspection | Magic bytes, entropy, string extraction, suspicious filename patterns |
| 🤖 AI Analysis | OpenAI (GPT-4o-mini) and Google Gemini 2.x integration — optional, browser-only |
| 📊 Risk Breakdown | CSS-only bar chart: critical/warning/good/info signal distribution |
| 🚨 Red Flag Highlighting | Critical findings show red borders, 🚨 icon, summary box, and pulsing gauge |
| 📧 Email Header Analysis | Paste raw email headers for SPF/DKIM/DMARC authentication check |
| 🔤 Encoding Detector | Detects base64 blocks, hex escapes, zero-width/invisible Unicode chars |
| 🔍 Typosquatting Detector | Levenshtein distance check against 15 popular brands |
| 🔎 Transparent Data Path | Click any finding to see step-by-step determination |
| ⚠️ Dark Patterns | 6-category manipulative framing detector |
| 💬 Sentiment Analysis | AFINN-165 scoring with word-level highlighting |
| 📖 Readability | Flesch Reading Ease + grade level |
| 🕰 Scan History | Last 10 scans in localStorage |
| 📤 PDF & HTML Export | Full report download with data paths |
| 🔗 Share Link | Base64-encoded URL hash for sharing scans |

---

## Getting Started

### Prerequisites
- Node.js `^20.19.0 || >=22.12.0` (required by Vite 8) and npm

### Local Development

```bash
git clone https://github.com/A13Xg/How-Sus.git
cd How-Sus
npm install
npm run dev          # http://localhost:5173
```

### Production Build

```bash
npm run build        # outputs to dist/
npm run preview      # preview the production build
```

### Lint & Test

```bash
npm run lint         # ESLint (flat config, React hooks rules)
npm test             # node:test unit tests in test/ (no extra dependencies)
```

### Configuration

No environment variables are needed for local development. The build reads `GITHUB_ACTIONS` and `GITHUB_REPOSITORY` (set automatically by GitHub Actions) to choose the Pages base path. AI API keys are entered in the app at runtime and are never stored or committed.

### CI

| Workflow | Trigger | What it does |
|----------|---------|--------------|
| `ci.yml` | push to `main`, pull requests | `npm ci`, lint, test, build, `npm audit --omit=dev` on Node 20.19 and 22 |
| `codeql.yml` | push, pull requests, weekly | CodeQL code scanning (JavaScript) |
| `deploy.yml` | push to `main`, every 12 h | Fetches the latest corroboration feed, builds and deploys to GitHub Pages |

Dependabot (`.github/dependabot.yml`) keeps npm packages and GitHub Actions up to date.

### Data Refresh

```bash
npm run refresh:data  # fetches latest headlines from BBC, NPR, PBS, DW and The Guardian
```

---

## Architecture

HowSus is a fully static single-page application. No backend, no server — all analysis happens in your browser.

```
┌─────────────────────────────────────────────────────┐
│                  Browser (React 19)                   │
│                                                       │
│  ┌────────────────────────────────────────────────┐  │
│  │                  App.jsx (root)                 │  │
│  │  State: aiConfig, inputData, scanResults, ...   │  │
│  └──────────┬───────────────────────────────────┘  │  │
│             │                                       │
│  ┌──────────▼──────────┐  ┌──────────────────────┐ │
│  │   Analysis Pipeline  │  │   UI Components      │ │
│  │  analyzeUrl()        │  │   ResultsPanel       │ │
│  │  analyzeText()       │  │   InputSection       │ │
│  │  analyzeImage()      │  │   VisualizationSection│ │
│  │  analyzeCodeSnippet()│  │   NetworkGraph       │ │
│  │  analyzeFile()       │  │   TimelineGraph      │ │
│  └──────────┬──────────┘  └──────────────────────┘ │
│             │                                       │
│  ┌──────────▼──────────┐  ┌──────────────────────┐ │
│  │   Analysis Libraries │  │   External (optional) │ │
│  │  sentiment.js        │  │  OpenAI API           │ │
│  │  readability.js      │  │  Google Gemini API    │ │
│  │  darkPatterns.js     │  │  Microlink.io         │ │
│  │  formalityAnalyzer.js│  └──────────────────────┘ │
│  │  codeAnalyzer.js     │                           │
│  │  domain.js · feed.js │                           │
│  │  logger.js           │                           │
│  └──────────┬──────────┘                            │
│             │                                       │
│  ┌──────────▼──────────┐                            │
│  │   Static Data        │                            │
│  │  corroboration-feed  │                            │
│  │  .json (BBC,Guardian,│                            │
│  │  NPR, PBS, DW)       │                            │
│  └─────────────────────┘                            │
└─────────────────────────────────────────────────────┘
         │ GitHub Actions refreshes feed daily
         ▼
    GitHub Pages (static hosting)
```

### GitHub Pages Constraints

| Capability | Status | Notes |
|-----------|--------|-------|
| URL/text/image analysis | ✅ Available | Fully client-side heuristics |
| EXIF extraction | ✅ Available | Via `exifr` library (lazy-loaded) |
| AI analysis | ✅ Available | User-supplied API key, browser-only |
| Scan history | ✅ Available | localStorage |
| Feed refresh | ✅ Available | GitHub Actions scheduled job |
| Reverse image search | ❌ Unavailable | Requires server-side proxy |
| Real-time fact-check API | ❌ Unavailable | Requires server-side secret management |
| Domain WHOIS lookup | ❌ Unavailable | CORS-blocked from browser |

The **Environment Badge** in the app header visually indicates which features are available in your current runtime environment (GitHub Pages vs. local dev). Hover over the `?` for details.

---

## Project Structure

```
How-Sus/
├── index.html                          # App shell with loading screen
├── vite.config.js                      # Vite build config
├── package.json
├── public/
│   ├── favicon.svg
│   └── data/
│       └── corroboration-feed.json     # Curated news headlines (auto-refreshed)
├── scripts/
│   └── refresh-corroboration-feed.mjs # Feed refresh script (GitHub Actions)
├── test/                               # node:test unit tests (npm test)
├── docs/screenshots/                   # README screenshots
├── wiki/                               # User & developer guides
└── src/
    ├── main.jsx                        # React entry point + ErrorBoundary
    ├── App.jsx                         # Root component + analysis pipeline
    ├── App.css
    ├── index.css
    ├── components/
    │   ├── Header.jsx/css              # Title bar + AI config
    │   ├── InputSection.jsx/css        # URL/Text/Image input tabs
    │   ├── ResultsPanel.jsx/css        # Results display (score, findings, cross-check)
    │   ├── VisualizationSection.jsx/css# Scan progress animation
    │   ├── NetworkGraph.jsx/css        # Source network visualization
    │   ├── TimelineGraph.jsx/css       # Verification timeline
    │   ├── EnvironmentBadge.jsx/css    # Runtime feature indicator  [NEW]
    │   ├── LogPanel.jsx/css            # Developer log terminal
    │   ├── SettingsPanel.jsx/css       # User preferences
    │   ├── ExpandablePanel.jsx/css     # Collapsible section wrapper
    │   ├── AnimatedProgressBar.jsx/css # Progress bar
    │   ├── Footer.jsx/css
    │   ├── ErrorBoundary.jsx/css       # React error boundary
    │   └── ThemeProvider.jsx           # Dark/light/high-contrast theme
    └── lib/
        ├── sentiment.js                # AFINN-165 sentiment scoring
        ├── readability.js              # Flesch-Kincaid readability
        ├── darkPatterns.js             # Manipulative framing detection
        ├── formalityAnalyzer.js        # Language formality scoring  [NEW]
        ├── codeAnalyzer.js             # Bash/Python/PowerShell static analysis
        ├── domain.js                   # Label-safe hostname / TLD matching
        ├── feed.js                     # Corroboration feed normalisation & freshness
        ├── html.js                     # HTML escaping for report export
        ├── logger.js                   # Circular-buffer logger
        ├── settings.js                 # User settings (localStorage)
        ├── updateChecker.js            # GitHub commit update checker
        ├── useLocalStorage.js          # localStorage React hook
        └── useKeyboardShortcuts.js     # Keyboard shortcuts
```

---

## Analysis Algorithms

### Authenticity Score (0–100)

A weighted combination of heuristic signals:

**URL Analysis:**
- Base: 90 (trusted domain, exact or subdomain match), 20 (suspicious domain), or 70 (unknown). Domain age is not estimated because WHOIS is unavailable in the browser
- Adjustments: -10 (no HTTPS), -15 (clickbait URL patterns), -20 (suspicious domain), -10 (risky TLD), -20 (IP address hostname)
- Bonuses from: cross-source consistency, language formality, source freshness

**Text Analysis:**
- Base: 70
- Deductions: -8 per suspicious keyword, -15 (excessive caps), -10 (exclamation spam), -4 per hedging phrase
- Bonuses: +5 (quotes), +5 (numbers), +10 (>200 words), +8 (proper quote attribution), +5 (statistics), +8 (named entities), +5 (source attributions)

**Image Analysis:**
- Base: 60
- Bonuses: +10 (date in EXIF), +10 (camera info), +5 (GPS coordinates)
- Deductions: -20 (editing software), -25 (AI generation detected), -15 (no EXIF), -20 (MIME mismatch), -8 (over-saturated colors), -10 (steganography indicator), -12 (date inconsistency), -5 (alpha channel compositing)

### Signal Confidence (0–100)

Measures how much supporting evidence was gathered:
- +25 (baseline)
- +up to 20 (findings breadth)
- +up to 12 (tier-1 corroborating sources × 4)
- +up to 8 (feed keyword matches × 2)
- +up to 10 (corroboration ratio)
- +15 (AI analysis confirmation)
- +up to 10 (image EXIF richness)

### Cross-Source Consistency Score

Tier-weighted corroboration system:
- **Tier 1 (weight 1.0):** Reuters, AP, BBC, NPR, PBS, PolitiFact, Snopes, FactCheck.org, ABC Australia, Nature, Science
- **Tier 2 (weight 0.75):** The Guardian, NYT, WaPo, Bloomberg, WSJ, Economist, DW, CNN, NBC, CBS, USA Today, The Atlantic, New Yorker
- Tier 3 (weight 0.5): HowSus's own heuristic signals
- Score = `50 + 50 × (S − C) / (S + C + 2)`, where S and C are the tier-weighted totals of corroborating and conflicting entries. The `+ 2` pulls the score toward 50 when there is little evidence.

Every cross-check entry comes from something HowSus measured (the trusted-domain list, HTTPS, suspicious domain or URL wording, claim structure in text) or from a real headline in the corroboration feed that shares at least two content terms with the input. HowSus does not invent sources, similarity matches or engagement figures, and it does not track cross-platform spread (that needs server-side APIs).

### Image Forensic Pipeline

12-point analysis:
1. **EXIF Extraction** — camera make/model, capture date, GPS, software
2. **SHA-256 Fingerprint** — unique file identifier via Web Crypto API
3. **MIME Sniffing** — magic bytes vs. file extension mismatch detection
4. **Canvas Dimensions** — actual pixel resolution via HTML Canvas
5. **Color Saturation** — RGB→HSL sampling; >75% avg = AI/filter signal
6. **Compression Ratio** — bytes/pixel; anomalous values flag steganography
7. **Metadata Date Cross-validation** — EXIF date vs. file.lastModified
8. **GPS Validation** — range check (lat ±90°, lon ±180°)
9. **Alpha Channel Detection** — transparency = possible compositing
10. **Aspect Ratio Analysis** — unusual ratios flag heavy cropping
11. **Steganography Indicators** — file size anomaly for format/dimensions
12. **Software Fingerprint** — 22 editing tools + AI generators (MidJourney, DALL-E, Stable Diffusion, etc.)

---

## Optional AI Analysis

Add your OpenAI or Google Gemini API key in the header to unlock AI-powered analysis:

- **OpenAI:** Key starts with `sk-...` — uses `gpt-4o-mini` by default
- **Google Gemini:** Key starts with `AIza...` — uses `gemini-2.0-flash` by default
- Provider is auto-detected from key format
- Keys are kept **only in React state for the current page session** (never localStorage; sent only to the provider you selected)
- AI is sent only the URL, first 600 characters of text, or image file name

---

## Static Data Refresh

The corroboration feed is fetched at build time. `deploy.yml` runs every 12 hours (and on every push to `main`), runs `scripts/refresh-corroboration-feed.mjs` and ships the result with the site, so feed updates no longer create commits.

- Sources: BBC, NPR, PBS, Deutsche Welle and The Guardian RSS feeds
- Output: `public/data/corroboration-feed.json`
- The copy committed in the repo is a fallback snapshot. It is used for local development and when every feed fails at build time; the script never overwrites it with an empty feed.

To refresh manually:
```bash
npm run refresh:data
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|---------|--------|
| `Shift + Enter` | Start scan |
| `Escape` | Reset / dismiss modal |
| `Ctrl + K` | Focus URL input |

---

## Tech Stack

| Technology | Purpose |
|-----------|---------|
| React 19 | UI framework |
| Vite 8 | Build tool |
| Framer Motion | Animations |
| jsPDF | PDF export |
| exifr | EXIF extraction (lazy-loaded) |
| Web Crypto API | SHA-256 fingerprinting (built-in) |
| HTML Canvas API | Pixel analysis (built-in) |

---

## Limitations & Disclaimer

- **Heuristic analysis only** — not a substitute for professional fact-checking
- **No real-time data** — the corroboration feed is refreshed every 12 hours, not live
- **Feed matches are related coverage, not verification** — a matching headline means the topic is being reported, not that a claim is true
- **No backend verification** — domain age, WHOIS, and reverse image search are unavailable in static hosting
- **AI is optional** — quality of AI analysis depends on model and content type
- **Images and files analyzed locally**: image and file bytes are never uploaded (AI analysis only receives the file name)

### Privacy

All heuristic analysis runs in your browser and HowSus has no servers of its own. A few features do contact third parties:

| Feature | Sent to | What is sent |
|---------|---------|--------------|
| URL scan screenshot (off by default; Settings → Privacy & Data) | `api.microlink.io` | The URL being scanned |
| Optional AI analysis | OpenAI or Google (your key) | The URL, first 600 chars of text, or the file name |
| Update check | `api.github.com` | Nothing user-specific (public commits request) |

Scan history, settings and bookmarks are stored in your browser's `localStorage`.

---

## Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit changes: `git commit -m 'feat: add my feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Open a Pull Request

Please run `npm run lint`, `npm test` and `npm run build` before submitting. CI runs the same checks on every pull request.

---

## License

[MIT](LICENSE)

