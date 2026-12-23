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
63/63 全量；54/54 本地防护子集（不相加）；浏览器验收含真实本地 Worker + 隔离 KV 的小规模完整操作。2,000 历史验证为实际 Worker 代码所调用的备份和恢复模块配严格内存 KV，不冒称线上、安卓系统或 Cloudflare 限额真机。两条路径用同一份 2,001 记录归档独立恢复，比对每一版本的完整对象。650 任务 UTC 预算，文件与日快照各暂停四次；每次实测写入最多51次，模块拒绝估算超过150。大于8 MiB 样本 9,922,349 字节、10 个块。模拟日历不是现实运行耗时。

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3057}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3019}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (930.977095ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (4.593752ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (1.533681ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (1.725039ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (1.126978ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (0.965805ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (56.213428ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (25.225195ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (225.939212ms)
✔ archive detects index changes on resume and will not expose partial chunks (2.180306ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (92.703825ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (240.968392ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (5.601534ms)
✔ archive stream refuses oversized lines and invalid byte sequences (5.912563ms)
✔ script can be concatenated into the strict bundled UI (0.672934ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (25.735895ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (0.894558ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (30.6018ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (18.466708ms)
✔ trash hides document and history, preserves versions and restores by base version (8.868469ms)
✔ import remains no-overwrite if a missing record is created after preview (0.959166ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (64.164733ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.615302ms)
✔ no session -> nothing (11.283389ms)
✔ login: wrong password locks IP after 8, CSRF blocked (51.381885ms)
✔ create, save, conflict, history, rollback (9.850329ms)
✔ logout clears cookie; unconfigured deployment 404s (1.03522ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.196562ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.772144ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (23.710637ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.156554ms)
✔ known login learns one network, new network is audited without a raw address (2.137572ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (46.011469ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (1.783789ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (45.451765ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (9.152497ms)
✔ KB lesson/result waits for owner approval before any private inbox write (16.530789ms)
✔ owner logs in, seeds docs, mints agents (32.593382ms)
✔ scopes decide which tools exist; spaces hide docs (17.281351ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (5.849988ms)
✔ proposal waits for the owner; approve applies it with the agent as author (4.598432ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (5.352409ms)
✔ logout-all kills existing sessions (1.564389ms)
✔ release guard requires private verified export and never follows redirect (18.376121ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (11.382202ms)
✔ substitutes and reports missing (1.978232ms)
✔ defaults reference other vars (0.146831ms)
✔ values are not re-expanded (no injection) (0.11282ms)
✔ escaped braces stay literal (0.097798ms)
✔ undeclared variables are missing (0.087552ms)
✔ variable validation (0.51733ms)
✔ partials expand, cycles and missing rejected (0.355126ms)
✔ library loads fixture, injects lessons and partial vars (11.271992ms)
✔ sensitive scanner (1.596487ms)
✔ security headers on page (5.243083ms)
✔ list + detail + render (3.934841ms)
✔ render input validation (2.6401ms)
✔ unauthorized writes rejected (6.080566ms)
✔ unknown / private ids are 404 and errors leak nothing (0.525682ms)
✔ mcp: initialize, lists, missing args, get (2.46109ms)
✔ rate limit kicks in per IP (5.349194ms)
✔ READ_TOKEN gates the private deployment (0.698593ms)
✔ generate: owner token, template fill, budget, public needs human check (3.818836ms)
ℹ tests 63
ℹ suites 0
ℹ pass 63
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 1056.820306
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3057}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"taskBudgetPauses":4,"lastUTC":"2026-12-22","writes":3019}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (830.619182ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (4.363875ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (1.508613ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (2.222248ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (1.170794ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (0.947508ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (34.491611ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (7.950409ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (107.913831ms)
✔ archive detects index changes on resume and will not expose partial chunks (2.046493ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (76.613037ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (146.744348ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (3.959956ms)
✔ archive stream refuses oversized lines and invalid byte sequences (3.046551ms)
✔ script can be concatenated into the strict bundled UI (0.485432ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (19.526681ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (0.914208ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (25.496848ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (18.404801ms)
✔ trash hides document and history, preserves versions and restores by base version (9.96148ms)
✔ import remains no-overwrite if a missing record is created after preview (0.599003ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (46.35512ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (2.36308ms)
✔ no session -> nothing (5.742443ms)
✔ login: wrong password locks IP after 8, CSRF blocked (46.451651ms)
✔ create, save, conflict, history, rollback (13.367261ms)
✔ logout clears cookie; unconfigured deployment 404s (1.122491ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.463742ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.913272ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (17.678457ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (2.142418ms)
✔ known login learns one network, new network is audited without a raw address (1.723707ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (40.562689ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.399095ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (29.975395ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (6.655278ms)
✔ KB lesson/result waits for owner approval before any private inbox write (14.334698ms)
✔ owner logs in, seeds docs, mints agents (28.788257ms)
✔ scopes decide which tools exist; spaces hide docs (15.477571ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (8.393066ms)
✔ proposal waits for the owner; approve applies it with the agent as author (2.685947ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (5.12375ms)
✔ logout-all kills existing sessions (1.019095ms)
✔ release guard requires private verified export and never follows redirect (20.312186ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (9.356377ms)
✔ security headers on page (4.790458ms)
✔ list + detail + render (4.070753ms)
✔ render input validation (1.607342ms)
✔ unauthorized writes rejected (4.716557ms)
✔ unknown / private ids are 404 and errors leak nothing (0.494084ms)
✔ mcp: initialize, lists, missing args, get (1.937129ms)
✔ rate limit kicks in per IP (3.008423ms)
✔ READ_TOKEN gates the private deployment (0.469808ms)
✔ generate: owner token, template fill, budget, public needs human check (2.867721ms)
ℹ tests 54
ℹ suites 0
ℹ pass 54
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 924.128558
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

  worker/dist/worker.js  204.5kb

⚡ Done in 9ms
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

额外安全检查：启动时即使索引为空，也分页探查业务键前缀，发现未索引的旧文档则拒绝。最终补丁从 678b946 逐条 git am 后重跑。

## 后续轮：读回凭据和混合档案
从 SHA-256 为 e0b2b664ce6827615be7316bd74be195d432ee683002911d13e7a08f5340d0c9 的上一版 27 补丁重放，原基线 63/63。本轮全量70/70，离线安全子集61/61（与全量重叠）。2,000 历史+当前版本按文件和日期各完整读回，清单一致、归一化摘要一致；每推进一步实测最高106次KV操作、其中最多51笔写；650写/UTC日软预算，两条路径各5次暂停再继续。混合小样覆盖回收标记、吊销凭证、待审意见和审计。发现并修正旧逻辑误把审计条目加进凭证索引。故障时不颁发凭据，也不重写业务资料。未部署、未以本地模拟证明云端区域间一致性。
本轮还用 Chromium 143 手机视口对同一 Worker 和隔离内存 KV，从文件预检到完成屏幕验证可见的读回凭据，无页面异常；旧页面与暂停/重跑模拟接口也另测。第一次浏览器演练发现测试等待过短及凭据未显示，修复后再跑。单次目录核验最多5页、每页最多24项，针对索引的一页至多24个索引读、16个已验证分片读及一次列表，另有少量游标和预算操作；不是对真实云端 CPU 的保证。

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
✔ temporary missing readback never issues receipt and resumes without touching business keys (117.915316ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (58.799835ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (14.380983ms)
✔ orphan history index blocks a supposedly empty destination before writing (3.81623ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (23.28728ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (38.896954ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3208}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3170}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (4806.524091ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (159.000592ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (22.14293ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (24.780805ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (9.015267ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (6.477565ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (93.92583ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (23.17794ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (116.975457ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (624.556509ms)
✔ archive detects index changes on resume and will not expose partial chunks (14.840413ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (175.301571ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (622.332861ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (32.524291ms)
✔ archive stream refuses oversized lines and invalid byte sequences (12.905204ms)
✔ script can be concatenated into the strict bundled UI (5.08012ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (90.716443ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.965566ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (102.422672ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (59.109843ms)
✔ trash hides document and history, preserves versions and restores by base version (30.560712ms)
✔ import remains no-overwrite if a missing record is created after preview (2.005473ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1908,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1908,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (185.581853ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (53.432699ms)
✔ no session -> nothing (16.812419ms)
✔ login: wrong password locks IP after 8, CSRF blocked (168.998555ms)
✔ create, save, conflict, history, rollback (69.292555ms)
✔ logout clears cookie; unconfigured deployment 404s (2.91971ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (3.869858ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.33114ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (52.608668ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (4.324878ms)
✔ known login learns one network, new network is audited without a raw address (7.739375ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (134.970622ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (3.744892ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (149.629936ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (46.925431ms)
✔ KB lesson/result waits for owner approval before any private inbox write (48.749032ms)
✔ owner logs in, seeds docs, mints agents (162.306429ms)
✔ scopes decide which tools exist; spaces hide docs (102.680172ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (18.83577ms)
✔ proposal waits for the owner; approve applies it with the agent as author (23.708213ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (26.305454ms)
✔ logout-all kills existing sessions (5.681162ms)
✔ release guard requires private verified export and never follows redirect (20.396226ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (24.445731ms)
✔ substitutes and reports missing (3.795664ms)
✔ defaults reference other vars (0.42503ms)
✔ values are not re-expanded (no injection) (0.26065ms)
✔ escaped braces stay literal (0.304ms)
✔ undeclared variables are missing (0.236793ms)
✔ variable validation (1.800192ms)
✔ partials expand, cycles and missing rejected (0.596191ms)
✔ library loads fixture, injects lessons and partial vars (32.640951ms)
✔ sensitive scanner (4.09539ms)
✔ security headers on page (14.967918ms)
✔ list + detail + render (22.997068ms)
✔ render input validation (4.057817ms)
✔ unauthorized writes rejected (26.418769ms)
✔ unknown / private ids are 404 and errors leak nothing (2.614669ms)
✔ mcp: initialize, lists, missing args, get (7.027278ms)
✔ rate limit kicks in per IP (25.182197ms)
✔ READ_TOKEN gates the private deployment (2.438286ms)
✔ generate: owner token, template fill, budget, public needs human check (15.255727ms)
ℹ tests 70
ℹ suites 0
ℹ pass 70
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5476.578573
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
✔ temporary missing readback never issues receipt and resumes without touching business keys (98.882485ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (75.283543ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (25.606601ms)
✔ orphan history index blocks a supposedly empty destination before writing (4.65237ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (12.959991ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (34.162151ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3208}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3170}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (5030.745416ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (31.22621ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (10.657843ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (15.828421ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (6.553952ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (6.454781ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (210.88223ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (46.658787ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (122.322965ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (538.08227ms)
✔ archive detects index changes on resume and will not expose partial chunks (15.109751ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (205.449508ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (445.939926ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (80.314214ms)
✔ archive stream refuses oversized lines and invalid byte sequences (26.066126ms)
✔ script can be concatenated into the strict bundled UI (4.647801ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (83.696315ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (3.851573ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (83.855374ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (80.609351ms)
✔ trash hides document and history, preserves versions and restores by base version (36.008942ms)
✔ import remains no-overwrite if a missing record is created after preview (4.164588ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (145.682127ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (25.674463ms)
✔ no session -> nothing (40.222195ms)
✔ login: wrong password locks IP after 8, CSRF blocked (221.68773ms)
✔ create, save, conflict, history, rollback (39.637146ms)
✔ logout clears cookie; unconfigured deployment 404s (1.998594ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (3.379198ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.653072ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (34.702907ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (2.490215ms)
✔ known login learns one network, new network is audited without a raw address (16.767435ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (92.086891ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (3.180119ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (67.050957ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (42.934369ms)
✔ KB lesson/result waits for owner approval before any private inbox write (65.884974ms)
✔ owner logs in, seeds docs, mints agents (158.985103ms)
✔ scopes decide which tools exist; spaces hide docs (74.508369ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (42.105689ms)
✔ proposal waits for the owner; approve applies it with the agent as author (19.001661ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (32.958637ms)
✔ logout-all kills existing sessions (2.079201ms)
✔ release guard requires private verified export and never follows redirect (30.525306ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (32.837951ms)
✔ security headers on page (19.988771ms)
✔ list + detail + render (11.117346ms)
✔ render input validation (1.781982ms)
✔ unauthorized writes rejected (30.172405ms)
✔ unknown / private ids are 404 and errors leak nothing (0.69991ms)
✔ mcp: initialize, lists, missing args, get (3.473534ms)
✔ rate limit kicks in per IP (7.41674ms)
✔ READ_TOKEN gates the private deployment (0.568814ms)
✔ generate: owner token, template fill, budget, public needs human check (8.729242ms)
ℹ tests 61
ℹ suites 0
ℹ pass 61
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 5759.752467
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

  worker/dist/worker.js  210.0kb

⚡ Done in 110ms
```

### 实际 Chromium / Worker / 隔离 KV

```text
PASS 390×844 real Worker: login, file stage, zero-data preflight, confirmation, exact old & current values, visible readback receipt, zero page errors
```

### 界面契约场景

```text
PASS archive 390px: one verified NDJSON download, streamed stage, separate preflight/consent, pause/reload/continue
```

### 旧浏览器流程回归

```text
PASS 375x667: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
PASS 390x844: real Worker + local in-memory KV; login, doc/search/tag/diff, recent authentication, scoped proposal and edit approval, export and no-write preview
```

## 免费额度、8,000 历史和配对回滚
官方依据：[KV 定价与 UTC 额度](https://developers.cloudflare.com/kv/platform/pricing/)、[KV 平台限制](https://developers.cloudflare.com/kv/platform/limits/)、[Workers 平台限制](https://developers.cloudflare.com/workers/platform/limits/)。

隔离本地轮结果：75/75 全量，66/66 重叠安全回归，基础渲染、旧数据兼容和 Chromium 恢复通过。合成 KV 同时给源与恢复记一个账户：8,000 历史 + 当前删除版完全相等，78 块；源暂停1次，恢复暂停18次，跨20个模拟 UTC 日，实测账户单日峰值862次写、581次列举；恢复每步最高108次 KV 操作。另复测列表余额不足不调用、窗口跨日只保留旧账本、429 后不推进且可重试。此为 Worker 代码实际调用的本地存储模型，不是生产账号、真实 CPU 或跨区测试。

回滚：旧版本模块取自 `git archive 678b946`，在一次性目录按锁安装依赖后生成测试库；随后当前分支执行 `node test/archive-rollback-rehearsal.mjs <local-baseline>/worker/src/index.mjs`。只使用合成记录和本地凭据。结果见下，不等于部署回滚。

完整命令输出（仅用 <checkout> 隐去本地路径）：

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
{"history":8000,"chunks":78,"sourcePauses":1,"restorePauses":18,"days":20,"combinedMaxWrites":862,"combinedMaxLists":581,"restorePeakOperations":108,"tombstoneRestored":true}
✔ 8,000 histories with archive and restore sharing synthetic Free account through UTC rollover (31120.228395ms)
✔ inventory rejects an exhausted list reservation without issuing a single list; follows next UTC day (14.234638ms)
✔ stale UTC execution clock does not start new source or destination writes (28.821611ms)
✔ successful source reservation before UTC rollover cannot publish a subsequent dated snapshot (35.456158ms)
✔ storage provider 429 on the list call preserves inventory checkpoint and receipt stays absent (30.165071ms)
✔ temporary missing readback never issues receipt and resumes without touching business keys (197.697997ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (210.27496ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (65.219236ms)
✔ orphan history index blocks a supposedly empty destination before writing (39.679948ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (55.74427ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (98.360364ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3208}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3170}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (16468.45958ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (11.717474ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (1.819583ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (4.160178ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (3.346576ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (2.044605ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (192.07522ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (93.496597ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (266.707537ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (845.262218ms)
✔ archive detects index changes on resume and will not expose partial chunks (13.321672ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (502.772993ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (1417.418409ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (85.172287ms)
✔ archive stream refuses oversized lines and invalid byte sequences (216.475352ms)
✔ script can be concatenated into the strict bundled UI (115.801735ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (122.919299ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (11.348146ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (154.386356ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (299.24729ms)
✔ trash hides document and history, preserves versions and restores by base version (108.185255ms)
✔ import remains no-overwrite if a missing record is created after preview (17.286071ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1909,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (521.395107ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (18.138358ms)
✔ no session -> nothing (23.265995ms)
✔ login: wrong password locks IP after 8, CSRF blocked (164.325849ms)
✔ create, save, conflict, history, rollback (28.476997ms)
✔ logout clears cookie; unconfigured deployment 404s (1.675449ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (13.938838ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.62558ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (79.462094ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (4.944088ms)
✔ known login learns one network, new network is audited without a raw address (7.397085ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (167.281098ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (11.200718ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (267.461344ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (33.567513ms)
✔ KB lesson/result waits for owner approval before any private inbox write (152.379043ms)
✔ owner logs in, seeds docs, mints agents (171.24045ms)
✔ scopes decide which tools exist; spaces hide docs (120.819659ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (43.943995ms)
✔ proposal waits for the owner; approve applies it with the agent as author (85.698065ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (43.5224ms)
✔ logout-all kills existing sessions (4.869361ms)
✔ release guard requires private verified export and never follows redirect (114.797538ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (83.202266ms)
✔ substitutes and reports missing (10.561661ms)
✔ defaults reference other vars (0.258638ms)
✔ values are not re-expanded (no injection) (0.138327ms)
✔ escaped braces stay literal (0.136386ms)
✔ undeclared variables are missing (0.259958ms)
✔ variable validation (2.816073ms)
✔ partials expand, cycles and missing rejected (3.772872ms)
✔ library loads fixture, injects lessons and partial vars (69.948271ms)
✔ sensitive scanner (3.419979ms)
✔ security headers on page (20.328141ms)
✔ list + detail + render (21.113787ms)
✔ render input validation (11.231202ms)
✔ unauthorized writes rejected (39.329076ms)
✔ unknown / private ids are 404 and errors leak nothing (4.750807ms)
✔ mcp: initialize, lists, missing args, get (14.333903ms)
✔ rate limit kicks in per IP (19.61785ms)
✔ READ_TOKEN gates the private deployment (0.908503ms)
✔ generate: owner token, template fill, budget, public needs human check (11.92763ms)
ℹ tests 75
ℹ suites 0
ℹ pass 75
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 31650.436551
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
{"history":8000,"chunks":78,"sourcePauses":1,"restorePauses":18,"days":20,"combinedMaxWrites":862,"combinedMaxLists":581,"restorePeakOperations":108,"tombstoneRestored":true}
✔ 8,000 histories with archive and restore sharing synthetic Free account through UTC rollover (19288.544857ms)
✔ inventory rejects an exhausted list reservation without issuing a single list; follows next UTC day (9.538872ms)
✔ stale UTC execution clock does not start new source or destination writes (3.146974ms)
✔ successful source reservation before UTC rollover cannot publish a subsequent dated snapshot (5.638673ms)
✔ storage provider 429 on the list call preserves inventory checkpoint and receipt stays absent (5.349024ms)
✔ temporary missing readback never issues receipt and resumes without touching business keys (697.151237ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (200.173921ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (94.028182ms)
✔ orphan history index blocks a supposedly empty destination before writing (14.904493ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (174.171664ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (115.886985ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3208}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3170}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (5722.784635ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (6.84036ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (2.966748ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (4.092105ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (2.249949ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (1.858103ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (279.625218ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (43.589891ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (82.255074ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (567.621878ms)
✔ archive detects index changes on resume and will not expose partial chunks (31.077218ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (783.118311ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (1115.716063ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (7.267586ms)
✔ archive stream refuses oversized lines and invalid byte sequences (19.904418ms)
✔ script can be concatenated into the strict bundled UI (12.869579ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (156.891195ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (1.629757ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (153.909057ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (150.230716ms)
✔ trash hides document and history, preserves versions and restores by base version (49.345868ms)
✔ import remains no-overwrite if a missing record is created after preview (1.268351ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1904,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1910,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1910,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (318.636771ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (13.835609ms)
✔ no session -> nothing (48.808976ms)
✔ login: wrong password locks IP after 8, CSRF blocked (496.291316ms)
✔ create, save, conflict, history, rollback (117.710059ms)
✔ logout clears cookie; unconfigured deployment 404s (5.30861ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (10.156259ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (5.288979ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (73.382328ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (2.410242ms)
✔ known login learns one network, new network is audited without a raw address (23.157771ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (235.141103ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (25.537818ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (380.263522ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (83.790666ms)
✔ KB lesson/result waits for owner approval before any private inbox write (191.397914ms)
✔ owner logs in, seeds docs, mints agents (218.936836ms)
✔ scopes decide which tools exist; spaces hide docs (214.5615ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (72.092348ms)
✔ proposal waits for the owner; approve applies it with the agent as author (15.597169ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (25.797519ms)
✔ logout-all kills existing sessions (9.153206ms)
✔ release guard requires private verified export and never follows redirect (143.122803ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (88.432325ms)
✔ security headers on page (10.374647ms)
✔ list + detail + render (7.443506ms)
✔ render input validation (14.489037ms)
✔ unauthorized writes rejected (14.793326ms)
✔ unknown / private ids are 404 and errors leak nothing (1.219005ms)
✔ mcp: initialize, lists, missing args, get (7.293209ms)
✔ rate limit kicks in per IP (14.160691ms)
✔ READ_TOKEN gates the private deployment (1.325976ms)
✔ generate: owner token, template fill, budget, public needs human check (6.520692ms)
ℹ tests 66
ℹ suites 0
ℹ pass 66
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 22287.461352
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

  worker/dist/worker.js  212.3kb

⚡ Done in 52ms
```

### Chromium / 实际本地 Worker

```text
PASS 390×844 real Worker: login, file stage, zero-data preflight, confirmation, exact old & current values, visible readback receipt, zero page errors
```

### Chromium / 暂停与刷新界面

```text
PASS archive 390px: one verified NDJSON download, streamed stage, separate preflight/consent, pause/reload/continue
```

### 准确基线 + 独立旧 KV 回滚演练

```text
PASS local rollback rehearsal: current Worker hides V2 tombstone (404); pinned old Worker + separate pre-change KV returns exact v1; old Worker + V2 KV exposes tombstone to owner (200, incompatible). Zero business-data writes.
```
