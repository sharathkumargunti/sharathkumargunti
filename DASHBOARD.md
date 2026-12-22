# Writing Studio and Dashboard

A new visit to `/adminwithpassword` starts in **Write**. Choose **Dashboard** to see what needs attention. Switching tabs keeps the editor open. On phones, the three dots hold the public site, theme and sign-out actions.

## Use the overview

- **In progress** brings together your open writing or most recent draft, starred tasks and private notes, unread messages and overdue tasks. Select **Continue** to return to the editor. A preview shows up to two unread messages and three unstarred overdue tasks with access to the rest.
- **Today** shows your remaining plans and notes for the selected date. Click the date under the greeting to open the calendar. A star keeps a task or note in view across days. Checking off a task moves it to **Completed**, where you can reopen it.
- **Coming up** shows the next three commitments. The overview keeps repeated copies from filling the preview. Use the date picker or search to find another occurrence.
- The **Overview** menu can narrow the list to starred items, open tasks, overdue tasks, private notes or completed items. The category filter applies to personal items. Choose **All categories** to bring writing and inbox messages back into the overview.
- **Search** finds private items, shortcuts, messages, the current editor and writing titles across dates and categories. The dashboard uses the admin page's existing writing list and most recent 100 messages. It does not index the bodies of published writing.

## Move between work and personal plans

Use the entry bar to save a task or note. Choose **Details** for categories, dates, repeats and alerts. Choosing Event or Reminder takes you to the time fields.

Open an inbox message to read it, mark it read or unread, or create a **Follow up** task. Open a saved private note to **Create task**. When you revisit the task, you can see the original message or note even after marking the message read. The task stores a reference. If a source is deleted or falls outside the loaded inbox, the task remains usable without the preview.

**Copy to Write** on a saved private note puts its title and text into a new, unpublished editor draft. The original stays private. The editor asks before replacing unsaved changes. Its normal local draft recovery applies to the copy. Saving that draft to the site's Drafts collection makes it accessible to other authorized site admins. Only publishing makes it public.

## Make it yours

Use the sliders beside **Search** to customize the greeting, favorite categories and up to eight shortcuts to web apps or documents. New accounts start with no presets. Shortcuts open in a new tab when you select them. Avoid links that contain access tokens.

Type a category into an item or choose a suggestion. The filter appears once you have a favorite or a categorized item. The selected category applies to new entries and calendar imports. Removing a favorite leaves its existing items and labels intact.

Repeats create independent copies. Daily adds seven dates and weekly adds four, including the first date. **Custom days** accepts up to 30 comma-separated offsets. For example, 1, 7, 30 adds three follow-ups.

Reminders appear in the open admin panel. Due alerts stay visible across filters. A sleeping device or background tab can delay alerts. Times use your device clock.

## Calendars

Click the date beneath the greeting and choose **Import .ics** to preview events from a calendar export. Processing happens locally with [ical.js](https://www.npmjs.com/package/ical.js/v/2.2.1) in a browser worker. Only selected copies are saved to your private planner. If you refresh the import dialog, select the file again.

- Files can be up to 2 MB. Select up to 100 events at a time. Events matching an existing title, local date, start and end time are skipped.
- Single-day, all-day and timed events with an end or duration are supported. Zoned times convert to your device time. Repeating, canceled, multi-day, incomplete or unsupported events are skipped. Imported events include the title, location and description. Alerts and attendees are omitted.
- **Export month** downloads the displayed month's events for the active category filter. For one event or timed item, open it and select **.ics**. Exports include details. Import the file into your calendar app and check its notification settings. File transfers are one-time copies. Changes are independent.

## Reload and privacy

On refresh, the active tab returns. The dashboard restores the selected day, category, task view, scroll position and open dialog, including search, an open message and unsaved item fields. The current tab uses session storage for reload recovery. It clears this state on sign-out. New visits start in Write. If session storage is disabled, only the active tab can be recovered through browser history. Save changes before closing the browser or signing out.

## Setup and release

Use Node.js 22 and run `npm ci`, then `npm test`. Run `npm run build:editor` for just the local editor and calendar libraries. The calendar parser and its MPL-2.0 license are copied from the pinned ical.js package to assets/vendor. The full site build calls this step and also connects to Firestore for published writing.

The dashboard uses the site's Firebase Authentication and Firestore. Each authorized account needs an existing admin membership document at `admins/{uid}`. Planner entries live under `admins/{uid}/planner/{entryId}`. The `preferences` document in that collection holds each account's settings. The included planner rules require membership and a matching user ID. Writing and inbox records retain their existing site permissions. Dashboard access does not make those shared records private to one admin. Privileged project administrators retain their normal server access. No additional calendar account, API token or Firestore index is required.

For a fork, configure your own Firebase project, hosting target and public site identity. The existing release workflow builds and deploys the rules and hosting files. For a manual upgrade, reconcile any live rule changes first and release the planner rule before the updated hosting files. The archive contains source and lockfiles. Live database records and generated bundles are separate.
