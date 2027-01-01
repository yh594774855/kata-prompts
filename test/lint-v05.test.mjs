// SPDX-License-Identifier: AGPL-3.0-or-later
// v0.5: lint refuses prompts without use_when and related ids that do not resolve.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const root = path.resolve(new URL('..', import.meta.url).pathname);
function lib(front) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kata-lint-'));
  fs.mkdirSync(path.join(dir, 'prompts/writing/x'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'prompts/writing/x/prompt.md'), `---\nid: writing/x\ntitle: X prompt\nversion: 1.0.0\ntype: writing\nvisibility: public\n${front}---\nHello.\n`);
  return dir;
}
const lint = (dir) => spawnSync(process.execPath, [path.join(root, 'scripts/lint.mjs'), '--dir', dir], { encoding: 'utf8' });
test('lint: use_when is required, related must resolve', () => {
  let r = lint(lib(''));
  assert.equal(r.status, 1); assert.match(r.stderr, /use_when missing/);
  r = lint(lib('use_when: 需要写一个演示提示词的时候用，用来测试 lint 的索引检查是否生效。\nkeywords: [演示]\nrelated: [writing/nope]\n'));
  assert.equal(r.status, 1); assert.match(r.stderr, /related "writing\/nope"/);
  r = lint(lib('use_when: 需要写一个演示提示词的时候用，用来测试 lint 的索引检查是否生效。\nkeywords: [演示]\n'));
  assert.equal(r.status, 0, r.stderr);
});
