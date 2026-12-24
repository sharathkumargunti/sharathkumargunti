# Writing Studio and Dashboard

A new visit to `/adminwithpassword` starts in **Write**. Choose **Dashboard** to see your personal workspace. You can return to the editor without losing your draft. On the dashboard, the three dots hold the public site, theme and sign-out actions.

The greeting uses the first name from the site's `SITE.name` setting. Change that setting when you fork the project. New accounts have no sample content, pinned sites or preset topics. Select the date by the greeting to open the month calendar.

## Shortcuts

Choose **Edit** on the Shortcuts card. Paste a website or document link, leave the suggested name or type your own, and use the arrows to move it. You can keep up to eight shortcuts. Each opens in a new tab.

[Simple Icons](https://simpleicons.org/) supplies local logos for common apps. For other public-looking HTTPS domains, the browser requests `/favicon.ico` directly from that site without a referrer. It sends the origin only, leaving out the path, query and fragment of your saved address. If an icon is missing, a letter stands in for it. The same icons appear on links in the vault.

## My vault

Paste a link, a paper’s DOI or a note on the card and choose **Save** to review the item. To start a blank entry, use **Save** with the field empty. Choose its type and optionally enter a collection name. Books and notes can have just a title. Documents link to files you store elsewhere. Saving an article keeps the link, any requested preview and your notes. It does not archive the full page.

The shelf shows three items, with starred items first. Select a star to pin or unpin an item. Select a title or cover to open it. Use the pencil to edit, add notes or remove it.

Choose **View all** to open the full library. Pick a format or one of your **Collections**. Saved categories appear here automatically. On a phone, swipe the row of formats sideways to reach collections. Choose **Starred**, **In progress** or **Finished** and search within the selection. Check an article, book or video to mark it finished.

- **Markdown** downloads the matching items as `my-vault.md`, grouped by category, for Obsidian, Logseq and other Markdown editors. The file includes your private notes, full links and saved descriptions in plain text. It excludes tasks, IDs, messages and writing drafts. Treat the file as private.
- Choose **Focus** inside a saved item to start working on it. **Create task** keeps a reference to the item and follows changes to its URL. Removing the item leaves the task intact.
- Choose **QR code** on a saved link to open it with your phone's camera. [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) creates the code on your device. Anyone who can see the code can read the full link.
- Choose **View all → Import bookmarks** and select a browser bookmarks HTML export up to 4 MB. [parse5](https://parse5.js.org/) reads the file locally. The importer skips duplicates and unsupported links, shows the first 1,000 new links and saves up to 100 checked entries at a time. Folder names become optional categories. Reopen the file to select another batch.

### Link previews and privacy

A plain link starts with an icon, a title based on its address and the site name. You can type a better title at any time.

- Paste a YouTube watch, share, Shorts, live or embed link to select **Video** and see its thumbnail. This sends the video ID to `i.ytimg.com`. Choose **Get preview** to request the title and channel from YouTube using that same ID. Playlist and tracking parameters stay out of the request. No API key is needed.
- For a book, select **Save** with an empty field, change **Type** to **Book**, then choose **Find a book**. Search [Open Library](https://openlibrary.org/) by title, author or ISBN. Select a match to fill the title, author and year when available, along with a cover and a link to the work. A pre-existing custom link stays in place. Only the search field goes to the search service. Entering an ISBN directly requests a cover by ISBN.
- Paste a DOI or a `doi.org` link and choose **Get preview**. The vault asks [Crossref](https://www.crossref.org/) for the title, first author, publication and year using the DOI. If Crossref does not list the paper, you can still save the article manually.
- Choose **Get preview** for a public page to request a title, summary and image. GitHub repository and Wikipedia article links go directly to their respective APIs. For other eligible pages, the dialog shows the exact address that will be sent to [Microlink](https://microlink.io/) before you choose it. Query strings and fragments are omitted. Skip this action if the address or path itself is private. The app excludes common document shares and local names, but it cannot detect every private address.
- The browser requests icons, covers and preview images without a referrer. Image hosts and preview providers can see your IP address. A site can block previews or omit images. You can still save and open the link. Full saved URLs and metadata sync to your account, so avoid links containing secrets.

## Focus timer

Press Play to start a 25-minute session. Pause and resume with the same button. Reset appears once you start. Select **Focus timer** to change work and break lengths, link a task or switch to the stopwatch. Breaks start manually. A play button on a task starts the timer for that task. A linked resource can be reopened from the timer.

The timer keeps time when you switch to Write or reload the same tab. Timer state and durations use that tab's session storage. Signing out clears them. There is no cross-device timer or background notification after the admin page closes.

## Quick note

Write a thought and choose **Save note** to keep it in the vault or **Make task** to schedule it. A full URL changes the action to **Save link** and opens the link editor. Ctrl+Enter or Command+Enter saves the note or opens that editor. Unfinished text stays in the current tab until you save, clear it or sign out. Choose **Saved notes** for both scheduled and undated notes.

## Private IDs

Select **Add ID** in **Private IDs**. Choose one separate passphrase of at least 12 characters when adding your first ID. Once unlocked, you can add, reveal, edit and copy IDs that use this passphrase without retyping it. Each number stays hidden until you select its label. It hides again after 30 seconds, when you press Hide or when the window loses focus. Copying a number places it on your device clipboard.

- On a shared device, leave **Remember on this device** off. The unlock key stays in memory until you lock, reload, leave the page or sign out. **Hide** conceals the displayed number. **Lock** also clears the key.
- On a private device you can choose **Remember on this device** when setting up or unlocking. With browser support, this stores a non-extractable Web Crypto key in IndexedDB for your account. Your browser can reuse it after a refresh or restart once signed in. **Lock** or signing out removes the saved key. Clearing site data removes it as well. This option is specific to a browser profile and origin. If the browser blocks storage, the unlock applies only to the open page.
- Someone with access to your signed-in browser or scripts running on the site can use an unlocked or remembered key. Use this option only when you trust the device and the deployment. Keep a safe copy of the passphrase for new devices. It cannot be recovered by the app.
- For existing IDs, first open one that uses the passphrase you want to keep. Others with that passphrase already work. If an ID used a different passphrase, enter its old one and choose **Unlock & update** to move that ID to the active passphrase. No bulk conversion is required.

Only the number is encrypted by the browser. Labels remain searchable. Keep sensitive numbers out of labels, URLs, quick notes and task descriptions. The feature requires HTTPS or a trusted local development origin. It uses Web Crypto with AES-256-GCM, a random IV and a per-record key derived with PBKDF2-SHA-256, 600,000 iterations and a random salt. The app keeps passphrase text and plain ID numbers out of Firestore, browser storage and reload state.

## My day and Writing & inbox

- **My day** shows tasks, events, reminders and notes for the selected day. Use the arrows to step through weeks. Star a task or note to keep it visible. Checking a task opens **Completed** for that day. Uncheck it to reopen it. To permanently remove it, choose **Delete** on the completed row and confirm **Delete task**. This keeps other occurrences and linked vault items. For a task from another day, choose **Full plan → Completed** or visit that date.
- **Coming up** shows the next three commitments. Choose **Full plan** to open a larger view. The **Overview** menu can narrow the list to starred items, open tasks, overdue tasks, private notes or completed items.
- **Writing & inbox** brings together your open writing or latest draft and up to two unread messages, with access to the rest.
- **Search everything** at the bottom (Ctrl+K or Command+K) finds personal items, vault entries, ID labels, shortcuts, messages and writing titles across dates and categories. It uses the admin page's existing writing list and most recent 100 messages. It does not index published writing bodies.

## Move between work and personal plans

Use the entry bar to save a task or note. Choose **Details** for categories, dates, repeats and alerts. Choosing Event or Reminder takes you to the time fields.

Open an inbox message to read it, mark it read or unread, or create a **Follow up** task. Open a saved private note to **Create task**. When you revisit the task, you can see the original message or note even after marking the message read. The task stores a reference. If a source is deleted or falls outside the loaded inbox, the task remains usable without the preview.

**Copy to Write** on a saved private note puts its title and text into a new, unpublished editor draft. The original stays private. The editor asks before replacing unsaved changes. Its normal local draft recovery applies to the copy. Saving that draft to the site's Drafts collection makes it accessible to other authorized site admins. Only publishing makes it public.

## Repeats and alerts

Repeats create independent copies. Daily adds seven dates and weekly adds four, including the first date. **Custom days** accepts up to 30 comma-separated offsets. For example, 1, 7, 30 adds three follow-ups.

Reminders appear in the open admin panel. Due alerts stay visible across filters. A sleeping device or background tab can delay alerts. Times use your device clock.

## Calendars

Click the date by the greeting and choose **Import .ics** to preview events from a calendar export. Processing happens locally with [ical.js](https://www.npmjs.com/package/ical.js/v/2.2.1) in a browser worker. Only selected copies are saved to your private planner. When you refresh a calendar or bookmark import, select the file again.

- Files can be up to 2 MB. Select up to 100 events at a time. Events matching an existing title, local date, start and end time are skipped.
- Single-day, all-day and timed events with an end or duration are supported. Zoned times convert to your device time. Repeating, canceled, multi-day, incomplete or unsupported events are skipped. Imported events include the title, location and description. Alerts and attendees are omitted.
- **Export month** downloads the displayed month's events. For one event or timed item, open it and select **.ics**. Exports include details. Import the file into your calendar app and check its notification settings. File transfers are one-time copies. Changes are independent.

## Reload and privacy

On refresh, the active tab returns. The dashboard restores the selected day, task view, vault filters, scroll position and open dialogs such as search, a message or an unsaved vault item. Number and passphrase fields are always cleared. Timer settings must be saved before refreshing. The current tab uses session storage for reload recovery. It clears this state on sign-out. New visits start in Write. If session storage is disabled, only the active tab can be recovered through browser history. Save changes before closing the browser or signing out.

## Setup and release

Use Node.js 22 and run `npm ci`, then `npm test`. Run `npm run build:editor` to rebuild the editor, dashboard tools and calendar libraries locally. The dashboard bundle includes Simple Icons, parse5 and qrcode-generator. Their license notices ship in `assets/vendor/writing-licenses.txt`. The calendar parser and its MPL-2.0 license are copied from the pinned ical.js package to assets/vendor. The full site build calls this step and also connects to Firestore for published writing.

The dashboard uses the site's Firebase Authentication and Firestore. Each authorized account needs an existing admin membership document at `admins/{uid}`. Plans, vault items and encrypted IDs live under `admins/{uid}/planner/{entryId}`. The `preferences` document in that collection holds each account's settings. The included planner rules require membership and a matching user ID. Writing and inbox records retain their existing site permissions. Dashboard access does not make those shared records private to one admin. Privileged project administrators retain their normal server access. No additional calendar account, API token or Firestore index is required.

For a fork, configure your own Firebase project, hosting target and public site identity. The existing release workflow builds and deploys the rules and hosting files. For a manual upgrade, reconcile any live rule changes first and release the planner rule before the updated hosting files. The archive includes source, lockfiles and the local admin libraries. The build regenerates these libraries. Live database records stay in Firebase.

## Dashboard layout

The dashboard is a 12-column bento grid. Larger cards hold what you use most, and related cards share a row.

| Row | Cards |
| --- | --- |
| 1 | **Today** and **Focus timer** |
| 2 and 3 | **My day**, beside **Life pulse**, **Weather** and **Habits & consistency** |
| 4 | **Goals & countdowns**, **Daily reflection** and **Quick note** |
| 5 | **My vault** and **Renewals & bills** |
| 6 | **Shortcuts**, **Writing & inbox** and **Private IDs** |

On narrower screens the grid drops to six columns and then to one. On a phone the order is Today, My day, Focus timer, Life pulse, Weather, Habits, Goals, Reflection, Quick note, Vault, Bills, Shortcuts, Inbox and IDs, and saved vault items become compact rows.

### Today card

The card at the top sums up the selected day in one or two sentences: tasks, events and reminders left, overdue tasks, habits checked in and focus time logged. Under it, a timeline runs from 6 am to 11 pm, stretching when something falls outside those hours. Events with an end time show as blocks, other timed items as markers, and a red line marks the current time. The buttons below name what is running or coming next. Select a block or button to edit that item. Pick another day in **My day** and the card follows. **Back to today** returns.

### Other cards

- **My day** keeps the week strip, the task list and quick add. **Full plan** opens it in a larger view.
- **Life pulse** shows today's momentum score and activity over the last seven days.
- **Weather** shows the current conditions and a three-day forecast for the city you choose, from [Open-Meteo](https://open-meteo.com/).
- **Habits & consistency** has one-tap check-ins, streaks, a seven-day trail and a 12-week heatmap whose rows run Monday to Sunday.
- **Goals & countdowns** shows the days left to each target. It lists three goals, with **Show all** for the rest.
- **Daily reflection** saves a mood and three short prompts for the selected date. **Enter** saves and **Shift+Enter** starts a new line. **History** lists past entries and exports them as Markdown.
- **Renewals & bills** totals recurring costs per month and lists what is due next, five at a time until you choose **Show all**.
- **Backup**, at the bottom beside **Search everything**, exports JSON or Markdown. Encrypted private IDs are left out.

All records stay under `admins/{uid}/planner`. The layout needs no new rules, indexes or data changes.

### Vault Studio 2.0 Upgrades

- **Smart Omnibar Capture:** Paste a YouTube link, Google Drive/Docs/Sheets/Slides file, PDF, DOI, ISBN, or note with inline `#tags` (e.g. `https://... #polity #gs2`) to auto-classify and tag it in one step.
- **Quick Shelf Tabs on the Bento Card:** Switch the 3-card dashboard shelf directly between **Featured**, **Reading**, **Docs & Drive**, and **Review** without opening the full library.
- **Inline Reader, Highlights & Spaced Recall:** Click the eye icon on any item (or tap any Vault Note) to open the full reader with Markdown formatting, opt-in privacy-first inline embeds (YouTube `youtube-nocookie.com` & Google Drive/Docs/Sheets/Slides `/preview`), a **Key Highlights & Takeaways** box, and 1-tap **Spaced Recall** scheduling (`+1d`, `+3d`, `+7d`, `+30d`).
- **Cloud & Batch Import Hub:** Open **View all → Cloud & Batch** to paste up to 50 URLs at once, connect a free read-only **Google Drive** folder directly from your browser using your own Google Cloud OAuth Client ID (stored in `localStorage` only), import local `.md`/`.txt` notes, or export a full Vault JSON backup.
- **Tags, Sorting & Compact List View:** Filter the full library by `#tags`, sort by Starred/Newest/Title/Due for review, and toggle between visual cards and a dense list view.
