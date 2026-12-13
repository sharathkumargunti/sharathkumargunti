# Site review: sharathkumargunti.web.app

**Reviewed:** 13 December 2026 · **Scope:** the whole repository (`index.html`, `notes.html`, `404.html`, `assets/*`, `scripts/build.mjs`, `firebase.json`, `firestore.rules`, CI workflows) · **Version reviewed:** the zip you sent.

**How this was checked.** I read every source file, then built the site locally with three sample essays and rendered it in headless Chromium at 1280×1000, 390×844 and in dark mode, and drove the contact form, the notes error path and the theme toggle with a script. I could not load the deployed site from my sandbox (outbound network is restricted), so nothing here is a statement about what is live today — only about what the code produces.

---

## 1. Short version

This is a better-built personal site than most. Essays are pre-rendered to real pages with their own metadata, the build fails loudly rather than publishing an empty site, `firestore.rules` actually restricts writes, the CSP is real, images are lazy, reduced motion and focus rings are respected, and there is a test suite. The bones are good.

The weaknesses are not in the architecture; they are in **the edges where a visitor can fall out of it**:

1. The page depended on a third-party icon font — 103 KB of blocking CSS plus 274 KB of webfonts on every first visit, and no icons at all on networks that block `cdnjs.cloudflare.com`.
2. `/notes` had one failure mode and one message: *"Could not load notes. Please refresh the page."* No cause, no retry.
3. The contact form — your only inbound channel — had placeholder-only fields, errors announced only in a toast, and no fallback when Firestore is unreachable.
4. There is no privacy notice anywhere, though the site runs Firebase Analytics and stores visitor names and messages. Under India's DPDP Act 2023 that is the one gap with legal rather than cosmetic weight.
5. There is no About page and no custom domain, which are the two things that most change how the site reads to a stranger.

I fixed (1)–(3) and several smaller defects, and left (4)–(5) plus the rest as a prioritised list below, because they need your decisions (content, money, DNS).

---

## 2. What I changed

| # | Change | Where |
| --- | --- | --- |
| 1 | **Icon font replaced with an inline SVG sprite** (31 symbols, Lucide + Simple Icons). Removes 103 KB of blocking CSS and ~274 KB of webfonts, plus 3 third-party requests. | `assets/icons.js` (new), `index.html`, `notes.html`, `scripts/build.mjs`, `assets/site.css`, `assets/base.css`, `assets/site.js`, `assets/article.js`, `assets/notes.js`, `assets/util.js` |
| 2 | **Hero now has a job.** Two primary actions (*Read the notes*, *Say hello*) fill the empty half of the 2×2 hero card, and the photo/name/bio/actions cluster is centred in the card instead of leaving a void between the bio and the buttons. | `index.html` |
| 3 | **Contact form made accessible and recoverable.** Visible labels, `aria-invalid` + inline error text tied by `aria-describedby`, focus moves to the first invalid field, and a fallback message (mailto when `SITE.contactEmail` is set) if sending fails. | `index.html`, `assets/home.js` |
| 4 | **`/notes` failure state rebuilt.** Says what happened ("The essays could not be loaded just now", or "You seem to be offline"), offers *Try again* and *Back home*, and the retry no longer double-binds the filter listeners. Empty search/saved states got a *Show all essays* reset. | `assets/notes.js`, `assets/site.css` |
| 5 | **Footer on every page** (home, notes, essays): copyright with an auto-updating year, Notes/RSS/Contact. Previously there was no footer at all. | `index.html`, `notes.html`, `scripts/build.mjs`, `assets/base.css` |
| 6 | **Motion.** A single easing language (`cubic-bezier(.22, 1, .36, 1)`) across cards, hover lifts and page changes; cards rise and settle instead of sliding; theme switches cross-fade the surfaces; buttons have press feedback; and navigation uses the browser's own cross-document view transitions where they exist (Chrome 126+), with the scripted fade kept as the fallback. Everything still collapses under `prefers-reduced-motion`. | `index.html`, `assets/base.css`, `assets/site.css`, `assets/home.js`, `404.html` |
| 7 | **The portrait responds.** On hover the frame lifts 2 px, a soft ring opens around it and the photo eases in to 1.06 over 0.7 s — deliberately slower than the rest of the UI so it reads as depth, not decoration. Tuned separately for dark mode, and switched off on touch screens. | `index.html` |
| 8 | **Typography and contrast pass.** `clamp()` heading sizes, `text-wrap: balance` on headings and `pretty` on body copy, a 44ch measure for the bio, `--text-muted-bg` used for muted text sitting on the peach background (4.5:1+), a `::selection` colour, and a real focus ring on form fields instead of `outline: none`. | `index.html`, `assets/site.css` |
| 9 | **Theme toggle now names its action** ("Switch to dark theme" / "Switch to light theme") and keeps `aria-pressed` in sync — it used to always say "Dark mode". | `assets/site.js` |
| 10 | **Essay tables fixed.** `display: block` plus a surface background on the table block painted a large empty white slab to the right of the columns. Background moved to the cells. | `assets/site.css` |
| 11 | **One source of truth for a11y rules.** The home page duplicated the skip link, focus ring and reduced-motion rules inline and never loaded `base.css`. It now links `base.css` and the duplicate block is gone. | `index.html`, `assets/base.css` |
| 12 | **Build contract + tests.** The sprite is injected into the two listing pages through a new `<!--SSR:ICONS-->` marker, and a new test fails the build if any public page asks for the icon font again or loses the sprite. 12/12 tests pass. | `scripts/build.mjs`, `scripts/build.test.mjs`, `README.md` |

**What it saves.** First load, before → after: Font Awesome CSS 103 KB (21.8 KB gzip) + `fa-solid-900.woff2` 156 KB + `fa-brands-400.woff2` 118 KB → **0**. In exchange the sprite adds 13.8 KB raw / ~4.8 KB gzip to each page. Net: roughly **290 KB and three requests lighter**, and the page no longer depends on a CDN that is blocked on some Indian corporate and campus networks.

---

## 3. Still open — in priority order

### P1 · Do these next

**1. Get a custom domain.** Every canonical, OG tag, sitemap entry, RSS link and share card points at `sharathkumargunti.web.app`. A `.in` or `.com` is ₹800–1,200 a year. Then: change `SITE.url` in `assets/firebase-config.js` (one place, by design), add the domain in Firebase Hosting, and keep a redirect from `web.app` so existing links survive. This is the single highest-value change on the list.

**2. Add a privacy page and link it in the footer.** You run Firebase Analytics and store visitor names and messages in Firestore. A short `/privacy` page covering *what is collected* (anonymous analytics, name + message), *why*, *how long*, *who can read it* (only you), and *how to ask for deletion*, plus a contact address, is what the DPDP Act expects and it takes an hour. Link it from the footer I added.

**3. Add `/about`.** Right now a stranger gets one paragraph and a photo. For a UPSC-plus-tech profile, an About page with a short timeline, what you are working on now, a LinkedIn/GitHub link and an optional CV PDF does most of the work the home page cannot. Also add LinkedIn and GitHub to the `Person` schema `sameAs` list in `index.html` — right now it lists Instagram, YouTube, Snapchat, Pinterest, X and Facebook.

**4. Put a version stamp in the footer.** One line — `v2026-12-13` or the commit SHA — so that after a deploy you can tell from the page itself which build is live. The build already knows the date (`builtAt`); it costs one marker.

### P2 · Worth the effort

**5. Self-host the two fonts.** Inter + Lora still come from `fonts.googleapis.com` as render-blocking CSS, then two more connections for the woff2 files. Four files, self-hosted with `font-display: swap` and a `<link rel="preload">` for the two you actually use above the fold, removes the last third-party dependency on first paint (and the last network that can be blocked).

**6. Spam protection on messages.** The rules validate the *shape* of a message but nothing stops a script from posting thousands of valid ones; the 30-second throttle and honeypot are client-side only. Firebase App Check with reCAPTCHA Enterprise is the least-effort fix and needs no server code.

**7. Deploy the Firestore rules from CI.** `firestore.rules` says "paste this into the console" — which means the rules in the repo and the rules in production drift silently. `firebase deploy --only firestore:rules` in the merge workflow closes that.

**8. Recompress `og-default.png`.** It is 160 KB at 1200×630. A quantised PNG or WebP is 30–50 KB, and some link-preview crawlers give up before that finishes.

**9. Decide what the web manifest is for.** `site.webmanifest` says `"display": "browser"` and there is no service worker, so it does nothing today. Either add a small offline fallback + service worker (the site is already static, so it is genuinely easy) or drop the manifest.

### P3 · When the site grows

- **Search index.** `search-index.json` stores 20 KB of plain text per essay and is fetched whole the first time someone types. Fine at 3 essays, ~1 MB at 50. Cap it, or switch to a small inverted index built at deploy.
- **Pagination.** `/notes` renders every essay at once. Add "load more" at ~30.
- **Sorting and curation.** The newest essay is always the featured card. Let the admin panel pin one instead, and add newest/oldest sorting.
- **Cache headers.** `assets/**` is `max-age=300`. With hashed filenames (`site.a1b2c3.css`) you could serve them `immutable, max-age=31536000` and cut repeat visits to near zero.
- **Admin panel.** `adminwithpassword.html` still loads Font Awesome and four other CDN tags without SRI (its own comment says so). It is admin-only and `noindex`, so this is low risk — but vendoring those files removes the last external script dependency on the site.
- **Navigation latency.** The 180 ms fade on every internal link is applied even on slow devices. The View Transitions API does this natively where supported, with the current fade as fallback.

### Small things I noticed but did not touch

- The home page calls you a "UPSC aspirant" but the thing the site *does* is writing. Leading with "I write about geopolitics, defence and AI — currently preparing for the UPSC CSE" would describe the site better.
- The social row mixes professional (X, YouTube) with personal (Snapchat, Pinterest). If the site is for readers and mentors, LinkedIn and GitHub belong there too.
- The Interest tags are hard-coded in `index.html` while the notes page derives its filters from real tags. Generating the home tags from `ssr-home` would keep them honest.
- `bylineDate` prints "(Updated …)" only when the dates differ, which is right — but there is no "last updated" on the notes cards, so returning readers cannot see what changed.
- Dark mode reads the OS preference once at load; it does not follow a later OS switch until reload.
- Images inside essays get `loading="lazy"` from the purify hook but no `width`/`height`, so long essays can still shift as images arrive.

---

## 4. How the changes were checked

| Check | Result |
| --- | --- |
| `npm test` (project's own suite, 12 tests) | 12 pass, 0 fail — including the new "public pages carry the inline icon sprite and no icon font" test |
| Local build with 3 sample essays (`build()`, real Markdown renderer) | 3 essay pages, `notes-index.json`, `search-index.json`, `sitemap.xml`, `rss.xml` written; markers filled |
| Home at 1280×1000, light and dark | All five cards + footer laid out on the 3-column grid; every icon renders; no console errors |
| Portrait hover (light + dark) | Frame lifts 2 px, ring opens to 6 px, photo scales to 1.06 — measured on the computed style, not by eye |
| Cross-document navigation | Clicked home → notes → back with view transitions enabled: lands correctly, no console errors |
| `prefers-reduced-motion: reduce` | All five cards at opacity 1 within 250 ms, card animation duration forced to 0.00001 s |
| Home at 390×844 | Single column, no horizontal scroll, hero buttons no longer wrap |
| Notes page at 1280 | 3 cards, filter pills with counts, footer, no console errors |
| Essay page at 1280 | Article, table (now sized to its cells), code block with Copy button, share row, Keep reading, footer |
| Contact form: submit empty | Both inline errors shown, `aria-invalid="true"`, focus on the name field, toast fired; typing clears the error |
| `/notes` with Firestore unreachable | New error state with *Try again* + *Back home*, `aria-busy="false"` |
| Theme toggle | Label flips dark→light, `aria-pressed` and `theme-color` follow, choice stored |

**Not checked here:** the deployed site (sandbox network), the admin panel (needs your Firebase sign-in), Safari/iOS rendering, and the Firebase side of the contact form (needs the live project). To check the last one: send a message from the local page with `firebase serve`, and confirm the document lands in the `messages` collection.

---

## 5. One-line summary

Keep the architecture; it is sound. Spend the next hour on a domain and a privacy page, the next afternoon on `/about`, and let the icon, form and error-state fixes already in this build do the quiet work of not losing visitors.
