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
本轮验证了实际 Worker 请求处理、权限与页面脚本可构建。上一轮浏览器交互结果仅是历史证据；本轮未将未执行的原生浏览器场景计为通过。

### npm test

```text
npm warn Unknown env config "http-proxy". This will stop working in the next major version of npm. See `npm help npmrc` for supported config options.

> kata-prompts@0.4.0 test
> node scripts/build.mjs --dir test/fixtures/lib --out dist && node --test test/*.test.mjs

built 1 prompts -> <checkout>/dist
✔ temporary missing readback never issues receipt and resumes without touching business keys (104.60576ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (56.000223ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (20.085143ms)
✔ orphan history index blocks a supposedly empty destination before writing (9.196048ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (22.902931ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (15.566796ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3350}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3312}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (2167.202078ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (6.650595ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (4.217665ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (3.8701ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (2.032019ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (1.664759ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (294.837712ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (117.662241ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (74.876392ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (765.061921ms)
✔ archive detects index changes on resume and will not expose partial chunks (23.415562ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (350.255649ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (507.725211ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (9.497038ms)
✔ archive stream refuses oversized lines and invalid byte sequences (6.31703ms)
✔ script can be concatenated into the strict bundled UI (0.86455ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (158.155706ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (9.313973ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (199.816165ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (64.448219ms)
✔ trash hides document and history, preserves versions and restores by base version (22.328112ms)
✔ import remains no-overwrite if a missing record is created after preview (0.991238ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1901,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1907,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (206.695173ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (4.201057ms)
✔ no session -> nothing (20.194122ms)
✔ login: wrong password locks IP after 8, CSRF blocked (146.330216ms)
✔ create, save, conflict, history, rollback (39.336059ms)
✔ logout clears cookie; unconfigured deployment 404s (4.128156ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (6.787825ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (1.500488ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (53.704066ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (2.779746ms)
✔ known login learns one network, new network is audited without a raw address (8.025591ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (80.828453ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.94426ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (59.89048ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (25.700366ms)
✔ KB lesson/result waits for owner approval before any private inbox write (29.885622ms)
✔ owner logs in, seeds docs, mints agents (92.443629ms)
✔ scopes decide which tools exist; spaces hide docs (50.32886ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (24.986388ms)
✔ proposal waits for the owner; approve applies it with the agent as author (12.760533ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (10.813224ms)
✔ logout-all kills existing sessions (4.89575ms)
✔ release guard requires private verified export and never follows redirect (29.462949ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (20.640033ms)
✔ substitutes and reports missing (2.861575ms)
✔ defaults reference other vars (0.604505ms)
✔ values are not re-expanded (no injection) (0.191521ms)
✔ escaped braces stay literal (0.314357ms)
✔ undeclared variables are missing (0.918164ms)
✔ variable validation (0.97374ms)
✔ partials expand, cycles and missing rejected (0.96457ms)
✔ library loads fixture, injects lessons and partial vars (20.29514ms)
✔ sensitive scanner (5.603542ms)
✔ security headers on page (11.549424ms)
✔ list + detail + render (5.724993ms)
✔ render input validation (3.134736ms)
✔ unauthorized writes rejected (9.343754ms)
✔ unknown / private ids are 404 and errors leak nothing (0.817604ms)
✔ mcp: initialize, lists, missing args, get (9.147814ms)
✔ rate limit kicks in per IP (7.549864ms)
✔ READ_TOKEN gates the private deployment (0.777824ms)
✔ generate: owner token, template fill, budget, public needs human check (9.720263ms)
ℹ tests 70
ℹ suites 0
ℹ pass 70
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2385.018772
```

### node scripts/pentest.mjs

```text
PASS static: no dynamic HTML assignment sinks
built 1 prompts -> <checkout>/dist
✔ temporary missing readback never issues receipt and resumes without touching business keys (204.233175ms)
✔ readback refuses owner content mismatch, forged history metadata and unexpected listed rows without writing repairs (77.030547ms)
✔ receipt checkpoint write failure does not report success; retry commits the same verified data once (26.439339ms)
✔ orphan history index blocks a supposedly empty destination before writing (12.900307ms)
✔ previous finished jobs are unverified until explicitly backfilled with a receipt (36.254898ms)
✔ a temporarily incomplete prefix listing repeats the inventory rather than freezing a bad count (37.500553ms)
{"mode":"file","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3350}
{"mode":"snapshot","records":2001,"archiveBytes":434016,"chunks":19,"exportRequests":25,"restoredHistory":2000,"exactContentRows":2001,"maxObservedWritesPerAdvance":51,"maxObservedOperationsPerAdvance":106,"taskBudgetPauses":5,"lastUTC":"2026-12-23","writes":3312}
✔ 2,000 historical versions: archive, isolate, pause, UTC resumes, and compare all records; both sources (2016.741703ms)
✔ missing / damaged chunk halts file staging or preflight without document writes; non-isolated disabled (10.196893ms)
✔ duplicate and orphan versions fail preflight without writes to the destination library (2.562991ms)
✔ a verified dated snapshot is pinned for paused recovery even after original keys expire (4.666429ms)
✔ owner can abandon only a pre-mutation job and reopen the same source in a fresh job (2.482017ms)
✔ a missing docs index is not sufficient evidence of an empty isolated destination (2.512943ms)
✔ real Worker routes: private manifest and chunk, 428 gate, bad query, v2 restore only on isolated Worker (97.733111ms)
✔ terminally failed prior capture never blocks a newer day from reaching a ready manifest (24.348538ms)
PASS Worker fetch: owner-only receipt, verification timeout/missing retry, histories and no content in proof
✔ Worker fetch exposes no receipt before verified readback or without owner session (127.544038ms)
✔ archive resumes, reads 2,300+ legacy histories across indexes and list pages, and redacts credential hash (587.978576ms)
✔ archive detects index changes on resume and will not expose partial chunks (13.66981ms)
✔ archive splits multibyte large records below byte threshold with stable ordering (210.120792ms)
{"over8MiBBytes":9922349,"records":111,"chunks":10}
✔ archive exports more than 8 MiB without exceeding a single chunk budget (432.091814ms)
✔ archive stream parses UTF-8 across byte splits and preserves signed chunk text (6.477693ms)
✔ archive stream refuses oversized lines and invalid byte sequences (5.2242ms)
✔ script can be concatenated into the strict bundled UI (1.006828ms)
✔ archive includes stale-list indexed history, template feedback and credential metadata only (116.751654ms)
✔ backup never silently omits absent indexed history or accepts unsupported data (5.886612ms)
✔ gzip daily snapshot is idempotent, bounded and download retains JSON (135.590397ms)
✔ token export and session import are isolated; confirmation and fingerprint prevent stale plans (101.071777ms)
✔ trash hides document and history, preserves versions and restores by base version (26.149071ms)
✔ import remains no-overwrite if a missing record is created after preview (6.035963ms)
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"file","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"history":197,"records":198,"bytes":25718,"gzipBytes":1902,"method":"snapshot","wouldWrite":200,"status":200,"result":200,"destinationWrites":0}
{"applied":200,"plannedWrites":200,"actualWrites":201,"historicalVersionsRestored":197}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1908,"method":"file","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
{"history":198,"records":199,"bytes":25848,"gzipBytes":1908,"method":"snapshot","wouldWrite":201,"status":413,"result":"backup_write_limit","destinationWrites":0}
✔ documented restore: 200 planned writes passes; 201 stops file and daily snapshot with zero writes (154.308401ms)
✔ owner catalog: old docs, Chinese body search, tag validation, history and defaults (13.336383ms)
✔ no session -> nothing (11.861015ms)
✔ login: wrong password locks IP after 8, CSRF blocked (82.494641ms)
✔ create, save, conflict, history, rollback (23.56525ms)
✔ logout clears cookie; unconfigured deployment 404s (6.01079ms)
✔ default expiry and legacy shape; explicit validated dates; malformed stored expiry fails closed (2.416575ms)
✔ CIDR allows only included addresses, with compatible empty allowlist and safe invalid handling (0.982904ms)
✔ idle refresh extends to 30 minutes, recent auth expires, logout generation invalidates both (22.214788ms)
✔ daily quota refuses extra local writes and coalesces read writes on one daily meter (1.521391ms)
✔ known login learns one network, new network is audited without a raw address (1.954428ms)
✔ worker requires step-up for sensitive changes and retains valid credential metadata (56.164924ms)
✔ read body caps UTF-8 bytes across chunks before JSON decoding completes (2.210046ms)
✔ KB resources reveal only visible current docs; unknown and other-space are equivalent (59.407243ms)
✔ KB history is space-filtered metadata and search ranks title plus Chinese fallback (15.990421ms)
✔ KB lesson/result waits for owner approval before any private inbox write (23.207798ms)
✔ owner logs in, seeds docs, mints agents (79.342259ms)
✔ scopes decide which tools exist; spaces hide docs (44.898501ms)
✔ write needs baseVersion, records author, refuses secrets and foreign spaces (11.325184ms)
✔ proposal waits for the owner; approve applies it with the agent as author (6.048725ms)
✔ revoke and rotate cut access at once; bad tokens lock the IP (8.457842ms)
✔ logout-all kills existing sessions (3.819964ms)
✔ release guard requires private verified export and never follows redirect (26.815394ms)
✔ piecewise archive download pins manifest, validates hashes and leaves no damaged finished file (41.530662ms)
✔ security headers on page (24.11104ms)
✔ list + detail + render (16.85138ms)
✔ render input validation (10.472783ms)
✔ unauthorized writes rejected (24.956673ms)
✔ unknown / private ids are 404 and errors leak nothing (1.130562ms)
✔ mcp: initialize, lists, missing args, get (13.783478ms)
✔ rate limit kicks in per IP (10.674211ms)
✔ READ_TOKEN gates the private deployment (0.905543ms)
✔ generate: owner token, template fill, budget, public needs human check (11.629446ms)
ℹ tests 61
ℹ suites 0
ℹ pass 61
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2213.792221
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

  worker/dist/worker.js  209.5kb

⚡ Done in 29ms
```
