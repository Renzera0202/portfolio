# Renzera Workstation – Upgrade implementation notes

## Safe branch
This work is isolated on `workstation/all-phases-upgrade`, created from the inspected `main` commit. Production `main` has not been changed.

## Existing capabilities found in the code audit
- Owner login and owner-protected Workstation APIs.
- Google Drive JSON storage for tasks, leads, notes, applications, clients, transactions, time entries and suite data.
- Work Leads / Website Leads CRM, lead import and duplicate checks; job discovery now searches multiple approved Philippine job sources rather than depending on the blocked Indeed RSS feed.
- Task board, notes, calendar, applications, clients, income, time tracking, daily checklist, recurring task templates, reminders, goals, client onboarding, finance, sales/application tracker, writing studio and browser tools.
- Google Calendar integration and password-protected Client Center downloads.

## Additive work in this branch
- Adds an Automation Center tab without replacing existing tabs.
- Replaces the blocked Indeed-only job discovery with multi-source search across JobStreet, OnlineJobs.ph, Kalibrr, Bossjob, Mynimo, PhilJobNet, Indeed PH, Foundit PH, Jora, LinkedIn Jobs and the official CSC Government Job Portal. Only recent, role-relevant results with direct HTTPS links on approved source domains can be imported.
- Adds direct links to the official CSC Job Portal, DOLE PhilJobNet and DOLE PESO directory for government vacancies. Search roles include administrative officer/assistant, administrative aide, clerk, office staff, data encoder, records and other office-support work.
- Shows per-source search status and leaves unavailable employer contact details blank.
- Adds opt-in follow-up task generation with idempotency keys.
- Adds browser notifications for due tasks when permission is already granted.
- Adds manual daily briefing, activity log, validated JSON backup restore with confirmation, and CSV exports.
- Adds an optional GitHub Actions daily scheduler at 00:00 Asia/Manila. It remains inactive until the scheduler secret is configured in both GitHub Actions and Render.
- Increases the Workstation JSON body/storage cap to 500 KB while retaining the existing 500-record per-list guard.
- Prevents browser automation from running until the authenticated Google Drive dataset has finished loading.
- All new settings and history are stored under the existing `suite` object.

## Important limitations / remaining rollout work
- The server-side daily scheduler is implemented but will remain inactive until the same strong random WORKSTATION_SCHEDULER_SECRET is configured in Render Environment and GitHub Actions repository secrets. Do not hardcode credentials.
- Restore validates required data lists, record counts, structure and payload size, previews record counts, asks for confirmation, then waits for the authenticated Google Drive save to succeed before reporting success.
- The backend now accepts up to 500 KB for Workstation JSON data. This is still a single JSON document in Google Drive; it is not a substitute for a multi-file database or unlimited storage.
- AI currently depends on the configured Gemini API key. The new automation tools do not require AI.
- The commercial multi-user edition requires a separate tenancy/authentication design; do not expose the owner-only JSON store to other users.
- Production deployment and browser testing require the owner's Render/GitHub environment and authenticated account.

## Deployment checklist
1. Test on the branch with a non-production test account/data copy.
2. Confirm login, Google Drive read/write, calendar, Client Center and all current tabs.
3. Test automation with sample records only in the test copy.
4. Confirm exports open correctly.
5. Configure any required scheduler secrets outside source control.
6. Merge to main only after tests and review.


## Follow-up implementation pass
- Added a validated JSON restore workflow with record-count preview and explicit destructive-action confirmation; it only replaces data after structural and size checks.
- Added an opt-in daily-on-open automation run (runs once per local calendar day when the owner opens the Workstation); it is not a server-side scheduled job and does not run while the browser is closed.
- Increased the Workstation JSON payload ceiling from 120 KB to 500 KB and the Express JSON parser ceiling to 600 KB. Existing Drive JSON storage remains in place; this is a compatibility-preserving capacity increase, not a multi-file storage migration.
- Added an in-memory replacement method used only by the validated restore flow. Restore still depends on successful Google Drive save confirmation.

- Added a GitHub Actions workflow scheduled for 00:00 Asia/Manila and a Render endpoint protected by a timing-safe shared secret. To activate it after merging, set the exact same strong random value as `WORKSTATION_SCHEDULER_SECRET` in Render Environment and GitHub repository Actions secrets. Do not commit the secret. The workflow can also be run manually from the Actions tab.
- The scheduler only creates missing follow-up tasks; its idempotency marker matches the browser automation so duplicate tasks are avoided.
- Remaining release gates: configure secrets, test restore and Drive sync against a non-production copy, verify all existing tabs and Client Center, then review and merge the pull request. The scheduled workflow does not run from a feature branch's cron schedule until the workflow is present on the default branch.


## Phase 2 — Client Operations & Portal (2026-12-28)
- Added a separate client portal at `client-portal.html`. Client sign-in uses an 8-hour client JWT with a distinct audience; the existing owner JWT is restricted to the owner role and audience.
- Client accounts are provisioned from an existing Work or Website lead only when a valid email is present. The server generates a temporary password, stores only a salted scrypt hash in the existing Google Drive JSON record, and forces a password change on first sign-in. Plaintext is returned once to the owner to prepare the welcome email and is not written to Drive or browser storage.
- Client task requests are rate-limited, validated, blocked from including common credential labels, saved as ordinary Workstation tasks, and create an unread owner notification. The task request portal warns clients not to submit sensitive credentials.
- Conversion creates five onboarding tasks. The welcome email remains an editable, copyable browser draft and is not sent automatically.
- Added retainer usage views to Dashboard, Client Center, and Client Ops. Usage is calculated from current-month completed Time Tracker entries for the client's project; color thresholds are green below 80%, amber from 80% to below 100%, and red at or above 100%.
- Added a five-point manual Website Audit (HTTPS, mobile layout, metadata, contact CTA, and loading/image review). AI pitch generation uses only the recorded lead facts and audit notes; it does not claim to crawl the site.
- Added a Tools & Access Matrix with Requested / Active / Revoked statuses and notes. Credential-like terms are rejected; do not put passwords, tokens, API keys, or recovery codes in notes.
- Added a branded USD invoice flow that saves an invoice under `suite.invoices`, creates a pending Finance transaction, and opens a print-ready page for the browser's Save as PDF action.
- Added daily Google Drive JSON snapshots named `portfolio-workstation-backup-YYYY-MM-DD.json`, created before data writes and scheduled automation. The service retains up to seven recent backup files; the original live data file is not overwritten by a backup. Backups are snapshots, not a full restore UI.
- Reused the existing PWA manifest. Updated the service-worker cache version and shell to include the client portal and Phase 2 module. The fetch handler continues to bypass every `/api/` request so private API responses are never cached.
- No Render secrets or environment values were added to source control. Client portal availability requires the existing Google Drive OAuth and JWT environment configuration already used by the backend.
