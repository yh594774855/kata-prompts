#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Run the fixed search evaluation against a live deployment.
// Usage: node scripts/eval-search.mjs --cases eval/search-cases.json [--base https://prompts.5aos.com]
//        [--kb-token-file <file>] [--label before|after] [--out <file.json>]
// Templates: GET /api/prompts?q=   Knowledge base: GET /api/kb/search?q= (needs an agent credential).
// hit@3 = any expected id among the first 3 items; negative = false recall if any item comes back.
import fs from 'node:fs';
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = opt('--base', 'https://prompts.5aos.com').replace(/\/$/, '');
const cases = JSON.parse(fs.readFileSync(opt('--cases', 'eval/search-cases.json'), 'utf8'));
const tokFile = opt('--kb-token-file', '');
const kbToken = tokFile ? fs.readFileSync(tokFile, 'utf8').trim() : (process.env.KB_TOKEN || '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, auth) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} });
    if (r.status === 429) { await sleep(5000); continue; }
    if (!r.ok) throw new Error(`${r.status} ${url.replace(/q=[^&]*/, 'q=…')}`);
    return r.json();
  }
  throw new Error('rate limited');
}
const tpl = async (q) => (await get(`${base}/api/prompts?q=${encodeURIComponent(q)}&limit=20`)).items.map((x) => x.id);
const kb = async (q) => (await get(`${base}/api/kb/search?q=${encodeURIComponent(q)}`, kbToken)).items.map((x) => x.slug);
async function group(name, list, fn) {
  const rows = [];
  for (const c of list) { const got = await fn(c.q); rows.push({ q: c.q, expect: c.expect, top3: got.slice(0, 3), hit: got.slice(0, 3).some((x) => c.expect.includes(x)) }); await sleep(300); }
  return { name, hits: rows.filter((r) => r.hit).length, total: rows.length, rows };
}
const out = { label: opt('--label', ''), base, at: new Date().toISOString(), groups: [], negatives: {} };
out.groups.push(await group('templates', cases.templates, tpl));
if (kbToken) out.groups.push(await group('kb', cases.kb, kb));
for (const [name, fn] of [['templates', tpl], ...(kbToken ? [['kb', kb]] : [])]) {
  const rows = [];
  for (const q of cases.negatives) { const got = await fn(q); rows.push({ q, returned: got.length, top3: got.slice(0, 3) }); await sleep(300); }
  out.negatives[name] = { falseRecalls: rows.filter((r) => r.returned > 0).length, total: rows.length, rows };
}
for (const g of out.groups) console.log(`${g.name}: top-3 hit ${g.hits}/${g.total}`);
for (const [n, v] of Object.entries(out.negatives)) console.log(`${n} negatives: false recall ${v.falseRecalls}/${v.total}`);
if (opt('--out', '')) fs.writeFileSync(opt('--out', ''), JSON.stringify(out, null, 2));
