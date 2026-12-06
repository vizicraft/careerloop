import { api, qs, escapeHtml, getMe, logout, setMsg, fmtDate } from '/js/app.js';
const authMsg = qs('#auth-msg');
const jobsBody = qs('#jobs-body');
const eventsBody = qs('#events-body');

function tagsFrom(str) {
  return str.split(',').map(s => s.trim()).filter(Boolean).slice(0, 12);
}

async function loadJobs() {
  const data = await api('/api/jobs?limit=100');
  jobsBody.innerHTML = data.items.length ? data.items.map(item => `
    <tr>
      <td>${escapeHtml(item.title)}</td>
      <td>${escapeHtml(item.company)}</td>
      <td>${escapeHtml(item.type)}</td>
      <td>${escapeHtml(item.location)}</td>
      <td><button class="btn small" data-del-job="${escapeHtml(item.id)}">Delete</button></td>
    </tr>`).join('') : '<tr><td colspan="5" class="muted">No jobs yet.</td></tr>';
}

async function loadEvents() {
  const data = await api('/api/events?limit=100');
  eventsBody.innerHTML = data.items.length ? data.items.map(item => `
    <tr>
      <td>${escapeHtml(item.title)}</td>
      <td>${escapeHtml(item.organizer)}</td>
      <td>${escapeHtml(fmtDate(item.starts_at))}</td>
      <td>${escapeHtml(item.mode)}</td>
      <td><button class="btn small" data-del-event="${escapeHtml(item.id)}">Delete</button></td>
    </tr>`).join('') : '<tr><td colspan="5" class="muted">No events yet.</td></tr>';
}

async function init() {
  const user = await getMe();
  if (!user) { location.href = '/login.html?next=/admin.html'; return; }
  if (user.role !== 'admin') {
    authMsg.style.display = 'block';
    authMsg.textContent = 'This account does not have admin access.';
    return;
  }
  authMsg.style.display = 'block';
  authMsg.textContent = `Signed in as ${user.email}.`;
  await Promise.all([loadJobs(), loadEvents()]);
}

qs('#logout-btn').addEventListener('click', logout);

qs('#job-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = qs('#job-msg'); setMsg(msg, '');
  try {
    await api('/api/jobs', { method: 'POST', body: JSON.stringify({
      title: qs('#job-title').value.trim(),
      company: qs('#job-company').value.trim(),
      location: qs('#job-location').value.trim(),
      type: qs('#job-type').value,
      work_mode: qs('#job-mode').value,
      apply_url: qs('#job-apply').value.trim(),
      tags: tagsFrom(qs('#job-tags').value),
      description: qs('#job-desc').value.trim(),
      is_active: true,
    })});
    e.target.reset();
    setMsg(msg, 'Job created.', 'ok');
    await loadJobs();
  } catch (err) { setMsg(msg, err.data?.issues?.[0]?.message || err.message); }
});

qs('#event-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = qs('#event-msg'); setMsg(msg, '');
  try {
    const starts = qs('#evt-start').value;
    const ends = qs('#evt-end').value;
    await api('/api/events', { method: 'POST', body: JSON.stringify({
      title: qs('#evt-title').value.trim(),
      organizer: qs('#evt-org').value.trim(),
      location: qs('#evt-location').value.trim(),
      mode: qs('#evt-mode').value,
      starts_at: starts ? new Date(starts).toISOString() : '',
      ends_at: ends ? new Date(ends).toISOString() : null,
      registration_url: qs('#evt-url').value.trim(),
      tags: tagsFrom(qs('#evt-tags').value),
      description: qs('#evt-desc').value.trim(),
      is_active: true,
    })});
    e.target.reset();
    setMsg(msg, 'Event created.', 'ok');
    await loadEvents();
  } catch (err) { setMsg(msg, err.data?.issues?.[0]?.message || err.message); }
});

document.addEventListener('click', async (e) => {
  const jobId = e.target?.dataset?.delJob;
  const eventId = e.target?.dataset?.delEvent;
  if (jobId) {
    if (!confirm('Delete this job?')) return;
    await api('/api/jobs/' + encodeURIComponent(jobId), { method: 'DELETE' });
    await loadJobs();
  }
  if (eventId) {
    if (!confirm('Delete this event?')) return;
    await api('/api/events/' + encodeURIComponent(eventId), { method: 'DELETE' });
    await loadEvents();
  }
});

init().catch(err => { authMsg.style.display = 'block'; authMsg.textContent = err.message || 'Failed to load admin.'; });
  
