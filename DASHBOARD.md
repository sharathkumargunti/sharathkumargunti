# Writing Studio and Dashboard

Open `/adminwithpassword`. A new visit or sign-in starts in **Write**. The four tabs share a single page, so switching to **Dashboard** keeps the current writing draft in place. On phones, use the three dots for the public site, theme and sign out.

## Make it yours

Select the sliders button beside Search to **Customize dashboard**. The greeting name, favorite categories and shortcuts are all optional. Each account starts with none. Add up to eight shortcuts to web apps or documents. They open in a new tab when selected. Treat the URLs as private data and avoid embedding credentials or access tokens.

Type a category on any item or choose a suggestion. The category filter appears when you have a favorite or a categorized item. It also sets the category for new tasks, events, reminders, notes and calendar imports. Removing a favorite keeps its existing items and their category. Previous item labels remain available.

Pick a day in the week or month. Select **New item** or the plus in a section. Events can fill a day or have start and end times. Star tasks to prioritize them. The task menu switches between the selected day, all open tasks and overdue tasks. Search covers all items, including other categories.

Repeats create independent copies. Daily creates seven dates and weekly creates four, including the first date. **Custom days** accepts up to 30 comma-separated offsets from the original date. For example, 1, 7, 30 creates three follow-ups. Changes to one copy leave all others alone.

Reminders appear in the open admin panel. Due alerts stay visible across category filters. A sleeping device or background tab can delay an alert. Times use the device clock.

## Calendars

In **Calendar**, choose **Import .ics** to preview events from a calendar export. Processing happens locally with [ical.js](https://www.npmjs.com/package/ical.js/v/2.2.1) in a browser worker. Only selected copies are saved to your private planner. If you refresh the import dialog, select the file again.

- Files can be up to 2 MB. Select up to 100 events at a time. Events matching an existing title, local date, start and end time are skipped.
- Single-day, all-day and timed events with an end or duration are supported. Zoned times convert to your device time. Repeating, canceled, multi-day, incomplete or unsupported events are skipped. Imported events include the title, location and description. Alerts and attendees are omitted.
- **Export month** downloads the displayed month's events for the active category filter. For one event or timed item, open it and select **.ics**. Exports include details. Import the file into your calendar app and check its notification settings. File transfers are one-time copies. Changes are independent.

## Reload and privacy

On refresh, the active tab returns. The dashboard restores the selected day, category, task view, scroll position and open dialog, including search and unsaved item fields. The current tab uses session storage for reload recovery. It clears this state on sign-out. New visits start in Write. If session storage is disabled, only the active tab can be recovered through browser history. Save changes before closing the browser or signing out.

## Setup and release

Use Node.js 22 and run `npm ci`, then `npm test`. Run `npm run build:editor` for just the local editor and calendar libraries. The calendar parser and its MPL-2.0 license are copied from the pinned ical.js package to assets/vendor. The full site build calls this step and also connects to Firestore for published writing.

The dashboard uses the site's Firebase Authentication and Firestore. Each authorized account needs an existing admin membership document at `admins/{uid}`. Planner entries live under `admins/{uid}/planner/{entryId}`. The `preferences` document in that collection holds each account's settings. The included rules require membership and a matching user ID. Privileged project administrators retain their normal server access. No additional calendar account, API token or Firestore index is required.

For a fork, configure your own Firebase project, hosting target and public site identity. The existing release workflow builds and deploys the rules and hosting files. For a manual upgrade, reconcile any live rule changes first and release the planner rule before the updated hosting files. The archive contains source and lockfiles. Live database records and generated bundles are separate.
