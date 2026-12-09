// Runs against dist built from test/fixtures/lib (npm run test:worker does that first).
import test from 'node:test';
import assert from 'node:assert/strict';
const { default: worker } = await import('../worker/src/index.mjs');
const env = { WRITE_TOKEN: 'w'.repeat(40), ADMIN_TOKEN: 'a'.repeat(40), INBOX: mkKV() };
function mkKV() { const m = new Map(); return { put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })) }), _m: m }; }
let ipn = 0;
const call = (path, init = {}, ip) => worker.fetch(new Request('https://prompts.5aos.com' + path, { ...init, headers: { 'CF-Connecting-IP': ip || `10.0.0.${++ipn % 250}`, ...(init.headers || {}) } }), env);
const rpc = (body, headers = {}) => call('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

test('security headers on page', async () => {
  const r = await call('/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-security-policy'), /script-src 'self'/);
  assert.match(r.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(r.headers.get('x-frame-options'), 'DENY');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
  const html = await r.text();
  assert.doesNotMatch(html, /<script>(?!<\/)/); // no inline script bodies
});
test('list + detail + render', async () => {
  const l = await (await call('/api/prompts?q=demo')).json();
  assert.equal(l.total, 1);
  assert.equal(l.items[0].id, 'writing/demo');
  assert.equal((await call('/api/prompts?limit=1000')).status, 200);
  assert.ok((await (await call('/api/prompts?limit=1000')).json()).limit <= 20);
  const d = await (await call('/api/prompts/writing/demo')).json();
  assert.ok(d.content.includes('{{TOPIC}}'));
  const r = await (await call('/api/prompts/writing/demo/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ variables: { TOPIC: '<img src=x onerror=alert(1)>' } }) })).json();
  assert.deepEqual(r.missingVariables, []);
  assert.ok(r.content.includes('<img src=x onerror=alert(1)>')); // returned as JSON text; UI uses textContent
});
test('render input validation', async () => {
  const bad = await call('/api/prompts/writing/demo/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ variables: { 'a b': 'x' } }) });
  assert.equal(bad.status, 400);
  const notJson = await call('/api/prompts/writing/demo/render', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'x' });
  assert.equal(notJson.status, 415);
  const big = await call('/api/prompts/writing/demo/render', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ variables: { A: 'x'.repeat(70000) } }) });
  assert.equal(big.status, 413);
});
test('unauthorized writes rejected', async () => {
  const body = JSON.stringify({ id: 'writing/demo', lesson: 'x', effect: 'hurt' });
  assert.equal((await call('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })).status, 401);
  assert.equal((await call('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + 'x'.repeat(40) }, body })).status, 401);
  const ok = await call('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.WRITE_TOKEN }, body });
  assert.equal(ok.status, 201);
  assert.equal((await call('/api/inbox', { headers: { Authorization: 'Bearer ' + env.WRITE_TOKEN } })).status, 401);
  const inbox = await (await call('/api/inbox', { headers: { Authorization: 'Bearer ' + env.ADMIN_TOKEN } })).json();
  assert.equal(inbox.items.length, 1);
  for (let i = 0; i < 5; i++) await call('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer bad' + i }, body }, '198.51.100.9');
  assert.equal((await call('/api/lessons', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.WRITE_TOKEN }, body }, '198.51.100.9')).status, 429); // locked after 5 bad tokens
  for (const k of [...env.INBOX._m.keys()]) if (k.startsWith('authfail:')) env.INBOX._m.delete(k);
  const m = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'submit_lesson', arguments: { id: 'writing/demo', lesson: 'x', effect: 'hurt' } } })).json();
  assert.equal(m.result.isError, true);
  assert.equal(m.result.structuredContent.error, 'unauthorized');
});
test('unknown / private ids are 404 and errors leak nothing', async () => {
  const r = await call('/api/prompts/coding-task/makefun-game');
  assert.equal(r.status, 404);
  const t = await r.text();
  assert.doesNotMatch(t, /at |\/workspace|stack/i);
  assert.equal((await call('/api/prompts/..%2F..%2Fetc%2Fpasswd')).status, 404);
  assert.equal((await call('/nope')).status, 404);
});
test('mcp: initialize, lists, missing args, get', async () => {
  const i = await (await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18' } })).json();
  assert.equal(i.result.protocolVersion, '2025-06-18');
  const tl = await (await rpc({ jsonrpc: '2.0', id: 2, method: 'tools/list' })).json();
  assert.ok(tl.result.tools.some((t) => t.name === 'get_prompt'));
  const pl = await (await rpc({ jsonrpc: '2.0', id: 3, method: 'prompts/list' })).json();
  assert.equal(pl.result.prompts[0].name, 'writing/demo');
  const miss = await (await rpc({ jsonrpc: '2.0', id: 4, method: 'prompts/get', params: { name: 'writing/demo' } })).json();
  assert.equal(miss.error.code, -32602);
  assert.deepEqual(miss.error.data.missingVariables, ['TOPIC']);
  const g = await (await rpc({ jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'get_prompt', arguments: { id: 'writing/demo' } } })).json();
  assert.deepEqual(g.result.structuredContent.missingVariables, ['TOPIC']);
  const n = await rpc({ jsonrpc: '2.0', method: 'notifications/initialized' });
  assert.equal(n.status, 202);
  assert.equal((await call('/mcp')).status, 405);
});
test('rate limit kicks in per IP', async () => {
  let last;
  for (let k = 0; k < 65; k++) last = await call('/api/types', {}, '203.0.113.9');
  assert.equal(last.status, 429);
  assert.equal((await call('/api/types', {}, '203.0.113.10')).status, 200);
});

test('READ_TOKEN gates the private deployment', async () => {
  const penv = { READ_TOKEN: 'r'.repeat(40) };
  const f = (h) => worker.fetch(new Request('https://x/api/prompts', { headers: { 'CF-Connecting-IP': '198.51.100.7', ...h } }), penv);
  assert.equal((await f({})).status, 401);
  assert.equal((await f({ Authorization: 'Bearer ' + 'x'.repeat(40) })).status, 401);
  assert.equal((await f({ Authorization: 'Bearer ' + 'r'.repeat(40) })).status, 200);
});

test('generate: owner token, template fill, budget, public needs human check', async () => {
  const store = new Map();
  const kv = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); }, list: async () => ({ keys: [] }), delete: async (k) => store.delete(k) };
  let calls = 0;
  const AI = { run: async (_m, { messages }) => { calls++; const sys = messages[0].content;
    if (sys.includes('检索员')) return { choices: [{ message: { content: '{"pick":1,"why":"最接近"}' } }], usage: { neurons: 5 } };
    return { choices: [{ message: { content: '好的 {"variables":{"TOPIC":"<b>小明</b>","NOPE":"x"},"assumptions":["假设A"]}' } }], usage: { neurons: 20 } }; } };
  const genv = { WRITE_TOKEN: 'w'.repeat(40), INBOX: kv, AI };
  const call = (h, body) => worker.fetch(new Request('https://x/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.77', ...h }, body: JSON.stringify(body) }), genv);
  const r = await call({ Authorization: 'Bearer ' + 'w'.repeat(40) }, { idea: '给小明写一段问候' });
  assert.equal(r.status, 200);
  const d = await r.json();
  assert.equal(d.mode, 'template');
  assert.equal(d.filled.NOPE, undefined);
  assert.ok(d.prompt.includes('<b>小明</b>'));
  assert.deepEqual(d.assumptions, ['假设A']);
  assert.equal(calls, 2);
  assert.ok(Number(store.get('gen:' + new Date().toISOString().slice(0, 10))) >= 25);
  const pub = await call({}, { idea: '给小明写一段问候' });
  assert.equal(pub.status, 402); // public generation is paid-only by default
  genv.PUBLIC_GEN = 'on';
  const pub2 = await call({}, { idea: '给小明写一段问候' });
  assert.equal(pub2.status, 403); // when opened: no turnstile token / secret
  delete genv.PUBLIC_GEN;
  const bad = await call({ Authorization: 'Bearer ' + 'w'.repeat(40) }, { idea: 'x' });
  assert.equal(bad.status, 400);
  const wrong = await call({ Authorization: 'Bearer ' + 'z'.repeat(40) }, { idea: '给小明写一段问候' });
  assert.equal(wrong.status, 401);
  const noai = await worker.fetch(new Request('https://x/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"idea":"abcdef"}' }), {});
  assert.equal(noai.status, 503);
});
