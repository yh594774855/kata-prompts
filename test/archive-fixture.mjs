// SPDX-License-Identifier: AGPL-3.0-or-later
// Isolated KV model for archive capacity and recovery tests; not a Cloudflare emulator.
const utf8 = new TextEncoder();
const decode = new TextDecoder();
const DAY = 86_400_000;
const bytes = (x) => x instanceof ArrayBuffer ? new Uint8Array(x).slice() :
  ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength).slice() : utf8.encode(x);
const syntheticError = (message, status) => Object.assign(new Error(message), { code: message, status });

export function archiveKV(seed = {}, { perKeyMs = 0, strict = false, dailyBudget = Infinity,
    pageSize = 1000, now = () => Date.now(), failWrite } = {}) {
  const gap = perKeyMs || (strict ? 1000 : 0);
  const map = new Map(Object.entries(seed).map(([key, value]) =>
    [key, {value: typeof value === 'string' || value instanceof ArrayBuffer || ArrayBuffer.isView(value) ? value : JSON.stringify(value)}]));
  const cursors = new Map(), lastWrite = new Map(), writesByDay = new Map();
  const stats = { reads: 0, lists: 0, attempts: 0, writes: 0, rejected: 0, writesByDay, operations: [] };
  let offset = 0, cursorId = 0, pending = Promise.resolve();
  const tick = () => (typeof now === 'function' ? now() : now) + offset;
  function row(key, at) {
    const value = map.get(key);
    if (value?.expiration != null && value.expiration <= at) {
      map.delete(key);
      return undefined;
    }
    return value;
  }
  async function mutate(op, key, value, opts) {
    const at = tick(), attempt = ++stats.attempts, day = Math.floor(at / DAY);
    const event = { op, key, attempt, at, day, ok: false };
    stats.operations.push(event);
    try {
      if (at - (lastWrite.get(key) ?? -Infinity) < gap) throw syntheticError('fixture_per_key_limit', 429);
      const used = writesByDay.get(day) ?? 0;
      if (used >= dailyBudget) throw syntheticError('fixture_daily_write_limit', 429);
      if (await failWrite?.({ key, value, op, attempt, at })) throw syntheticError('fixture_write_failed', 503);
      if (op === 'put') {
        const expiration = opts.expirationTtl == null ?
          opts.expiration == null ? undefined : opts.expiration * 1000 : at + opts.expirationTtl * 1000;
        map.set(key, { ...opts, value: typeof value === 'string' ? value : bytes(value), expiration });
      } else map.delete(key);
      lastWrite.set(key, at);
      writesByDay.set(day, used + 1);
      stats.writes++;
      event.ok = true;
    } catch (e) { stats.rejected++; event.error = e.code || e.message; throw e; }
  }
  function write(...args) {
    const operation = pending.then(() => mutate(...args));
    pending = operation.catch(() => {});
    return operation;
  }
  return {
    map, _m: map, stats, get writes() { return stats.writes; }, advance(ms) { offset += ms; return tick(); },
    async get(key, options = 'text') {
      stats.reads++;
      const stored = row(key, tick());
      if (!stored) return null;
      const type = typeof options === 'string' ? options : options?.type || 'text';
      const value = stored.value;
      if (type === 'arrayBuffer') return bytes(value).buffer;
      if (type === 'stream') return new Response(typeof value === 'string' ? value : bytes(value)).body;
      const raw = typeof value === 'string' ? value : decode.decode(bytes(value));
      return type === 'json' ? JSON.parse(raw) : raw;
    },
    async put(key, value, opts = {}) { return write('put', key, value, opts); },
    async delete(key) { return write('delete', key); },
    async list({ prefix = '', cursor, limit = 1000 } = {}) {
      stats.lists++;
      const from = cursor == null ? { prefix, last: '' } : cursors.get(cursor);
      if (!from || from.prefix !== prefix) throw syntheticError('fixture_invalid_cursor', 400);
      const at = tick();
      const names = [...map.keys()].sort().filter((name) => name.startsWith(prefix) && name > from.last && row(name, at));
      const page = names.slice(0, Math.max(1, Math.min(pageSize, limit, 1000)));
      const keys = page.map((name) => {
        const stored = row(name, at);
        return {name, ...(stored.metadata === undefined ? {} : {metadata: stored.metadata}),
          ...(stored.expiration === undefined ? {} : {expiration: Math.floor(stored.expiration / 1000)})};
      });
      if (page.length === names.length) return { keys, list_complete: true };
      const next = 'fixture-page-' + ++cursorId;
      cursors.set(next, { prefix, last: page.at(-1) });
      return { keys, list_complete: false, cursor: next };
    },
  };
}

export function versionedFixture(count = 2000) {
  if (!Number.isSafeInteger(count) || count < 0) throw new RangeError('Invalid historical version count');
  const slug = 'notes', updated = '2026-12-13T12:00:00.000Z', author = 'fixture';
  const doc = (version) => ({ slug, title: 'Synthetic archive notes', body: 'Fixture version ' + version,
    version, updated, author, space: 'kb', note: 'Generated test fixture' });
  const history = Array.from({ length: count }, (_, i) => doc(i + 1));
  return {
    docs: [slug], ['d:' + slug]: doc(count + 1),
    ['i:' + slug]: history.slice(-500).reverse().map(({ body, ...item }) => ({ ...item, size: body.length })),
    ...Object.fromEntries(history.map((version) => [
      'h:' + slug + ':' + String(version.version).padStart(6, '0'), version])),
  };
}
