// SPDX-License-Identifier: AGPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import worker from '../worker/src/index.mjs';
import { sha256hex } from '../worker/src/store.mjs';

function kv() {
  const rows = new Map();
  return { put: async (key, value) => rows.set(key, value), get: async (key) => rows.get(key) ?? null,
    delete: async (key) => rows.delete(key), list: async ({prefix = ''} = {}) => ({list_complete: true,
      keys: [...rows.keys()].filter((key) => key.startsWith(prefix)).map((name) => ({name}))}), rows };
}
async function fixture() {
  const password = randomBytes(12).toString('base64url'), salt = randomBytes(16);
  const env = { FORUM: kv(), INBOX: kv(), FORUM_SESSION_KEY: randomBytes(32).toString('hex'),
    FORUM_PW: `pbkdf2$10000$${salt.toString('base64')}$${pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('base64')}` };
  const origin = 'https://local.example.test';
  const doc = (slug, title, body, space, tags) => ({slug, title, body, space, tags, updated: '2026-12-01', version: 2});
  const docs = [doc('window-note', '窗口管理', '调度过程可恢复。今天记录窗口记录。', 'forum', ['日历']),
    doc('body-match', '值班指南', '含窗口管理和调度两词。', 'forum', ['备份']), doc('hidden', '窗口管理', '私有值班记录', 'private', [])];
  for (const d of docs) await env.FORUM.put(`d:${d.slug}`, JSON.stringify(d));
  await env.FORUM.put('docs', JSON.stringify(docs.map((d) => d.slug)));
  await env.FORUM.put('i:window-note', JSON.stringify([
    {version: 1, title: '共享旧标题', space: 'forum', body: 'never return historical body'},
    {version: 0, title: '其他空间旧标题', space: 'private'}
  ]));
  async function mint(scopes, spaces) {
    const id = randomBytes(4).toString('hex'), secret = randomBytes(32).toString('base64url');
    await env.FORUM.put(`a:${id}`, JSON.stringify({id, name: 'fixture-agent', hash: await sha256hex(secret), scopes, spaces}));
    return `kb_${id}_${secret}`;
  }
  let cookie;
  const request = (path, body, token) => worker.fetch(new Request(origin + path, {method: body ? 'POST' : 'GET',
    headers: {...(body ? {'Content-Type': 'application/json', Origin: origin, 'X-Kata': '1'} : {}),
      ...(cookie ? {Cookie: cookie} : {}), ...(token ? {Authorization: `Bearer ${token}`} : {})},
    body: body ? JSON.stringify(body) : undefined}), env);
  const rpc = async (token, method, params = {}) => (await request('/kb/mcp', {jsonrpc:'2.0', id:1, method, params}, token)).json();
  const login = async () => { const r = await request('/api/forum/login', {password}); assert.equal(r.status, 200); cookie = r.headers.get('Set-Cookie').split(';')[0]; };
  return {env, mint, rpc, request, login};
}

test('KB resources reveal only visible current docs; unknown and other-space are equivalent', async () => {
  const {mint, rpc} = await fixture();
  const read = await mint(['read'], ['forum']);
  assert.ok((await rpc(read, 'initialize')).result.capabilities.resources);
  const discover = (await rpc(read, 'resources/list')).result.resources;
  assert.deepEqual(discover.map((r) => r.uri), ['kb://body-match', 'kb://window-note']);
  const own = (await rpc(read, 'resources/read', {uri:'kb://window-note'})).result.contents[0];
  assert.equal(own.mimeType, 'text/markdown');
  assert.match(own.text, /调度过程可恢复/);
  const hidden = (await rpc(read, 'resources/read', {uri:'kb://hidden'})).error;
  const absent = (await rpc(read, 'resources/read', {uri:'kb://unknown'})).error;
  assert.deepEqual(hidden, absent);
  const propose = await mint(['propose'], ['forum']);
  assert.equal((await rpc(propose, 'initialize')).result.capabilities.resources, undefined);
  assert.equal((await rpc(propose, 'resources/list')).error.code, -32601);
});

test('KB history is space-filtered metadata and search ranks title plus Chinese fallback', async () => {
  const {mint, rpc, request} = await fixture();
  const read = await mint(['read'], ['forum']);
  const history = (await rpc(read, 'tools/call', {name:'kb_history', arguments:{slug:'window-note'}})).result.structuredContent;
  assert.equal(history.current, 2);
  assert.deepEqual(history.items.map((r) => r.title), ['共享旧标题']);
  assert.equal(history.items[0].body, undefined);
  const search = async (args) => (await rpc(read, 'tools/call', {name:'kb_search', arguments:args})).result.structuredContent.items;
  const result = await search({query:'窗口管理 调度'});
  assert.equal(result[0].slug, 'window-note');
  assert.ok(result[0].score > result[1].score && result[0].snippet.includes('调度'));
  assert.deepEqual((await search({query:'窗口管理', tag:'备份', space:'forum'})).map((r) => r.slug), ['body-match']);
  // v0.5: two-character pieces stand in for a missing whole phrase; unrelated questions return nothing
  assert.ok((await search({query:'窗口管理的调度怎么做'})).some((r) => r.slug === 'window-note'));
  assert.deepEqual(await search({query:'红烧肉怎么做才好吃'}), []);
  const r = await request('/api/kb/search?q=%E7%AA%97%E5%8F%A3&tag=%E6%97%A5%E5%8E%86', undefined, read);
  assert.deepEqual((await r.json()).items.map((row) => row.slug), ['window-note']);
});

test('KB lesson/result waits for owner approval before any private inbox write', async () => {
  const {env, mint, rpc, request, login} = await fixture();
  const propose = await mint(['propose'], ['forum']);
  const call = async (name, args) => (await rpc(propose, 'tools/call', {name, arguments:args})).result.structuredContent;
  const lesson = await call('submit_lesson', {id:'writing/demo', lesson:'Check instruction order.', effect:'helped'});
  const result = await call('record_result', {id:'writing/demo', version:'1.0.0', metric:'examples_seen', value:2});
  assert.ok(lesson.queued && result.queued);
  assert.equal(env.INBOX.rows.size, 0);
  await login();
  const proposed = await (await request('/api/forum/proposals')).json();
  assert.deepEqual(new Set(proposed.items.map((r) => r.kind)), new Set(['lesson','result']));
  const invalid = await request('/api/forum/proposals/approve', {key:lesson.queued, body: '{"lesson":4}'});
  assert.equal(invalid.status, 400);
  assert.equal(env.INBOX.rows.size, 0);
  const adopted = await request('/api/forum/proposals/approve', {key:lesson.queued, body: JSON.stringify({
    id:'writing/demo', lesson:'Check instruction order and title.', effect:'helped'})});
  assert.equal(adopted.status, 200);
  const item = JSON.parse(env.INBOX.rows.get((await adopted.json()).queued));
  assert.equal(item.lesson, 'Check instruction order and title.');
  assert.equal(item.agent, 'fixture-agent');
  assert.equal((await request('/api/forum/proposals/reject', {key:result.queued})).status, 200);
  assert.equal(env.INBOX.rows.size, 1);
});
