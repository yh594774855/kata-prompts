// SPDX-License-Identifier: AGPL-3.0-or-later
import YAML from 'yaml';
export function parseFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  if (!m) return { data: {}, body: text };
  const data = YAML.parse(m[1], { schema: 'core', maxAliasCount: 0 }) || {};
  // YAML may parse dates; keep them as strings
  for (const [k, v] of Object.entries(data)) if (v instanceof Date) data[k] = v.toISOString().slice(0, 10);
  return { data, body: m[2] };
}
export function parseLessons(text) {
  if (!text || !text.trim()) return [];
  const body = text.replace(/^#.*$/gm, '').replace(/```ya?ml|```/g, '');
  const arr = YAML.parse(body, { maxAliasCount: 0 }) || [];
  return arr.map((l) => ({ ...l, date: l.date instanceof Date ? l.date.toISOString().slice(0, 10) : String(l.date ?? '') }));
}
