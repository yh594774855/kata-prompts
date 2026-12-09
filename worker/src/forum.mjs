// SPDX-License-Identifier: AGPL-3.0-or-later
// 论坛维护专栏: password-gated private notes, editable in the browser, every save versioned and reversible.
// Content lives only in the FORUM KV namespace (never in either git repo).
// Secrets (Worker secrets, never in code): FORUM_PW = "pbkdf2$<iter>$<salt b64>$<hash b64>", FORUM_SESSION_KEY (random).
// Session: HttpOnly __Host- cookie signed with HMAC-SHA256, 12 h. CSRF: SameSite=Strict + same Origin + custom header.
const enc = new TextEncoder();
const SESSION_TTL = 12 * 3600;
const COOKIE = '__Host-kf';
const MAX_BODY = 256 * 1024;
const IP_FAIL_MAX = 8; // wrong passwords per IP per day
const GLOBAL_FAIL_MAX = 300; // wrong passwords site-wide per day (slows distributed guessing)
const SLUG = /^[a-z0-9][a-z0-9-]{1,59}$/;

const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
function eqBytes(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }
const today = () => new Date().toISOString().slice(0, 10);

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
async function makeSession(env) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL;
  const nonce = b64u(crypto.getRandomValues(new Uint8Array(16)));
  return `${exp}.${nonce}.${await hmac(env.FORUM_SESSION_KEY, `${exp}.${nonce}`)}`;
}
async function validSession(req, env) {
  const c = req.headers.get('Cookie') || '';
  const m = new RegExp(`(?:^|;\\s*)${COOKIE.replace('-', '\\-')}=([0-9]+)\\.([A-Za-z0-9_-]{10,40})\\.([A-Za-z0-9_-]{20,60})`).exec(c);
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  const want = await hmac(env.FORUM_SESSION_KEY, `${m[1]}.${m[2]}`);
  return eqBytes(enc.encode(want), enc.encode(m[3]));
}
async function body(req, H) {
  if (!(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) throw new H.HttpError('content_type_must_be_json', 415);
  if (Number(req.headers.get('Content-Length') || 0) > MAX_BODY) throw new H.HttpError('body_too_large', 413);
  const t = await req.text();
  if (t.length > MAX_BODY) throw new H.HttpError('body_too_large', 413);
  try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : {}; } catch { throw new H.HttpError('invalid_json', 400); }
}
const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);
const meta = (d) => ({ slug: d.slug, title: d.title, version: d.version, updated: d.updated, size: d.body.length, note: d.note || '' });

async function getDoc(kv, slug) { const v = await kv.get(`d:${slug}`); return v ? JSON.parse(v) : null; }
async function putDoc(kv, prev, next) {
  if (prev) {
    await kv.put(`h:${prev.slug}:${String(prev.version).padStart(6, '0')}`, JSON.stringify(prev));
    // history index read by key (KV list() lags by up to a minute; a get after put in the same place does not)
    const idx = JSON.parse((await kv.get(`i:${prev.slug}`)) || '[]');
    idx.unshift(meta(prev));
    await kv.put(`i:${prev.slug}`, JSON.stringify(idx.slice(0, 500)));
  }
  await kv.put(`d:${next.slug}`, JSON.stringify(next));
}
async function listAll(kv, prefix) {
  const keys = []; let cursor;
  do { const l = await kv.list({ prefix, cursor, limit: 1000 }); keys.push(...l.keys.map((k) => k.name)); cursor = l.list_complete === false ? l.cursor : undefined; } while (cursor);
  return keys;
}

// H = { json, err, limited, HttpError }
export async function forum(req, env, url, ip, H) {
  const kv = env.FORUM;
  if (!kv || !env.FORUM_PW || !env.FORUM_SESSION_KEY) return H.err('not_found', 404);
  const path = url.pathname.slice('/api/forum'.length) || '/';
  const noStore = { 'Cache-Control': 'no-store, private' };
  if (req.method === 'POST') {
    // CSRF: same-origin only, and a header a cross-site form cannot send
    const origin = req.headers.get('Origin');
    if ((origin && origin !== url.origin) || req.headers.get('X-Kata') !== '1') return H.err('forbidden', 403);
  }

  if (path === '/login' && req.method === 'POST') {
    if (await H.limited(env, ip, 'write')) return H.err('rate_limited', 429, { 'Retry-After': '60' });
    const ik = `fail:${today()}:${ip}`, gk = `failall:${today()}`;
    const [fi, fg] = await Promise.all([kv.get(ik), kv.get(gk)]);
    if (Number(fi || 0) >= IP_FAIL_MAX || Number(fg || 0) >= GLOBAL_FAIL_MAX) return H.err('locked_out', 429, { 'Retry-After': '3600' });
    const b = await body(req, H);
    if (!(await checkPassword(b.password, env.FORUM_PW))) {
      await Promise.all([kv.put(ik, String(Number(fi || 0) + 1), { expirationTtl: 172800 }), kv.put(gk, String(Number(fg || 0) + 1), { expirationTtl: 172800 })]);
      return H.err('wrong_password', 401, noStore);
    }
    return H.json({ ok: true }, 200, { ...noStore, 'Set-Cookie': `${COOKIE}=${await makeSession(env)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL}` });
  }
  if (path === '/logout' && req.method === 'POST') {
    return H.json({ ok: true }, 200, { ...noStore, 'Set-Cookie': `${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0` });
  }
  if (!(await validSession(req, env))) return H.err('login_required', 401, noStore);
  const ok = (o, s = 200) => H.json(o, s, noStore);

  if (req.method === 'GET') {
    if (path === '/me') return ok({ ok: true });
    if (path === '/docs') {
      const items = [];
      for (const k of await listAll(kv, 'd:')) { const d = await getDoc(kv, k.slice(2)); if (d) items.push(meta(d)); }
      items.sort((a, b) => (a.updated < b.updated ? 1 : -1));
      return ok({ items });
    }
    const slug = url.searchParams.get('slug') || '';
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
      const v = Number(url.searchParams.get('v'));
      if (!Number.isInteger(v) || v < 1) return H.err('bad_version', 400);
      const d = await kv.get(`h:${slug}:${String(v).padStart(6, '0')}`);
      return d ? ok(JSON.parse(d)) : H.err('not_found', 404);
    }
    return H.err('not_found', 404);
  }
  if (req.method === 'POST') {
    if (await H.limited(env, ip, 'write')) return H.err('rate_limited', 429, { 'Retry-After': '60' });
    const b = await body(req, H);
    const slug = str(b.slug, 60);
    if (!slug || !SLUG.test(slug)) return H.err('bad_slug', 400);
    const now = new Date().toISOString();
    const cur = await getDoc(kv, slug);
    if (path === '/create') {
      if (cur) return H.err('exists', 409);
      const title = str(b.title, 120);
      if (!title || !title.trim()) return H.err('bad_title', 400);
      const d = { slug, title: title.trim(), body: str(b.body, 200000) || '', version: 1, updated: now, note: '新建' };
      await putDoc(kv, null, d);
      return ok(meta(d), 201);
    }
    if (!cur) return H.err('not_found', 404);
    if (b.baseVersion !== cur.version) return H.err('conflict', 409); // someone (another tab) saved first
    if (path === '/save') {
      const title = str(b.title, 120), text = str(b.body, 200000);
      if (!title || !title.trim() || text == null) return H.err('bad_input', 400);
      if (title.trim() === cur.title && text === cur.body) return ok(meta(cur));
      const d = { slug, title: title.trim(), body: text, version: cur.version + 1, updated: now, note: str(b.note, 200) || '网页编辑' };
      await putDoc(kv, cur, d);
      return ok(meta(d));
    }
    if (path === '/rollback') {
      const v = Number(b.version);
      const old = Number.isInteger(v) && v >= 1 ? await kv.get(`h:${slug}:${String(v).padStart(6, '0')}`) : null;
      if (!old) return H.err('not_found', 404);
      const o = JSON.parse(old);
      const d = { slug, title: o.title, body: o.body, version: cur.version + 1, updated: now, note: `回滚到 v${v}` };
      await putDoc(kv, cur, d); // rollback is itself a new version, so it can be undone too
      return ok(meta(d));
    }
  }
  return H.err('not_found', 404);
}
