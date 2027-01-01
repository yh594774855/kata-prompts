// SPDX-License-Identifier: AGPL-3.0-or-later
// OAuth 2.1 for the knowledge-base MCP (/kb/mcp), so clients that cannot send a Bearer header (the Gemini
// app's custom apps) can connect: RFC 9728 protected resource metadata, RFC 8414 server metadata, RFC 7591
// dynamic client registration, authorization code + PKCE S256, refresh tokens (not rotated: Google's
// "persistent linking"), RFC 7009 revocation.
//   GET  /.well-known/oauth-protected-resource[/kb/mcp]   GET /.well-known/oauth-authorization-server
//   POST /oauth/register   GET|POST /oauth/authorize   POST /oauth/token   POST /oauth/revoke
//   POST /oauth/admin-approve  (maintainer ADMIN_TOKEN instead of the consent page; for scripted checks)
// Only Google's connected-apps relay may receive codes: https://oauth-redirect{,-sandbox,-test}.googleusercontent.com
// /{r,a}/user_bound_custom-mcp-<id> (https://developers.google.com/connected-apps/mcp/oauth). Consent needs the
// console password (FORUM_PW, same lockout counters as the console login) and Turnstile. A grant acts as exactly
// one agent credential (default gemini-agent), never more; revoking that credential or the grant ends it.
// KV (FORUM): ocd:<sha256 code> one-time code, 10 min; og:<grant> {a, cid, rh = sha256(refresh secret), exp}.
import { randId, sha256hex, eqStr, today, audit, idxGet, b64u } from './store.mjs';
import { checkPassword } from './forum.mjs';
import { expired, allowedIP } from './guard.mjs';
import { ACCESS_TTL, REFRESH_TTL, GRANT, seal, unseal, mac, mintAccess } from './oauth-token.mjs';

const SCOPE = 'kb';
const CODE_TTL = 600;
const IP_FAIL_MAX = 8, GLOBAL_FAIL_MAX = 300; // shared with the console login (forum.mjs)
const HOSTS = ['oauth-redirect.googleusercontent.com', 'oauth-redirect-sandbox.googleusercontent.com', 'oauth-redirect-test.googleusercontent.com'];
const KINDS = ['r', 'a'];
const SUFFIX = /^[A-Za-z0-9_-]{8,120}$/;
const PREFIX = 'user_bound_custom-mcp-';
const METHODS = { none: 'n', client_secret_post: 'p', client_secret_basic: 'b' };
const METHOD_NAMES = { n: 'none', p: 'client_secret_post', b: 'client_secret_basic' };
const AGENT_NAME = /^[a-z0-9._-]{1,40}$/;
const nowSec = () => Math.floor(Date.now() / 1000);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// exact redirect check: https, one of Google's three relay hosts, no port/userinfo/query/fragment, /r|a/user_bound_custom-mcp-<id>
export function parseRedirect(u) {
  if (typeof u !== 'string' || u.length > 300) return null;
  const m = /^https:\/\/([a-z-]+\.googleusercontent\.com)\/([ra])\/([A-Za-z0-9_-]+)$/.exec(u);
  if (!m) return null;
  const h = HOSTS.indexOf(m[1]);
  if (h < 0 || !m[3].startsWith(PREFIX) || !SUFFIX.test(m[3].slice(PREFIX.length))) return null;
  return { h, k: KINDS.indexOf(m[2]), s: m[3].slice(PREFIX.length) };
}
const redirectOf = (h, k, s) => `https://${HOSTS[h]}/${KINDS[k]}/${PREFIX}${s}`;
const origins = HOSTS.map((h) => `https://${h}`).join(' ');

export async function clientOf(env, clientId) {
  const p = await unseal(env, 'client', 'gm1.', clientId, 1200);
  if (!p || p.v !== 1 || !METHOD_NAMES[p.m] || !p.s || typeof p.s !== 'object') return null;
  const uris = [];
  for (const [s, mask] of Object.entries(p.s)) for (let i = 0; i < 6; i++) if (mask & (1 << i)) uris.push(redirectOf(i >> 1, i & 1, s));
  return { id: clientId, method: p.m, redirect_uris: uris, issued: p.t };
}
const clientSecret = async (env, clientId) => 'kbc_' + await mac(env, 'client-secret', clientId);

function meta(origin) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/oauth/authorize`,
    token_endpoint: `${origin}/oauth/token`,
    registration_endpoint: `${origin}/oauth/register`,
    revocation_endpoint: `${origin}/oauth/revoke`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: Object.keys(METHODS),
    revocation_endpoint_auth_methods_supported: Object.keys(METHODS),
    scopes_supported: [SCOPE],
    service_documentation: `${origin}/`,
  };
}
const resourceMeta = (origin) => ({ resource: `${origin}/kb/mcp`, authorization_servers: [origin], scopes_supported: [SCOPE],
  bearer_methods_supported: ['header'], resource_name: '招式库 团队经验库 kata-kb', resource_documentation: `${origin}/` });
export const resourceMetadataUrl = (origin) => `${origin}/.well-known/oauth-protected-resource/kb/mcp`;

async function readForm(req, max) {
  const ct = (req.headers.get('Content-Type') || '').toLowerCase();
  if (Number(req.headers.get('Content-Length') || 0) > max) return null;
  const text = await req.text();
  if (text.length > max) return null;
  if (ct.startsWith('application/x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(text));
  if (ct.startsWith('application/json')) { try { const o = JSON.parse(text); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; } catch { return null; } }
  return null;
}
const s = (v, max) => (typeof v === 'string' && v.length <= max ? v : '');

// validate an authorization request (GET query, admin JSON, or the signed ticket's contents)
async function checkAuthRequest(env, origin, q) {
  const client = await clientOf(env, s(q.client_id, 1200));
  const ru = s(q.redirect_uri, 300);
  if (!client || !ru || !client.redirect_uris.includes(ru)) return { fatal: 'invalid_client_or_redirect' }; // never redirect to an unchecked URI
  const bad = (error) => ({ client, ru, error });
  if (q.response_type !== 'code') return bad('unsupported_response_type');
  if (q.code_challenge_method !== 'S256' || !/^[A-Za-z0-9_-]{43,128}$/.test(s(q.code_challenge, 128))) return bad('invalid_request');
  if (q.state != null && (typeof q.state !== 'string' || q.state.length > 2048)) return bad('invalid_request');
  const state = q.state || '';
  const res = q.resource == null || q.resource === '' ? '' : s(q.resource, 300);
  if (res && ![`${origin}/kb/mcp`, origin, `${origin}/`].includes(res)) return bad('invalid_target');
  return { client, ru, req: { cid: client.id, ru, ch: q.code_challenge, st: state, res } };
}
function withParams(ru, params) {
  const u = new URL(ru);
  for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) u.searchParams.set(k, v);
  return u.toString();
}

const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;font:16px/1.6 system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;background:#f4f5f7;color:#1c1f24}
main{max-width:460px;margin:6vh auto;background:#fff;border-radius:14px;padding:28px;box-shadow:0 2px 14px rgba(0,0,0,.08)}h1{font-size:20px;margin:0 0 6px}
p{margin:8px 0}.muted{color:#666;font-size:14px}ul{padding-left:20px;margin:8px 0}label{display:block;margin:14px 0 4px;font-weight:600}
input[type=password],input[type=text]{width:100%;padding:10px 12px;border:1px solid #c9ccd1;border-radius:8px;font-size:16px}
.row{display:flex;gap:10px;margin-top:18px}button{flex:1;padding:11px;border-radius:8px;border:0;font-size:16px;cursor:pointer}
.ok{background:#1a73e8;color:#fff}.no{background:#e8eaed;color:#1c1f24}.err{background:#fdecea;color:#a50e0e;padding:8px 12px;border-radius:8px}
.cf-turnstile{margin-top:14px}code{background:#f1f3f4;padding:1px 5px;border-radius:4px}
@media (prefers-color-scheme:dark){body{background:#15171a;color:#e8eaed}main{background:#202327}.no{background:#3a3d42;color:#e8eaed}input{background:#15171a;color:#e8eaed;border-color:#555}code{background:#33363b}.muted{color:#aaa}}`;
const PAGE_CSP = `default-src 'none'; script-src https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; frame-src https://challenges.cloudflare.com; connect-src https://challenges.cloudflare.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`;

function page(H, title, inner, status = 200, extra = {}) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(title)}</title><link rel="stylesheet" href="/oauth/consent.css">${extra.head || ''}</head><body><main>${inner}</main></body></html>`;
  return H.respond(html, status, 'text/html; charset=utf-8', { 'Content-Security-Policy': PAGE_CSP, 'Cache-Control': 'no-store, private', ...(extra.headers || {}) });
}
// Send the browser on to Google's relay with a 200 page + meta refresh, not a 302: Chrome checks every redirect
// hop of a form submission against form-action, and the relay redirects again to another Google origin.
function goTo(H, url, msg) {
  return page(H, '正在返回 Gemini', `<h1>${esc(msg)}</h1><p class="muted">正在返回 Gemini…若没有自动跳转，<a href="${esc(url)}">点这里继续</a>。</p>`, 200,
    { head: `<meta http-equiv="refresh" content="0;url=${esc(url)}">` });
}
function consent(H, env, ticket, client, agentName, error = '') {
  const host = new URL(client.redirect_uris[0]).host;
  const site = env.TURNSTILE_SITEKEY ? `<div class="cf-turnstile" data-sitekey="${esc(env.TURNSTILE_SITEKEY)}" data-language="zh-cn"></div>` : '';
  return page(H, '授权访问招式库经验库', `<h1>授权 Google Gemini 访问团队经验库</h1>
<p class="muted">请求来自 <code>${esc(host)}</code>（Gemini 自定义应用）。同意后，Gemini 将以下面这个智能体凭证的身份使用经验库，权限与该凭证完全相同，不会更多。</p>
<ul><li>读：该凭证可读的空间（gemini-agent 为全部）</li><li>写：只写该凭证的可写空间（gemini-agent 为 <code>ag-gemini</code>），公共内容走提议审核</li><li>随时可撤销：后台吊销凭证，或在 Gemini 里断开</li></ul>
${error ? `<p class="err">${esc(error)}</p>` : ''}
<form method="post" action="/oauth/authorize">
<input type="hidden" name="ticket" value="${esc(ticket)}">
<label for="agent">智能体凭证</label><input id="agent" name="agent" type="text" value="${esc(agentName)}" autocomplete="off" spellcheck="false" maxlength="40">
<label for="pw">后台密码</label><input id="pw" name="password" type="password" autocomplete="current-password" required maxlength="200" autofocus>
${site}
<div class="row"><button class="no" type="submit" name="action" value="deny" formnovalidate>拒绝</button><button class="ok" type="submit" name="action" value="allow">同意并连接</button></div>
</form>`, error ? 400 : 200, { head: site ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>' : '' });
}

async function agentByName(kv, name) {
  for (const id of await idxGet(kv, 'agents')) {
    const raw = await kv.get(`a:${id}`);
    if (!raw) continue;
    const a = JSON.parse(raw);
    if (a.name === name && !a.revoked && !expired(a)) return a;
  }
  return null;
}
const agentAlive = (a, ip) => !!a && !a.revoked && !expired(a) && (ip == null || allowedIP(a, ip));
async function issueCode(env, r, agent, via) {
  const code = randId(32), g = randId(12);
  await env.FORUM.put(`ocd:${await sha256hex(code)}`, JSON.stringify({ ...r, a: agent.id, n: agent.name, g, exp: nowSec() + CODE_TTL }), { expirationTtl: CODE_TTL });
  await audit(env.FORUM, via, 'oauth_approve', `${agent.name} → ${new URL(r.ru).host} (grant ${g.slice(0, 6)})`);
  return withParams(r.ru, { code, state: r.st });
}

const tokenJson = (H, obj, status = 200, extra = {}) => H.json(obj, status, { 'Cache-Control': 'no-store', Pragma: 'no-cache', ...extra });
const oerr = (H, error, status = 400, extra = {}) => tokenJson(H, { error }, status, extra);
// client authentication at /token and /revoke: public clients send only client_id; confidential ones their
// secret by Basic or in the body (either is accepted for a confidential client)
async function authClient(env, req, form) {
  let id = s(form.client_id, 1200), secret = s(form.client_secret, 200), basic = false;
  const m = /^Basic ([A-Za-z0-9+/=]{4,2000})$/.exec(req.headers.get('Authorization') || '');
  if (m) {
    let dec = ''; try { dec = atob(m[1]); } catch { return { error: 'invalid_client', basic: true }; }
    const i = dec.indexOf(':');
    if (i < 0) return { error: 'invalid_client', basic: true };
    let bid, bsec; try { bid = decodeURIComponent(dec.slice(0, i)); bsec = decodeURIComponent(dec.slice(i + 1)); } catch { return { error: 'invalid_client', basic: true }; }
    if (id && id !== bid) return { error: 'invalid_client', basic: true };
    id = bid; secret = bsec; basic = true;
  }
  const client = await clientOf(env, id);
  if (!client) return { error: 'invalid_client', basic };
  if (client.method === 'n') return secret ? { error: 'invalid_client', basic } : { client };
  if (!secret || !eqStr(secret, await clientSecret(env, client.id))) return { error: 'invalid_client', basic };
  return { client };
}
async function putGrant(kv, g) {
  const ttl = Math.max(g.exp - nowSec(), 60);
  await kv.put(`og:${g.g}`, JSON.stringify(g), { expirationTtl: ttl });
}
async function loadAgent(kv, id) { const raw = await kv.get(`a:${id}`); return raw ? JSON.parse(raw) : null; }
const capExp = (agent, t) => (agent.expiresAt ? Math.min(t, Math.floor(Date.parse(agent.expiresAt) / 1000)) : t);

async function token(req, env, ip, H) {
  const form = await readForm(req, 8192);
  if (!form) return oerr(H, 'invalid_request');
  const auth = await authClient(env, req, form);
  if (auth.error) return oerr(H, auth.error, 401, auth.basic ? { 'WWW-Authenticate': 'Basic realm="kata-oauth"' } : {});
  const client = auth.client, kv = env.FORUM, now = nowSec();
  if (form.grant_type === 'authorization_code') {
    const code = s(form.code, 100), verifier = s(form.code_verifier, 128);
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(code) || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return oerr(H, 'invalid_grant');
    const key = `ocd:${await sha256hex(code)}`;
    const raw = await kv.get(key);
    if (!raw) return oerr(H, 'invalid_grant');
    const c = JSON.parse(raw);
    if (!(c.exp > now) || c.cid !== client.id || s(form.redirect_uri, 300) !== c.ru) return oerr(H, 'invalid_grant');
    const res = s(form.resource, 300);
    if (res && c.res && res !== c.res) return oerr(H, 'invalid_target');
    const ch = (await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
    if (!eqStr(b64u(ch), c.ch)) return oerr(H, 'invalid_grant');
    // one-time: a second exchange of the same code revokes what the first one issued
    if (await kv.get(`og:${c.g}`)) {
      await kv.delete(`og:${c.g}`); await kv.delete(key);
      await audit(kv, c.n, 'oauth_code_replay', `grant ${c.g.slice(0, 6)} revoked`);
      return oerr(H, 'invalid_grant');
    }
    await kv.delete(key);
    const agent = await loadAgent(kv, c.a);
    if (!agentAlive(agent, ip)) return oerr(H, 'invalid_grant');
    const secret = randId(32);
    const g = { g: c.g, a: agent.id, n: agent.name, cid: client.id, rh: await sha256hex(secret), sc: SCOPE, created: now, refreshed: now, exp: capExp(agent, now + REFRESH_TTL) };
    if (!(g.exp > now)) return oerr(H, 'invalid_grant');
    await putGrant(kv, g);
    await audit(kv, agent.name, 'oauth_token', `grant ${g.g.slice(0, 6)}`);
    const exp = Math.min(now + ACCESS_TTL, g.exp);
    return tokenJson(H, { access_token: await mintAccess(env, { g: g.g, a: agent.id, c: client.id, exp }), token_type: 'Bearer', expires_in: exp - now,
      refresh_token: `kbr_${g.g}_${secret}`, scope: SCOPE });
  }
  if (form.grant_type === 'refresh_token') {
    const m = /^kbr_([A-Za-z0-9_-]{16})_([A-Za-z0-9_-]{43})$/.exec(s(form.refresh_token, 100));
    if (!m) return oerr(H, 'invalid_grant');
    const raw = await kv.get(`og:${m[1]}`);
    if (!raw) return oerr(H, 'invalid_grant');
    const g = JSON.parse(raw);
    if (g.cid !== client.id || !(g.exp > now) || !eqStr(await sha256hex(m[2]), g.rh)) return oerr(H, 'invalid_grant');
    const agent = await loadAgent(kv, g.a);
    if (!agentAlive(agent, ip)) return oerr(H, 'invalid_grant');
    // persistent linking: same refresh token back, expiry slides (at most one KV write a day)
    if (now - g.refreshed > 86400) { g.refreshed = now; g.exp = capExp(agent, now + REFRESH_TTL); await putGrant(kv, g); }
    const exp = Math.min(now + ACCESS_TTL, g.exp);
    return tokenJson(H, { access_token: await mintAccess(env, { g: g.g, a: agent.id, c: client.id, exp }), token_type: 'Bearer', expires_in: exp - now,
      refresh_token: form.refresh_token, scope: SCOPE });
  }
  return oerr(H, 'unsupported_grant_type');
}

async function revoke(req, env, H) {
  const form = await readForm(req, 8192);
  if (!form) return oerr(H, 'invalid_request');
  const auth = await authClient(env, req, form);
  if (auth.error) return oerr(H, auth.error, 401, auth.basic ? { 'WWW-Authenticate': 'Basic realm="kata-oauth"' } : {});
  const t = s(form.token, 1000), kv = env.FORUM;
  let g = null;
  const m = /^kbr_([A-Za-z0-9_-]{16})_([A-Za-z0-9_-]{43})$/.exec(t);
  if (m) {
    const raw = await kv.get(`og:${m[1]}`);
    if (raw) { const x = JSON.parse(raw); if (eqStr(await sha256hex(m[2]), x.rh)) g = x; }
  } else if (t.startsWith('kbo_')) {
    const p = await unseal(env, 'access', 'kbo_', t, 600);
    if (p && GRANT.test(p.g || '')) { const raw = await kv.get(`og:${p.g}`); if (raw) g = JSON.parse(raw); }
  }
  if (g && g.cid === auth.client.id) { await kv.delete(`og:${g.g}`); await audit(kv, g.n, 'oauth_revoke', `grant ${g.g.slice(0, 6)}`); }
  return tokenJson(H, {}); // RFC 7009: 200 whether or not the token was known
}

async function register(req, env, ip, H) {
  if (await H.limited(env, ip, 'write')) return oerr(H, 'rate_limited', 429, { 'Retry-After': '60' });
  const b = await readForm(req, 8192);
  if (!b || !(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) return oerr(H, 'invalid_client_metadata');
  const uris = b.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 12) return oerr(H, 'invalid_redirect_uri');
  const masks = {};
  for (const u of uris) {
    const p = parseRedirect(u);
    if (!p) return oerr(H, 'invalid_redirect_uri'); // the whole request fails if any URI is not Google's relay
    masks[p.s] = (masks[p.s] || 0) | (1 << (p.h * 2 + p.k));
  }
  if (Object.keys(masks).length > 3) return oerr(H, 'invalid_redirect_uri');
  const method = b.token_endpoint_auth_method == null ? 'client_secret_basic' : b.token_endpoint_auth_method; // RFC 7591 default
  if (!METHODS[method]) return oerr(H, 'invalid_client_metadata');
  const gt = b.grant_types == null ? ['authorization_code'] : b.grant_types;
  if (!Array.isArray(gt) || !gt.includes('authorization_code') || !gt.every((x) => ['authorization_code', 'refresh_token'].includes(x))) return oerr(H, 'invalid_client_metadata');
  const rt = b.response_types == null ? ['code'] : b.response_types;
  if (!Array.isArray(rt) || !rt.length || !rt.every((x) => x === 'code')) return oerr(H, 'invalid_client_metadata');
  const issued = nowSec();
  const id = await seal(env, 'client', 'gm1.', { v: 1, m: METHODS[method], s: masks, t: issued });
  const client = await clientOf(env, id);
  const out = { client_id: id, client_id_issued_at: issued, redirect_uris: client.redirect_uris, token_endpoint_auth_method: method,
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], scope: SCOPE,
    client_name: typeof b.client_name === 'string' ? b.client_name.slice(0, 100) : 'client' };
  if (method !== 'none') { out.client_secret = await clientSecret(env, id); out.client_secret_expires_at = 0; }
  return tokenJson(H, out, 201);
}

async function authorizeGet(req, env, url, H) {
  const q = Object.fromEntries(url.searchParams);
  const r = await checkAuthRequest(env, url.origin, q);
  if (r.fatal) return page(H, '无法授权', '<h1>无法授权</h1><p>这个授权请求的客户端或回调地址无效。经验库只接受 Google Gemini 自定义应用发起的连接。</p>', 400);
  if (r.error) return H.respond(null, 302, 'text/plain', { Location: withParams(r.ru, { error: r.error, state: q.state || '' }) });
  const ticket = await seal(env, 'ticket', 'tk1.', { ...r.req, e: nowSec() + 900 });
  return consent(H, env, ticket, r.client, 'gemini-agent');
}

async function authorizePost(req, env, url, ip, H) {
  const origin = req.headers.get('Origin');
  if (origin && origin !== 'null' && origin !== url.origin) return H.err('forbidden', 403);
  const form = await readForm(req, 16384);
  if (!form || !(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/x-www-form-urlencoded')) return H.err('bad_request', 400);
  const t = await unseal(env, 'ticket', 'tk1.', s(form.ticket, 6000), 6000);
  if (!t || !(t.e > nowSec())) return page(H, '授权已过期', '<h1>授权页已过期</h1><p>请回到 Gemini 重新点连接。</p>', 400);
  const r = await checkAuthRequest(env, url.origin, { client_id: t.cid, redirect_uri: t.ru, response_type: 'code', code_challenge_method: 'S256', code_challenge: t.ch, state: t.st, resource: t.res });
  if (r.fatal || r.error) return page(H, '无法授权', '<h1>无法授权</h1>', 400);
  if (form.action === 'deny') return goTo(H, withParams(t.ru, { error: 'access_denied', state: t.st }), '已拒绝');
  const agentName = AGENT_NAME.test(s(form.agent, 40).trim()) ? s(form.agent, 40).trim() : 'gemini-agent';
  const kv = env.FORUM;
  if (!env.FORUM_PW) return page(H, '未配置', '<h1>授权未配置</h1>', 503);
  if (await H.limited(env, ip, 'write')) return consent(H, env, form.ticket, r.client, agentName, '操作太频繁，请一分钟后再试。');
  const ik = `fail:${today()}:${ip}`, gk = `failall:${today()}`;
  const [fi, fg] = await Promise.all([kv.get(ik), kv.get(gk)]);
  if (Number(fi || 0) >= IP_FAIL_MAX || Number(fg || 0) >= GLOBAL_FAIL_MAX) return consent(H, env, form.ticket, r.client, agentName, '密码错误次数过多，今天已锁定。');
  if (env.TURNSTILE_SECRET && !(await H.verifyTurnstile(env, form['cf-turnstile-response'], ip))) return consent(H, env, form.ticket, r.client, agentName, '人机验证没有通过，请再试一次。');
  if (!(await checkPassword(form.password, env.FORUM_PW))) {
    await Promise.all([kv.put(ik, String(Number(fi || 0) + 1), { expirationTtl: 172800 }), kv.put(gk, String(Number(fg || 0) + 1), { expirationTtl: 172800 })]);
    return consent(H, env, form.ticket, r.client, agentName, '后台密码不对。');
  }
  const agent = await agentByName(kv, agentName);
  if (!agent) return consent(H, env, form.ticket, r.client, agentName, `没有可用的智能体凭证「${agentName}」（不存在、已吊销或已过期）。`);
  return goTo(H, await issueCode(env, r.req, agent, 'owner'), '已授权');
}

// maintainer path: ADMIN_TOKEN replaces password + Turnstile (index.mjs counts wrong admin tokens per IP)
async function adminApprove(req, env, url, H) {
  const b = await readForm(req, 8192);
  if (!b) return H.err('bad_request', 400);
  const r = await checkAuthRequest(env, url.origin, b);
  if (r.fatal || r.error) return H.err(r.fatal || r.error, 400);
  const name = AGENT_NAME.test(s(b.agent, 40)) ? b.agent : 'gemini-agent';
  const agent = await agentByName(env.FORUM, name);
  if (!agent) return H.err('agent_not_found', 404);
  return H.json({ redirect: await issueCode(env, r.req, agent, 'maintainer') }, 200, { 'Cache-Control': 'no-store' });
}

// H = { json, err, respond, limited, verifyTurnstile, adminAuthorized }
export async function oauth(req, env, url, ip, H) {
  const path = url.pathname, m = req.method;
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '600', 'Cross-Origin-Resource-Policy': 'cross-origin' };
  if (path.startsWith('/.well-known/')) {
    if (m === 'OPTIONS') return H.respond(null, 204, 'text/plain', CORS);
    if (m !== 'GET' && m !== 'HEAD') return H.err('method_not_allowed', 405);
    if (path === '/.well-known/oauth-protected-resource' || path === '/.well-known/oauth-protected-resource/kb/mcp') return H.json(resourceMeta(url.origin), 200, { ...CORS, 'Cache-Control': 'public, max-age=300' });
    if (path === '/.well-known/oauth-authorization-server' || path === '/.well-known/oauth-authorization-server/kb/mcp') return H.json(meta(url.origin), 200, { ...CORS, 'Cache-Control': 'public, max-age=300' });
    return H.err('not_found', 404);
  }
  if (!env.FORUM || !(env.OAUTH_KEY || env.FORUM_SESSION_KEY)) return H.err('not_found', 404);
  if (path === '/oauth/consent.css' && (m === 'GET' || m === 'HEAD')) return H.respond(PAGE_CSS, 200, 'text/css; charset=utf-8', { 'Cache-Control': 'public, max-age=300' });
  if (path === '/oauth/authorize') {
    if (m === 'GET') return authorizeGet(req, env, url, H);
    if (m === 'POST') return authorizePost(req, env, url, ip, H);
    return H.err('method_not_allowed', 405);
  }
  if (m !== 'POST') return H.err('method_not_allowed', 405, { Allow: 'POST' });
  if (await H.limited(env, ip, 'read')) return oerr(H, 'rate_limited', 429, { 'Retry-After': '60' });
  if (path === '/oauth/register') return register(req, env, ip, H);
  if (path === '/oauth/token') return token(req, env, ip, H);
  if (path === '/oauth/revoke') return revoke(req, env, H);
  if (path === '/oauth/admin-approve') {
    if (!H.adminAuthorized(req, env)) return H.err('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });
    return adminApprove(req, env, url, H);
  }
  return H.err('not_found', 404);
}
