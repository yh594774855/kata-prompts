// SPDX-License-Identifier: AGPL-3.0-or-later
// v0.5: prompt catalog + weighted search, knowledge-base changes cursor, evidence level / expiry,
// supersedes, start-of-task context pack, source field, and backup schema for the new fields.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import worker from '../worker/src/index.mjs';
import { sha256hex, rebuildMetaIndex, summarize } from '../worker/src/store.mjs';
import { exportBackup, planImport, applyImport } from '../worker/src/backup.mjs';
import { queryTokens, rankDocs } from '../src/textsearch.mjs';

function kv() {
  const rows = new Map(); const stats = { gets: 0, puts: 0, lists: 0 };
  return { rows, stats, put: async (k, v) => { stats.puts++; rows.set(k, v); }, get: async (k) => { stats.gets++; return rows.get(k) ?? null; },
    delete: async (k) => rows.delete(k), list: async ({ prefix = '' } = {}) => { stats.lists++; return { list_complete: true,
      keys: [...rows.keys()].filter((k) => k.startsWith(prefix)).sort().map((name) => ({ name })) }; } };
}
const DAY = 86400000;
async function fixture() {
  const env = { FORUM: kv(), INBOX: kv() };
  const doc = (slug, title, body, space, extra = {}) => ({ slug, title, body, space, tags: [], updated: '2026-12-20T00:00:00.000Z', version: 1, author: 'owner', ...extra });
  const docs = [
    doc('kb-guide', '团队经验库 使用规则', '# 规则\n\n## 空间\n- 所有人能读全部文档。\n- 改别人的文档会被拒绝。\n1. 开工先搜。', 'shared'),
    doc('old-lesson', '超算作业的三个坑', '- 作业脚本先在登录节点干跑一遍，避免排队半天才报错。', 'shared'),
    doc('a-log', 'agent-a 心得日志', '### 2026-12-20\n- 做了什么：把截图读数改成一条命令，耗时 651s 到 12s。', 'ag-agent-a'),
    doc('b-log', 'agent-b 心得日志', '- 做了什么：B 的私事', 'ag-agent-b'),
    doc('secret-plan', '私密计划', '只有 owner 能看', 'private'),
  ];
  for (const d of docs) await env.FORUM.put(`d:${d.slug}`, JSON.stringify(d));
  await env.FORUM.put('docs', JSON.stringify(docs.map((d) => d.slug)));
  async function mint(name, spaces, writeSpaces) {
    const id = randomBytes(4).toString('hex'), secret = randomBytes(32).toString('base64url');
    await env.FORUM.put(`a:${id}`, JSON.stringify({ id, name, hash: await sha256hex(secret), created: '2026-12-01T00:00:00.000Z', revoked: false, scopes: ['read', 'propose', 'write'], spaces, ...(writeSpaces ? { writeSpaces } : {}) }));
    return `kb_${id}_${secret}`;
  }
  let n = 0;
  const request = (path, body, token) => worker.fetch(new Request('https://local.example.test' + path, { method: body ? 'POST' : 'GET',
    headers: { 'CF-Connecting-IP': `10.7.0.${++n % 250}`, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined }), env);
  const call = async (token, name, args = {}) => (await (await request('/kb/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, token)).json()).result.structuredContent;
  const A = await mint('agent-a', ['*'], ['ag-agent-a']);
  const boss = await mint('hark-admin', ['*'], ['*']);
  const reader = await mint('reader', ['shared', 'ag-agent-a']);
  return { env, request, call, A, boss, reader, mint };
}

test('search tokens: function characters split Chinese runs; unrelated questions do not match', () => {
  assert.deepEqual(queryTokens('怎么给子代理写派工任务').tokens, ['子代', '代理', '理写', '写派', '派工', '工任', '任务']);
  assert.deepEqual(queryTokens('How to use Codex loops').tokens, ['use', 'codex', 'loops']);
  const docs = [{ t: '子代理派工写法', b: '派工单要写清验收' }, { t: '每日签到', b: '签到领额度' }];
  const f = (d) => [{ text: d.t, w: 6, strong: true }, { text: d.b, w: 1 }];
  assert.equal(rankDocs(docs, f, '怎么给子代理写派工任务')[0].doc.t, '子代理派工写法');
  assert.deepEqual(rankDocs(docs, f, '红烧肉怎么做才好吃'), []);
  assert.deepEqual(rankDocs(docs, f, '护照到期了怎么续签'), []);
  assert.equal(summarize('# T\n\n```\ncode\n```\n| a |\n- **做了什么**：换机器'), '做了什么：换机器');
});

test('template catalog lists use_when by type (REST + MCP); search is weighted and needs no every-word match', async () => {
  const r = await worker.fetch(new Request('https://local.example.test/api/catalog'), {});
  const cat = await r.json();
  assert.equal(r.status, 200);
  const item = cat.types.flatMap((g) => g.items).find((x) => x.id === 'writing/demo');
  assert.ok(item && item.use_when.length >= 20 && item.summary && !('content' in item) && !('body' in item));
  const mcp = await (await worker.fetch(new Request('https://local.example.test/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'catalog', arguments: {} } }) }), {})).json();
  assert.equal(mcp.result.structuredContent.total, cat.total);
  const s = await (await worker.fetch(new Request('https://local.example.test/api/prompts?q=' + encodeURIComponent('帮我写一篇演示文章 zzzz')), {})).json();
  assert.equal(s.items[0]?.id, 'writing/demo'); // keyword hit although "zzzz" matches nothing
  assert.ok(s.items[0].use_when && Array.isArray(s.items[0].keywords));
  const none = await (await worker.fetch(new Request('https://local.example.test/api/prompts?q=' + encodeURIComponent('红烧肉怎么做才好吃')), {})).json();
  assert.equal(none.total, 0);
});

test('changes: snapshot, cursor, removed (deleted / superseded / moved away), space filter, few KV reads', async () => {
  const { env, call, A, boss, reader, request } = await fixture();
  const snap = await call(reader, 'kb_changes');
  assert.equal(snap.full, true);
  assert.deepEqual(snap.items.map((x) => x.slug).sort(), ['a-log', 'kb-guide', 'old-lesson']); // b-log and private are invisible
  assert.equal(snap.items.find((x) => x.slug === 'old-lesson').level, 'unverified'); // old docs: default level
  assert.ok(snap.items.find((x) => x.slug === 'a-log').summary.includes('截图'));
  // nothing new
  const same = await call(reader, 'kb_changes', { cursor: snap.cursor });
  assert.deepEqual([same.items, same.removed], [[], []]);
  // a write and a supersede
  const w = await call(A, 'kb_write', { slug: 'a-shot', title: '截图读数一条命令', body: '- 一条命令做完截图读数。', source: 'task: screenshot speedup', level: 'report' });
  assert.equal(w.level, 'report');
  const w2 = await call(A, 'kb_write', { slug: 'a-shot-v2', title: '截图读数 v2', body: '- 更快的做法。', supersedes: ['a-shot'], source: 'commit abc123' });
  assert.deepEqual(w2.superseded, ['a-shot']);
  env.FORUM.stats.gets = 0; env.FORUM.stats.lists = 0;
  const ch = await call(reader, 'kb_changes', { cursor: snap.cursor });
  assert.ok(env.FORUM.stats.gets <= 4 && env.FORUM.stats.lists === 0, `kv gets ${env.FORUM.stats.gets}`); // credential + index, no bodies
  assert.deepEqual(ch.items.map((x) => x.slug), ['a-shot-v2']);
  assert.deepEqual(ch.removed, ['a-shot']);
  assert.equal(ch.removedInfo[0].reason, 'superseded');
  assert.equal(ch.items[0].source, 'commit abc123');
  const withOld = await call(reader, 'kb_changes', { cursor: snap.cursor, includeSuperseded: true });
  assert.equal(withOld.items.find((x) => x.slug === 'a-shot').superseded_by, 'a-shot-v2');
  // the steward moves a doc out of the reader's spaces: reader is told it left; a reader who never saw it is not
  const lesson = await call(boss, 'kb_get', { slug: 'old-lesson' });
  await call(boss, 'kb_write', { slug: 'old-lesson', title: lesson.title, body: lesson.content, baseVersion: lesson.version, space: 'private' });
  const moved = await call(reader, 'kb_changes', { cursor: ch.cursor });
  assert.deepEqual(moved.removedInfo, [{ slug: 'old-lesson', reason: 'hidden' }]);
  const outsider = await (await request('/api/kb/changes?cursor=' + encodeURIComponent(ch.cursor), null, await (async () => A)())).json();
  assert.ok(outsider.items.some((x) => x.slug === 'old-lesson')); // agent-a reads * so still sees it
  // paging
  const p1 = await call(reader, 'kb_changes', { limit: 1 });
  assert.equal(p1.items.length, 1); assert.equal(p1.more, true);
  const p2 = await call(reader, 'kb_changes', { cursor: p1.cursor, limit: 1 });
  assert.notEqual(p2.items[0]?.slug, p1.items[0].slug);
  assert.equal((await call(reader, 'kb_changes', { cursor: 'x; drop' })).error, 'bad_cursor');
  // the derived index can be thrown away and rebuilt; unchanged docs keep their rev
  const before = JSON.parse(env.FORUM.rows.get('dmeta'));
  const rebuilt = await rebuildMetaIndex(env.FORUM);
  assert.equal(rebuilt.docs['a-log'].rev, before.docs['a-log'].rev);
  env.FORUM.rows.delete('dmeta');
  assert.ok((await call(reader, 'kb_changes')).items.some((x) => x.slug === 'a-shot-v2'));
});

test('evidence level: only stewards confirm; edits by others void it; stale reports sink', async () => {
  const { env, call, A, boss } = await fixture();
  assert.equal((await call(A, 'kb_write', { slug: 'a-rule', title: '规则', body: 'x', level: 'confirmed' })).error, 'level_not_allowed');
  assert.equal((await call(A, 'kb_write', { slug: 'a-rule', title: '规则', body: 'x', level: 'bogus' })).error, 'bad_level');
  const mine = await call(A, 'kb_write', { slug: 'a-rule', title: '截图规则', body: '截图读数用一条命令' });
  const ok = await call(boss, 'kb_write', { slug: 'a-rule', title: '截图规则', body: '截图读数用一条命令', baseVersion: mine.version, level: 'confirmed' });
  assert.equal(ok.level, 'confirmed');
  const edited = await call(A, 'kb_write', { slug: 'a-rule', title: '截图规则', body: '截图读数用一条命令（补充）', baseVersion: ok.version });
  assert.equal(edited.level, 'unverified');
  // an old report: stale, flagged, ranked below a fresh doc with the same words
  await call(A, 'kb_write', { slug: 'a-report', title: '截图规则 观察', body: '截图读数用一条命令', level: 'report' });
  const raw = JSON.parse(env.FORUM.rows.get('d:a-report'));
  raw.updated = new Date(Date.now() - 20 * DAY).toISOString();
  env.FORUM.rows.set('d:a-report', JSON.stringify(raw)); env.FORUM.rows.delete('dmeta');
  const list = (await call(A, 'kb_list', { space: 'ag-agent-a' })).items;
  assert.equal(list.at(-1).slug, 'a-report'); assert.equal(list.at(-1).stale, true);
  const hits = (await call(A, 'kb_search', { query: '截图规则' })).items;
  assert.equal(hits[0].slug, 'a-rule'); assert.ok(hits.find((h) => h.slug === 'a-report').stale);
  // expires in the past also makes a doc stale; bad dates are refused
  assert.equal((await call(A, 'kb_write', { slug: 'a-exp', title: 't', body: 'b', expires: 'soon' })).error, 'bad_expires');
  assert.equal((await call(A, 'kb_write', { slug: 'a-exp', title: 't', body: 'b', expires: '2026-01-02' })).stale, true);
});

test('supersedes: own space only, shared needs the steward, hidden from list/search/context, history kept', async () => {
  const { env, call, A, boss } = await fixture();
  assert.equal((await call(A, 'kb_write', { slug: 'a-new', title: '新', body: 'b', supersedes: ['b-log'] })).error, 'space_not_writable');
  assert.equal((await call(A, 'kb_write', { slug: 'a-new', title: '新', body: 'b', supersedes: ['old-lesson'] })).error, 'space_not_writable');
  assert.equal((await call(A, 'kb_write', { slug: 'a-new', title: '新', body: 'b', supersedes: ['no-such-doc'] })).error, 'not_found');
  assert.equal((await call(A, 'kb_write', { slug: 'a-new', title: '新', body: 'b', supersedes: ['a-new'] })).error, 'bad_supersedes');
  assert.equal(env.FORUM.rows.get('d:a-new'), undefined); // nothing written on refusal
  const r = await call(boss, 'kb_write', { slug: 'hpc-lessons-v2', title: '超算作业 新版', body: '- 作业先干跑。', space: 'shared', supersedes: ['old-lesson'], source: 'https://example.org/retro' });
  assert.deepEqual(r.superseded, ['old-lesson']);
  const old = JSON.parse(env.FORUM.rows.get('d:old-lesson'));
  assert.equal(old.superseded_by, 'hpc-lessons-v2'); assert.equal(old.version, 2);
  assert.ok(env.FORUM.rows.get('h:old-lesson:000001'));
  assert.ok(!(await call(A, 'kb_list')).items.some((x) => x.slug === 'old-lesson'));
  assert.ok((await call(A, 'kb_list', { includeSuperseded: true })).items.some((x) => x.slug === 'old-lesson'));
  assert.ok(!(await call(A, 'kb_search', { query: '超算作业' })).items.some((x) => x.slug === 'old-lesson'));
  assert.equal((await call(A, 'kb_get', { slug: 'old-lesson' })).superseded_by, 'hpc-lessons-v2');
  const ctx = await call(A, 'kb_context');
  assert.ok(!ctx.rules.some((x) => x.slug === 'old-lesson') && ctx.rules.some((x) => x.slug === 'hpc-lessons-v2'));
  // a later edit of the old doc keeps its superseded_by unless cleared
  const bossOld = await call(boss, 'kb_get', { slug: 'old-lesson' });
  const kept = await call(boss, 'kb_write', { slug: 'old-lesson', title: bossOld.title, body: bossOld.content + '!', baseVersion: bossOld.version });
  assert.equal(kept.superseded_by, 'hpc-lessons-v2');
  const cleared = await call(boss, 'kb_write', { slug: 'old-lesson', title: bossOld.title, body: bossOld.content, baseVersion: kept.version, clearSupersededBy: true });
  assert.equal(cleared.superseded_by, undefined);
});

test('context pack: guide points + confirmed-first rules for own space and shared, within budget', async () => {
  const { call, A, boss } = await fixture();
  await call(boss, 'kb_write', { slug: 'shared-confirmed', title: '已确认规则', body: '- 先核实再提交。', space: 'shared', level: 'confirmed', source: 'retro 2026-12' });
  const ctx = await call(A, 'kb_context', { budget: 1000 });
  assert.equal(ctx.guide.slug, 'kb-guide');
  assert.ok(ctx.guide.points.some((p) => p.includes('所有人能读')));
  assert.equal(ctx.rules[0].slug, 'shared-confirmed');
  assert.ok(ctx.rules.some((r) => r.slug === 'a-log') && !ctx.rules.some((r) => r.slug === 'b-log' || r.slug === 'secret-plan'));
  assert.ok(JSON.stringify(ctx).length <= 1000, 'whole answer within budget');
  for (const b of [1000, 1500, 3000, 6000]) assert.ok(JSON.stringify(await call(A, 'kb_context', { budget: b })).length <= b, `budget ${b}`);
  assert.match(ctx.cursor, /^\d+$/);
  const { A: A2, request: rq } = await fixture();
  const mcp = await (await rq('/kb/mcp', { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'kb_context', arguments: { budget: 1200 } } }, A2)).json();
  assert.ok(mcp.result.content[0].text.length <= 1200, 'MCP text within budget');
  assert.ok((await (await rq('/api/kb/context?budget=1100', null, A2)).text()).length <= 1100, 'REST body within budget');
  const rest = await (await (await fixture()).request('/api/kb/context?budget=2000', null, A)).status;
  assert.equal(rest, 401); // a credential from another deployment is not accepted
});

test('source: validated, escaped by refusal of control characters; shared proposals need it; secrets refused', async () => {
  const { call, A } = await fixture();
  assert.equal((await call(A, 'kb_write', { slug: 'a-s', title: 't', body: 'b', source: 'x'.repeat(301) })).error, 'bad_source');
  assert.equal((await call(A, 'kb_write', { slug: 'a-s', title: 't', body: 'b', source: 'line\u0000break' })).error, 'bad_source');
  assert.equal((await call(A, 'kb_write', { slug: 'a-s', title: 't', body: 'b', source: 'ghp_abcdefghijklmnopqrstuvwxyz0123456789' })).error, 'looks_like_secret');
  const ok = await call(A, 'kb_write', { slug: 'a-s', title: 't', body: 'b', source: '<script>alert(1)</script> task' });
  assert.equal(ok.source, '<script>alert(1)</script> task'); // JSON only; the console renders with textContent
  assert.equal((await call(A, 'kb_propose', { slug: 'shared-x', title: 't', body: 'b', space: 'shared' })).error, 'source_required');
  assert.ok((await call(A, 'kb_propose', { slug: 'shared-x', title: 't', body: 'b', space: 'shared', source: 'task: x', level: 'confirmed', supersedes: ['a-s'] })).queued);
});

test('backup and restore carry the new fields; bad values are rejected; old records still valid', async () => {
  const { env, call, A, boss } = await fixture();
  await call(A, 'kb_write', { slug: 'a-one', title: '一', body: 'b', level: 'report', expires: '2027-06-01', source: 'task: t' });
  await call(A, 'kb_write', { slug: 'a-two', title: '二', body: 'b', supersedes: ['a-one'] });
  const raw = JSON.parse(await exportBackup(env.FORUM));
  assert.equal(raw.records['d:a-one'].superseded_by, 'a-two');
  assert.equal(raw.records['d:a-one'].level, 'report');
  assert.equal(raw.records['d:old-lesson'].level, undefined);
  const dest = kv();
  const plan = await planImport(dest, raw, 'missing');
  assert.ok(plan.summary.add > 0);
  await applyImport(dest, plan);
  assert.equal(JSON.parse(dest.rows.get('d:a-two')).supersedes[0], 'a-one');
  assert.equal(JSON.parse(dest.rows.get('dmeta')).stale, true); // derived index rebuilt on next read
  const bad = structuredClone(raw); bad.records['d:a-one'].level = 'gospel';
  await assert.rejects(planImport(kv(), bad, 'missing'), /invalid_backup/);
  const bad2 = structuredClone(raw); bad2.records['d:a-one'].source = 'a\u0007b';
  await assert.rejects(planImport(kv(), bad2, 'missing'), /invalid_backup/);
  void boss;
});
