// SPDX-License-Identifier: AGPL-3.0-or-later
import { SLUG, SPACE, MAX_DOC, audit, getDoc, idxGet, listAll, looksSecret, meta, pad, putDoc, sha256hex } from './store.mjs';

const MAX_BYTES = 8 * 1024 * 1024;
const DAY = 86_400_000;
const MAX_RECORDS = 440;
const MAX_WRITES = 200;
const KV_BUDGET = 900;
function budgetedKV(kv) {
  let n = 0;
  const take = () => { if (++n > KV_BUDGET) refuse('backup_operation_limit', 413); };
  return { get(...a) { take(); return kv.get(...a); }, list(...a) { take(); return kv.list(...a); },
    put(...a) { take(); return kv.put(...a); }, remaining() { return KV_BUDGET - n; } };
}
const PREFIX = ['d:', 'h:', 'a:', 'p:'];
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AGENT = /^[0-9a-f]{8}$/;
const PROPOSAL = /^p:\d{13}:[A-Za-z0-9_-]{4,8}$/;
const enc = new TextEncoder();
const obj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const string = (x, n) => typeof x === 'string' && x.length <= n;
const version = (x) => Number.isSafeInteger(x) && x > 0;
const date = (x) => typeof x === 'string' && Number.isFinite(Date.parse(x));
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const dayOf = (n) => new Date(n).toISOString().slice(0, 10);
const validDay = (x) => typeof x === 'string' && DATE.test(x) && date(x) && dayOf(Date.parse(x)) === x;
class BackupError extends Error {
  constructor(code, status = 400) { super(code); this.code = code; this.status = status; }
}
const refuse = (code, status) => { throw new BackupError(code, status); };
const secretFree = (v) => {
  if (typeof v === 'string') return !looksSecret(v);
  if (Array.isArray(v)) return v.every(secretFree);
  return !obj(v) || Object.values(v).every(secretFree);
};
const modeAction = (mode) => mode === 'restore' ? 'backup_restore' : 'backup_import';
const backupHeaders = { 'Cache-Control': 'no-store, private', 'Cross-Origin-Resource-Policy': 'same-origin' };

function docFields(d) {
  return obj(d) && typeof d.slug === 'string' && SLUG.test(d.slug) && string(d.title, 120) && d.title.trim() &&
    string(d.body, MAX_DOC) && (d.space === undefined || (typeof d.space === 'string' && SPACE.test(d.space))) &&
    (d.tags === undefined || (Array.isArray(d.tags) && d.tags.length <= 20 && d.tags.every((x) => string(x, 40))));
}
// v0.5 optional evidence fields (absent on older records)
function docExtra(d) {
  return (d.level === undefined || ['confirmed','unverified','report'].includes(d.level)) &&
    (d.expires === undefined || (string(d.expires, 40) && date(d.expires))) &&
    (d.source === undefined || (string(d.source, 300) && !/[\u0000-\u001f\u007f]/.test(d.source))) &&
    (d.supersedes === undefined || (Array.isArray(d.supersedes) && d.supersedes.length <= 5 && d.supersedes.every((s) => typeof s === 'string' && SLUG.test(s)))) &&
    (d.superseded_by === undefined || (typeof d.superseded_by === 'string' && SLUG.test(d.superseded_by)));
}
function docRecord(d) {
  return docFields(d) && version(d.version) && date(d.updated) &&
    (d.author === undefined || string(d.author, 80)) && (d.note === undefined || string(d.note, 400)) &&
    (d.deletedAt === undefined || d.deletedAt === null || date(d.deletedAt)) &&
    docExtra(d) &&
    Object.keys(d).every((k) => ['slug','title','body','space','tags','version','updated','author','note','deletedAt','level','expires','source','supersedes','superseded_by'].includes(k));
}
function credential(a) {
  return {
    id: a.id, name: a.name, scopes: a.scopes, spaces: a.spaces, ...(Array.isArray(a.writeSpaces) ? { writeSpaces: a.writeSpaces } : {}), created: a.created,
    lastUsed: a.lastUsed || '', revoked: !!a.revoked,
    ...(date(a.expiresAt) || a.expiresAt === null ? { expiresAt: a.expiresAt } : {}),
    ...(Array.isArray(a.ipRanges) ? { ipRanges: a.ipRanges } : {}),
  };
}
function templateProposal(p) {
  if (!obj(p) || !['lesson','result'].includes(p.kind) || !obj(p.payload) || !string(p.slug, 120) || p.payload.id !== p.slug ||
      !p.slug || !string(p.title, 120) || !string(p.body, MAX_DOC) || typeof p.space !== 'string' || !SPACE.test(p.space) || !validDay(p.payload.date)) return false;
  if (p.kind === 'lesson') return string(p.payload.lesson, 2000) && string(p.payload.from, 300) &&
    ['helped','hurt','noise'].includes(p.payload.effect) && Object.keys(p.payload).every((k) => ['id','lesson','from','effect','date'].includes(k));
  return string(p.payload.version, 20) && /^\d+\.\d+\.\d+$/.test(p.payload.version) && string(p.payload.metric, 60) &&
    /^[a-z0-9_.-]+$/i.test(p.payload.metric) && Number.isFinite(p.payload.value) && string(p.payload.note, 500) &&
    Object.keys(p.payload).every((k) => ['id','version','metric','value','note','date'].includes(k));
}
function records(raw) {
  if (!obj(raw) || raw.format !== 'kata-forum-backup-v1' || !date(raw.createdAt) ||
      !obj(raw.records) || !Array.isArray(raw.audit) || raw.audit.length > 1000) refuse('invalid_backup');
  const entries = Object.entries(raw.records);
  if (entries.length > MAX_RECORDS) refuse('backup_too_many_records', 413);
  if (!raw.audit.every((a) => obj(a) && date(a.t) && string(a.actor, 80) && string(a.action, 80) &&
    string(a.detail, 300) && Object.keys(a).every((k) => ['t','actor','action','detail'].includes(k)) && secretFree(a))) refuse('invalid_backup');
  for (const [key, value] of entries) {
    let valid = false;
    if (key.startsWith('d:')) valid = docRecord(value) && key === 'd:' + value.slug;
    if (key.startsWith('h:')) valid = docRecord(value) && key === 'h:' + value.slug + ':' + pad(value.version);
    if (key.startsWith('a:')) valid = obj(value) && typeof value.id === 'string' && AGENT.test(value.id) &&
      key === 'a:' + value.id && string(value.name, 40) && date(value.created) &&
      Array.isArray(value.scopes) && value.scopes.length > 0 && value.scopes.every((s) => ['read','write','propose'].includes(s)) &&
      Array.isArray(value.spaces) && value.spaces.length > 0 && value.spaces.length <= 20 &&
      value.spaces.every((s) => typeof s === 'string' && (s === '*' || SPACE.test(s))) && typeof value.revoked === 'boolean' &&
      (value.expiresAt === undefined || value.expiresAt === null || date(value.expiresAt)) &&
      (value.lastUsed === undefined || value.lastUsed === '' || date(value.lastUsed)) &&
      (value.ipRanges === undefined || Array.isArray(value.ipRanges) && value.ipRanges.length <= 20 && value.ipRanges.every((r) => string(r, 128))) &&
      (value.writeSpaces === undefined || Array.isArray(value.writeSpaces) && value.writeSpaces.length > 0 && value.writeSpaces.length <= 20 &&
        value.writeSpaces.every((s) => typeof s === 'string' && (s === '*' || SPACE.test(s)))) &&
      Object.keys(value).every((k) => ['id','name','scopes','spaces','writeSpaces','created','lastUsed','revoked','expiresAt','ipRanges'].includes(k));
    if (PROPOSAL.test(key)) valid = (value?.kind ? templateProposal(value) : docFields(value)) && key === value.key && AGENT.test(value.agent || '') &&
      string(value.agentName, 80) && string(value.reason || '', 500) && date(value.created) &&
      (value.baseVersion === 0 || version(value.baseVersion)) &&
      docExtra(value) && value.superseded_by === undefined &&
      Object.keys(value).every((k) => ['key','agent','agentName','slug','title','body','space','tags','reason','baseVersion','created','kind','payload','level','expires','source','supersedes'].includes(k));
    if (!valid || !secretFree(value)) refuse('invalid_backup');
  }
  return entries.sort(([a], [b]) => a.localeCompare(b, 'en'));
}

export async function exportBackup(kv, now = Date.now()) {
  kv = budgetedKV(kv);
  const ref = new Set();
  for (const [idx, prefix] of [['docs', 'd:'], ['agents', 'a:'], ['props', '']]) {
    for (const entry of await idxGet(kv, idx)) {
      if (typeof entry !== 'string') refuse('backup_index_invalid', 409);
      ref.add(prefix + entry);
    }
  }
  for (const prefix of PREFIX) for (const key of await listAll(kv, prefix, MAX_RECORDS + 1)) ref.add(key);
  for (const key of [...ref]) {
    if (!key.startsWith('d:')) continue;
    const slug = key.slice(2);
    for (const d of await idxGet(kv, 'i:' + slug)) ref.add('h:' + slug + ':' + pad(d.version));
    if (ref.size > MAX_RECORDS) refuse('backup_too_many_records', 413);
  }
  if (ref.size > MAX_RECORDS) refuse('backup_too_many_records', 413);
  const out = { format: 'kata-forum-backup-v1', createdAt: new Date(now).toISOString(),
    credentials: 'metadata-only: backups contain no hashes; imported credentials are inactive until rotated',
    records: Object.create(null), audit: await idxGet(kv, 'auditlog') };
  let bytes = enc.encode(JSON.stringify(out)).length;
  for (const key of [...ref].sort()) {
    const raw = await kv.get(key);
    if (raw == null) {
      if (key.startsWith('p:')) continue; // proposal retention has its own TTL
      refuse('backup_changed_retry', 409);
    }
    const value = JSON.parse(raw);
    out.records[key] = key.startsWith('a:') ? credential(value) : value;
    bytes += enc.encode(key + JSON.stringify(out.records[key])).length + 8;
    if (bytes >= MAX_BYTES) refuse('backup_too_large', 413);
  }
  records(out); // Do not label a snapshot complete if its restoration schema would reject it.
  const str = JSON.stringify(out);
  if (enc.encode(str).length >= MAX_BYTES) refuse('backup_too_large', 413);
  return str;
}
const attachment = (H, body, date) => H.respond(body, 200, 'application/json; charset=utf-8', {
  ...backupHeaders, 'Content-Disposition': 'attachment; filename="kata-forum-' + date + '.json"',
});
const asStream = (value) => new Response(value).body;
export async function snapshotBackup(kv, now = Date.now()) {
  const date = dayOf(now);
  if (await kv.get('bak:' + date, 'arrayBuffer')) return { date, skipped: true };
  const data = await exportBackup(kv, now);
  const gz = await new Response(asStream(data).pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  if (gz.byteLength >= 25 * 1024 * 1024) refuse('snapshot_too_large', 413);
  await kv.put('bak:' + date, gz, { expirationTtl: 14 * 86400, metadata: { bytes: gz.byteLength } });
  return { date, bytes: gz.byteLength };
}
async function boundedString(stream, max) {
  if (!stream) refuse('invalid_json');
  const reader = stream.getReader();
  const dec = new TextDecoder('utf-8', { fatal: true });
  let n = 0, out = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      n += value.byteLength;
      if (n > max) refuse('body_too_large', 413);
      out += dec.decode(value, { stream: true });
    }
    return out + dec.decode();
  } catch (e) {
    await reader.cancel().catch(() => {});
    if (e instanceof BackupError) throw e;
    refuse('invalid_encoding');
  } finally { reader.releaseLock(); }
}
export async function latestSnapshot(kv) {
  const result = await kv.list({ prefix: 'bak:', limit: 100 });
  const min = dayOf(Date.now() - 13 * DAY), max = dayOf(Date.now());
  return result.keys.map((k) => k.name.slice(4)).filter((x) => validDay(x) && x >= min && x <= max).sort().at(-1) || null;
}
async function snapshotText(kv, date) {
  if (!validDay(date)) refuse('bad_date');
  const gz = await kv.get('bak:' + date, 'arrayBuffer');
  if (!gz) refuse('not_found', 404);
  return boundedString(asStream(gz).pipeThrough(new DecompressionStream('gzip')), MAX_BYTES);
}

export async function planImport(kv, raw, mode = 'missing') {
  if (mode !== 'missing' && mode !== 'restore') refuse('bad_import_mode');
  const incoming = records(raw);
  const live = new Map();
  let liveBytes = 0;
  for (const [key] of incoming) {
    const existingText = (await kv.get(key)) || 'null';
    liveBytes += enc.encode(existingText).length;
    if (liveBytes > MAX_BYTES) refuse('backup_too_large', 413);
    live.set(key, JSON.parse(existingText));
    if (key.startsWith('h:')) {
      const slug = key.split(':')[1], k = 'd:' + slug;
      if (!live.has(k)) {
        const current = (await kv.get(k)) || 'null';
        liveBytes += enc.encode(current).length;
        if (liveBytes > MAX_BYTES) refuse('backup_too_large', 413);
        live.set(k, JSON.parse(current));
      }
    }
  }
  const changes = [], desired = new Map(), expected = new Map(), history = new Map();
  const summary = { mode, add: 0, update: 0, skip: 0, conflicts: 0, writes: 0 };
  const set = (k, v, before = null) => { desired.set(k, v); expected.set(k, before); };
  const remember = (d) => {
    if (!history.has(d.slug)) history.set(d.slug, []);
    history.get(d.slug).push(meta(d));
  };
  const classify = (key, value) => { summary[value]++; changes.push([key, value]); };
  const docChanges = [];
  for (const [key, value] of incoming) {
    const before = live.get(key);
    if (before !== null) {
      if (key.startsWith('h:') && equal(before, value)) remember(before);
      if (key.startsWith('d:') && mode === 'restore' && !equal(before, value)) {
        const comparable = (d) => [d.title, d.body, d.space || 'forum', d.tags || [], !!d.deletedAt];
        if (equal(comparable(before), comparable(value))) { classify(key, 'skip'); continue; }
        const priorKey = 'h:' + before.slug + ':' + pad(before.version);
        const existing = JSON.parse((await kv.get(priorKey)) || 'null');
        if (existing && !equal(existing, before)) { classify(key, 'conflicts'); continue; }
        if (!existing) set(priorKey, before);
        remember(before);
        docChanges.push([key, before, value]);
        classify(key, 'update');
      } else {
        const same = key.startsWith('a:') ? equal(credential(before), value) : equal(before, value);
        classify(key, same ? 'skip' : 'conflicts');
      }
      continue;
    }
    if (key.startsWith('h:')) {
      const slug = value.slug, current = live.get('d:' + slug), included = raw.records['d:' + slug];
      if (current && (!included || !equal(current, included)) || included && value.version >= included.version) {
        classify(key, 'conflicts'); continue;
      }
      remember(value);
    }
    set(key, key.startsWith('a:') ? { ...value, revoked: true } : value);
    classify(key, 'add');
  }
  for (const [idx, prefix] of [['docs','d:'],['agents','a:'],['props','p:']]) {
    const old = await idxGet(kv, idx);
    const next = new Set(old);
    for (const [key] of incoming) if (key.startsWith(prefix) && (live.get(key) || desired.has(key))) {
      next.add(prefix === 'p:' ? key : key.slice(2));
    }
    const list = [...next];
    if (!equal(old, list)) set(idx, list, old.length ? old : null);
  }
  for (const [slug, addition] of history) {
    const key = 'i:' + slug, old = await idxGet(kv, key);
    const map = new Map(old.map((d) => [d.version, d]));
    for (const row of addition) if (!map.has(row.version)) map.set(row.version, row);
    const next = [...map.values()].sort((a, b) => b.version - a.version);
    if (!equal(old, next)) set(key, next, old.length ? old : null);
  }
  const audit = await idxGet(kv, 'auditlog');
  const nextAudit = [...new Map([...audit, ...raw.audit].map((a) => [JSON.stringify(a), a])).values()]
    .sort((a, b) => b.t.localeCompare(a.t));
  if (!equal(audit, nextAudit)) set('auditlog', nextAudit, audit.length ? audit : null);
  const fingerprint = await sha256hex(JSON.stringify([mode, raw, [...live], changes, [...desired], docChanges]));
  summary.writes = desired.size + docChanges.length;
  if (summary.writes > MAX_WRITES) refuse('backup_write_limit', 413);
  if (kv.remaining && 2 * summary.writes + docChanges.length + 2 > kv.remaining()) refuse('backup_operation_limit', 413);
  return { summary: { ...summary, fingerprint, changes }, desired, expected, docChanges };
}

export async function applyImport(kv, plan, now = Date.now()) {
  // KV offers no multi-key transaction. Keep recoverable history first and repair indexes on retry.
  const entries = [...plan.desired];
  const currentOf = async (key) => JSON.parse((await kv.get(key)) || 'null');
  for (const [key, before] of plan.expected) {
    const actual = await currentOf(key);
    if (!equal(actual, before) && !(before === null && Array.isArray(actual) && actual.length === 0)) refuse('backup_changed_retry', 409);
  }
  for (const [key, before] of plan.docChanges) if (!equal(await currentOf(key), before)) refuse('backup_changed_retry', 409);
  entries.sort(([a], [b]) => Number(!a.startsWith('h:')) - Number(!b.startsWith('h:')));
  for (const [key, value] of entries) {
    const opts = key.startsWith('p:') ? { expirationTtl: 60 * 86400 } : undefined;
    await kv.put(key, JSON.stringify(value), opts);
  }
  for (const [key, old, value] of plan.docChanges) {
    if (!equal(await currentOf(key), old)) refuse('backup_changed_retry', 409);
    const next = { ...value, version: old.version + 1, updated: new Date(now).toISOString(),
      author: 'owner', note: '从备份恢复' };
    await kv.put(key, JSON.stringify(next));
  }
  if (entries.some(([key]) => key.startsWith('d:')) || plan.docChanges.length) await kv.put('dmeta', JSON.stringify({ v: 1, stale: true })); // rebuilt on next read
  return plan.summary;
}

export async function backupForMaintainer(kv, H) {
  try { return attachment(H, await exportBackup(kv), dayOf(Date.now())); }
  catch (e) { if (e instanceof BackupError) return H.err(e.code, e.status, backupHeaders); throw e; }
}
export async function backupRoute(req, env, url, path, H, requirePassword) {
  const kv = env.FORUM;
  try {
    if (req.method === 'GET') {
      if (path === '/backup/export') return backupForMaintainer(kv, H);
      if (path === '/backup/snapshot') {
        const date = url.searchParams.get('date');
        return attachment(H, await snapshotText(kv, date), date);
      }
      if (path === '/backup/snapshots') {
        const result = await kv.list({ prefix: 'bak:', limit: 100 });
        const min = dayOf(Date.now() - 13 * DAY), max = dayOf(Date.now());
        const items = result.keys.map((k) => ({ date: k.name.slice(4), bytes: k.metadata?.bytes || null }))
          .filter((k) => validDay(k.date) && k.date >= min && k.date <= max).sort((a,b) => b.date.localeCompare(a.date));
        return H.json({ items }, 200, backupHeaders);
      }
      if (path === '/trash') {
        const items = [];
        for (const slug of await idxGet(kv, 'docs')) {
          const d = await getDoc(kv, slug, true);
          if (d?.deletedAt && Date.parse(d.deletedAt) + 30 * DAY >= Date.now()) items.push({ ...meta(d), deletedAt: d.deletedAt });
        }
        return H.json({ items: items.sort((a,b) => b.deletedAt.localeCompare(a.deletedAt)) }, 200, backupHeaders);
      }
    }
    if (req.method !== 'POST') return H.err('not_found', 404, backupHeaders);
    if (!(req.headers.get('Content-Type') || '').toLowerCase().startsWith('application/json')) refuse('content_type_must_be_json', 415);
    const cap = path.startsWith('/trash/') ? 8192 : MAX_BYTES + 4096;
    if (Number(req.headers.get('Content-Length') || 0) > cap) refuse('body_too_large', 413);
    let b;
    const body = await boundedString(req.body, cap);
    try { b = JSON.parse(body); } catch { refuse('invalid_json'); }
    if (!obj(b)) refuse('invalid_json');
    if (path === '/trash/delete' || path === '/trash/restore') {
      const d = typeof b.slug === 'string' && SLUG.test(b.slug) ? await getDoc(kv, b.slug, true) : null;
      const restore = path.endsWith('/restore');
      if (!d || restore !== !!d.deletedAt || restore && Date.parse(d.deletedAt) + 30 * DAY < Date.now()) refuse('not_found', 404);
      if (b.baseVersion !== d.version) refuse('conflict', 409);
      const now = new Date().toISOString();
      const next = { ...d, deletedAt: restore ? null : now, version: d.version + 1, updated: now,
        author: 'owner', note: restore ? '回收站恢复' : '移入回收站' };
      await putDoc(kv, d, next);
      await audit(kv, 'owner', restore ? 'trash_restore' : 'trash_delete', d.slug);
      return H.json(meta(next), 200, backupHeaders);
    }
    if (path !== '/backup/preview' && path !== '/backup/import') return H.err('not_found', 404, backupHeaders);
    if (path === '/backup/import') {
      if (typeof requirePassword !== 'function') refuse('reauth_required', 428);
      const rejected = await requirePassword(b);
      if (rejected) return rejected;
    }
    let archive;
    if (b.date !== undefined && b.backup !== undefined) refuse('invalid_backup');
    if (b.date !== undefined) {
      const raw = await snapshotText(kv, b.date);
      try { archive = JSON.parse(raw); } catch { refuse('invalid_backup'); }
    } else archive = b.backup;
    const budget = budgetedKV(kv);
    const plan = await planImport(budget, archive, b.mode);
    if (path === '/backup/preview') return H.json(plan.summary, 200, backupHeaders);
    if (typeof b.fingerprint !== 'string' || b.fingerprint !== plan.summary.fingerprint) refuse('backup_changed_retry', 409);
    const result = await applyImport(budget, plan);
    if (result.writes) await audit(kv, 'owner', modeAction(result.mode), String(result.writes));
    return H.json(result, 200, backupHeaders);
  } catch (e) {
    if (e instanceof BackupError) return H.err(e.code, e.status, backupHeaders);
    throw e;
  }
}

// Reuse the exact legacy document/proposal/credential/audit validation on bounded v2 slices.
export function validateArchiveRows(rows) {
  const entities = Object.create(null);
  let entries = [];
  try {
    for (const [key, value] of rows) {
      if (key === 'auditlog') entries = value;
      else entities[key] = value;
    }
    records({ format: 'kata-forum-backup-v1', createdAt: '2026-01-01T00:00:00.000Z', records: entities, audit: entries });
  } catch (e) {
    if (e instanceof BackupError) return false;
    throw e;
  }
  return true;
}
