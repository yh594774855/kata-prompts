# 目标迭代协议
1. corco 口述一句需求；Hark 写 GOAL 草案与基线。dot 或望月/望风 Codex 为每条列编号、命令和可观察结果。
2. 每功能一提交；跑 npm ci、npm test、node scripts/pentest.mjs、npm run bundle 与密钥扫描；三轮复核手机、数据、权限。仅在本地或隔离测试库运行，不使用真实密钥与生产 KV。
3. git format-patch <base>..HEAD 连同 GOAL/PROGRESS/REVIEW/MIGRATION/TEST-REPORT/ITERATION 交 Hark。Hark 从干净基线 git am 并复测、看 diff、查密钥。
4. 发布脚本自动执行 scripts/predeploy-snapshot.mjs，失败停止；Hark 事先在隔离环境实测恢复，并核对数量；另建预览 Worker，使用线上数据的只读副本作来源、隔离副本作写入测试。禁止把生产 KV 绑定到预览写入器。
5. Hark 审核后才部署生产。保留上一版 Worker；24 小时内出问题回滚 Worker；数据回滚另用预览过的快照，不能混为一个发布按钮。
6. 使用 0.x.y 语义版本、CHANGELOG 记录行为和数据变更。智能体通过 kb_propose 向 kata-dev 空间“改进建议”文档提建议，只有所有者采纳后进入下轮。

归档容量回归：将 `test/archive-restore.test.mjs` 的 2,000 历史跨日/断点用例纳入复审。每次发布先把停写后最新的同一份快照恢复到空的隔离副本并逐项对比；使用 V2 的发布流程按 MIGRATION.md 传入实测清单 SHA，不应只通过下载就切换生产。
- 恢复出具凭据前不能视为完成。检查 2,000 历史完整深比之外，还要用混合归档演练回收、凭证吊销、建议与审计；确认失败路径不会改业务内容。
- 注册归档/恢复 Cron 前一并核对同账各 Worker 的 list、写入、存储和 CPU 额度。先备份并核对预算，再进行隔离恢复和配对回滚，绝不只换 Worker 代码后沿用新格式 KV。
