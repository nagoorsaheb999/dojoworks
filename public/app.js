const state = {
  activeScreen: 'developer',
  statusFilter: '',
  submissions: [],
  counts: { all: 0, Pending: 0, Approved: 0, 'Changes Requested': 0 },
};

const DEMO_SAMPLES = [
  {
    title: 'Webhook Retry Queue',
    githubUrl: 'https://github.com/acme-remote/webhook-retry-queue',
    summary:
      'Implements exponential backoff retries with dead-letter logging for failed outbound webhooks.',
  },
  {
    title: 'RBAC Policy Editor UI',
    githubUrl: 'https://github.com/acme-remote/rbac-policy-editor',
    summary:
      'Adds role permission matrix and server-side validation for organization admin roles.',
  },
];
let demoIndex = 0;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function badgeClass(status) {
  if (status === 'Approved') return 'badge badge-approved';
  if (status === 'Changes Requested') return 'badge badge-changes';
  return 'badge badge-pending';
}

function showFormFeedback(message, type) {
  const box = document.getElementById('form-feedback');
  box.textContent = message;
  box.className = `alert ${type === 'error' ? 'alert-error' : 'alert-success'}`;
  box.hidden = false;
}

function hideFormFeedback() {
  const box = document.getElementById('form-feedback');
  box.hidden = true;
  box.textContent = '';
}

function switchScreen(screenName) {
  state.activeScreen = screenName;
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    const active = btn.dataset.screen === screenName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  const devScreen = document.getElementById('developer-screen');
  const revScreen = document.getElementById('reviewer-screen');
  devScreen.hidden = screenName !== 'developer';
  revScreen.hidden = screenName !== 'reviewer';
  devScreen.classList.toggle('is-active', screenName === 'developer');
  revScreen.classList.toggle('is-active', screenName === 'reviewer');
}

async function fetchSubmissions() {
  const res = await fetch('/api/submissions');
  if (!res.ok) {
    throw new Error('Failed to load submissions.');
  }
  const data = await res.json();
  state.submissions = data.submissions || [];
  state.counts = data.counts || state.counts;
  renderCounts();
  renderDeveloperList();
  renderReviewerList();
}

function renderCounts() {
  document.getElementById('pending-badge').textContent = state.counts.Pending ?? 0;
  document.querySelectorAll('[data-count]').forEach((el) => {
    const key = el.dataset.count;
    el.textContent = state.counts[key] ?? 0;
  });
}

function renderSubmissionHeader(item) {
  return `
    <div class="submission-top">
      <h3 class="submission-title">${escapeHtml(item.title)}</h3>
      <span class="${badgeClass(item.status)}">${escapeHtml(item.status)}</span>
    </div>
    <a class="repo-link" href="${escapeHtml(item.github_url)}" target="_blank" rel="noopener noreferrer">
      ${escapeHtml(item.github_url)}
    </a>
    <p class="submission-summary">${escapeHtml(item.summary)}</p>
    <div class="submission-meta">
      <span>ID #${item.id}</span>
      <span>Submitted: ${escapeHtml(item.created_at)}</span>
      ${item.reviewed_at ? `<span>Reviewed: ${escapeHtml(item.reviewed_at)}</span>` : ''}
    </div>
    ${
      item.feedback
        ? `<div class="feedback-box">
             <strong>Reviewer Feedback</strong>
             <span>${escapeHtml(item.feedback)}</span>
           </div>`
        : ''
    }
  `;
}

function renderDeveloperList() {
  const container = document.getElementById('developer-list');
  if (state.submissions.length === 0) {
    container.innerHTML = `<div class="empty-state">No submissions yet. Submit your first deliverable on the left.</div>`;
    return;
  }

  container.innerHTML = state.submissions
    .map((item) => `<article class="submission-item">${renderSubmissionHeader(item)}</article>`)
    .join('');
}

function renderReviewerList() {
  const container = document.getElementById('reviewer-list');
  const filtered = state.statusFilter
    ? state.submissions.filter((item) => item.status === state.statusFilter)
    : state.submissions;

  if (filtered.length === 0) {
    container.innerHTML = `<div class="empty-state">No submissions match the selected filter.</div>`;
    return;
  }

  container.innerHTML = filtered
    .map((item) => {
      const defaultDecision =
        item.status === 'Changes Requested' ? 'Changes Requested' : 'Approved';
      return `
        <article class="submission-item" data-id="${item.id}">
          ${renderSubmissionHeader(item)}
          <form class="review-controls" data-review-id="${item.id}" novalidate>
            <div class="review-row">
              <div>
                <label class="hint" for="status-${item.id}">Decision</label>
                <select id="status-${item.id}" name="status">
                  <option value="Approved" ${defaultDecision === 'Approved' ? 'selected' : ''}>
                    Approved
                  </option>
                  <option value="Changes Requested" ${
                    defaultDecision === 'Changes Requested' ? 'selected' : ''
                  }>
                    Changes Requested
                  </option>
                </select>
              </div>
              <div>
                <label class="hint" for="feedback-${item.id}">
                  Feedback Comment (required for Changes Requested)
                </label>
                <textarea
                  id="feedback-${item.id}"
                  name="feedback"
                  rows="2"
                  maxlength="1000"
                  placeholder="Add review notes or requested changes..."
                >${escapeHtml(item.feedback || '')}</textarea>
              </div>
            </div>
            <div class="alert alert-error" data-review-error="${item.id}" hidden></div>
            <div class="review-actions">
              <span class="hint">Saves to SQLite immediately</span>
              <button type="submit" class="btn btn-primary btn-sm">Save Review</button>
            </div>
          </form>
        </article>
      `;
    })
    .join('');
}

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    switchScreen(btn.dataset.screen);
  });
});

document.querySelectorAll('.filter-btn').forEach((btn) => {
  btn.addEventListener('click', async () => {
    state.statusFilter = btn.dataset.status;
    document.querySelectorAll('.filter-btn').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    await fetchSubmissions();
  });
});

document.getElementById('fill-demo-btn').addEventListener('click', () => {
  const sample = DEMO_SAMPLES[demoIndex % DEMO_SAMPLES.length];
  demoIndex += 1;
  document.getElementById('title').value = sample.title;
  document.getElementById('githubUrl').value = sample.githubUrl;
  document.getElementById('summary').value = sample.summary;
  hideFormFeedback();
});

document.getElementById('dev-refresh-btn').addEventListener('click', () => {
  fetchSubmissions().catch((err) => showFormFeedback(err.message, 'error'));
});

document.getElementById('submission-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  hideFormFeedback();

  const submitBtn = document.getElementById('submit-btn');
  const title = document.getElementById('title').value;
  const githubUrl = document.getElementById('githubUrl').value;
  const summary = document.getElementById('summary').value;

  submitBtn.disabled = true;
  try {
    const res = await fetch('/api/submissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, githubUrl, summary }),
    });
    const data = await res.json();

    if (!res.ok) {
      showFormFeedback(data.error || 'Submission failed.', 'error');
      return;
    }

    event.target.reset();
    showFormFeedback(
      `Saved "${data.submission.title}" as ${data.submission.status}.`,
      'success'
    );
    await fetchSubmissions();
  } catch {
    showFormFeedback('Network error while submitting deliverable.', 'error');
  } finally {
    submitBtn.disabled = false;
  }
});

document.getElementById('reviewer-list').addEventListener('submit', async (event) => {
  const form = event.target.closest('form[data-review-id]');
  if (!form) return;

  event.preventDefault();
  const id = form.dataset.reviewId;
  const errorBox = form.querySelector(`[data-review-error="${id}"]`);
  const submitBtn = form.querySelector('button[type="submit"]');
  errorBox.hidden = true;
  errorBox.textContent = '';

  const status = form.querySelector('select[name="status"]').value;
  const feedback = form.querySelector('textarea[name="feedback"]').value;

  submitBtn.disabled = true;
  try {
    const res = await fetch(`/api/submissions/${id}/review`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, feedback }),
    });
    const data = await res.json();

    if (!res.ok) {
      errorBox.textContent = data.error || 'Could not save review.';
      errorBox.hidden = false;
      return;
    }

    await fetchSubmissions();
  } catch {
    errorBox.textContent = 'Network error while saving review.';
    errorBox.hidden = false;
  } finally {
    submitBtn.disabled = false;
  }
});

fetchSubmissions().catch((err) => {
  showFormFeedback(err.message, 'error');
});
