// SPDX-License-Identifier: AGPL-3.0-or-later
// kata-prompts public Worker: static web page + read-only REST API + stateless MCP (JSON-RPC over POST).
// Writes (submit_lesson / record_result) need a Bearer token (Worker secret WRITE_TOKEN) and are queued
// in a KV inbox; the maintainer pulls them with ADMIN_TOKEN and merges into the private source repo.
import DATA from '../../dist/data.mjs';
import { render, RenderError } from '../../src/render.mjs';
import { PAGE_HTML, APP_JS, APP_CSS } from './web.mjs';
import { generate } from './generate.mjs';
import { forum } from './forum.mjs';
import { kb } from './kb.mjs';
import { oauth } from './oauth.mjs';
import { backupForMaintainer, snapshotBackup } from './backup.mjs';
import { archiveScheduled, archiveReadOnly } from './archive-routes.mjs';
import { looksSecret, sha256hex, rebuildMetaIndex } from './store.mjs';
import { promptCatalog, oneLine } from './catalog.mjs';
import { rankDocs } from '../../src/textsearch.mjs';

const VERSION = '0.6.0';
const SOURCE_URL = 'https://github.com/yh594774855/kata-prompts';
const MAX_BODY = 64 * 1024;
const PAGE_MAX = 20;
const TYPES = ['coding-task', 'review', 'blind-test', 'fix-list', 'writing', 'scheduled', 'browser-op', 'research', 'partial'];
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];

const BY_ID = new Map(DATA.prompts.map((p) => [p.id, p]));

// ---------- security helpers ----------
const SEC_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self' https://challenges.cloudflare.com; style-src 'self'; img-src 'self' data:; connect-src 'self'; frame-src https://challenges.cloudflare.com; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-License': 'code AGPL-3.0-or-later; content CC BY-NC-SA 4.0; commercial use requires permission',
};

function respond(body, status = 200, type = 'application/json; charset=utf-8', extra = {}) {
  const h = new Headers({ 'Content-Type': type, 'Cache-Control': 'no-store', ...SEC_HEADERS, ...extra });
  return new Response(typeof body === 'string' || body == null ? body : JSON.stringify(body), { status, headers: h });
}
const json = (obj, status = 200, extra = {}) => respond(obj, status, 'application/json; charset=utf-8', extra);
const err = (code, status, extra = {}) => json({ error: code }, status, extra);
const CORS_READ = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS', 'Access-Control-Max-Age': '600', 'Cross-Origin-Resource-Policy': 'cross-origin' };

// constant-time string compare
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const ea = new TextEncoder().encode(a), eb = new TextEncoder().encode(b);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < Math.max(ea.length, eb.length); i++) diff |= (ea[i % ea.length] || 0) ^ (eb[i % eb.length] || 0);
  return diff === 0 && ea.length > 0;
}
function authorized(req, env) {
  const h = req.headers.get('Authorization') || '';
  const m = /^Bearer\s+(\S{20,200})$/.exec(h);
  return !!(m && env.WRITE_TOKEN && env.WRITE_TOKEN.length >= 32 && safeEqual(m[1], env.WRITE_TOKEN));
}

// per-isolate fallback limiter (the Workers rate-limit binding RL is preferred when bound)
const buckets = new Map();
async function limited(env, ip, kind) {
  const key = `${kind}:${ip}`;
  const binding = kind === 'write' ? env.RL_WRITE : env.RL;
  if (binding && typeof binding.limit === 'function') {
    try { const { success } = await binding.limit({ key }); return !success; } catch { /* fall through */ }
  }
  const max = kind === 'write' ? 10 : 60; // per minute
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || now - b.t > 60000) { buckets.set(key, { t: now, n: 1 }); if (buckets.size > 5000) buckets.clear(); return false; }
  b.n += 1;
  return b.n > max;
}

async function readJson(req) {
  const ct = req.headers.get('Content-Type') || '';
  if (!ct.toLowerCase().startsWith('application/json')) throw new HttpError('content_type_must_be_json', 415);
  const len = Number(req.headers.get('Content-Length') || 0);
  if (len > MAX_BODY) throw new HttpError('body_too_large', 413);
  const text = await req.text();
  if (text.length > MAX_BODY) throw new HttpError('body_too_large', 413);
  try { return JSON.parse(text); } catch { throw new HttpError('invalid_json', 400); }
}
class HttpError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

const str = (v, max) => (typeof v === 'string' && v.length <= max ? v : null);

// ---------- data views ----------
function summary(p) {
  return { id: p.id, title: p.title, description: p.description || '', summary: oneLine(p), use_when: p.use_when || '', keywords: p.keywords || [], related: p.related || [], type: p.type, tags: p.tags || [], models: p.models || [],
    lang: p.lang || '', version: p.version, label: p.label || 'production', updated: p.updated || '',
    variables: (p.variables || []).map((v) => ({ name: v.name, desc: v.desc || '', required: v.required !== false, default: v.default ?? null })),
    lessonCount: (p.lessons || []).length };
}
function full(p) {
  return { ...summary(p), acceptance: p.acceptance || [], includes: p.includes || [], license: 'CC-BY-NC-SA-4.0',
    content: p.body, lessons: p.lessons || [], results: p.results || [], changelog: p.changelog || '' };
}
const promptFields = (p) => [
  { text: p.title, w: 6, strong: true }, { text: (p.keywords || []).join(' | '), w: 5, strong: true },
  { text: p.use_when || '', w: 4, strong: true }, { text: `${p.id} ${(p.tags || []).join(' ')}`, w: 3, strong: true },
  { text: p.description || '', w: 3, strong: true }, { text: p.body || '', w: 1 },
];
function search({ q = '', type = '', tag = '', page = 1, limit = PAGE_MAX } = {}) {
  q = String(q || '').slice(0, 100).toLowerCase().trim();
  type = String(type || '').slice(0, 40); tag = String(tag || '').slice(0, 40);
  limit = Math.min(Math.max(parseInt(limit, 10) || PAGE_MAX, 1), PAGE_MAX);
  page = Math.min(Math.max(parseInt(page, 10) || 1, 1), 500);
  let rows = DATA.prompts.filter((p) => (!type || p.type === type) && (!tag || (p.tags || []).includes(tag)));
  // v0.5 weighted search: title / keywords / use_when weigh most, the body least; Chinese is matched by
  // two-character pieces, and not every word has to be present (src/textsearch.mjs)
  if (q) rows = rankDocs(rows, promptFields, q).map((r) => r.doc);
  const total = rows.length;
  return { total, page, limit, items: rows.slice((page - 1) * limit, page * limit).map(summary) };
}
function doRender(p, variables) {
  const r = render(p.body, p.variables || [], variables || {});
  return { id: p.id, version: p.version, content: r.content, originalContent: r.originalContent, missingVariables: r.missingVariables, usedDefaults: r.usedDefaults };
}

// ---------- writes -> KV inbox (reviewed and merged into the private repo by the maintainer) ----------
async function fileIssue(env, kind, payload) {
  if (!env.INBOX) throw new HttpError('writes_not_configured', 503);
  const key = `${kind}:${Date.now()}:${crypto.randomUUID().slice(0, 8)}`;
  await env.INBOX.put(key, JSON.stringify(payload), { expirationTtl: 60 * 60 * 24 * 90 });
  return { ok: true, queued: key, note: 'queued for maintainer review; nothing changes until merged' };
}
function adminAuthorized(req, env) {
  const m = /^Bearer\s+(\S{20,200})$/.exec(req.headers.get('Authorization') || '');
  return !!(m && env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 32 && safeEqual(m[1], env.ADMIN_TOKEN));
}
function readAuthorized(req, env) {
  const m = /^Bearer\s+(\S{20,200})$/.exec(req.headers.get('Authorization') || '');
  return !!(m && ((env.READ_TOKEN && env.READ_TOKEN.length >= 32 && safeEqual(m[1], env.READ_TOKEN)) || (env.ADMIN_TOKEN && env.ADMIN_TOKEN.length >= 32 && safeEqual(m[1], env.ADMIN_TOKEN))));
}
async function inbox(req, env, url) {
  if (!adminAuthorized(req, env)) return err('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });
  if (!env.INBOX) return err('writes_not_configured', 503);
  if (req.method === 'GET') {
    const keys = [];
    for (const prefix of ['lesson:', 'result:']) keys.push(...(await env.INBOX.list({ prefix, limit: 100 })).keys);
    const items = [];
    for (const k of keys) { if (!/^(lesson|result):/.test(k.name)) continue; const v = await env.INBOX.get(k.name); if (v) items.push({ key: k.name, value: JSON.parse(v) }); }
    return json({ items });
  }
  if (req.method === 'POST') { // delete (DELETE is blocked at the WAF)
    const body = await readJson(req);
    const key = body && typeof body.key === 'string' ? body.key : '';
    if (!/^(lesson|result):\d{13}:[0-9a-f]{8}$/.test(key)) return err('bad_key', 400);
    await env.INBOX.delete(key);
    return json({ ok: true });
  }
  return err('method_not_allowed', 405);
}

function validateLesson(b) {
  const id = str(b.id, 120), lesson = str(b.lesson, 2000), from = b.from == null ? '' : str(b.from, 300);
  const effect = ['helped', 'hurt', 'noise'].includes(b.effect) ? b.effect : null;
  if (!id || !BY_ID.has(id) || !lesson || from == null || !effect) throw new HttpError('invalid_lesson', 400);
  return { id, lesson, from, effect, date: new Date().toISOString().slice(0, 10) };
}
function validateResult(b) {
  const id = str(b.id, 120), version = str(b.version, 20), metric = str(b.metric, 60);
  const value = typeof b.value === 'number' && Number.isFinite(b.value) ? b.value : null;
  if (!id || !BY_ID.has(id) || !version || !/^\d+\.\d+\.\d+$/.test(version) || !metric || !/^[a-z0-9_.-]+$/i.test(metric) || value == null) throw new HttpError('invalid_result', 400);
  const note = b.note == null ? '' : str(b.note, 500);
  if (note == null) throw new HttpError('invalid_result', 400);
  return { id, version, metric, value, note, date: new Date().toISOString().slice(0, 10) };
}

function validateTemplateFeedback(kind, args) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) throw new HttpError('bad_input', 400);
  if (kind === 'lesson') return validateLesson(args);
  if (kind === 'result') return validateResult(args);
  throw new HttpError('bad_input', 400);
}
async function fileTemplateFeedback(env, proposal, editedBody) {
  if (!env.INBOX) throw new HttpError('writes_not_configured', 503);
  let candidate = proposal.payload;
  if (editedBody !== undefined) {
    if (typeof editedBody !== 'string' || editedBody.length > 12000) throw new HttpError('bad_input', 400);
    try { candidate = JSON.parse(editedBody); } catch { throw new HttpError('invalid_json', 400); }
  }
  const payload = validateTemplateFeedback(proposal.kind, candidate);
  if (payload.id !== proposal.slug) throw new HttpError('bad_input', 400);
  if (looksSecret(payload.lesson, payload.from, payload.note)) throw new HttpError('looks_like_secret', 400);
  const timestamp = proposal.key.split(':')[1];
  // Derive the same inbox key on retry if an earlier approval was interrupted after queueing.
  const key = `${proposal.kind}:${timestamp}:${(await sha256hex(proposal.key)).slice(0, 8)}`;
  const previous = await env.INBOX.get(key);
  if (previous) {
    const row = JSON.parse(previous);
    if (row.reviewedProposal !== proposal.key) throw new HttpError('conflict', 409);
  } else {
    await env.INBOX.put(key, JSON.stringify({...payload, agent: proposal.agentName, reviewedProposal: proposal.key}),
      { expirationTtl: 60 * 60 * 24 * 90 });
  }
  return { ok: true, queued: key };
}

// ---------- MCP (stateless JSON-RPC) ----------
const TOOLS = [
  { name: 'search_prompts', description: 'Search the prompt library. Returns up to 20 summaries per page.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', maxLength: 100 }, type: { type: 'string', enum: TYPES }, tag: { type: 'string', maxLength: 40 }, page: { type: 'integer', minimum: 1 } } } },
  { name: 'get_prompt', description: 'Get one prompt by id, rendered with the given variables. Returns content, originalContent and missingVariables so you can ask the user and call again.',
    inputSchema: { type: 'object', required: ['id'], properties: { id: { type: 'string', maxLength: 120 }, variables: { type: 'object', additionalProperties: { type: 'string' } } } } },
  { name: 'list_types', description: 'List prompt types with counts.', inputSchema: { type: 'object', properties: {} } },
  { name: 'catalog', description: 'Catalog of the library by type: id, title, one-line summary and when to use each prompt (use_when). Start here when you do not know which prompt fits, then call get_prompt.',
    inputSchema: { type: 'object', properties: { type: { type: 'string', enum: TYPES } } } },
  { name: 'generate_prompt', description: 'Turn a one-line idea into a mature prompt: picks the closest library template and fills its variables (or writes one from a fixed skeleton). Needs Authorization: Bearer token.',
    inputSchema: { type: 'object', properties: { idea: { type: 'string', maxLength: 2000 }, lang: { type: 'string', enum: ['zh', 'en'] } }, required: ['idea'] } },
  { name: 'submit_lesson', description: 'Propose a lesson for a prompt (needs Authorization: Bearer token). Queued for maintainer review; nothing changes until merged.',
    inputSchema: { type: 'object', required: ['id', 'lesson', 'effect'], properties: { id: { type: 'string' }, lesson: { type: 'string', maxLength: 2000 }, from: { type: 'string', maxLength: 300 }, effect: { type: 'string', enum: ['helped', 'hurt', 'noise'] } } } },
  { name: 'record_result', description: 'Record a measured result for a prompt version (needs Authorization: Bearer token).',
    inputSchema: { type: 'object', required: ['id', 'version', 'metric', 'value'], properties: { id: { type: 'string' }, version: { type: 'string' }, metric: { type: 'string' }, value: { type: 'number' }, note: { type: 'string', maxLength: 500 } } } },
];
const rpcErr = (id, code, message, data) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } });
const toolText = (obj, isError = false) => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 2) }], structuredContent: obj, ...(isError ? { isError: true } : {}) });

async function mcpCall(msg, req, env, ip) {
  const { id, method, params = {} } = msg || {};
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return rpcErr(id, -32600, 'Invalid Request');
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  switch (method) {
    case 'initialize': {
      const v = PROTOCOLS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOLS[0];
      return ok({ protocolVersion: v, capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
        serverInfo: { name: 'kata-prompts', title: '招式库 kata-prompts', version: VERSION },
        instructions: 'Public prompt library. Use catalog (or search_prompts) to pick a prompt by its use_when, then get_prompt. Content: CC BY-NC-SA 4.0 (no commercial use without permission).' });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: TOOLS });
    case 'prompts/list': {
      const page = Math.max(parseInt(params.cursor || '1', 10) || 1, 1);
      const res = search({ page, limit: PAGE_MAX });
      return ok({ prompts: res.items.map((p) => ({ name: p.id, title: p.title, description: p.description,
        arguments: p.variables.map((v) => ({ name: v.name, description: v.desc, required: v.required && v.default == null })) })),
        ...(page * PAGE_MAX < res.total ? { nextCursor: String(page + 1) } : {}) });
    }
    case 'prompts/get': {
      const p = BY_ID.get(String(params.name || ''));
      if (!p) return rpcErr(id, -32602, 'Unknown prompt');
      let r;
      try { r = doRender(p, params.arguments || {}); } catch (e) { return rpcErr(id, -32602, 'Invalid arguments'); }
      if (r.missingVariables.length) return rpcErr(id, -32602, 'Missing required arguments', { missingVariables: r.missingVariables });
      return ok({ description: p.title, messages: [{ role: 'user', content: { type: 'text', text: r.content } }] });
    }
    case 'tools/call': {
      const name = params.name, a = params.arguments || {};
      if (typeof a !== 'object' || Array.isArray(a)) return rpcErr(id, -32602, 'Invalid arguments');
      try {
        if (name === 'search_prompts') return ok(toolText(search({ q: a.query, type: a.type, tag: a.tag, page: a.page })));
        if (name === 'list_types') return ok(toolText(listTypes()));
        if (name === 'catalog') return ok(toolText(promptCatalog(DATA.prompts, TYPES, TYPES.includes(a.type) ? a.type : '')));
        if (name === 'get_prompt') {
          const p = BY_ID.get(String(a.id || ''));
          if (!p) return ok(toolText({ error: 'not_found' }, true));
          return ok(toolText({ ...doRender(p, a.variables), title: p.title, lessonsTop: (p.lessons || []).slice(0, 5) }));
        }
        if (name === 'generate_prompt') {
          if (!authorized(req, env)) return ok(toolText({ error: 'unauthorized' }, true));
          const g = await doGenerate(req, env, ip, a, true);
          return ok({ content: [{ type: 'text', text: g.prompt }], structuredContent: g });
        }
        if (name === 'submit_lesson' || name === 'record_result') {
          if (!authorized(req, env)) return ok(toolText({ error: 'unauthorized' }, true));
          if (await limited(env, ip, 'write')) return ok(toolText({ error: 'rate_limited' }, true));
          const payload = name === 'submit_lesson' ? validateLesson(a) : validateResult(a);
          return ok(toolText(await fileIssue(env, name === 'submit_lesson' ? 'lesson' : 'result', payload)));
        }
        return rpcErr(id, -32602, 'Unknown tool');
      } catch (e) {
        const code = e instanceof HttpError || e instanceof RenderError ? e.code : 'internal_error';
        return ok(toolText({ error: code }, true));
      }
    }
    default:
      if (method.startsWith('notifications/')) return null;
      return rpcErr(id, -32601, 'Method not found');
  }
}
function listTypes() {
  const c = {}; for (const p of DATA.prompts) c[p.type] = (c[p.type] || 0) + 1;
  return { types: TYPES.filter((t) => c[t]).map((t) => ({ type: t, count: c[t] })), total: DATA.prompts.length };
}

// ---------- generate (idea -> prompt) ----------
const GEN = { publicDailyNeurons: 6000, hardDailyNeurons: 9500, perIpDaily: 8, topPublicDaily: 40, topOwnerDaily: 300, ideaMin: 4, ideaMax: 2000 };
const today = () => new Date().toISOString().slice(0, 10);
async function kvNum(env, key) { return Number((await env.INBOX.get(key)) || 0); }
async function verifyTurnstile(env, token, ip) {
  if (!env.TURNSTILE_SECRET || typeof token !== 'string' || token.length < 10 || token.length > 4096) return false;
  const fd = new FormData(); fd.append('secret', env.TURNSTILE_SECRET); fd.append('response', token); fd.append('remoteip', ip);
  try { const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: fd }); const d = await r.json(); return d.success === true && (!d.hostname || d.hostname === 'prompts.5aos.com'); } catch { return false; }
}
async function doGenerate(req, env, ip, body, owner) {
  if (!env.AI || !env.INBOX) throw new HttpError('generate_not_configured', 503);
  const idea = str(body && body.idea, GEN.ideaMax);
  if (!idea || idea.trim().length < GEN.ideaMin) throw new HttpError('idea_length_4_to_2000', 400);
  const lang = body && body.lang === 'en' ? 'en' : 'zh';
  if (await limited(env, ip, 'write')) throw new HttpError('rate_limited', 429);
  const d = today(), gKey = `gen:${d}`, ipKey = `genip:${d}:${ip}`;
  const used = await kvNum(env, gKey);
  if (used >= GEN.hardDailyNeurons) throw new HttpError('daily_budget_exhausted', 429);
  // 2026-12-02 owner: no free public generation; paid access only (token callers)
  if (!owner && env.PUBLIC_GEN !== 'on') throw new HttpError('paid_only', 402);
  if (!owner) {
    if (!(await verifyTurnstile(env, body && body.turnstile, ip))) throw new HttpError('human_check_failed', 403);
    if (used >= GEN.publicDailyNeurons) throw new HttpError('daily_budget_exhausted', 429);
    const n = await kvNum(env, ipKey);
    if (n >= GEN.perIpDaily) throw new HttpError('daily_limit_reached', 429);
    await env.INBOX.put(ipKey, String(n + 1), { expirationTtl: 172800 });
  }
  // top model (owner's relay) has its own daily cap so the public can't drain the owner's credit; past it, free Workers AI
  const tKey = `gentop:${d}`, tUsed = await kvNum(env, tKey);
  const top = tUsed < (owner ? GEN.topOwnerDaily : GEN.topPublicDaily);
  let out;
  try { out = await generate(env, DATA.prompts, { idea: idea.trim(), lang, top }); }
  catch { throw new HttpError('model_unavailable', 503); }
  if (out.model === 'gpt-6.2-sol') await env.INBOX.put(tKey, String(tUsed + 1), { expirationTtl: 172800 });
  if (out.neurons) await env.INBOX.put(gKey, String(used + out.neurons), { expirationTtl: 172800 });
  return out;
}

// ---------- router ----------
function resolveId(rest) {
  if (BY_ID.has(rest)) return { id: rest, sub: '' };
  const i = rest.lastIndexOf('/');
  if (i > 0 && BY_ID.has(rest.slice(0, i))) return { id: rest.slice(0, i), sub: rest.slice(i + 1) };
  return null;
}

async function handle(req, env) {
  const url = new URL(req.url);
  const path = url.pathname;
  const ip = req.headers.get('CF-Connecting-IP') || 'unknown';
  const isOauth = path.startsWith('/oauth/') || path.startsWith('/.well-known/');
  // Gemini's OAuth state alone is ~1,400 characters, so only the authorization endpoint takes a long query
  if (path.length > 300 || url.search.length > (path === '/oauth/authorize' ? 6000 : 600)) return err('uri_too_long', 414);
  // anti brute force: 5 wrong Bearer tokens from one IP in a day locks that IP out of every token-gated call
  const archiveMaintainer=path.startsWith('/api/kb/archive/');
  const isKb = path === '/kb/mcp' || (path.startsWith('/api/kb/') && path !== '/api/kb/backup' && !archiveMaintainer);
  // OAuth token/revoke/register carry client credentials (Basic), checked in oauth.mjs; admin-approve uses ADMIN_TOKEN and is counted here
  if (req.headers.get('Authorization') && env.INBOX && !isKb && !(isOauth && path !== '/oauth/admin-approve')) { // kb.mjs keeps its own lockout for agent credentials
    const fk = `authfail:${new Date().toISOString().slice(0, 10)}:${ip}`;
    const fails = Number((await env.INBOX.get(fk)) || 0);
    if (fails >= 5) return err('locked_out', 429, { 'Retry-After': '86400' });
    if (!authorized(req, env) && !adminAuthorized(req, env) && !(env.READ_TOKEN && readAuthorized(req, env)))
      await env.INBOX.put(fk, String(fails + 1), { expirationTtl: 172800 });
  }

  if (isOauth) return oauth(req, env, url, ip, { json, err, respond, limited, verifyTurnstile, adminAuthorized });
  if(archiveMaintainer){
    if(req.method!=='GET')return err('method_not_allowed',405);
    if(!adminAuthorized(req,env))return err('unauthorized',401,{'WWW-Authenticate':'Bearer'});
    if(await limited(env,ip,'read'))return err('rate_limited',429,{'Retry-After':'60'});
    if(!env.FORUM)return err('not_found',404);
    return archiveReadOnly(req,env,url,path.slice('/api/kb/archive/'.length),{json,err,respond});
  }
  if (path === '/api/kb/backup') {
    if (req.method !== 'GET') return err('method_not_allowed', 405);
    if (!adminAuthorized(req, env)) return err('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });
    if (await limited(env, ip, 'read')) return err('rate_limited', 429, { 'Retry-After': '60' });
    if (!env.FORUM) return err('not_found', 404);
    return backupForMaintainer(env.FORUM, { respond, err });
  }

  if (req.method === 'OPTIONS') {
    if (path.startsWith('/api/') ) return respond(null, 204, 'text/plain', CORS_READ);
    return respond(null, 204, 'text/plain');
  }
  // static page
  if (req.method === 'GET' || req.method === 'HEAD') {
    if (path === '/' || path === '/index.html') return respond(PAGE_HTML, 200, 'text/html; charset=utf-8', { 'Cache-Control': 'public, max-age=300' });
    if (path === '/app.js') return respond(APP_JS, 200, 'text/javascript; charset=utf-8', { 'Cache-Control': 'public, max-age=300' });
    if (path === '/app.css') return respond(APP_CSS, 200, 'text/css; charset=utf-8', { 'Cache-Control': 'public, max-age=300' });
    if (path === '/robots.txt') return respond('User-agent: *\nDisallow: /api/\nDisallow: /mcp\nDisallow: /kb/\nDisallow: /oauth/\n', 200, 'text/plain; charset=utf-8');
    if (path === '/config.json') return json({ turnstileSiteKey: env.TURNSTILE_SITEKEY || '', generate: !!env.AI && env.PUBLIC_GEN === 'on' });
    if (path === '/healthz') return json({ ok: true, version: VERSION, prompts: DATA.count });
    if (path === '/source') return respond(null, 302, 'text/plain', { Location: SOURCE_URL });
  }

  if (isKb && req.method !== 'OPTIONS') {
    if(env.ARCHIVE_RESTORE_ISOLATED==='yes')return err('archive_destination_read_only',409);
    if (await limited(env, ip, 'read')) return err('rate_limited', 429, { 'Retry-After': '60' });
    return kb(req, env, url, ip, { json, err, limited, respond, validateTemplateFeedback });
  }
  const isApi = path.startsWith('/api/');
  const isMcp = path === '/mcp';
  if (!isApi && !isMcp) return err('not_found', 404);
  // private deployment: every API/MCP call needs READ_TOKEN (or ADMIN_TOKEN)
  if (env.READ_TOKEN && !readAuthorized(req, env)) return err('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });
  if (await limited(env, ip, 'read')) return err('rate_limited', 429, { 'Retry-After': '60', ...(isApi ? CORS_READ : {}) });
  if (path === '/api/forum' || path.startsWith('/api/forum/')) return forum(req, env, url, ip, { json, err, respond, limited, HttpError, verifyTurnstile, fileTemplateFeedback });

  if (isMcp) {
    if (req.method === 'GET') return err('method_not_allowed', 405, { Allow: 'POST' }); // no SSE stream
    if (req.method !== 'POST') return err('method_not_allowed', 405);
    const body = await readJson(req);
    if (Array.isArray(body)) {
      if (body.length > 10) return json(rpcErr(null, -32600, 'Batch too large'), 400);
      const out = (await Promise.all(body.map((m) => mcpCall(m, req, env, ip)))).filter(Boolean);
      return out.length ? json(out) : respond(null, 202, 'text/plain');
    }
    const out = await mcpCall(body, req, env, ip);
    return out ? json(out) : respond(null, 202, 'text/plain');
  }

  if (path === '/api/inbox') return inbox(req, env, url);
  // REST
  if (req.method === 'GET') {
    if (path === '/api/prompts') {
      const s = url.searchParams;
      return json(search({ q: s.get('q'), type: s.get('type'), tag: s.get('tag'), page: s.get('page'), limit: s.get('limit') }), 200, CORS_READ);
    }
    if (path === '/api/types') return json(listTypes(), 200, CORS_READ);
    if (path === '/api/catalog') { const ty = url.searchParams.get('type') || ''; return json(promptCatalog(DATA.prompts, TYPES, TYPES.includes(ty) ? ty : ''), 200, CORS_READ); }
    if (path.startsWith('/api/prompts/')) {
      const r = resolveId(decodeURIComponent(path.slice('/api/prompts/'.length)));
      if (!r) return err('not_found', 404, CORS_READ);
      const p = BY_ID.get(r.id);
      if (r.sub === '') return json(full(p), 200, CORS_READ);
      if (r.sub === 'lessons') return json({ id: p.id, lessons: p.lessons || [] }, 200, CORS_READ);
      if (r.sub === 'results') return json({ id: p.id, results: p.results || [] }, 200, CORS_READ);
      return err('not_found', 404, CORS_READ);
    }
    return err('not_found', 404, CORS_READ);
  }
  if (req.method === 'POST') {
    if (path.startsWith('/api/prompts/') && path.endsWith('/render')) {
      const r = resolveId(decodeURIComponent(path.slice('/api/prompts/'.length)));
      if (!r || r.sub !== 'render') return err('not_found', 404);
      const body = await readJson(req);
      try { return json(doRender(BY_ID.get(r.id), body && body.variables)); } catch (e) { return err(e instanceof RenderError ? e.code : 'bad_request', 400); }
    }
    if (path === '/api/generate') {
      const body = await readJson(req);
      const owner = authorized(req, env);
      if (!owner && req.headers.get('Authorization')) return err('unauthorized', 401);
      return json(await doGenerate(req, env, ip, body || {}, owner));
    }
    if (path === '/api/lessons' || path === '/api/results') {
      if (!authorized(req, env)) return err('unauthorized', 401, { 'WWW-Authenticate': 'Bearer' });
      if (await limited(env, ip, 'write')) return err('rate_limited', 429, { 'Retry-After': '60' });
      const body = await readJson(req);
      const kind = path === '/api/lessons' ? 'lesson' : 'result';
      const payload = kind === 'lesson' ? validateLesson(body || {}) : validateResult(body || {});
      return json(await fileIssue(env, kind, payload), 201);
    }
    return err('not_found', 404);
  }
  return err('method_not_allowed', 405);
}

export default {
  async scheduled(controller, env) {
    if (!env.FORUM) return;
    if(env.ARCHIVE_CRON_MODE==='yes'||env.ARCHIVE_RESTORE_ISOLATED==='yes')return archiveScheduled(env,Date.now(),Date.now);
    await snapshotBackup(env.FORUM, controller.scheduledTime);
    try { await rebuildMetaIndex(env.FORUM); } catch { /* derived index; next read rebuilds it if missing */ }
  },
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      if (e instanceof HttpError) return err(e.code, e.status);
      return err('internal_error', 500); // never leak stack or paths
    }
  },
};
