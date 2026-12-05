/**
 * Lightweight security smoke checks against a running local instance.
 * Usage: node server/src/index.js (in another terminal) then node security/smoke-check.js
 */
const base = process.env.BASE_URL || 'http://127.0.0.1:3000';

async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    console.error(`FAIL  ${name}`);
    console.error('      ' + e.message);
    process.exitCode = 1;
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg); }

await check('health endpoint responds', async () => {
  const res = await fetch(base + '/api/health');
  assert(res.status === 200, `expected 200 got ${res.status}`);
});

await check('security headers present', async () => {
  const res = await fetch(base + '/');
  const csp = res.headers.get('content-security-policy') || '';
  assert(csp.includes("default-src"), 'missing CSP');
  assert(res.headers.get('x-content-type-options') === 'nosniff', 'missing x-content-type-options');
  assert(res.headers.get('referrer-policy'), 'missing referrer-policy');
});

await check('auth rejects bad payload', async () => {
  const res = await fetch(base + '/api/auth/register', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({email:'bad',password:'x'}) });
  assert(res.status === 400, `expected 400 got ${res.status}`);
});

await check('admin route requires auth', async () => {
  const res = await fetch(base + '/api/jobs', { method:'POST', headers:{'content-type':'application/json'}, body: JSON.stringify({}) });
  assert(res.status === 401 || res.status === 400, `expected 401/400 got ${res.status}`);
});

await check('unknown api returns 404 json', async () => {
  const res = await fetch(base + '/api/nope');
  assert(res.status === 404, `expected 404 got ${res.status}`);
});

await check('interview redirect works', async () => {
  const res = await fetch(base + '/interview', { redirect: 'manual' });
  assert(res.status === 302, `expected 302 got ${res.status}`);
  assert((res.headers.get('location') || '').includes('interview.careerloop.co.in'), 'wrong redirect target');
});

console.log('Done.');
