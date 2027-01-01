#!/usr/bin/env node
// SPDX-License-Identifier: AGPL-3.0-or-later
// Private -> public export. Usage: node scripts/export-public.mjs --out <public repo dir>
// Copies code + only `visibility: public` and non-`pro` prompts, strips private fields,
// redacts leftover sensitive patterns (and reports them), then the caller runs lint --public + gitleaks.
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { parseFrontMatter } from '../src/frontmatter.mjs';
import { redactText } from '../src/sensitive.mjs';

const args = process.argv.slice(2);
const out = path.resolve(args[args.indexOf('--out') + 1] || '');
if (!args.includes('--out') || !out) { console.error('--out required'); process.exit(2); }
const root = path.resolve(new URL('..', import.meta.url).pathname);
const CODE = ['src', 'scripts', 'schema', 'worker/src', 'server', 'test', 'partials', '.github', '.githooks',
  'LICENSE', 'LICENSE-CONTENT', '.gitleaks.toml', '.gitignore', 'package.json', 'package-lock.json', 'README.md', 'SECURITY.md'];
const NEVER = [/^values\//, /^runs\//, /^evals\/blind\//, /\.kv_id$/, /^dist\//, /node_modules/, /private-worker\.js$/, /^export-report\.json$/];

function copy(rel) {
  const src = path.join(root, rel), dst = path.join(out, rel);
  if (!fs.existsSync(src)) return;
  if (NEVER.some((r) => r.test(rel))) return;
  const st = fs.statSync(src);
  if (st.isDirectory()) { for (const e of fs.readdirSync(src)) copy(path.join(rel, e)); return; }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}
// wipe old export (keep .git)
if (fs.existsSync(out)) for (const e of fs.readdirSync(out)) if (e !== '.git') fs.rmSync(path.join(out, e), { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const c of CODE) copy(c);

const report = { exported: [], skipped: [], redactions: [] };
const pdir = path.join(root, 'prompts');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const promptFiles = walk(pdir).filter((f) => f.endsWith('/prompt.md'));
const publicIds = new Set(promptFiles.map((f) => parseFrontMatter(fs.readFileSync(f, 'utf8')).data)
  .filter((d) => d.visibility === 'public' && d.edition !== 'pro').map((d) => d.id));
for (const f of promptFiles) {
  const dir = path.dirname(f);
  const rel = path.relative(root, dir);
  const { data, body } = parseFrontMatter(fs.readFileSync(f, 'utf8'));
  if (data.visibility !== 'public' || data.edition === 'pro') { report.skipped.push(data.id); continue; }
  delete data.source;
  if (Array.isArray(data.related)) data.related = data.related.filter((r) => publicIds.has(r)); // never point at private ids
  data.license = 'CC-BY-NC-SA-4.0';
  data.variables = (data.variables || []).map((v) => { if (v.private) { const { default: _d, ...rest } = v; return rest; } return v; });
  fs.mkdirSync(path.join(out, rel), { recursive: true });
  const write = (name, text) => {
    const r = redactText(text);
    if (r.count) report.redactions.push(`${rel}/${name}: ${r.count}`);
    fs.writeFileSync(path.join(out, rel, name), r.text);
  };
  write('prompt.md', `---\n${YAML.stringify(data, { lineWidth: 0 })}---\n${body}`);
  for (const extra of ['lessons.md', 'CHANGELOG.md', 'results.jsonl']) {
    const p = path.join(dir, extra);
    if (fs.existsSync(p)) write(extra, fs.readFileSync(p, 'utf8'));
  }
  const ev = path.join(dir, 'evals');
  if (fs.existsSync(ev)) for (const e of fs.readdirSync(ev)) { fs.mkdirSync(path.join(out, rel, 'evals'), { recursive: true }); write(path.join('evals', e), fs.readFileSync(path.join(ev, e), 'utf8')); }
  report.exported.push(data.id);
}
fs.writeFileSync(path.join(root, 'export-report.json'), JSON.stringify(report, null, 2));
console.log(`exported ${report.exported.length}, skipped ${report.skipped.length} private/pro, redactions: ${report.redactions.length ? report.redactions.join('; ') : 'none'}`);
