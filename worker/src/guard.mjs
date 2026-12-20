// SPDX-License-Identifier: AGPL-3.0-or-later
import { b64u, eqStr, randId, today, audit } from './store.mjs';
const DAY = 86400000;
const IDLE = 30 * 60, ABSOLUTE = 12 * 3600, RECENT = 5 * 60;
const enc = new TextEncoder();
const SESSION = '__Host-kf';
const STEP = '__Host-kfr';
const nowSec = () => Math.floor(Date.now() / 1000);
const generation = async (kv) => (await kv.get('sessgen')) || '0';
async function sign(env, payload) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.FORUM_SESSION_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(payload)));
}
function cookie(name, value, age) {
  return `${name}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`;
}
function extract(req, name) {
  return (req.headers.get('Cookie') || '').split(';').map((x) => x.trim()).find((x) => x.startsWith(name + '='))?.slice(name.length + 1) || '';
}
export async function renewSession(env, { born, nonce, gen }, now = nowSec()) {
  const idle = Math.min(born + ABSOLUTE, now + IDLE);
  const value = `${born}.${idle}.${nonce}`;
  return cookie(SESSION, `${value}.${await sign(env, `session:${gen}:${value}`)}`, Math.max(0, idle - now));
}
export async function recentCookie(env, session, now = nowSec()) {
  const expiry = Math.min(now + RECENT, session.born + ABSOLUTE);
  return cookie(STEP, `${expiry}.${await sign(env, `reauth:${session.gen}:${session.nonce}:${expiry}`)}`, Math.max(0, expiry - now));
}
export const invalidSessionCookie = () => cookie(SESSION, '', 0);
export async function startSession(env, now = nowSec()) {
  // A freshly supplied password is itself the first five minutes of authorization.
  return renewSession(env, { born: now, nonce: randId(16), gen: await generation(env.FORUM) }, now);
}
export async function readSession(req, env, now = nowSec()) {
  const m = /^(\d{1,12})\.(\d{1,12})\.([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/.exec(extract(req, SESSION));
  if (!m) return null; // A previous-format cookie has no verifiable idle state: sign in once on upgrade.
  const [, born, idle, nonce, signature] = m;
  if (+born > now || +idle <= now || +idle > +born + ABSOLUTE || +idle > now + IDLE) return null;
  const gen = await generation(env.FORUM);
  if (!eqStr(await sign(env, `session:${gen}:${born}.${idle}.${nonce}`), signature)) return null;
  return { born: +born, idle: +idle, nonce, gen };
}
export async function recentlyAuthenticated(req, env, session, now = nowSec()) {
  if (now - session.born < RECENT) return true;
  const m = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(extract(req, STEP));
  return Boolean(m && +m[1] > now && +m[1] <= Math.min(now + RECENT, session.born + ABSOLUTE) &&
    eqStr(await sign(env, `reauth:${session.gen}:${session.nonce}:${m[1]}`), m[2]));
}

function ipv4(value) {
  const xs = value.split('.');
  if (xs.length !== 4 || xs.some((s) => !/^(?:0|[1-9]\d{0,2})$/.test(s) || +s > 255)) return null;
  return xs.reduce((n, x) => (n << 8n) | BigInt(x), 0n);
}
function address(value) {
  if (typeof value !== 'string' || value.length > 45) return null;
  if (!value.includes(':')) { const n = ipv4(value); return n == null ? null : { bits: 32, n }; }
  if (value.includes('.')) {
    const i = value.lastIndexOf(':'), n = ipv4(value.slice(i + 1));
    if (n == null) return null;
    value = value.slice(0, i + 1) + (n >> 16n).toString(16) + ':' + (n & 65535n).toString(16);
  }
  const groups = value.toLowerCase().split('::');
  if (groups.length > 2) return null;
  let xs = groups[0] ? groups[0].split(':') : [];
  if (groups.length === 2) {
    const rhs = groups[1] ? groups[1].split(':') : [];
    const blanks = 8 - xs.length - rhs.length;
    if (blanks < 1) return null;
    xs = xs.concat(Array(blanks).fill('0'), rhs);
  }
  if (xs.length !== 8 || xs.some((s) => !/^[0-9a-f]{1,4}$/.test(s))) return null;
  return { bits: 128, n: xs.reduce((n, x) => (n << 16n) | BigInt('0x' + x), 0n) };
}
function network(range) {
  if (typeof range !== 'string') return null;
  const m = /^([^/]+)\/(0|[1-9]\d{0,2})$/.exec(range.trim());
  if (!m) return null;
  const a = address(m[1]);
  if (!a || +m[2] > a.bits) return null;
  const shift = BigInt(a.bits - +m[2]);
  return { bits: a.bits, shift, prefix: a.n >> shift };
}
export function credentialOptions(b, create = false, now = Date.now()) {
  const options = {};
  if (create || b.expiresAt !== undefined) {
    if (b.expiresAt == null || b.expiresAt === '') {
      if (create) options.expiresAt = new Date(now + 180 * DAY).toISOString();
      else return null; // don't silently remove an expiry
    } else {
      const v = b.expiresAt;
      if (typeof v !== 'string') return null;
      const parsed = /^\d{4}-\d\d-\d\d$/.test(v) ? v + 'T23:59:59.999Z' : v;
      const t = Date.parse(parsed);
      if (!Number.isFinite(t) || t <= now || new Date(t).toISOString() !== parsed) return null;
      options.expiresAt = parsed;
    }
  }
  if (b.ipRanges !== undefined) {
    if (!Array.isArray(b.ipRanges) || b.ipRanges.length > 20 || !b.ipRanges.every(network)) return null;
    options.ipRanges = [...new Set(b.ipRanges.map((s) => s.trim()))];
  }
  return options;
}
export function expired(a, now = Date.now()) {
  return a.expiresAt != null && !(Date.parse(a.expiresAt) > now);
}
export function allowedIP(a, ip) {
  if (a.ipRanges == null) return true;
  if (!Array.isArray(a.ipRanges)) return false;
  if (!a.ipRanges.length) return true;
  const addr = address(ip);
  return Boolean(addr && a.ipRanges.some((s) => {
    const net = network(s);
    return net && net.bits === addr.bits && addr.n >> net.shift === net.prefix;
  }));
}

export const DAILY_AGENT_WRITES = 20;
const METER_TTL = 8 * 86400;
const keyed = new Map();
const pendingReads = new Map();
function serialize(key, action) {
  const previous = keyed.get(key) || Promise.resolve();
  const next = previous.then(action, action);
  keyed.set(key, next);
  return next.finally(() => { if (keyed.get(key) === next) keyed.delete(key); });
}
const meterKey = (id, day = today()) => `am:${id}:${day}`;
const readMeter = async (kv, key) => JSON.parse((await kv.get(key)) || '{}');
export async function observeRead(kv, id, now = Date.now()) {
  const key = meterKey(id, new Date(now).toISOString().slice(0, 10));
  return serialize(key, async () => {
    const state = await readMeter(kv, key);
    const hour = Math.floor(now / 3600000);
    if (pendingReads.size >= 1000 && !pendingReads.has(key)) pendingReads.delete(pendingReads.keys().next().value);
    const pending = (pendingReads.get(key) || 0) + 1;
    pendingReads.set(key, pending);
    if (state.lastReadHour === hour) return;
    await kv.put(key, JSON.stringify({ ...state, lastReadHour: hour, reads: (state.reads || 0) + pending, lastUsed: new Date(now).toISOString() }), { expirationTtl: METER_TTL });
    pendingReads.delete(key);
  });
}
export async function reserveWrite(kv, id, now = Date.now()) {
  const key = meterKey(id, new Date(now).toISOString().slice(0, 10));
  return serialize(key, async () => {
    const state = await readMeter(kv, key);
    if ((state.writes || 0) >= DAILY_AGENT_WRITES) return false;
    await kv.put(key, JSON.stringify({ ...state, writes: (state.writes || 0) + 1, lastUsed: new Date(now).toISOString() }), { expirationTtl: METER_TTL });
    return true;
  });
}
export async function usageFor(kv, a, now = Date.now()) {
  const states = await Promise.all(Array.from({ length: 7 }, async (_, days) => {
    const key = meterKey(a.id, new Date(now - days * DAY).toISOString().slice(0, 10));
    return serialize(key, async () => {
      const saved = await readMeter(kv, key);
      return { ...saved, reads: (saved.reads || 0) + (pendingReads.get(key) || 0) };
    });
  }));
  return states.reduce((r, x) => ({
    reads: r.reads + (x.reads || 0), writes: r.writes + (x.writes || 0),
    lastUsed: r.lastUsed > (x.lastUsed || '') ? r.lastUsed : x.lastUsed || '', approximate: true,
  }), { reads: 0, writes: 0, lastUsed: a.lastUsed || '', approximate: true });
}
export async function noteLogin(env, ip, suppliedCountry, now = Date.now()) {
  const country = /^[A-Z]{2}$/.test(suppliedCountry || '') ? suppliedCountry : '';
  const a = address(ip);
  const masked = a ? String(a.n >> BigInt(a.bits === 32 ? 8 : 64)) : '';
  const net = masked ? (await sign(env, `network:${a.bits}:${masked}`)).slice(0, 22) : '';
  const prev = JSON.parse((await env.FORUM.get('login-known-v1')) || '{"countries":[],"networks":[]}');
  const newCountry = country && !prev.countries.includes(country);
  const newNetwork = net && !prev.networks.includes(net);
  if (newCountry || newNetwork) {
    const at = new Date(now).toISOString();
    const alerted = prev.countries.length > 0 || prev.networks.length > 0;
    const next = {
      countries: newCountry ? [country, ...prev.countries].slice(0, 30) : prev.countries,
      networks: newNetwork ? [net, ...prev.networks].slice(0, 30) : prev.networks,
      alert: alerted ? { at, country, newCountry: Boolean(newCountry), newNetwork: Boolean(newNetwork) } : prev.alert || null,
    };
    await env.FORUM.put('login-known-v1', JSON.stringify(next));
    if (alerted) {
      await audit(env.FORUM, 'owner', 'login_unusual', [newCountry ? `新国家：${country}` : '', newNetwork ? '新网段' : ''].filter(Boolean).join('；'));
      return;
    }
  }
  await audit(env.FORUM, 'owner', 'login', country);
}
