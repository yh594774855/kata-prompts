import test from 'node:test';
import assert from 'node:assert/strict';
import { render, validateVariables, expandPartials, RenderError } from '../src/render.mjs';
import { loadLibrary } from '../src/library.mjs';
import { scanText, redactText } from '../src/sensitive.mjs';

const defs = [{ name: 'A', required: true }, { name: 'B', default: 'b-{{A}}' }, { name: 'C', required: false }];

test('substitutes and reports missing', () => {
  const r = render('x {{A}} {{B}} {{C}}', defs, {});
  assert.deepEqual(r.missingVariables, ['A']);
  assert.equal(r.content, 'x {{A}} b-{{A}} {{C}}');
});
test('defaults reference other vars', () => {
  const r = render('{{B}}', defs, { A: '1' });
  assert.equal(r.content, 'b-1');
  assert.deepEqual(r.missingVariables, []);
});
test('values are not re-expanded (no injection)', () => {
  const r = render('{{A}}', defs, { A: '{{B}} <script>' });
  assert.equal(r.content, '{{B}} <script>');
});
test('escaped braces stay literal', () => {
  assert.equal(render('\\{{A}}', defs, { A: 'v' }).content, '{{A}}');
});
test('undeclared variables are missing', () => {
  assert.deepEqual(render('{{Z}}', [], {}).missingVariables, ['Z']);
});
test('variable validation', () => {
  assert.throws(() => validateVariables([]), RenderError);
  assert.throws(() => validateVariables({ 'a-b': 'x' }), RenderError);
  assert.throws(() => validateVariables({ A: { x: 1 } }), RenderError);
  assert.throws(() => validateVariables({ A: 'x'.repeat(20001) }), RenderError);
  assert.equal(validateVariables({ A: 3 }).get('A'), '3');
  const many = Object.fromEntries(Array.from({ length: 65 }, (_, i) => ['v' + i, '']));
  assert.throws(() => validateVariables(many), RenderError);
});
test('partials expand, cycles and missing rejected', () => {
  const P = { 'p/a': 'A{{> p/b}}', 'p/b': 'B', 'p/c': '{{> p/c}}' };
  assert.equal(expandPartials('{{> p/a}}', (k) => P[k]), 'AB');
  assert.throws(() => expandPartials('{{> p/c}}', (k) => P[k]), /cycle/);
  assert.throws(() => expandPartials('{{> p/x}}', (k) => P[k]), /missing/);
});
test('library loads fixture, injects lessons and partial vars', () => {
  const lib = loadLibrary(new URL('./fixtures/lib', import.meta.url).pathname);
  assert.deepEqual(lib.errors, []);
  const p = lib.prompts[0];
  assert.equal(p.id, 'writing/demo');
  assert.match(p.body, /Hello \{\{WHO\}\}/);
  assert.match(p.body, /important lesson[\s\S]*medium lesson/);
  assert.doesNotMatch(p.body, /low weight lesson/);
  const r = render(p.body, p.meta.variables, { TOPIC: 'cats' });
  assert.match(r.content, /Hello world\./);
  assert.match(r.content, /into \/tmp\/cats\./);
  assert.match(r.content, /Literal \{\{TOPIC\}\}/);
  assert.deepEqual(r.missingVariables, []);
});
test('sensitive scanner', () => {
  const t = 'ssh 168.1.2.3, mail a@b.cn, tel 13812345678, /workspace/x, sk-abcdefghijklmnop1234, ok 127.0.0.1 v1.2.3.4';
  const rules = scanText(t).map((h) => h.rule).sort();
  assert.deepEqual(rules, ['abs-path', 'api-key', 'cn-mobile', 'email', 'ipv4']);
  assert.equal(scanText('user@example.com 192.0.2.1').length, 0);
  assert.match(redactText(t).text, /\{\{REDACTED_IPV4\}\}/);
});
