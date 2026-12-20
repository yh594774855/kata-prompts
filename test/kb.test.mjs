// Shared knowledge base: per-agent credentials, scopes, spaces, proposals, audit, revocation, lockout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
const { default: worker } = await import('../worker/src/index.mjs');
function mkKV() { const m = new Map(); return { put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }), _m: m }; }
const salt = randomBytes(16), PW = 'pw-' + randomBytes(4).toString('hex');
const env = { FORUM: mkKV(), INBOX: mkKV(), FORUM_SESSION_KEY: randomBytes(32).toString('hex'), FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(PW, salt, 10000, 32, 'sha256').toString('base64')}` };
const O = 'https://prompts.5aos.com';
let n = 0;
const req = (path, { body, cookie, token, ip } = {}) => worker.fetch(new Request(O + path, { method: body ? 'POST' : 'GET',
  headers: { 'CF-Connecting-IP': ip || `10.9.0.${++n % 250}`, ...(body ? { 'Content-Type': 'application/json', 'X-Kata': '1', Origin: O } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  body: body ? JSON.stringify(body) : undefined }), env);
const rpc = async (token, method, params = {}) => (await (await req('/kb/mcp', { token, body: { jsonrpc: '2.0', id: 1, method, params } })).json());
let cookie, reader, writer, proposer;
test('owner logs in, seeds docs, mints agents', async () => {
  const r = await req('/api/forum/login', { body: { password: PW } });
  cookie = r.headers.get('Set-Cookie').split(';')[0];
  assert.equal((await req('/api/forum/create', { cookie, body: { slug: 'linuxdo-agent', title: 'L站养号', space: 'forum', body: '每天读帖 30 分钟' } })).status, 201);
  assert.equal((await req('/api/forum/create', { cookie, body: { slug: 'secret-plan', title: '私密', space: 'private', body: 'top secret plan' } })).status, 201);
  const mk = async (name, scopes, spaces) => (await (await req('/api/forum/agents/create', { cookie, body: { name, scopes, spaces } })).json());
  reader = await mk('reader-bot', ['read'], ['forum']);
  writer = await mk('writer-bot', ['read', 'write'], ['forum', 'kb']);
  proposer = await mk('codex', ['read', 'propose'], ['*']);
  assert.match(reader.token, /^kb_[0-9a-f]{8}_/);
  const list = await (await req('/api/forum/agents', { cookie })).json();
  assert.equal(list.items.length, 3);
  const secret = /^kb_[0-9a-f]{8}_([A-Za-z0-9_-]+)$/.exec(reader.token)?.[1];
  assert.ok(secret && secret.length >= 20);
  assert.ok(!JSON.stringify(list).includes(secret), 'secret never listed');
  assert.ok(![...env.FORUM._m.values()].some((v) => v.includes(secret)), 'secret never stored');
});
test('scopes decide which tools exist; spaces hide docs', async () => {
  const t1 = (await rpc(reader.token, 'tools/list')).result.tools.map((t) => t.name);
  assert.deepEqual(t1.sort(), ['kb_get', 'kb_history', 'kb_list', 'kb_search']);
  const t2 = (await rpc(writer.token, 'tools/list')).result.tools.map((t) => t.name);
  assert.ok(t2.includes('kb_write') && t2.includes('kb_propose'));
  const s = await rpc(reader.token, 'tools/call', { name: 'kb_search', arguments: { query: 'plan' } });
  assert.equal(s.result.structuredContent.items.length, 0);
  const g = await rpc(reader.token, 'tools/call', { name: 'kb_get', arguments: { slug: 'secret-plan' } });
  assert.equal(g.result.structuredContent.error, 'not_found');
  const g2 = await rpc(reader.token, 'tools/call', { name: 'kb_get', arguments: { slug: 'linuxdo-agent' } });
  assert.equal(g2.result.structuredContent.content, '每天读帖 30 分钟');
  const w = await rpc(reader.token, 'tools/call', { name: 'kb_write', arguments: { slug: 'linuxdo-agent', title: 'x', body: 'y' } });
  assert.equal(w.error.code, -32602);
  assert.equal((await req('/api/kb/docs', { token: proposer.token })).status, 200);
  assert.equal((await (await req('/api/kb/docs', { token: proposer.token })).json()).items.length, 2);
});
test('write needs baseVersion, records author, refuses secrets and foreign spaces', async () => {
  const call = (args) => rpc(writer.token, 'tools/call', { name: 'kb_write', arguments: args });
  assert.equal((await call({ slug: 'linuxdo-agent', title: 'L站养号', body: 'v2' })).result.structuredContent.error, 'conflict');
  const ok = (await call({ slug: 'linuxdo-agent', title: 'L站养号', body: 'v2 text', baseVersion: 1 })).result.structuredContent;
  assert.equal(ok.version, 2); assert.equal(ok.author, 'writer-bot');
  assert.equal((await call({ slug: 'new-note', title: 'n', body: 'key sk-abcdefghijklmnopqrstuvwxyz123456' })).result.structuredContent.error, 'looks_like_secret');
  assert.equal((await call({ slug: 'new-note', title: 'n', body: 'x', space: 'private' })).result.structuredContent.error, 'space_not_allowed');
  assert.equal((await call({ slug: 'secret-plan', title: 'n', body: 'x', baseVersion: 1 })).result.structuredContent.error, 'not_found');
  const created = (await call({ slug: 'new-note', title: '新笔记', body: 'hello' })).result.structuredContent;
  assert.equal(created.space, 'forum');
});
test('proposal waits for the owner; approve applies it with the agent as author', async () => {
  const p = (await rpc(proposer.token, 'tools/call', { name: 'kb_propose', arguments: { slug: 'linuxdo-agent', title: 'L站养号', body: 'v3 proposed', reason: '补充' } })).result.structuredContent;
  assert.ok(p.queued);
  assert.equal(JSON.parse(env.FORUM._m.get('d:linuxdo-agent')).body, 'v2 text');
  const list = await (await req('/api/forum/proposals', { cookie })).json();
  assert.equal(list.items.length, 1);
  const m = await (await req('/api/forum/proposals/approve', { cookie, body: { key: p.queued } })).json();
  assert.equal(m.version, 3); assert.equal(m.author, 'codex');
  const log = await (await req('/api/forum/audit', { cookie })).json();
  assert.ok(log.items.some((x) => x.action === 'approve') && log.items.some((x) => x.actor === 'writer-bot'));
});
test('revoke and rotate cut access at once; bad tokens lock the IP', async () => {
  await req('/api/forum/agents/revoke', { cookie, body: { id: reader.id } });
  assert.equal((await req('/api/kb/docs', { token: reader.token })).status, 401);
  const r = await (await req('/api/forum/agents/rotate', { cookie, body: { id: writer.id } })).json();
  assert.equal((await req('/api/kb/docs', { token: writer.token })).status, 401);
  assert.equal((await req('/api/kb/docs', { token: r.token })).status, 200);
  for (let i = 0; i < 10; i++) await req('/api/kb/docs', { token: 'kb_deadbeef_' + 'x'.repeat(43), ip: '198.51.100.20' });
  assert.equal((await req('/api/kb/docs', { token: r.token, ip: '198.51.100.20' })).status, 429);
  assert.equal((await req('/api/kb/docs')).status, 401);
});
test('logout-all kills existing sessions', async () => {
  await req('/api/forum/logout-all', { cookie, body: {} });
  assert.equal((await req('/api/forum/docs', { cookie })).status, 401);
});
