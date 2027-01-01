// SPDX-License-Identifier: AGPL-3.0-or-later
// Missing tags retain the legacy document semantics; never coerce invalid input.
export function cleanTags(value) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value) || value.length > 16 ||
      !value.every(x => typeof x === 'string' && x.trim().length && x.trim().length <= 32)) return null;
  return [...new Set(value.map(x => x.trim()))];
}
export function selectDocuments(docs, params) {
  const query = (params.get('q') || '').trim().toLocaleLowerCase();
  const space = params.get('space');
  return docs.filter(d => (!space || (d.space || 'forum') === space) &&
    (!query || [d.title,d.body,...(d.tags || [])].join(' ').toLocaleLowerCase().includes(query)));
}

// ---- v0.5 template catalog: what each prompt is for, grouped by type (metadata only, no bodies) ----
export function oneLine(p, max = 120) {
  const d = String(p.description || p.use_when || '').replace(/\s+/g, ' ').trim();
  const m = /^(.+?[。！？!?]|.+?\.(?=\s|$))/.exec(d);
  const s = (m ? m[1] : d).trim();
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
}
export function promptCatalog(prompts, types, type = '') {
  const groups = new Map();
  for (const p of prompts) {
    if (type && p.type !== type) continue;
    if (!groups.has(p.type)) groups.set(p.type, []);
    groups.get(p.type).push({ id: p.id, title: p.title, summary: oneLine(p), use_when: p.use_when || '', related: p.related || [] });
  }
  const order = [...types, ...[...groups.keys()].filter((t) => !types.includes(t))];
  const out = order.filter((t) => groups.has(t)).map((t) => ({ type: t, count: groups.get(t).length, items: groups.get(t).sort((a, b) => a.id.localeCompare(b.id)) }));
  return { total: out.reduce((n, g) => n + g.count, 0), types: out,
    note: 'Pick by use_when, then get_prompt <id> (or GET /api/prompts/<id>) for the full text.' };
}
