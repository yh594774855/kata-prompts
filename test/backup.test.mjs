// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import worker from '../worker/src/index.mjs';
import { startSession } from '../worker/src/guard.mjs';
import { exportBackup, snapshotBackup, latestSnapshot, planImport, applyImport } from '../worker/src/backup.mjs';
import { getDoc, allDocs, saveDoc } from '../worker/src/store.mjs';

const ISO = '2026-12-13T12:00:00.000Z';
const OLD = { slug: 'notes', title: 'Notes', body: 'first draft', version: 1, updated: ISO };
const salt = randomBytes(16);
const password = randomBytes(16).toString('hex');
const admin = randomBytes(18).toString('hex');
const O = 'https://kata.example';
function kv(seed = {}) {
  const m = new Map(Object.entries(seed).map(([k,v]) => [k, { value: JSON.stringify(v) }]));
  return { _m: m, writes: 0, async put(k, value, opts = {}) { this.writes++; m.set(k, { value, ...opts }); },
    async get(k) { return m.get(k)?.value ?? null; }, async delete(k) { m.delete(k); },
    async list({ prefix = '' } = {}) { return { list_complete: true, keys: [...m].filter(([k]) => k.startsWith(prefix)).map(([name, x]) => ({name, metadata:x.metadata})) }; } };
}
function makeEnv() {
  return { FORUM: kv({ 'd:notes': OLD, docs: ['notes'] }), INBOX:kv(), ADMIN_TOKEN:admin,
    FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(password,salt,10000,32,'sha256').toString('base64')}`,
    FORUM_SESSION_KEY: randomBytes(32).toString('hex') };
}
function request(env, path, body, cookie, headers = {}) {
  return worker.fetch(new Request(O + path, { method: body ? 'POST' : 'GET', headers: {
    ...(body ? { 'Content-Type':'application/json', Origin: O, 'X-Kata': '1' } : {}), ...(cookie ? { Cookie: cookie } : {}),
    ...headers,
  }, body: body ? JSON.stringify(body) : undefined }), env);
}
const F = '/api/forum';
async function login(env) {
  const r = await request(env, F+'/login', {password}); assert.equal(r.status,200);
  return r.headers.get('Set-Cookie').split(';')[0];
}
async function stepUp(env, cookie) {
  const r = await request(env, F+'/reauth', {password}, cookie); assert.equal(r.status,200);
  return r.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
}

test('archive includes stale-list indexed history, template feedback and credential metadata only', async () => {
  const agent = { id:'12345678', name:'sample agent', created:ISO, scopes:['read'], spaces:['kb'], expiresAt: '2027-01-01T00:00:00.000Z',
    ipRanges: ['192.0.2.0/24'], hash:'test-fixture-only' };
  const key = 'p:1400000000000:abcd';
  const template = { key, kind:'lesson', payload:{id:'sample/template',lesson:'Keep the headings',from:'sample',effect:'helped',date:'2026-12-13'},
    slug:'sample/template', title:'Template lesson', body:'Keep the headings', space:'kb', agent:agent.id, agentName:agent.name,
    reason:'', baseVersion:0, created:ISO };
  const src = kv({ 'd:notes':{ ...OLD, version:2 }, docs:['notes'], 'i:notes':[{ version:1 }], 'h:notes:000001':OLD,
    'agents':[agent.id], 'a:12345678':agent, props:[key], [key]:template, auditlog:[{t:ISO,actor:'owner',action:'save',detail:'Notes'}] });
  src.list = async () => ({keys:[], list_complete:true});
  const backup = JSON.parse(await exportBackup(src));
  assert.equal(Object.keys(backup.records).length,4);
  assert.deepEqual(backup.records['a:12345678'].ipRanges, agent.ipRanges);
  assert.equal('hash' in backup.records['a:12345678'],false);
  const dst = kv();
  const plan = await planImport(dst,backup);
  assert.equal(dst.writes,0);
  await applyImport(dst, plan);
  assert.equal((await getDoc(dst,'notes')).version,2);
  assert.equal(JSON.parse(await dst.get('a:12345678')).revoked,true);
  assert.deepEqual(JSON.parse(await dst.get(key)).payload,template.payload);
  assert.equal((await planImport(dst,backup)).summary.writes,0);
});

test('backup never silently omits absent indexed history or accepts unsupported data', async () => {
  const src = kv({docs:['notes'],'d:notes':OLD,'i:notes':[{version:1}]});
  await assert.rejects(exportBackup(src), /backup_changed_retry/);
  await assert.rejects(exportBackup(kv({'d:notes':{...OLD,version:0}})), /invalid_backup/);
  const dst = kv();
  await assert.rejects(planImport(dst,{format:'kata-forum-backup-v1',createdAt:ISO,records:{unrecognized:{}},audit:[]}),/invalid_backup/);
  assert.equal(dst.writes,0);
});

test('gzip daily snapshot is idempotent, bounded and download retains JSON', async () => {
  const env = makeEnv();
  const result = await snapshotBackup(env.FORUM);
  assert.ok(result.bytes > 0 && result.bytes < 25 * 1024 * 1024);
  assert.equal(env.FORUM._m.get('bak:'+result.date).expirationTtl, 14 * 86400);
  assert.equal((await snapshotBackup(env.FORUM)).skipped,true);
  assert.equal(await latestSnapshot(env.FORUM),result.date);
  const cookie = await login(env);
  const response = await request(env,F+'/backup/snapshot?date='+result.date,undefined,cookie);
  assert.equal(response.status,200);
  assert.match(response.headers.get('Content-Disposition'), /^attachment;/);
  assert.deepEqual((await response.json()).records['d:notes'],OLD);
});

test('token export and session import are isolated; confirmation and fingerprint prevent stale plans', async () => {
  const env = makeEnv();
  assert.equal((await request(env,'/api/kb/backup')).status,401);
  const res = await request(env,'/api/kb/backup',undefined,undefined,{Authorization:'Bearer '+admin});
  assert.equal(res.status,200);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'),null);
  const backup = await res.json();
  const cookie = (await startSession(env, Math.floor(Date.now()/1000) - 6 * 60)).split(';')[0];
  const plan = {backup,mode:'restore'};
  const r = await request(env,F+'/backup/preview',plan,cookie);
  assert.equal(r.status,200);
  const { fingerprint } = await r.json();
  assert.equal((await request(env,F+'/backup/import',{...plan,fingerprint},cookie)).status,428);
  const recent = await stepUp(env,cookie);
  await saveDoc(env.FORUM,{slug:'notes',title:'Notes',body:'different',baseVersion:1,author:'owner'});
  assert.equal((await request(env,F+'/backup/import',{...plan,fingerprint},recent)).status,409);
  const p = await (await request(env,F+'/backup/preview',plan,recent)).json();
  const done = await request(env,F+'/backup/import',{...plan,fingerprint:p.fingerprint},recent);
  assert.equal(done.status,200);
  const restored = await getDoc(env.FORUM,'notes');
  assert.equal(restored.version,3);
  assert.equal(restored.body,OLD.body);
  assert.equal(JSON.parse(await env.FORUM.get('h:notes:000002')).body,'different');
});

test('trash hides document and history, preserves versions and restores by base version', async () => {
  const env = makeEnv(), cookie = await login(env);
  assert.equal((await request(env,F+'/trash/delete',{slug:'notes',baseVersion:1},cookie)).status,200);
  assert.equal(await getDoc(env.FORUM,'notes'),null);
  assert.equal((await allDocs(env.FORUM)).length,0);
  assert.equal((await request(env,F+'/history?slug=notes',undefined,cookie)).status,404);
  assert.equal((await request(env,F+'/trash/restore',{slug:'notes',baseVersion:1},cookie)).status,409);
  const items = (await (await request(env,F+'/trash',undefined,cookie)).json()).items;
  assert.equal(items[0].version,2);
  assert.equal((await request(env,F+'/trash/restore',{slug:'notes',baseVersion:2},cookie)).status,200);
  assert.equal((await getDoc(env.FORUM,'notes')).version,3);
  assert.equal(JSON.parse(await env.FORUM.get('h:notes:000001')).body, OLD.body);
});

test('import remains no-overwrite if a missing record is created after preview', async () => {
  const source = kv({docs:['notes'],'d:notes':OLD});
  const dst = kv();
  const backup = JSON.parse(await exportBackup(source));
  const plan = await planImport(dst,backup);
  await dst.put('d:notes', JSON.stringify({...OLD,body:'local content kept'}));
  const before = dst.writes;
  await assert.rejects(applyImport(dst,plan),/backup_changed_retry/);
  assert.equal(dst.writes,before);
  assert.equal((await getDoc(dst,'notes')).body,'local content kept');
});

test('documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes', async () => {
  const doc = (version) => ({ ...OLD, version, body: 'Synthetic entry ' + version });
  for (const history of [197, 198]) {
    const current = doc(history + 1);
    const historyRows = Array.from({ length: history }, (_, i) => doc(i + 1));
    const source = kv({
      docs: [current.slug], ['d:' + current.slug]: current,
      ['i:' + current.slug]: historyRows.map((row) => ({ version: row.version })).reverse(),
      ...Object.fromEntries(historyRows.map((row) => ['h:' + row.slug + ':' + String(row.version).padStart(6, '0'), row])),
    });
    const raw = await exportBackup(source);
    const backup = JSON.parse(raw);
    const snap = await snapshotBackup(source);
    assert.equal(Object.keys(backup.records).length, history + 1);
    const env = makeEnv();
    env.FORUM = kv();
    env.FORUM._m.set('bak:' + snap.date, source._m.get('bak:' + snap.date));
    const fixtureHeaders = { 'CF-Connecting-IP': '192.0.2.' + history };
    const authenticated = await request(env, F + '/login', { password }, undefined, fixtureHeaders);
    assert.equal(authenticated.status, 200);
    const cookie = authenticated.headers.get('Set-Cookie').split(';')[0];
    const fileRequest = { backup, mode: 'restore' };
    const dailyRequest = { date: snap.date, mode: 'restore' };
    let dailyPreview;
    for (const input of [fileRequest, dailyRequest]) {
      const oldWrites = env.FORUM.writes;
      const response = await request(env, F + '/backup/preview', input, cookie, fixtureHeaders);
      const json = await response.json();
      assert.equal(env.FORUM.writes, oldWrites);
      assert.equal(response.status, history === 197 ? 200 : 413);
      assert.equal(history === 197 ? json.writes : json.error, history === 197 ? 200 : 'backup_write_limit');
      if (input === dailyRequest) dailyPreview = json;
      console.log(JSON.stringify({ history, records: history + 1, bytes: Buffer.byteLength(raw),
        gzipBytes: snap.bytes, method: input.date ? 'snapshot' : 'file', wouldWrite: history + 3,
        status: response.status, result: json.writes ?? json.error, destinationWrites: 0 }));
    }
    if (history === 197) {
      const oldWrites = env.FORUM.writes;
      const done = await request(env, F + '/backup/import', { ...dailyRequest, fingerprint: dailyPreview.fingerprint }, cookie, fixtureHeaders);
      assert.equal(done.status, 200);
      assert.deepEqual(await getDoc(env.FORUM, current.slug), current);
      assert.equal([...env.FORUM._m.keys()].filter((name) => name.startsWith('h:')).length, history);
      console.log(JSON.stringify({ applied: done.status, plannedWrites: 200, actualWrites: env.FORUM.writes - oldWrites, historicalVersionsRestored: history }));
    }
  }
});
