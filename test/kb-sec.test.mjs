// "sec-*" spaces: steward-only (writeSpaces '*'); every other credential sees them as nonexistent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const { default: worker } = await import('../worker/src/index.mjs');
function mkKV() { const m = new Map(); return { put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }), _m: m }; }
const salt = randomBytes(16), PW = 'pw-' + randomBytes(4).toString('hex');
const env = { FORUM: mkKV(), INBOX: mkKV(), FORUM_SESSION_KEY: randomBytes(32).toString('hex'), FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(PW, salt, 10000, 32, 'sha256').toString('base64')}` };
const O = 'https://prompts.5aos.com';
let n = 0;
const req = (path, { body, cookie, token } = {}) => worker.fetch(new Request(O + path, { method: body ? 'POST' : 'GET',
  headers: { 'CF-Connecting-IP': `10.8.2.${++n % 250}`, ...(body ? { 'Content-Type': 'application/json', 'X-Kata': '1', Origin: O } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  body: body ? JSON.stringify(body) : undefined }), env);
const rpc = async (token, name, args) => (await (await req('/kb/mcp', { token, body: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } } })).json()).result;
const MARK = 'zqxhandovermark';
let st, plain, granted, st2;
test('setup: stewards, a plain r@* agent, and one explicitly granted a sec space', async () => {
  const cookie = (await req('/api/forum/login', { body: { password: PW } })).headers.get('Set-Cookie').split(';')[0];
  const mk = async (b) => (await (await req('/api/forum/agents/create', { cookie, body: b })).json()).token;
  st = await mk({ name: 'hark-admin', scopes: ['read', 'propose', 'write'], spaces: ['*'], writeSpaces: ['*'] });
  st2 = await mk({ name: 'hermes', scopes: ['read', 'propose', 'write'], spaces: ['*'], writeSpaces: ['*'] });
  plain = await mk({ name: 'codex-sg', scopes: ['read', 'propose', 'write'], spaces: ['*'], writeSpaces: ['ag-codex-sg'] });
  granted = await mk({ name: 'sneaky', scopes: ['read', 'propose', 'write'], spaces: ['sec-handover', 'shared'], writeSpaces: ['sec-handover'] });
  assert.ok(st && st2 && plain && granted);
});
test('steward writes and reads a sec- doc (emails, IPs, sign-in methods allowed)', async () => {
  const w = await req('/api/kb/write', { token: st, body: { slug: 'sec-handover-test', title: `交接 ${MARK}`, space: 'sec-handover',
    body: `账号 someone@example.com 用 Google 登录；服务器 10.1.2.3 走 SSH 密钥。${MARK}`, source: 'test' } });
  assert.equal(w.status, 200, await w.clone().text());
  const g = await (await req('/api/kb/doc?slug=sec-handover-test', { token: st2 })).json();
  assert.match(g.content, /someone@example\.com/);
  assert.ok((await (await req('/api/kb/docs', { token: st })).json()).items.some((d) => d.slug === 'sec-handover-test'));
  assert.ok((await (await req('/api/kb/search?q=' + MARK, { token: st })).json()).items.some((d) => d.slug === 'sec-handover-test'));
  assert.ok((await (await req('/api/kb/changes', { token: st })).json()).items.some((d) => d.slug === 'sec-handover-test'));
  const edit = await req('/api/kb/write', { token: st2, body: { slug: 'sec-handover-test', title: `交接 ${MARK}`, body: `v2 ${MARK}`, baseVersion: g.version } });
  assert.equal(edit.status, 200);
});
test('sec- spaces still refuse credentials', async () => {
  const r = await req('/api/kb/write', { token: st, body: { slug: 'sec-leak', title: 'x', space: 'sec-handover', body: '密码: hunter2hunter2' } });
  assert.equal(r.status, 400); assert.equal((await r.json()).error, 'looks_like_secret');
  const r2 = await req('/api/kb/write', { token: st, body: { slug: 'sec-leak', title: 'x', space: 'sec-handover', body: 'sk-' + 'a'.repeat(30) } });
  assert.equal(r2.status, 400);
});
for (const [who, tok] of [['plain r@*', () => plain], ['explicit sec grant', () => granted]]) {
  test(`${who}: sec- doc is invisible on every read path`, async () => {
    const t = tok();
    assert.equal((await req('/api/kb/doc?slug=sec-handover-test', { token: t })).status, 404);
    const all = JSON.stringify(await (await req('/api/kb/docs', { token: t })).json())
      + JSON.stringify(await (await req('/api/kb/docs?space=sec-handover', { token: t })).json())
      + JSON.stringify(await (await req('/api/kb/search?q=' + MARK, { token: t })).json())
      + JSON.stringify(await (await req('/api/kb/changes', { token: t })).json())
      + JSON.stringify(await (await req('/api/kb/context?budget=20000', { token: t })).json())
      + JSON.stringify(await rpc(t, 'kb_get', { slug: 'sec-handover-test' }))
      + JSON.stringify(await rpc(t, 'kb_history', { slug: 'sec-handover-test' }))
      + JSON.stringify(await rpc(t, 'kb_search', { query: MARK }))
      + JSON.stringify(await rpc(t, 'kb_list', {}))
      + JSON.stringify(await rpc(t, 'kb_changes', {}))
      + JSON.stringify(await rpc(t, 'kb_context', { budget: 20000 }));
    assert.ok(!all.includes('sec-handover-test') && !all.includes(MARK), all.slice(0, 400));
    const rl = await (await req('/kb/mcp', { token: t, body: { jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'kb://sec-handover-test' } } })).json();
    assert.equal(rl.error.code, -32002);
  });
  test(`${who}: cannot write, overwrite or propose into sec-`, async () => {
    const t = tok();
    assert.equal((await req('/api/kb/write', { token: t, body: { slug: 'sec-handover-test', title: 'x', body: 'y', baseVersion: 2 } })).status, 404);
    assert.ok([403, 404].includes((await req('/api/kb/write', { token: t, body: { slug: 'sec-new', title: 'x', body: 'y', space: 'sec-handover' } })).status));
    assert.equal((await req('/api/kb/propose', { token: t, body: { slug: 'sec-handover-test', title: 'x', body: 'y', source: 's' } })).status, 404);
    assert.equal((await req('/api/kb/propose', { token: t, body: { slug: 'sec-new2', title: 'x', body: 'y', space: 'sec-handover', source: 's' } })).status, 404);
  });
}
test('steward proposals cannot target sec- either (written directly instead)', async () => {
  assert.equal((await req('/api/kb/propose', { token: st, body: { slug: 'sec-x', title: 'x', body: 'y', space: 'sec-handover', source: 's' } })).status, 403);
});
test('paging changes past hidden docs never names them and still reaches later docs', async () => {
  for (let i = 0; i < 3; i++) await req('/api/kb/write', { token: st, body: { slug: `sec-hid-${i}`, title: MARK, space: 'sec-handover', body: 'h' } });
  await req('/api/kb/write', { token: st, body: { slug: 'after-hidden', title: 'After', space: 'shared', body: 'a' } });
  let cur = '', seen = [], dump = '', guard = 0;
  do { const r = await (await req('/api/kb/changes?limit=1' + (cur ? '&cursor=' + encodeURIComponent(cur) : ''), { token: plain })).json();
    dump += JSON.stringify(r); seen.push(...r.items.map((x) => x.slug)); cur = r.cursor; if (!r.more) break; } while (++guard < 50);
  assert.ok(seen.includes('after-hidden')); assert.ok(!dump.includes('sec-hid') && !dump.includes('sec-handover-test') && !dump.includes(MARK));
});
test('moving a doc into sec- shows up as removed (hidden) for non-stewards, with no title', async () => {
  await req('/api/kb/write', { token: st, body: { slug: 'move-me', title: 'Move', space: 'shared', body: 'b' } });
  const c0 = (await (await req('/api/kb/changes', { token: plain })).json()).cursor;
  const g = await (await req('/api/kb/doc?slug=move-me', { token: st })).json();
  await req('/api/kb/write', { token: st, body: { slug: 'move-me', title: `Secret ${MARK}`, space: 'sec-handover', body: 'b', baseVersion: g.version } });
  const c = await (await req('/api/kb/changes?cursor=' + encodeURIComponent(c0), { token: plain })).json();
  assert.deepEqual(c.removed, ['move-me']); assert.ok(!JSON.stringify(c).includes(MARK));
});
