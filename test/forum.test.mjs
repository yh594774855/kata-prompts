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
test('v0.5 console fields: level/source/expires/supersedes/superseded_by editable, validated, listed with marks', async () => {
  const lr = await call('/login', { body: { password: PW } });
  const ck = lr.headers.get('Set-Cookie').split(';')[0];
  const j = async (p, body) => { const r = await call(p, { cookie: ck, body }); return { status: r.status, ...(await r.json()) }; };
  assert.equal((await j('/create', { slug: 'old-rule', title: '旧规则', body: '- 旧做法', space: 'shared' })).status, 201);
  let m = await j('/create', { slug: 'new-rule', title: '新规则', body: '- 新做法', space: 'shared', level: 'confirmed', source: '复盘 <script>alert(1)</script>', supersedes: ['old-rule'] });
  assert.equal(m.status, 201); assert.equal(m.level, 'confirmed'); assert.deepEqual(m.supersedes, ['old-rule']);
  let old = await (await call('/doc?slug=old-rule', { cookie: ck })).json();
  assert.equal(old.superseded_by, 'new-rule'); assert.equal(old.level, 'unverified');
  const list = (await (await call('/docs', { cookie: ck })).json()).items;
  const bySlug = Object.fromEntries(list.map((x) => [x.slug, x]));
  assert.equal(bySlug['old-rule'].superseded_by, 'new-rule');
  assert.equal(bySlug['new-rule'].source, '复盘 <script>alert(1)</script>'); // stored as text; the page renders it with textContent
  assert.equal(bySlug['new-rule'].level, 'confirmed');
  // validation
  const base = (await (await call('/doc?slug=new-rule', { cookie: ck })).json()).version;
  const save = (extra) => j('/save', { slug: 'new-rule', title: '新规则', body: '- 新做法', baseVersion: base, ...extra });
  assert.equal((await save({ level: 'gold' })).error, 'bad_level');
  assert.equal((await save({ source: 'x'.repeat(301) })).error, 'bad_source');
  assert.equal((await save({ source: 'a\nb' })).error, 'bad_source');
  assert.equal((await save({ source: 'ghp_' + 'A'.repeat(36) })).error, 'looks_like_secret');
  assert.equal((await save({ expires: '明天' })).error, 'bad_expires');
  assert.equal((await save({ supersedes: ['new-rule'] })).error, 'bad_supersedes');
  assert.equal((await save({ supersedes: ['a', 'b', 'c', 'd', 'e', 'f'] })).error, 'bad_supersedes');
  assert.equal((await save({ supersedes: ['no-such-doc'] })).error, 'supersedes_not_found');
  assert.equal((await save({ superseded_by: 'new-rule' })).error, 'bad_superseded_by');
  assert.equal((await save({ superseded_by: 'no-such-doc' })).error, 'superseded_by_not_found');
  assert.equal((await save({ superseded_by: '<b>' })).error, 'bad_superseded_by');
  // a report past its 14 days and an expired doc are marked stale in the list
  m = await save({ level: 'report', expires: '2021-01-01', source: '' });
  assert.equal(m.status, 200); assert.equal(m.level, 'report'); assert.equal(m.stale, true); assert.equal(m.source, undefined);
  m = await j('/save', { slug: 'new-rule', title: '新规则', body: '- 新做法', baseVersion: m.version, expires: '' });
  assert.equal(m.expires, undefined); assert.equal(m.stale, undefined);
  // restoring a superseded doc: clear superseded_by
  old = await (await call('/doc?slug=old-rule', { cookie: ck })).json();
  m = await j('/save', { slug: 'old-rule', title: old.title, body: old.body, baseVersion: old.version, superseded_by: '' });
  assert.equal(m.status, 200); assert.equal(m.superseded_by, undefined);
  // fields left out keep their values (rollback/plain edit does not wipe them)
  const nv = (await (await call('/doc?slug=new-rule', { cookie: ck })).json()).version;
  m = await j('/save', { slug: 'new-rule', title: '新规则 2', body: '- 新做法', baseVersion: nv });
  assert.equal(m.level, 'report'); assert.deepEqual(m.supersedes, ['old-rule']);
  // CSRF still enforced on the new fields
  assert.equal((await call('/save', { cookie: ck, body: { slug: 'new-rule', title: 't', body: 'b', baseVersion: m.version, level: 'confirmed' }, headers: { Origin: 'https://evil.example' } })).status, 403);
});
