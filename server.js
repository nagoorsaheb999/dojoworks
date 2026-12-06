const path = require('node:path');
const express = require('express');
const { createDatabase } = require('./db');
const { validateSubmissionPayload, validateReviewPayload } = require('./validation');

function createApp(options = {}) {
  const db = createDatabase(options.dbPath);
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));

  // 1. List submissions
  app.get('/api/submissions', (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const allowedStatuses = new Set(['Pending', 'Approved', 'Changes Requested']);

    let submissions;
    if (statusFilter && allowedStatuses.has(statusFilter)) {
      submissions = db
        .prepare('SELECT * FROM submissions WHERE status = ? ORDER BY id DESC')
        .all(statusFilter);
    } else {
      submissions = db.prepare('SELECT * FROM submissions ORDER BY id DESC').all();
    }

    const countsRows = db
      .prepare('SELECT status, COUNT(*) AS count FROM submissions GROUP BY status')
      .all();

    const counts = {
      all: 0,
      Pending: 0,
      Approved: 0,
      'Changes Requested': 0,
    };

    for (const row of countsRows) {
      counts[row.status] = row.count;
      counts.all += row.count;
    }

    res.json({ submissions, counts });
  });

  // 2. Create a new submission (always saved as Pending)
  app.post('/api/submissions', (req, res) => {
    const validation = validateSubmissionPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error,
        field: validation.field,
      });
    }

    const { title, githubUrl, summary } = validation.data;
    const result = db
      .prepare(
        `INSERT INTO submissions (title, github_url, summary, status, feedback)
         VALUES (?, ?, ?, 'Pending', '')`
      )
      .run(title, githubUrl, summary);

    const created = db
      .prepare('SELECT * FROM submissions WHERE id = ?')
      .get(result.lastInsertRowid);

    return res.status(201).json({ submission: created });
  });

  // 3. Review a submission (Approved or Changes Requested)
  app.patch('/api/submissions/:id/review', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid submission ID.' });
    }

    const existing = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'Submission not found.' });
    }

    const validation = validateReviewPayload(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        error: validation.error,
        field: validation.field,
      });
    }

    const { status, feedback } = validation.data;
    db.prepare(
      `UPDATE submissions
       SET status = ?, feedback = ?, reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(status, feedback, id);

    const updated = db.prepare('SELECT * FROM submissions WHERE id = ?').get(id);
    return res.json({ submission: updated });
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return { app, db };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  const { app, db } = createApp();

  const server = app.listen(port, () => {
    console.log(`Deliverable Tracker running at http://localhost:${port}`);
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createApp };
