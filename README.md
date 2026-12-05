# Sharath Kumar Gunti: personal site

[![Deploy](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml/badge.svg)](https://github.com/sharathkumargunti/sharathkumargunti/actions/workflows/firebase-hosting-merge.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Node](https://img.shields.io/badge/node-%E2%89%A520-339933)

A fast, no-framework personal website with a home page, a notes and essays section, and a private admin panel for writing. Live at **[sharathkumargunti.web.app](https://sharathkumargunti.web.app)**.

Essays are written in the browser, stored in Firestore, and turned into real static pages on every deploy, so each essay has its own address, title, summary and link preview.

> **Code is MIT. Personal content is not.** The code is free to reuse. My name, photo, images, bio and essays are © Sharath Kumar Gunti and are not licensed for reuse. See [License](#license).

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Design](#design)
- [Project structure](#project-structure)
- [Run it locally](#run-it-locally)
- [Set up your own copy](#set-up-your-own-copy)
- [Make it yours](#make-it-yours)
- [Writing and publishing](#writing-and-publishing)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Contributing](#contributing)
- [License](#license)

## Features

**For readers**

- **Notes and essays.** One real HTML page per essay, with its own title, description and social card. Links look right on WhatsApp, X, Telegram and Google.
- **A reading page made for long text.** A contents list that follows you down the page, links to every heading, text size controls, a reading progress bar, older and newer essay links, and a print layout (`Print or save as PDF` in the reading settings).
- **Search.** A search box on the notes page that highlights what it found. The search index is loaded only when it is used.
- **Save for later.** A bookmark on every essay. Saved essays collect under a **Saved** filter and on the home page.
- **RSS and sitemap.** `rss.xml` (full text of the latest 30 essays) and `sitemap.xml` are generated on every deploy.
- **Contact messages.** Visitors can leave a message. Only admins can read it.
- **Light and dark themes**, a web app manifest and icons for home-screen install. Pages move into each other with a short cross-fade in browsers that support it.
- **Fast.** No icon font, no framework and no bundler. Icons are inline SVG and only the fonts and libraries a page needs are loaded.

**For the writer (the studio, `adminwithpassword.html`)**

- **Studio overview.** Counts, the draft to continue, the latest messages and quick actions.
- **Editor.** Markdown with a toolbar, smart paste (paste a URL over selected text to make a link), list continuation, a heading outline, a live split preview that uses the same typography as the public pages, Zen mode, import and export of `.md` files, and autosave on the device.
- **Link preview.** See the title, summary and address as they will appear when the essay is shared.
- **Safe publishing.** Drafts, publish, update, unpublish (keeps the address and date), duplicate, delete with undo, and old links keep working when a slug changes.
- **Inbox.** Search, unread filter, mark read, copy, delete and CSV export.
- **Backup.** One click downloads every essay, draft and message as a single JSON file.
- **Deploy.** The **Deploy site** button, an automatic deploy after publishing, and a status chip that shows whether the last deploy is running, live or failed.
- **Search and commands.** `Ctrl+K` (or `Cmd+K`) opens a palette to jump to any essay or action. Press `?` for the keyboard shortcuts.
- **Privacy-friendly analytics.** Firebase Analytics on public pages only, skipped for visitors who send Do Not Track or Global Privacy Control, and easy to switch off.
- **Safe deploys.** If the build fails, the workflow turns red and the live site keeps its previous version.

## How it works

```mermaid
flowchart LR
  A["Admin panel<br/>adminwithpassword.html"] -->|write and publish| B[("Firestore<br/>notes, drafts, messages")]
  B -->|read published essays| C["GitHub Actions<br/>scripts/build.mjs"]
  C -->|static pages, sitemap, RSS| D["Firebase Hosting"]
  D --> E["Visitors"]
  E -->|contact form| B
```

1. You write and publish in the admin panel. Everything is saved in Firestore (`notes`, `drafts`, `messages`).
2. A deploy runs `scripts/build.mjs`. It reads the published essays and writes `essays/<slug>.html`, `notes-index.json`, `search-index.json`, `sitemap.xml` and `rss.xml`. It also fills the essay list into `notes.html`, and the latest essay, the topic counts, your social links and the footer into `index.html` (the footer also goes into `notes.html` and `404.html`).
3. The result is uploaded to Firebase Hosting.

A deploy starts when you:

- push to `main`,
- wait for the schedule (every 6 hours),
- press **Deploy site** in the admin panel (needs the optional token, see [setup](#set-up-your-own-copy)), or
- press **Run workflow** on the GitHub Actions tab.

The generated files are listed in `.gitignore` and are never committed.

## Tech stack

| Part | Choice |
| --- | --- |
| Front end | Plain HTML, CSS and JavaScript (ES modules). No framework, no bundler |
| Data and auth | Firebase Authentication (email and password) and Firestore |
| Hosting | Firebase Hosting |
| Build | Node 20 or newer (CI uses 22) with `marked`, `DOMPurify` and `jsdom` |
| CI/CD | GitHub Actions |
| Fonts | Inter and Lora (Google Fonts), with Noto Telugu as a fallback for Telugu text |
| Icons | Inline SVG from `assets/icons.js`. Brand marks are from [Simple Icons](https://simpleicons.org) (CC0) |

## Design

A calm grid of white cards on a soft peach page, with plenty of room inside each card. Inter is used for headings and the interface, and Lora for reading. Dark mode is a neutral graphite with white text.

- **Colours, sizes and corners** are variables at the top of `assets/base.css` (`:root` for light, `html.dark-mode` for dark). Change them there and every page follows, including the studio. To try another dark tone, edit the four `--bg`, `--card`, `--card-2` and `--card-3` lines in the dark block.
- **Fonts** are loaded from Google Fonts in the `<head>` of each page (written by `scripts/build.mjs` for essay pages, by hand in the static pages).
- **The home page** is two columns on wide screens and one column on phones. The order on a phone is: you, the latest essay, recent notes, topics, social links, then the message form.
- **The 404 page** keeps a small contour-map drawing (`assets/field.svg`) with a "You are here" pin.
- **Motion** is limited to small hover states and page cross-fades, and it is switched off for visitors who ask their device for less motion.

## Project structure

| Path | What it is |
| --- | --- |
| `index.html`, `notes.html`, `404.html` | The public pages. The `<!--SSR:...-->` comments mark regions the build fills in, so leave them in place |
| `adminwithpassword.html` | The studio markup. Protected by Firebase sign-in and `firestore.rules`, not by being hidden |
| `assets/firebase-config.js` | **The one place for Firebase settings, site-wide switches and your social links** |
| `assets/util.js` | Slugs, excerpts and page markup (header, footer, cards, article) shared by the browser, the studio and the build |
| `assets/icons.js` | Every icon on the site as inline SVG |
| `assets/base.css` | Colours, type, header, footer, buttons and forms for every page |
| `assets/home.css`, `site.css`, `article.css`, `admin.css` | Home page, notes and essay layout (and print), essay typography, and the studio |
| `assets/field.svg` | The contour map drawing used on the 404 page |
| `assets/home.js`, `notes.js`, `essay.js`, `article.js`, `site.js`, `firebase.js`, `admin.js` | Page scripts. Firebase is loaded only when needed |
| `scripts/build.mjs`, `scripts/build.test.mjs` | The pre-render build and its tests |
| `firestore.rules` | Security rules. Paste them into the Firebase console (not deployed automatically) |
| `firebase.json`, `.firebaserc` | Hosting settings, security headers, clean URLs and cache rules |
| `.github/workflows/`, `.github/actions/build-site/` | Deploy on merge, preview on pull request, and the shared build step |
| `profile_photo.jpg`, `og-default.png`, icons, `favicon.svg`, `site.webmanifest` | Images and app metadata |

## Run it locally

You need Node 20 or newer.

```bash
git clone https://github.com/sharathkumargunti/sharathkumargunti.git
cd sharathkumargunti
npm install
npm test            # checks the build code
npm run build       # optional: pre-renders essays (reads published notes from Firestore)
python3 -m http.server 8000
```

Open `http://localhost:8000/index.html` and `/notes.html`. Clean URLs such as `/notes` only work on Firebase Hosting.

`npm run build` rewrites `index.html` and `notes.html`. Run `git checkout index.html notes.html` afterwards if you do not want to keep those changes.

## Set up your own copy

You need your own Firebase project and your own GitHub repository. Nothing here connects to mine.

**1. Copy the code.** Fork or clone this repository and push it to your own GitHub account.

**2. Create a Firebase project.** In the Firebase console:

- Add a **web app** and copy its settings.
- Enable **Authentication** with the Email/Password provider, and add your own account under Users.
- Create a **Firestore Database**.
- Set up **Hosting** and note your site name.

**3. Point the code at your project.**

- `assets/firebase-config.js`: replace `firebaseConfig`, and set `SITE.url`, `SITE.name` and, if you want a mail icon on the home page, `SITE.contactEmail`.
- `.firebaserc`: your project ID.
- `firebase.json`: set `hosting.site` to your Hosting site name.
- `.github/workflows/*.yml`: set `projectId`, and change the secret name to match yours (next step). Do this in both workflow files.

**4. Create the deploy secret.** Run `firebase init hosting:github` in your clone and let it create the service-account secret in your GitHub repository. Keep the workflow files from this repo. Only the secret matters. Never commit a service-account JSON file.

**5. Make yourself an admin.** The admin panel only works for accounts listed in Firestore.

1. Firebase console > Authentication > Users: copy your **User UID**.
2. Firestore Database > start a collection named `admins` and add one document. The document ID is the UID. Give it any field, for example `role` = `admin`.

**6. Publish the security rules.** Firebase console > Firestore Database > Rules: paste the contents of `firestore.rules` and press **Publish**. Do step 5 first, or you will lock yourself out of publishing.

**7. Push to `main`.** Open the Actions tab. The first run installs the build tools and takes about a minute. Then open `/notes` and one essay under `/essays/`.

**8. Restrict the API key (recommended).** Google Cloud console > APIs & Services > Credentials > the browser key > Websites restriction. Allow your Hosting addresses (`https://YOUR-SITE.web.app/*` and `https://YOUR-SITE.firebaseapp.com/*`) and `http://localhost:*`. The build sends your site address as its referrer, so it is not blocked.

**9. Optional: enable the Deploy button.** GitHub > Settings > Developer settings > Fine-grained tokens. Repository access: only your repo. Permission: **Actions: Read and write**. Then open the admin panel, go to the Notes tab, press the gear next to **Deploy site**, and enter `owner/repo` and the token. They are stored in that browser only. After that, publishing, updating, unpublishing and deleting start a deploy by themselves.

## Make it yours

Replace everything that is personal to me:

- Images: `profile_photo.jpg`, `og-default.png` (1200 x 630), `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, `favicon.svg`.
- Social links: the `socials` list in `assets/firebase-config.js`. The icon row on the home page and the footer on every page are written from it on each build.
- Text: the bio and headings in `index.html`, the footer line in `assets/util.js`, and the names in `site.webmanifest`.
- Site address: `https://sharathkumargunti.web.app` is also written by hand in the `<head>` of `index.html` and `notes.html`, and in `robots.txt`. Change it there and in `assets/firebase-config.js`. The generated essay pages take it from the config. Do the same if you add a custom domain.
- Delete `googlefee425d75b6a786f.html`. It verifies my site with Google Search Console and does nothing for yours.
- Analytics: set `analytics: false` in `assets/firebase-config.js` to switch it off completely.

## Writing and publishing

- Write in the admin panel. Drafts autosave and stay private.
- Each essay has a **Link** (slug) and a **Summary** field. Changing the link of a published essay keeps the old address working.
- Unpublishing and publishing again keeps the same address and original date.
- After publishing, wait about 2 minutes for the deploy, then share the link (`Copy Link` in the essay menu). Before the deploy finishes, the link opens the essay but link previews are generic, and WhatsApp remembers what it saw first.
- Unpublishing or deleting an essay takes effect at the next deploy.
- Open **How this link looks when shared** under the summary to check the title, description and address before you publish.
- Use **Back up** on the Notes tab (or in the Studio) now and then. Everything lives in Firestore, so a downloaded copy is your safety net.
- With one-click deploy set up, the status chip at the top of the studio shows when the site has finished updating.

## Security

- **Firebase web keys are not secrets.** They only identify the project. Your data is protected by `firestore.rules`, and by restricting the key to your domains.
- **What the rules allow.** Anyone can read published essays. Only admins can create, edit or delete essays and read drafts. Visitors can create a well-formed message (name up to 100 characters, text up to 2,000) but cannot read any. Admin accounts are listed in the `admins` collection and cannot be edited from the client.
- **No secrets in this repository.** The deploy credential is a GitHub Actions secret. The optional Deploy-button token is stored only in your browser. Never commit service-account files, tokens or `.env` files.
- **Fork pull requests** do not get preview deploys, because they cannot read repository secrets.
- **Found a vulnerability?** Please use this repository's **Security** tab > **Report a vulnerability** so it stays private until fixed.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Build fails with **403** | The rules do not allow public reads of `notes`, or the API key's website restriction does not include your site address |
| Admin panel says you cannot publish | Your UID is not in the `admins` collection, or the rules are not published |
| Scheduled deploys stopped | On public repositories GitHub disables scheduled workflows after 60 days without repository activity. Re-enable it on the Actions tab, or push any commit |
| A new essay is missing | Wait for the deploy to finish. A failed build keeps the previous version live, so check the Actions tab |
| Link preview looks generic | The deploy has not finished yet. WhatsApp caches what it saw first, so wait and share a new link |

## Keyboard shortcuts in the studio

| Keys | Action |
| --- | --- |
| `Ctrl`+`S` | Save draft (updates a published essay) |
| `Ctrl`+`Enter` | Publish |
| `Ctrl`+`B`, `I`, `K` | Bold, italic, link |
| `Ctrl`+`K` | Search and commands (outside the editor) |
| `?` | Show the list |
| `Esc` | Leave Zen mode or close a window |

On a Mac, use `Cmd` in place of `Ctrl`.

## Contributing

Bug reports and pull requests are welcome. Please open an issue first for larger changes. Run `npm install && npm test` before opening a pull request.

## License

- **Code:** [MIT](LICENSE).
- **Personal content** (name, photo, images, icons, bio text and essays): all rights reserved. Please do not reuse it.
