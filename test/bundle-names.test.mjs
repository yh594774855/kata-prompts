// Regression: page code injected via Function#toString must keep its names after bundling
// (identifier minification renamed archiveUi and broke the backup page on 2026-12-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
test('deploy bundle keeps archiveUi/archiveLines names in /app.js', async () => {
  const sh = readFileSync('scripts/deploy.sh', 'utf8');
  assert.ok(!/esbuild[^\n]*--minify(\s|$)/.test(sh), 'deploy.sh must not mangle identifiers');
  const out = '/tmp/kata-bundle-names.mjs';
  execFileSync('npx', ['esbuild', 'worker/src/index.mjs', '--bundle', '--format=esm', '--minify-whitespace', '--minify-syntax', '--outfile=' + out, '--log-level=warning']);
  const w = (await import(out + '?' + Date.now())).default;
  const r = await w.fetch(new Request('https://x/app.js'), {}, { waitUntil() {} });
  const js = await r.text();
  assert.match(js, /function archiveUi\(/);
  assert.match(js, /function archiveLines\(/);
  assert.doesNotThrow(() => new Function(js));
});
