// Steward (writeSpaces '*') agent member-management over the agent credential API + MCP.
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
  headers: { 'CF-Connecting-IP': ip || `10.9.1.${++n % 250}`, ...(body ? { 'Content-Type': 'application/json', 'X-Kata': '1', Origin: O } : {}), ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  body: body ? JSON.stringify(body) : undefined }), env);
const rpc = async (token, method, params = {}) => (await (await req('/kb/mcp', { token, body: { jsonrpc: '2.0', id: 1, method, params } })).json());
let cookie, steward, plain;
test('owner mints a steward (w@*) and a plain agent', async () => {
  cookie = (await req('/api/forum/login', { body: { password: PW } })).headers.get('Set-Cookie').split(';')[0];
  steward = await (await req('/api/forum/agents/create', { cookie, body: { name: 'hermes', scopes: ['read','propose','write'], spaces: ['*'], writeSpaces: ['*'] } })).json();
  plain = await (await req('/api/forum/agents/create', { cookie, body: { name: 'codex-x', scopes: ['read','write'], spaces: ['*'], writeSpaces: ['ag-codex-x'] } })).json();
  assert.match(steward.token, /^kb_[0-9a-f]{8}_/);
});
test('steward sees member-mgmt tools; plain agent does not', async () => {
  const ts = (await rpc(steward.token, 'tools/list')).result.tools.map((t) => t.name);
  assert.ok(ts.includes('kb_agents') && ts.includes('kb_agent_create') && ts.includes('kb_agent_revoke'));
  const tp = (await rpc(plain.token, 'tools/list')).result.tools.map((t) => t.name);
  assert.ok(!tp.includes('kb_agent_create') && !tp.includes('kb_agents'));
});
test('steward mints a new agent via MCP; the token works', async () => {
  const r = (await rpc(steward.token, 'tools/call', { name: 'kb_agent_create', arguments: { name: 'guest-z', scopes: ['read'], spaces: ['*'], writeSpaces: ['ag-guest-z'] } })).result.structuredContent;
  assert.match(r.token, /^kb_[0-9a-f]{8}_/);
  const me = await (await req('/api/kb/me', { token: r.token })).json();
  assert.equal(me.name, 'guest-z'); assert.equal(me.steward, false);
});
test('steward mints via REST and lists members', async () => {
  const c = await (await req('/api/kb/agents/create', { token: steward.token, body: { name: 'guest-y', scopes: ['read'], spaces: ['*'] } })).json();
  assert.match(c.token, /^kb_[0-9a-f]{8}_/);
  const list = await (await req('/api/kb/agents', { token: steward.token })).json();
  assert.ok(list.items.some((x) => x.name === 'guest-y'));
  assert.ok(!JSON.stringify(list).includes(c.token.split('_')[2]), 'secret never listed');
});
test('plain agent is forbidden from member-mgmt (REST + MCP)', async () => {
  assert.equal((await req('/api/kb/agents', { token: plain.token })).status, 403);
  assert.equal((await req('/api/kb/agents/create', { token: plain.token, body: { name: 'nope', scopes: ['read'], spaces: ['*'] } })).status, 403);
  const m = (await rpc(plain.token, 'tools/call', { name: 'kb_agent_create', arguments: { name: 'nope2', scopes: ['read'], spaces: ['*'] } }));
  assert.equal(m.error.code, -32602);
});
test('steward revokes a member; revoked token stops working; self and last-steward guarded', async () => {
  const c = await (await req('/api/kb/agents/create', { token: steward.token, body: { name: 'temp', scopes: ['read'], spaces: ['*'] } })).json();
  const list = await (await req('/api/kb/agents', { token: steward.token })).json();
  const id = list.items.find((x) => x.name === 'temp').id;
  const rv = await (await req('/api/kb/agents/revoke', { token: steward.token, body: { id } })).json();
  assert.equal(rv.revoked, true);
  assert.equal((await req('/api/kb/me', { token: c.token })).status, 401);
  // cannot revoke self
  const selfList = await (await req('/api/kb/agents', { token: steward.token })).json();
  const selfId = selfList.items.find((x) => x.name === 'hermes').id;
  assert.equal((await req('/api/kb/agents/revoke', { token: steward.token, body: { id: selfId } })).status, 409);
});
