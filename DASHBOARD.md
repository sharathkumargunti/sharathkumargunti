# Personal dashboard

Sign in at `/adminwithpassword`. **Write** opens on every login and refresh. Select **Dashboard** in the same navigation bar to plan your day. Return to **Write** to continue your draft. On a narrow phone the dashboard button uses a four-square icon.

## Plan your day

- Pick a date from the week or open Calendar. Select New item to add a task, event, reminder or daily note. Select an existing title to edit it.
- Star a task to prioritise it. The task menu shows the selected date, all open tasks or overdue tasks.
- Choose Study to assign an optional UPSC paper. Use the filter beside the date to see one paper, all study items or everything. The filter also sets the defaults for new entries.
- For a new study task, the optional Revision setting adds three independent reviews 1, 7 and 30 days later. Daily and weekly repeats create 7 or 4 independent entries respectively, including the first date.
- Alerts appear in the signed-in admin panel. Due alerts remain visible across paper filters. Times follow the device clock. Background tabs can delay alerts. To use an external calendar, open a saved timed item and download its .ics file. Import it in your calendar app and check its notification settings. Each export is a one-time copy including the item details.

## Setup

The planner uses the existing Firebase sign-in and Cloud Firestore. Keep the admin membership document at `admins/{uid}` for each authorised account. Entries are stored under `admins/{uid}/planner/{entryId}`. The included Firestore rule requires both admin membership and a matching user ID. Privileged project administrators retain their normal server access.

No additional production dependencies or indexes are required. From the project directory use Node.js 22, run `npm ci` and `npm test`. The existing release workflow builds the site and deploys the rules and hosting files. For a manual release, check the live rules for changes, merge the planner rule, and deploy the updated rules before the site. The regular site build connects to Firestore for published writing. Planner data stays out of that build.

This archive contains the website source. It excludes live database records, credentials for privileged operations, dependencies and generated build output.
