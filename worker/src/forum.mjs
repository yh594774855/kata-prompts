// SPDX-License-Identifier: AGPL-3.0-or-later
// Owner console for the shared knowledge base (started as the 论坛维护 column): password-gated,
// edit docs in the browser (every save versioned, rollback is a new version), mint/limit/revoke agent
// credentials, approve agent proposals, read the audit log, sign out every session.
// Secrets (Worker secrets, never in code): FORUM_PW = "pbkdf2$<iter>$<salt b64>$<hash b64>", FORUM_SESSION_KEY.
// Session: HttpOnly __Host- cookie, HMAC-signed with a KV generation counter (bump it = sign out everywhere).
// CSRF: SameSite=Strict + same Origin + custom header.
import { SLUG, SPACE, MAX_DOC, pad, today, b64u, randId, eqStr, sha256hex, meta, spaceOf, getDoc, listAll, allDocs, saveDoc, audit, readBody, idxAdd, idxDel, idxGet } from './store.mjs';
import { SCOPES } from './kb.mjs';

const enc = new TextEncoder();
const SESSION_TTL = 12 * 3600;
const COOKIE = '__Host-kf';
const IP_FAIL_MAX = 8; // wrong passwords per IP per day
const GLOBAL_FAIL_MAX = 300; // wrong passwords site-wide per day (slows distributed guessing)
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function eqBytes(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}
export async function checkPassword(pw, spec) {
  const m = /^pbkdf2\$(\d{4,7})\$([A-Za-z0-9+/=_-]+)\$([A-Za-z0-9+/=_-]+)$/.exec(spec || '');
  if (!m || typeof pw !== 'string' || !pw || pw.length > 200) return false;
  const key = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(m[2]), iterations: Number(m[1]) }, key, 256);
  return eqBytes(new Uint8Array(bits), unb64(m[3]));
}
const gen = async (kv) => (await kv.get('sessgen')) || '0';
async function makeSession(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const nonce = randId(16);
  return `${exp}.${nonce}.${await hmac(env.FORUM_SESSION_KEY, `${exp}.${nonce}.${await gen(env.FORUM)}`)}`;
}
async function validSession(req, env) {
  const m = /(?:^|;\s*)__Host-kf=([0-9]+)\.([A-Za-z0-9_-]{10,40})\.([A-Za-z0-9_-]{20,60})/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  return eqStr(await hmac(env.FORUM_SESSION_KEY, `${m[1]}.${m[2]}.${await gen(env.FORUM)}`), m[3]);
}
const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);
const agentView = (a) => ({ id: a.id, name: a.name, scopes: a.scopes, spaces: a.spaces, created: a.created, lastUsed: a.lastUsed || '', revoked: !!a.revoked });
function cleanScopes(v) { return Array.isArray(v) ? SCOPES.filter((s) => v.includes(s)) : null; }
function cleanSpaces(v) {
  if (!Array.isArray(v) || !v.length || v.length > 20) return null;
  const out = [...new Set(v.map((s) => String(s).trim()).filter(Boolean))];
  return out.every((s) => s === '*' || SPACE.test(s)) ? out : null;
}
async function newSecret(a) { const secret = randId(32); a.hash = await sha256hex(secret); return `kb_${a.id}_${secret}`; }

// H = { json, err, limited, HttpError }
export async function forum(req, env, url, ip, H) {
  const kv = env.FORUM;
  if (!kv || !env.FORUM_PW || !env.FORUM_SESSION_KEY) return H.err('not_found', 404);
  const path = url.pathname.slice('/api/forum'.length) || '/';
  const noStore = { 'Cache-Control': 'no-store, private' };
  const bad = (c, s) => new H.HttpError(c, s);
  if (req.method === 'POST') {
    const origin = req.headers.get('Origin');
    if ((origin && origin !== url.origin) || req.headers.get('X-Kata') !== '1') return H.err('forbidden', 403);
  }

  if (path === '/login' && req.method === 'POST') {
    if (await H.limited(env, ip, 'write')) return H.err('rate_limited', 429, { 'Retry-After': '60' });
    const ik = `fail:${today()}:${ip}`, gk = `failall:${today()}`;
    const [fi, fg] = await Promise.all([kv.get(ik), kv.get(gk)]);
    if (Number(fi || 0) >= IP_FAIL_MAX || Number(fg || 0) >= GLOBAL_FAIL_MAX) return H.err('locked_out', 429, { 'Retry-After': '3600' });
    const b = await readBody(req, 8192, bad);
    // bots stop here: Cloudflare Turnstile (usually invisible) before any password check
    if (env.TURNSTILE_SECRET && H.verifyTurnstile && !(await H.verifyTurnstile(env, b.turnstile, ip))) return H.err('human_check_failed', 403, noStore);
    if (!(await checkPassword(b.password, env.FORUM_PW))) {
      await Promise.all([kv.put(ik, String(Number(fi || 0) + 1), { expirationTtl: 172800 }), kv.put(gk, String(Number(fg || 0) + 1), { expirationTtl: 172800 })]);
      return H.err('wrong_password', 401, noStore);
    }
    await audit(kv, 'owner', 'login', (req.headers.get('CF-IPCountry') || '') + ' ' + ip.replace(/[.:][^.:]+$/, '.*'));
    return H.json({ ok: true }, 200, { ...noStore, 'Set-Cookie': `${COOKIE}=${await makeSession(env)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL}` });
  }
  if (path === '/logout' && req.method === 'POST') {
    return H.json({ ok: true }, 200, { ...noStore, 'Set-Cookie': `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  if (!(await validSession(req, env))) return H.err('login_required', 401, noStore);
  const ok = (o, s = 200) => H.json(o, s, noStore);

  if (req.method === 'GET') {
    const s = url.searchParams;
    if (path === '/me') return ok({ ok: true });
    if (path === '/docs') return ok({ items: (await allDocs(kv)).map(meta).sort((a, b) => (a.updated < b.updated ? 1 : -1)) });
    if (path === '/agents') {
      const items = [];
      for (const id of await idxGet(kv, 'agents')) { const v = await kv.get(`a:${id}`); if (v) items.push(agentView(JSON.parse(v))); }
      return ok({ items: items.sort((a, b) => (a.created < b.created ? 1 : -1)) });
    }
    if (path === '/proposals') {
      const items = [];
      for (const k of await idxGet(kv, 'props')) { const v = await kv.get(k); if (v) items.push(JSON.parse(v)); }
      return ok({ items });
    }
    if (path === '/audit') {
      return ok({ items: (await idxGet(kv, 'auditlog')).slice(0, 100) });
    }
    const slug = s.get('slug') || '';
    if (!SLUG.test(slug)) return H.err('bad_slug', 400);
    if (path === '/doc') { const d = await getDoc(kv, slug); return d ? ok(d) : H.err('not_found', 404); }
    if (path === '/history') {
      const idx = await kv.get(`i:${slug}`);
      if (idx) return ok({ items: JSON.parse(idx).slice(0, 200) });
      const items = [];
      for (const k of (await listAll(kv, `h:${slug}:`)).reverse().slice(0, 200)) { const d = JSON.parse((await kv.get(k)) || 'null'); if (d) items.push(meta(d)); }
      return ok({ items });
    }
    if (path === '/version') {
      const v = Number(s.get('v'));
      if (!Number.isInteger(v) || v < 1) return H.err('bad_version', 400);
      const d = await kv.get(`h:${slug}:${pad(v)}`);
      return d ? ok(JSON.parse(d)) : H.err('not_found', 404);
    }
    return H.err('not_found', 404);
  }
  if (req.method !== 'POST') return H.err('method_not_allowed', 405);
  if (await H.limited(env, ip, 'write')) return H.err('rate_limited', 429, { 'Retry-After': '60' });
  const b = await readBody(req, MAX_DOC + 4096, bad);

  // ---- agents ----
  if (path.startsWith('/agents/')) {
    const op = path.slice(8);
    if (op === 'create') {
      const name = str(b.name, 40), scopes = cleanScopes(b.scopes), spaces = cleanSpaces(b.spaces);
      if (!name || !/^[\p{L}\p{N} ._-]{1,40}$/u.test(name.trim()) || !scopes || !scopes.length || !spaces) return H.err('bad_input', 400);
      let id; do { id = [...crypto.getRandomValues(new Uint8Array(4))].map((x) => x.toString(16).padStart(2, '0')).join(''); } while (await kv.get(`a:${id}`));
      const a = { id, name: name.trim(), scopes, spaces, created: new Date().toISOString(), revoked: false };
      const token = await newSecret(a);
      await kv.put(`a:${id}`, JSON.stringify(a));
      await idxAdd(kv, 'agents', id);
      await audit(kv, 'owner', 'agent_create', `${a.name} ${scopes.join('+')} @${spaces.join(',')}`);
      return ok({ ...agentView(a), token }, 201); // shown once, never stored in clear
    }
    const id = str(b.id, 8);
    const raw = id && /^[0-9a-f]{8}$/.test(id) ? await kv.get(`a:${id}`) : null;
    if (!raw) return H.err('not_found', 404);
    const a = JSON.parse(raw);
    if (op === 'update') {
      const scopes = cleanScopes(b.scopes), spaces = cleanSpaces(b.spaces);
      if (!scopes || !scopes.length || !spaces) return H.err('bad_input', 400);
      Object.assign(a, { scopes, spaces });
      await kv.put(`a:${id}`, JSON.stringify(a));
      await audit(kv, 'owner', 'agent_update', `${a.name} ${scopes.join('+')} @${spaces.join(',')}`);
      return ok(agentView(a));
    }
    if (op === 'revoke' || op === 'restore') {
      a.revoked = op === 'revoke';
      await kv.put(`a:${id}`, JSON.stringify(a));
      await audit(kv, 'owner', `agent_${op}`, a.name);
      return ok(agentView(a));
    }
    if (op === 'rotate') {
      const token = await newSecret(a);
      a.revoked = false;
      await kv.put(`a:${id}`, JSON.stringify(a));
      await audit(kv, 'owner', 'agent_rotate', a.name);
      return ok({ ...agentView(a), token });
    }
    if (op === 'delete') {
      await kv.delete(`a:${id}`);
      await idxDel(kv, 'agents', id);
      await audit(kv, 'owner', 'agent_delete', a.name);
      return ok({ ok: true });
    }
    return H.err('not_found', 404);
  }
  // ---- proposals ----
  if (path === '/proposals/approve' || path === '/proposals/reject') {
    const key = str(b.key, 40);
    const raw = key && /^p:\d{13}:[A-Za-z0-9_-]{4,8}$/.test(key) ? await kv.get(key) : null;
    if (!raw) return H.err('not_found', 404);
    const p = JSON.parse(raw);
    if (path.endsWith('approve')) {
      const r = await saveDoc(kv, { slug: p.slug, title: p.title, body: p.body, space: p.space, author: p.agentName,
        note: `审核通过：${p.agentName}${p.reason ? ' · ' + p.reason.slice(0, 60) : ''}`, create: true });
      if (r.error) return H.err(r.error, r.status);
      await kv.delete(key);
      await idxDel(kv, 'props', key);
      await audit(kv, 'owner', 'approve', `${p.agentName} → ${p.slug} v${r.doc.version}`);
      return ok(meta(r.doc));
    }
    await kv.delete(key);
    await idxDel(kv, 'props', key);
    await audit(kv, 'owner', 'reject', `${p.agentName} → ${p.slug}`);
    return ok({ ok: true });
  }
  if (path === '/logout-all') {
    await kv.put('sessgen', String(Number(await gen(kv)) + 1));
    await audit(kv, 'owner', 'logout_all');
    return H.json({ ok: true }, 200, { ...noStore, 'Set-Cookie': `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  // ---- docs ----
  const slug = str(b.slug, 60);
  if (!slug || !SLUG.test(slug)) return H.err('bad_slug', 400);
  const space = b.space == null || b.space === '' ? null : str(b.space, 30);
  if (space != null && !SPACE.test(space)) return H.err('bad_space', 400);
  if (path === '/create') {
    if (await getDoc(kv, slug)) return H.err('exists', 409);
    const title = str(b.title, 120);
    if (!title || !title.trim()) return H.err('bad_title', 400);
    const r = await saveDoc(kv, { slug, title: title.trim(), body: str(b.body, MAX_DOC) || '', space: space || 'kb', author: 'owner', note: '新建', create: true });
    await audit(kv, 'owner', 'create', slug);
    return ok(meta(r.doc), 201);
  }
  const cur = await getDoc(kv, slug);
  if (!cur) return H.err('not_found', 404);
  if (b.baseVersion !== cur.version) return H.err('conflict', 409); // another tab or an agent saved first
  if (path === '/save') {
    const title = str(b.title, 120), text = str(b.body, MAX_DOC);
    if (!title || !title.trim() || text == null) return H.err('bad_input', 400);
    const r = await saveDoc(kv, { slug, title: title.trim(), body: text, space: space || spaceOf(cur), baseVersion: cur.version, author: 'owner', note: str(b.note, 200) || '网页编辑' });
    if (r.prev) await audit(kv, 'owner', 'save', `${slug} v${r.doc.version}`);
    return ok(meta(r.doc));
  }
  if (path === '/rollback') {
    const v = Number(b.version);
    const old = Number.isInteger(v) && v >= 1 ? await kv.get(`h:${slug}:${pad(v)}`) : null;
    if (!old) return H.err('not_found', 404);
    const o = JSON.parse(old);
    const r = await saveDoc(kv, { slug, title: o.title, body: o.body, space: spaceOf(o), baseVersion: cur.version, author: 'owner', note: `回滚到 v${v}` });
    await audit(kv, 'owner', 'rollback', `${slug} → v${v}`);
    return ok(meta(r.doc)); // rollback is itself a new version, so it can be undone too
  }
  return H.err('not_found', 404);
}
