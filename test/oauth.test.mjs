// OAuth 2.1 for the knowledge-base MCP (Gemini custom apps): discovery, DCR, consent with the console password,
// PKCE, one-time codes, refresh without rotation, revocation, and every refusal that matters.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
const { default: worker } = await import('../worker/src/index.mjs');
function mkKV() { const m = new Map(); return { put: async (k, v) => m.set(k, v), get: async (k) => m.get(k) ?? null, delete: async (k) => m.delete(k), list: async ({ prefix = '' } = {}) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })), list_complete: true }), _m: m }; }
const salt = randomBytes(16), PW = 'pw-' + randomBytes(4).toString('hex');
const ADMIN = 'adm-' + randomBytes(24).toString('hex');
const env = { FORUM: mkKV(), INBOX: mkKV(), ADMIN_TOKEN: ADMIN, FORUM_SESSION_KEY: randomBytes(32).toString('hex'), FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(PW, salt, 10000, 32, 'sha256').toString('base64')}` };
const O = 'https://prompts.5aos.com';
let n = 0;
const ipNext = () => `10.77.0.${++n % 250}`;
const call = (path, { method = 'GET', headers = {}, body, ip } = {}) => worker.fetch(new Request(O + path, { method, headers: { 'CF-Connecting-IP': ip || ipNext(), ...headers }, body }), env);
const form = (path, obj, headers = {}, ip) => call(path, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers }, body: new URLSearchParams(obj).toString(), ip });
const jpost = (path, obj, headers = {}) => call(path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(obj) });
const b64u = (b) => Buffer.from(b).toString('base64url');
const pkce = () => { const v = b64u(randomBytes(32)); return { v, c: b64u(createHash('sha256').update(v).digest()) }; };
const ID = 'user_bound_custom-mcp-1c0d36c88983d5e09b17fcee';
const URIS = ['oauth-redirect', 'oauth-redirect-sandbox', 'oauth-redirect-test'].flatMap((h) => ['r', 'a'].map((k) => `https://${h}.googleusercontent.com/${k}/${ID}`));
const RU = URIS.find((u) => u.startsWith('https://oauth-redirect.googleusercontent.com/r/'));
const rpc = async (token, method, params = {}) => call('/kb/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
const ticketOf = (html) => /name="ticket" value="([^"]+)"/.exec(html)[1].replace(/&amp;/g, '&');
const refreshOf = (html) => /http-equiv="refresh" content="0;url=([^"]+)"/.exec(html)?.[1].replace(/&amp;/g, '&');

let cookie, gemini, client, confidential, tokens;
test('setup: console seeds a doc and mints gemini-agent (r*, w ag-gemini)', async () => {
  const r = await jpost('/api/forum/login', { password: PW }, { 'X-Kata': '1', Origin: O });
  cookie = r.headers.get('Set-Cookie').split(';')[0];
  const h = { 'X-Kata': '1', Origin: O, Cookie: cookie };
  assert.equal((await jpost('/api/forum/create', { slug: 'kb-guide', title: '规则', space: 'shared', body: '# 规则\n- 开工先 kb_context' }, h)).status, 201);
  gemini = await (await jpost('/api/forum/agents/create', { name: 'gemini-agent', scopes: ['read', 'propose', 'write'], spaces: ['*'], writeSpaces: ['ag-gemini'] }, h)).json();
  assert.match(gemini.token, /^kb_/);
});
test('discovery: 401 names the resource metadata; metadata documents are complete', async () => {
  const r = await call('/kb/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(r.status, 401);
  assert.equal(r.headers.get('WWW-Authenticate'), `Bearer resource_metadata="${O}/.well-known/oauth-protected-resource/kb/mcp"`);
  assert.equal((await call('/kb/mcp', { method: 'HEAD' })).status, 401);
  // unauthenticated probes never lock the caller out
  for (let i = 0; i < 15; i++) await call('/kb/mcp', { method: 'HEAD', ip: '203.0.113.9' });
  assert.equal((await rpc(gemini.token, 'ping', {}).then(() => call('/api/kb/me', { headers: { Authorization: 'Bearer ' + gemini.token }, ip: '203.0.113.9' }))).status, 200);
  const pr = await (await call('/.well-known/oauth-protected-resource/kb/mcp')).json();
  assert.equal(pr.resource, `${O}/kb/mcp`); assert.deepEqual(pr.authorization_servers, [O]);
  const as = await call('/.well-known/oauth-authorization-server');
  assert.equal(as.status, 200);
  const m = await as.json();
  assert.equal(m.issuer, O);
  for (const k of ['authorization_endpoint', 'token_endpoint', 'registration_endpoint', 'revocation_endpoint']) assert.ok(m[k].startsWith(O + '/oauth/'));
  assert.ok(m.response_types_supported.includes('code'));
  assert.deepEqual(m.code_challenge_methods_supported, ['S256']);
  assert.ok(m.grant_types_supported.includes('refresh_token'));
});
test('DCR: accepts exactly Google\'s six relay URIs, refuses anything else', async () => {
  const r = await jpost('/oauth/register', { client_name: 'Google', redirect_uris: URIS, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] });
  assert.equal(r.status, 201);
  client = await r.json();
  assert.deepEqual([...client.redirect_uris].sort(), [...URIS].sort());
  assert.ok(!client.client_secret);
  assert.ok(client.client_id.length < 400);
  const c2 = await (await jpost('/oauth/register', { redirect_uris: [RU] })).json(); // RFC 7591 default: client_secret_basic
  assert.equal(c2.token_endpoint_auth_method, 'client_secret_basic'); assert.match(c2.client_secret, /^kbc_/);
  confidential = c2;
  for (const bad of [['https://evil.example/cb'], [RU, 'https://evil.example/cb'], ['https://oauth-redirect.googleusercontent.com/r/some-other-project'],
    ['http://oauth-redirect.googleusercontent.com/r/' + ID], ['https://oauth-redirect.googleusercontent.com:443/r/' + ID], [RU + '?x=1'], [RU + '#f'],
    ['https://oauth-redirect.googleusercontent.com.evil.example/r/' + ID], ['https://gemini.google.com/'], []]) {
    const x = await jpost('/oauth/register', { redirect_uris: bad, token_endpoint_auth_method: 'none' });
    assert.equal(x.status, 400, JSON.stringify(bad));
  }
  assert.equal((await jpost('/oauth/register', { redirect_uris: [RU], token_endpoint_auth_method: 'private_key_jwt' })).status, 400);
  // client ids are signed: a forged list of redirects is not a client
  const [p, sig] = client.client_id.slice(4).split('.');
  const forged = JSON.parse(Buffer.from(p, 'base64url')); forged.s = { 'attacker-000000': 63 };
  const q = new URLSearchParams({ response_type: 'code', client_id: 'gm1.' + b64u(JSON.stringify(forged)) + '.' + sig, redirect_uri: 'https://oauth-redirect.googleusercontent.com/r/user_bound_custom-mcp-attacker-000000', code_challenge: pkce().c, code_challenge_method: 'S256', state: 's' });
  assert.equal((await call('/oauth/authorize?' + q)).status, 400);
});
const authz = (extra = {}) => { const k = pkce(); const q = { response_type: 'code', client_id: client.client_id, redirect_uri: RU, code_challenge: k.c, code_challenge_method: 'S256', state: 'st-' + 'x'.repeat(1400), scope: 'kb', resource: `${O}/kb/mcp`, ...extra }; return { k, q }; };
test('authorize: consent page needs the console password; wrong redirect or missing PKCE refused', async () => {
  const { q } = authz();
  const g = await call('/oauth/authorize?' + new URLSearchParams(q));
  assert.equal(g.status, 200);
  const csp = g.headers.get('Content-Security-Policy');
  assert.match(csp, /form-action 'self'/); assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(g.headers.get('X-Frame-Options'), 'DENY');
  const html = await g.text();
  assert.ok(html.includes('后台密码') && html.includes('gemini-agent'));
  assert.ok(!html.includes(q.state), 'state travels only inside the signed ticket');
  // wrong redirect: error page, never a redirect
  const w = await call('/oauth/authorize?' + new URLSearchParams({ ...q, redirect_uri: 'https://evil.example/cb' }));
  assert.equal(w.status, 400); assert.equal(w.headers.get('Location'), null);
  const w2 = await call('/oauth/authorize?' + new URLSearchParams({ ...q, redirect_uri: URIS[0].replace(ID, 'user_bound_custom-mcp-ffffffffffffffffffffffff') }));
  assert.equal(w2.status, 400);
  // a registered redirect but no PKCE: error back to the client
  const np = await call('/oauth/authorize?' + new URLSearchParams({ ...q, code_challenge_method: 'plain' }));
  assert.equal(np.status, 302); assert.match(np.headers.get('Location'), /error=invalid_request/);
  const bt = await call('/oauth/authorize?' + new URLSearchParams({ ...q, resource: 'https://evil.example/mcp' }));
  assert.match(bt.headers.get('Location'), /error=invalid_target/);
  // wrong password: no code, counted
  const bad = await form('/oauth/authorize', { ticket: ticketOf(html), agent: 'gemini-agent', password: 'nope', action: 'allow' }, { Origin: O }, '198.51.100.77');
  assert.equal(bad.status, 400); assert.ok((await bad.text()).includes('后台密码不对'));
  assert.ok([...env.FORUM._m.keys()].some((k) => k.startsWith('fail:') && k.endsWith('198.51.100.77')));
  assert.ok(![...env.FORUM._m.keys()].some((k) => k.startsWith('ocd:')));
  // cross-site post refused; a tampered ticket refused
  assert.equal((await form('/oauth/authorize', { ticket: ticketOf(html), password: PW, action: 'allow' }, { Origin: 'https://evil.example' })).status, 403);
  assert.equal((await form('/oauth/authorize', { ticket: ticketOf(html).replace(/.$/, 'A'), password: PW, action: 'allow' }, { Origin: O })).status, 400);
  // deny goes back with access_denied (as a page, not a 302)
  const d = await form('/oauth/authorize', { ticket: ticketOf(html), action: 'deny' }, { Origin: 'null' });
  assert.match(refreshOf(await d.text()), /error=access_denied/);
  // an agent name that does not exist
  const na = await form('/oauth/authorize', { ticket: ticketOf(html), agent: 'nobody', password: PW, action: 'allow' }, { Origin: O });
  assert.ok((await na.text()).includes('没有可用的智能体凭证'));
});
let flow;
test('full flow: DCR → authorize (PKCE) → token → kb_context → write only in ag-gemini', async () => {
  const { k, q } = authz();
  const html = await (await call('/oauth/authorize?' + new URLSearchParams(q))).text();
  const ok = await form('/oauth/authorize', { ticket: ticketOf(html), agent: 'gemini-agent', password: PW, action: 'allow' }, { Origin: O });
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('Content-Security-Policy'), /form-action 'self'/);
  const back = new URL(refreshOf(await ok.text()));
  assert.equal(back.origin + back.pathname, RU);
  assert.equal(back.searchParams.get('state'), q.state);
  const code = back.searchParams.get('code');
  assert.ok(code);
  assert.ok(![...env.FORUM._m.keys()].some((x) => x.includes(code)), 'code stored only as a hash');
  // wrong verifier refused, the code survives for the right one
  assert.equal((await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: RU, client_id: client.client_id, code_verifier: pkce().v })).status, 400);
  // wrong redirect refused
  assert.equal((await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: URIS[1], client_id: client.client_id, code_verifier: k.v })).status, 400);
  const t = await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: RU, client_id: client.client_id, code_verifier: k.v, resource: `${O}/kb/mcp` });
  assert.equal(t.status, 200); assert.equal(t.headers.get('Cache-Control'), 'no-store');
  tokens = await t.json();
  assert.equal(tokens.token_type, 'Bearer'); assert.equal(tokens.expires_in, 3600);
  assert.match(tokens.access_token, /^kbo_/); assert.match(tokens.refresh_token, /^kbr_/);
  const all = [...env.FORUM._m.values()].join('\n');
  assert.ok(!all.includes(tokens.access_token) && !all.includes(tokens.refresh_token.split('_').pop()), 'tokens never stored in clear');
  const ctx = await (await rpc(tokens.access_token, 'tools/call', { name: 'kb_context', arguments: {} })).json();
  assert.equal(ctx.result.structuredContent.agent, 'gemini-agent');
  assert.deepEqual(ctx.result.structuredContent.writeSpaces, ['ag-gemini']);
  const w1 = await (await rpc(tokens.access_token, 'tools/call', { name: 'kb_write', arguments: { slug: 'gemini-note', title: 'Gemini 笔记', body: '第一次', source: 'test', level: 'report' } })).json();
  assert.equal(w1.result.structuredContent.space, 'ag-gemini'); assert.equal(w1.result.structuredContent.author, 'gemini-agent');
  const w2 = await (await rpc(tokens.access_token, 'tools/call', { name: 'kb_write', arguments: { slug: 'kb-guide', title: 'x', body: 'y', baseVersion: 1 } })).json();
  assert.equal(w2.result.structuredContent.error, 'space_not_writable');
  flow = { code, k };
});
test('code is one-time: a replay is refused and revokes the grant it issued', async () => {
  const r = await form('/oauth/token', { grant_type: 'authorization_code', code: flow.code, redirect_uri: RU, client_id: client.client_id, code_verifier: flow.k.v });
  assert.equal(r.status, 400); assert.equal((await r.json()).error, 'invalid_grant');
  // the stored code was deleted on first use, so the replay cannot find it; make a fresh grant for the rest
  const { k, q } = authz();
  const html = await (await call('/oauth/authorize?' + new URLSearchParams(q))).text();
  const back = new URL(refreshOf(await (await form('/oauth/authorize', { ticket: ticketOf(html), password: PW, action: 'allow' }, { Origin: O })).text()));
  const code = back.searchParams.get('code');
  // simulate a replay that reaches a copy of the code record (eventual consistency): grant already exists -> revoke it
  const key = [...env.FORUM._m.keys()].find((x) => x.startsWith('ocd:'));
  const saved = env.FORUM._m.get(key);
  const t1 = await (await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: RU, client_id: client.client_id, code_verifier: k.v })).json();
  env.FORUM._m.set(key, saved);
  const t2 = await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: RU, client_id: client.client_id, code_verifier: k.v });
  assert.equal(t2.status, 400);
  assert.equal((await rpc(t1.access_token, 'ping')).status, 401, 'replay revoked the first grant');
});
test('refresh keeps the same refresh token (persistent linking); wrong client or token refused', async () => {
  const r = await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: client.client_id });
  assert.equal(r.status, 200);
  const x = await r.json();
  assert.equal(x.refresh_token, tokens.refresh_token);
  assert.notEqual(x.access_token, undefined);
  assert.equal((await rpc(x.access_token, 'ping')).status, 200);
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token.slice(0, -2) + 'AA', client_id: client.client_id })).status, 400);
  // a different client may not use this refresh token; a confidential client needs its secret
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: confidential.client_id })).status, 401);
  const basic = 'Basic ' + Buffer.from(encodeURIComponent(confidential.client_id) + ':' + encodeURIComponent(confidential.client_secret)).toString('base64');
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token }, { Authorization: basic })).status, 400, 'authenticated, but not its grant');
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token }, { Authorization: 'Basic ' + Buffer.from(encodeURIComponent(confidential.client_id) + ':kbc_wrong').toString('base64') })).status, 401);
  assert.equal((await form('/oauth/token', { grant_type: 'password', username: 'a', password: 'b', client_id: client.client_id })).status, 400);
  tokens.access2 = x.access_token;
});
test('expired or forged access tokens are refused', async () => {
  const [p] = tokens.access_token.slice(4).split('.');
  const body = JSON.parse(Buffer.from(p, 'base64url')); body.e = Math.floor(Date.now() / 1000) - 5;
  assert.equal((await rpc('kbo_' + b64u(JSON.stringify(body)) + '.' + tokens.access_token.split('.')[1], 'ping')).status, 401, 'payload change breaks the MAC');
  const realNow = Date.now;
  try { Date.now = () => realNow() + 3601 * 1000; assert.equal((await rpc(tokens.access_token, 'ping')).status, 401, 'expired after 1 h'); }
  finally { Date.now = realNow; }
});
test('revoking the credential or the token ends OAuth access at once', async () => {
  const h = { 'X-Kata': '1', Origin: O, Cookie: cookie };
  // revoke endpoint (Gemini calls it on disconnect)
  assert.equal((await form('/oauth/revoke', { token: tokens.refresh_token, client_id: client.client_id })).status, 200);
  assert.equal((await rpc(tokens.access2, 'ping')).status, 401);
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: tokens.refresh_token, client_id: client.client_id })).status, 400);
  // new grant via the maintainer channel, then revoke the agent credential in the console
  const { k, q } = authz();
  assert.equal((await jpost('/oauth/admin-approve', q, { Authorization: 'Bearer wrong-token-wrong-token-wrong' })).status, 401);
  const ap = await (await jpost('/oauth/admin-approve', q, { Authorization: 'Bearer ' + ADMIN })).json();
  const code = new URL(ap.redirect).searchParams.get('code');
  const t = await (await form('/oauth/token', { grant_type: 'authorization_code', code, redirect_uri: RU, client_id: client.client_id, code_verifier: k.v })).json();
  assert.equal((await rpc(t.access_token, 'ping')).status, 200);
  const re = await jpost('/api/forum/agents/revoke', { id: gemini.id }, h);
  assert.equal(re.status, 200);
  assert.equal((await rpc(t.access_token, 'ping')).status, 401);
  assert.equal((await form('/oauth/token', { grant_type: 'refresh_token', refresh_token: t.refresh_token, client_id: client.client_id })).status, 400);
  // audit trail
  const log = await (await call('/api/forum/audit', { headers: { Cookie: cookie } })).json();
  for (const a of ['oauth_approve', 'oauth_token', 'oauth_revoke', 'oauth_code_replay']) assert.ok(log.items.some((x) => x.action === a), a);
});
