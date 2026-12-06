const VALID_SEGMENT = /^[A-Za-z0-9_.-]+$/;
const ALLOWED_REVIEW_STATUSES = new Set(['Approved', 'Changes Requested']);

function validateGitHubUrl(rawUrl) {
  if (typeof rawUrl !== 'string') {
    return { valid: false, error: 'GitHub repository URL is required.' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'GitHub repository URL is required.' };
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, error: 'Enter a valid URL (e.g. https://github.com/org/repo).' };
  }

  if (parsed.protocol !== 'https:') {
    return { valid: false, error: 'GitHub URL must use https://.' };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== 'github.com' && hostname !== 'www.github.com') {
    return { valid: false, error: 'URL must point to github.com.' };
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  if (segments.length < 2) {
    return {
      valid: false,
      error: 'GitHub URL must include both owner and repository (e.g. https://github.com/org/repo).',
    };
  }

  const [owner, repo] = segments;
  if (!VALID_SEGMENT.test(owner) || !VALID_SEGMENT.test(repo) || owner === '.' || owner === '..' || repo === '.' || repo === '..') {
    return { valid: false, error: 'GitHub URL contains an invalid owner or repository name.' };
  }

  return { valid: true, value: trimmed };
}

function validateSubmissionPayload(body) {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
  const urlResult = validateGitHubUrl(body?.githubUrl);

  if (!title) {
    return { valid: false, field: 'title', error: 'Project title is required.' };
  }
  if (title.length > 120) {
    return { valid: false, field: 'title', error: 'Project title must be 120 characters or fewer.' };
  }
  if (!urlResult.valid) {
    return { valid: false, field: 'githubUrl', error: urlResult.error };
  }
  if (!summary) {
    return { valid: false, field: 'summary', error: 'Short summary is required.' };
  }
  if (summary.length > 1000) {
    return { valid: false, field: 'summary', error: 'Short summary must be 1000 characters or fewer.' };
  }

  return {
    valid: true,
    data: {
      title,
      githubUrl: urlResult.value,
      summary,
    },
  };
}

function validateReviewPayload(body) {
  const status = typeof body?.status === 'string' ? body.status.trim() : '';
  const feedback = typeof body?.feedback === 'string' ? body.feedback.trim() : '';

  if (!ALLOWED_REVIEW_STATUSES.has(status)) {
    return {
      valid: false,
      field: 'status',
      error: 'Status must be either "Approved" or "Changes Requested".',
    };
  }

  if (status === 'Changes Requested' && !feedback) {
    return {
      valid: false,
      field: 'feedback',
      error: 'Feedback comment is required when requesting changes.',
    };
  }

  if (feedback.length > 1000) {
    return {
      valid: false,
      field: 'feedback',
      error: 'Feedback comment must be 1000 characters or fewer.',
    };
  }

  return {
    valid: true,
    data: { status, feedback },
  };
}

module.exports = {
  validateGitHubUrl,
  validateSubmissionPayload,
  validateReviewPayload,
};
