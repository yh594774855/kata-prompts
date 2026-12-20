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
