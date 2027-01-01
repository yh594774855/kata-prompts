#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Usage: node scripts/lint.mjs [--dir <library root>] [--public]
// --public: also fail on private entries, `source` fields and sensitive patterns.
import fs from 'node:fs';
import path from 'node:path';
import { loadLibrary } from '../src/library.mjs';
import { scanText } from '../src/sensitive.mjs';

const args = process.argv.slice(2);
const dir = path.resolve(args.includes('--dir') ? args[args.indexOf('--dir') + 1] : '.');
const pub = args.includes('--public');
const { prompts, partials, errors, warnings } = loadLibrary(dir);
// v0.5 index: every prompt says when to use it; related ids must resolve inside this library
const ids = new Set(prompts.map((p) => p.id));
for (const p of prompts) {
  if (typeof p.meta.use_when !== 'string' || p.meta.use_when.trim().length < 20) errors.push(`${p.id}: use_when missing (3-5 sentences on when to use this prompt)`);
  if (!Array.isArray(p.meta.keywords) || !p.meta.keywords.length) warnings.push(`${p.id}: keywords missing`);
  for (const r of p.meta.related || []) if (r === p.id || !ids.has(r)) errors.push(`${p.id}: related "${r}" is not another prompt in this library`);
}
if (pub) {
  for (const p of prompts) {
    if (p.meta.visibility !== 'public') errors.push(`${p.id}: visibility must be public in the public repo`);
    if (p.meta.edition === 'pro') errors.push(`${p.id}: pro edition must stay private`);
    if (p.meta.source) errors.push(`${p.id}: source field must be stripped`);
  }
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else files.push(f); } };
  for (const sub of ['prompts', 'partials']) if (fs.existsSync(path.join(dir, sub))) walk(path.join(dir, sub));
  for (const f of files) for (const h of scanText(fs.readFileSync(f, 'utf8'))) errors.push(`${path.relative(dir, f)}: sensitive ${h.rule} at ${h.index} (${h.sample})`);
}
for (const w of warnings) console.warn('warn ', w);
for (const e of errors) console.error('ERROR', e);
console.log(`${prompts.length} prompts, ${partials.size} partials, ${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
