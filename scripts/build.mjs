#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Usage: node scripts/build.mjs [--dir <library>] [--out dist] [--include-private]
// Emits dist/data.json (all entries) and dist/data.mjs (same, as an ES module for the Worker).
import fs from 'node:fs';
import path from 'node:path';
import { loadLibrary } from '../src/library.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const dir = path.resolve(opt('--dir', '.'));
const out = path.resolve(opt('--out', 'dist'));
const includePrivate = args.includes('--include-private');
const { prompts, errors } = loadLibrary(dir);
if (errors.length) { for (const e of errors) console.error('ERROR', e); process.exit(1); }
const PRIVATE_FIELDS = ['source'];
const entries = prompts
  .filter((p) => includePrivate || p.meta.visibility === 'public')
  .map((p) => {
    const meta = { ...p.meta };
    if (!includePrivate) for (const k of PRIVATE_FIELDS) delete meta[k];
    meta.variables = (meta.variables || []).map(({ private: _p, ...v }) => (includePrivate ? { ...v, private: _p } : v));
    return { ...meta, body: p.body, lessons: p.lessons, results: p.results, changelog: p.changelog };
  })
  .sort((a, b) => a.id.localeCompare(b.id));
const data = { generatedAt: new Date().toISOString(), count: entries.length, prompts: entries };
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'data.json'), JSON.stringify(data));
fs.writeFileSync(path.join(out, 'data.mjs'), `export default ${JSON.stringify(data)};\n`);
console.log(`built ${entries.length} prompts -> ${out}`);
