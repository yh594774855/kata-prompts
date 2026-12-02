// SPDX-License-Identifier: AGPL-3.0-or-later
// kata-prompts renderer. Pure string substitution: never evaluates code.
// Syntax:
//   {{NAME}}            variable (NAME = [A-Za-z_][A-Za-z0-9_]*)
//   {{> path/to/part}}  partial (resolved at build time by build.mjs via expandPartials)
//   \{{                 literal "{{"
// Defaults come from the prompt's front matter `variables[].default` and may
// themselves reference other variables (resolved up to MAX_DEPTH levels).

export const LIMITS = Object.freeze({
  maxVars: 64,
  maxNameLen: 64,
  maxValueLen: 20000,
  maxOutputLen: 400000,
  maxDepth: 5,
});

const VAR_RE = /(\\?)\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}/g;
const PARTIAL_RE = /\{\{>\s*([A-Za-z0-9_\-./]+)\s*\}\}/g;
const NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;

export class RenderError extends Error {
  constructor(code, message, data) { super(message); this.code = code; this.data = data; }
}

/** Validate untrusted user-supplied variables. Returns a clean Map. */
export function validateVariables(input) {
  if (input == null) return new Map();
  if (typeof input !== 'object' || Array.isArray(input)) {
    throw new RenderError('invalid_variables', 'variables must be an object of string values');
  }
  const keys = Object.keys(input);
  if (keys.length > LIMITS.maxVars) throw new RenderError('invalid_variables', `too many variables (max ${LIMITS.maxVars})`);
  const out = new Map();
  for (const k of keys) {
    if (k.length > LIMITS.maxNameLen || !NAME_RE.test(k)) throw new RenderError('invalid_variables', `bad variable name`);
    let v = input[k];
    if (typeof v === 'number' || typeof v === 'boolean') v = String(v);
    if (typeof v !== 'string') throw new RenderError('invalid_variables', `variable ${k} must be a string`);
    if (v.length > LIMITS.maxValueLen) throw new RenderError('invalid_variables', `variable ${k} too long (max ${LIMITS.maxValueLen})`);
    out.set(k, v);
  }
  return out;
}

/** List variable names referenced in a template (excluding escaped ones). */
export function referencedVariables(template) {
  const names = new Set();
  for (const m of template.matchAll(VAR_RE)) if (!m[1]) names.add(m[2]);
  return [...names];
}

export function referencedPartials(template) {
  return [...new Set([...template.matchAll(PARTIAL_RE)].map((m) => m[1]))];
}

/**
 * Inline partials. `getPartial(path)` returns the partial body or undefined.
 * Cycles and depth are bounded.
 */
export function expandPartials(template, getPartial, depth = 0, stack = []) {
  if (depth > LIMITS.maxDepth) throw new RenderError('partial_depth', 'partial nesting too deep');
  return template.replace(PARTIAL_RE, (_, p) => {
    if (stack.includes(p)) throw new RenderError('partial_cycle', `partial cycle: ${[...stack, p].join(' -> ')}`);
    const body = getPartial(p);
    if (body == null) throw new RenderError('partial_missing', `missing partial: ${p}`);
    return expandPartials(body.replace(/\n+$/, ''), getPartial, depth + 1, [...stack, p]);
  });
}

/**
 * Render a template.
 * @param {string} template  body with partials already expanded
 * @param {Array<{name:string, required?:boolean, default?:string}>} defs  declared variables
 * @param {object} variables untrusted user values
 * @returns {{content:string, originalContent:string, missingVariables:string[], usedDefaults:string[]}}
 */
export function render(template, defs = [], variables = {}) {
  const vals = validateVariables(variables);
  const defMap = new Map(defs.map((d) => [d.name, d]));
  const missing = new Set();
  const usedDefaults = new Set();

  const resolve = (name, depth) => {
    if (vals.has(name) && vals.get(name) !== '') return vals.get(name);
    const d = defMap.get(name);
    if (d && d.default != null && d.default !== '') {
      usedDefaults.add(name);
      if (depth >= LIMITS.maxDepth) return String(d.default);
      return substitute(String(d.default), depth + 1);
    }
    if (!d || d.required !== false) missing.add(name);
    return null;
  };

  const substitute = (text, depth) => text.replace(VAR_RE, (whole, esc, name) => {
    if (esc) return whole.slice(1); // "\{{X}}" -> "{{X}}" literal
    const v = resolve(name, depth);
    return v == null ? `{{${name}}}` : v; // keep placeholder visible when missing
  });

  const content = substitute(template, 0);
  if (content.length > LIMITS.maxOutputLen) throw new RenderError('output_too_large', 'rendered output too large');
  return {
    content,
    originalContent: template,
    missingVariables: [...missing],
    usedDefaults: [...usedDefaults],
  };
}
