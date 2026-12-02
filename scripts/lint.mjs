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
