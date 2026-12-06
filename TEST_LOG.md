# Test Log

**Environment:** Windows, Node.js v22.23.2, Express 4.21.2, SQLite (`node:sqlite`)  
**Automated test command:** `npm test` (`tests/api.test.js`) — **1 passed, 0 failed**

## Verification Results

| Check | Input / Action | Expected Behavior | Observed Result |
| --- | --- | --- | --- |
| **1. Reject invalid GitHub URL** | `POST /api/submissions` with `not-a-url`, `https://gitlab.com/acme/repo`, `http://github.com/acme/repo`, and `https://github.com/only-owner` | Server returns `400 Bad Request` with `field: "githubUrl"` and descriptive error | **Pass** — All 4 invalid URLs returned HTTP `400` and were not saved |
| **2. Require feedback for Changes Requested** | `PATCH /api/submissions/:id/review` with `status: "Changes Requested"` and whitespace-only `feedback: "   "` | Server returns `400 Bad Request` requiring a feedback comment | **Pass** — Returned HTTP `400` with `"Feedback comment is required when requesting changes."` |
| **3. Save an approval** | `PATCH /api/submissions/:id/review` with `status: "Approved"` and feedback `"Documentation updated; ready to merge."` | Server updates status to `Approved`, sets `reviewed_at`, returns `200 OK` | **Pass** — Returned HTTP `200` with `status: "Approved"` and populated `reviewed_at` |
| **4. Retain records after server restart** | Closed Express server and SQLite connection, started a new server instance pointing to the same SQLite file, called `GET /api/submissions` | Previously created and reviewed submission (`Rate Limiter Middleware`, `Approved`) is still present | **Pass** — Returned all 4 records including the newly created and approved submission |

## Bug Found and Fixed

- **Bug:** In `public/app.js`, `fetchSubmissions()` originally sent `state.statusFilter` (`?status=...`) to `GET /api/submissions` and populated both `renderDeveloperList()` and `renderReviewerList()` from that same filtered response. If a user filtered the Reviewer Screen to `Pending` and then switched back to the Developer Screen to submit or refresh, the Developer Screen's **Team Deliverable Feed** also became filtered to `Pending` only, hiding `Approved` and `Changes Requested` items.
- **Fix:** Updated `fetchSubmissions()` in `public/app.js` to always fetch the full list from `/api/submissions` and moved status filtering into `renderReviewerList()` so the Reviewer Screen filter pills only filter the Reviewer Queue without affecting the Developer Screen's feed.
