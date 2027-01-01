// SPDX-License-Identifier: AGPL-3.0-or-later
// Small weighted keyword search shared by the template library and the knowledge base (no vectors).
// A query becomes tokens: Latin words, and for Chinese text the two-character pieces of each run
// (runs are first cut at function characters like 的/了/怎/么, so "怎么给子代理写派工任务" gives
// 子代 代理 派工 工任 任务). Each token scores once, at the best field it appears in. A document only
// counts as a hit when enough of the query is covered by its strong fields (title, use_when,
// keywords...) or, failing that, by its whole text; this keeps unrelated questions from matching on a
// stray common word while no longer requiring every word to match.

const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase();
// function characters that never start or end a meaningful two-character piece
const STOP_CHARS = new Set([...'的了吗呢吧啊呀么怎给把被是我你他她它们想就都也很再这那哪啥才让着和与或而又跟']);
const STOP_BIGRAMS = new Set(['如何', '什么', '可以', '需要', '应该', '哪些', '以后', '之后', '时候', '一下', '一个', '一份', '一套', '一条', '一股', '一部', '一直', '一起',
  '出来', '起来', '没有', '不是', '还是', '就是', '这个', '那个', '有没', '好的', '东西', '问题', '办法', '要不', '不要', '怎样', '为何', '能不', '不能', '会不', '以上', '注意']);
const STOP_WORDS = new Set(['a', 'an', 'the', 'to', 'of', 'for', 'and', 'or', 'in', 'on', 'how', 'what', 'is', 'are', 'do', 'i', 'my', 'me', 'with', 'it', 'this', 'that', 'be', 'can']);

export function queryTokens(q) {
  const text = norm(q).slice(0, 200);
  const tokens = [], phrases = [];
  const add = (t) => { if (!tokens.includes(t)) tokens.push(t); };
  for (const w of text.match(/[a-z0-9][a-z0-9._+#-]*/g) || []) {
    const word = w.replace(/[._-]+$/, '');
    if (word.length >= 2 && !STOP_WORDS.has(word)) add(word);
  }
  for (const run of text.match(/\p{Script=Han}+/gu) || []) {
    let seg = '';
    const flush = () => {
      if (seg.length >= 2) {
        if (seg.length >= 3) phrases.push(seg);
        for (let i = 0; i + 1 < seg.length; i++) { const b = seg.slice(i, i + 2); if (!STOP_BIGRAMS.has(b)) add(b); }
      }
      seg = '';
    };
    for (const ch of run) { if (STOP_CHARS.has(ch)) flush(); else seg += ch; }
    flush();
  }
  return { tokens: tokens.slice(0, 24), phrases: phrases.slice(0, 6) };
}

// Rank `docs` for query `q`. fieldsOf(doc) -> [{ text, w, strong }]. Tokens that occur nowhere in the
// corpus (mostly pieces that straddle two words, like 算上 in 超算上) are left out of the coverage count.
// A hit needs >= 2 matched tokens (or one in a strong field, or a whole query phrase of >= 3 chars in a
// strong field), >= minRaw of all query tokens matched, and strong-field coverage >= minStrong or
// whole-text coverage >= minAny (both over the tokens the corpus knows).
export function rankDocs(docs, fieldsOf, q, opts = {}) {
  const query = typeof q === 'string' ? queryTokens(q) : q;
  if (!query.tokens.length) return [];
  const minStrong = opts.minStrong ?? 0.25, minAny = opts.minAny ?? 0.5, minRaw = opts.minRaw ?? 0.3, minRawBody = opts.minRawBody ?? 0.5;
  const rows = docs.map((d) => ({ d, f: fieldsOf(d).map((x) => ({ ...x, t: norm(x.text) })) }));
  const known = query.tokens.filter((tok) => rows.some((r) => r.f.some((x) => x.t.includes(tok))));
  if (!known.length) return [];
  const out = [];
  for (const { d, f } of rows) {
    let score = 0, strongHits = 0, anyHits = 0;
    const matched = [];
    for (const tok of known) {
      let best = 0, strong = false;
      for (const x of f) if (x.w > best && x.t.includes(tok)) { best = x.w; strong = !!x.strong; }
      if (!best) continue;
      score += best; anyHits++; matched.push(tok);
      if (strong) strongHits++;
    }
    let phrase = false;
    for (const p of query.phrases) for (const x of f) if (x.strong && x.t.includes(p)) { score += x.w; phrase = true; break; }
    const strongCov = strongHits / known.length, anyCov = anyHits / known.length;
    if (anyHits < 2 && !phrase && !strongHits) continue;
    // Raw coverage over every query token. With >= 2 hits, an unmatched piece that overlaps a matched one
    // (向以 next to 方向) is most likely a cross-word fragment and is not held against the document.
    const got = new Set(matched);
    const overlaps = (tok) => [...got].some((m) => m.length === 2 && tok.length === 2 && (m[1] === tok[0] || m[0] === tok[1]));
    const denom = anyHits >= 2 ? query.tokens.filter((tok) => got.has(tok) || !overlaps(tok)).length : query.tokens.length;
    const raw = anyHits / denom;
    const viaStrong = strongCov >= minStrong && (raw >= minRaw || phrase);
    const viaBody = anyCov >= minAny && raw >= minRawBody; // body-only evidence must cover more of the question
    if (!viaStrong && !viaBody) continue;
    out.push({ doc: d, score: score * (0.5 + anyCov) * (1 + strongCov), strong: strongCov, any: anyCov, matched });
  }
  return out.sort((a, b) => b.score - a.score);
}
