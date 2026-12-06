# Deliverable Tracker

A lightweight web application for remote software teams to submit GitHub repository deliverables and track review status (**Pending**, **Approved**, or **Changes Requested**) in one place.

## Tech Stack

- **Frontend:** HTML, CSS, and vanilla JavaScript (`public/`)
- **Backend:** Node.js + Express (`server.js`, `validation.js`)
- **Database:** SQLite via Node.js built-in `node:sqlite` (`db.js`, single `submissions` table in `data/deliverables.db`)

## Prerequisites

- **Node.js v22.5+** (uses the built-in `node:sqlite` module; verified on Node v22.23.2)
- **npm**

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   npm start
   ```
3. Open your browser to:
   ```
   http://localhost:3000
   ```

On first launch, the database is automatically created at `data/deliverables.db` and seeded with 3 local demo submissions (`Pending`, `Approved`, and `Changes Requested`) so both screens have immediate sample data.

## REST API Endpoints

1. `GET /api/submissions` — List all submissions (supports optional `?status=Pending|Approved|Changes%20Requested`).
2. `POST /api/submissions` — Validate `{ title, githubUrl, summary }` on the server and save a new submission with status `Pending`.
3. `PATCH /api/submissions/:id/review` — Update a submission's status to `Approved` or `Changes Requested` with optional/required `feedback`.

## Steps to Test Both Review Outcomes

1. **Submit a Deliverable (Developer Screen):**
   - Click **Fill Demo Data** (or enter a Project Title, `https://github.com/<owner>/<repo>` URL, and Short Summary).
   - Click **Submit Deliverable**.
   - Verify the submission appears in the **Team Deliverable Feed** with a **Pending** badge.
   - *(Optional negative check)* Try submitting `https://gitlab.com/acme/repo` and verify the server rejects it with an error message.

2. **Test `Changes Requested` Outcome (Reviewer Screen):**
   - Switch to the **Reviewer Screen** tab.
   - On a **Pending** submission, select **Changes Requested** from the **Decision** dropdown, leave **Feedback Comment** empty, and click **Save Review**.
   - Verify the app blocks the save and shows: *"Feedback comment is required when requesting changes."*
   - Enter a comment (e.g., `"Please add unit tests for edge cases."`) and click **Save Review**.
   - Verify the badge updates to **Changes Requested** and the feedback comment is displayed on both screens.

3. **Test `Approved` Outcome (Reviewer Screen):**
   - Select **Approved** from the **Decision** dropdown (with or without a comment) and click **Save Review**.
   - Verify the badge updates to **Approved** and persists across page refreshes and server restarts (`Ctrl+C`, then `npm start`).

## Automated Test Suite

Run the integration test suite covering validation, both review outcomes, and SQLite persistence across server restarts:

```bash
npm test
```
