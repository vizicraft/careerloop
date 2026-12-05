import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'careerloop-test-'));
process.env.NODE_ENV = 'test';
process.env.DATABASE_PATH = path.join(tmp, 'test.db');
process.env.JWT_SECRET = 'test-secret-that-is-long-enough-32-chars';
process.env.ADMIN_EMAIL = 'admin@example.com';
process.env.ADMIN_PASSWORD = 'TestPass!12345';
process.env.COOKIE_SECURE = 'false';

const { app } = await import('../src/index.js');

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

async function req(base, p, opts = {}) {
  const res = await fetch(base + p, { ...opts, headers: { 'content-type': 'application/json', ...(opts.headers || {}) } });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { res, data };
}

test('health works', async () => {
  const { server, base } = await listen(app);
  try {
    const { res, data } = await req(base, '/api/health');
    assert.equal(res.status, 200);
    assert.equal(data.ok, true);
  } finally { server.close(); }
});

test('register/login/me/logout flow', async () => {
  const { server, base } = await listen(app);
  try {
    const r1 = await req(base, '/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Test User', email: 'test@example.com', password: 'password123' }) });
    assert.equal(r1.res.status, 201);
    assert.equal(r1.data.user.email, 'test@example.com');
    const cookie = r1.res.headers.get('set-cookie');
    assert.ok(cookie && cookie.includes('cl_session='));

    const r2 = await req(base, '/api/auth/me', { headers: { cookie } });
    assert.equal(r2.res.status, 200);
    assert.equal(r2.data.user.email, 'test@example.com');

    const r3 = await req(base, '/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'test@example.com', password: 'wrongpass' }) });
    assert.equal(r3.res.status, 401);

    const r4 = await req(base, '/api/auth/logout', { method: 'POST', headers: { cookie } });
    assert.equal(r4.res.status, 200);
  } finally { server.close(); }
});

test('jobs/events public list and admin create', async () => {
  const { server, base } = await listen(app);
  try {
    const login = await req(base, '/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'TestPass!12345' }) });
    assert.equal(login.res.status, 200);
    const cookie = login.res.headers.get('set-cookie');
    assert.ok(cookie);

    const createJob = await req(base, '/api/jobs', { method: 'POST', headers: { cookie }, body: JSON.stringify({ title: 'Dev', company: 'Acme', location: 'Remote', type: 'job', work_mode: 'remote', description: 'Build things for users.', apply_url: 'https://example.com/apply', tags: ['js'], is_active: true }) });
    assert.equal(createJob.res.status, 201);
    const jobId = createJob.data.item.id;

    const listJobs = await req(base, '/api/jobs');
    assert.equal(listJobs.res.status, 200);
    assert.ok(listJobs.data.total >= 1);

    const createEvent = await req(base, '/api/events', { method: 'POST', headers: { cookie }, body: JSON.stringify({ title: 'Workshop', organizer: 'CL', location: 'Online', mode: 'online', starts_at: new Date().toISOString(), ends_at: null, description: 'Learn practical skills.', registration_url: 'https://example.com/event', tags: ['workshop'], is_active: true }) });
    assert.equal(createEvent.res.status, 201);

    const listEvents = await req(base, '/api/events');
    assert.equal(listEvents.res.status, 200);
    assert.ok(listEvents.data.total >= 1);

    // non-admin cannot create
    const reg = await req(base, '/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'U2', email: 'u2@example.com', password: 'password123' }) });
    const cookie2 = reg.res.headers.get('set-cookie');
    const forbidden = await req(base, '/api/jobs', { method: 'POST', headers: { cookie: cookie2 }, body: JSON.stringify({ title: 'X', company: 'Y', location: 'Z', type: 'job', work_mode: 'remote', description: 'Desc long enough', apply_url: 'https://example.com', tags: [], is_active: true }) });
    assert.equal(forbidden.res.status, 403);

    // cleanup
    await req(base, `/api/jobs/${jobId}`, { method: 'DELETE', headers: { cookie } });
  } finally { server.close(); }
});

test('rejects invalid input', async () => {
  const { server, base } = await listen(app);
  try {
    const bad = await req(base, '/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'A', email: 'nope', password: 'short' }) });
    assert.equal(bad.res.status, 400);
  } finally { server.close(); }
});

test('blocks javascript: URLs and bad origin', async () => {
  const { server, base } = await listen(app);
  try {
    const login = await req(base, '/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'admin@example.com', password: 'TestPass!12345' }) });
    const cookie = login.res.headers.get('set-cookie');
    const badUrl = await req(base, '/api/jobs', { method: 'POST', headers: { cookie }, body: JSON.stringify({ title: 'Dev', company: 'Acme', location: 'Remote', type: 'job', work_mode: 'remote', description: 'Build things for users.', apply_url: 'javascript:alert(1)', tags: ['js'], is_active: true }) });
    assert.equal(badUrl.res.status, 400);

    const badOrigin = await req(base, '/api/auth/logout', { method: 'POST', headers: { cookie, origin: 'https://evil.example' } });
    assert.equal(badOrigin.res.status, 403);
  } finally { server.close(); }
});
