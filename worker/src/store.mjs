// SPDX-License-Identifier: AGPL-3.0-or-later
// Knowledge-base storage shared by the owner console (forum.mjs) and agent access (kb.mjs).
// All content lives in the FORUM KV namespace, never in git:
//   d:<slug>               current version of a doc {slug,title,body,space,version,updated,author,note}
//   h:<slug>:<000001>      superseded versions (immutable)      i:<slug>  history index (newest first)
//   a:<agentId>            agent credential record (only a SHA-256 of the secret is stored)
//   p:<ts>:<rand>          proposals from agents waiting for the owner
//   log:<inverted ts>:<r>  audit log (newest first when listed)
//   dmeta                  v0.5 metadata index of every doc (no bodies) for kb_list/kb_changes/kb_context;
//                          derived data: rebuilt from d:* when missing or marked stale, and by the daily cron
// Optional v0.5 doc fields (older docs simply lack them): level confirmed|unverified|report (absent =
// unverified), expires (date), source (task/commit/URL), supersedes [slug], superseded_by slug.
export const SLUG = /^[a-z0-9][a-z0-9-]{1,59}$/;
export const SPACE = /^[a-z0-9][a-z0-9-]{0,29}$/;
export const MAX_DOC = 200000;
const enc = new TextEncoder();
export const pad = (v) => String(v).padStart(6, '0');
export const today = () => new Date().toISOString().slice(0, 10);
export const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const randId = (bytes) => b64u(crypto.getRandomValues(new Uint8Array(bytes)));
export function eqStr(a, b) {
  const x = enc.encode(String(a)), y = enc.encode(String(b));
  if (x.length !== y.length) return false;
  let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}
export async function sha256hex(s) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
  return [...h].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export const spaceOf = (d) => d.space || 'forum';
export const meta = (d) => ({ slug: d.slug, title: d.title, space: spaceOf(d), version: d.version, updated: d.updated,
  tags: d.tags || [], size: d.body.length, note: d.note || '', author: d.author || 'owner' });

export const LEVELS = ['confirmed', 'unverified', 'report'];
export const EXTRA_FIELDS = ['level', 'expires', 'source', 'supersedes', 'superseded_by'];
const REPORT_TTL = 14 * 86400000;
// one plain line from the start of a document, for lists and the context pack
export function summarize(body, max = 140) {
  let fence = false;
  for (const raw of String(body || '').split('\n')) {
    const line = raw.trim();
    if (line.startsWith('```')) { fence = !fence; continue; }
    if (fence || !line || /^(#|\||---|===|<)/.test(line)) continue;
    const text = line.replace(/^([-*+>]|\d+[.)])\s+/, '').replace(/[*_`]+/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim();
    if (text.length >= 6) return text.length > max ? text.slice(0, max - 1) + '…' : text;
  }
  return '';
}
export function staleOf(d, now = Date.now()) {
  if (d.expires && Date.parse(d.expires) < now) return true;
  return (d.level || 'unverified') === 'report' && Date.parse(d.updated || 0) + REPORT_TTL < now;
}
// API view: meta() plus the v0.5 fields (kept out of meta() so history index rows keep their old shape)
export function docMeta(d, now = Date.now()) {
  const m = { ...meta(d), level: d.level || 'unverified', summary: d.summary ?? summarize(d.body) };
  for (const k of ['expires', 'source', 'supersedes', 'superseded_by']) if (d[k] != null && d[k] !== '') m[k] = d[k];
  if (staleOf(d, now)) m.stale = true;
  return m;
}
const indexEntry = (d, rev, prev) => {
  const e = { title: d.title, space: spaceOf(d), version: d.version, updated: d.updated, tags: d.tags || [], size: (d.body || '').length,
    author: d.author || 'owner', summary: summarize(d.body), rev };
  for (const k of EXTRA_FIELDS) if (d[k] != null && d[k] !== '') e[k] = d[k];
  if (d.deletedAt) e.deleted = true;
  const ps = prev && prev.space !== e.space ? prev.space : prev?.ps;
  if (ps && ps !== e.space) e.ps = ps; // a reader who could see the old space learns it left
  return e;
};
const sameEntry = (a, b) => { const x = { ...a }, y = { ...b }; delete x.rev; delete y.rev; delete x.ps; delete y.ps; return JSON.stringify(x) === JSON.stringify(y); };
export async function loadMetaIndex(kv) {
  const raw = await kv.get('dmeta');
  const idx = raw ? JSON.parse(raw) : null;
  return idx && idx.v === 1 && !idx.stale && idx.docs ? idx : rebuildMetaIndex(kv, idx);
}
// Full rebuild from d:* (one read per doc). Unchanged docs keep their rev, so sync cursors stay valid.
export async function rebuildMetaIndex(kv, old) {
  if (old === undefined) { const raw = await kv.get('dmeta'); old = raw ? JSON.parse(raw) : null; }
  const prevDocs = old && old.v === 1 && old.docs ? old.docs : {};
  const rev = Math.max((old?.rev || 0) + 1, Date.now());
  const slugs = new Set(JSON.parse((await kv.get('docs')) || '[]'));
  for (const k of await listAll(kv, 'd:', 1000)) slugs.add(k.slice(2));
  for (const s of Object.keys(prevDocs)) slugs.add(s);
  const docs = {};
  let changed = !old || old.v !== 1 || !!old.stale;
  for (const slug of [...slugs].sort()) {
    const d = await getDoc(kv, slug, true);
    const prev = prevDocs[slug];
    const e = d ? indexEntry(d, rev, prev) : (prev ? { ...prev, deleted: true, rev } : null);
    if (!e) continue;
    if (prev && sameEntry(prev, e)) docs[slug] = prev;
    else { docs[slug] = e; changed = true; }
  }
  const idx = { v: 1, rev: changed ? rev : (old?.rev || rev), docs };
  if (changed) await kv.put('dmeta', JSON.stringify(idx));
  return idx;
}
async function indexDoc(kv, d) {
  const raw = await kv.get('dmeta');
  const idx = raw ? JSON.parse(raw) : null;
  if (!idx || idx.v !== 1 || idx.stale || !idx.docs) return; // rebuilt on next read
  idx.rev = Math.max(idx.rev + 1, Date.now());
  idx.docs[d.slug] = indexEntry(d, idx.rev, idx.docs[d.slug]);
  await kv.put('dmeta', JSON.stringify(idx));
}
export async function getDoc(kv, slug, includeDeleted = false) {
  const v = await kv.get(`d:${slug}`);
  const d = v ? JSON.parse(v) : null;
  return d?.deletedAt && !includeDeleted ? null : d;
}
export async function putDoc(kv, prev, next) {
  if (prev) {
    await kv.put(`h:${prev.slug}:${pad(prev.version)}`, JSON.stringify(prev));
    // history index read by key (KV list() lags by up to a minute; a get after put in the same place does not)
    const idx = JSON.parse((await kv.get(`i:${prev.slug}`)) || '[]');
    idx.unshift(meta(prev));
    await kv.put(`i:${prev.slug}`, JSON.stringify(idx.slice(0, 500)));
  }
  await kv.put(`d:${next.slug}`, JSON.stringify(next));
  try { await indexDoc(kv, next); } catch { /* derived index; the daily rebuild repairs it */ }
}
export async function listAll(kv, prefix, max = 5000) {
  const keys = []; let cursor;
  do {
    const l = await kv.list({ prefix, cursor, limit: 1000 });
    keys.push(...l.keys.map((k) => k.name));
    cursor = l.list_complete === false ? l.cursor : undefined;
  } while (cursor && keys.length < max);
  return keys;
}
export async function allDocs(kv) {
  const slugs = new Set(JSON.parse((await kv.get('docs')) || '[]'));
  for (const k of await listAll(kv, 'd:', 1000)) slugs.add(k.slice(2));
  const out = [];
  for (const slug of slugs) { const d = await getDoc(kv, slug); if (d) out.push(d); }
  return out;
}
// one save path for owner edits, approved proposals and agent writes.
// extra: v0.5 fields; undefined keeps the current value, null or '' removes it.
function withExtra(d, cur, extra = {}) {
  for (const k of EXTRA_FIELDS) {
    const v = extra[k] !== undefined ? extra[k] : cur?.[k];
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) delete d[k]; else d[k] = v;
  }
  return d;
}
export async function saveDoc(kv, { slug, title, body, space, tags, baseVersion, author, note, create, extra }) {
  const cur = await getDoc(kv, slug, true);
  if (cur?.deletedAt) return { error: 'not_found', status: 404 };
  const now = new Date().toISOString();
  if (!cur) {
    if (!create) return { error: 'not_found', status: 404 };
    const d = withExtra({ slug, title, body, space: space || 'kb', tags: tags || [], version: 1, updated: now, author, note: note || '新建' }, null, extra);
    await putDoc(kv, null, d);
    const idx = JSON.parse((await kv.get('docs')) || '[]');
    if (!idx.includes(slug)) { idx.push(slug); await kv.put('docs', JSON.stringify(idx)); }
    return { doc: d, status: 201 };
  }
  if (baseVersion !== undefined && baseVersion !== cur.version) return { error: 'conflict', status: 409, current: cur.version };
  const sp = space || spaceOf(cur);
  const d = withExtra({ slug, title, body, space: sp, tags: tags ?? cur.tags ?? [], version: cur.version + 1, updated: now, author, note: note || '编辑' }, cur, extra);
  const same = title === cur.title && body === cur.body && sp === spaceOf(cur) && JSON.stringify(d.tags) === JSON.stringify(cur.tags || []) &&
    EXTRA_FIELDS.every((k) => JSON.stringify(d[k] ?? null) === JSON.stringify(cur[k] ?? null));
  if (same) return { doc: cur, status: 200 };
  await putDoc(kv, cur, d);
  return { doc: d, status: 200, prev: cur };
}
// small indexes read by key: KV list() lags up to a minute after a write, a get after put does not
export async function idxAdd(kv, key, item, cap = 500) {
  const a = JSON.parse((await kv.get(key)) || '[]').filter((x) => JSON.stringify(x) !== JSON.stringify(item));
  a.unshift(item); await kv.put(key, JSON.stringify(a.slice(0, cap)));
}
export async function idxDel(kv, key, item) {
  const a = JSON.parse((await kv.get(key)) || '[]'); await kv.put(key, JSON.stringify(a.filter((x) => x !== item)));
}
export const idxGet = async (kv, key) => JSON.parse((await kv.get(key)) || '[]');
export async function audit(kv, actor, action, detail = '') {
  await idxAdd(kv, 'auditlog', { t: new Date().toISOString(), actor, action, detail: String(detail).slice(0, 300) }, 300);
}
// refuse content that looks like a credential: the knowledge base is shared, secrets belong in a vault
const SECRET_RES = [
  /\bsk-[A-Za-z0-9_-]{20,}/, /\bgh[pousr]_[A-Za-z0-9]{30,}/, /\bgithub_pat_[A-Za-z0-9_]{40,}/, /\bAKIA[0-9A-Z]{16}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, /\bxox[baprs]-[A-Za-z0-9-]{10,}/, /\beyJ[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}/,
  /\bkb_[0-9a-f]{8}_[A-Za-z0-9_-]{30,}/, /\bkb[roc]_[A-Za-z0-9_-]{30,}/, /\bgm1\.[A-Za-z0-9_-]{30,}/, /\bAIza[0-9A-Za-z_-]{35}\b/, /\b(?:cfut|cfat)_[A-Za-z0-9]{30,}/,
  /(?:password|passwd|pwd|密码|口令)\s*[:=：]\s*\S{6,}/i,
];
export const looksSecret = (...texts) => texts.some((t) => typeof t === 'string' && SECRET_RES.some((r) => r.test(t)));
export async function readBody(req, max, mkErr) {
  if (!(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) throw mkErr('content_type_must_be_json', 415);
  if (Number(req.headers.get('Content-Length') || 0) > max) throw mkErr('body_too_large', 413);
  const reader = req.body?.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const pieces = [];
  let length = 0;
  if (reader) {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > max) {
          void reader.cancel().catch(() => {});
          throw mkErr('body_too_large', 413);
        }
        let part;
        try { part = decoder.decode(value, { stream: true }); } catch { throw mkErr('invalid_json', 400); }
        pieces.push(part);
      }
      try { pieces.push(decoder.decode()); } catch { throw mkErr('invalid_json', 400); }
    } finally { reader.releaseLock(); }
  }
  const t = pieces.join('');
  let o; try { o = JSON.parse(t); } catch { throw mkErr('invalid_json', 400); }
  return o && typeof o === 'object' ? o : {};
}
