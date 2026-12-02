// SPDX-License-Identifier: AGPL-3.0-or-later
// Load a prompt library directory (public or private repo layout).
import fs from 'node:fs';
import path from 'node:path';
import Ajv from 'ajv';
import { parseFrontMatter, parseLessons } from './frontmatter.mjs';
import { expandPartials, referencedVariables, referencedPartials } from './render.mjs';

const schema = JSON.parse(fs.readFileSync(new URL('../schema/prompt.schema.json', import.meta.url)));
const ajv = new Ajv({ allErrors: true });
const validate = ajv.compile(schema);

const LESSONS_RE = /\{\{\s*lessons:top\s+(\d+)\s*\}\}/g;

function walk(dir, name) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, name));
    else if (e.name === name || (name === '*.md' && e.name.endsWith('.md'))) out.push(p);
  }
  return out;
}

export function loadPartials(root) {
  const map = new Map();
  const base = path.join(root, 'partials');
  for (const f of walk(base, '*.md')) {
    const rel = 'partials/' + path.relative(base, f).replace(/\\/g, '/').replace(/\.md$/, '');
    const { data, body } = parseFrontMatter(fs.readFileSync(f, 'utf8'));
    map.set(rel, { id: rel, meta: data, body, file: f });
  }
  return map;
}

export function formatLessons(lessons, n) {
  const top = [...lessons]
    .sort((a, b) => (b.weight ?? 1) - (a.weight ?? 1) || String(b.date).localeCompare(String(a.date)))
    .slice(0, n);
  if (!top.length) return '(no lessons yet)';
  return top.map((l) => `- [${l.effect ?? 'note'}] ${l.lesson}${l.from ? ` (from: ${l.from})` : ''}`).join('\n');
}

export function loadLibrary(root) {
  const partials = loadPartials(root);
  const prompts = [];
  const errors = [];
  const warnings = [];
  const pdir = path.join(root, 'prompts');
  for (const f of walk(pdir, 'prompt.md')) {
    const dir = path.dirname(f);
    const relId = path.relative(pdir, dir).replace(/\\/g, '/');
    let parsed;
    try { parsed = parseFrontMatter(fs.readFileSync(f, 'utf8')); } catch (e) { errors.push(`${relId}: front matter: ${e.message}`); continue; }
    const { data: meta, body } = parsed;
    if (!validate(meta)) { errors.push(`${relId}: schema: ${ajv.errorsText(validate.errors)}`); continue; }
    if (meta.id !== relId) errors.push(`${relId}: id "${meta.id}" must equal its folder path`);
    if (meta.type !== relId.split('/')[0]) errors.push(`${relId}: type "${meta.type}" must equal first folder`);
    const read = (n) => (fs.existsSync(path.join(dir, n)) ? fs.readFileSync(path.join(dir, n), 'utf8') : '');
    let lessons = [];
    try { lessons = parseLessons(read('lessons.md')); } catch (e) { errors.push(`${relId}: lessons.md: ${e.message}`); }
    const results = read('results.jsonl').split('\n').filter((l) => l.trim()).flatMap((l, i) => {
      try { return [JSON.parse(l)]; } catch { errors.push(`${relId}: results.jsonl line ${i + 1} not JSON`); return []; }
    });
    // partials
    for (const p of referencedPartials(body)) {
      if (!partials.has(p)) errors.push(`${relId}: missing partial ${p}`);
      else if (!(meta.includes || []).includes(p)) warnings.push(`${relId}: partial ${p} used but not listed in includes`);
    }
    let expanded = body;
    try { expanded = expandPartials(body, (p) => partials.get(p)?.body); } catch (e) { errors.push(`${relId}: ${e.message}`); }
    expanded = expanded.replace(LESSONS_RE, (_, n) => formatLessons(lessons, Number(n)));
    // variable declarations: own + those declared by included partials
    const decl = [...(meta.variables || [])];
    for (const p of referencedPartials(body)) for (const v of partials.get(p)?.meta?.variables || []) if (!decl.some((d) => d.name === v.name)) decl.push(v);
    const declNames = new Set(decl.map((d) => d.name));
    const defaultsText = decl.map((d) => d.default || '').join(' ');
    const used = new Set([...referencedVariables(expanded), ...referencedVariables(defaultsText)]);
    for (const u of used) if (!declNames.has(u)) errors.push(`${relId}: variable {{${u}}} used but not declared`);
    for (const d of decl) if (!used.has(d.name)) warnings.push(`${relId}: variable ${d.name} declared but unused`);
    const legacy = expanded.match(/(?<![{\\])\{[A-Z][A-Z0-9_]{2,}\}(?!\})/g);
    if (legacy) warnings.push(`${relId}: legacy single-brace placeholders ${[...new Set(legacy)].slice(0, 5).join(' ')}`);
    prompts.push({ id: meta.id, dir, meta: { ...meta, variables: decl }, body: expanded, rawBody: body, lessons, results, changelog: read('CHANGELOG.md') });
  }
  const ids = prompts.map((p) => p.id);
  for (const id of new Set(ids)) if (ids.filter((x) => x === id).length > 1) errors.push(`duplicate id ${id}`);
  return { prompts, partials, errors, warnings };
}
