# Sharath Kumar Gunti: personal site

[![Deploy](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml/badge.svg)](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)

A fast, no-framework personal website: a home page, a notes and essays section, an about
page, a privacy page, and a private admin panel for writing. Live at
**[sharathkumargunti.web.app](https://sharathkumargunti.web.app)**.

Essays are written in the browser, stored in Firestore, and turned into real static pages
on every deploy, so each essay has its own address, title, summary and link preview.

> **Code is MIT. Personal content is not.** The code is free to reuse. My name, photo,
> images, bio and essays are © Sharath Kumar Gunti and are not licensed for reuse.

---

## How it fits together

```
index.html  notes.html  about.html  privacy.html   ← page sources (markers get filled at build)
404.html    offline.html  adminwithpassword.html
assets/
  tokens.css        every colour, shadow, radius and font — the only place they are defined
  fonts.css         @font-face for the three self-hosted variable fonts
  base.css          reset, focus, icons, footer, buttons, toasts, prose, subscribe
  home.css          the bento home page
  site.css          /notes and the essay pages
  print.css         print and "save as PDF" (linked with media="print")
  icons.js          the SVG sprite, plus spriteFor() to ship only what a page uses
  util.js           slug, excerpt, card and article markup — shared by the build and the browser
  site.js           theme, footer, toasts, saved essays, transitions, subscribe, analytics
  home.js notes.js essay.js page.js   one entry point per kind of page
  fonts/            inter.woff2, lora.woff2, lora-italic.woff2
  vendor/           marked, DOMPurify, highlight.js, Font Awesome (admin panel only)
og/                 social cards, one per topic plus a default
scripts/
  build.mjs         Firestore → dist/, fingerprints assets, writes sitemap + RSS
  check-links.mjs   fails the build if an internal link does not resolve
  build.test.mjs    npm test
  make-images.py    regenerates the portrait sizes and the social cards
```

`dist/` is generated. Never edit it, and never commit it.

## Local work

```bash
npm install
npm run build:fixtures   # build with three sample essays, no Firestore needed
npm run preview          # serve dist/ on http://localhost:4173
npm run verify           # tests + fixture build + link check, what CI runs
```

`npm run build` is the real build: it reads the `notes` collection over the Firestore
REST API. It fails loudly rather than publishing an empty site, and it exits non-zero on
any error, so the deploy step never runs with a broken build.

## Deploying

Push to `main`. The workflow in `.github/workflows/firebase-hosting-merge.yml` runs every
6 hours as well, so anything written in the admin panel goes live without a manual step,
and it deploys `firestore.rules` alongside the site. Pull requests get a preview channel.

## What the build does

1. Copies the static files into `dist/`.
2. Fingerprints every CSS and JS file (`home.a1b2c3d4e5.css`), rewriting imports until the
   names stop changing, so `/assets/**` can be served `immutable` for a year.
3. Renders one page per essay with its own canonical URL, Open Graph tags, `Article` and
   `BreadcrumbList` JSON-LD, and the social card for its first topic.
4. Fills the `<!--SSR:NAME-->` regions in the pages: essay cards, latest notes, social
   links, schema, the icon sprite (trimmed to what that page uses) and the build stamp.
5. Writes `notes-index.json`, `search-index.json`, `sitemap.xml`, `rss.xml` (with full
   `content:encoded`) and stamps `sw.js` with the build id.

## Things that are one line on purpose

| Want to change | Where |
| --- | --- |
| The site address (custom domain) | `SITE.url` in `assets/firebase-config.js` |
| The contact email | `SITE.contactEmail` in the same file |
| Add LinkedIn or GitHub | paste the url into that entry in `SITE.social` — empty entries are skipped everywhere |
| Turn analytics off | `SITE.analytics = false` |
| Enable App Check | paste the reCAPTCHA Enterprise site key into `SITE.appCheckSiteKey` |
| Enable the newsletter box | paste the Buttondown form endpoint into `SITE.subscribeEndpoint` |
| Colours, spacing, type | `assets/tokens.css` |

## Firestore rules

`firestore.rules` is deployed by CI. It still needs one manual step, once: create a
document in the `admins` collection whose ID is your Firebase Auth UID.

## Licence

MIT for the code. See `LICENSE`.
