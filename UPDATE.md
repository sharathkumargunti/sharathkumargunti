# Updating sharathkumargunti.web.app

This is the source for the existing GitHub repository. The site still uses the same Firebase project, Hosting target, database collections, admin URL and GitHub Actions workflows.

## Publish this update

1. Extract the ZIP. In the existing GitHub repository, create a branch such as `site-refresh`.
2. Copy the contents of the extracted folder into the **repository root**. Overwrite matching files. The updated `index.html` should sit beside `firebase.json`. Keep the existing `.github` folder, `.firebaserc`, and GitHub secrets. If you use GitHub's web uploader, drag in the files and folders inside the extracted folder. Include all files in `assets` and `scripts`.
3. Commit the files and open a pull request to `main`. The existing GitHub Action creates a Firebase preview for pull requests from the same repository. That Firebase preview uses the **live database**, so avoid making test edits there.
4. Merge when ready. Check the **Actions** tab for a successful Firebase Hosting deployment. The production address stays the same.

The GitHub build reads published notes and creates the essay pages, search index, RSS, sitemap and Markdown libraries. They are deliberately excluded from the source ZIP. No database migration, new secret, subscription or new hosting service is required.

## Write an essay

Go to `/adminwithpassword` on the deployed website and sign in with the existing admin account.

- **Write** starts a Markdown manuscript. Press Enter in the title to move to the text. Select text and paste a URL to make a link. Use the question mark for keyboard shortcuts.
- **Focus** hides the surrounding controls. Escape brings them back. **Preview** shows both panes on desktop and switches between text and preview on phones.
- **Essay details** controls topics, summary and URL. Topics and summary are optional. Use **Add topic** for a new topic or choose one from your previous work. Keep the existing link when revising an essay if you want to keep the same address.
- **Outline** jumps to Markdown headings beginning with `##` or `###`. On smaller screens, scroll below the editor for details, outline and file tools.
- **Save draft** stores work privately in Firestore, even before you have a title. The small local save message means an automatic recovery copy is in this browser. Use Save draft or Export before switching devices.
- **History** keeps up to six recent snapshots across essays in this browser. Reopen a snapshot as a new essay. Recovery copies and history may remain after signing out. Use a trusted device. Clear History removes snapshots. Use New to clear the current recovery copy before clearing history.
- **Export** downloads Markdown with metadata. **Import** opens a file as a new essay. Files placed in `content/` in the repository become public on the next build unless marked `draft: true` in frontmatter. Keep unpublished material out of a public repository.
- **Publish** and **Update** show a review step. Confirming writes to public Firestore immediately. Static pages, the home page and feeds refresh after a successful GitHub build. The existing workflow runs on pushes to main, on request and every six hours. You can run it manually in GitHub Actions without putting a token in your browser.

## Try it locally

Use Node.js 22 or later and run the commands from the repository root.

```sh
npm ci
npm test
npm run build
npm run preview
```

Open [the site](http://localhost:3000/) or [the studio](http://localhost:3000/adminwithpassword). The preview server stores studio changes in this browser and simulates message delivery. To try the animation, submit the home page contact form. This preview never delivers messages. Test publications and drafts live in session storage for this tab. Recovery copies and version history use local storage. The production build excludes all preview scripts.

## What changes automatically

- **Recent notes** shows up to three published posts. The archive, topic filters, search, related reading, feed and sitemap rebuild from the same set. Adding or removing a post never requires a layout change. If the last post is removed, the next successful build shows the empty archive. A failed database request still stops the build.
- **Colours** are independent of note titles, topics and images. The palette beside the theme button sets the colours for the site and studio in this browser. Light and dark mode are separate choices. The site respects reduced motion.
- **Reading** remembers bookmarks, font settings and position on the reader’s device. The section menu in the top bar uses Markdown headings. **Continue reading** on the Notes page shows the percentage and opens the saved spot directly.
- **Messages** use the existing Firestore collection. The paper plane takes off while a write is pending. The checkmark appears after confirmation. A failed write leaves the message available for another attempt.
