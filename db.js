const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEMO_SUBMISSIONS = [
  {
    title: 'Auth Token Refresh Middleware',
    github_url: 'https://github.com/acme-remote/auth-refresh-service',
    summary:
      'Adds silent JWT refresh rotation with HTTP-only cookies and unit tests for expired token edge cases.',
    status: 'Pending',
    feedback: '',
    reviewed_at: null,
  },
  {
    title: 'Billing CSV Export Worker',
    github_url: 'https://github.com/acme-remote/billing-export-worker',
    summary:
      'Streams monthly invoice records into RFC-4180 CSV files with retry handling for object storage uploads.',
    status: 'Approved',
    feedback: 'Clean streaming implementation and all edge-case tests pass.',
    reviewed_at: '2026-12-03 16:40:00',
  },
  {
    title: 'Notification Digest Scheduler',
    github_url: 'https://github.com/acme-remote/digest-scheduler',
    summary:
      'Batches unread team mentions into a daily summary email with per-user timezone support.',
    status: 'Changes Requested',
    feedback:
      'Please handle daylight-saving transitions in the cron calculator and add a fallback for missing user timezones.',
    reviewed_at: '2026-12-04 09:15:00',
  },
];

function createDatabase(dbPath) {
  const resolvedPath = dbPath || path.join(__dirname, 'data', 'deliverables.db');
  const dir = path.dirname(resolvedPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(resolvedPath);

  db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      github_url TEXT NOT NULL,
      summary TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Approved', 'Changes Requested')),
      feedback TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS count FROM submissions').get();
  if (countRow.count === 0) {
    const insertDemo = db.prepare(`
      INSERT INTO submissions (title, github_url, summary, status, feedback, reviewed_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    for (const item of DEMO_SUBMISSIONS) {
      insertDemo.run(
        item.title,
        item.github_url,
        item.summary,
        item.status,
        item.feedback,
        item.reviewed_at
      );
    }
  }

  return db;
}

module.exports = {
  createDatabase,
  DEMO_SUBMISSIONS,
};
