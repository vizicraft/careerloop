import { api, qs, escapeHtml, getParam, getMe } from '/js/app.js';
const list = qs('#list');
const empty = qs('#empty');
const status = qs('#status');
const q = qs('#q');
const type = qs('#type');
q.value = getParam('q');
type.value = getParam('type') === 'internship' ? 'internship' : (getParam('type') === 'job' ? 'job' : '');

async function load() {
  status.textContent = 'Loading opportunities...';
  list.innerHTML = '';
  empty.style.display = 'none';
  const params = new URLSearchParams();
  if (q.value.trim()) params.set('q', q.value.trim());
  if (type.value) params.set('type', type.value);
  const data = await api('/api/jobs?' + params.toString());
  status.textContent = `${data.total} opportunit${data.total === 1 ? 'y' : 'ies'}`;
  if (!data.items.length) { empty.style.display = 'block'; return; }
  list.innerHTML = data.items.map(item => `
    <article class="card">
      <div class="meta">
        <span class="tag accent">${item.type === 'internship' ? 'Internship' : 'Job'}</span>
        <span class="tag">${escapeHtml(item.work_mode)}</span>
      </div>
      <h3>${escapeHtml(item.title)}</h3>
      <p><strong style="color:#fff">${escapeHtml(item.company)}</strong> · ${escapeHtml(item.location)}</p>
      <p>${escapeHtml(item.description).slice(0, 180)}${item.description.length > 180 ? '…' : ''}</p>
      <div class="meta">${(item.tags||[]).slice(0,4).map(t => `<span class="tag">${escapeHtml(t)}</span>`).join('')}</div>
      <div class="actions">
        <a class="btn primary small" href="${escapeHtml(item.apply_url)}" target="_blank" rel="noopener noreferrer">View / Apply</a>
      </div>
    </article>`).join('');
}

qs('#search-btn').addEventListener('click', load);
q.addEventListener('keydown', (e) => { if (e.key === 'Enter') load(); });
getMe().then(user => {
  const a = qs('#auth-link');
  if (user) { a.textContent = user.role === 'admin' ? 'Admin' : 'Account'; a.href = user.role === 'admin' ? '/admin.html' : '/jobs.html'; }
});
load().catch(err => { status.textContent = 'Could not load opportunities.'; console.error(err); });
  
