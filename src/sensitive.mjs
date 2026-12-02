// SPDX-License-Identifier: AGPL-3.0-or-later
// Patterns that must never reach the public repo (mirrors .gitleaks.toml custom rules).
export const SENSITIVE = [
  { id: 'ipv4', re: /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g },
  { id: 'cn-mobile', re: /(?<!\d)(?:\+?86[- ]?)?1[3-9]\d{9}(?!\d)/g },
  { id: 'hk-mobile', re: /\+852[- ]?\d{4}[- ]?\d{4}/g },
  { id: 'email', re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, allow: [/@example\.(com|org)$/] },
  { id: 'uuid', re: /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi },
  { id: 'vault-id', re: /\bvault[ _-]?(?:id|item)?[:= ]+[0-9a-f]{6,}\b/gi },
  { id: 'abs-path', re: /(?:\/workspace\/|\/root\/|\/home\/[a-z_][a-z0-9_-]*\/|\/etc\/(?!hosts\b)[a-z0-9_.-]+\/)[^\s'"`)]*/g },
  { id: 'api-key', re: /\b(?:sk-[A-Za-z0-9_-]{16,}|pchat_[A-Za-z0-9]{8,}|ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abp]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,})\b/g },
  { id: 'bearer', re: /\bBearer\s+[A-Za-z0-9._-]{20,}/g },
  { id: 'private-key', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];
// IPv4 allow: only loopback/unspecified and doc ranges
const IP_ALLOW = [/^127\./, /^0\.0\.0\.0$/, /^192\.0\.2\./, /^198\.51\.100\./, /^203\.0\.113\./, /^10\.0\.0\.\d+$/];
export function scanText(text) {
  const hits = [];
  for (const rule of SENSITIVE) {
    for (const m of text.matchAll(rule.re)) {
      const v = m[0];
      if (rule.id === 'ipv4' && (IP_ALLOW.some((r) => r.test(v)) || isVersionLike(text, m.index))) continue;
      if (rule.allow && rule.id !== 'ipv4' && rule.allow.some((r) => r.test(v))) continue;
      hits.push({ rule: rule.id, index: m.index, sample: v.length > 8 ? v.slice(0, 4) + '…' : '…' });
    }
  }
  return hits;
}
function isVersionLike(text, i) { const pre = text.slice(Math.max(0, i - 2), i); return /v$/i.test(pre); }
export function redactText(text) {
  let n = 0; let out = text;
  for (const rule of SENSITIVE) {
    out = out.replace(rule.re, (v, ...a) => {
      if (rule.id === 'ipv4' && IP_ALLOW.some((r) => r.test(v))) return v;
      if (rule.allow && rule.id !== 'ipv4' && rule.allow.some((r) => r.test(v))) return v;
      n++; return `{{REDACTED_${rule.id.toUpperCase().replace(/-/g, '_')}}}`;
    });
  }
  return { text: out, count: n };
}
