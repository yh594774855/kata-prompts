# 离线验收报告

固定基线 678b946。最终本地 46/46，另跑安全回归 37/37（为前者子集，不相加）。以 Chromium 375/390 连真实 Worker + 内存 KV，390/1280 为 UI 契约模拟。系统默认 Chromium 启动包装器不能用，换可用 Chromium 可执行文件后重跑成功。基线原测试 9 + 19 全过。下列为正式运行完整 stdout/stderr，机器私有 checkout 的绝对路径仅替换为 <checkout>，无删行。

## npm ci --ignore-scripts

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

added 8 packages in 600ms
```

## npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
✔ archive includes stale-list indexed history, template feedback and credential metadata only (37.503796ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.77628ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (42.761788ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (18.406ms)
✔ trash hides document and history, preserves versions and restores by base version (7.531473ms)
✔ import remains no-overwrite if a missing record is created after preview (0.689961ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.294021ms)
✔ no session -> nothing (14.197882ms)
✔ login: wrong password locks IP after 8, CSRF blocked (46.861003ms)
✔ create, save, conflict, history, rollback (12.913945ms)
✔ logout clears cookie; unconfigured deployment 404s (2.294993ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.35994ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.018327ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (19.505289ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.595237ms)
✔ known login learns one network, new network is audited without a raw address (2.627375ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (34.475286ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.224546ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (49.39107ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (12.223333ms)
✔ KB lesson/result waits for owner approval before any private inbox write (21.714973ms)
✔ owner logs in, seeds docs, mints agents (33.772225ms)
✔ scopes decide which tools exist; spaces hide docs (15.265893ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (9.094697ms)
✔ proposal waits for the owner; approve applies it with the agent as author (4.605168ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.50015ms)
✔ logout-all kills existing sessions (1.647395ms)
✔ release guard requires private verified export and never follows redirect (16.289627ms)
✔ substitutes and reports missing (1.731462ms)
✔ defaults reference other vars (0.204508ms)
✔ values are not re-expanded (no injection) (0.165831ms)
✔ escaped braces stay literal (0.144738ms)
✔ undeclared variables are missing (0.152339ms)
✔ variable validation (0.698003ms)
✔ partials expand, cycles and missing rejected (0.475217ms)
✔ library loads fixture, injects lessons and partial vars (12.825501ms)
✔ sensitive scanner (1.980709ms)
✔ security headers on page (7.146612ms)
✔ list + detail + render (3.182863ms)
✔ render input validation (1.37221ms)
✔ unauthorized writes rejected (5.61794ms)
✔ unknown / private ids are 404 and errors leak nothing (1.012257ms)
✔ mcp: initialize, lists, missing args, get (2.141972ms)
✔ rate limit kicks in per IP (3.345638ms)
✔ READ_TOKEN gates the private deployment (0.433854ms)
✔ generate: owner token, template fill, budget, public needs human check (2.978404ms)
ℹ tests 46
ℹ suites 0
ℹ pass 46
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 353.767544
```

## node scripts/pentest.mjs（本地、无目标参数）

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
✔ archive includes stale-list indexed history, template feedback and credential metadata only (22.266773ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.105809ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (32.293039ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (13.816273ms)
✔ trash hides document and history, preserves versions and restores by base version (6.717304ms)
✔ import remains no-overwrite if a missing record is created after preview (2.264296ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.958083ms)
✔ no session -> nothing (7.159653ms)
✔ login: wrong password locks IP after 8, CSRF blocked (48.427457ms)
✔ create, save, conflict, history, rollback (9.638101ms)
✔ logout clears cookie; unconfigured deployment 404s (0.794358ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (1.686805ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.731183ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (27.533585ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.020169ms)
✔ known login learns one network, new network is audited without a raw address (1.565421ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (24.874587ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (1.689719ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (48.573166ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (20.027014ms)
✔ KB lesson/result waits for owner approval before any private inbox write (23.871543ms)
✔ owner logs in, seeds docs, mints agents (45.914238ms)
✔ scopes decide which tools exist; spaces hide docs (27.965099ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (7.824844ms)
✔ proposal waits for the owner; approve applies it with the agent as author (4.371705ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.847954ms)
✔ logout-all kills existing sessions (1.380733ms)
✔ release guard requires private verified export and never follows redirect (18.340319ms)
✔ security headers on page (11.792961ms)
✔ list + detail + render (6.773158ms)
✔ render input validation (4.227157ms)
✔ unauthorized writes rejected (11.898731ms)
✔ unknown / private ids are 404 and errors leak nothing (1.152178ms)
✔ mcp: initialize, lists, missing args, get (3.329763ms)
✔ rate limit kicks in per IP (4.758959ms)
✔ READ_TOKEN gates the private deployment (0.730342ms)
✔ generate: owner token, template fill, budget, public needs human check (6.024028ms)
ℹ tests 37
ℹ suites 0
ℹ pass 37
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 217.773579
```

## Chromium：test/ui-smoke.py

```text
PASS {'width': 390, 'height': 844} dashboard, title/body search, Markdown, version diff, editable proposal, snapshot preview/step up, credential expiry, width/height/console
PASS {'width': 1280, 'height': 900} dashboard, title/body search, Markdown, version diff, editable proposal, snapshot preview/step up, credential expiry, width/height/console
```

## Chromium：test/ui-worker-smoke.py

```text
PASS 375x667: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
PASS 390x844: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
```

## npm run lint

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 lint
> node scripts/lint.mjs --dir . --public

11 prompts, 6 partials, 0 errors, 0 warnings
```

## npm run bundle

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 bundle
> node scripts/build.mjs --dir . --out dist && esbuild worker/src/index.mjs --bundle --format=esm --minify --outfile=worker/dist/worker.js

built 11 prompts -> <checkout>/dist

  worker/dist/worker.js  170.0kb

⚡ Done in 12ms
```

## 额外检查
对 678b946 至候选最终树的新增代码和文档运行仓库自带 scanText 规则（含凭证、邮箱、私有路径和非文档 IP）；不是云端秘钥轮换或真实 CWV/A11y 认证。对 scripts/deploy.sh 执行 bash -n，不执行部署。
