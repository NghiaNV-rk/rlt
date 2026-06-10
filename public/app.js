const $ = (id) => document.getElementById(id);

// ── Init ────────────────────────────────────────────────────────────────────

async function init() {
  // Default date = today
  $('date').value = new Date().toISOString().slice(0, 10);

  try {
    const { redmineUrl, users } = await api('/api/config');
    if (redmineUrl) $('url').value = redmineUrl;
    $('url-badge').textContent = redmineUrl || 'no URL';

    const sel = $('user');
    users.forEach(({ name, displayName }) => {
      const opt = document.createElement('option');
      opt.value = name;
      opt.textContent = displayName;
      sel.appendChild(opt);
    });
  } catch (e) {
    $('url-badge').textContent = 'config error';
  }
}

// ── User change → load activities ───────────────────────────────────────────

$('user').addEventListener('change', async () => {
  const userName = $('user').value;
  const actSel = $('activity');
  actSel.innerHTML = '<option value="">loading…</option>';
  actSel.disabled = true;

  if (!userName) {
    actSel.innerHTML = '<option value="">— select user first —</option>';
    actSel.disabled = false;
    return;
  }

  try {
    const url = encodeURIComponent($('url').value.trim());
    const activities = await api(`/api/activities?user=${encodeURIComponent(userName)}&url=${url}`);
    const DEFAULT_ACTIVITY_ID = 9;
    actSel.innerHTML = '<option value="">— none —</option>';
    const hasDefault = activities.some((a) => a.id === DEFAULT_ACTIVITY_ID);
    activities.forEach(({ id, name, is_default }) => {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = name;
      opt.selected = hasDefault ? id === DEFAULT_ACTIVITY_ID : is_default;
      actSel.appendChild(opt);
    });
  } catch (e) {
    actSel.innerHTML = '<option value="">failed to load</option>';
  }

  actSel.disabled = false;
});

// ── Custom fields ────────────────────────────────────────────────────────────

$('btn-add-cf').addEventListener('click', addCfRow);

function addCfRow(fieldId = '', fieldValue = '') {
  const list = $('cf-list');
  const row = document.createElement('div');
  row.className = 'cf-row';
  row.innerHTML = `
    <input type="number" min="1" placeholder="Field ID" value="${fieldId}" class="cf-id" />
    <input type="text"   placeholder="Value"    value="${fieldValue}"  class="cf-val" />
    <button type="button" class="btn-remove" title="Remove">✕</button>
  `;
  row.querySelector('.btn-remove').addEventListener('click', () => row.remove());
  list.appendChild(row);
  row.querySelector('.cf-id').focus();
}

function collectCustomFields() {
  return [...document.querySelectorAll('.cf-row')]
    .map((row) => ({
      id: parseInt(row.querySelector('.cf-id').value, 10),
      value: row.querySelector('.cf-val').value,
    }))
    .filter((cf) => !isNaN(cf.id) && cf.id > 0);
}

// ── Form submit ──────────────────────────────────────────────────────────────

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('btn-submit');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span>Logging…';

  const payload = {
    redmineUrl: $('url').value.trim(),
    user: $('user').value,
    issueId: parseInt($('issue').value, 10),
    hours: parseFloat($('hours').value),
    date: $('date').value,
    comment: $('comment').value.trim(),
    activityId: $('activity').value ? parseInt($('activity').value, 10) : undefined,
    customFields: collectCustomFields(),
  };

  try {
    const entry = await api('/api/logtime', { method: 'POST', body: payload });
    showSuccess(entry);
  } catch (e) {
    showError(e.message || 'Unknown error');
  }

  btn.disabled = false;
  btn.textContent = 'Log Time';
});

// ── Result display ───────────────────────────────────────────────────────────

function showSuccess(entry) {
  const result = $('result');
  result.className = 'card result-success';
  result.style.display = 'block';

  const cfs = (entry.custom_fields || [])
    .map((cf) => `<tr><td>CF: ${cf.name || '#' + cf.id}</td><td>${cf.value ?? '—'}</td></tr>`)
    .join('');

  result.innerHTML = `
    <p class="result-title">✓ Time entry created</p>
    <table class="result-table">
      <tr><td>Entry ID</td><td>${entry.id}</td></tr>
      <tr><td>Issue</td><td>#${entry.issue?.id}</td></tr>
      <tr><td>Hours</td><td>${entry.hours}</td></tr>
      <tr><td>Date</td><td>${entry.spent_on}</td></tr>
      <tr><td>Activity</td><td>${entry.activity?.name ?? '—'}</td></tr>
      <tr><td>Comment</td><td>${entry.comments || '—'}</td></tr>
      ${cfs}
    </table>
  `;
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showError(msg) {
  const result = $('result');
  result.className = 'card result-error';
  result.style.display = 'block';
  const text = typeof msg === 'object' ? JSON.stringify(msg, null, 2) : String(msg);
  result.innerHTML = `<p class="result-title">✗ Failed</p><pre class="error-msg">${escHtml(text)}</pre>`;
  result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function api(path, { method = 'GET', body } = {}) {
  const opts = {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    ...(body ? { body: JSON.stringify(body) } : {}),
  };
  const res = await fetch(path, opts);
  const data = await res.json();
  if (!res.ok) throw new Error(typeof data.error === 'object' ? JSON.stringify(data.error, null, 2) : String(data.error));
  return data;
}

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

init();
