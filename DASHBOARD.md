# Writing Studio and Dashboard

A new visit to `/adminwithpassword` starts in **Write**. Choose **Dashboard** to see what needs attention. Switching tabs keeps the editor open. On phones, the three dots hold the public site, theme and sign-out actions.

## Use the dashboard

The dashboard keeps a personal vault, timer, ID numbers, plans and work in progress together. New accounts start empty. The dashboard has no preset topics or required categories.

### Vault

Select **Save to vault** or the plus button next to the greeting on a phone. Paste a link, choose a type and type a new category or reuse an existing one. Books and notes need only a title. Documents are links to files you already store elsewhere. Saving an article keeps its link and your notes. The dashboard does not download a copy of the page.

- A YouTube watch, share, Shorts, live or embed link automatically selects **Video** and loads its thumbnail. Give a lecture a meaningful title. Without one, the video ID distinguishes it from other videos. No API key is needed. The browser sends the video ID to `i.ytimg.com` without a referrer when it requests a thumbnail, including during preview. If the image is blocked, the video remains clickable.
- Select a title or thumbnail to open a link. Use the pencil to edit the item, add notes, star it or remove it. **View all** lets you search the collection and filter by type, category, star or reading status. Mark articles, books and videos **Saved**, **In progress** or **Finished**. The check button toggles completion.
- To work now, open a saved item with the pencil and choose **Focus**. To plan ahead, choose **Create task**, then set a date or reminder. The task keeps a reference to the resource. Its source link follows later changes to the URL. Removing the resource leaves the task intact.
- Notes made in **Plan** also appear under **Vault → Notes**. Open one to change the original dated note. A note made in the vault has no scheduled date. Either kind can be copied into Write.

### Focus

Use **Pomodoro** for timed work and breaks or **Stopwatch** for open-ended work. Choose a task or resource, or leave the selection blank. The play button on a planned task starts a session for it. Use the sliders on the card to change the default 25 minutes of focus and 5 minutes of rest. Breaks start manually.

The timer keeps time when you switch to Write or refresh the same tab. Timer state and durations use that tab's session storage. Signing out clears them. There is no cross-device timer or background notification after the admin page closes.

### Private IDs

Use the plus button in **Private IDs**. Give the number a non-sensitive label and a separate passphrase of at least 12 characters. The browser encrypts the number before syncing it. To reveal, edit or copy the number, select the label and enter the passphrase. A revealed number hides after 30 seconds or when the window loses focus. The clipboard can retain a copy. Losing the passphrase means losing access to the number.

Only the ID number receives this extra encryption. Labels remain readable and searchable. Keep numbers out of labels, URLs, ordinary notes and task details. The feature requires HTTPS or a trusted local development origin. It uses Web Crypto with AES-256-GCM, a random IV and a per-record key derived using PBKDF2-SHA-256 with 600,000 iterations and a random salt. The app stores neither the number in plain text nor its passphrase in Firestore or reload state. Use a trusted device and deployment.

### Plan and In progress

- Click the date under the greeting to open the calendar. **Plan** shows tasks, events, reminders and notes for the selected day. Star a task or note to keep it visible. Check off a task to move it to **Completed**, where you can reopen it.
- **Coming up** shows the next three commitments. **Overview** can narrow the list to starred items, open tasks, overdue tasks, private notes or completed items. The plan and vault filters work independently.
- **In progress** brings together your open writing or latest draft and up to two unread messages, with access to the rest.
- **Search** finds personal items, vault entries, ID labels, shortcuts, messages and writing titles across dates and categories. It uses the admin page's existing writing list and most recent 100 messages. It does not index published writing bodies.

## Move between work and personal plans

Use the entry bar to save a task or note. Choose **Details** for categories, dates, repeats and alerts. Choosing Event or Reminder takes you to the time fields.

Open an inbox message to read it, mark it read or unread, or create a **Follow up** task. Open a saved private note to **Create task**. When you revisit the task, you can see the original message or note even after marking the message read. The task stores a reference. If a source is deleted or falls outside the loaded inbox, the task remains usable without the preview.

**Copy to Write** on a saved private note puts its title and text into a new, unpublished editor draft. The original stays private. The editor asks before replacing unsaved changes. Its normal local draft recovery applies to the copy. Saving that draft to the site's Drafts collection makes it accessible to other authorized site admins. Only publishing makes it public.

## Make it yours

Use the sliders beside **Search** to customize the greeting, favorite categories and up to eight shortcuts to web apps or documents. New accounts start with no presets. Shortcuts open in a new tab when you select them. Avoid links that contain access tokens.

Type a category into an item or choose a suggestion. The filter appears once you have a favorite or a categorized item. The selected plan category applies to new entries and calendar imports. The vault remembers its own selected category for new items. Removing a favorite leaves its existing items and labels intact.

Repeats create independent copies. Daily adds seven dates and weekly adds four, including the first date. **Custom days** accepts up to 30 comma-separated offsets. For example, 1, 7, 30 adds three follow-ups.

Reminders appear in the open admin panel. Due alerts stay visible across filters. A sleeping device or background tab can delay alerts. Times use your device clock.

## Calendars

Click the date beneath the greeting and choose **Import .ics** to preview events from a calendar export. Processing happens locally with [ical.js](https://www.npmjs.com/package/ical.js/v/2.2.1) in a browser worker. Only selected copies are saved to your private planner. If you refresh the import dialog, select the file again.

- Files can be up to 2 MB. Select up to 100 events at a time. Events matching an existing title, local date, start and end time are skipped.
- Single-day, all-day and timed events with an end or duration are supported. Zoned times convert to your device time. Repeating, canceled, multi-day, incomplete or unsupported events are skipped. Imported events include the title, location and description. Alerts and attendees are omitted.
- **Export month** downloads the displayed month's events for the active category filter. For one event or timed item, open it and select **.ics**. Exports include details. Import the file into your calendar app and check its notification settings. File transfers are one-time copies. Changes are independent.

## Reload and privacy

On refresh, the active tab returns. The dashboard restores the selected day, task view, vault filters, scroll position and open dialogs such as search, a message or an unsaved vault item. Number and passphrase fields are always cleared. Timer settings must be saved before refreshing. The current tab uses session storage for reload recovery. It clears this state on sign-out. New visits start in Write. If session storage is disabled, only the active tab can be recovered through browser history. Save changes before closing the browser or signing out.

## Setup and release

Use Node.js 22 and run `npm ci`, then `npm test`. Run `npm run build:editor` for just the local editor and calendar libraries. The calendar parser and its MPL-2.0 license are copied from the pinned ical.js package to assets/vendor. The full site build calls this step and also connects to Firestore for published writing.

The dashboard uses the site's Firebase Authentication and Firestore. Each authorized account needs an existing admin membership document at `admins/{uid}`. Plans, vault items and encrypted IDs live under `admins/{uid}/planner/{entryId}`. The `preferences` document in that collection holds each account's settings. The included planner rules require membership and a matching user ID. Writing and inbox records retain their existing site permissions. Dashboard access does not make those shared records private to one admin. Privileged project administrators retain their normal server access. No additional calendar account, API token or Firestore index is required.

For a fork, configure your own Firebase project, hosting target and public site identity. The existing release workflow builds and deploys the rules and hosting files. For a manual upgrade, reconcile any live rule changes first and release the planner rule before the updated hosting files. The archive contains source and lockfiles. Live database records and generated bundles are separate.
