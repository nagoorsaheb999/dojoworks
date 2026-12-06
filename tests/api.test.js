const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const { createApp } = require('../server');

function startServer(dbPath) {
  const { app, db } = createApp({ dbPath });
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              db.close();
              done();
            });
          }),
      });
    });
  });
}

test('Submission, validation, review outcomes, and persistence across server restart', async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'deliverable-tracker-'));
  const dbPath = path.join(tempDir, 'test.db');

  let instance = await startServer(dbPath);
  let createdId;

  try {
    // 1. Seeded demo data is present on first boot
    const initialRes = await fetch(`${instance.baseUrl}/api/submissions`);
    assert.equal(initialRes.status, 200);
    const initialBody = await initialRes.json();
    assert.equal(initialBody.submissions.length, 3);

    // 2. Reject invalid GitHub URLs
    for (const badUrl of [
      'not-a-url',
      'https://gitlab.com/acme/repo',
      'http://github.com/acme/repo',
      'https://github.com/only-owner',
    ]) {
      const badRes = await fetch(`${instance.baseUrl}/api/submissions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Invalid URL Test',
          githubUrl: badUrl,
          summary: 'Should be rejected by server validation.',
        }),
      });
      assert.equal(badRes.status, 400, `Expected 400 for ${badUrl}`);
      const badBody = await badRes.json();
      assert.equal(badBody.field, 'githubUrl');
    }

    // 3. Create valid submission -> saved as Pending
    const createRes = await fetch(`${instance.baseUrl}/api/submissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Rate Limiter Middleware',
        githubUrl: 'https://github.com/acme-remote/rate-limiter',
        summary: 'Token bucket rate limiter with Redis-backed counters.',
      }),
    });
    assert.equal(createRes.status, 201);
    const createBody = await createRes.json();
    assert.equal(createBody.submission.status, 'Pending');
    assert.equal(createBody.submission.feedback, '');
    createdId = createBody.submission.id;

    // 4. Require feedback when requesting changes
    const missingFeedbackRes = await fetch(
      `${instance.baseUrl}/api/submissions/${createdId}/review`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Changes Requested',
          feedback: '   ',
        }),
      }
    );
    assert.equal(missingFeedbackRes.status, 400);
    const missingFeedbackBody = await missingFeedbackRes.json();
    assert.match(missingFeedbackBody.error, /Feedback comment is required/i);

    // 5. Save Changes Requested with feedback
    const changesRes = await fetch(
      `${instance.baseUrl}/api/submissions/${createdId}/review`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Changes Requested',
          feedback: 'Add burst limit configuration to README.',
        }),
      }
    );
    assert.equal(changesRes.status, 200);
    const changesBody = await changesRes.json();
    assert.equal(changesBody.submission.status, 'Changes Requested');
    assert.equal(
      changesBody.submission.feedback,
      'Add burst limit configuration to README.'
    );

    // 6. Save an approval
    const approveRes = await fetch(
      `${instance.baseUrl}/api/submissions/${createdId}/review`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: 'Approved',
          feedback: 'Documentation updated; ready to merge.',
        }),
      }
    );
    assert.equal(approveRes.status, 200);
    const approveBody = await approveRes.json();
    assert.equal(approveBody.submission.status, 'Approved');
    assert.ok(approveBody.submission.reviewed_at);
  } finally {
    await instance.close();
  }

  // 7. Restart server on the same SQLite file and verify persistence
  instance = await startServer(dbPath);
  try {
    const afterRestartRes = await fetch(`${instance.baseUrl}/api/submissions`);
    assert.equal(afterRestartRes.status, 200);
    const afterRestartBody = await afterRestartRes.json();
    assert.equal(afterRestartBody.submissions.length, 4);

    const persisted = afterRestartBody.submissions.find((s) => s.id === createdId);
    assert.ok(persisted, 'Created submission should persist after server restart');
    assert.equal(persisted.title, 'Rate Limiter Middleware');
    assert.equal(persisted.status, 'Approved');
    assert.equal(persisted.feedback, 'Documentation updated; ready to merge.');
  } finally {
    await instance.close();
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
