// SPDX-License-Identifier: AGPL-3.0-or-later
// OAuth 2.1 token primitives for the knowledge-base MCP (shared by oauth.mjs routes and kb.mjs auth).
// Nothing here stores a token in clear:
//   access token  kbo_<payload b64u>.<HMAC>   stateless, 1 h; valid only while its grant og:<g> and the
//                                            agent credential a:<id> are alive (revoking either cuts it)
//   refresh token kbr_<grant id>_<secret>     only SHA-256(secret) is stored, in og:<grant id>
//   client id     gm1.<payload b64u>.<HMAC>   stateless DCR client (its redirect URIs are inside, signed)
// Key: env.OAUTH_KEY, else FORUM_SESSION_KEY; every MAC is domain separated by a label.
import { b64u, eqStr } from './store.mjs';

const enc = new TextEncoder();
export const ACCESS_TTL = 3600;
export const REFRESH_TTL = 90 * 86400;
export const GRANT = /^[A-Za-z0-9_-]{16}$/;
const keys = new Map();
async function macKey(env) {
  const raw = env.OAUTH_KEY || env.FORUM_SESSION_KEY;
  if (!raw || raw.length < 32) throw new Error('oauth_not_configured');
  if (!keys.has(raw)) keys.set(raw, await crypto.subtle.importKey('raw', enc.encode('kata-oauth|' + raw), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']));
  return keys.get(raw);
}
export async function mac(env, label, msg) {
  return b64u(await crypto.subtle.sign('HMAC', await macKey(env), enc.encode(`${label}\n${msg}`)));
}
const b64json = (o) => b64u(enc.encode(JSON.stringify(o)));
function unb64json(s) {
  try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)))); } catch { return null; }
}
// signed, self-contained value: <prefix><payload>.<mac>
export async function seal(env, label, prefix, obj) {
  const p = b64json(obj);
  return `${prefix}${p}.${await mac(env, label, p)}`;
}
export async function unseal(env, label, prefix, value, max = 4096) {
  if (typeof value !== 'string' || value.length > max || !value.startsWith(prefix)) return null;
  const m = /^([A-Za-z0-9_-]{4,3900})\.([A-Za-z0-9_-]{43})$/.exec(value.slice(prefix.length));
  if (!m || !eqStr(await mac(env, label, m[1]), m[2])) return null;
  const o = unb64json(m[1]);
  return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
}
const nowSec = () => Math.floor(Date.now() / 1000);
export const mintAccess = (env, { g, a, c, exp }) => seal(env, 'access', 'kbo_', { v: 1, g, a, c, e: exp });
// Resolve a Bearer kbo_ token to the agent record it acts as, or null. Reads og:<g> and a:<id>.
export async function accessAgent(env, token, checkAgent) {
  const p = await unseal(env, 'access', 'kbo_', token, 600);
  if (!p || p.v !== 1 || !GRANT.test(p.g || '') || !/^[0-9a-f]{8}$/.test(p.a || '') || !(p.e > nowSec())) return null;
  const graw = await env.FORUM.get(`og:${p.g}`);
  if (!graw) return null;
  const g = JSON.parse(graw);
  if (g.a !== p.a || g.cid !== p.c || !(g.exp > nowSec())) return null;
  const raw = await env.FORUM.get(`a:${p.a}`);
  if (!raw) return null;
  const a = JSON.parse(raw);
  if (a.id !== p.a || !checkAgent(a)) return null;
  return { ...a, via: 'oauth', grant: p.g };
}
