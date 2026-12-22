# Writing Studio and Dashboard

A new visit to `/adminwithpassword` starts in **Write**. Choose **Dashboard** to see what needs attention. Switching tabs keeps the editor open. On phones, the three dots hold the public site, theme and sign-out actions.

## Use the dashboard

The dashboard keeps a personal vault, timer, ID numbers, plans and work in progress together. New accounts start empty. The dashboard has no preset topics or required categories.

### Start with the day

Pick a date in **My day** or use the arrows to move a week at a time. Dots mark unfinished items. Click the date under your greeting for the month and calendar imports. The expand icon opens the full plan. Choose **All categories** at the top to switch between projects. The week, tasks and vault respond together.

**Quick note** accepts a thought or a full URL. Choose **Save note** to keep it in your vault or **Make task** to schedule it. A pasted URL changes the action to **Save link** and opens a preview. Ctrl+Enter or Command+Enter saves a note or opens that preview. Your unfinished text stays in this browser tab until you save, clear it or sign out. Save it to sync across devices.

Use the pencil on **Shortcuts** to add your sites, apps or document links. Icons are drawn locally. The dashboard only contacts a shortcut's host when you open its link.

### My vault

Select **Save to vault** or the plus button next to the greeting on a phone. Paste a link, choose a type and type a new category or reuse an existing one. Books and notes need only a title. Documents are links to files you already store elsewhere. Saving an article keeps its link and your notes. The dashboard does not download a copy of the page.

- A YouTube watch, share, Shorts, live or embed link automatically selects **Video** and loads its thumbnail. Give a lecture a meaningful title. Without one, the video ID distinguishes it from other videos. No API key is needed. The browser sends the video ID to `i.ytimg.com` without a referrer when it requests a thumbnail, including during preview. If the image is blocked, the video remains clickable.
- For books you can supply an optional ISBN. The browser requests the cover from [Open Library](https://openlibrary.org/dev/docs/api/covers) by ISBN with no referrer. A title cover appears if the library has no image. External image providers can see a request from your IP address.
- Select a title or thumbnail to open a link. Use the pencil to edit the item, add notes, star it or remove it. **View all** lets you search the collection and filter by type, category, star or reading status. Mark articles, books and videos **Saved**, **In progress** or **Finished**. The check button toggles completion.
- To work now, open a saved item with the pencil and choose **Focus**. To plan ahead, choose **Create task**, then set a date or reminder. The task keeps a reference to the resource. Its source link follows later changes to the URL. Removing the resource leaves the task intact.
- Notes made in **My day** also appear under **My vault → Notes**. Open one to change the original dated note. A note made in the vault has no scheduled date. Either kind can be copied into Write.

### Focus

Use **Pomodoro** for timed work and breaks or **Stopwatch** for open-ended work. Choose a task or resource, or leave the selection blank. The play button on a planned task starts a session for it. If the selected resource or linked task has a URL, an arrow beside the selection opens it in a new tab. Use the sliders on the card to change the default 25 minutes of focus and 5 minutes of rest. Breaks start manually.

The timer keeps time when you switch to Write or refresh the same tab. Timer state and durations use that tab's session storage. Signing out clears them. There is no cross-device timer or background notification after the admin page closes.

### Private IDs

Use the plus button in **Private IDs**. Choose one separate passphrase of at least 12 characters when adding your first ID. Once unlocked, you can add, reveal, edit and copy IDs that use this passphrase without retyping it. Each number stays hidden until you select its label. It hides again after 30 seconds, when you press Hide or when the window loses focus. Copying a number places it on your device clipboard.

- On a shared device, leave **Remember on this device** off. The unlock key stays in memory until you lock, reload, leave the page or sign out. **Hide** conceals the displayed number. **Lock** also clears the key.
- On a private device you can choose **Remember on this device** when setting up or unlocking. With browser support, this stores a non-extractable Web Crypto key in IndexedDB for your account. Your browser can reuse it after a refresh or restart once signed in. **Lock** or signing out removes the saved key. Clearing site data removes it as well. This option is specific to a browser profile and origin. If the browser blocks storage, the unlock applies only to the open page.
- Someone with access to your signed-in browser or scripts running on the site can use an unlocked or remembered key. Use this option only when you trust the device and the deployment. Keep a safe copy of the passphrase for new devices. It cannot be recovered by the app.
- For existing IDs, first open one that uses the passphrase you want to keep. Others with that passphrase already work. If an ID used a different passphrase, enter its old one and choose **Unlock & update** to move that ID to the active passphrase. No bulk conversion is required.

Only the number is encrypted by the browser. Labels remain searchable. Keep sensitive numbers out of labels, URLs, quick notes and task descriptions. The feature requires HTTPS or a trusted local development origin. It uses Web Crypto with AES-256-GCM, a random IV and a per-record key derived with PBKDF2-SHA-256, 600,000 iterations and a random salt. The app keeps passphrase text and plain ID numbers out of Firestore, browser storage and reload state.

### My day and Writing & inbox

- **My day** shows tasks, events, reminders and notes for the selected day. Star a task or note to keep it visible. Check off a task to move it to **Completed**, where you can reopen it.
- **Coming up** shows the next three commitments. **Overview** can narrow the list to starred items, open tasks, overdue tasks, private notes or completed items. You can also select a type within your vault.
- **Writing & inbox** brings together your open writing or latest draft and up to two unread messages, with access to the rest.
- **Search** (Ctrl+K or Command+K) finds personal items, vault entries, ID labels, shortcuts, messages and writing titles across dates and categories. It uses the admin page's existing writing list and most recent 100 messages. It does not index published writing bodies.

## Move between work and personal plans

Use the entry bar to save a task or note. Choose **Details** for categories, dates, repeats and alerts. Choosing Event or Reminder takes you to the time fields.

Open an inbox message to read it, mark it read or unread, or create a **Follow up** task. Open a saved private note to **Create task**. When you revisit the task, you can see the original message or note even after marking the message read. The task stores a reference. If a source is deleted or falls outside the loaded inbox, the task remains usable without the preview.

**Copy to Write** on a saved private note puts its title and text into a new, unpublished editor draft. The original stays private. The editor asks before replacing unsaved changes. Its normal local draft recovery applies to the copy. Saving that draft to the site's Drafts collection makes it accessible to other authorized site admins. Only publishing makes it public.

## Make it yours

Use the sliders beside **Search** to customize the greeting, favorite categories and up to eight shortcuts to web apps or documents. New accounts start with no presets. Shortcuts open in a new tab when you select them. Avoid links that contain access tokens.

Type a category into an item or choose a suggestion. The filter appears once you have a favorite or a categorized item. The selected category applies to new plans, quick notes, vault items and calendar imports. **View all** in the vault has additional filters just for browsing. Removing a favorite leaves its existing items and labels intact.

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
