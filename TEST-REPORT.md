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
✔ archive includes stale-list indexed history, template feedback and credential metadata only (31.323048ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.838705ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (32.08411ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (17.443022ms)
✔ trash hides document and history, preserves versions and restores by base version (9.573082ms)
✔ import remains no-overwrite if a missing record is created after preview (0.597011ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (7.004487ms)
✔ no session -> nothing (14.260995ms)
✔ login: wrong password locks IP after 8, CSRF blocked (43.6855ms)
✔ create, save, conflict, history, rollback (7.987761ms)
✔ logout clears cookie; unconfigured deployment 404s (1.187642ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.216294ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.811925ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (15.034092ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.324088ms)
✔ known login learns one network, new network is audited without a raw address (1.853566ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (35.635378ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.886795ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (55.277419ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (8.244638ms)
✔ KB lesson/result waits for owner approval before any private inbox write (17.051908ms)
✔ owner logs in, seeds docs, mints agents (55.977824ms)
✔ scopes decide which tools exist; spaces hide docs (26.920085ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (5.443433ms)
✔ proposal waits for the owner; approve applies it with the agent as author (3.293218ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (5.314528ms)
✔ logout-all kills existing sessions (1.154642ms)
✔ release guard requires private verified export and never follows redirect (18.640183ms)
✔ substitutes and reports missing (1.582297ms)
✔ defaults reference other vars (0.149806ms)
✔ values are not re-expanded (no injection) (0.116325ms)
✔ escaped braces stay literal (0.175114ms)
✔ undeclared variables are missing (0.113972ms)
✔ variable validation (1.356948ms)
✔ partials expand, cycles and missing rejected (0.964465ms)
✔ library loads fixture, injects lessons and partial vars (17.33856ms)
✔ sensitive scanner (3.99726ms)
✔ security headers on page (4.720181ms)
✔ list + detail + render (3.053437ms)
✔ render input validation (1.41839ms)
✔ unauthorized writes rejected (3.949408ms)
✔ unknown / private ids are 404 and errors leak nothing (1.428125ms)
✔ mcp: initialize, lists, missing args, get (2.052716ms)
✔ rate limit kicks in per IP (2.945194ms)
✔ READ_TOKEN gates the private deployment (0.443599ms)
✔ generate: owner token, template fill, budget, public needs human check (3.01574ms)
ℹ tests 46
ℹ suites 0
ℹ pass 46
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 338.365642
```

## node scripts/pentest.mjs（本地、无目标参数）

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
✔ archive includes stale-list indexed history, template feedback and credential metadata only (23.131789ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.290988ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (30.773098ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (19.047508ms)
✔ trash hides document and history, preserves versions and restores by base version (9.778162ms)
✔ import remains no-overwrite if a missing record is created after preview (0.964806ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (1.851823ms)
✔ no session -> nothing (10.333992ms)
✔ login: wrong password locks IP after 8, CSRF blocked (40.129543ms)
✔ create, save, conflict, history, rollback (12.132796ms)
✔ logout clears cookie; unconfigured deployment 404s (1.047901ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.030494ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.011066ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (15.103938ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.30596ms)
✔ known login learns one network, new network is audited without a raw address (2.011635ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (36.231599ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (1.963543ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (36.363698ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (8.727642ms)
✔ KB lesson/result waits for owner approval before any private inbox write (14.785077ms)
✔ owner logs in, seeds docs, mints agents (30.445394ms)
✔ scopes decide which tools exist; spaces hide docs (14.67446ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (5.479697ms)
✔ proposal waits for the owner; approve applies it with the agent as author (3.903659ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.068268ms)
✔ logout-all kills existing sessions (1.35202ms)
✔ release guard requires private verified export and never follows redirect (13.74638ms)
✔ security headers on page (9.113078ms)
✔ list + detail + render (6.172182ms)
✔ render input validation (2.220551ms)
✔ unauthorized writes rejected (7.023907ms)
✔ unknown / private ids are 404 and errors leak nothing (0.805055ms)
✔ mcp: initialize, lists, missing args, get (4.326007ms)
✔ rate limit kicks in per IP (6.669482ms)
✔ READ_TOKEN gates the private deployment (0.558913ms)
✔ generate: owner token, template fill, budget, public needs human check (4.08954ms)
ℹ tests 37
ℹ suites 0
ℹ pass 37
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 198.462006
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

最终重放一次发现上游断言把合法随机令牌中的下划线当作秘密结束，误报“secret never listed”。现在按完整格式取全部秘密比较，不改变凭证安全策略；独立生成随机令牌重跑 KB 套件 25/25 次成功。最终变更新增行敏感扫描：0 命中。

## 补验：恢复上限（取代上面首次候选的通过计数）
更新候选全量 47/47；离线安全用例复跑 38/38（重叠）；真实本地 Worker 375×667、390×844 再次通过。以下是更新候选两套测试的完整输出。

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
✔ archive includes stale-list indexed history, template feedback and credential metadata only (29.90268ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.755737ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (36.692247ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (14.756301ms)
✔ trash hides document and history, preserves versions and restores by base version (6.591408ms)
✔ import remains no-overwrite if a missing record is created after preview (0.607224ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (45.134149ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.517461ms)
✔ no session -> nothing (9.366976ms)
✔ login: wrong password locks IP after 8, CSRF blocked (43.333041ms)
✔ create, save, conflict, history, rollback (10.002203ms)
✔ logout clears cookie; unconfigured deployment 404s (0.781222ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (1.772086ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.584808ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (18.912963ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.205332ms)
✔ known login learns one network, new network is audited without a raw address (1.621247ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (25.994557ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.267307ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (52.189821ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (7.591519ms)
✔ KB lesson/result waits for owner approval before any private inbox write (14.344979ms)
✔ owner logs in, seeds docs, mints agents (34.315634ms)
✔ scopes decide which tools exist; spaces hide docs (17.546261ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (5.805452ms)
✔ proposal waits for the owner; approve applies it with the agent as author (6.685752ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.773033ms)
✔ logout-all kills existing sessions (1.684666ms)
✔ release guard requires private verified export and never follows redirect (10.818008ms)
✔ substitutes and reports missing (2.869657ms)
✔ defaults reference other vars (0.243504ms)
✔ values are not re-expanded (no injection) (0.177778ms)
✔ escaped braces stay literal (0.1852ms)
✔ undeclared variables are missing (0.145763ms)
✔ variable validation (0.839645ms)
✔ partials expand, cycles and missing rejected (0.441632ms)
✔ library loads fixture, injects lessons and partial vars (14.686784ms)
✔ sensitive scanner (4.414419ms)
✔ security headers on page (4.880002ms)
✔ list + detail + render (4.673859ms)
✔ render input validation (2.644499ms)
✔ unauthorized writes rejected (8.524342ms)
✔ unknown / private ids are 404 and errors leak nothing (0.624215ms)
✔ mcp: initialize, lists, missing args, get (2.930518ms)
✔ rate limit kicks in per IP (4.330309ms)
✔ READ_TOKEN gates the private deployment (0.917407ms)
✔ generate: owner token, template fill, budget, public needs human check (5.368584ms)
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 305.172069
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
✔ archive includes stale-list indexed history, template feedback and credential metadata only (17.966684ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.426978ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (33.247636ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (16.904225ms)
✔ trash hides document and history, preserves versions and restores by base version (9.006727ms)
✔ import remains no-overwrite if a missing record is created after preview (0.751331ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (41.284868ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.69074ms)
✔ no session -> nothing (13.561964ms)
✔ login: wrong password locks IP after 8, CSRF blocked (37.267867ms)
✔ create, save, conflict, history, rollback (7.859009ms)
✔ logout clears cookie; unconfigured deployment 404s (0.738131ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.314734ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.161529ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (20.702602ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.903125ms)
✔ known login learns one network, new network is audited without a raw address (1.871768ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (31.626826ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.382045ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (38.0601ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (7.991639ms)
✔ KB lesson/result waits for owner approval before any private inbox write (25.23848ms)
✔ owner logs in, seeds docs, mints agents (38.156054ms)
✔ scopes decide which tools exist; spaces hide docs (24.605267ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (8.299433ms)
✔ proposal waits for the owner; approve applies it with the agent as author (5.84599ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.303938ms)
✔ logout-all kills existing sessions (1.241369ms)
✔ release guard requires private verified export and never follows redirect (19.839984ms)
✔ security headers on page (7.539228ms)
✔ list + detail + render (4.49736ms)
✔ render input validation (2.115365ms)
✔ unauthorized writes rejected (4.121915ms)
✔ unknown / private ids are 404 and errors leak nothing (2.127913ms)
✔ mcp: initialize, lists, missing args, get (2.721607ms)
✔ rate limit kicks in per IP (5.125785ms)
✔ READ_TOKEN gates the private deployment (0.500734ms)
✔ generate: owner token, template fill, budget, public needs human check (4.630379ms)
ℹ tests 38
ℹ suites 0
ℹ pass 38
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 219.546541
```

### Chromium: Worker + 内存 KV

```text
PASS 375x667: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
PASS 390x844: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
```

### npm run bundle

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 bundle
> node scripts/build.mjs --dir . --out dist && esbuild worker/src/index.mjs --bundle --format=esm --minify --outfile=worker/dist/worker.js

built 11 prompts -> <checkout>/dist

  worker/dist/worker.js  170.1kb

⚡ Done in 9ms
```

## 分段 V2 最终复核（新版本）
62/62 全量；53/53 本地防护子集（不相加）；浏览器验收含真实本地 Worker + 隔离 KV 的小规模完整操作。2,000 历史验证为实际 Worker 代码所调用的备份和恢复模块配严格内存 KV，不冒称线上、安卓系统或 Cloudflare 限额真机。两条路径用同一份 2,001 记录归档独立恢复，比对每一版本的完整对象。650 任务 UTC 预算，文件与日快照各暂停四次；每次实测写入最多51次，模块拒绝估算超过150。大于8 MiB 样本 9,922,349 字节、10 个块。模拟日历不是现实运行耗时。

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3057}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3019}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (861.072199ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (4.963462ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (1.545189ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (1.726662ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (1.594643ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (43.170147ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (17.028349ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (200.47112ms)
✔ archive detects index changes on resume and will not expose partial chunks (4.587305ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (116.56112ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (201.047804ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (6.08363ms)
✔ archive stream refuses oversized lines and invalid byte sequences (4.691492ms)
✔ script can be concatenated into the strict bundled UI (1.057725ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (24.023164ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (3.522059ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (22.817647ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (10.447179ms)
✔ trash hides document and history, preserves versions and restores by base version (8.820887ms)
✔ import remains no-overwrite if a missing record is created after preview (0.4978ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (75.099909ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.860432ms)
✔ no session -> nothing (9.903018ms)
✔ login: wrong password locks IP after 8, CSRF blocked (49.048038ms)
✔ create, save, conflict, history, rollback (17.021679ms)
✔ logout clears cookie; unconfigured deployment 404s (1.16776ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (1.751931ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.853447ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (19.770433ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (2.477465ms)
✔ known login learns one network, new network is audited without a raw address (4.246311ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (36.079272ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (1.727064ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (33.318101ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (6.770937ms)
✔ KB lesson/result waits for owner approval before any private inbox write (14.593559ms)
✔ owner logs in, seeds docs, mints agents (26.718267ms)
✔ scopes decide which tools exist; spaces hide docs (13.276924ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (6.398576ms)
✔ proposal waits for the owner; approve applies it with the agent as author (4.794307ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (3.733988ms)
✔ logout-all kills existing sessions (2.080076ms)
✔ release guard requires private verified export and never follows redirect (15.724534ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (6.082629ms)
✔ substitutes and reports missing (1.352269ms)
✔ defaults reference other vars (0.141202ms)
✔ values are not re-expanded (no injection) (0.115805ms)
✔ escaped braces stay literal (0.102285ms)
✔ undeclared variables are missing (0.088614ms)
✔ variable validation (0.520174ms)
✔ partials expand, cycles and missing rejected (0.319402ms)
✔ library loads fixture, injects lessons and partial vars (9.556575ms)
✔ sensitive scanner (1.662437ms)
✔ security headers on page (4.847397ms)
✔ list + detail + render (3.202187ms)
✔ render input validation (1.397056ms)
✔ unauthorized writes rejected (5.116804ms)
✔ unknown / private ids are 404 and errors leak nothing (0.571852ms)
✔ mcp: initialize, lists, missing args, get (2.041147ms)
✔ rate limit kicks in per IP (3.330701ms)
✔ READ_TOKEN gates the private deployment (0.421225ms)
✔ generate: owner token, template fill, budget, public needs human check (3.244331ms)
ℹ tests 62
ℹ suites 0
ℹ pass 62
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1002.114978
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3057}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3019}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (896.117247ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (6.65341ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (4.089559ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (3.723753ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (1.477577ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (28.188572ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (14.369151ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (107.123568ms)
✔ archive detects index changes on resume and will not expose partial chunks (2.622503ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (84.061328ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (249.816399ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (4.92865ms)
✔ archive stream refuses oversized lines and invalid byte sequences (3.772787ms)
✔ script can be concatenated into the strict bundled UI (0.553013ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (22.317923ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (0.979637ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (23.127603ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (10.648863ms)
✔ trash hides document and history, preserves versions and restores by base version (6.551716ms)
✔ import remains no-overwrite if a missing record is created after preview (0.593695ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (57.606564ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (1.747945ms)
✔ no session -> nothing (5.634534ms)
✔ login: wrong password locks IP after 8, CSRF blocked (31.802751ms)
✔ create, save, conflict, history, rollback (13.384982ms)
✔ logout clears cookie; unconfigured deployment 404s (1.533041ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (3.305032ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.687714ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (19.462208ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.67833ms)
✔ known login learns one network, new network is audited without a raw address (5.322183ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (28.462656ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (1.457006ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (32.578491ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (7.048615ms)
✔ KB lesson/result waits for owner approval before any private inbox write (11.989143ms)
✔ owner logs in, seeds docs, mints agents (24.507794ms)
✔ scopes decide which tools exist; spaces hide docs (13.424467ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (4.999116ms)
✔ proposal waits for the owner; approve applies it with the agent as author (2.734382ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (4.081312ms)
✔ logout-all kills existing sessions (1.043653ms)
✔ release guard requires private verified export and never follows redirect (9.421653ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (7.074494ms)
✔ security headers on page (4.297699ms)
✔ list + detail + render (3.028926ms)
✔ render input validation (1.402674ms)
✔ unauthorized writes rejected (6.693781ms)
✔ unknown / private ids are 404 and errors leak nothing (0.551801ms)
✔ mcp: initialize, lists, missing args, get (2.391545ms)
✔ rate limit kicks in per IP (4.141203ms)
✔ READ_TOKEN gates the private deployment (0.678833ms)
✔ generate: owner token, template fill, budget, public needs human check (3.805125ms)
ℹ tests 53
ℹ suites 0
ℹ pass 53
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1007.758601
```

### npm run lint

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 lint
> node scripts/lint.mjs --dir . --public

11 prompts, 6 partials, 0 errors, 0 warnings
```

### npm run bundle

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 bundle
> node scripts/build.mjs --dir . --out dist && esbuild worker/src/index.mjs --bundle --format=esm --minify --outfile=worker/dist/worker.js

built 11 prompts -> <checkout>/dist

  worker/dist/worker.js  204.3kb

⚡ Done in 7ms
```

### Chromium 旧功能实际 Worker

```text
PASS 375x667: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
PASS 390x844: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
```

### Chromium 分段还原实际 Worker

```text
PASS 390×844 real Worker: login, file stage, zero-data preflight, confirmation, exact old & current values, zero page errors
```

### Chromium 分段下载和暂停的接口模拟

```text
PASS archive 390px: one verified NDJSON download, streamed stage, separate preflight/consent, pause/reload/continue
```
