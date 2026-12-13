# Sharath Kumar Gunti: personal site

[![Deploy](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml/badge.svg)](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)

A fast, zero-framework personal website with a bento home page, a long-form notes and essays reader, and a private writing studio. Live at **[sharathkumargunti.web.app](https://sharathkumargunti.web.app)**.

Essays are written in Markdown, stored in Firestore, and pre-rendered into static pages on every deploy with clean URLs, dynamic social previews, full-text RSS, callouts, footnotes, and sticky desktop TOC navigation.

> **Code is MIT. Personal content is not.** The code is free to reuse. My name, photo, images, bio and essays are © Sharath Kumar Gunti and are not licensed for reuse.

## Features

- **Zero icon-font overhead on public pages.** Inline SVGs in `assets/icons.js` replace Font Awesome across Home, Notes, and Essay pages.
- **Static essay pages with reading upgrades.** Sticky desktop TOC with active section tracking, collapsible mobile TOC, heading copy-link anchors (`#`), image lightbox with captions, Markdown callouts (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`), footnotes (`[^1]`), and a clean `@media print` PDF stylesheet.
- **Dynamic Home & Notes sync.** Build-time SSR injects published essay counts, active topic tags, and pinned/featured ordering (`featured: true`) automatically.
- **Fast `/notes` search & bookmarks.** Debounced full-text search with URL sync (`?q=`), clear button, and cross-tab Saved synchronization.
- **Full-text RSS & dynamic social cards.** `rss.xml` includes `<content:encoded>` HTML, and essays automatically use their first image (or `og-default.png`) for social previews.
- **Upgraded Writing Studio (`adminwithpassword.html`).** Direct image uploads to Firebase Storage (picker, paste, or drag-and-drop), Pin as Featured toggle, live GitHub Actions deploy status badge, one-click JSON backup export, and live preview parity for callouts and footnotes.
- **Warm light & dark themes** (`#FCE5CD` peach paper paired with `#151311` warm charcoal) with consolidated shared CSS (`assets/base.css`) and content-hashed asset versioning.

## Setup & Commands

```bash
npm install
npm test            # run unit tests (Node >= 20)
npm run build       # pre-render essays, sitemap, full-text RSS and SSR markers
npm run sri         # fetch and inject verified SHA-384 SRI hashes for pinned CDN libraries
```

### Optional: Enable Direct Image Uploads in Admin

Paste `storage.rules` into **Firebase Console → Storage → Rules** and click **Publish**. Admins can then paste, drag-and-drop, or click the upload icon in the editor to store images in `uploads/`.
