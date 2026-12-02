#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Lessons loop CLI (run inside the private source repo).
//   node scripts/lesson.mjs add <id> --lesson "..." --effect hurt|helped|noise [--from "..."] [--weight 1-3]
//        -> appends lessons.md, bumps MINOR version, adds a CHANGELOG line
//   node scripts/lesson.mjs bump <id> major|minor|patch --note "what changed" [--from "which result"]
//   node scripts/lesson.mjs result <id> --metric rank --value 55 [--of 6802] [--note ...]   (version = current)
//   node scripts/lesson.mjs inbox [--apply]   pull queued lessons/results from the public Worker
//        (needs KATA_ADMIN_TOKEN env; --apply writes them and deletes them from the inbox)
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { parseFrontMatter } from '../src/frontmatter.mjs';

const root = process.cwd();
const [cmd, id, ...rest] = process.argv.slice(2);
const opt = (k, d) => { const i = rest.indexOf('--' + k); return i >= 0 ? rest[i + 1] : d; };
const today = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10); // CST date

function load(id) {
  if (!/^[a-z0-9-]+(\/[a-z0-9-]+)+$/.test(id || '')) throw new Error('bad id');
  const dir = path.join(root, 'prompts', id);
  const file = path.join(dir, 'prompt.md');
  if (!fs.existsSync(file)) throw new Error(`no prompt ${id}`);
  const { data, body } = parseFrontMatter(fs.readFileSync(file, 'utf8'));
  return { dir, file, data, body };
}
function save(p) { p.data.updated = today(); fs.writeFileSync(p.file, `---\n${YAML.stringify(p.data, { lineWidth: 0 })}---\n${p.body}`); }
function bumpVersion(v, part) {
  const [a, b, c] = v.split('.').map(Number);
  return part === 'major' ? `${a + 1}.0.0` : part === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`;
}
function changelog(p, version, what, from) {
  const f = path.join(p.dir, 'CHANGELOG.md');
  let t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '# Changelog\n\n| Date (CST) | Version | What changed | From which result |\n|---|---|---|---|\n';
  if (!t.endsWith('\n')) t += '\n';
  const cell = (s) => String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
  fs.writeFileSync(f, t + `| ${today()} | ${version} | ${cell(what)} | ${cell(from)} |\n`);
}
function addLesson(id, { lesson, effect, from = '', weight = 2 }) {
  if (!lesson || !['helped', 'hurt', 'noise'].includes(effect)) throw new Error('need --lesson and --effect helped|hurt|noise');
  const p = load(id);
  const v = bumpVersion(p.data.version, 'minor');
  const f = path.join(p.dir, 'lessons.md');
  const prev = fs.existsSync(f) ? YAML.parse(fs.readFileSync(f, 'utf8')) || [] : [];
  prev.unshift({ date: today(), from, lesson, effect, weight: Math.min(3, Math.max(1, Number(weight) || 2)), applied_in: v });
  fs.writeFileSync(f, YAML.stringify(prev, { lineWidth: 0 }));
  p.data.version = v; save(p);
  changelog(p, v, `lesson (${effect}): ${lesson.slice(0, 120)}`, from);
  console.log(`${id} -> ${v}`);
}
function addResult(id, { metric, value, of, note, version }) {
  const p = load(id);
  if (!metric || value == null || Number.isNaN(Number(value))) throw new Error('need --metric and numeric --value');
  const row = { id, version: version || p.data.version, metric, value: Number(value), ...(of ? { of: Number(of) } : {}), ...(note ? { note } : {}), date: today() };
  fs.appendFileSync(path.join(p.dir, 'results.jsonl'), JSON.stringify(row) + '\n');
  console.log('recorded', JSON.stringify(row));
}

async function inbox(apply) {
  const tok = process.env.KATA_ADMIN_TOKEN;
  const base = process.env.KATA_URL || 'https://prompts.5aos.com';
  if (!tok) throw new Error('KATA_ADMIN_TOKEN not set');
  const r = await fetch(`${base}/api/inbox`, { headers: { Authorization: `Bearer ${tok}` } });
  if (!r.ok) throw new Error(`inbox ${r.status}`);
  const { items } = await r.json();
  for (const it of items) {
    console.log(it.key, JSON.stringify(it.value));
    if (!apply) continue;
    try {
      if (it.key.startsWith('lesson:')) addLesson(it.value.id, { ...it.value, weight: 2 });
      else addResult(it.value.id, it.value);
      await fetch(`${base}/api/inbox`, { method: 'POST', headers: { Authorization: `Bearer ${tok}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ key: it.key }) });
    } catch (e) { console.error('skip', it.key, e.message); }
  }
  if (!items.length) console.log('inbox empty');
}

try {
  if (cmd === 'add') addLesson(id, { lesson: opt('lesson'), effect: opt('effect'), from: opt('from', ''), weight: opt('weight', 2) });
  else if (cmd === 'bump') {
    const part = rest[0]; if (!['major', 'minor', 'patch'].includes(part)) throw new Error('bump major|minor|patch');
    const p = load(id); const v = bumpVersion(p.data.version, part); p.data.version = v; save(p);
    changelog(p, v, opt('note', ''), opt('from', '')); console.log(`${id} -> ${v}`);
  } else if (cmd === 'result') addResult(id, { metric: opt('metric'), value: opt('value'), of: opt('of'), note: opt('note'), version: opt('version') });
  else if (cmd === 'inbox') await inbox(process.argv.includes('--apply'));
  else { console.log('usage: lesson.mjs add|bump|result|inbox ...'); process.exit(2); }
} catch (e) { console.error('error:', e.message); process.exit(1); }
