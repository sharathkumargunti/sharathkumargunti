# Sharath Kumar Gunti: personal site

[![Deploy](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml/badge.svg)](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)

A fast, no-framework personal website with a home page, a notes and essays section, minimal `/about` and `/privacy` pages, and a private admin panel for writing. Live at **[sharathkumargunti.web.app](https://sharathkumargunti.web.app)**.

Essays can be written either in the browser admin panel (stored in Firestore) or as local Markdown files under `content/*.md`, and are pre-rendered into static pages on every deploy so each essay has its own address, title, summary, schema, and social link preview.

> **Code is MIT. Personal content is not.** The code is free to reuse. My name, photo, images, bio and essays are © Sharath Kumar Gunti and are not licensed for reuse. See [License](#license).

[Update the existing site and use the writing studio](UPDATE.md)

## How it works

1. **Write & publish:** Create essays in `adminwithpassword.html` (saved in Firestore `notes` / `drafts`) or add local Markdown files in `content/*.md` with frontmatter (`title`, `tags`, `slug`, `createdAt`, `excerpt`).
2. **Pre-render build (`scripts/build.mjs`):** Runs in GitHub Actions before every deploy. It merges Firestore notes and `content/*.md`, generates `essays/<slug>.html`, `notes-index.json`, `search-index.json`, `sitemap.xml`, and `rss.xml`, vendors `marked` and `DOMPurify` locally, and fills SSR markers in `index.html`, `notes.html`, `about.html`, and `privacy.html`.
3. **Deploy:** GitHub Actions deploys `firestore.rules` and publishes static files to Firebase Hosting.

## Project structure

| Path | What it is |
| --- | --- |
| `index.html`, `notes.html`, `about.html`, `privacy.html`, `404.html` | Public pages |
| `content/*.md` | Optional local Markdown essays with YAML frontmatter (merged at build time) |
| `adminwithpassword.html`, `assets/admin.js`, `assets/admin.css`, `assets/studio-adapter.js` | Admin studio (protected by Firebase Auth + `firestore.rules`, externalized module for strict CSP) |
| `assets/firebase-config.js` | Firebase project settings and site switches |
| `assets/util.js` | Slugs, Cloudinary URL optimizer, excerpts, filters, and shared HTML markup |
| `assets/theme-init.js`, `assets/redirect-404.js` | Externalized head scripts so CSP runs without `'unsafe-inline'` in `script-src` |
| `assets/site.css`, `assets/base.css`, `assets/home.css` | Shared styles, motion and accessibility rules |
| `assets/icons.js` | Inline SVG sprite shared across public pages and the admin studio |
| `assets/home.js`, `notes.js`, `essay.js`, `article.js`, `page.js`, `site.js`, `firebase.js` | Page scripts |
| `scripts/build.mjs`, `scripts/build.test.mjs` | Static build pipeline and unit tests |
| `firestore.rules`, `firebase.json`, `.firebaserc` | Security rules, strict CSP headers, clean URLs, and cache rules |
| `.github/workflows/`, `.github/actions/build-site/` | CI build, automated `firestore.rules` deploy, and Firebase Hosting deploy |

## Run it locally

```bash
npm ci
npm test
npm run build       # pre-renders essays from Firestore + content/*.md
npm run preview     # http://localhost:3000 with local studio saves and simulated contact sends
```

## License

- **Code:** [MIT](LICENSE).
- **Personal content** (name, photo, images, icons, bio text and essays): all rights reserved.
