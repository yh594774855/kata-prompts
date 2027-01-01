# Security

## Reporting

Please open a GitHub security advisory ("Report a vulnerability") on this repository rather than a public issue.

## Design

| Layer | Measures |
|---|---|
| Content | Public repo holds only sanitized *general* editions exported from a private source repo. Export strips private fields, auto-redacts leftover sensitive patterns (which then fail lint), and is reviewed by a human before publishing. |
| Secrets | gitleaks (default rules + project rules for IPs, phone numbers, emails, UUID-shaped ids, absolute paths, key prefixes) runs as a pre-commit hook **and** in CI. Secrets live only in Worker secrets / GitHub secrets, never in code. |
| Public Worker | Read-only by default. Writes (`/api/lessons`, `/api/results`, MCP `submit_lesson` / `record_result`) need a Bearer token (constant-time compare) and only queue an entry for maintainer review; nothing is merged automatically. Inbox read/delete needs a separate admin token. |
| Abuse | Cloudflare WAF custom rules (method allow-list, probe paths, POST only to API/MCP), Cloudflare rate-limit rule (per IP), Workers rate-limit binding inside the Worker, list pagination capped at 20, no bulk export endpoint, `robots.txt` disallows `/api/` and `/mcp`. |
| Browser | Strict CSP (`default-src 'none'`, scripts/styles from self only, `frame-ancestors 'none'`), `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer`, HSTS, restrictive `Permissions-Policy`. The UI renders all data with `textContent` (no `innerHTML`). |
| Input | JSON only, body ≤ 64 KB, variable names `[A-Za-z_][A-Za-z0-9_]*`, ≤ 64 variables, values strings ≤ 20 KB, ids validated against the built index. The renderer never evaluates code and never re-expands user values (no template injection). |
| Errors | Generic JSON error codes only; no stack traces or internal paths. |
| CORS | Read API: `Access-Control-Allow-Origin: *` without credentials. Write endpoints and MCP: no CORS. |
| Private server | Listens on `127.0.0.1` only (no new public port), reached through an SSH tunnel; every call needs a read token; runs as a dedicated no-login system user under a hardened systemd unit (`NoNewPrivileges`, `ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`, empty capability set, `IPAddressAllow=localhost`, syscall filter). `systemd-analyze security` exposure: 1.5 (OK). |
| KB OAuth (v0.6) | `/kb/mcp` also takes OAuth 2.1 access tokens for clients that cannot send a Bearer header (Gemini custom apps). Discovery (RFC 9728 / 8414), DCR that accepts only Google's connected-apps relay `https://oauth-redirect{,-sandbox,-test}.googleusercontent.com/{r,a}/user_bound_custom-mcp-<id>` (client ids are HMAC-signed, nothing stored), authorization code + PKCE S256 only, 10-minute one-time codes (a replay revokes the grant), consent only with the console password (same per-IP/global lockout) + Turnstile. Each grant acts as exactly one agent credential (default `gemini-agent`: read all, write `ag-gemini`); access tokens are HMAC-signed, 1 h, and checked against the live grant and credential on every call; refresh tokens are stored as SHA-256 only, not rotated (Google persistent linking), 90-day sliding expiry capped by the credential; revoking the credential or calling `/oauth/revoke` ends access at once. The consent page relaxes CSP only to `form-action 'self'` + Turnstile; it returns to Google with a 200 page + meta refresh (no form-submission redirect chain). Approvals, token issues, revocations and code replays go to the audit log. |
| Repo | Dependabot (npm + GitHub Actions), branch protection on `main`, CI with least-privilege `permissions: contents: read`. |

## Self-test (black box) — 2026-12-02 against https://prompts.5aos.com

`node scripts/pentest.mjs https://prompts.5aos.com` — **50 / 50 checks passed.**

| Area | Check | Result |
|---|---|---|
| Headers | CSP strict, XFO DENY, nosniff, Referrer-Policy, HSTS, no framework banner | pass |
| XSS | no inline scripts; UI never uses `innerHTML`/`eval`; render API returns JSON, payload `<script>` returned as inert text | pass |
| Unauthorized writes | lessons/results/inbox without or with a wrong token → 401; MCP write tools → `unauthorized` | pass |
| Valid token | accepted and only queued (201) | pass |
| Private entries | all 16 private ids → 404; private-only keywords return 0 search hits; none in the full listing | pass |
| Injection | template injection (`{{VAR}}` inside values) not expanded; path traversal → 403 | pass |
| Validation | bad names / non-string values → 400, oversized body → 413, wrong content type → 415, malformed JSON → 400 with no stack | pass |
| WAF | `PUT` and `/.env` probes → 403 | pass |
| Scraping | page size capped at 20; no bulk export endpoint | pass |
| Rate limit | burst of 60 parallel requests → 28 × 429 | pass |

Re-run before every release and update this table.
