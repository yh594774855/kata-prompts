// Forum column: password gate, lockout, CSRF, save/history/rollback, conflict.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const { default: worker } = await import('../worker/src/index.mjs');
function mkKV() { const m = new Map(); return { put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }), _m: m }; }
const salt = randomBytes(16);
const PW = 'test-pass-' + randomBytes(4).toString('hex');
const env = { FORUM: mkKV(), INBOX: mkKV(), FORUM_SESSION_KEY: randomBytes(32).toString('hex'), FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(PW, salt, 10000, 32, 'sha256').toString('base64')}` };
const O = 'https://prompts.5aos.com';
let ipn = 0;
const call = (path, { body, cookie, ip, headers = {} } = {}) => worker.fetch(new Request(O + '/api/forum' + path, {
  method: body ? 'POST' : 'GET',
  headers: { 'CF-Connecting-IP': ip || `10.1.0.${++ipn % 250}`, ...(body ? { 'Content-Type': 'application/json', 'X-Kata': '1', Origin: O } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
  body: body ? JSON.stringify(body) : undefined,
}), env);
let cookie;
test('no session -> nothing', async () => {
  for (const p of ['/docs', '/doc?slug=linuxdo-agent', '/history?slug=linuxdo-agent', '/me']) assert.equal((await call(p)).status, 401);
  assert.equal((await call('/docs', { cookie: '__Host-kf=9999999999.AAAAAAAAAAAAAAAAAAAAAA.forgedforgedforgedforgedforged' })).status, 401);
  assert.equal((await call('/save', { body: { slug: 'x1', title: 't', body: 'b', baseVersion: 1 } })).status, 401);
});
test('login: wrong password locks IP after 8, CSRF blocked', async () => {
  for (let i = 0; i < 8; i++) assert.equal((await call('/login', { body: { password: 'nope' + i }, ip: '203.0.113.7' })).status, 401);
  assert.equal((await call('/login', { body: { password: PW }, ip: '203.0.113.7' })).status, 429);
  assert.equal((await call('/login', { body: { password: PW }, headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call('/login', { body: { password: PW }, headers: { 'X-Kata': '' } })).status, 403);
  const r = await call('/login', { body: { password: PW } });
  assert.equal(r.status, 200);
  const sc = r.headers.get('Set-Cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/); assert.match(sc, /Secure/);
  cookie = sc.split(';')[0];
  assert.equal((await call('/me', { cookie })).status, 200);
});
test('create, save, conflict, history, rollback', async () => {
  assert.equal((await call('/create', { cookie, body: { slug: 'Bad Slug', title: 't' } })).status, 400);
  assert.equal((await call('/create', { cookie, body: { slug: 'demo', title: '示例', body: 'v1 <script>x</script>' } })).status, 201);
  assert.equal((await call('/create', { cookie, body: { slug: 'demo', title: '示例' } })).status, 409);
  let m = await (await call('/save', { cookie, body: { slug: 'demo', title: '示例', body: 'v2', baseVersion: 1 } })).json();
  assert.equal(m.version, 2);
  assert.equal((await call('/save', { cookie, body: { slug: 'demo', title: '示例', body: 'stale', baseVersion: 1 } })).status, 409);
  const h = await (await call('/history?slug=demo', { cookie })).json();
  assert.deepEqual(h.items.map((x) => x.version), [1]);
  m = await (await call('/rollback', { cookie, body: { slug: 'demo', version: 1, baseVersion: 2 } })).json();
  assert.equal(m.version, 3);
  const d = await (await call('/doc?slug=demo', { cookie })).json();
  assert.equal(d.body, 'v1 <script>x</script>');
  assert.equal(d.note, '回滚到 v1');
  const v2 = await (await call('/version?slug=demo&v=2', { cookie })).json();
  assert.equal(v2.body, 'v2');
  const list = await (await call('/docs', { cookie })).json();
  assert.equal(list.items.length, 1);
  assert.equal((await call('/doc?slug=demo', { cookie })).headers.get('Cache-Control'), 'no-store, private');
});
test('logout clears cookie; unconfigured deployment 404s', async () => {
  const r = await call('/logout', { cookie, body: {} });
  assert.match(r.headers.get('Set-Cookie'), /Max-Age=0/);
  const bare = await worker.fetch(new Request(O + '/api/forum/docs'), {});
  assert.equal(bare.status, 404);
});
