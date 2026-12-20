// SPDX-License-Identifier: AGPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedIP, credentialOptions, expired, readSession, startSession, renewSession, recentCookie,
  recentlyAuthenticated, observeRead, reserveWrite, usageFor, DAILY_AGENT_WRITES, noteLogin } from '../worker/src/guard.mjs';

const mkKV = () => {
  const m = new Map(), writes = [];
  return { get: async (k) => m.get(k) ?? null, put: async (k, v) => { m.set(k, v); writes.push(k); },
    list: async ({ prefix = '' }) => ({ keys: [...m.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })), list_complete: true }), m, writes };
};
const envOf = () => ({ FORUM: mkKV(), FORUM_SESSION_KEY: 'local-ephemeral-fixture-key-not-a-deployment-value' });
const at = Date.UTC(2026, 0, 2, 12);
const reqOf = (...values) => new Request('https://local.invalid', { headers: { Cookie: values.map((v) => v.split(';')[0]).join('; ') } });

test('default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed', () => {
  assert.equal(credentialOptions({}, true, at).expiresAt, '2026-07-01T12:00:00.000Z');
  assert.deepEqual(credentialOptions({}, false, at), {});
  assert.equal(credentialOptions({ expiresAt: '2026-02-30' }, true, at), null);
  assert.equal(credentialOptions({ expiresAt: '2026-01-01' }, true, at), null);
  assert.equal(credentialOptions({ expiresAt: '2026-01-03' }, false, at).expiresAt, '2026-01-03T23:59:59.999Z');
  assert.equal(expired({ expiresAt: 'bad' }, at), true);
  assert.equal(expired({ expiresAt: '2026-01-02T12:00:00.000Z' }, at), true);
  assert.equal(expired({}, at), false);
});

test('CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling', () => {
  const a = credentialOptions({ ipRanges: ['192.0.2.0/24', '2001:db8::/32'] }, false, at);
  assert.equal(allowedIP({}, ''), true);
  assert.equal(allowedIP(a, '192.0.2.1'), true);
  assert.equal(allowedIP(a, '198.51.100.1'), false);
  assert.equal(allowedIP(a, '2001:db8:1::1'), true);
  assert.equal(allowedIP(a, '2001:db9:1::1'), false);
  assert.equal(allowedIP(a, 'bad'), false);
  assert.equal(credentialOptions({ ipRanges: ['2001:db8::/129'] }, false, at), null);
});

test('idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both', async () => {
  const env = envOf(), t = at / 1000, first = await startSession(env, t);
  const req = reqOf(first), active = await readSession(req, env, t + 299);
  assert.ok(active);
  assert.equal(await recentlyAuthenticated(req, env, active, t + 299), true);
  assert.equal(await recentlyAuthenticated(req, env, active, t + 300), false);
  assert.equal(await readSession(req, env, t + 1800), null);
  const continued = await renewSession(env, active, t + 1500);
  const next = await readSession(reqOf(continued), env, t + 2400);
  assert.ok(next);
  const recent = await recentCookie(env, next, t + 2400);
  assert.equal(await recentlyAuthenticated(reqOf(continued, recent), env, next, t + 2699), true);
  assert.equal(await recentlyAuthenticated(reqOf(continued, recent), env, next, t + 2700), false);
  assert.equal(await recentlyAuthenticated(reqOf(continued, recent), env, { ...next, nonce: 'other-session' }, t + 2600), false);
  await env.FORUM.put('sessgen', '1');
  assert.equal(await readSession(reqOf(continued, recent), env, t + 2500), null);
});

test('daily quota refuses extra local writes and coalesces read writes on one daily meter', async () => {
  const kv = mkKV(), id = '0000feed';
  for (let i = 0; i < 8; ++i) await observeRead(kv, id, at + i);
  assert.equal(kv.writes.length, 1);
  await observeRead(kv, id, at + 3600000);
  assert.equal(kv.writes.length, 2);
  const allowed = await Promise.all(Array.from({ length: DAILY_AGENT_WRITES + 1 }, () => reserveWrite(kv, id, at + 3600000)));
  assert.equal(allowed.filter(Boolean).length, DAILY_AGENT_WRITES);
  const usage = await usageFor(kv, { id }, at + 3600000);
  assert.equal(usage.reads, 9);
  assert.equal(usage.writes, DAILY_AGENT_WRITES);
  assert.equal(usage.approximate, true);
  assert.equal(await reserveWrite(kv, id, at + 86400000), true);
});

test('known login learns one network, new network is audited without a raw address', async () => {
  const env = envOf();
  await noteLogin(env, '192.0.2.8', 'US', at);
  await noteLogin(env, '192.0.2.9', 'US', at + 1);
  let data = JSON.parse(await env.FORUM.get('login-known-v1'));
  assert.equal(data.alert, null);
  assert.equal(data.networks.length, 1);
  await noteLogin(env, '198.51.100.9', 'JP', at + 2);
  data = JSON.parse(await env.FORUM.get('login-known-v1'));
  assert.equal(data.alert.newCountry, true);
  assert.equal(data.alert.newNetwork, true);
  const serialized = JSON.stringify([...env.FORUM.m.values()]);
  assert.ok(serialized.includes('login_unusual'));
  assert.ok(!serialized.includes('192.0.2'));
  assert.ok(!serialized.includes('198.51.100'));
});

test('worker requires step-up for sensitive changes and retains valid credential metadata', async () => {
  const { pbkdf2Sync, randomBytes } = await import('node:crypto');
  const { default: worker } = await import('../worker/src/index.mjs');
  const env = envOf();
  const pwd = randomBytes(12).toString('hex'), salt = randomBytes(16);
  env.FORUM_PW = `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(pwd, salt, 10000, 32, 'sha256').toString('base64')}`;
  const started = await startSession(env, Math.floor(Date.now() / 1000) - 400);
  const origin = 'https://local.invalid';
  const call = (path, { body, cookie = '', token = '', ip = '192.0.2.1' } = {}) => worker.fetch(new Request(origin + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'CF-Connecting-IP': ip, ...(cookie ? { Cookie: cookie } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json', 'X-Kata': '1', Origin: origin } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }), env);
  const before = started.split(';')[0];
  const body = { name: 'Test agent', scopes: ['read'], spaces: ['kb'], ipRanges: ['192.0.2.0/24'] };
  assert.equal((await call('/api/forum/agents/create', { body, cookie: before })).status, 428);
  const r = await call('/api/forum/reauth', { body: { password: pwd }, cookie: before });
  assert.equal(r.status, 200);
  assert.equal(r.headers.getSetCookie().length, 2);
  const cookie = r.headers.getSetCookie().map((v) => v.split(';')[0]).join('; ');
  const created = await call('/api/forum/agents/create', { body, cookie });
  assert.equal(created.status, 201);
  const a = await created.json();
  assert.ok(Date.parse(a.expiresAt) > Date.now() + 179 * 86400000);
  assert.equal((await call('/api/kb/me', { token: a.token })).status, 200);
  assert.equal((await call('/api/kb/me', { token: a.token, ip: '198.51.100.2' })).status, 401);
  const key = `a:${a.id}`;
  const saved = JSON.parse(await env.FORUM.get(key));
  assert.equal(saved.token, undefined);
  assert.ok(!JSON.stringify(saved).includes(a.token));
  saved.expiresAt = new Date(Date.now() - 1000).toISOString();
  await env.FORUM.put(key, JSON.stringify(saved));
  assert.equal((await call('/api/kb/me', { token: a.token })).status, 401);
  assert.equal((await call('/api/forum/dashboard', { cookie })).status, 200);
});

test('read body caps UTF-8 bytes across chunks before JSON decoding completes', async () => {
  const { readBody } = await import('../worker/src/store.mjs');
  const bytes = new TextEncoder().encode(JSON.stringify({ title: '文'.repeat(8) }));
  const make = () => new Request('https://local.invalid', { method: 'POST', duplex: 'half',
    headers: { 'Content-Type': 'application/json' },
    body: new ReadableStream({ start(c) { c.enqueue(bytes.slice(0, 12)); c.enqueue(bytes.slice(12)); c.close(); } }) });
  const err = (code, status) => Object.assign(new Error(code), { code, status });
  const parsed = await readBody(make(), bytes.length, err);
  assert.equal(parsed.title, '文'.repeat(8));
  await assert.rejects(() => readBody(make(), bytes.length - 1, err), { status: 413, code: 'body_too_large' });
});
