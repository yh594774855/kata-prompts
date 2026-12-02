// SPDX-License-Identifier: AGPL-3.0-or-later
// "One idea in, a mature prompt out": pick the closest template in the library, then let a small
// free model (Workers AI) fill its variables from the idea. The template's structure, acceptance
// checks and lessons stay intact; the model only writes variable values (cheap, predictable).
// If nothing fits, the model writes a prompt from a fixed skeleton instead.
import { render } from '../../src/render.mjs';

export const MODELS = ['@cf/qwen/qwen3.8-27b', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
const MAX_VAR = 4000;

const SKELETON = `# 目标\n（一句话：要做成什么）\n\n# 背景\n（谁用、在什么场景、已有什么）\n\n# 要求\n1. …\n\n# 不要做\n- …\n\n# 步骤\n1. …\n\n# 验收标准（逐条可检查）\n- [ ] …\n\n# 输出格式\n（交付什么、什么格式、多长）\n\n# 卡住时\n同一问题试两次仍失败就停下，说明卡在哪、试过什么、需要什么。`;

function bigrams(s) {
  const t = String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ');
  const out = new Set();
  for (const w of t.split(' ').filter(Boolean)) {
    if (/^[\x00-\x7f]+$/.test(w)) { if (w.length > 2) out.add(w); continue; }
    for (let i = 0; i < w.length - 1; i++) out.add(w.slice(i, i + 2));
  }
  return out;
}
// keyword prefilter so the model only sees a short candidate list
export function candidates(prompts, idea, n = 12) {
  const q = bigrams(idea);
  return prompts.map((p) => {
    const hay = bigrams(`${p.id} ${p.title} ${p.description || ''} ${(p.tags || []).join(' ')}`);
    let s = 0; for (const g of q) if (hay.has(g)) s++;
    return { p, s };
  }).sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.p);
}

function extractJson(text) {
  if (!text) return null;
  const t = String(text).replace(/<think>[\s\S]*?<\/think>/g, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(t.slice(a, b + 1)); } catch { return null; }
}

export const TOP_MODEL = 'gpt-6.2-sol';
// Top model through the owner's own relay Worker (service binding RELAY, token RELAY_TOKEN). Free Workers AI is the fallback.
async function topChat(env, messages, maxTokens) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 90000);
  try {
    const r = await env.RELAY.fetch('https://relay/b/v1/chat/completions', { method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${env.RELAY_TOKEN}` },
      body: JSON.stringify({ model: TOP_MODEL, reasoning_effort: 'low', max_tokens: maxTokens, temperature: 0.3, messages }) });
    if (!r.ok) return null;
    const d = await r.json();
    const text = d?.choices?.[0]?.message?.content || '';
    return text ? { text: String(text), model: TOP_MODEL, neurons: 0, top: true } : null;
  } catch { return null; } finally { clearTimeout(t); }
}

async function chat(env, messages, maxTokens, opts = {}) {
  if (opts.top && env.RELAY && env.RELAY_TOKEN) {
    const r = await topChat(env, messages, maxTokens * 2);
    if (r) return r;
  }
  let lastErr;
  for (const model of MODELS) {
    try {
      const r = await env.AI.run(model, { messages, max_tokens: maxTokens, temperature: 0.3, chat_template_kwargs: { enable_thinking: false } });
      const msg = r?.choices?.[0]?.message || {};
      const text = msg.content ?? r?.response ?? '';
      const neurons = Number(r?.usage?.neurons || 0);
      if (text) return { text: String(text), model, neurons };
    } catch (e) { lastErr = e; }
  }
  throw Object.assign(new Error('model_unavailable'), { cause: lastErr });
}

export async function generate(env, prompts, { idea, lang, top = false }) {
  let neurons = 0;
  const cands = candidates(prompts, idea);
  // 1) pick a template (or none)
  const catalog = cands.map((p, i) => `${i + 1}. ${p.id} | ${p.title} | ${(p.description || '').slice(0, 160)}`).join('\n');
  const pick = await chat(env, [
    { role: 'system', content: '你是提示词库的检索员。根据用户想法，从候选模板里选最合适的一个；都不合适就选 0。只输出 JSON：{"pick": 序号, "why": "一句话"}' },
    { role: 'user', content: `用户想法：\n${idea}\n\n候选模板：\n${catalog}` },
  ], 120);
  neurons += pick.neurons;
  const pj = extractJson(pick.text) || {};
  const idx = Number.isInteger(pj.pick) ? pj.pick : parseInt(pj.pick, 10);
  const tpl = idx >= 1 && idx <= cands.length ? cands[idx - 1] : null;
  const outLang = lang === 'en' ? 'English' : '中文';

  if (!tpl) {
    // 2b) no fitting template: write from the skeleton
    const w = await chat(env, [
      { role: 'system', content: `你是资深提示词工程师。把用户的想法写成一份可以直接交给 AI 执行的成熟提示词，用${outLang}，严格按给定骨架的各个小节填写，具体、可检查，不要空话，用户没给的事实（真实数字、金额、经历、链接）绝不编造，写成「【待填：要填什么】」，做法上的推断写进 assumptions。只输出 JSON：{"prompt": "完整提示词（Markdown）", "assumptions": ["你做的假设，最多5条"]}` },
      { role: 'user', content: `想法：\n${idea}\n\n骨架：\n${SKELETON}` },
    ], 1800, { top });
    neurons += w.neurons;
    const j = extractJson(w.text);
    const promptText = j && typeof j.prompt === 'string' ? j.prompt : w.text.trim();
    return { mode: 'skeleton', template: null, why: pj.why || '', prompt: promptText.slice(0, 20000),
      assumptions: (j && Array.isArray(j.assumptions) ? j.assumptions : []).slice(0, 5).map(String), filled: {}, model: w.model, neurons: Math.round(neurons) };
  }

  // 2a) fill the template's variables
  const vars = (tpl.variables || []).map((v) => `- ${v.name}${v.required === false ? '' : '（必填）'}：${v.desc || ''}${v.default != null ? `；默认：${String(v.default).slice(0, 200)}` : ''}`).join('\n');
  const preview = String(tpl.body || '').slice(0, 3500);
  const f = await chat(env, [
    { role: 'system', content: `你是资深提示词工程师。用户选定了一个成熟模板，你的任务是根据用户想法给模板变量写值，用${outLang}。规则：值要具体、可执行；做法类内容（步骤、标准、格式）可以合理补全并记入 assumptions；用户没给的事实（真实数字、金额、经历、日期、链接、人名）绝不编造，写成「【待填：要填什么】」；有默认值且无需改的变量不要给；不要改模板结构。只输出 JSON：{"variables": {"变量名": "值"}, "assumptions": ["最多5条"]}` },
    { role: 'user', content: `想法：\n${idea}\n\n模板：${tpl.id}（${tpl.title}）\n变量：\n${vars}\n\n模板正文（节选，供理解用途）：\n${preview}` },
  ], 1500, { top });
  neurons += f.neurons;
  const fj = extractJson(f.text) || {};
  const filled = {};
  const allowed = new Set((tpl.variables || []).map((v) => v.name));
  if (fj.variables && typeof fj.variables === 'object') {
    for (const [k, v] of Object.entries(fj.variables)) {
      if (allowed.has(k) && (typeof v === 'string' || typeof v === 'number')) filled[k] = String(v).slice(0, MAX_VAR);
    }
  }
  // anything still missing becomes a visible placeholder instead of raw {{VAR}}
  for (const v of tpl.variables || []) if (!(v.name in filled) && v.default == null) filled[v.name] = v.required === false ? "" : `【待填：${v.desc || v.name}】`;
  const r = render(tpl.body, tpl.variables || [], filled);
  return { mode: 'template', template: { id: tpl.id, version: tpl.version, title: tpl.title }, why: String(pj.why || '').slice(0, 200),
    prompt: r.content, missingVariables: r.missingVariables, assumptions: (Array.isArray(fj.assumptions) ? fj.assumptions : []).slice(0, 5).map(String),
    filled, model: f.model, neurons: Math.round(neurons) };
}
