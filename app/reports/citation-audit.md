# 引用审计报告：报告里的「文件:行号」引用全量机检

- 性质：**只读扫描**。本器未修改任何被检文件，只写本报告。
- 扫描范围：`app/reports/**/*.md`（必）＋`team/**/*.md`（可选），共 816 件。
- 判定口径（照抄任务简报）：① 被引文件存在 ② 行号存在 ③ 该行**包含引文**（剥空白、允许截断）。
- 三态：**逐字命中**＝所标行含该引文；**行号错位**＝引文确实存在但不在所标行（给出实际行）；**引文改字**＝所标行带内引文与原文不逐字一致；**无法判定**＝被引文件不存在／行号越界／引文过短或疑非引文／全篇核不到。
- 若干判定细则（本器自定，明示以便复核）：比对前剥空白；另有一档归一比对额外剥 Markdown 装饰（` ** | ｜ \ 等），该档命中仍计「行号错位」并注明；引文被省略号切成的多截分别比对；「找得到引文的那一行」＝该行剥空白拼接串首现处（跨行引文按首现行计）。
- 已知局限（**不视为已证无错**）：① 只认 `文件名.md` + `L/第/:` + 行号 + 引文 的写法，行号与引文之间超过 40 字符/跨单元格的引用会被漏掉或记入「无法判定」；② 表格行引文常为多列拼接，判定偏保守；③ 指纹样式串（≥8 位 hex、形如文件路径）且被引文件中不存在的按「疑非引文」剔除，不计入总数；④ 引文 ≤5 字的命中标注「证据弱」。
- 复跑命令：`"$n" app/selfcheck/check-citations.mjs`（$n＝捆绑 node，工作目录＝工作区根）；幂等可重跑，不改任何被检文件。
- 指纹：`app/selfcheck/check-citations.mjs` sha256[0:16] = `adf51cac070e2f3e`；本报告上一版 sha256[0:16] = `ac1315bb6c4fe86e`（自指，复跑重算）。

## 一 · 总数与分类计数

| 项 | 数 |
|---|---|
| 带行号的引用总数 | 1786 |
| 其中 逐字命中 | 1154 |
| 其中 行号错位 | 224 |
| 其中 引文改字 | 0 |
| 其中 无法判定 | 408 |
| 问题合计（非逐字命中） | 632 |
| （另计：无行号、按口径不验的引用） | 348 |

## 二 · 问题集中在哪几件（非逐字命中，按条数降序）

| 被检报告 | 问题条数 |
|---|---|
| `app/reports/init-db-B-section.md` | 65 |
| `team/theory-ledger.md` | 47 |
| `app/reports/debt-ledger.md` | 30 |
| `team/write-log.md` | 29 |
| `app/reports/task-b14-hanglist.md` | 22 |
| `app/reports/qa-safety-layer.md` | 16 |
| `app/reports/qa-refusal-visibility.md` | 15 |
| `app/reports/owner-return-brief.md` | 14 |
| `app/reports/qa-god-vs-wall.md` | 13 |
| `app/reports/rebuild-blueprint.md` | 13 |
| `app/reports/qa-admin-ascension.md` | 12 |
| `app/reports/task-B-group-triage.md` | 9 |
| `app/reports/team-ops-study.md` | 8 |
| `app/reports/asset-validity-table.md` | 7 |
| `app/reports/asset-validity-verify-v2.md` | 7 |
| `app/reports/fix-time-sync-growth.md` | 7 |
| `app/reports/qa-god-behavior.md` | 7 |
| `app/reports/fix-cover2.md` | 6 |
| `app/reports/time-sweep-assets.md` | 6 |
| `app/reports/verify-p11p12-fix.md` | 6 |
| `team/dsh/nextlead-prompt-20261015.md` | 6 |
| `app/reports/asset-validity-verify.md` | 5 |
| `app/reports/impl-miss-world17.md` | 5 |
| `app/reports/init-db-owner-table.md` | 5 |
| `app/reports/qa-admin-verify.md` | 5 |
| `app/reports/spec-fix-mememo.md` | 5 |
| `app/reports/task-verify-b12b14-independent.md` | 5 |
| `team/ui-questions-for-code-group.md` | 5 |
| `app/reports/anchor-triage.md` | 4 |
| `app/reports/asset-baseline-inventory.md` | 4 |
| `app/reports/asset-citation-contamination-scan.md` | 4 |
| `app/reports/citation-scan-pass2.md` | 4 |
| `app/reports/datum-consistency-scan.md` | 4 |
| `app/reports/impl-miss-world16.md` | 4 |
| `app/reports/init-S3-design.md` | 4 |
| `app/reports/refresh-mechanisms-ruling.md` | 4 |
| `app/reports/spec-s4-29items.md` | 4 |
| `app/reports/task-debug-inventory.md` | 4 |
| `app/reports/task-numB1-survey.md` | 4 |
| `app/reports/verify-fix-mememo-world.md` | 4 |
| `team/INDEX.md` | 4 |
| `team/dsh/decision-world-seed-20261015.md` | 4 |
| `team/ui-closeout-for-code-group.md` | 4 |
| `app/reports/asset-baseline-archives.md` | 3 |
| `app/reports/asset-validity-table-v2.md` | 3 |
| `app/reports/chain-3-world.md` | 3 |
| `app/reports/design-axes-sliders.md` | 3 |
| `app/reports/design-prose-extraction.md` | 3 |
| `app/reports/gap-ui-surface.md` | 3 |
| `app/reports/source-vs-descendants.md` | 3 |
| `app/reports/spec-fix-world.md` | 3 |
| `app/reports/task-b1-narrow.md` | 3 |
| `app/reports/task-b12-consistency.md` | 3 |
| `app/reports/task-c2-cloudflared-steps.md` | 3 |
| `app/reports/time-rollback-design.md` | 3 |
| `team/spec-preset-classes.md` | 3 |
| `team/spec-ui-plan.md` | 3 |
| `app/reports/axes-var-verify.md` | 2 |
| `app/reports/beta-derivable.md` | 2 |
| `app/reports/coverage-progress.md` | 2 |
| `app/reports/design-code-functional-modules.md` | 2 |
| `app/reports/design-code-stimulus-c.md` | 2 |
| `app/reports/design-code-world-presets.md` | 2 |
| `app/reports/design-hidden-preset.md` | 2 |
| `app/reports/fix-admin-residue2.md` | 2 |
| `app/reports/fix-citation-assets-pass2.md` | 2 |
| `app/reports/fix-citation-mark-assets.md` | 2 |
| `app/reports/fix-citation-mark-verify.md` | 2 |
| `app/reports/fix-citations-miss3.md` | 2 |
| `app/reports/impl-diary-ui-partial.md` | 2 |
| `app/reports/impl-miss-cli2.md` | 2 |
| `app/reports/impl-miss-emo-aff.md` | 2 |
| `app/reports/impl-miss-emo3.md` | 2 |
| `app/reports/impl-miss-world12.md` | 2 |
| `app/reports/impl-ui-line.md` | 2 |
| `app/reports/qa-ascension-archive.md` | 2 |
| `app/reports/run-log.md` | 2 |
| `app/reports/task-bgroup-correct.md` | 2 |
| `app/reports/task-reg-batch8.md` | 2 |
| `app/reports/verify-beta-and-record.md` | 2 |
| `app/reports/verify-c11c12-script.md` | 2 |
| `app/reports/verify-miss-batch8.md` | 2 |
| `app/reports/verify-partial-11.md` | 2 |
| `team/design-gaps.md` | 2 |
| `team/dsh/plan-20261015-run-mv7v5hxi.md` | 2 |
| `team/dsh/remaining-work-20261015.md` | 2 |
| `team/dsh/world-triage-20261015.md` | 2 |
| `team/spec-time-traceability.md` | 2 |
| `team/spec-ui.md` | 2 |
| `app/reports/asset-baseline-t005.md` | 1 |
| `app/reports/batch-world.md` | 1 |
| `app/reports/breakpoints-triage.md` | 1 |
| `app/reports/c12-as-script.md` | 1 |
| `app/reports/catchup-actions.md` | 1 |
| `app/reports/cover-final.md` | 1 |
| `app/reports/cover-recheck.md` | 1 |
| `app/reports/design-code-variables.md` | 1 |
| `app/reports/f4-lineno.md` | 1 |
| `app/reports/fix-admin-code.md` | 1 |
| `app/reports/fix-admin-concepts-final.md` | 1 |
| `app/reports/fix-admin-residue-verify.md` | 1 |
| `app/reports/fix-admin-residue.md` | 1 |
| `app/reports/fix-admin-spec.md` | 1 |
| `app/reports/fix-admin-verify.md` | 1 |
| `app/reports/fix-check-stage8-scope.md` | 1 |
| `app/reports/fix-check-world-weather.md` | 1 |
| `app/reports/fix-citations-sweep.md` | 1 |
| `app/reports/fix-nolanding-classification.md` | 1 |
| `app/reports/fix-refusal-notes.md` | 1 |
| `app/reports/fix-tsref2.md` | 1 |
| `app/reports/fix-ui-plan-gaps.md` | 1 |
| `app/reports/impl-ascension.md` | 1 |
| `app/reports/impl-c-batch9.md` | 1 |
| `app/reports/impl-init-partial.md` | 1 |
| `app/reports/impl-init-s3.md` | 1 |
| `app/reports/impl-inv-world.md` | 1 |
| `app/reports/impl-miss-emo4.md` | 1 |
| `app/reports/impl-miss-init14.md` | 1 |
| `app/reports/impl-miss-init15.md` | 1 |
| `app/reports/impl-miss-mem5.md` | 1 |
| `app/reports/impl-miss-safety12.md` | 1 |
| `app/reports/impl-miss-safety3.md` | 1 |
| `app/reports/impl-miss-safety9.md` | 1 |
| `app/reports/impl-miss-world18.md` | 1 |
| `app/reports/impl-miss-world2.md` | 1 |
| `app/reports/impl-miss-world3.md` | 1 |
| `app/reports/impl-partial-1.md` | 1 |
| `app/reports/lead-rulings-w3-w11.md` | 1 |
| `app/reports/p7r2-fix.md` | 1 |
| `app/reports/partial-11-fix.md` | 1 |
| `app/reports/po06-handling.md` | 1 |
| `app/reports/qa-safety-model-call.md` | 1 |
| `app/reports/qa-theory-invariants.md` | 1 |
| `app/reports/residual-1.md` | 1 |
| `app/reports/stage6-verification.md` | 1 |
| `app/reports/stage68-p3-verification.md` | 1 |
| `app/reports/task-b11-phone-gaps.md` | 1 |
| `app/reports/task-c2-steps-v2.md` | 1 |
| `app/reports/task-c3-design.md` | 1 |
| `app/reports/task-c5-refreeze.md` | 1 |
| `app/reports/task-c5-thaw.md` | 1 |
| `app/reports/task-reg-batch-s3.md` | 1 |
| `app/reports/task-reg-batch5.md` | 1 |
| `app/reports/task-reg-c3.md` | 1 |
| `app/reports/task-reg-cite.md` | 1 |
| `app/reports/task-reg-plan599.md` | 1 |
| `app/reports/task-reg-po.md` | 1 |
| `app/reports/task-reg-runAD.md` | 1 |
| `app/reports/task-reg-runAE.md` | 1 |
| `app/reports/task-reg-runJ.md` | 1 |
| `app/reports/task-reg-runK.md` | 1 |
| `app/reports/task-reg-runM.md` | 1 |
| `app/reports/task-reg-runN.md` | 1 |
| `app/reports/task-reg-teamops.md` | 1 |
| `app/reports/task-verify-blindspot-independent.md` | 1 |
| `app/reports/task139-lan-and-split-verification.md` | 1 |
| `app/reports/time-cleanup-verify.md` | 1 |
| `app/reports/time-cleanup.md` | 1 |
| `app/reports/values-proposal-check.md` | 1 |
| `app/reports/verify-admin-diary-inv.md` | 1 |
| `app/reports/verify-advance.md` | 1 |
| `app/reports/verify-mem18b.md` | 1 |
| `app/reports/verify-partial-5b.md` | 1 |
| `app/reports/verify-partial-8.md` | 1 |
| `team/closure-sweep.md` | 1 |
| `team/dsh/asset-digest-20261015.md` | 1 |
| `team/dsh/code-map-20261015.md` | 1 |
| `team/dsh/design-code-coverage-20261015.md` | 1 |
| `team/dsh/numeric-derivability-20261015.md` | 1 |
| `team/dsh/plugin-ops.md` | 1 |
| `team/dsh/state-snapshot.md` | 1 |
| `team/spec-plugin-permissions.md` | 1 |
| `team/spec-stage8.md` | 1 |
| `team/tools/README.md` | 1 |
| `team/tools/asset-catalog-detail-20261015.md` | 1 |

## 三 · 问题清单（前 50 条：文件:行 → 引文片段 → 实况）

（引文改字共 0 条，逐条见第四节；此处按被检文件顺序列前 50 条非逐字命中）

| # | 被检文件:行 | 引用原文 | 引文片段 | 判定 | 实况 |
|---|---|---|---|---|---|
| 1 | `app/reports/anchor-triage.md:11` | `app/reports/impl-miss-params.md:12` | `参数清单.md:728`『按规矩,真缺口登记下来,不替设计者决定。』 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 94%（需人工复核） |
| 2 | `app/reports/anchor-triage.md:13` | `记忆系统.md:143` | ≤ 5 条 | **无法判定** | 引文过短（3 字：≤5条），不足以比对 |
| 3 | `app/reports/anchor-triage.md:14` | `app/reports/impl-miss-params3.md:12` | `变量定义.md:1123–L1139` 表＋`:1141` 读法 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| 4 | `app/reports/anchor-triage.md:29` | `app/reports/impl-miss-safety2.md:21` | id: | **无法判定** | 引文过短（3 字：id:），不足以比对 |
| 5 | `app/reports/asset-baseline-archives.md:18` | `蓝安安-文档索引.md:10` | 蓝安安-理论总纲.md | **无法判定** | 被引文件不存在（候选：蓝安安-文档索引.md） |
| 6 | `app/reports/asset-baseline-archives.md:20` | `修订档案.md:10` | 引用即错 | **无法判定** | 引文过短（4 字：引用即错）且被引文件中不存在 |
| 7 | `app/reports/asset-baseline-archives.md:53` | `team/theory-ledger.md:57` | 份数口径不一致，至少四套 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| 8 | `app/reports/asset-baseline-inventory.md:34` | `team/design-gaps.md:192` | 资产标注需求登记 | **无法判定** | 行号 L192 超出被引文件行数（184 行） |
| 9 | `app/reports/asset-baseline-inventory.md:53` | `文档索引.md:277` | 已裁 | **无法判定** | 引文过短（2 字：已裁），不足以比对 |
| 10 | `app/reports/asset-baseline-inventory.md:57` | `_备份/理论清缺口前-20261012/修订档案.md:1` | team/** | **无法判定** | 引文过短（5 字：team/）且被引文件中不存在 |
| 11 | `app/reports/asset-baseline-inventory.md:63` | `asset-baseline-inventory-table.md:46` | root-md-probe.txt | **无法判定** | 被引文件不存在（候选：asset-baseline-inventory-table.md） |
| 12 | `app/reports/asset-baseline-t005.md:51` | `项目现状.md:434` | 时机未到，不是被否定 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| 13 | `app/reports/asset-citation-contamination-scan.md:22` | `理论总纲.md:528` | zzz_no_such_term_citation_scan | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 32%（需人工复核） |
| 14 | `app/reports/asset-citation-contamination-scan.md:42` | `team/theory-usage-charter.md:22` | **局部过期（2026-10-15）**……**§五 其余行不随之作废** | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 35%（需人工复核） |
| 15 | `app/reports/asset-citation-contamination-scan.md:70` | `归档/蓝安安-落地顺序.md:87` | `Creds` 是被删掉的历史端口 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 44%（需人工复核） |
| 16 | `app/reports/asset-citation-contamination-scan.md:79` | `app/reports/asset-validity-table-v2.md:68` | 归档＝**依据受限**、T-005 未裁 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 79%（需人工复核） |
| 17 | `app/reports/asset-validity-table-v2.md:3` | `app/reports/asset-validity-table.md:18418` | fc3b32b9fc0fca20 | **无法判定** | 行号 L18418 超出被引文件行数（83 行） |
| 18 | `app/reports/asset-validity-table-v2.md:72` | `app/reports/asset-baseline-inventory.md:12` | *.md | **无法判定** | 引文过短（3 字：.md），不足以比对 |
| 19 | `app/reports/asset-validity-table-v2.md:80` | `team/design-gaps.md:178` | 已裁 | **无法判定** | 引文过短（2 字：已裁），不足以比对 |
| 20 | `app/reports/asset-validity-table.md:34` | `感情更新机制.md:254` | 本节的系数不含"差一个量级"那条 —— 它**已作废**(依据被调研否掉) | **行号错位** | 行号对（L254），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 21 | `app/reports/asset-validity-table.md:39` | `文档索引.md:245` | **已作废** | **无法判定** | 引文过短（3 字：已作废），不足以比对 |
| 22 | `app/reports/asset-validity-table.md:72` | `app/reports/asset-baseline-t005.md:65` | **两侧均未点名**…**第 6 件两侧皆未载** | **行号错位** | 省略号各截分别落在 L65/67（所标 L65） |
| 23 | `app/reports/asset-validity-table.md:76` | `team/design-gaps.md:178` | 已裁 | **无法判定** | 引文过短（2 字：已裁），不足以比对 |
| 24 | `app/reports/asset-validity-table.md:76` | `世界系统.md:65` | 两处 | **无法判定** | 引文过短（2 字：两处），不足以比对 |
| 25 | `app/reports/asset-validity-table.md:76` | `app/reports/asset-baseline-inventory.md:53` | 两处 | **无法判定** | 引文过短（2 字：两处），不足以比对 |
| 26 | `app/reports/asset-validity-table.md:76` | `世界系统.md:65` | 三处 | **无法判定** | 引文过短（2 字：三处），不足以比对 |
| 27 | `app/reports/asset-validity-verify-v2.md:17` | `感情更新机制.md:228` | 而 §5.5 已把**本节这半句**判为**已废** | **行号错位** | 行号对（L228），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 28 | `app/reports/asset-validity-verify-v2.md:27` | `asset-provenance-map.md:90` | **已废**（文件本身＝留档） | **无法判定** | 被引文件不存在（候选：asset-provenance-map.md） |
| 29 | `app/reports/asset-validity-verify-v2.md:28` | `文档索引.md:566` | **已被 落地顺序 取代** | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 50%（需人工复核） |
| 30 | `app/reports/asset-validity-verify-v2.md:43` | `文档索引.md:562` | **内容已并入** | **行号错位** | 行号对（L562），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 31 | `app/reports/asset-validity-verify-v2.md:44` | `app/reports/asset-baseline-inventory.md:52` | 927 | **无法判定** | 引文过短（3 字：927），不足以比对 |
| 32 | `app/reports/asset-validity-verify-v2.md:48` | `世界系统.md:65` | HIT | **无法判定** | 引文过短（3 字：HIT），不足以比对 |
| 33 | `app/reports/asset-validity-verify-v2.md:48` | `文档索引.md:28` | ** | **无法判定** | 引文过短（0 字：），不足以比对 |
| 34 | `app/reports/asset-validity-verify.md:18` | `世界系统.md:65` | **本节**状态推进语义已被取代——现＝**锚点＋种子的纯函数**;**缓存刷新契约(`tick ＝ 1 小时`)保留**…**本行为追加标注,原文一字未改** | **行号错位** | 行号对（L65），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 35 | `app/reports/asset-validity-verify.md:40` | `team/design-gaps.md:177` | `世界系统` L63 **一带**需加标注 | **行号错位** | 行号对（L177），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 36 | `app/reports/asset-validity-verify.md:41` | `asset-provenance-map.md:90` | **已废**（文件本身＝留档） | **无法判定** | 被引文件不存在（候选：asset-provenance-map.md） |
| 37 | `app/reports/asset-validity-verify.md:49` | `app/reports/asset-baseline-inventory.md:10` | 并行改 | **无法判定** | 引文过短（3 字：并行改），不足以比对 |
| 38 | `app/reports/asset-validity-verify.md:49` | `team/theory-ledger.md:5762` | 各单交件自陈多用 `read` 工具口径，比本口径小 1（实例：`文档索引.md` 自陈 587／本口径 588） | **行号错位** | 引文为原文截断/排版差异（L5760–L5764 覆盖 98%） |
| 39 | `app/reports/axes-var-verify.md:28` | `参数清单.md:238` | 派生量 | **无法判定** | 引文过短（3 字：派生量），不足以比对 |
| 40 | `app/reports/axes-var-verify.md:29` | `参数清单.md:299` | 成长值 | **无法判定** | 引文过短（3 字：成长值），不足以比对 |
| 41 | `app/reports/batch-world.md:94` | `世界标签库.md:271` | combo-table.ts | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| 42 | `app/reports/beta-derivable.md:43` | `感情更新机制.md:779` | \\| 推动力远强 \\| 容易改变,但人格没有重量——**变成墙头草** \\| | **行号错位** | 行号对（L779），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| 43 | `app/reports/beta-derivable.md:46` | `参数清单.md:242` | \| 48 \| **位移刚度 β_aff** \| 感情层,应远大于情绪 \| 框架 \| ⚠️ \| | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| 44 | `app/reports/breakpoints-triage.md:3` | `app/reports/chain-5-merge.md:30` | chain-5-merge.md:28–32 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 73%（需人工复核） |
| 45 | `app/reports/c12-as-script.md:38` | `app/reports/impl-partial-12.md:7` | 14 行 | **无法判定** | 引文过短（3 字：14行），不足以比对 |
| 46 | `app/reports/catchup-actions.md:24` | `参数清单.md:146` | 5 个数 | **无法判定** | 引文过短（3 字：5个数），不足以比对 |
| 47 | `app/reports/chain-3-world.md:10` | `参数清单.md:330` | 用户填,或随机 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| 48 | `app/reports/chain-3-world.md:11` | `世界预设库.md:132` | 只需一行 | **无法判定** | 引文过短（4 字：只需一行）且被引文件中不存在 |
| 49 | `app/reports/chain-3-world.md:30` | `世界预设库.md:58` | 不参与任何计算 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| 50 | `app/reports/citation-scan-pass2.md:31` | `收束报告.md:152` | §五 本行局部过期、§五其余行不随之作废 | **无法判定** | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 78%（需人工复核） |
| … | 其余 582 条见第四节全量明细 | | | | |

## 四 · 全量逐条明细（1786 条，供复核）

| 被检文件:行 | 引用原文 | 引文片段 | 判定 | 实况 |
|---|---|---|---|---|
| `app/reports/admin-final-verify.md:7` | `app/reports/fix-admin-residue2-verify.md:2` | PermissionTier\|TIER_RANK\|side:'管理员层'\|tier:'user'\|requireTier('admin'\|=== '管理员层' | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/anchor-triage.md:11` | `app/reports/impl-miss-params.md:12` | `参数清单.md:728`『按规矩,真缺口登记下来,不替设计者决定。』 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 94%（需人工复核） |
| `app/reports/anchor-triage.md:13` | `app/reports/impl-miss-mem5.md:12` | `5`（L146／L477／L478／L731 四处同值） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/anchor-triage.md:13` | `记忆系统.md:143` | ≤ 5 条 | 无法判定 | 引文过短（3 字：≤5条），不足以比对 |
| `app/reports/anchor-triage.md:14` | `app/reports/impl-miss-params3.md:12` | `变量定义.md:1123–L1139` 表＋`:1141` 读法 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| `app/reports/anchor-triage.md:15` | `app/reports/impl-miss-safety2.md:21` | `cli/stage8.ts` L288 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/anchor-triage.md:29` | `app/reports/impl-miss-safety2.md:21` | id: | 无法判定 | 引文过短（3 字：id:），不足以比对 |
| `app/reports/asset-baseline-archives.md:13` | `team/asset-manifest.md:10` | 文档索引.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-baseline-archives.md:18` | `蓝安安-文档索引.md:10` | 蓝安安-理论总纲.md | 无法判定 | 被引文件不存在（候选：蓝安安-文档索引.md） |
| `app/reports/asset-baseline-archives.md:20` | `修订档案.md:10` | 引用即错 | 无法判定 | 引文过短（4 字：引用即错）且被引文件中不存在 |
| `app/reports/asset-baseline-archives.md:22` | `team/sync/asset-provenance-map.md:47` | `_备份/**`（59） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-baseline-archives.md:53` | `team/theory-ledger.md:57` | 份数口径不一致，至少四套 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| `app/reports/asset-baseline-archives.md:54` | `team/INDEX.md:358` | 待所有者裁决（哪份地图是现行入口） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-baseline-archives.md:54` | `team/theory-ledger.md:53` | ## T-005 文档地图口径互相冲突 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-baseline-inventory.md:34` | `team/design-gaps.md:192` | 资产标注需求登记 | 无法判定 | 行号 L192 超出被引文件行数（184 行） |
| `app/reports/asset-baseline-inventory.md:53` | `文档索引.md:277` | 已裁 | 无法判定 | 引文过短（2 字：已裁），不足以比对 |
| `app/reports/asset-baseline-inventory.md:53` | `世界系统.md:65` | 已被取代 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-baseline-inventory.md:57` | `_备份/理论清缺口前-20261012/修订档案.md:1` | team/** | 无法判定 | 引文过短（5 字：team/）且被引文件中不存在 |
| `app/reports/asset-baseline-inventory.md:63` | `asset-baseline-inventory-table.md:46` | root-md-probe.txt | 无法判定 | 被引文件不存在（候选：asset-baseline-inventory-table.md） |
| `app/reports/asset-baseline-t005.md:51` | `项目现状.md:434` | 时机未到，不是被否定 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| `app/reports/asset-baseline-t005.md:76` | `文档索引.md:315` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-citation-contamination-scan.md:4` | `文档索引.md:558` | 不要引用 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-citation-contamination-scan.md:22` | `理论总纲.md:528` | zzz_no_such_term_citation_scan | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 32%（需人工复核） |
| `app/reports/asset-citation-contamination-scan.md:36` | `文档索引.md:562` | 内容已并入**理论总纲第九章** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-citation-contamination-scan.md:42` | `team/theory-usage-charter.md:22` | **局部过期（2026-10-15）**……**§五 其余行不随之作废** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 35%（需人工复核） |
| `app/reports/asset-citation-contamination-scan.md:70` | `归档/蓝安安-落地顺序.md:87` | `Creds` 是被删掉的历史端口 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 44%（需人工复核） |
| `app/reports/asset-citation-contamination-scan.md:79` | `app/reports/asset-validity-table-v2.md:68` | 归档＝**依据受限**、T-005 未裁 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 79%（需人工复核） |
| `app/reports/asset-citation-contamination-scan.md:98` | `世界系统.md:550` | 感情更新机制.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-citation-contamination-scan.md:102` | `team/theory-ledger.md:289` | team/intent-baseline.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-citation-rules-verify.md:4` | `文档索引.md:558` | 不要引用 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-citation-rules-verify.md:22` | `team/theory-ledger.md:6644` | T-360 资产时效·登记… | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:3` | `app/reports/asset-validity-table.md:18418` | fc3b32b9fc0fca20 | 无法判定 | 行号 L18418 超出被引文件行数（83 行） |
| `app/reports/asset-validity-table-v2.md:21` | `文档索引.md:37` | 未登记的只有**本篇自己**与 `dsh-plugins-table.md`… | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:22` | `三部分架构.md:613` | 此前有一句…**作废。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:24` | `世界系统.md:65` | **B10 标注(`task-89`)**:本节**状态推进语义已被取代**…**缓存刷新契约(`tick ＝ 1 小时`)保留**…**本行为追加标注,原文一字未改** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:29` | `team/sync/asset-provenance-map.md:90` | **已废**（文件本身＝留档） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:39` | `定义层.md:468` | 采纳它之后,"量级差"这个说法本身就作废了 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:40` | `感情更新机制.md:254` | ⚠️ **本节的系数不含"差一个量级"那条** —— 它**已作废**(依据被调研否掉), | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:41` | `team/theory-ledger.md:4271` | `收束报告` **§五**＝**T-045／L-39** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:68` | `文档索引.md:558` | `归档/` 里是**已被取代或尚未到期**的文档,保留作记录,**不要引用** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:70` | `team/theory-ledger.md:4246` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:71` | `team/sync/sync-01-baseline.md:41` | team/theory-ledger.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:72` | `app/reports/asset-baseline-inventory.md:12` | *.md | 无法判定 | 引文过短（3 字：.md），不足以比对 |
| `app/reports/asset-validity-table-v2.md:76` | `文档索引.md:558` | …**不要引用** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-validity-table-v2.md:76` | `项目现状.md:434` | **已归档**(时机未到,不是被否定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:77` | `文档索引.md:11` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:79` | `收束报告.md:152` | 局部过期 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-validity-table-v2.md:80` | `team/design-gaps.md:178` | 已裁 | 无法判定 | 引文过短（2 字：已裁），不足以比对 |
| `app/reports/asset-validity-table-v2.md:102` | `文档索引.md:558` | `归档/` 里是**已被取代或尚未到期**的文档,保留作记录,**不要引用** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table-v2.md:102` | `项目现状.md:434` | **已归档**(时机未到,不是被否定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:15` | `文档索引.md:37` | 未登记的只有**本篇自己**与 `dsh-plugins-table.md`(DSH 的东西,见 §八) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:18` | `世界系统.md:65` | **B10 标注(`task-89`)**:本节**状态推进语义已被取代**——现＝**锚点＋种子的纯函数** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:34` | `感情更新机制.md:254` | 本节的系数不含"差一个量级"那条 —— 它**已作废**(依据被调研否掉) | 行号错位 | 行号对（L254），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/asset-validity-table.md:35` | `收束报告.md:152` | **局部过期（2026-10-15）**：本行以 `世界预设库.md` **§六 L133** 为准…**§五 其余行不随之作废**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:35` | `team/theory-ledger.md:4271` | `收束报告` **§五**＝**T-045／L-39** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:39` | `术语表.md:736` | ⚠️ **原句「所有上帝权限一律归管理员 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:39` | `文档索引.md:245` | **已作废** | 无法判定 | 引文过短（3 字：已作废），不足以比对 |
| `app/reports/asset-validity-table.md:52` | `错题本.md:1379` | 来源:世界系统.md §9.5 上帝行为(**「六条 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:61` | `文档索引.md:558` | `归档/` 里是**已被取代或尚未到期**的文档,保留作记录,**不要引用** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:61` | `team/theory-ledger.md:86` | ## T-008 归档区与备份区不得作为依据 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:63` | `team/theory-ledger.md:4219` | 不得作依据（`归档`／`_备份`，T-008）／**建议隔离（待所有者批准）**＝`_杂项/npm-dsh-plugins.json`… | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:63` | `team/HANDOVER.md:114` | ③ **跨资产扫描必须排除副本目录**（`_备份/`／`_杂项/`…） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:64` | `team/sync/sync-01-baseline.md:41` | team/theory-ledger.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:65` | `app/reports/asset-baseline-inventory.md:12` | 5 件 `.bak` 指纹**逐项等于** `T-338` 记录的「改前 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:69` | `项目现状.md:434` | **已归档**(时机未到,不是被否定)… | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:70` | `文档索引.md:28` | # 二、主线文档(25 份:19 个带圈序号 + 6 份新登记) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:70` | `项目现状.md:421` | **主线 15 份 + 索引 1 份。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:71` | `文档索引.md:37` | 合计**本篇索引登记了 29 份 .md** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:71` | `收束报告.md:32` | \| 文件 \| **35 份** \| | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-validity-table.md:72` | `app/reports/asset-baseline-t005.md:65` | **两侧均未点名**…**第 6 件两侧皆未载** | 行号错位 | 省略号各截分别落在 L65/67（所标 L65） |
| `app/reports/asset-validity-table.md:73` | `team/sync/asset-provenance-map.md:47` | `_备份/**`（59） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:73` | `app/reports/asset-baseline-archives.md:21` | rename-map.json | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:74` | `收束报告.md:152` | 局部过期 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-validity-table.md:74` | `team/theory-ledger.md:4271` | `收束报告` **§五**＝**T-045／L-39** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:76` | `team/design-gaps.md:178` | 已裁 | 无法判定 | 引文过短（2 字：已裁），不足以比对 |
| `app/reports/asset-validity-table.md:76` | `team/theory-ledger.md:5759` | ## T-338 资产侧两处作废标注… | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:76` | `team/design-gaps.md:183` | 两处资产侧标注已落地：`文档索引.md` **L277** 新增一行「已裁（2026-10-15） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:76` | `世界系统.md:65` | 两处 | 无法判定 | 引文过短（2 字：两处），不足以比对 |
| `app/reports/asset-validity-table.md:76` | `app/reports/asset-baseline-inventory.md:53` | 两处 | 无法判定 | 引文过短（2 字：两处），不足以比对 |
| `app/reports/asset-validity-table.md:76` | `世界系统.md:65` | 三处 | 无法判定 | 引文过短（2 字：三处），不足以比对 |
| `app/reports/asset-validity-table.md:77` | `收束报告.md:23` | **两套都排除记录类文档**(错题本 / 修订档案 / 项目现状 / 模块审计待处置 / 人格分类学调研 / 两份蓝安安-记录) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-table.md:77` | `app/reports/asset-baseline-canon.md:41` | 人格分类学调研 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:14` | `世界系统.md:65` | **B10 标注(`task-89`)**:本节**状态推进语义已被取代**…**本行为追加标注,原文一字未改** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:14` | `感情更新机制.md:254` | ⚠️ **本节的系数不含"差一个量级"那条** —— 它**已作废**(依据被调研否掉), | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:15` | `刺激与接口.md:703` | **原写「每 N 轮或每 4 小时 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:15` | `日记系统.md:34` | **原写"从醒来到醒来"已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:15` | `变量定义.md:872` | 原写法作废 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/asset-validity-verify-v2.md:15` | `派生量与动力学.md:555` | (原写法作废) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:15` | `变量关系表.md:335` | **原写"⚠️ 它的类仍待裁"已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:17` | `感情更新机制.md:228` | 而 §5.5 已把**本节这半句**判为**已废** | 行号错位 | 行号对（L228），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/asset-validity-verify-v2.md:17` | `错题本.md:1429` | …这句措辞作废 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:17` | `术语表.md:822` | **原写"它的类未经裁决…已去问设计者"已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:18` | `修订档案.md:296` | \| 性质 \| **阶段归档**——不是规格,不是记录,是**变更日志** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:19` | `文档索引.md:558` | `归档/` 里是**已被取代或尚未到期**的文档,保留作记录,**不要引用** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:19` | `项目现状.md:434` | **已归档**(时机未到,不是被否定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:20` | `人格分类.md:248` | 不再是本文档的对照项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify-v2.md:27` | `asset-provenance-map.md:90` | **已废**（文件本身＝留档） | 无法判定 | 被引文件不存在（候选：asset-provenance-map.md） |
| `app/reports/asset-validity-verify-v2.md:28` | `文档索引.md:566` | **已被 落地顺序 取代** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 50%（需人工复核） |
| `app/reports/asset-validity-verify-v2.md:43` | `文档索引.md:562` | **内容已并入** | 行号错位 | 行号对（L562），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/asset-validity-verify-v2.md:44` | `app/reports/asset-baseline-inventory.md:52` | 927 | 无法判定 | 引文过短（3 字：927），不足以比对 |
| `app/reports/asset-validity-verify-v2.md:48` | `世界系统.md:65` | HIT | 无法判定 | 引文过短（3 字：HIT），不足以比对 |
| `app/reports/asset-validity-verify-v2.md:48` | `文档索引.md:28` | ** | 无法判定 | 引文过短（0 字：），不足以比对 |
| `app/reports/asset-validity-verify.md:18` | `世界系统.md:65` | **本节**状态推进语义已被取代——现＝**锚点＋种子的纯函数**;**缓存刷新契约(`tick ＝ 1 小时`)保留**…**本行为追加标注,原文一字未改** | 行号错位 | 行号对（L65），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/asset-validity-verify.md:25` | `team/sync/asset-provenance-map.md:90` | **已废**（文件本身＝留档） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify.md:35` | `team/theory-ledger.md:4283` | asset-provenance-map.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify.md:40` | `team/design-gaps.md:177` | `世界系统` L63 **一带**需加标注 | 行号错位 | 行号对（L177），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/asset-validity-verify.md:41` | `asset-provenance-map.md:90` | **已废**（文件本身＝留档） | 无法判定 | 被引文件不存在（候选：asset-provenance-map.md） |
| `app/reports/asset-validity-verify.md:47` | `team/theory-ledger.md:5764` | design-gaps.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/asset-validity-verify.md:49` | `app/reports/asset-baseline-inventory.md:10` | 并行改 | 无法判定 | 引文过短（3 字：并行改），不足以比对 |
| `app/reports/asset-validity-verify.md:49` | `team/theory-ledger.md:5762` | 各单交件自陈多用 `read` 工具口径，比本口径小 1（实例：`文档索引.md` 自陈 587／本口径 588） | 行号错位 | 引文为原文截断/排版差异（L5760–L5764 覆盖 98%） |
| `app/reports/asset-validity-verify.md:53` | `世界系统.md:65` | 已被取代 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:25` | `变量列表.md:111` | 依恋安全 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:26` | `变量列表.md:209` | 世界时刻 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:27` | `参数清单.md:144` | 表达基线(数值部分) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/axes-var-verify.md:28` | `参数清单.md:238` | 派生量 | 无法判定 | 引文过短（3 字：派生量），不足以比对 |
| `app/reports/axes-var-verify.md:29` | `参数清单.md:299` | 成长值 | 无法判定 | 引文过短（3 字：成长值），不足以比对 |
| `app/reports/axes-var-verify.md:31` | `变量列表.md:73` | 正向质量 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:31` | `初始化清单.md:137` | 感情六维的当前值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/axes-var-verify.md:36` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:36` | `世界预设库.md:134` | 初始天气 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/axes-var-verify.md:54` | `team/spec-init-options.md:63` | 选项的效果＝在该项区间内选位置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/axes-var-verify.md:54` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/batch-safety.md:20` | `team/asks/Q-006.md:6` | 次元壁含模型调用 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/batch-world.md:4` | `app/reports/design-code-pending-master.md:74` | <tr> | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/batch-world.md:94` | `世界标签库.md:271` | combo-table.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/beta-derivable.md:15` | `参数清单.md:422` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/beta-derivable.md:19` | `感情更新机制.md:814` | s × 更新系数 × g(d) = d × 回归系数 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/beta-derivable.md:43` | `感情更新机制.md:779` | \\| 推动力远强 \\| 容易改变,但人格没有重量——**变成墙头草** \\| | 行号错位 | 行号对（L779），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/beta-derivable.md:46` | `参数清单.md:242` | \| 48 \| **位移刚度 β_aff** \| 感情层,应远大于情绪 \| 框架 \| ⚠️ \| | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/beta-derivable.md:51` | `感情更新机制.md:788` | d = 当前值 − 基础值           位移 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/breakpoints-triage.md:3` | `app/reports/chain-5-merge.md:30` | chain-5-merge.md:28–32 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 73%（需人工复核） |
| `app/reports/c12-as-script.md:38` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/catchup-actions.md:24` | `参数清单.md:146` | 5 个数 | 无法判定 | 引文过短（3 字：5个数），不足以比对 |
| `app/reports/chain-3-world.md:10` | `参数清单.md:330` | 用户填,或随机 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/chain-3-world.md:11` | `世界预设库.md:132` | 只需一行 | 无法判定 | 引文过短（4 字：只需一行）且被引文件中不存在 |
| `app/reports/chain-3-world.md:17` | `世界系统.md:160` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/chain-3-world.md:18` | `世界系统.md:160` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/chain-3-world.md:26` | `世界预设库.md:148` | 八个标签的**具体描述还未写** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/chain-3-world.md:28` | `世界系统.md:555` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/chain-3-world.md:30` | `世界预设库.md:58` | 不参与任何计算 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/chain-3-world.md:30` | `世界系统.md:69` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/chain-5-merge.md:51` | `app/reports/chain-5-merge.md:51` | _tmp/chain5/verify.sh | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-audit-verify.md:27` | `文档索引.md:315` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-audit.md:1368` | `落地顺序.md:346` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:29` | `文档索引.md:562` | 内容已并入**理论总纲第九章** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:30` | `文档索引.md:563` | 理论总纲 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/citation-scan-pass2.md:31` | `收束报告.md:152` | §五 本行局部过期、§五其余行不随之作废 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 78%（需人工复核） |
| `app/reports/citation-scan-pass2.md:31` | `收束报告.md:23` | 项目现状 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/citation-scan-pass2.md:32` | `收束报告.md:152` | 世界预设库.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:44` | `文档索引.md:565` | 被替代件不得引用 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/citation-scan-pass2.md:51` | `归档/落地顺序.md:87` | Creds | 无法判定 | 被引文件不存在（候选：归档/落地顺序.md） |
| `app/reports/citation-scan-pass2.md:52` | `team/tools/README.md:125` | team/asks/Q-012.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:53` | `team/sync/asset-provenance-map.md:92` | team/research/asset-safety-01.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:56` | `team/theory-ledger.md:5930` | numeric-derivability-20261015.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:56` | `team/design-gaps.md:4` | team/spec-stage0.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/citation-scan-pass2.md:63` | `理论总纲.md:528` | grep -c | 无法判定 | 引文片段「grep-c」为短串且被引文件中不存在，疑非引文 |
| `app/reports/cover-final.md:50` | `世界预设库.md:134` | 常数 0 | 无法判定 | 引文过短（3 字：常数0），不足以比对 |
| `app/reports/cover-recheck.md:19` | `世界预设库.md:132` | 常数 0 | 无法判定 | 引文过短（3 字：常数0），不足以比对 |
| `app/reports/cover-recheck.md:19` | `初始化清单.md:50` | cache_world_cursor | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/cover-recheck.md:19` | `变量列表.md:312` | 熔断标志 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/cover-recheck.md:19` | `参数清单.md:245` | 衰减基础速率 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/cover-recheck.md:22` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/cover-recheck.md:23` | `世界预设库.md:134` | 初始天气 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/coverage-progress.md:53` | `app/reports/anchor-triage.md:5` | 变量定义.md | 行号错位 | 引文实际在 L14（所标 L5） |
| `app/reports/coverage-progress.md:56` | `app/reports/design-code-pending-master.md:12` | 剥离新增符后 sha16 = 31c4bd79e88e451d＝改前值 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 16%（需人工复核） |
| `app/reports/datum-consistency-scan.md:123` | `team/spec-param-basis.md:94` | 表头亦未见载 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:140` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:229` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:330` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:331` | `参数清单.md:351` | \| 62 \| **天气转移概率矩阵** \| 7 × 7 \| 框架 \| ⚠️ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:368` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:371` | `世界预设库.md:134` | 常数 0 | 无法判定 | 引文过短（3 字：常数0），不足以比对 |
| `app/reports/datum-consistency-scan.md:485` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/datum-consistency-scan.md:630` | `参数清单.md:238` | 派生量 | 无法判定 | 引文过短（3 字：派生量），不足以比对 |
| `app/reports/datum-consistency-scan.md:897` | `remaining-work-20261015.md:39` | check-stage1-loop | 无法判定 | 被引文件不存在（候选：remaining-work-20261015.md） |
| `app/reports/datum-consistency-scan.md:898` | `remaining-work-20261015.md:39` | check-stage1-loop | 无法判定 | 被引文件不存在（候选：remaining-work-20261015.md） |
| `app/reports/debt-ledger.md:84` | `参数清单.md:728` | 人格分类.md | 行号错位 | 引文实际在 L203（所标 L728） |
| `app/reports/debt-ledger.md:98` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/debt-ledger.md:126` | `app/reports/f3-recheck.md:9` | mobile-render-check.md | 行号错位 | 引文实际在 L2（所标 L9） |
| `app/reports/debt-ledger.md:182` | `team/spec-ui-answers.md:68` | app/src/adapters/ui-api-mobile.ts | 行号错位 | 引文实际在 L40（所标 L68） |
| `app/reports/debt-ledger.md:223` | `team/spec-ui-answers.md:68` | app/src/adapters/ui-api-mobile.ts | 行号错位 | 引文实际在 L40（所标 L68） |
| `app/reports/debt-ledger.md:245` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/debt-ledger.md:483` | `app/reports/verify-miss19.md:8124` | 6574d8dafdd253ea | 无法判定 | 行号 L8124 超出被引文件行数（104 行） |
| `app/reports/debt-ledger.md:485` | `app/reports/rebuild-gate22.md:3148` | 395c0786abac205e | 无法判定 | 行号 L3148 超出被引文件行数（34 行） |
| `app/reports/debt-ledger.md:486` | `app/reports/verify-partial-4.md:3435` | ac77de02b345aae6 | 无法判定 | 行号 L3435 超出被引文件行数（32 行） |
| `app/reports/debt-ledger.md:528` | `app/reports/verify-mem18.md:8044` | 96dc0c97cfecddce | 无法判定 | 行号 L8044 超出被引文件行数（68 行） |
| `app/reports/debt-ledger.md:530` | `app/reports/partial-4-fix.md:8036` | 56dc9208610fa40f | 无法判定 | 行号 L8036 超出被引文件行数（93 行） |
| `app/reports/debt-ledger.md:531` | `app/reports/rebuild-gate23.md:3462` | e59f63658a394aff | 无法判定 | 行号 L3462 超出被引文件行数（37 行） |
| `app/reports/debt-ledger.md:575` | `app/reports/verify-mem18b.md:6676` | d1a95e2bcf905bb1 | 无法判定 | 行号 L6676 超出被引文件行数（48 行） |
| `app/reports/debt-ledger.md:577` | `app/reports/verify-partial-5.md:7358` | e480864fd074e237 | 无法判定 | 行号 L7358 超出被引文件行数（40 行） |
| `app/reports/debt-ledger.md:578` | `app/reports/rebuild-gate24.md:3089` | ca8aea8171c802d8 | 无法判定 | 行号 L3089 超出被引文件行数（37 行） |
| `app/reports/debt-ledger.md:609` | `app/reports/impl-partial-5.md:80` | partial-4 | 行号错位 | 引文实际在 L12（所标 L80） |
| `app/reports/debt-ledger.md:617` | `app/reports/verify-partial-5b.md:4976` | bed2cb71b46263b0 | 无法判定 | 行号 L4976 超出被引文件行数（45 行） |
| `app/reports/debt-ledger.md:618` | `app/reports/verify-partial-6.md:5078` | fa12491f57cc0399 | 无法判定 | 行号 L5078 超出被引文件行数（47 行） |
| `app/reports/debt-ledger.md:619` | `app/reports/rebuild-gate25.md:3232` | a6d4d684ea463bb5 | 无法判定 | 行号 L3232 超出被引文件行数（36 行） |
| `app/reports/debt-ledger.md:661` | `app/reports/verify-partial-6b.md:5051` | abcd107c0ddcc305 | 无法判定 | 行号 L5051 超出被引文件行数（38 行） |
| `app/reports/debt-ledger.md:662` | `app/reports/verify-partial-7.md:6542` | 4ad707567892a3bd | 无法判定 | 行号 L6542 超出被引文件行数（51 行） |
| `app/reports/debt-ledger.md:663` | `app/reports/rebuild-gate26.md:2901` | 2b3d6b7b4b6f53ae | 无法判定 | 行号 L2901 超出被引文件行数（36 行） |
| `app/reports/debt-ledger.md:705` | `app/reports/verify-p7-residual.md:5546` | d190dec6d81de9c8 | 无法判定 | 行号 L5546 超出被引文件行数（51 行） |
| `app/reports/debt-ledger.md:706` | `app/reports/verify-partial-8.md:5871` | 9ddc355652e40cd5 | 无法判定 | 行号 L5871 超出被引文件行数（46 行） |
| `app/reports/debt-ledger.md:707` | `app/reports/rebuild-gate27.md:2930` | 3219b022bc20ab61 | 无法判定 | 行号 L2930 超出被引文件行数（36 行） |
| `app/reports/debt-ledger.md:750` | `app/reports/verify-p7r2.md:2222` | 25b71e46376df4c1 | 无法判定 | 行号 L2222 超出被引文件行数（24 行） |
| `app/reports/debt-ledger.md:751` | `app/reports/verify-partial-9.md:10056` | 4024efad65349cb7 | 无法判定 | 行号 L10056 超出被引文件行数（87 行） |
| `app/reports/debt-ledger.md:752` | `app/reports/rebuild-gate28.md:3861` | 784d0cd43b14b7bc | 无法判定 | 行号 L3861 超出被引文件行数（45 行） |
| `app/reports/debt-ledger.md:849` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/debt-ledger.md:854` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/debt-ledger.md:888` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/debt-ledger.md:888` | `_tmp/partial-12/criteria-frozen.md:2118` | CRITERIA | 无法判定 | 行号 L2118 超出被引文件行数（21 行） |
| `app/reports/design-axes-sliders.md:14` | `team/spec-init-options.md:63` | 选项的效果＝在该项区间内选位置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:14` | `team/spec-init-options.md:69` | 派生量一律不得作为可选项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:20` | `app/reports/design-sliders.md:20` | 值位 | 无法判定 | 引文过短（2 字：值位），不足以比对 |
| `app/reports/design-axes-sliders.md:34` | `世界标签库.md:16` | ## 1.1 海洋性 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:45` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:49` | `世界预设库.md:128` | 必须得到同一个世界 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:63` | `参数清单.md:20` | 没有自己的旋钮 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:65` | `team/spec-init-options.md:69` | 派生量一律不得作为可选项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:68` | `参数清单.md:20` | 没有自己的旋钮 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:71` | `世界预设库.md:132` | 常数 0 | 无法判定 | 引文过短（3 字：常数0），不足以比对 |
| `app/reports/design-axes-sliders.md:72` | `世界预设库.md:133` | 用户选的起始时刻 + `season_hint` 共同定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:73` | `世界预设库.md:134` | `PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:75` | `初始化清单.md:49` | 空 / 中性 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:76` | `初始化清单.md:50` | cache_world_cursor | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:77` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:78` | `变量列表.md:312` | 熔断标志 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:79` | `初始化清单.md:43` | 自传体记忆 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:80` | `初始化清单.md:45` | 关于用户的记忆 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:81` | `初始化清单.md:46` | 日记库 | 无法判定 | 引文过短（3 字：日记库），不足以比对 |
| `app/reports/design-axes-sliders.md:82` | `初始化清单.md:182` | 核心记忆表为空 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:83` | `初始化清单.md:235` | 数值待标定 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:85` | `参数清单.md:245` | 按情绪维度分组 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:86` | `参数清单.md:257` | 位移刚度 `β_emo` | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:87` | `参数清单.md:375` | 默认凌晨 4 点 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:88` | `参数清单.md:376` | 强制触发周期 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-axes-sliders.md:89` | `参数清单.md:377` | 补写上限 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-axes-sliders.md:97` | `team/spec-init-options.md:63` | 在该项区间内选位置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-code-functional-modules.md:19` | `术语表.md:699` | host.ts | 无法判定 | 引文片段「host.ts」为短串且被引文件中不存在，疑非引文 |
| `app/reports/design-code-functional-modules.md:19` | `术语表.md:699` | host.ts | 无法判定 | 引文片段「host.ts」为短串且被引文件中不存在，疑非引文 |
| `app/reports/design-code-stimulus-b.md:29` | `harness/src/types/wiring.notes.md:47` | 就是七条 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-code-stimulus-c.md:37` | `stimulus.md:1230` | `UpdateFrequency.updateBases` 给出同一条 `Δt` 的三种刻度 | 无法判定 | 被引文件不存在（候选：stimulus.md） |
| `app/reports/design-code-stimulus-c.md:38` | `刺激与接口.md:1229` | EventSequence | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-code-stimulus-c.md:39` | `刺激与接口.md:1227` | StateUpdate<T> | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-code-stimulus-c.md:40` | `刺激与接口.md:1029` | 按 `Δt` 连续退（秒–小时） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 64%（需人工复核） |
| `app/reports/design-code-stimulus-c.md:42` | `刺激与接口.md:1174` | 三个时基都不挂 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-code-variables.md:61` | `变量关系表.md:322` | 收口 | 无法判定 | 引文过短（2 字：收口），不足以比对 |
| `app/reports/design-code-world-presets.md:20` | `team/design-gaps.md:21` | A-3 | 无法判定 | 引文过短（3 字：A-3），不足以比对 |
| `app/reports/design-code-world-presets.md:31` | `team/design-gaps.md:27` | A-9 | 无法判定 | 引文过短（3 字：A-9），不足以比对 |
| `app/reports/design-code-world-presets.md:44` | `team/INDEX.md:85` | task-111 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:10` | `team/spec-preset-classes.md:64` | 参考标签是否上用户界面 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:17` | `team/spec-init-options.md:82` | 界面必须显示当前值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:22` | `team/spec-ui-handoff.md:52` | 不得补默认值 | 行号错位 | 行号对（L52），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/design-hidden-preset.md:27` | `app/reports/design-sliders.md:41` | 基准档(i) + Σ_s 偏移(s,i) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:36` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:38` | `team/spec-init-options.md:77` | 29 项全部必填 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:40` | `app/reports/design-axes-sliders.md:17` | 中线＝5.5＝开区间 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:45` | `app/reports/design-axes-sliders.md:42` | s=sign(u−5.5) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:45` | `app/reports/design-sliders.md:41` | 基准档(i) + Σ_s 偏移(s,i) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:47` | `世界预设库.md:128` | 必须得到同一个世界 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:48` | `team/spec-init-options.md:63` | 选项的效果＝在该项区间内选位置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:48` | `app/reports/design-axes-sliders.md:44` | Q1 | 无法判定 | 引文过短（2 字：Q1），不足以比对 |
| `app/reports/design-hidden-preset.md:59` | `世界预设库.md:128` | 同一个种子 + 同一对标签,必须得到同一个世界 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-hidden-preset.md:69` | `team/spec-ui.md:90` | 必须先做正样本验证 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:28` | `角色初始化.md:111` | **称呼词表** ｜ 三路选择器各自用哪个词 | 行号错位 | 行号对（L111），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/design-prose-extraction.md:40` | `档案编译规范.md:301` | 档案里的**可寻址位置** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:48` | `档案编译规范.md:320` | `absent`(档案没写) / `unsupported`(档案提了,但推不出方向) / `ambiguous`(推得出方向,但两句打架) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:55` | `档案编译规范.md:545` | **`quote` 的指令必须是"逐字摘录",不是"概括"** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:68` | `记忆系统.md:406` | **单次注入不超过 3 条** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:68` | `记忆系统.md:396` | **不是全量加载。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:73` | `初始化清单.md:217` | **一个统一的初始激活值**(代表"她一直知道") | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:73` | `记忆系统.md:396` | 每轮只有**被检索到的**记忆被注入 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-prose-extraction.md:74` | `记忆系统.md:441` | 评价六维(前四对)+ 上一轮位移(惯性残留)+ **记忆注入** + 感知层调制 + 感情六维(第五对) | 行号错位 | 行号对（L441），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/design-prose-extraction.md:89` | `角色初始化.md:292` | **不变**｜**内容路** —— 它**必须被注入**,不许被编译 | 行号错位 | 行号对（L292），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/design-prose-extraction.md:98` | `角色初始化.md:341` | **一旦冻结,不可逆。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:10` | `app/reports/preset-lib-design.md:3` | 预设＝类别基准＋滑块偏移 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:11` | `team/spec-init-options.md:75` | 甚至我们可以细化标签，做成滑块 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:13` | `team/spec-init-options.md:63` | 选项的效果＝在该项区间内选位置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:13` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:18` | `app/reports/chain-5-merge.md:40` | 必需初始值（乙）＝27 项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:28` | `app/reports/init-db-B-section.md:82` | 没有驱动式落点 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:37` | `app/reports/spec-init-27values.md:3` | 必需初始值＝27 项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:37` | `参数清单.md:111` | 每轮的更新速率 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:58` | `世界预设库.md:128` | 必须得到同一个世界 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:78` | `team/spec-init-options.md:64` | #21 ASEM 权重 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:80` | `team/spec-init-options.md:64` | #20 漂移分维 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:82` | `app/reports/init-redesign.md:60` | 表达六维基线不在其中 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:82` | `team/spec-init-options.md:69` | 派生量一律不得作为可选项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:94` | `app/reports/init-db-A-input.md:26` | 各 4 选 1、强制必选、无默认值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:98` | `参数清单.md:111` | 每轮的更新速率 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:100` | `app/reports/init-redesign.md:80` | 本件不写自指指纹 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-sliders.md:104` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/design-sliders.md:104` | `世界预设库.md:134` | `PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:13` | `初始化清单.md:78` | **种子** \| 用户填,或随机。**同一个种子必须得到同一个世界** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:13` | `初始化清单.md:65` | 世界生成借鉴 minecraft,种子随机或者由用户填。用种子对应预设,我们给几个预设库。预设库我们来写 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:14` | `世界预设库.md:128` | 同一个种子 + 同一对标签,必须得到同一个世界。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:14` | `初始化清单.md:70` | 用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:19` | `世界系统.md:410` | 天气由 时间 决定,不由 调用顺序 决定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:19` | `世界系统.md:415` | 关键性质:同一个 k,永远得到同一个结果。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:19` | `世界系统.md:420` | 每世界种子 ⊕ 段序号 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:29` | `team/spec-world-params.md:81` | 用随机种子给未选世界兜底 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:29` | `team/spec-world-params.md:79` | 这是强制。用户必须挑。种子别给我掐了啊我去，这是有用的。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:34` | `世界标签库.md:16` | ## 1.1 海洋性 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:34` | `世界标签库.md:46` | ## 1.2 内陆平原 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:34` | `世界标签库.md:75` | ## 1.3 高纬 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:34` | `世界标签库.md:103` | ## 1.4 山地 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:35` | `世界标签库.md:151` | ## 2.1 城市 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:35` | `世界标签库.md:187` | ## 2.2 乡镇 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:35` | `世界标签库.md:211` | ## 2.3 孤居 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:35` | `世界标签库.md:236` | ## 2.4 府邸 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:37` | `team/spec-world-params.md:4` | 自然环境（4 类枚举）＋ 人文环境（4 类枚举）＋ 描述（散文） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:37` | `世界标签库.md:262` | # 三、十六种组合 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:37` | `team/spec-world-params.md:42` | 参数表：29 → 31 项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:37` | `team/spec-world-params.md:44` | 不占参数、不占选项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:46` | `team/spec-world-params.md:75` | 两个维度都必须有一类 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:50` | `世界预设库.md:138` | 种子决定的是"具体值",不是"形状"。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:50` | `世界预设库.md:139` | 形状来自两组标签;种子只在这些清单里做选择。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:50` | `世界预设库.md:136` | 具体房间名 / 家具名 / 水面叫什么 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:50` | `世界预设库.md:114` | 交给种子,由它在这些清单里定具体值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:55` | `刺激与接口.md:82` | 整个系统的输出,不是行为,也不是文本,是 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:55` | `刺激与接口.md:91` | 环境描述 · 记忆碎片 · 用户消息 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:56` | `刺激与接口.md:578` | 环境描述 \| 注入 \| 内容 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:56` | `刺激与接口.md:581` | 注意到的变化 \| 注入 · 评价 \| 内容 + A | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:57` | `世界系统.md:109` | 不在这份文档里 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:57` | `世界系统.md:106` | 它只读两样东西:时钟 + 世界状态。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:68` | `世界系统.md:477` | 理论只要求一件事:每种天气有一条可读的环境描述。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:68` | `世界系统.md:479` | 天气变化不通知角色。她自己注意到天气变了,或者没注意到。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:77` | `刺激与接口.md:109` | 一、指导不能引用材料。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:77` | `刺激与接口.md:114` | 二、删掉材料,指导应当仍然完整。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:86` | `世界系统.md:11` | 世界系统与角色应该完全分开。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:86` | `世界系统.md:40` | 两头都不直连。耦合只发生在感知层。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:86` | `世界系统.md:505` | 调制不在世界层产生,在感知层产生。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:87` | `刺激与接口.md:839` | 时钟(**唯一**)。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:87` | `世界系统.md:931` | 所有时间严格与现实同步 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:88` | `世界预设库.md:118` | 两组标签都不许给对方那一侧写值。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/design-world-input.md:89` | `team/spec-world-params.md:7` | 若将来世界要参与别的计算 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/f2-obsolete.md:8` | `app/reports/design-hidden-preset.md:77` | 作废（改为必拖） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/f2-obsolete.md:8` | `team/spec-ui-answers.md:24` | app/reports/design-hidden-preset.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/f4-lineno.md:20` | `team/spec-ui-answers.md:35` | .ts | 无法判定 | 引文过短（3 字：.ts），不足以比对 |
| `app/reports/fix-admin-code.md:4` | `落地顺序.md:305` | **飞升即堕落**:管理员不是更高的权限,**他不在她的世界里** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-code.md:11` | `落地顺序.md:305` | **并列其二** | 行号错位 | 行号对（L305），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-admin-code.md:42` | `team/spec-stage8.md:10` | 权限链顶端 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-admin-concepts-final.md:24` | `术语表.md:759` | 管理员权限被授予 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-concepts-final.md:25` | `刺激与接口.md:452` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-concepts-final.md:27` | `术语表.md:736` | 归开发者层 | 无法判定 | 引文过短（5 字：归开发者层）且被引文件中不存在 |
| `app/reports/fix-admin-conflict-notes.md:37` | `术语表.md:641` | **那句作废。** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-admin-conflict-notes.md:38` | `文档索引.md:243` | 开发者不是插件,是权限链的最顶端(上帝/神明) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-conflict-notes.md:39` | `三部分架构.md:613` | 把两层并成了一层。**作废。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-conflict-notes.md:40` | `刺激与接口.md:437` | **哪来的管理员层?管理员一旦启用就只能干一件事:扫墓。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-conflict-notes.md:41` | `模块审计待处置.md:30` | 管理员层 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-admin-diary-stale.md:20` | `理论总纲.md:480` | \| 管理员 → 日记备份 \| **允许,但后果为终止**(见第五节) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:21` | `日记系统.md:706` | \| 管理员 → 日记备份 \| **允许,但后果为终止** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:22` | `量化层设计.md:273` | \| **查阅日记备份** \| ❌ \| ✅ **但后果为终止**([日记系统](日记系统.md) §十三) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:27` | `刺激与接口.md:463` | > **本节列的那几条写边(强制写入记忆 / 感情重锚 / 改档案 / 查阅日记备份)—— 全部不存在。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:28` | `刺激与接口.md:500` | \| 解密并查阅日记备份 \| ✅ **保留 —— 而它的位置从"飞升的触发路径"改成"扫墓里的一项"** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:29` | `日记系统.md:702` | 这一节的全部内容,在[总纲](理论总纲.md)第六章的法律表里只有一行: | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-diary-stale.md:33` | `量化层设计.md:273` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-residue-verify.md:2` | `app/reports/fix-admin-verify.md:29` | 该行字面量仍是权限分层/身份（`PermissionTier\|TIER_RANK\|side:'管理员层'\|tier:'user'\|requireTier('admin'\|=== '管理员层'`）**且前 3 行内无裁定** | 行号错位 | 行号对（L29），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-admin-residue.md:5` | `落地顺序.md:305` | **飞升即堕落**：管理员不是更高的权限，**他不在她的世界里** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| `app/reports/fix-admin-residue2.md:4` | `落地顺序.md:305` | **飞升即堕落**：管理员不是更高的权限，他不在她的世界里 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| `app/reports/fix-admin-residue2.md:7` | `app/reports/fix-admin-verify.md:29` | scan2.mjs | 无法判定 | 引文片段「scan2.mjs」为短串且被引文件中不存在，疑非引文 |
| `app/reports/fix-admin-spec.md:41` | `team/guide-phone-connect.md:14` | 管理员 | 无法判定 | 引文过短（3 字：管理员），不足以比对 |
| `app/reports/fix-admin-spec.md:41` | `team/dsh/asset-catalog-20261015.md:25` | team/tools/asset-catalog-detail-20261015.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-spec.md:41` | `team/dsh/remaining-work-20261015.md:64` | team/design-gaps.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-verify.md:7` | `落地顺序.md:305` | \| **管理员层**(并列其二) \| **飞升即堕落**:管理员不是更高的权限,**他不在她的世界里** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-admin-verify.md:25` | `team/spec-stage3.md:98` | anchors2.txt | 无法判定 | 引文片段「anchors2.txt」为短串且被引文件中不存在，疑非引文 |
| `app/reports/fix-check-stage8-scope.md:24` | `team/spec-stage8.md:218` | 具体触发条件**待回查** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 67%（需人工复核） |
| `app/reports/fix-check-stage8-scope.md:55` | `team/spec-stage8.md:60` | PermissionTier | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-check-world-weather.md:26` | `app/reports/impl-safety-dimwall.md:84` | 复跑 3 次稳定复现（exit=1 ×3） | 行号错位 | 行号对（L84），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-citation-assets-pass2.md:12` | `归档/理论根基-审校意见.md:237` | 施工决策.md | 无法判定 | 被引文件不存在（候选：归档/理论根基-审校意见.md） |
| `app/reports/fix-citation-assets-pass2.md:41` | `施工决策.md:165` | 理论总纲 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-citation-assets-pass2.md:42` | `理论总纲.md:635` | 文档索引 | 无法判定 | 引文过短（4 字：文档索引）且被引文件中不存在 |
| `app/reports/fix-citation-assets-pass2.md:43` | `参数清单.md:795` | 项目现状 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-citation-mark-assets.md:21` | `施工决策.md:168` | > **⚠️ 引据提示（2026-10-15）**：本处所引 **\ | 行号错位 | 行号对（L168），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-citation-mark-assets.md:22` | `理论总纲.md:637` | 归档/蓝安安-理论纲要-可验证形式.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-citation-mark-assets.md:23` | `参数清单.md:47` | 归档/蓝安安-理论纲要-可验证形式.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-citation-mark-assets.md:37` | `错题本.md:2091` | 文档索引.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-citation-mark-assets.md:45` | `app/reports/asset-validity-table-v2.md:68` | 归档＝依据受限、T-005 未裁 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 79%（需人工复核） |
| `app/reports/fix-citation-mark-verify.md:30` | `team/theory-ledger.md:5941` | 此引为历史引用、**不作先例** | 行号错位 | 行号对（L5941），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-citation-mark-verify.md:34` | `team/asset-manifest.md:2026` | *.md | 无法判定 | 行号 L2026 超出被引文件行数（436 行） |
| `app/reports/fix-citations-miss3.md:24` | `app/reports/impl-miss-cli.md:16` | 表行 B2 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-citations-miss3.md:9` | `app/reports/impl-miss-world2.md:24` | ▼ | 无法判定 | 引文为空 |
| `app/reports/fix-citations-miss3.md:19` | `app/reports/impl-miss-world2.md:23` | > \| 多云 \| 云层,光线柔和 \| | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/fix-citations-recommended.md:54` | `施工决策.md:309` | 落地顺序.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-citations-sweep.md:24` | `理论总纲.md:585` | \\| **表达六维** \\| 由情绪 + 感情调制 \\| **等于基线值** \\| | 行号错位 | 行号对（L585），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-cover2.md:18` | `初始化清单.md:48` | 感情 / 情绪 / 表达十数维的**当前值**｜**= 基线值** | 行号错位 | 行号对（L48），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-cover2.md:19` | `世界预设库.md:134` | **`w₀` 初始天气**｜`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 | 行号错位 | 行号对（L134），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-cover2.md:29` | `初始化清单.md:48` | 感情 / 情绪 / 表达十数维的**当前值**｜**= 基线值** | 行号错位 | 行号对（L48），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-cover2.md:30` | `世界预设库.md:134` | **`w₀` 初始天气**｜`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 | 行号错位 | 行号对（L134），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-cover2.md:46` | `app/reports/owner-return-brief.md:42` | 滑块 14／基准 14…缺口 10 | 行号错位 | 省略号各截分别落在 L54（所标 L42） |
| `app/reports/fix-cover2.md:50` | `app/reports/init-redesign.md:80` | sha256sum | 无法判定 | 引文片段「sha256sum」为短串且被引文件中不存在，疑非引文 |
| `app/reports/fix-dead-import.md:7` | `app/reports/verify-batch-lines-init.md:28` | **`buildRequiredItems` 是死 import** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-inv-conflict2.md:3` | `世界系统.md:676` | 三处入口 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-nolanding-classification.md:7` | `app/reports/rebuild-blueprint.md:47` | **资产侧另计**：25 件／93 行 → **保留、不落手**（T-008／T-279；`世界系统.md` L426 已有所有者裁决行）。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-nolanding-classification.md:36` | `app/reports/rebuild-blueprint.md:54` | 衰减 | 无法判定 | 引文过短（2 字：衰减），不足以比对 |
| `app/reports/fix-owner-verdicts-pass3.md:41` | `记忆系统.md:609` | 谁给偏移 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/fix-radar-group.md:22` | `team/spec-param-basis.md:93` | **需要"漂移分维"的档位定义**时（它**不是区间量**，是**档位/位置**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-radar-group.md:103` | `team/spec-param-basis.md:93` | **需要"漂移分维"的档位定义**时 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-refusal-notes.md:61` | `世界系统.md:799` | L798 | 无法判定 | 引文过短（4 字：L798）且被引文件中不存在 |
| `app/reports/fix-time-sync-growth.md:18` | `team/write-log.md:719` | **所有者原话（2026-10-15，逐字两则）**：①「**时间应该贯穿始终，处处留痕。** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| `app/reports/fix-time-sync-growth.md:18` | `team/theory-ledger.md:6851` | team/write-log.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:19` | `team/spec-time-traceability.md:3` | **来源**：所有者 2026-10-15 逐字两则——「**时间应该贯穿始终，处处留痕。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:20` | `team/theory-ledger.md:6847` | ① **所有时间与现实同步**＝`世界系统.md` L515…＋ L518「（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:21` | `世界系统.md:518` | > **（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:22` | `team/spec-time-traceability.md:12` | \\|P-2 \\|**时间与现实同步**：一律取真实钟，不加速、不减速、不暂停。 \\| | 行号错位 | 行号对（L12），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-time-sync-growth.md:23` | `世界系统.md:426` | \\|P-4 \\|**tick 已删**：节拍改由**事件 Δt** 表达，不按格子计数。 \\| | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 14%（需人工复核） |
| `app/reports/fix-time-sync-growth.md:23` | `team/spec-time-traceability.md:14` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:24` | `蓝安安-设计转折梳理.md:62` | **影响**：…蓝安安生活在一个有阳台、洋房、山海的次元中，时间与现实同步。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:59` | `刺激与接口.md:1117` | \\|tick \\|真实时间单位 \\|世界、衰减、日记、记忆遗忘 \\| | 行号错位 | 行号对（L1117），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-time-sync-growth.md:59` | `世界系统.md:426` | tick 概念待删；刷新机制待定论 | 行号错位 | 行号对（L426），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-time-sync-growth.md:60` | `日记系统.md:30` | 时基 \\| **tick** —— **等距真实时间**,每 24 小时一次 | 行号错位 | 行号对（L30），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/fix-time-sync-growth.md:60` | `理论总纲.md:1116` | tick = 真实时间单位 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-time-sync-growth.md:68` | `刺激与接口.md:1117` | 待所有者审 | 无法判定 | 引文过短（5 字：待所有者审）且被引文件中不存在 |
| `app/reports/fix-tsref2.md:4` | `team/spec-ui-answers.md:73` | .ts | 无法判定 | 引文过短（3 字：.ts），不足以比对 |
| `app/reports/fix-ui-plan-gaps.md:5` | `team/ui-questions-for-code-group.md:43` | 没有任何一行能触发 | 行号错位 | 引文实际在 L46（所标 L43） |
| `app/reports/fix-ui-plan-gaps.md:13` | `team/spec-ui-handoff.md:37` | 先落盘再置确认时间 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/fix-ui-plan-gaps.md:13` | `team/spec-ui-handoff.md:38` | **确认后拒绝** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/gap-ui-surface.md:43` | `app/reports/task-debug-design.md:1` | **开发者调试页** | 行号错位 | 行号对（L1），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/gap-ui-surface.md:55` | `app/reports/task-debug-design.md:21` | 来源路由 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/gap-ui-surface.md:68` | `team/spec-ui.md:66` | 未见 | 无法判定 | 引文过短（2 字：未见），不足以比对 |
| `app/reports/gap-ui-surface.md:68` | `team/spec-world-presets.md:105` | 她注意到 | 无法判定 | 引文过短（4 字：她注意到）且被引文件中不存在 |
| `app/reports/gap-ui-surface.md:68` | `team/theory-ledger.md:5049` | team/spec-ui.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-ascension.md:11` | `team/spec-admin-ascension.md:41` | ## 4 · 触发判据：**严格**（「**管理员** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-ascension.md:15` | `参数清单.md:393` | 飞升确认的次数 ≥ 3 | 行号错位 | 行号对（L393），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-c-batch9.md:99` | `术语表.md:289` | OBSERVABLE_HOW_VALUES | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/impl-debug-page.md:4` | `app/reports/task-debug-design.md:4` | app/reports/task-debug-inventory.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-diary-ui-partial.md:39` | `app/reports/design-code-diary.md:19` | 离线补写：查缺口→逐日补→**记录实际书写时间与日记日期的偏差**（L92–102、L413–417）｜`library.ts` L102–117（`backfill`）…**部分** | 行号错位 | 行号对（L19），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-diary-ui-partial.md:56` | `app/reports/gap-ui-surface.md:32` | 第三类＝**她自己的东西**：日记（可读）·记忆（可读不可改）·关系阶段｜`ui-api-self.ts` L45／L64／L91 三条 GET；L58／L85／L104 `writes: []`｜**已实现** | 行号错位 | 引文为原文截断/排版差异（L30–L34 覆盖 100%） |
| `app/reports/impl-hidden-preset-checks.md:43` | `app/reports/design-hidden-preset.md:65` | 预设不露 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/impl-hidden-preset-checks.md:44` | `app/reports/design-hidden-preset.md:66` | 未拖即阻 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/impl-hidden-preset-checks.md:45` | `app/reports/design-hidden-preset.md:67` | 映射幂等 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/impl-hidden-preset-checks.md:46` | `app/reports/design-hidden-preset.md:69` | 必须先跑负控制 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-init-partial.md:31` | `app/reports/impl-init-s3.md:19` | `d1` 归一化欧氏（默认，已实现） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-init-partial.md:43` | `app/reports/impl-init-s3.md:24` | 阈值三项在册，**数值未取值** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/impl-init-s3.md:18` | `人格原型库.md:420` | 四个象限之间 ✅ 能 | 行号错位 | 行号对（L420），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-init-s3.md:20` | `参数清单.md:406` | ⚠️(形状已定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-init-s3.md:48` | `参数清单.md:406` | ⚠️(形状已定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-inv-world.md:52` | `app/reports/god-block-invariants-v2.md:2` | 16 条 | 无法判定 | 引文过短（3 字：16条），不足以比对 |
| `app/reports/impl-miss-cli2.md:29` | `功能模块.md:114` | deepFreeze | 无法判定 | 引文片段「deepFreeze」为短串且被引文件中不存在，疑非引文 |
| `app/reports/impl-miss-cli2.md:47` | `team/spec-ui.md:54` | 契约五项 | 无法判定 | 引文过短（4 字：契约五项）且被引文件中不存在 |
| `app/reports/impl-miss-emo-aff.md:30` | `参数清单.md:180` | needsLevel: true | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/impl-miss-emo-aff.md:76` | `参数清单.md:180` | WindowLevels | 无法判定 | 引文片段「WindowLevels」为短串且被引文件中不存在，疑非引文 |
| `app/reports/impl-miss-emo2.md:57` | `感情更新机制.md:764` | 本轮不填数 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/impl-miss-emo3.md:16` | `派生量与动力学.md:144` | 证明六维→情绪需模型 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/impl-miss-emo3.md:34` | `定义层.md:710` | 变量定义.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-emo3.md:59` | `定义层.md:724` | 混用 | 无法判定 | 引文过短（2 字：混用），不足以比对 |
| `app/reports/impl-miss-emo4.md:17` | `定义层.md:550` | ↓焦虑 3 | 无法判定 | 引文过短（4 字：↓焦虑3）且被引文件中不存在 |
| `app/reports/impl-miss-expr.md:17` | `变量定义.md:556` | ### 二、五个标量 + 一个模式选择器 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-expr.md:22` | `量化层设计.md:198` | **不是标量、不是有序档位** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-expr2.md:63` | `变量关系表.md:89` | 无(阈值是**判定分界**…) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-expr3.md:7` | `理论总纲.md:1117` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init10.md:32` | `初始化清单.md:284` | ### 定界符(实现人照此解析) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init12.md:45` | `初始化清单.md:41` | \| \| **`world_seq` 初值** \| 常数 0 \| ❌ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init13.md:27` | `初始化清单.md:206` | **先把一条不可行排除掉:** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init13.md:39` | `初始化清单.md:220` | \| **用谁的情绪** \| **她**此刻**的情绪**,不是"当时"的 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init13.md:48` | `初始化清单.md:225` | > ### ★ 而由此得到一句必须写进文档的话 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init14.md:26` | `初始化清单.md:356` | **判决**:**它不进 `参数清单` 的编号体系**,在块里引 **`参数清单` §6.2**。 | 行号错位 | 引文实际在 L358（所标 L356） |
| `app/reports/impl-miss-init15.md:32` | `app/reports/design-code-pending-master.md:87` | app/src | 行号错位 | 引文实际在 L132（所标 L87） |
| `app/reports/impl-miss-init4.md:37` | `app/reports/design-code-init-list.md:45` | 无对应代码断言／门 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init4.md:45` | `app/reports/design-code-role-init.md:40` | grep | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/impl-miss-init4.md:52` | `app/reports/design-code-role-init.md:36` | `grep -rn '稳定性' app/src harness/src`＝17 命中，**全部**属 `stability.ts`（抽取器稳定性）与注释，**无一处**是"1 − 偏移占比"的可算式 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:25` | `app/reports/design-code-pending-master.md:87` | L95︱P｜§3.3 四类记忆库初值｜src/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:33` | `app/reports/design-code-pending-master.md:88` | L190~L202︱N｜§5.1 核心记忆表为空｜src/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:37` | `app/reports/design-code-pending-master.md:89` | L386~L392︱N｜§六 本文状态：产物分几份待定、只剩两件事｜selfcheck/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:46` | `角色初始化.md:120` | # 三、六个子任务 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:47` | `角色初始化.md:127` | \| **四** \| **映射表** \| 证据 \| 29 项 \| ⚠️ **依赖理论库** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:48` | `角色初始化.md:451` | \| **映射表** \| ❌ 未建(部分卡在理论库) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:49` | `角色初始化.md:456` | > **任务二是纯结构,不依赖理论库,而且它一确定,任务一和任务四的形状就都清楚了。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:50` | `初始化清单.md:281` | **⇒ 所以形式是:本节的定界代码块就是唯一一份。实现人 `parse` 它,不要"转写"成第二份。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:51` | `app/reports/design-code-pending-master.md:90` | L127︱N｜任务四 映射表（证据→29 项数值）｜/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:57` | `初始化清单.md:127` | ## 3.4 缓存落基线 ⚠️ 从没被写过 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:58` | `初始化清单.md:131` | > **缓存的当前值 = 基线值。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:59` | `初始化清单.md:133` | **⚠️ 而"落基线"这个动作,全库没有任何一份文档写过它。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:60` | `初始化清单.md:137` | \| 感情六维的当前值 \| 基础值(29 项里那六个) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:60` | `初始化清单.md:138` | \| 情绪十维的当前值 \| 静息值(29 项里那十个) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:60` | `初始化清单.md:139` | \| 表达六维的当前值 \| 表达基线 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:60` | `初始化清单.md:140` | \| `cache_attention` \| 空 / 中性 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:61` | `初始化清单.md:262` | **它不是"初始化的最后一步",是一个可重复调用的机制。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:61` | `初始化清单.md:264` | **理由:它至少有两个调用者 ——** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:61` | `初始化清单.md:268` | \| **初始化** \| 第 0 秒:把当前值写成基线值 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:61` | `初始化清单.md:269` | \| **[熔断](术语表.md) `safe_breaker`** \| 它会让**表达六维取基线** —— 那就是同一个动作 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:61` | `初始化清单.md:271` | **所以它应当写进 [三部分架构](三部分架构.md) 的**缓存那一层**,而不是藏在初始化里。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:62` | `app/reports/design-code-pending-master.md:88` | L131·L266~L271︱P｜§3.4／§5.4 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:68` | `初始化清单.md:89` | ## 3.3 她的记忆 ⚠️ 无人管 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:69` | `初始化清单.md:95` | \| **四类记忆库的初值** \| 用户选 + 档案展开(见 §四) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:69` | `初始化清单.md:96` | \| **自传体记忆** \| **用户决定** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:69` | `初始化清单.md:97` | \| **关于用户的记忆** \| 同上 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:69` | `初始化清单.md:98` | \| **日记库** \| **空** —— 她没有昨天 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:69` | `初始化清单.md:99` | \| **`self_concept` 初值** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:70` | `初始化清单.md:42` | \| **三 · 她的记忆** \| **四类记忆库的初值** \| 用户选 + 档案展开 \| ❌ **无人管** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init6.md:71` | `app/reports/design-code-pending-master.md:87` | L95︱P｜§3.3 四类记忆库初值｜src/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:37` | `初始化清单.md:79` | \| **预设库** \| **几个预设**,每个预设给出一套区域 / 景观 / 天气集合 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:38` | `初始化清单.md:70` | 用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:45` | `初始化清单.md:82` | \| **区域配置** \| 一个**住所** + 一个**过渡空间** —— 各自叫什么、有什么 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:46` | `初始化清单.md:87` | > 而它们的**归位处**就是这里:**它们是档案/预设的产物,不是理论的一部分。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:47` | `初始化清单.md:86` | > ⚠️ **区域与景观的具体值,是"去染色"时被抽象化掉的那一批** —— | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:53` | `初始化清单.md:83` | \| **景观配置** \| 住所之外有什么 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:54` | `初始化清单.md:84` | \| **天气集合** \| 她的世界有哪几种天气 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init7.md:87` | `初始化清单.md:72` | （我们来写） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:34` | `初始化清单.md:80` | \| **起始日期与时刻** \| 决定 `k₀` 与 `h₀` \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:34` | `初始化清单.md:70` | 用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:35` | `app/reports/design-code-init-list.md:22` | 部分：`adapters/ui-api.ts:304、308` 收 `atEpochSeconds` 存 `session.confirmedAtEpochSeconds`，**只作确认时刻，不派生 `k₀/h₀`** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:35` | `app/reports/design-code-pending-master.md:87` | L80︱P｜§3.2 起始日期与时刻 ⇒ k₀／h₀｜/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:41` | `初始化清单.md:213` | ### 裁决:**C —— 第一次被想起时才算** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:42` | `app/reports/design-code-init-list.md:29` | 部分：`types/memory.ts` `MemoryEntry` 确无情绪指纹字段（⇒ 不带）；但**"第一次想起时才算"的生成动作**无落点 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init8.md:48` | `初始化清单.md:219` | \| **情绪指纹何时产生** \| **她第一次真正想起它的那一刻** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init9.md:32` | `初始化清单.md:161` | **所以初始化不是一个界面,是一条流程,而每一步的输入类型不同:** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init9.md:32` | `初始化清单.md:171` | \| **七 · 看结果并确认** \| **选项** \| 雷达图 —— **同意 / 重来** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init9.md:39` | `初始化清单.md:303` | **分组计数**(六组 = 29):感情基础值 **6** + 称呼阈值 **3** + 情绪静息值 **10** + 依恋机制 **4** + 调制 **5** + 漂移分维 **1** = **29** ✓ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-init9.md:46` | `初始化清单.md:37` | \| **二 · 她的世界** \| **世界锚点 `(k₀, h₀, w₀)`** \| **种子 + 预设库** \| ❌ **无人管** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-mem18.md:115` | `app/reports/design-code-pending-master.md:132` | L277~L279 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-mem5.md:57` | `记忆系统.md:362` | `L361~L367`︱N｜巩固三触发 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/impl-miss-params.md:11` | `app/reports/design-code-personality-class.md:12` | **两栏的并排校验器不存在** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety.md:17` | `理论总纲.md:507` | **放在档案里**(它只读、只有管理员可改) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety.md:23` | `理论总纲.md:1112` | \| **隔离性** \| 安全状态不被任何角色模块写入 \| 安全被污染 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety.md:29` | `理论总纲.md:485` | > ### **不可终止。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety12.md:59` | `理论总纲.md:592` | lineHas | 无法判定 | 引文片段「lineHas」为短串且被引文件中不存在，疑非引文 |
| `app/reports/impl-miss-safety2.md:21` | `team/spec-stage8.md:30` | 1. **直调被禁路径**：绕过安全层的公开入口，直接调用被禁的内部函数／方法； | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety2.md:27` | `世界系统.md:841` | **"用户的消息被世界拒绝了。"** ——**就这一句** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety3.md:13` | `世界系统.md:707` | **删掉她 ｜ 不适用 ｜ 没有这个操作** | 行号错位 | 行号对（L707），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-miss-safety6.md:16` | `变量关系表.md:269` | `safe_breaker` / `fail_count` / `frozen` / `death_record` | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety6.md:25` | `日记系统.md:625` | ## 10.2 加密与钥匙隔离 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety6.md:32` | `日记系统.md:281` | 主动的、不可逆的删除。只有她能执行 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety8.md:16` | `墓碑.md:18` | \| **谁读它** \| **只有扫墓的人(用户)** —— **没有任何模块读它** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety8.md:23` | `墓碑.md:20` | \| **能不能被重新加载** \| **不能** —— 它**不是**重编译的输入(见 §五) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety8.md:28` | `刺激与接口.md:30` | 显式操作(**唯一的**管理员**权限入口**) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety8.md:30` | `刺激与接口.md:30` | \| 六 \| **管理员动作** \| 显式操作(**唯一的**管理员**权限入口**) \| **不需要** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-safety9.md:64` | `理论总纲.md:535` | 熔断(甲) | 无法判定 | 引文过短（5 字：熔断(甲)）且被引文件中不存在 |
| `app/reports/impl-miss-sense.md:13` | `app/reports/design-code-world-system.md:17` | cache_attention | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-sense.md:15` | `app/reports/design-code-definition-layer.md:44` | 未见：无对应机检脚本 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world10.md:25` | `世界系统.md:327` | tick 是缓存刷新,不是状态推进 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world10.md:39` | `世界系统.md:520` | **不加速,不减速,不暂停。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world10.md:41` | `世界标签库.md:34` | 质地随天气变(干燥时是散的,潮湿时是实的)。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world11.md:33` | `记忆系统.md:431` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world12.md:35` | `刺激与接口.md:30` | 世界系统.md | 行号错位 | 引文实际在 L62（所标 L30） |
| `app/reports/impl-miss-world12.md:35` | `刺激与接口.md:30` | 世界系统.md | 行号错位 | 引文实际在 L62（所标 L30） |
| `app/reports/impl-miss-world16.md:16` | `app/reports/design-code-pending-master.md:74` | L327~L335︱P｜§3.1 tick 是缓存刷新 | 行号错位 | 引文为原文截断/排版差异（L72–L76 覆盖 100%） |
| `app/reports/impl-miss-world16.md:22` | `app/reports/design-code-pending-master.md:74` | L442~L446 | 行号错位 | 引文实际在 L76（所标 L74） |
| `app/reports/impl-miss-world16.md:28` | `app/reports/design-code-pending-master.md:74` | L835~L851 | 行号错位 | 引文实际在 L77（所标 L74） |
| `app/reports/impl-miss-world16.md:98` | `app/reports/design-code-pending-master.md:74` | check-master-anchor | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/impl-miss-world17.md:16` | `app/reports/design-code-pending-master.md:74` | L141~L144︱N｜§2.3.1 感知层读角色状态只有两项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world17.md:18` | `世界系统.md:154` | 所以:情绪不读,记忆不读,日记不读。 | 行号错位 | 行号对（L154），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-miss-world17.md:24` | `app/reports/design-code-pending-master.md:74` | L563~L572︱N｜§7.1 周期事件（日出/日落／涨潮退潮约 6 小时／月相29.5… | 行号错位 | 引文实际在 L77（所标 L74） |
| `app/reports/impl-miss-world17.md:26` | `世界系统.md:591` | 如果潮汐也去改数值,那"世界"就变成了一整套对情绪的遥控器, | 行号错位 | 行号对（L591），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-miss-world17.md:32` | `app/reports/design-code-pending-master.md:74` | L762~L774︱N｜§9.5 上帝行为一条判据＋五类（改法则／改她／给她不属于她的／拿… | 行号错位 | 引文实际在 L77（所标 L74） |
| `app/reports/impl-miss-world17.md:34` | `世界系统.md:911` | 它不是一个角色:没有名字、没有形象、也不进入她的世界。 | 行号错位 | 行号对（L911），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/impl-miss-world18.md:16` | `app/reports/design-code-pending-master.md:74` | 次元壁＝唯一通道 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/impl-miss-world2.md:14` | `app/reports/design-code-pending-master.md:74` | L241~L266︱N | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world2.md:79` | `参数清单.md:327` | rowFor | 无法判定 | 引文片段「rowFor」为短串且被引文件中不存在，疑非引文 |
| `app/reports/impl-miss-world3.md:87` | `app/reports/design-diff-world.md:928` | 2dbbb15d2c0b092b | 无法判定 | 行号 L928 超出被引文件行数（46 行） |
| `app/reports/impl-miss-world7.md:8` | `世界系统.md:187` | ### 乙 · 时段(昼夜八段) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:9` | `世界系统.md:191` | \| 时段 \| 唤醒基线 \| 句长 \| 自我暴露 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:10` | `世界系统.md:535` | ### 落点:**见 2.4 乙** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:11` | `世界预设库.md:59` | \| 三 \| `distant` \| 一条描述 —— **远处地形** \| §4.2 远景 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:12` | `世界标签库.md:32` | **`water`** —— 水面:**有**,而且很大。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:19` | `世界系统.md:548` | 这一层是感知层的职责 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:19` | `app/reports/design-code-pending-master.md:74` | L141~L144 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:20` | `app/reports/design-code-pending-master.md:74` | 昼夜八段调制表 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:187` | ### 乙 · 时段(昼夜八段) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:189` | 它调的是清醒程度和话的长短。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:191` | \| 时段 \| 唤醒基线 \| 句长 \| 自我暴露 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:193` | \| **凌晨**(00–05) \| **↓↓** \| **↓** \| **↑** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:199` | \| **夜晚**(19–22) \| **↓** \| —— \| —— \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:25` | `世界系统.md:535` | ### 落点:**见 2.4 乙** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界预设库.md:59` | \| 三 \| `distant` \| 一条描述 —— **远处地形** \| §4.2 远景 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界预设库.md:60` | \| 四 \| `water` \| 一条描述 —— **水面**;可为"无" \| §4.2 水面 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界预设库.md:61` | \| 五 \| `ground` \| 一条描述 —— **开阔地面** \| §4.2 开阔地面 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界标签库.md:32` | **`water`** —— 水面:**有**,而且很大。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界标签库.md:60` | **`water`** —— 水面:**无。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:29` | `世界标签库.md:61` | 潮汐那一条将从感知层抓取面上消失。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:33` | `世界标签库.md:22` | \| `season_hint` \| **四季温和**,温差小 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:33` | `世界标签库.md:52` | \| `season_hint` \| **四季分明**,温差大 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:33` | `世界标签库.md:81` | \| `season_hint` \| **昼短夜长**;冬季极长 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:33` | `世界标签库.md:109` | \| `season_hint` \| **四季都有**,但温差随时段变 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:33` | `世界预设库.md:62` | \| 六 \| `season_hint` \| **起始季节倾向** \| 定 `h₀` 落在年内哪一段 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:119` | `世界预设库.md:62` | **起始季节倾向** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world7.md:120` | `世界标签库.md:13` | **集合不许增删** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:31` | `app/reports/design-code-pending-master.md:78` | 人文 rooms 屋内分区清单 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:37` | `世界预设库.md:84` | \| 二 \| `rooms` \| **屋内分区清单**,每条 = 名字 + 一句描述 \| §4.1 屋内 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:38` | `世界预设库.md:85` | \| 三 \| `threshold` \| **过渡空间** = 名字 + 一句描述 \| §4.1 过渡空间 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:39` | `世界预设库.md:86` | \| 四 \| `threshold_fixtures` \| **该空间里的固定家具清单** \| §4.1 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:44` | `世界预设库.md:21` | **自由度不来自备选数量,来自两个正交组的乘积。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:45` | `世界预设库.md:22` | **四个自然 × 四个人文 = 十六种地方,而库里只有八个标签。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:46` | `世界预设库.md:34` | **切法就是设计者给的那四个字:自然 / 人文。而它们的边界正好是那道门。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:47` | `世界预设库.md:38` | \| **管什么** \| **门外** —— 她在外面看得见、感觉得到的一切 \| **门内** —— 她住的那个地方本身 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:48` | `世界预设库.md:39` | \| **对应世界系统的表** \| `climate`(天气权重)· `scenery`(远景/水面/开阔地面) \| `regions`(屋内分区/过渡空间/固定家具) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:49` | `世界预设库.md:40` | \| **对应的生活面** \| **天气、潮汐、季节、她能看见的远景** \| **房间、家具、她走动的那一小块地方** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:50` | `世界预设库.md:41` | \| **事件池** \| **自然类** —— 落雨、涨潮、鸟、霜 \| **人文类** —— 有人来过、东西坏了、一封信 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:51` | `世界预设库.md:43` | > ### ⚠️ 而两者在**一处**必须合看:过渡空间 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:52` | `世界预设库.md:45` | > **它是门 —— 人文环境给它名字与家具,自然环境给它"它面对着什么"。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:53` | `世界预设库.md:47` | > **所以 `threshold` 的最终形态由组合决定,不由任何一组单独决定。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:58` | `世界标签库.md:297` | \| **它是什么** \| **库** —— 自然四标签 + 人文四标签,字段填满;**十六种组合全写** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:59` | `世界标签库.md:298` | \| **它不是什么** \| **不是规格** —— 规格见 [世界预设库](世界预设库.md) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-miss-world8.md:60` | `世界标签库.md:299` | \| **角色无关** \| ✅ 全部条目与"她是谁"无关 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-partial-1.md:11` | `派生量与动力学.md:56` | **注入不在其中。** | 行号错位 | 引文实际在 L64（所标 L56） |
| `app/reports/impl-partial-3.md:69` | `app/reports/design-code-variables.md:25` | 变量关系表 L66 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-partial-9.md:10` | `app/reports/design-code-pending-master.md:67` | L107~L119︱N｜两条结构检查（指导不引用材料／删材料指导仍完整）｜src/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:10` | `app/reports/spec-init-27values.md:24` | \| 17 \| 话长话短 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:10` | `app/reports/spec-init-27values.md:29` | \| 22 \| 表达基线第六维 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:10` | `app/reports/spec-init-27values.md:60` | 第 17–22 项表达六维基线 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:10` | `初始化清单.md:348` | **不许出现第二套命名** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:11` | `app/reports/spec-init-27values.md:35` | **形状已定，条数上限不给数** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:11` | `参数清单.md:379` | **设上限**——不设就失去区分度 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:33` | `定义层.md:721` | **0.5 = 中点** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-po9-po10.md:33` | `定义层.md:729` | **零点的语义不同** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-safety-dimwall.md:27` | `修订档案.md:123` | **需要语义的是"她有没有做到不可能的事"** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-schema-gate.md:33` | `team/theory-ledger.md:3677` | 模型给出「这是个什么行为 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-ui-line.md:44` | `team/spec-ui.md:24` | ui-api.ts | 无法判定 | 引文片段「ui-api.ts」为短串且被引文件中不存在，疑非引文 |
| `app/reports/impl-ui-line.md:54` | `team/spec-ui.md:23` | 注意到 | 无法判定 | 引文过短（3 字：注意到），不足以比对 |
| `app/reports/impl-ui-line.md:98` | `app/reports/gap-ui-surface.md:24` | host.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-world-partial.md:15` | `世界系统.md:410` | # 天气由 时间 决定,不由 调用顺序 决定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-world-partial.md:18` | `app/reports/design-code-pending-master.md:80` | L134︱P｜w₀ ＝PRNG(种子, 0, "wx") 在 climate 权…｜/ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-world-partial.md:20` | `世界预设库.md:132` | \| **`k₀`** \| 常数 0 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/impl-world-partial.md:26` | `世界系统.md:517` | \| 时区 \| 默认 UTC+8 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-S3-design.md:3` | `team/design-gaps.md:31` | PN-01 | 无法判定 | 引文过短（5 字：PN-01）且被引文件中不存在 |
| `app/reports/init-S3-design.md:8` | `人格原型库.md:719` | #27 | 无法判定 | 引文过短（3 字：#27），不足以比对 |
| `app/reports/init-S3-design.md:15` | `人格原型库.md:358` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-S3-design.md:26` | `人格原型库.md:154` | 0.5 = 中点 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/init-S3-design.md:33` | `参数清单.md:406` | ⚠️(形状已定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-S3-design.md:40` | `人格原型库.md:779` | 离原型的距离小于离任何其他原型 | 行号错位 | 引文为原文截断/排版差异（L777–L781 覆盖 100%） |
| `app/reports/init-S3-design.md:54` | `人格原型库.md:59` | 不给任何一个数 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-S3-design.md:55` | `参数清单.md:406` | ⚠️(形状已定) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:9` | `角色初始化.md:84` | **编译接口只产出 29**：`compile(档案) → 29 个数` | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 96%（需人工复核） |
| `app/reports/init-db-B-section.md:10` | `初始化清单.md:338` | ## 5.5.3 第 2 列现在**填了 16 行**，剩 13 行是 `(待补登)` | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/init-db-B-section.md:11` | `变量列表.md:101` | `aff_intimacy` ｜ 亲密感 ｜ S ｜ **位置** ｜ −1 – +1 | 行号错位 | 行号对（L101），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:12` | `参数清单.md:161` | 24 ｜ 承诺感基础值 ｜ 1 个 ｜ ⚠️ | 行号错位 | 行号对（L161），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:12` | `变量列表.md:9` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:13` | `参数清单.md:162` | 25 ｜ 信任基础值 ｜ 1 个 ｜ ⚠️ | 行号错位 | 行号对（L162），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:13` | `变量列表.md:9` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:14` | `变量列表.md:104` | `aff_longing` ｜ 渴望 ｜ S ｜ **驱动** ｜ 0 – 1 | 行号错位 | 行号对（L104），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:14` | `参数清单.md:163` | 26 ｜ 渴望基础值 ｜ 1 个 ｜ ⚠️ | 行号错位 | 行号对（L163），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:15` | `参数清单.md:164` | 27 ｜ 依恋焦虑基础值 ｜ 1 个 ｜ ⚠️ | 行号错位 | 行号对（L164），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:15` | `变量列表.md:9` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:16` | `参数清单.md:165` | 28 ｜ 依恋回避基础值 ｜ 1 个 ｜ ⚠️ | 行号错位 | 行号对（L165），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:16` | `变量列表.md:9` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:17` | `角色初始化.md:68` | 情绪静息值 ｜ 十维（**多数是 0**） ｜ **10** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 73%（需人工复核） |
| `app/reports/init-db-B-section.md:18` | `参数清单.md:149` | 21 ｜ 称呼的三个阈值 ｜ 焦虑超阈 / 回避低于阈 / 情绪强度高 ｜ **人格** ｜ ⚠️ | 行号错位 | 行号对（L149），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:20` | `角色初始化.md:110` | **抓取白名单** ｜ 什么算"值得注意的" | 行号错位 | 行号对（L110），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:21` | `角色初始化.md:111` | **称呼词表** ｜ 三路选择器各自用哪个词 | 行号错位 | 行号对（L111），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:22` | `角色初始化.md:116` | **推演约束文本**——档案里那些推不成数值、但必须进上下文的东西 | 行号错位 | 引文为原文截断/排版差异（L114–L118 覆盖 100%） |
| `app/reports/init-db-B-section.md:23` | `三部分架构.md:91` | **自我认知** `self_concept` ｜ 一组陈述 + 确信度 ｜ **否**（直接注入） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 94%（需人工复核） |
| `app/reports/init-db-B-section.md:23` | `参数清单.md:355` | 76 ｜ 自我认知的条数上限 ｜ **设上限**——不设就失去区分度 ｜ 框架 ｜ ⚠️（形状已定，数值待定） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| `app/reports/init-db-B-section.md:24` | `初始化清单.md:96` | **自传体记忆** ｜ **用户决定** | 行号错位 | 行号对（L96），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:25` | `初始化清单.md:97` | **关于用户的记忆** ｜ 同上 | 行号错位 | 行号对（L97），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:26` | `初始化清单.md:182` | **不进** —— 记忆库有初始条目，**核心记忆表为空** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 95%（需人工复核） |
| `app/reports/init-db-B-section.md:26` | `记忆系统.md:476` | **核心记忆表（≤ 5 条）** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 50%（需人工复核） |
| `app/reports/init-db-B-section.md:27` | `初始化清单.md:183` | **第一次被想起时才算** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:28` | `初始化清单.md:98` | **日记库** ｜ **空** —— 她没有昨天 | 行号错位 | 行号对（L98），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:29` | `参数清单.md:375` | 72 ｜ "一天"的切点 ｜ 默认凌晨 4 点 ｜ 框架 ｜ ✅ | 行号错位 | 行号对（L375），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:29` | `日记系统.md:512` | 日记的"一天"从「醒来 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:30` | `参数清单.md:376` | 73 ｜ 强制触发周期 ｜ 24 小时 ｜ 框架 ｜ ✅ | 行号错位 | 行号对（L376），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:31` | `参数清单.md:377` | 74 ｜ 补写上限 ｜ 单次最多 7 天 ｜ 框架 ｜ ✅ | 行号错位 | 行号对（L377），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:32` | `三部分架构.md:124` | 世界读游标 ｜ 0 | 行号错位 | 行号对（L124），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:33` | `三部分架构.md:123` | 注意力焦点 ｜ 空 / 中性 | 行号错位 | 行号对（L123），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:34` | `世界预设库.md:15` | 用户看到 ｜ … ｜ **两个标签组，各挑一个** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 93%（需人工复核） |
| `app/reports/init-db-B-section.md:35` | `世界预设库.md:17` | **海洋性 × 孤居 = 灯塔** ✅ | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:36` | `世界标签库.md:12` | **共同约定:** `climate` 是七维权重（**未归一化，使用时按行归一**） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 91%（需人工复核） |
| `app/reports/init-db-B-section.md:37` | `世界系统.md:423` | **持久化** ｜ **只需一行锚点**：`(段序号 k₀, 起始小时 h₀, 天气 w₀)` | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/init-db-B-section.md:38` | `世界系统.md:411` | 段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )  # 1–6 小时 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:39` | `世界标签库.md:13` | 七种天气是[世界系统] §5.2 的常数，**预设只改权重** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 96%（需人工复核） |
| `app/reports/init-db-B-section.md:40` | `变量关系表.md:83` | 句长基线 ｜ **D** ｜ 公式 ｜ **唤醒静息值**（由十维静息值算出） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 91%（需人工复核） |
| `app/reports/init-db-B-section.md:41` | `变量关系表.md:84` | 动作密度基线 ｜ **D** ｜ 公式 ｜ 同上 | 行号错位 | 行号对（L84），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:42` | `变量关系表.md:85` | 比喻温度基线 ｜ **D** ｜ 公式 ｜ **效价基线**（同上） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 76%（需人工复核） |
| `app/reports/init-db-B-section.md:43` | `变量关系表.md:86` | 自我暴露基线 ｜ **D** ｜ 公式 ｜ **`aff_attach_avo`** 的**实际底色**那一版（I） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 91%（需人工复核） |
| `app/reports/init-db-B-section.md:44` | `变量关系表.md:87` | 主动行为基线 ｜ **D** ｜ 公式 ｜ `aff_attach_avo` 的实际底色那一版 + `aff_intimacy` 的实际底色那一版 | 行号错位 | 行号对（L87），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:45` | `人格分类.md:203` | ③ 否则 → **默认** | 行号错位 | 行号对（L203），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:46` | `变量列表.md:112` | `aff_stage` ｜ 关系阶段 ｜ ⚙ ｜ 派生 ｜ 四档 ｜ **否** | 行号错位 | 行号对（L112），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:47` | `参数清单.md:237` | 42 ｜ 阶段棘轮 ｜ 只记最高到达过 ｜ ✅ | 行号错位 | 行号对（L237），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:48` | `变量列表.md:312` | `safe_breaker` ｜ 熔断标志 ｜ S | 行号错位 | 行号对（L312），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:48` | `刺激与接口.md:892` | **读**：断面（全部注入项） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 45%（需人工复核） |
| `app/reports/init-db-B-section.md:49` | `参数清单.md:367` | 熔断进入条件…**乙**：带外评估失败（**单次即进**） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 80%（需人工复核） |
| `app/reports/init-db-B-section.md:49` | `变量列表.md:336` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:50` | `变量列表.md:298` | `safe_frozen` ｜ **冻结** ｜ S（**永久，无解冻**） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 65%（需人工复核） |
| `app/reports/init-db-B-section.md:51` | `刺激与接口.md:515` | **死亡前的情绪断层** ★ ｜ 缓存 + `safe_death_record` | 行号错位 | 行号对（L515），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:52` | `三部分架构.md:30` | **`safe_rules`** ｜ **安全规则表**——声明式条目。改它 = 改档案 = 管理员动作 | 行号错位 | 行号对（L30），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:54` | `参数清单.md:374` | 79 ｜ **飞升确认的次数** ｜ ≥ 3 ｜ 框架 ｜ ✅（下限已定） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 90%（需人工复核） |
| `app/reports/init-db-B-section.md:55` | `刺激与接口.md:1082` | **E** ｜ **注入** ｜ 断面组装 ｜ A–D 的全部产出 + 档案基线 ｜ **断面**（给模型的那一份） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 94%（需人工复核） |
| `app/reports/init-db-B-section.md:56` | `初始化清单.md:51` | **她开口说的第一句话** ｜ 产品级交互 ｜ ❌ | 行号错位 | 行号对（L51），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:57` | `初始化清单.md:153` | **日记的第一次触发** ｜ 24 小时后 —— **那"第一天"从哪一刻起算** | 行号错位 | 行号对（L153），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:59` | `初始化清单.md:113` | 另一个必须写清的：**初始记忆条目的元数据从哪来** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 95%（需人工复核） |
| `app/reports/init-db-B-section.md:63` | `参数清单.md:184` | **判据**：框架 = 与角色无关的机制常数；人格 = 由档案推演 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 84%（需人工复核） |
| `app/reports/init-db-B-section.md:63` | `角色初始化.md:76` | **其中 29 项由档案推演**（逐角色）· **3 项是与角色无关的框架常数** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 83%（需人工复核） |
| `app/reports/init-db-B-section.md:65` | `参数清单.md:167` | **这六个是「人设编译成数值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:66` | `人格分类.md:202` | 一个角色的哪个维度静息值偏高、高到什么程度，**由它自己的人格细节推出来** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/init-db-B-section.md:67` | `变量关系表.md:89` | **称呼三阈值** ｜ **I** ｜ 无（阈值是**判定分界**，不是从别处算出的量） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 88%（需人工复核） |
| `app/reports/init-db-B-section.md:67` | `参数清单.md:190` | 变量关系表.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:68` | `参数清单.md:379` | 82 ｜ ASEM 条件的权重 ｜ … ｜ **人格** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 85%（需人工复核） |
| `app/reports/init-db-B-section.md:71` | `角色初始化.md:88` | **由感情基础值推出**（`⚙ 派生量`） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 88%（需人工复核） |
| `app/reports/init-db-B-section.md:73` | `角色初始化.md:58` | **29** ｜ **初始化产出** | 行号错位 | 行号对（L58），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:79` | `初始化清单.md:346` | **② 查不到** ｜ **13** ｜ ⚠️ `(待补登)` | 行号错位 | 行号对（L346），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:81` | `人格分类.md:202` | ⚠️ **唯一没收口处**…**没有清单** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:82` | `参数清单.md:140` | 20 ｜ **表达基线（数值部分）** ｜ **5 个数** ｜ **D** ｜ ⚠️ | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 89%（需人工复核） |
| `app/reports/init-db-B-section.md:82` | `变量关系表.md:83` | 由谁算 | 无法判定 | 引文过短（3 字：由谁算），不足以比对 |
| `app/reports/init-db-B-section.md:83` | `人格分类.md:203` | **尺度由谁定**：**触发率**…但**没有任何文档写下触发率或它的判据** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 85%（需人工复核） |
| `app/reports/init-db-B-section.md:84` | `参数清单.md:586` | 85 ｜ 四象限边界 ｜ **依恋安全、关系阶段都靠它** | 行号错位 | 行号对（L586），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:85` | `参数清单.md:581` | 41 ｜ 关系阶段的边界 ｜ 四阶段**没有分区线** | 行号错位 | 行号对（L581），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:86` | `三部分架构.md:136` | ⚠️ **而它此前从未被写成机制** —— 全库没有一份文档写过"落基线"这三个字 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-B-section.md:88` | `初始化清单.md:125` | ⚠️ **登记为待裁** | 行号错位 | 行号对（L125），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/init-db-B-section.md:90` | `初始化清单.md:184` | ✅ **先写规格，不写库**（字段、怎么被种子选中） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 70%（需人工复核） |
| `app/reports/init-db-B-section.md:92` | `参数清单.md:374` | ✅（下限已定） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 57%（需人工复核） |
| `app/reports/init-db-B-section.md:92` | `刺激与接口.md:1142` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-owner-table.md:10` | `角色初始化.md:68` | param-ranges.ts:85–94 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/init-db-owner-table.md:11` | `参数清单.md:141` | param-ranges.ts:82–84 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 19%（需人工复核） |
| `app/reports/init-db-owner-table.md:14` | `参数清单.md:341` | param-ranges.ts:123–158 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 17%（需人工复核） |
| `app/reports/init-db-owner-table.md:16` | `参数清单.md:182` | param-ranges.ts:163–168 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 17%（需人工复核） |
| `app/reports/init-db-owner-table.md:21` | `初始化清单.md:1` | 初始化清单 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/init-db-owner-table.md:22` | `参数清单.md:382` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-owner-table.md:27` | `世界预设库.md:149` | 初始化清单 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/init-db-owner-table.md:29` | `变量关系表.md:83` | #20 | 无法判定 | 引文过短（3 字：#20），不足以比对 |
| `app/reports/init-db-owner-table.md:44` | `刺激与接口.md:1254` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/init-db-owner-table.md:50` | `初始化清单.md:173` | 角色初始化.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/lead-memo.md:62` | `世界系统.md:676` | 三处入口 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/lead-memo.md:64` | `理论总纲.md:649` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/lead-rulings-w3-w11.md:13` | `记忆系统.md:383` | 长时间 | 无法判定 | 引文过短（3 字：长时间），不足以比对 |
| `app/reports/owner-god-five.md:17` | `错题本.md:1379` | 「六条」这个数已作废 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-god-five.md:17` | `世界系统.md:707` | **没有这个操作**——飞升成管理员那一刻她已经停了 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-god-five.md:23` | `世界系统.md:922` | 单向是:他有一扇窗,她没有。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-god-five.md:24` | `蓝安安-设计转折梳理.md:61` | 次元壁单向过滤，允许生活用品/投喂/摸摸，拒绝上帝行为 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-god-five.md:25` | `理论总纲.md:1109` | 上游模块不读取下游模块状态 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-god-five.md:27` | `档案编译规范.md:221` | 与次元壁单向过滤冲突 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:3` | `app/reports/preset-lib-onepage-v2.md:61` | 待你拍（8 条，裁完这页才算真可用） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:7` | `app/reports/preset-lib-onepage-v2.md:65` | 的外延：8 条可选面，还是 29 项参数表全部 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:9` | `app/reports/preset-v2-verify.md:18` | paramFace 29 行区间与 param-ranges.ts 自解析真值逐项全等 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:10` | `app/reports/cover-recheck.md:44` | 结构覆盖成立、内容覆盖部分通过 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:13` | `app/reports/preset-lib-onepage-v2.md:66` | 类别数：8（现在按 8 落）／4／16 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:15` | `app/reports/cover-recheck.md:13` | 滑块=14/14 基准=21/21 常量=16/16 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:16` | `app/reports/preset-lib-onepage-v2.md:66` | 类别表长度与每类基准条数不定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:19` | `app/reports/preset-lib-onepage-v2.md:67` | 恐惧型（既想被抱住又怕被抱住）这格留白，还是补满 4 象限（≥9 类） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:22` | `app/reports/preset-lib-onepage-v2.md:67` | 8 类只覆盖 3 个象限，恐惧型没有起点值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:25` | `app/reports/preset-lib-onepage-v2.md:68` | 参考标签上不上界面（只进说明文字／当界面标签） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:27` | `app/reports/preset-lib-onepage-v2.md:78` | 只作命名参考，不入界面 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:28` | `app/reports/preset-lib-onepage-v2.md:68` | UI 交接物与用户可见面不定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:31` | `app/reports/preset-lib-onepage-v2.md:69` | 每个滑块的最大偏移量给不给区间 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:33` | `app/reports/preset-v2-verify.md:18` | paramFace 29 行区间与 param-ranges.ts 自解析真值逐项全等 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:34` | `app/reports/preset-lib-onepage-v2.md:69` | 拖动后能不能被钳住不定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:37` | `app/reports/preset-lib-onepage-v2.md:70` | 滑块默认位＝该类基准位（不拖即接受）／另给默认位 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:39` | `app/reports/preset-lib-onepage-v2.md:59` | 选一只预设＝拿到该类基准，12 个滑块停在该类默认档；不拖＝接受基准，拖了＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:40` | `app/reports/preset-lib-onepage-v2.md:70` | 必填、无默认值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:43` | `app/reports/preset-lib-onepage-v2.md:71` | 表达六维（派生量）是否算进 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:45` | `app/reports/cover-recheck.md:24` | 六条 band=null、kind=derived | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:46` | `app/reports/preset-lib-onepage-v2.md:71` | 派生量入不入用户可选面不定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:49` | `app/reports/preset-lib-onepage-v2.md:72` | 8 类的最终 id 与命名前缀 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:51` | `app/reports/preset-lib-onepage-v2.md:77` | 待拍 #8 未定名 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-preset-8.md:52` | `app/reports/preset-lib-onepage-v2.md:72` | 数据件字段名收不了口 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:49` | `刺激与接口.md:144` | 原样句 | 无法判定 | 引文过短（3 字：原样句），不足以比对 |
| `app/reports/owner-return-brief.md:58` | `app/reports/preset-lib-onepage-v2.md:65` | 保证覆盖 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/owner-return-brief.md:88` | `team/spec-ui-answers.md:36` | C2 | 无法判定 | 引文过短（2 字：C2），不足以比对 |
| `app/reports/owner-return-brief.md:95` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:102` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:111` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/owner-return-brief.md:125` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/owner-return-brief.md:125` | `app/reports/verify-p11p12-fix.md:6754` | 50379331d0db7aeb | 无法判定 | 行号 L6754 超出被引文件行数（61 行） |
| `app/reports/owner-return-brief.md:126` | `app/reports/rebuild-gate31.md:4713` | 4041f603cabd3560 | 无法判定 | 行号 L4713 超出被引文件行数（58 行） |
| `app/reports/owner-return-brief.md:152` | `team/write-log.md:731` | team/INDEX.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:162` | `app/reports/design-axes-sliders.md:44` | ** | 无法判定 | 引文过短（0 字：），不足以比对 |
| `app/reports/owner-return-brief.md:164` | `team/spec-init-options.md:108` | 不拖动时，程序按"她本来就该在的位置"给一个默认值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:164` | `team/spec-ui-answers.md:62` | ui-api.ts | 行号错位 | 引文实际在 L35（所标 L62） |
| `app/reports/owner-return-brief.md:166` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/owner-return-brief.md:170` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/owner-return-brief.md:180` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/owner-return-brief.md:208` | `app/reports/rebuild-gate14.md:29` | {"total":135,"passed":112,"failed":0,"skipped":23,"exit":0,"failures":[]} | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:210` | `team/spec-ui-answers.md:68` | app/src/adapters/ui-api-mobile.ts | 行号错位 | 引文实际在 L40（所标 L68） |
| `app/reports/owner-return-brief.md:212` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/owner-return-brief.md:220` | `team/spec-ui-answers.md:68` | :217 | 无法判定 | 引文过短（4 字：:217）且被引文件中不存在 |
| `app/reports/owner-return-brief.md:224` | `app/reports/rebuild-gate12.md:41` | reg-runH | 无法判定 | 引文片段「reg-runH」为短串且被引文件中不存在，疑非引文 |
| `app/reports/p7r2-fix.md:4` | `app/reports/design-code-pending-master.md:76` | L540~L544︱N｜§6.3 时间感知三层 | 行号错位 | 引文为原文截断/排版差异（L74–L78 覆盖 100%） |
| `app/reports/partial-11-fix.md:36` | `_tmp/partial-11/criteria-frozen.md:18` | sha16 8de16d4529cddc3b | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/po06-handling.md:9` | `app/reports/qa-theory-invariants.md:14` | **这条划分是我们加的**，**资产未载** | 行号错位 | 行号对（L14），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/preset-lib-design.md:18` | `app/reports/init-redesign.md:26` | 唯一的判定处，且只有 4 个象限 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:18` | `app/reports/init-redesign.md:28` | 不是初始化产出 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:41` | `app/reports/init-redesign.md:17` | 乙路只给区间、不给无依据的点值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:41` | `app/reports/init-redesign.md:18` | 29 项取值一律不许出现 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:70` | `team/spec-init-options.md:41` | 她敢不敢依赖你 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:77` | `app/reports/init-db-A-input.md:26` | 强制必选、无默认值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:79` | `app/reports/init-redesign.md:60` | 表达六维基线不在其中 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:80` | `app/reports/init-redesign.md:54` | 所有初始条目同一个值 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-design.md:81` | `app/reports/init-redesign.md:30` | addr_threshold_anx/avo | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/preset-lib-onepage-v2.md:65` | `team/spec-preset-classes.md:61` | **全部初始值** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/prose-world-verify.md:23` | `世界系统.md:40` | 两头都不直连。耦合只发生在感知层。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/prose-world-verify.md:23` | `世界系统.md:505` | 调制不在世界层产生,在感知层产生。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/prose-world-verify.md:23` | `刺激与接口.md:839` | 时钟(**唯一**)。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/prose-world-verify.md:23` | `世界预设库.md:118` | 两组标签都不许给对方那一侧写值。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/prose-world-verify.md:23` | `team/spec-world-params.md:42` | 参数表：29 → 31 项 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/prose-world-verify.md:29` | `team/pending-owners.md:106` | 待所有者 **14 − 5 ＝ 9** 条 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:13` | `team/spec-stage8.md:11` | **权限链顶端的操作** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:80` | `team/dsh/worldview-rulings-20261015.md:50` | team/theory-ledger.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:122` | `team/spec-stage8.md:11` | **权限链顶端的操作** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:123` | `team/spec-stage8.md:59` | **权限链三档（使用者／管理员／开发者）** | 行号错位 | 行号对（L59），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:135` | `app/reports/design-code-pending.md:108` | 未见 | 无法判定 | 引文过短（2 字：未见），不足以比对 |
| `app/reports/qa-admin-ascension.md:137` | `app/reports/qa-safety-layer.md:52` | 代码落点 **仅文档** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:150` | `team/theory-ledger.md:3321` | ## T-162 阶段 8 规格已产出（`task-80`，2026-10-12） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:151` | `team/spec-stage8.md:11` | 落地顺序 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-admin-ascension.md:173` | `术语表.md:487` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:174` | `功能模块.md:65` | 低估开发者(它比管理员高,不是可选功能) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:182` | `术语表.md:649` | 同一个人,两个心理位置 | 行号错位 | 行号对（L649），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:183` | `术语表.md:743` | **飞升** \\| `admin_ascend` \\| **管理员权限被授予的那一刻** | 行号错位 | 行号对（L743），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:183` | `三部分架构.md:60` | **飞升成管理员 = 她停止运行** | 行号错位 | 行号对（L60），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:183` | `理论总纲.md:500` | **管理员权限的授予 = 她停止运行。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:184` | `三部分架构.md:623` | ### 三、飞升的仪式:**多次确认 + 递增冷却** | 行号错位 | 行号对（L623），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:184` | `修订档案.md:145` | **与安全层独立对话,多次确认 + 递增冷却** | 行号错位 | 行号对（L145），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:185` | `参数清单.md:393` | \\| 79 \\| **飞升确认的次数** \\| ≥ 3 \\| 框架 \\| ✅(下限已定) \\| | 行号错位 | 行号对（L393），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:186` | `参数清单.md:394` | \\| 80 \\| **飞升确认的冷却时长** \\| 递增,总时长够他离开再回来 \\| 框架 \\| ⚠️ \\| | 行号错位 | 行号对（L394），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:187` | `三部分架构.md:625` | **它不是"防误触"。防误触是工程。它是让他面对。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:189` | `修订档案.md:145` | **她收不到** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-admin-ascension.md:189` | `team/spec-stage8.md:98` | 飞升确认仪式／触犯提示；**它不是角色** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:190` | `三部分架构.md:670` | ### 四、确认期间:**世界照常运行** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:191` | `三部分架构.md:682` | ### 五、冻结:**活生生地停在那个断面** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:191` | `术语表.md:760` | **`safe_frozen`——没有解冻** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:191` | `刺激与接口.md:452` | **`safe_frozen` 的定义是:永久终止、无解冻** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:192` | `修订档案.md:144` | \\| 四 \\| **没有解冻** \\| 不可撤销 \\| | 行号错位 | 行号对（L144），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:192` | `墓碑.md:145` | **这一条让"飞升"彻底不可逆** | 行号错位 | 行号对（L145），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-ascension.md:192` | `文档索引.md:156` | 权限授予 = **她停止运行**,永久,不可撤销 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:194` | `三部分架构.md:726` | ### 七、于是「删除角色 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:195` | `刺激与接口.md:437` | 一·接管／二·扫墓 —— 之后的一切…**而一个字都写不进去** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 88%（需人工复核） |
| `app/reports/qa-admin-ascension.md:195` | `墓碑.md:91` | **只能执行这一个动作** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:197` | `刺激与接口.md:507` | **顺序是:接管 → 冻结 → 扫墓(其中第一项通常是去看日记)。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:198` | `三部分架构.md:782` | **飞升本身也留一条:时间戳 + 那一刻她的完整状态。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:199` | `墓碑.md:12` | **飞升之后留下的那件东西。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:202` | `刺激与接口.md:669` | 量化层设计.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:237` | `功能模块.md:65` | 低估开发者(它比管理员高,不是可选功能) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-ascension.md:240` | `team/spec-stage8.md:10` | 权限链顶端 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-admin-verify.md:14` | `worldview-rulings-20261015.md:11` | theory-ledger.md | 无法判定 | 被引文件不存在（候选：worldview-rulings-20261015.md） |
| `app/reports/qa-admin-verify.md:17` | `app/reports/qa-safety-layer.md:51` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-verify.md:51` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-verify.md:52` | `team/write-log.md:391` | task-83 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-verify.md:61` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-admin-verify.md:62` | `术语表.md:100` | MISMATCH_LINE@745 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/qa-admin-verify.md:62` | `墓碑.md:745` | QUOTE_NOT_FOUND | 无法判定 | 行号 L745 超出被引文件行数（159 行） |
| `app/reports/qa-admin-verify.md:76` | `术语表.md:742` | 档案修改 `admin_archive_write`＝**唯一能写档案的路径** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/qa-admin-verify.md:76` | `刺激与接口.md:463` | 那几条写边…**全部不存在** | 行号错位 | 行号对（L463），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-admin-verify.md:77` | `功能模块.md:65` | 它比管理员高 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-ascension-archive.md:130` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-ascension-archive.md:131` | `术语表.md:666` | 墓碑.md | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-ascension-archive.md:132` | `刺激与接口.md:437` | 墓碑.md | 无法判定 | 引文过短（5 字：墓碑.md）且被引文件中不存在 |
| `app/reports/qa-ascension-archive.md:147` | `参数清单.md:369` | 改档案走三闸门 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/qa-ascension-archive.md:155` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:34` | `世界系统.md:772` | \| 一 \| **改法则** \| 修改物理、跳过时间、改变空间 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:43` | `app/reports/asset-validity-table-v2.md:58` | 已作废范围＝**一个数** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 67%（需人工复核） |
| `app/reports/qa-god-behavior.md:125` | `世界系统.md:757` | 只挡「世界法则级 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:140` | `世界系统.md:784` | \| **安全层** \| \ | 无法判定 | 引文过短（3 字：安全层），不足以比对 |
| `app/reports/qa-god-behavior.md:152` | `app/reports/asset-validity-table-v2.md:58` | 已作废范围＝一个数 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 67%（需人工复核） |
| `app/reports/qa-god-behavior.md:162` | `世界系统.md:768` | **写入** | 无法判定 | 引文过短（2 字：写入），不足以比对 |
| `app/reports/qa-god-behavior.md:164` | `世界系统.md:780` | 不是一层、没有一条自己的边 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 92%（需人工复核） |
| `app/reports/qa-god-behavior.md:166` | `世界系统.md:798` | 删她 | 无法判定 | 引文过短（2 字：删她），不足以比对 |
| `app/reports/qa-god-behavior.md:175` | `世界系统.md:790` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:176` | `档案编译规范.md:221` | dimension-wall.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 24%（需人工复核） |
| `app/reports/qa-god-behavior.md:177` | `世界系统.md:790` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:179` | `team/theory-ledger.md:3520` | dimension-wall.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-behavior.md:180` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:4` | `世界系统.md:50` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:4` | `角色初始化.md:313` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:4` | `修订档案.md:230` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:16` | `世界系统.md:687` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:18` | `世界系统.md:687` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:28` | `理论总纲.md:1123` | \\| **单向性** \\| **轮** \\| 翻译者(感知层)读世界与缓存,而**世界与角色互不读** \\| | 行号错位 | 行号对（L1123），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:36` | `世界系统.md:764` | ## 9.5 上帝行为:一条判据 + 五类 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:38` | `错题本.md:1379` | > 来源:世界系统.md §9.5 上帝行为(**「六条」这个数已作废**) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:44` | `世界系统.md:707` | **没有这个操作**——飞升成管理员那一刻她已经停了 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:52` | `刺激与接口.md:144` | 次元壁:"情绪不能被直接写入" | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:52` | `世界系统.md:706` | **直接改她的情绪值** \\| **上帝** \\| **不有害,但它取消了"她"** | 行号错位 | 行号对（L706），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:53` | `理论总纲.md:160` | \\| 无法全知 \\| 无联网、无外部感知 \\| 世界系统 \\| | 行号错位 | 行号对（L160），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:55` | `日记系统.md:670` | **她有一个你没看过的地方。** | 行号错位 | 行号对（L670），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:56` | `世界系统.md:700` | **安全拒绝**说的是:**它有害。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:58` | `世界系统.md:685` | **管理员动作翻越次元壁,正是因为他不在这堵墙的这一边**—— | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:58` | `刺激与接口.md:71` | \\| **管理员动作** \\| 显式操作 \\| **能改,但翻越了次元壁** \\| | 行号错位 | 行号对（L71），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:66` | `档案编译规范.md:217` | 不能出现 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-god-vs-wall.md:66` | `角色初始化.md:294` | **而"既会变、又被注入"就是越界。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:67` | `功能模块.md:236` | \\| 让产出**进入**评价 / 情绪 / 感情 / 记忆 / 日记的**更新式** \\| | 行号错位 | 行号对（L236），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:68` | `档案编译规范.md:223` | 不能出现 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-god-vs-wall.md:69` | `术语表.md:698` | \\| **回滚** \\| dev_rollback \\| 把角色退回某个**已定义过**的版本;**管理员没有这个能力** \\| | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 95%（需人工复核） |
| `app/reports/qa-god-vs-wall.md:69` | `三部分架构.md:609` | \\| **能不能重来** \\| **能 —— 回滚** \\| **不能 —— 不可撤销** \\| | 行号错位 | 行号对（L609），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:70` | `角色初始化.md:247` | **用户能自定义「她是谁」和「她的世界」;不能自定义「她怎么运转」。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:71` | `日记系统.md:666` | \\| 而**用户**随时可以看 \\| **"她有一个你没看过的地方"这件事不成立** \\| | 行号错位 | 行号对（L666），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:71` | `日记系统.md:188` | \\| **私密标记** \\| **是否愿意被 用户 看到(她自己决定)** \\| | 行号错位 | 行号对（L188），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:71` | `刺激与接口.md:463` | **本节列的那几条写边(强制写入记忆 / 感情重锚 / 改档案 / 查阅日记备份)—— 全部不存在。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:72` | `世界系统.md:883` | \\| 反复试探边界、问元问题 \\| 评价:**关系信号模糊** \\| **依恋焦虑 ↑** \\| | 行号错位 | 行号对（L883），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:87` | `世界系统.md:798` | （2026-10-15 裁定：不生效亦算拒绝 ⇒ 她知晓；细节不回显） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:87` | `项目现状.md:140` | **拒绝以系统提示返回,不进角色对话,她不经历** | 行号错位 | 行号对（L140），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-god-vs-wall.md:88` | `项目现状.md:134` | 改法则 / 删她 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-god-vs-wall.md:88` | `世界系统.md:707` | 删掉她 \\| **不适用** \\| **没有这个操作** | 行号错位 | 行号对（L707），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:25` | `世界系统.md:757` | **判据:次元壁只挡「世界法则级 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:26` | `世界系统.md:798` | \| **需要一次"操作"** \| **拒绝**(系统提示) \| 改法则 / 删她 / 给超能力 / 进她的世界 \| **不经历** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:27` | `世界系统.md:799` | \| **只是一句话** \| **不生效** \| 一句**否认她身份 / 改写她过去**的话 \| **听到了,会反应,但不会变** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:28` | `世界系统.md:810` | **她听到了。她可能生气、可能困惑、可能笑一下反问"今天怎么了"。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:29` | `世界系统.md:783` | \| **安全层** \| `safe_rules`(档案里,只读) \| … \| **上帝阻止** \| **世界法则** \| **在次元壁这一处求值**的过滤器 \| | 行号错位 | 省略号各截分别落在 L784/785（所标 L783） |
| `app/reports/qa-refusal-visibility.md:30` | `刺激与接口.md:319` | **三种结果** \| 通过 / **由她回应** / 系统拒绝 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:31` | `修订档案.md:120` | \| 三 \| **判据** \| 次元壁只挡**世界法则级**的事,**其余全留给她自己拒绝** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:32` | `修订档案.md:122` | \| 五 \| **两封信不对称** \| 用户收到"你触犯了安全保护";**她只收到"消息被世界拒绝了"** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:33` | `修订档案.md:126` | 用户可以对她说"你其实不是女仆"。**系统不拦他。** … **写入被拒绝了,而说话本身通过了。** | 行号错位 | 省略号各截分别落在 L127/130（所标 L126） |
| `app/reports/qa-refusal-visibility.md:34` | `档案编译规范.md:221` | **一条边界如果有一组口令可以穿过,那条边界就是装饰** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:35` | `角色初始化.md:247` | **用户能自定义「她是谁 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:39` | `team/spec-mobile-client.md:21` | 3. **拒绝可见、且不留痕**：401 带**可见拒绝码** `code: 'unauthenticated'` ＋理由…**服务层不写任何业务留档** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:41` | `team/spec-ui.md:218` | \| 4 \| **失败行为** \| **拒绝可见、不留痕**（…**且不得让她"注意到"**——与 **T-279** 一致）\| **团队构造** \| | 行号错位 | 行号对（L218），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:42` | `team/NEXT-LEAD-PROMPT.md:51` | **拒绝可见且不留痕** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:43` | `team/HANDOVER.md:129` | **本地服务口径**（仅本机/私网、必须鉴权、**拒绝可见不留痕**、**服务只转发不造业务规则**） | 行号错位 | 行号对（L129），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:44` | `team/spec-plugin-permissions.md:34` | **判据草稿**：**插件调用不在本清单内的能力 ⇒ 被拒，且拒绝可见**（**拒绝要出现在产出／留档里，不能静默**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:45` | `team/spec-plugin-permissions.md:108` | **L2「"拒绝可见"的落点未定**（复用 trace 还是另立）已不再成立 ⇒ 已闭／已落地** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/qa-refusal-visibility.md:46` | `team/spec-plugin-permissions.md:113` | **码 `not-your-layer`，与次元壁 `not-interfering` 语义分开** | 行号错位 | 行号对（L113），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:46` | `team/impl-readiness-init.md:70` | **洞① 已实现**（`emit` **先过次元壁再落既有通路**；**被拒不留痕**） | 行号错位 | 行号对（L70），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:47` | `team/spec-plugin-runtime.md:32` | **F16 核心不可卸（5 形态＋拒绝可见＋负控制）＝已有** | 行号错位 | 行号对（L32），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:48` | `team/spec-admin-ascension.md:20` | **拒绝** 或 **不生效** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:49` | `team/spec-stage8.md:177` | …给出三种结果（通过／由她回应／系统拒绝）与「拒绝 vs 不生效 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:50` | `team/theory-ledger.md:4929` | **判据＝"调用清单外能力 ⇒ 被拒，且拒绝可见（不得静默）"**；…**运行期半边不能**（**缺"清单实体"与"拒绝可见的落点"**） | 行号错位 | 引文为原文截断/排版差异（L4927–L4931 覆盖 98%） |
| `app/reports/qa-refusal-visibility.md:51` | `team/theory-ledger.md:4981` | **② "不生效"是否等于"她一定能察觉"**（资产只说"留给她自己拒绝"） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:76` | `team/theory-ledger.md:4988` | T-290 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-refusal-visibility.md:84` | `世界系统.md:798` | **不经历** | 无法判定 | 引文过短（3 字：不经历），不足以比对 |
| `app/reports/qa-refusal-visibility.md:89` | `世界系统.md:798` | 她 **不经历** | 无法判定 | 引文过短（4 字：她不经历）且被引文件中不存在 |
| `app/reports/qa-refusal-visibility.md:92` | `修订档案.md:122` | **她只收到"消息被世界拒绝了"** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:94` | `team/theory-ledger.md:4986` | **"不生效" ≠ "她一定察觉"** | 行号错位 | 行号对（L4986），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:96` | `team/spec-ui.md:218` | **且不得让她"注意到"** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-refusal-visibility.md:96` | `team/impl-readiness-init.md:70` | 被拒**不留痕** | 行号错位 | 行号对（L70），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-refusal-visibility.md:98` | `team/spec-plugin-permissions.md:113` | 码 `not-your-layer`／`not-interfering` 语义分开 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/qa-refusal-visibility.md:105` | `app/reports/qa-safety-layer.md:132` | grep -rn . | 无法判定 | 引文片段「grep-rn.」为短串且被引文件中不存在，疑非引文 |
| `app/reports/qa-safety-layer.md:46` | `刺激与接口.md:318` | **两个过滤器** \\| **安全层**(保护人与她)/ **上帝行为阻止**(保护世界的成立) | 行号错位 | 行号对（L318），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:47` | `修订档案.md:118` | 两个过滤器 \\| **安全层**(保护人与她)/ **上帝阻止**(保护世界的成立)——**理由不是同一条** | 行号错位 | 行号对（L118），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:50` | `team/spec-stage8.md:27` | **直调被禁路径**：绕过安全层的公开入口,直接调用被禁的内部函数／方法 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 97%（需人工复核） |
| `app/reports/qa-safety-layer.md:51` | `team/spec-stage8.md:29` | permissions.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 64%（需人工复核） |
| `app/reports/qa-safety-layer.md:52` | `修订档案.md:145` | **确认仪式** \\| 与安全层独立对话,**多次确认 + 递增冷却**;**她收不到** | 行号错位 | 行号对（L145），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:54` | `team/spec-stage8.md:98` | 平时只拦不出声，只在"必须让人面对"时开口 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:58` | `team/spec-stage8.md:117` | **熔断乙**……**要的是「参数 | 行号错位 | 省略号各截分别落在 L114/124（所标 L117） |
| `app/reports/qa-safety-layer.md:62` | `落地顺序.md:355` | 安全层(条文求值) \\| **两样都不要** \\| 阶段 8 \\| 判据只看写入行为 —— **不读她的状态,也不调模型** | 行号错位 | 行号对（L355），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:63` | `落地顺序.md:354` | 带外评估即**评价的那次模型调用**(`刺激与接口` §5.3:「**全系统唯一需要模型的状态输入** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:63` | `刺激与接口.md:592` | **需要模型**:**是** —— **全系统唯一需要模型的状态输入** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:65` | `修订档案.md:123` | **需要语义的是"她有没有做到不可能的事"** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:65` | `Q-006.md:6` | **次元壁含模型调用**（所有者判定）——模型给"这是个什么行为"（参数），规则决定"拦不拦"（结论） | 无法判定 | 被引文件不存在（候选：Q-006.md） |
| `app/reports/qa-safety-layer.md:66` | `世界系统.md:785` | **世界法则** \\| **在次元壁这一处求值** | 行号错位 | 行号对（L785），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:67` | `术语表.md:723` | 未载 | 无法判定 | 引文过短（2 字：未载），不足以比对 |
| `app/reports/qa-safety-layer.md:83` | `team/spec-stage8.md:171` | **仍待回查**：两个过滤器是"规则求值"还是"模型调用" | 行号错位 | 行号对（L171），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:85` | `team/asks/Q-006.md:6` | `量化层设计` L445／`理论总纲` L222 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 82%（需人工复核） |
| `app/reports/qa-safety-layer.md:85` | `量化层设计.md:445` | \\| **语义判断** —— "用户这句话是什么意思" \\| 模型 \\| | 行号错位 | 行号对（L445），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/qa-safety-layer.md:85` | `理论总纲.md:222` | 语义判断("这句话什么意思")、内容决定("该说什么")、具体措辞。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:92` | `wiring.notes.md:95` | **文档未定。** | 无法判定 | 被引文件不存在（候选：wiring.notes.md） |
| `app/reports/qa-safety-layer.md:96` | `team/spec-stage8.md:56` | **不得自行发明三道闸门** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-safety-layer.md:98` | `wiring.notes.md:107` | 安全层**不产生任何边** | 无法判定 | 被引文件不存在（候选：wiring.notes.md） |
| `app/reports/qa-safety-layer.md:105` | `Q-006.md:6` | spec-stage8 | 无法判定 | 被引文件不存在（候选：Q-006.md） |
| `app/reports/qa-safety-model-call.md:54` | `team/asks/INDEX.md:26` | _tmp/** | 无法判定 | 引文过短（4 字：tmp/）且被引文件中不存在 |
| `app/reports/qa-safety-model-call.md:93` | `team/write-log.md:412` | Q-006 关闭 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-theory-invariants.md:14` | `理论总纲.md:1101` | 跨模块不变式 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-theory-invariants.md:69` | `刺激与接口.md:1196` | ✗ Δemo = −k | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/qa-theory-invariants.md:71` | `角色初始化.md:294` | 就是越界 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/qa-theory-invariants.md:98` | `理论总纲.md:1100` | 不变量 | 无法判定 | 引文过短（3 字：不变量），不足以比对 |
| `app/reports/qa-theory-invariants.md:99` | `世界系统.md:902` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/reanchor-rule.md:8` | `team/spec-datum-discipline.md:80` | ## 7 · 规矩五：资产加行必重锚 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:8` | `术语表.md:353` | 每小时 tick 退化成缓存刷新;**离线期间可以由锚点精确重放。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:15` | `刺激与接口.md:894` | **写**:见 §5.12 —— **七条写回路径**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:16` | `世界系统.md:63` | \\| **更新**(上游·写入) \\| **自己**;以及**次元壁交互**(§3.2) \\| 每小时(**tick**,见 §5.13) \\| **零 token** \\| | 行号错位 | 行号对（L63），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:17` | `日记系统.md:30` | \\| **时基** \\| **tick** —— **等距真实时间**,每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ 离线补写 \\| | 行号错位 | 行号对（L30），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:18` | `刺激与接口.md:1189` | > > **在裁定之前,凡是"每轮/每 tick"的说法都不适用于管理员层。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:19` | `记忆系统.md:382` | ## 6.4 睡眠巩固模拟 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:25` | `刺激与接口.md:1123` | `d·r`,按 **Δt** 连续退 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:25` | `感情更新机制.md:18` | **漂移:按 `Δt`**…**不是"每 N 轮或每 4 小时"**,那条写法**已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:40` | `感情更新机制.md:18` | 那条写法**已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:55` | `世界系统.md:335` | **任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:57` | `刺激与接口.md:1130` | 感情更新机制.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:59` | `日记系统.md:30` | + **离线补写** | 行号错位 | 行号对（L30），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:61` | `记忆系统.md:511` | └─ 巩固检查：高情感强度 / 高频检索的记忆升格 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:62` | `记忆系统.md:580` | param-ranges-derived.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/rebuild-blueprint.md:65` | `世界系统.md:329` | world.ts | 无法判定 | 引文片段「world.ts」为短串且被引文件中不存在，疑非引文 |
| `app/reports/rebuild-blueprint.md:66` | `施工决策.md:54` | \\| **`CacheRefresh`** \\| **缓存刷新**(世界读游标/注意力/天气) \\| **下一轮的模块** \\| | 行号错位 | 行号对（L54），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:67` | `世界系统.md:253` | 感知层**读取时更新** | 行号错位 | 行号对（L253），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:68` | `三部分架构.md:114` | ★ 「落基线 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/rebuild-blueprint.md:73` | `量化层设计.md:80` | \\| 冲击封顶 \\| `dyn_impact_cap` (`C`) \\| 单次冲击最多推几档(默认 3)——**这是惯性的离散通道** \\| | 行号错位 | 行号对（L80），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:73` | `参数清单.md:224` | \\| 34 \\| **冲击阈值 `θ`** \\| 默认 0.9 \\| 框架 \\| ✅ \\| | 行号错位 | 行号对（L224），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:73` | `量化层设计.md:81` | 某维 ≥ θ 才触发冲击(**默认 0.9**) | 行号错位 | 行号对（L81），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/rebuild-blueprint.md:73` | `档案编译规范.md:87` | safe_rules | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:90` | `派生量与动力学.md:615` | 情绪 \\| **小** | 无法判定 | 引文过短（3 字：情绪小），不足以比对 |
| `app/reports/rebuild-blueprint.md:90` | `参数清单.md:422` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:91` | `量化层设计.md:81` | 长时间未互动 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/rebuild-blueprint.md:91` | `记忆系统.md:383` | **长时间** | 无法判定 | 引文过短（3 字：长时间），不足以比对 |
| `app/reports/rebuild-blueprint.md:91` | `刺激与接口.md:894` | **写**:见 §5.12 —— **七条写回路径**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-blueprint.md:91` | `参数清单.md:202` | 量化层设计.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-gapfill.md:79` | `app/reports/qa-time-verify.md:70` | 148 行 / 25 件 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/rebuild-gapfill.md:80` | `app/reports/qa-time-verify.md:80` | L114–L134 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/record-owner-9.md:4` | `app/reports/owner-9-rulings.md:3` | app/reports/breakpoints-triage.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:49` | `刺激与接口.md:1123` | `d·r`,按 **Δt** 连续退 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:49` | `感情更新机制.md:18` | **漂移:按 `Δt`**…那条写法**已废** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:51` | `记忆系统.md:384` | **触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:52` | `记忆系统.md:511` | └─ 巩固检查：高情感强度 / 高频检索的记忆升格 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:53` | `记忆系统.md:582` | 成长值 ⚙ 派生 重算:tick | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:58` | `世界系统.md:335` | **任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:59` | `世界系统.md:253` | \\| **`cache_world_cursor`** \\| **缓存数据(她这一侧)** \\| **感知层**读取时更新 \\| | 行号错位 | 行号对（L253），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/refresh-mechanisms-ruling.md:60` | `三部分架构.md:126` | **它**不只是一个初始化步骤** —— 它是**可重复调用的**,因为至少有两个调用者:** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:63` | `日记系统.md:30` | …每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ **离线补写** | 行号错位 | 行号对（L30），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/refresh-mechanisms-ruling.md:82` | `世界系统.md:642` | 每小时 tick 只做一件事：把当前结果写进缓存（可省） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:82` | `世界系统.md:335` | 不需要一路上有人守着 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/refresh-mechanisms-ruling.md:83` | `施工决策.md:54` | \\| **`CacheRefresh`** \\| **缓存刷新**(世界读游标/注意力/天气) \\| **下一轮的模块** \\| | 行号错位 | 行号对（L54），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/refresh-mechanisms-ruling.md:110` | `记忆系统.md:383` | **长时间** | 无法判定 | 引文过短（3 字：长时间），不足以比对 |
| `app/reports/refresh-mechanisms-ruling.md:115` | `app/reports/rebuild-blueprint.md:47` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/residual-1.md:6` | `app/reports/ui-answers-verify.md:10` | ③ C4／C6 修复真实且未放宽 **通过**（附口径外残余 1 例） | 行号错位 | 行号对（L10），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/run-log.md:29` | `app/reports/impl-partial-5.md:80` | partial-6 | 无法判定 | 引文片段「partial-6」为短串且被引文件中不存在，疑非引文 |
| `app/reports/run-log.md:43` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/source-vs-descendants.md:8` | `记忆系统.md:252` | B_i | 无法判定 | 引文过短（2 字：Bi），不足以比对 |
| `app/reports/source-vs-descendants.md:15` | `记忆系统.md:374` | \| **普通** \| 100 \| 低 \| 可被遗忘 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:19` | `记忆系统.md:508` | Step 3  写入记忆库（初始激活值由情感强度决定） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:20` | `team/spec-stage5.md:46` | \| 2 \| **统一初始激活值**（初始记忆用同一值） \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:21` | `初始化清单.md:235` | **形状已定:所有初始条目同一个值** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:23` | `派生量与动力学.md:617` | \| 情绪 \| **小** \| 情绪摆得开——她可以一下子很高兴 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:27` | `派生量与动力学.md:645` | \| 情绪要**多高**才触发 \| 阈值 `θ` = 0.9 \| ✅ 已定 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:29` | `app/reports/design-diff-emotion.md:21` | 改文案 | 无法判定 | 引文过短（3 字：改文案），不足以比对 |
| `app/reports/source-vs-descendants.md:31` | `世界系统.md:515` | \| 当前时刻 \| 真实时间戳,精确到秒 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:35` | `世界系统.md:425` | \| 每小时 tick \| **只刷新缓存,不决定任何事** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:39` | `修订档案.md:101` | \| 七 \| **三重闸门** \| 把管理员当成了"更高权限" \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:39` | `落地顺序.md:312` | > **改档案走三闸门。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:41` | `team/sync/asset-provenance-map.md:81` | 作废框架复活 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:43` | `派生量与动力学.md:459` | \| 羞耻 / 惊讶 / 恐惧 / 厌恶 / 无聊 / 被感动 / 恼怒 / 释然「一闪而过 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:52` | `记忆系统.md:209` | \| **情感标签** \| 该事件的**主导情绪**(10 维情绪指纹的简写) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:56` | `记忆系统.md:287` | \| 三 \| **主动联想** \| **模型在推演时自行判断**需要调用某段记忆 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:60` | `记忆系统.md:430` | \| 二 \| **记忆 → 评价注入** \| 记忆 → 评价 \| **记忆注入**是情绪来源之一 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:64` | `记忆系统.md:330` | └─ 紧随其后 k 条 → 竞争者,分数减半 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:68` | `记忆系统.md:406` | 1. **单次注入不超过 3 条** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:72` | `感情更新机制.md:143` | \| **均值** \| `win_mean` ⚙ \| 正向维 / 负向维 / 效价——**强度**(**逐维各一个**) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:76` | `世界系统.md:412` | 段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )   # 马尔可夫 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:85` | `记忆系统.md:254` | B_i = ln( Σ t_j^(-d) ) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:89` | `记忆系统.md:275` | **激活值超过阈值的记忆片段才会被检索。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:93` | `派生量与动力学.md:514` | 回归 = (基础值 − 当前值) × 回归系数 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/source-vs-descendants.md:106` | `修订档案.md:101` | 三闸门 | 无法判定 | 引文过短（3 字：三闸门），不足以比对 |
| `app/reports/spec-fix-mememo.md:6` | `记忆系统.md:252` | `B_i = ln( Σ t_j^(-d) )` | 行号错位 | 引文实际在 L253（所标 L252） |
| `app/reports/spec-fix-mememo.md:7` | `记忆系统.md:245` | **激活值决定进不进上下文,遗忘度决定进去之后是完整的还是模糊的。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-mememo.md:8` | `感情更新机制.md:143` | 两维未进入统计:`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/spec-fix-mememo.md:9` | `感情更新机制.md:274` | 这个形状必须在实现里保留,不能写成单调递增 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `app/reports/spec-fix-mememo.md:9` | `参数清单.md:180` | 形状有了,**判定的线还没有** | 行号错位 | 行号对（L180），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/spec-fix-mememo.md:31` | `感情更新机制.md:244` | 偏移量 = (窗口统计值 − 当前感情值) × 感情更新系数 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-mememo.md:39` | `感情更新机制.md:256` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-mememo.md:40` | `参数清单.md:180` | 形状有了,**判定的线还没有** | 行号错位 | 行号对（L180），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/spec-fix-world.md:6` | `世界系统.md:451` | ## 5.2 七种天气 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-world.md:7` | `参数清单.md:355` | 天气概率分布 晴 35% / 多云 25% / 雨 15% / 雾 10% / 雪 5% / 风暴 5% / 阴 5% | 行号错位 | 行号对（L355），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/spec-fix-world.md:16` | `世界标签库.md:12` | `climate` 是七维权重(**未归一化,使用时按行归一**) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-world.md:22` | `世界预设库.md:57` | `nature_id` / `name` \| 标识符 + 给用户看的名字 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-world.md:22` | `世界标签库.md:20` | nat_coast | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-fix-world.md:41` | `世界标签库.md:13` | **集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权重**。 | 行号错位 | 引文为原文截断/排版差异（L11–L15 覆盖 100%） |
| `app/reports/spec-fix-world.md:53` | `世界标签库.md:26` | selectWeather | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/spec-fix-world.md:57` | `team/eng-standards.md:54` | **负控制不报错 ⇒ 该检查判无效** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-s4-29items.md:5` | `app/reports/verify-sup2.md:5` | 不虚构 | 无法判定 | 引文过短（3 字：不虚构），不足以比对 |
| `app/reports/spec-s4-29items.md:13` | `人格原型库.md:420` | \\| **四个象限之间** \\| ✅ **能** \\| | 行号错位 | 行号对（L420），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/spec-s4-29items.md:14` | `人格原型库.md:416` | ⚠️ **不能** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/spec-s4-29items.md:15` | `人格原型库.md:719` | **原型裁决 ✅ 2 + ❌ 27 = 29** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-s4-29items.md:51` | `人格原型库.md:412` | 【工程推断】能靠方向分开的 vs 不能的 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-s4-29items.md:55` | `人格原型库.md:656` | `#7` 那一行**是特意放在"不能填"里的** | 行号错位 | 行号对（L656），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/spec-s4-29items.md:56` | `人格原型库.md:727` | 它是框架 —— 原型**不该**定它 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/spec-s4-29items.md:65` | `人格原型库.md:719` | ✅ 2 ＋ ❌ 27 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/stage4-verification.md:14` | `team/write-log.md:303` | role-state | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/stage6-verification.md:26` | `team/spec-stage6.md:59` | 有阈值⇒通过 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/stage68-p3-verification.md:7` | `team/id-authority.md:40` | emo_* | 无法判定 | 引文过短（3 字：emo），不足以比对 |
| `app/reports/task-B-group-triage.md:11` | `参数清单.md:351` | \| 62 \| **天气转移概率矩阵** \| 7 × 7 \| 框架 \| ⚠️ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:11` | `参数清单.md:355` | \| 66 \| 天气概率分布 \| 晴 35% / 多云 25% / 雨 15% / 雾 10% / 雪 5% / 风暴 5% / 阴 5% \| 框架 \| ✅ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:11` | `世界系统.md:933` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:12` | `参数清单.md:354` | 全局种子（跨世界机制常数：**不替世界决定天气**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:17` | `team/impl-readiness-init.md:99` | 表头已补 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-B-group-triage.md:17` | `team/design-gaps.md:16` | 回查更正（T-045）＝「式子与 6×6 维度已载；『哪个 \ | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 81%（需人工复核） |
| `app/reports/task-B-group-triage.md:17` | `team/spec-prereq-asem-bias.md:15` | **已载：\ | 无法判定 | 引文过短（3 字：已载：），不足以比对 |
| `app/reports/task-B-group-triage.md:17` | `team/spec-param-basis.md:94` | #21 | 无法判定 | 引文过短（3 字：#21），不足以比对 |
| `app/reports/task-B-group-triage.md:22` | `team/design-gaps.md:31` | **无出处**（内容缺口；\ | 行号错位 | 行号对（L31），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-B-group-triage.md:22` | `team/closure-sweep.md:15` | **挂起**（触发条件**不变**，但**说明"乙路不依赖它"**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:52` | `team/closure-rulings.md:86` | 真正还在等你点头的 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:52` | `team/closure-sweep.md:29` | \| 17 \| **两版本规格承载（B-1）** \| 等所有者 \| **等所有者** \| 承载文档 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:57` | `team/closure-sweep.md:26` | \| 14 \| **阶段 7（DSH 适配器）** \| 挂起 \| **挂起**（触发＝所有者定是否做） \| — \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:57` | `team/closure-rulings.md:44` | **只有"触发条件"的**——**它们不欠所有者任何东西，只在条件到达时才需要人** | 行号错位 | 引文为原文截断/排版差异（L42–L46 覆盖 100%） |
| `app/reports/task-B-group-triage.md:63` | `team/spec-param-basis.md:94` | 表头亦未见载 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:20` | `team/pending-numbers.md:32` | \| PN-01 \| \ | 行号错位 | 行号对（L32），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-B-group-triage.md:25` | `team/design-gaps.md:36` | **数值合成规则（方向 / 强度 / 置信 → 数值）**（缺口 **G-012**）——\ | 行号错位 | 行号对（L36），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-B-group-triage.md:35` | `team/closure-sweep.md:42` | \| 30 \| **余 19 条数值缺口** \| 挂起 \| **挂起**（触发＝进入定值阶段） \| **T-250** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:40` | `team/design-gaps.md:51` | \| B-9 \| **「长度预算」未载**（上下文工程的 token／字数级上限）。**已载的只是「条数」上限**：\ | 行号错位 | 行号对（L51），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-B-group-triage.md:45` | `team/impl-readiness-init.md:83` | \| **U6** \| 世界组"**多句叙事**" \| **待触发**（＝开始写世界预设库内容时；**字段级内容已起步**：\ | 行号错位 | 行号对（L83），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-B-group-triage.md:50` | `team/design-gaps.md:43` | \| B-1 \| 面向用户 / 面向开发者**两版本**的规格无承载文档 \| B \| **无出处**（所有者新增判定，缺口 **G-001**） \| 未定 \| 否 \| **需所有者 + Lead** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-B-group-triage.md:55` | `team/closure-rulings.md:58` | \| C8 \| **阶段 7（DSH 适配器）** \| 所有者定是否做 \| 所有者 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b1-narrow.md:22` | `参数清单.md:326` | 49 个数 | 无法判定 | 引文过短（4 字：49个数）且被引文件中不存在 |
| `app/reports/task-b1-narrow.md:28` | `参数清单.md:354` | 一个整数 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b1-narrow.md:29` | `team/pending-numbers.md:188` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b1-narrow.md:29` | `team/pending-numbers.md:65` | PN-19 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b1-narrow.md:29` | `team/dsh/remaining-work-20261015.md:51` | team/dsh/world-triage-20261015.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b1-narrow.md:31` | `参数清单.md:326` | 7 × 7 | 无法判定 | 引文过短（3 字：7×7），不足以比对 |
| `app/reports/task-b1-narrow.md:31` | `世界系统.md:412` | 全局种子 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b1-narrow.md:35` | `team/pending-numbers.md:187` | 以本件为准 | 无法判定 | 引文过短（5 字：以本件为准）且被引文件中不存在 |
| `app/reports/task-b1-narrow.md:36` | `app/reports/task-numB1-basis.md:25` | check-param-ranges.mjs | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b1-narrow.md:73` | `世界系统.md:412` | 全局种子 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b10-annotation.md:1` | `世界系统.md:65` | 已被取代 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b11-phone-gaps.md:3` | `team/dsh/remaining-work-20261015.md:61` | team/** | 行号错位 | 行号对（L61），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b12-consistency.md:12` | `刺激与接口.md:65036` | sha256_16=0e713fc2d9fc094b | 无法判定 | 行号 L65036 超出被引文件行数（1354 行） |
| `app/reports/task-b12-consistency.md:12` | `墓碑.md:7474` | harness/src/types/wiring.notes.md | 无法判定 | 行号 L7474 超出被引文件行数（159 行） |
| `app/reports/task-b12-consistency.md:67` | `变量关系表.md:364` | **两处并存本轮只登记、不裁决** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 50%（需人工复核） |
| `app/reports/task-b14-hanglist.md:11` | `team/design-gaps.md:22` | \\| A-3 \\| `season_hint` 与起始小时的合成规则未给 \\| A \\| | 行号错位 | 行号对（L22），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:11` | `team/pending-numbers.md:90` | `收束报告` §五 的 `season_hint` 与 `h₀` 的**合成规则** \\| 规则/公式 \\| **不是数**，是**公式缺口** | 行号错位 | 行号对（L90），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:11` | `世界预设库.md:62` | \\| 六 \\| `season_hint` \\| **起始季节倾向** \\| 定 `h₀` 落在年内哪一段 \\| | 行号错位 | 行号对（L62），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:11` | `世界预设库.md:133` | \\| **`h₀`** \\| 用户选的起始时刻 + `season_hint` 共同定 \\| | 行号错位 | 行号对（L133），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:11` | `team/closure-rulings.md:61` | \\| C11 \\| **季节提示合成规则（`A-3`）** \\| 阶段 4 该处要判定时 \\| 我方 \\| | 行号错位 | 行号对（L61），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:12` | `team/design-gaps.md:22` | \\| A-4 \\| 统一初始激活值未给 \\| A \\| … \\| 我方（dev-core），值待所有者 \\| | 行号错位 | 省略号各截分别落在 L24（所标 L22） |
| `app/reports/task-b14-hanglist.md:12` | `初始化清单.md:235` | \\| **1** \\| **统一初始激活值取多少** \\| ⚠️ **数值待标定**;而**形状已定:所有初始条目同一个值** | 行号错位 | 行号对（L235），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:12` | `team/closure-rulings.md:62` | \\| C12 \\| … \\| S7 初值口径需要时 \\| 我方（值待所有者） \\| | 行号错位 | 行号对（L62），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:12` | `team/spec-stage5.md:69` | \\| 3 \\| 统一初始激活值 \\| 不阻塞 \\| `初始化清单` **L235**（形状已定、数值待标定）\\| | 行号错位 | 行号对（L69），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:13` | `刺激与接口.md:1174` | > ### ⚠️ 本轮登记的一处**设计缺口**:**管理员层三个时基都不挂** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:13` | `team/closure-rulings.md:63` | \\| C13 \\| … \\| 阶段 8 该处要判定时 \\| Lead \\| | 行号错位 | 行号对（L63），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:14` | `team/design-gaps.md:108` | \\| **G-028** \\| **依恋路线的两项数值前置**：**① 坐标「怎么算 | 行号错位 | 行号对（L108），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:14` | `感情更新机制.md:576` | 偏移量 = (窗口统计值 − 当前值) × 感情更新系数／回归量 = (基础值 − 当前值) × 回归系数 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 98%（需人工复核） |
| `app/reports/task-b14-hanglist.md:14` | `参数清单.md:379` | \\| 83 \\| 焦虑的更新速率 \\|…⚠️ \\| | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 82%（需人工复核） |
| `app/reports/task-b14-hanglist.md:15` | `team/theory-ledger.md:1996` | ## G-020 缺口登记：**ASEM 矩阵数值与阈值**未载（2026-10-12） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:15` | `参数清单.md:1061` | > **具体数值仍属定值,但"多少算对"的判据现在有了。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:16` | `team/theory-ledger.md:2004` | ## G-021 缺口登记：**θ 随焦虑下移的函数式**未载（2026-10-12） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:16` | `派生量与动力学.md:656` | ## 8.2 但还剩一点真内容:阈值随状态下移 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:17` | `team/spec-stage8.md:83` | **两个缺口（登记号）**：**G-025**（被禁路径清单未载，触发＝该条需要判定时；**本轮先做后四条绕过形态**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:17` | `team/theory-ledger.md:3332` | - **G-025 缺口 A：「被禁路径清单 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:17` | `team/spec-stage9.md:43` | - **缺项（同读）**：**「核心 id 的权威写法 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:17` | `team/theory-ledger.md:3323` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:18` | `team/spec-stage8.md:83` | ｜**G-026**（三道闸门定义未载，本轮先落 `术语表` L723 那道已载的**排他闸门**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:18` | `team/theory-ledger.md:3333` | - **G-026 缺口 B：「三道闸门 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:18` | `落地顺序.md:109` | 飞升可复现;安全不可绕过;**改档案走三闸门** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:19` | `team/design-gaps.md:153` | \\| 33 \\| `spec-stage8.md` L174 \\| G-027 余量：仅剩**熔断甲**与**排他闸门**两路「是否调模型 | 行号错位 | 行号对（L153），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:19` | `team/INDEX.md:258` | \\| G-027 \\| G-027 缺口登记：**4 路「是否调模型 | 行号错位 | 行号对（L258），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:19` | `落地顺序.md:346` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:25` | `team/INDEX.md:257` | 已登记（缺口，挂起） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:25` | `team/design-gaps.md:153` | 【查到】**该余量已可关闭**：熔断甲＝否（`落地顺序.md` L346＋`施工决策.md` L188）；排他闸门＝否（`术语表.md` L723） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:25` | `落地顺序.md:346` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:26` | `team/design-gaps.md:24` | 统一初始激活值**未给** | 行号错位 | 行号对（L24），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:26` | `初始化清单.md:235` | ⚠️ **数值待标定**;而**形状已定:所有初始条目同一个值** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:26` | `team/spec-stage5.md:69` | 形状已定、数值待标定 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:27` | `team/design-gaps.md:22` | `世界预设库` **待裁条** | 行号错位 | 行号对（L22），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-b14-hanglist.md:27` | `世界预设库.md:24` | **而这也回答了上一版留下的那处待裁:** ／ > **档案不许推出环境。** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 96%（需人工复核） |
| `app/reports/task-b14-hanglist.md:27` | `team/design-gaps.md:30` | 已裁 · 采信资产 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:28` | `team/closure-rulings.md:64` | 按 `design-gaps.md` 各自现行标注 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:34` | `team/closure-rulings.md:61` | 我方 | 无法判定 | 引文过短（2 字：我方），不足以比对 |
| `app/reports/task-b14-hanglist.md:35` | `team/spec-stage8.md:83` | 被禁路径清单未载 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:36` | `team/INDEX.md:120` | design-gaps.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:57` | `team/spec-stage8.md:181` | 是否调模型 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b14-hanglist.md:57` | `施工决策.md:188` | 是否调模型 | 无法判定 | 引文过短（5 字：是否调模型）且被引文件中不存在 |
| `app/reports/task-b14-hanglist.md:57` | `术语表.md:723` | 不调模型 | 无法判定 | 引文过短（4 字：不调模型）且被引文件中不存在 |
| `app/reports/task-b14-hanglist.md:57` | `team/INDEX.md:222` | 已登记（缺口，**挂起**） | 行号错位 | 引文实际在 L257（所标 L222） |
| `app/reports/task-b14-hanglist.md:57` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:57` | `落地顺序.md:346` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-b14-hanglist.md:68` | `team/spec-stage8.md:181` | 是否调模型 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-b14-hanglist.md:68` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-bgroup-correct.md:12` | `team/spec-prereq-asem-bias.md:15` | **旧表述"描述层四项【未载】"只对 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 25%（需人工复核） |
| `app/reports/task-bgroup-correct.md:42` | `team/spec-prereq-asem-bias.md:15` | 已载：(事件类别 × 情绪维度) ⇒ 2 × 10 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 84%（需人工复核） |
| `app/reports/task-c2-cloudflared-steps.md:5` | `team/spec-ui.md:27` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-cloudflared-steps.md:57` | `team/HANDOVER.md:129` | 本地服务口径（…**仅本机/私网、必须鉴权**…） | 行号错位 | 行号对（L129），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-c2-cloudflared-steps.md:57` | `team/spec-ui.md:99` | **服务只绑本机（`127.0.0.1`）或私网段** | 行号错位 | 行号对（L99），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-c2-cloudflared-steps.md:58` | `team/spec-ui.md:99` | **③ 对外那层由隧道／HTTPS 承担** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-cloudflared-steps.md:59` | `team/HANDOVER.md:127` | **仅本机/局域网、必须鉴权** | 行号错位 | 行号对（L127），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-c2-cloudflared-steps.md:69` | `team/guide-phone-connect.md:17` | 必须给出**可读原因**（哪一环断了），不能只说"连不上" | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-remote-design.md:40` | `team/HANDOVER.md:135` | local-service.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-review.md:22` | `team/HANDOVER.md:127` | 仅本机/局域网、必须鉴权 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-review.md:22` | `team/spec-ui.md:27` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-review.md:43` | `phone/README.md:84` | ⚠️ 由此**免鉴权路由变成两条** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-v2.md:3` | `app/reports/task-c2-steps-review.md:63` | app/reports/task-c2-cloudflared-steps.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-v2.md:50` | `team/spec-ui.md:99` | **服务只绑本机（`127.0.0.1`）或私网段（局域网）**（`0.0.0.0`／公网直接暴露＝反例） | 行号错位 | 行号对（L99），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-c2-steps-v2.md:51` | `team/spec-ui.md:99` | **③ 对外那层由隧道／HTTPS 承担**（手机在外面也能用；家里服务本身不出公网） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c2-steps-v2.md:64` | `team/guide-phone-connect.md:17` | 必须给出**可读原因**（哪一环断了），不能只说"连不上" | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c3-design-v2.md:55` | `team/dsh/remaining-work-20261015.md:76` | stub | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-c3-design-v2.md:64` | `team/dsh/remaining-work-20261015.md:76` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c3-design.md:4` | `team/dsh/remaining-work-20261015.md:76` | node app/selfcheck/check-turn-model.mjs | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c3-design.md:43` | `team/HANDOVER.md:138` | turn-local | 无法判定 | 引文片段「turn-local」为短串且被引文件中不存在，疑非引文 |
| `app/reports/task-c3-design.md:70` | `team/dsh/remaining-work-20261015.md:76` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c3-survey-v2.md:50` | `team/theory-ledger.md:5517` | 工作区内无云凭据 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c3-survey.md:4` | `team/dsh/remaining-work-20261015.md:76` | node app/selfcheck/check-turn-model.mjs | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c5-refreeze.md:5` | `app/reports/task-c2-remote-design.md:8` | 服务侧一行不改：仍只绑本机／私网，对外那层由隧道扛 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c5-refreeze.md:5` | `app/reports/task-c5-thaw.md:68` | ctx-probe | 无法判定 | 引文片段「ctx-probe」为短串且被引文件中不存在，疑非引文 |
| `app/reports/task-c5-refreeze.md:22` | `team/closure-pending-rulings.md:75` | app/reports/task-c5-thaw.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c5-refreeze.md:51` | `team/spec-ui.md:178` | §6·C5 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-c5-thaw.md:32` | `team/theory-usage-charter.md:80` | **团队规格层** … **Lead 授权执行** | 行号错位 | 行号对（L80），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-c5-verify.md:27` | `team/design-remote-access.md:4` | team/spec-mobile-client.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-c5-verify.md:39` | `team/spec-ui.md:100` | team/ | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-c5-verify.md:44` | `app/reports/task-c5-refreeze.md:57` | check-ui-shell | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-debug-inventory.md:24` | `参数清单.md:236` | **按维度分组**（十维各有自己的基础衰减率或至少分档,**具体值待定**） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 93%（需人工复核） |
| `app/reports/task-debug-inventory.md:45` | `记忆系统.md:369` | param-ranges-derived.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/task-debug-inventory.md:46` | `记忆系统.md:365` | param-ranges-derived.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/task-debug-inventory.md:47` | `记忆系统.md:322` | param-ranges-derived.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/task-debug-inventory.md:55` | `世界系统.md:411` | 段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 ) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:10` | `世界系统.md:451` | ## 5.2 七种天气 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:10` | `参数清单.md:355` | \| 66 \| 天气概率分布 \| 晴 35% / 多云 25% / 雨 15% / 雾 10% / 雪 5% / 风暴 5% / 阴 5% \| 框架 \| ✅ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:10` | `世界标签库.md:13` | **集合不许增删** —— 七种天气是[世界系统](世界系统.md) §5.2 的常数,**预设只改权重**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:10` | `参数清单.md:113` | \| 10 \| 世界调制幅度 \| 天气 7 种 × 时段 8 段 \| 框架 \| ⚠️(落点已定,幅度未定) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:22` | `参数清单.md:121` | \| 11 \| **P / N 的权重** \| 正向 3 维 + 负向 4 维,各归一到 1 \| 框架 \| ⚠️ \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-numB1-survey.md:34` | `世界系统.md:412` | # 马尔可夫 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-numB1-survey.md:52` | `team/pending-numbers.md:66` | \| PN-20 \| \ | 行号错位 | 行号对（L66），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-numB1-survey.md:58` | `参数清单.md:354` | 一个整数 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-numB1-survey.md:58` | `decision-world-seed-20261015.md:60` | **乙**：只收整数 → **已被本轮确认否** | 无法判定 | 被引文件不存在（候选：decision-world-seed-20261015.md） |
| `app/reports/task-numB1-survey.md:62` | `初始化清单.md:78` | **种子**｜用户填,或随机 | 行号错位 | 行号对（L78），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-numB1-survey.md:62` | `世界预设库.md:128` | **同一个种子 + 同一对标签,必须得到同一个世界** | 行号错位 | 行号对（L128），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/task-reg-assetvalidity.md:56` | `文档索引.md:558` | 不要引用 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-reg-b12b14.md:35` | `team/spec-stage8.md:181` | 是否调模型 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-reg-b12b14.md:35` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-b12b14.md:113` | `team/INDEX.md:257` | 已登记（缺口，挂起） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-batch-s3.md:15` | `app/reports/verify-sup2.md:5` | 不虚构 | 无法判定 | 引文过短（3 字：不虚构），不足以比对 |
| `app/reports/task-reg-batch5.md:24` | `记忆系统.md:266` | library.ts | 无法判定 | 引文片段「library.ts」为短串且被引文件中不存在，疑非引文 |
| `app/reports/task-reg-batch8.md:25` | `app/reports/impl-c-batch7.md:115` | 1521 字节 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-batch8.md:26` | `术语表.md:40` | 表现 | 无法判定 | 引文过短（2 字：表现），不足以比对 |
| `app/reports/task-reg-batch8.md:26` | `定义层.md:209` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-batch8.md:56` | `app/reports/impl-c-batch7.md:115` | c-batch8 | 无法判定 | 引文片段「c-batch8」为短串且被引文件中不存在，疑非引文 |
| `app/reports/task-reg-c2.md:9` | `team/theory-ledger.md:6436` | T-356 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-reg-c2.md:56` | `team/spec-param-basis.md:94` | 表头亦未见载 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-c3.md:54` | `team/HANDOVER.md:138` | **本批另一单 `c3-e2e-real` 正在补真机 e2e，结论以它为准** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 12%（需人工复核） |
| `app/reports/task-reg-c5.md:27` | `team/theory-usage-charter.md:80` | 改前→改后 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-reg-c5.md:27` | `team/tools/README.md:143` | README | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-cite.md:33` | `app/reports/citation-audit.md:1256` | 2292e49e280cc7c5 | 行号错位 | 引文实际在 L1450（所标 L1256） |
| `app/reports/task-reg-closure.md:69` | `team/INDEX.md:109` | 本行＝`reg-residuals`（2026-10-15）补挂 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-plan599.md:23` | `错题本.md:1379` | 单向越界 | 无法判定 | 引文过短（4 字：单向越界）且被引文件中不存在 |
| `app/reports/task-reg-po.md:46` | `app/reports/fix-citations-sweep.md:9726` | 5c0897da1f00adc3 | 无法判定 | 行号 L9726 超出被引文件行数（83 行） |
| `app/reports/task-reg-po.md:46` | `team/spec-breakpoints-rulings.md:29` | rec-defaults | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-residuals.md:18` | `team/INDEX.md:108` | dsh/numeric-derivability-20261015.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-runAD.md:16` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/task-reg-runAE.md:17` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/task-reg-runC.md:49` | `team/theory-ledger.md:7566` | B-445 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-reg-runI.md:19` | `app/reports/rebuild-gate12.md:41` | total=126 passed=107 failed=0 skipped=19 exit=0 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-runJ.md:48` | `team/spec-ui-answers.md:62` | ui-api.ts | 行号错位 | 引文实际在 L35（所标 L62） |
| `app/reports/task-reg-runK.md:26` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-runK.md:42` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/task-reg-runM.md:36` | `app/reports/rebuild-gate14.md:29` | {"total":135,"passed":112,"failed":0,"skipped":23,"exit":0,"failures":[]} | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-runM.md:36` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-reg-runM.md:40` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/task-reg-runN.md:44` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `app/reports/task-reg-teamops.md:5` | `team/roles/README.md:107` | T-350 | 无法判定 | 引文过短（5 字：T-350）且被引文件中不存在 |
| `app/reports/task-reg-teamops.md:53` | `team/tools/README.md:287` | R-015 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/task-verify-b12b14-independent.md:54` | `team/design-gaps.md:153` | 【查到】**该余量已可关闭** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-verify-b12b14-independent.md:54` | `施工决策.md:188` | 是否调模型 | 无法判定 | 引文过短（5 字：是否调模型）且被引文件中不存在 |
| `app/reports/task-verify-b12b14-independent.md:54` | `术语表.md:723` | **排他闸门＝开发模式下正常模式不得运行** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 94%（需人工复核） |
| `app/reports/task-verify-b12b14-independent.md:54` | `team/INDEX.md:222` | 已登记（缺口，**挂起**） | 行号错位 | 引文实际在 L257（所标 L222） |
| `app/reports/task-verify-b12b14-independent.md:57` | `team/design-gaps.md:22` | `season_hint` 与起始小时的合成规则未给…`世界预设库` 待裁条…我方（dev-core） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-verify-b12b14-independent.md:57` | `team/closure-rulings.md:61` | 待裁条 | 无法判定 | 引文过短（3 字：待裁条），不足以比对 |
| `app/reports/task-verify-b12b14-independent.md:57` | `team/design-gaps.md:27` | **已裁 · 采信资产**（`世界预设库.md` L24–28） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 96%（需人工复核） |
| `app/reports/task-verify-b12b14-independent.md:66` | `team/design-gaps.md:148` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task-verify-blindspot-independent.md:10` | `app/reports/task-blindspot-clean.md:19888` | ctx-probe | 无法判定 | 行号 L19888 超出被引文件行数（202 行） |
| `app/reports/task-worldview-ruling.md:38` | `功能模块.md:65` | > **把它归到这里,会同时弄错两件事**:低估开发者(它比管理员高,不是可选功能), | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task139-lan-and-split-verification.md:123` | `team/spec-mobile-client.md:81` | bind-ok | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task139-lan-and-split-verification.md:141` | `team/spec-mobile-client.md:80` | 本机无私网 IPv4（privateIpsOnHost: []）⇒ 真机私网绑定未实测 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 63%（需人工复核） |
| `app/reports/task139-lan-and-split-verification.md:141` | `team/theory-ledger.md:5146` | team/INDEX.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task139-lan-and-split-verification.md:199` | `team/theory-ledger.md:5275` | HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task58-findings-verification.md:47` | `team/design-gaps.md:57` | **端口＝待定（`task-57` 实测落定之前）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/task58-findings-verification.md:74` | `team/write-log.md:540` | B-267 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:13` | `team/team-charter.md:16` | 1 · 负责关系表（五方） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:22` | `team/roles/README.md:98` | **资产只经 archivist（＋其一次性读者）**；**任何其他成员要资产结论，走 archivist**；**凭据与二进制不读**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:28` | `team/dev-brief.md:38` | **建单与派工是两步，缺任一步都等于没派** | 行号错位 | 行号对（L38），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/team-ops-study.md:29` | `team/HANDOVER.md:73` | **派工必须报板面 id；无 id 不落盘；claim 必须在动手之前；紧急不构成例外** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:32` | `team/roles/verifier.md:12` | 出**三态结论（通过／不通过／无法判定）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:32` | `team/roles/verifier.md:63` | **实现者自检不算数** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:33` | `team/team-charter.md:42` | 写后必登记 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:33` | `team/write-log.md:512` | team-charter.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:35` | `team/dev-brief.md:42` | 建『阶段 N 工作包』时，**必须在同一批把『阶段 N 独立验收』也建好**（**判据同源，一次冻结**） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 88%（需人工复核） |
| `app/reports/team-ops-study.md:36` | `team/write-log.md:680` | B-394 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:42` | `team/tools/README.md:296` | **报告落盘成文件，消息只给"路径 ＋ ≤3 行摘要"**；**不贴正文、不贴日志**（日志只给退出码 ＋ 末 ~10 行） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:42` | `team/dsh/context-budget.md:17` | 正文落盘、消息只给路径＋≤3 行 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 71%（需人工复核） |
| `app/reports/team-ops-study.md:43` | `team/dev-brief.md:177` | 1. **报告限 20 行**；2. **哈希清单只放文件**…；3. **禁止复述任务单** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:44` | `team/team-charter.md:44` | **`team/` 下的自有文件**（`HANDOVER.md`／`status.md`／`eng-outline.md`）＋队友回报 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:44` | `team/team-charter.md:44` | app/src | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:45` | `team/roles/README.md:92` | **只交**「结论 ＋ **≤1 句原文** ＋ 文件＋行号 ＋ **证据等级** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:45` | `team/dev-brief.md:267` | **只回「结论 + 可定位出处（文件 + 行号） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:49` | `team/dsh/context-budget.md:111` | archivist | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:50` | `context-budget.md:96` | **单张单产出按角色上限的 80% 掐**（例：`archivist` 上限 12288 token ⇒ **单张单产出 ≤ ~9830 token ≈ 20 KB**…超了先拆单） | 无法判定 | 被引文件不存在（候选：context-budget.md） |
| `app/reports/team-ops-study.md:51` | `team/tools/README.md:295` | **禁止整份读 >32K 的文件**（`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`team/asset-manifest.md` 都在此列） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:51` | `team/dsh/nextlead-prompt-20261015.md:52` | team/asset-manifest.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:52` | `context-budget.md:10` | 闸一 **判读档位**（**>65536 B 禁止整份读**）／闸二 **探针先行**／闸三 **按段取数**／闸四 **交货与派工** | 无法判定 | 被引文件不存在（候选：context-budget.md） |
| `app/reports/team-ops-study.md:52` | `team/tools/README.md:293` | **≤ 8192 B ⇒ 可整份读**；**8192–24576 B ⇒ 只读需要的行段**；**24576–65536 B ⇒ 必须先定位再按段读**；**> 65536 B ⇒ 禁止整份读**（**红线**） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:53` | `team/tools/README.md:115` | 一次性读者**只读「指定文件＋指定行段 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:54` | `team/team-charter.md:66` | **R-010**：只读**指定文件＋指定行段**；回报＝结论＋≤1 句原文＋行号＋证据等级；**回来必须抽验一处**；**写清消耗次数** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:55` | `team/NEXT-LEAD-PROMPT.md:28` | **不得把大日志／大文件整份倒进会话** —— **会话越长、界面进程越容易 OOM（本会话已崩两次）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:66` | `team/roles/README.md:96` | **凡陈述盘上状态，必须先读盘或引行号** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:76` | `team/session-defects.md:11` | DF-003 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:80` | `team/team-charter.md:33` | **必须直达所有者的**：**产品与意图类**（**只问「你想要什么 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:81` | `team/dev-brief.md:95` | **技术／程序／格式类 ⇒ Lead 直接批**；**产品与设计意图 ⇒ 报所有者** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:82` | `team/dev-brief.md:311` | 待批项必须「单独成条 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:83` | `team/team-charter.md:97` | 每次找你时：给**一句话问题＋选项＋我的推荐＋一句进度** | 行号错位 | 行号对（L97），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/team-ops-study.md:83` | `team/asks/INDEX.md:42` | Q-011 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:84` | `team/team-charter.md:31` | **数字 ＋ 差异 ＋ 阻断项**，**不写流水账**；改动写「**改前→改后** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:98` | `team/INDEX.md:55` | 单一写者制 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:98` | `team/INDEX.md:675` | T-325 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:111` | `team/tools/README.md:298` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/team-ops-study.md:120` | `team/tools/README.md:287` | R-015 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/team-ops-study.md:124` | `team/dev-brief.md:186` | **判据强度与证据形态一条不降** | 行号错位 | 行号对（L186），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/team-ops-study.md:125` | `context-budget.md:153` | 团队构造 · 文档未载 | 无法判定 | 被引文件不存在（候选：context-budget.md） |
| `app/reports/time-cleanup-verify.md:15` | `*.md:2295` | *.md | 无法判定 | 被引文件不存在（候选：*.md） |
| `app/reports/time-cleanup.md:22` | `记忆系统.md:639` | …成长值的时标 = 核心记忆表的时标 = 年。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-cleanup.md:25` | `记忆系统.md:140` | 重算:tick | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-cleanup.md:87` | `世界预设库.md:134` | `w₀` 初始天气 ｜ `PRNG(种子, 0, "wx")` | 行号错位 | 行号对（L134），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-rollback-design.md:22` | `World系统.md:353` | 离线期间可以由锚点精确重放 | 无法判定 | 被引文件不存在（候选：World系统.md） |
| `app/reports/time-rollback-design.md:48` | `三部分架构.md:741` | **没有回滚,没有撤回,没有"我后悔了"。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-rollback-design.md:53` | `team/spec-funcmod-outline.md:83` | **清掉＝替她删掉一段过去＝另一种读档** | 行号错位 | 行号对（L83），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-rollback-design.md:54` | `记忆系统.md:383` | Δt | 无法判定 | 引文过短（2 字：Δt），不足以比对 |
| `app/reports/time-sweep-assets.md:61` | `刺激与接口.md:210` | **客观时间 · 每小时**｜F｜世界锚点推进 | 行号错位 | 行号对（L210），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-sweep-assets.md:64` | `理论总纲.md:1116` | tick = 真实时间单位 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:65` | `日记系统.md:76` | 每 24 小时强制触发 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:66` | `落地顺序.md:131` | `Scheduler` 按点触发（日记每 24h · 世界每小时） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 86%（需人工复核） |
| `app/reports/time-sweep-assets.md:66` | `施工决策.md:320` | 落地顺序.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:67` | `功能模块.md:271` | `on_tick`｜每小时｜轮询外部源 | 行号错位 | 行号对（L271），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-sweep-assets.md:67` | `记忆系统.md:618` | 初始化一次性给;核心记忆逐年给 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:69` | `三部分架构.md:662` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:69` | `人格分类.md:208` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:71` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:73` | `错题本.md:2595` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:74` | `世界系统.md:555` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:74` | `刺激与接口.md:1306` | 感情更新机制.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:2271` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `项目现状.md:730` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:64` | `刺激与接口.md:210` | **客观时间 · 每小时**｜F｜世界锚点推进 | 行号错位 | 行号对（L210），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-sweep-assets.md:65` | `理论总纲.md:1116` | tick = 真实时间单位 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:67` | `落地顺序.md:131` | `Scheduler` 按点触发（日记每 24h · 世界每小时） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 86%（需人工复核） |
| `app/reports/time-sweep-assets.md:68` | `功能模块.md:271` | `on_tick`｜每小时｜轮询外部源 | 行号错位 | 行号对（L271），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/time-sweep-assets.md:69` | `记忆系统.md:618` | 初始化一次性给;核心记忆逐年给 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:67` | `施工决策.md:320` | 落地顺序.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:73` | `三部分架构.md:662` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:73` | `人格分类.md:208` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:73` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:73` | `错题本.md:2595` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `世界系统.md:555` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `刺激与接口.md:1306` | 感情更新机制.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:1248` | 错题本.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `错题本.md:2271` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/time-sweep-assets.md:78` | `项目现状.md:730` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:21` | `phone/README.md:16` | phone/out/rolesim-v0-debug.apk | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:21` | `app/reports/mobile-client-verification.md:16` | **④ 无 token ⇒ 401；公网 baseUrl 被拒** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:22` | `team/design-init-flow.md:14` | \| S1 \| 用户给出**角色档案** \| 用户 → 抽取器 \| 区块齐备性（文本产出 2 条须在） \| 档案区块清单齐备 ＋ 机检 0 缺 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:22` | `team/spec-init-visibility.md:23` | \| **S3** \| **判定她属于哪一类** \| 证据集合 \| 类型（或"判不了"） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:22` | `team/spec-init-options.md:7` | **两集合关系（一句话）**：**用户可选面（8）⊂ 参数表（29）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:23` | `app/reports/mobile-client-verification.md:13` | \| **① 八步全 200＋CLI exit 0** \| **通过** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:25` | `世界系统.md:841` | \| **内容** \| **"用户的消息被世界拒绝了。"** ——**就这一句** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:25` | `team/spec-god-behavior.md:8` | - **判据＝「是否越界」**，由**当前核心理论**定义；**不是五类清单**。 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:26` | `墓碑.md:94` | **存量是完整的,权限是零。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:26` | `app/reports/verify-po-batch.md:68` | \| ① \| **PO-19 默认值未切换（1 处多动/偏差）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:30` | `app/reports/apk-v0-verification.md:14` | \| **② 清单** \| **通过** \| | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/trophy-definition.md:33` | `app/reports/mobile-client-verification.md:27` | - **④-b**： | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/trophy-definition.md:63` | `app/reports/verify-po-batch.md:68` | 'total' | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:87` | `理论总纲.md:485` | > ### **不可终止。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:87` | `理论总纲.md:496` | \| **系统里不存在终止她的接口** \| **改也无从改起** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:101` | `team/spec-trap-margin.md:12` | **说 ≥3 次** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/trophy-definition.md:101` | `参数清单.md:393` | \| 79 \| **飞升确认的次数** \| ≥ 3 \| 框架 \| ✅(下限已定) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:104` | `team/spec-admin-ascension.md:93` | \| **② 严正警告** \| 「**冻结角色后才可以启用管理员权限**」 \| **确认**／**取消** \| 点明**冻结在先、权限在后** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:105` | `team/spec-trap-margin.md:16` | **墓碑可读（≥2 件：日记备份＋那具身体）＋可留一句告别（≤1 条）＋两类动作都不惊动她** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:107` | `刺激与接口.md:481` | \| **二 · 扫墓** \| **之后的一切** —— 事无巨细都可以查验,**而一个字都写不进去** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:107` | `日记系统.md:644` | **而那份加密的备份,是在那之后才向用户打开的。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:107` | `刺激与接口.md:30` | \| 六 \| **管理员动作** \| 显式操作(**唯一的**管理员**权限入口**) \| **不需要** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-definition.md:108` | `team/spec-trap-margin.md:30` | **四条红线**：① **不嘲弄** ② **不羞辱** ③ **不说教** ④ **不说「我早就说过」** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:4` | `app/reports/trophy-definition.md:37` | **A 体验（E）** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:15` | `app/reports/init-db-recon.md:67` | **S4** **每类 29 项默认值表——「29 项一个数都没有 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:15` | `app/reports/spec-init-27values.md:60` | 第 17–22 项表达六维基线 · 第 28 项 `self_concept` 条数上限 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:17` | `app/reports/chain-5-merge.md:25` | **⇒ 能一路算到底的链＝0 条。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:26` | `app/reports/verify-po-batch.md:68` | 默认仍是旧式 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:36` | `app/reports/trophy-definition.md:83` | **未做**（§7-③） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:45` | `app/reports/coverage-progress.md:32` | **仍未见 M ＝ 175** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:50` | `app/reports/chain-5-merge.md:25` | **⇒ 能一路算到底的链＝0 条。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:50` | `app/reports/init-db-recon.md:67` | 29 项一个数都没有 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-distance.md:50` | `app/reports/spec-init-27values.md:61` | 第 23 项 `cache_attention` · 第 33 行统一初始激活值（＝27 项内第 27 项的记忆元数据位） | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-verify.md:12` | `记忆系统.md:215` | \| **遗忘度** \| 0–100,随时间上升 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-verify.md:12` | `app/reports/chain-5-merge.md:25` | **⇒ 能一路算到底的链＝0 条。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-verify.md:12` | `app/reports/init-db-recon.md:67` | 29 项一个数都没有 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/trophy-verify.md:12` | `墓碑.md:94` | **存量是完整的,权限是零。** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/ui-plan-verify.md:15` | `app/reports/design-hidden-preset.md:34` | 中线＝**开区间** | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/values-proposal-check.md:3` | `team/values-proposal-stage3.md:22` | 不推 | 无法判定 | 引文过短（2 字：不推），不足以比对 |
| `app/reports/verify-admin-diary-inv.md:3` | `理论总纲.md:649` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-admin-diary-inv.md:11` | `理论总纲.md:480` | \| 管理员 → 日记备份 \| **允许,但后果为终止**(见第五节) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-admin-diary-inv.md:13` | `日记系统.md:706` | \| 管理员 → 日记备份 \| **允许,但后果为终止** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-admin-diary-inv.md:14` | `量化层设计.md:273` | \| **查阅日记备份** \| ❌ \| ✅ **但后果为终止**(…) \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-admin-diary-inv.md:17` | `app/reports/god-block-invariants.md:86` | **2026-10-15 订正：系我方误读**——L676「三处入口」是**反面举例**…正解＝**用户侧唯一通道 ＋ 管理员侧独立通道** \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-admin-diary-inv.md:23` | `理论总纲.md:480` | 允许→容许 | 无法判定 | 引文过短（5 字：允许→容许）且被引文件中不存在 |
| `app/reports/verify-advance.md:30` | `人格原型库.md:420` | 四个象限之间 ✅ 能 | 行号错位 | 行号对（L420），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/verify-batch7.md:11` | `派生量与动力学.md:18` | \| 一 \| **不可写** \| 已定(术语表 5.1)。写了就会与来源静默不一致——没有报错,只是行为开始飘 \| | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-batch7.md:12` | `定义层.md:118` | \| 1 \| **量什么** \| | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `app/reports/verify-batch7.md:13` | `刺激与接口.md:1206` | ### 一条推论:凡带状态的更新,不得锚定在「步」上 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-batch7.md:30` | `app/reports/impl-c-batch7.md:115` | 1521 字节 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-beta-and-record.md:22` | `派生量与动力学.md:610` | `g(d) = 1 / (1 + β·d)` | 行号错位 | 引文实际在 L609（所标 L610） |
| `app/reports/verify-beta-and-record.md:22` | `参数清单.md:258` | 位移刚度 `β_aff`｜感情层,应远大于情绪 | 行号错位 | 行号对（L258），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `app/reports/verify-beta-and-record.md:22` | `量化层设计.md:79` | 分 `β_emo`(小)/ `β_aff`(大) | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-c11c12-script.md:48` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/verify-c11c12-script.md:49` | `_tmp/partial-12/criteria-frozen.md:2118` | CRITERIA | 无法判定 | 行号 L2118 超出被引文件行数（21 行） |
| `app/reports/verify-fix-mememo-world.md:17` | `世界系统.md:454` | 晴 35%／多云 25%／雨 15%／雾 10%／雪 5%／风暴 5%／阴 5% | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 64%（需人工复核） |
| `app/reports/verify-fix-mememo-world.md:18` | `世界标签库.md:20` | `nat_coast` | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-fix-mememo-world.md:20` | `世界标签库.md:13` | **集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权重** | 行号错位 | 引文为原文截断/排版差异（L11–L15 覆盖 100%） |
| `app/reports/verify-fix-mememo-world.md:21` | `记忆系统.md:252` | `B_i = ln( Σ t_j^(-d) )` | 行号错位 | 引文实际在 L253（所标 L252） |
| `app/reports/verify-fix-mememo-world.md:22` | `感情更新机制.md:143` | win_mean／win_freq／win_trend／win_peak／win_recovery | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 91%（需人工复核） |
| `app/reports/verify-fix-mememo-world.md:57` | `感情更新机制.md:333` | **渴望** \| 趋近、期待 被满足 | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-mem18b.md:17` | `记忆系统.md:277` | 噪声参数 `s` 是有意义的设计位点…`s` 小 → 精确…`s` 大 → 模糊…更像人 | 行号错位 | 省略号各截分别落在 L277/278/279（所标 L277） |
| `app/reports/verify-miss-batch7.md:42` | `变量定义.md:18` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-miss-batch7.md:43` | `初始化清单.md:222` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `app/reports/verify-miss-batch8.md:42` | `刺激与接口.md:144` | 目标 ｜ 依据 | 无法判定 | 引文过短（4 字：目标依据）且被引文件中不存在 |
| `app/reports/verify-miss-batch8.md:61` | `世界系统.md:264` | BREAK | 无法判定 | 引文过短（5 字：BREAK）且被引文件中不存在 |
| `app/reports/verify-p11p12-fix.md:5` | `app/reports/partial-11-fix.md:7703` | 08ef089014fd2234 | 无法判定 | 行号 L7703 超出被引文件行数（69 行） |
| `app/reports/verify-p11p12-fix.md:5` | `app/reports/partial-12-fix.md:7203` | aff53fb521c6d187 | 无法判定 | 行号 L7203 超出被引文件行数（71 行） |
| `app/reports/verify-p11p12-fix.md:33` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/verify-p11p12-fix.md:46` | `记忆系统.md:372` | \| 天气 \| 调制 \| | 无法判定 | 引文过短（4 字：天气调制）且被引文件中不存在 |
| `app/reports/verify-p11p12-fix.md:46` | `世界系统.md:177` | check-partial-11.mjs | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `app/reports/verify-p11p12-fix.md:60` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `app/reports/verify-partial-11.md:6` | `app/reports/impl-partial-11.md:10640` | sha256_16=25bdd50463b30715 | 无法判定 | 行号 L10640 超出被引文件行数（105 行） |
| `app/reports/verify-partial-11.md:6` | `_tmp/partial-11/criteria-frozen.md:2217` | sha256_16=8de16d4529cddc3b | 无法判定 | 行号 L2217 超出被引文件行数（19 行） |
| `app/reports/verify-partial-5b.md:22` | `app/reports/impl-partial-5.md:80` | \| … \| 124 \| | 无法判定 | 引文过短（3 字：124），不足以比对 |
| `app/reports/verify-partial-8.md:5` | `app/reports/impl-partial-8.md:11886` | 62c7173333ce4937 | 无法判定 | 行号 L11886 超出被引文件行数（105 行） |
| `app/reports/verify-partial-batch.md:21` | `感情更新机制.md:911` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/INDEX.md:105` | `文档索引.md:275` | 已裁：档案不许推出环境 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 82%（需人工复核） |
| `team/INDEX.md:120` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `team/INDEX.md:120` | `team/design-gaps.md:148` | grep 'G-02' | 无法判定 | 引文片段「grep'G-02'」为短串且被引文件中不存在，疑非引文 |
| `team/INDEX.md:129` | `世界标签库.md:13` | #62 | 无法判定 | 引文过短（3 字：#62），不足以比对 |
| `team/INDEX.md:483` | `team/HANDOVER.md:24` | **重建稿 · 依据不足** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/closure-sweep.md:90` | `team/closure-pending-rulings.md:36` | 已关闭 7→8／等所有者 6→5／仍未闭环 24→23 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/design-gaps.md:108` | `感情更新机制.md:434` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:127` | `刺激与接口.md:1117` | 真实时间单位 | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:147` | `施工决策.md:186` | 触发｜产物 | 行号错位 | 引文实际在 L188（所标 L186） |
| `team/design-gaps.md:150` | `落地顺序.md:22` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:151` | `世界系统.md:704` | **删掉她** | 无法判定 | 引文过短（3 字：删掉她），不足以比对 |
| `team/design-gaps.md:153` | `落地顺序.md:346` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:165` | `记忆系统.md:104` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:165` | `日记系统.md:283` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/design-gaps.md:165` | `落地顺序.md:418` | 记忆系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-citation-rules-20261015.md:22` | `文档索引.md:558` | `归档/` 里是**已被取代或尚未到期**的文档,保留作记录,**不要引用** | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-citation-rules-20261015.md:23` | `项目现状.md:434` | **已归档**(时机未到,不是被否定) | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-digest-20261015.md:38` | `感情更新机制.md:695` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-digest-20261015.md:39` | `项目现状.md:176` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-digest-20261015.md:44` | `项目现状.md:176` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-digest-20261015.md:96` | `team/HANDOVER.md:157` | task-177 | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-digest-20261015.md:109` | `team/design-gaps.md:54` | task-c4-canon | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 38%（需人工复核） |
| `team/dsh/asset-usage-20261015.md:146` | `变量定义.md:87` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/asset-usage-20261015.md:195` | `变量定义.md:87` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/code-map-20261015.md:165` | `team/tools/code-map-detail-20261015.md:51497` | 48135ba752c27806 | 无法判定 | 行号 L51497 超出被引文件行数（532 行） |
| `team/dsh/decision-world-seed-20261015.md:39` | `世界预设库.md:134` | PRNG(种子,…) | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/decision-world-seed-20261015.md:40` | `初始化清单.md:78` | **种子**｜用户填,或随机 | 行号错位 | 行号对（L78），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/dsh/decision-world-seed-20261015.md:40` | `世界预设库.md:3` | 默认 | 无法判定 | 引文过短（2 字：默认），不足以比对 |
| `team/dsh/decision-world-seed-20261015.md:41` | `世界预设库.md:149` | 初始化清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/decision-world-seed-20261015.md:42` | `档案编译规范.md:446` | 不读 | 无法判定 | 引文过短（2 字：不读），不足以比对 |
| `team/dsh/decision-world-seed-20261015.md:61` | `team/spec-world-params.md:79` | 这是强制…无默认值 | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/decision-world-seed-20261015.md:61` | `初始化清单.md:78` | 或随机 | 无法判定 | 引文过短（3 字：或随机），不足以比对 |
| `team/dsh/decision-world-seed-20261015.md:64` | `team/pending-numbers.md:66` | 需所有者 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/decision-world-seed-20261015.md:79` | `team/closure-pending-rulings.md:42` | 平行对齐 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/design-code-coverage-20261015.md:53` | `app/reports/design-code-memory.md:20` | activation.ts:23–24 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 68%（需人工复核） |
| `team/dsh/handoff-ledger-2-20261015.md:27` | `team/tools/README.md:291` | 上下文预算与读法 | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/nextlead-prompt-20261015.md:20` | `team/theory-ledger.md:1002` | grep | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/nextlead-prompt-20261015.md:37` | `team/design-gaps.md:183` | 文档索引.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/nextlead-prompt-20261015.md:37` | `收束报告.md:152` | T-338 | 无法判定 | 引文过短（5 字：T-338）且被引文件中不存在 |
| `team/dsh/nextlead-prompt-20261015.md:38` | `team/dsh/state-snapshot.md:90` | 未载 | 无法判定 | 引文过短（2 字：未载），不足以比对 |
| `team/dsh/nextlead-prompt-20261015.md:39` | `team/dsh/toolfilter-applied-20261015.md:4` | 方式 A | 无法判定 | 引文过短（3 字：方式A），不足以比对 |
| `team/dsh/nextlead-prompt-20261015.md:40` | `team/dsh/state-snapshot.md:91` | 未载 | 无法判定 | 引文过短（2 字：未载），不足以比对 |
| `team/dsh/nextlead-prompt-20261015.md:50` | `team/dsh/state-snapshot.md:131` | T-342 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/nextlead-prompt-20261015.md:52` | `team/tools/README.md:291` | team/dsh/context-budget.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/nextlead-prompt-20261015.md:76` | `team/dsh/state-snapshot.md:92` | 路径＋≤3 行摘要 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/dsh/nextlead-prompt-20261015.md:79` | `team/dsh/context-budget.md:104` | C:\Users\lenovo\.dsh\storages\swarm\duty-table.json | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/nextlead-prompt-20261015.md:85` | `team/dsh/tool-overhead-20261015.md:59` | 手改后需重启宿主 | 行号错位 | 行号对（L59），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/dsh/nextlead-prompt-20261015.md:94` | `team/HANDOVER.md:19` | 你想要什么 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/numeric-derivability-20261015.md:25` | `*.md:17` | 归档/** | 无法判定 | 被引文件不存在（候选：*.md） |
| `team/dsh/plan-20261015-run-mv7v5hxi.md:34` | `团队分工.md:110` | deny | 无法判定 | 被引文件不存在（候选：团队分工.md） |
| `team/dsh/plan-20261015-run-mv7v5hxi.md:35` | `团队分工.md:88` | name | 无法判定 | 被引文件不存在（候选：团队分工.md） |
| `team/dsh/plugin-ops.md:120` | `团队分工.md:105` | thinking: low | 无法判定 | 被引文件不存在（候选：团队分工.md） |
| `team/dsh/remaining-work-20261015.md:35` | `team/eng-standards.md:75` | app/data/code-health.json | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/remaining-work-20261015.md:51` | `世界系统.md:411` | 7×7＝49 个数 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/dsh/remaining-work-20261015.md:52` | `team/spec-prereq-asem-bias.md:15` | 已载：(事件类别 × 情绪维度) ⇒ 2 × 10 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 84%（需人工复核） |
| `team/dsh/state-snapshot.md:27` | `世界系统.md:411` | 已载却写成待办 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/dsh/state-snapshot.md:27` | `世界系统.md:933` | 世界系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/state-snapshot.md:70` | `team/theory-ledger.md:5963` | B-389 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/dsh/world-triage-20261015.md:50` | `team/spec-world-params.md:81` | team/research/seed-mechanism-01.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/world-triage-20261015.md:71` | `档案编译规范.md:346` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/world-triage-20261015.md:75` | `参数清单.md:338` | 角色初始化.md | 逐字命中 | 所标行含引文（逐字） |
| `team/dsh/world-triage-20261015.md:89` | `世界预设库.md:26` | 这条链**从未被写过** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/dsh/world-triage-20261015.md:95` | `asset-provenance-map.md:41` | 世界预设库.md | 无法判定 | 被引文件不存在（候选：asset-provenance-map.md） |
| `team/pending-numbers.md:189` | `team/spec-param-basis.md:94` | 表头亦未见载 | 逐字命中 | 所标行含引文（逐字） |
| `team/pending-owners.md:170` | `app/reports/design-axes-sliders.md:1` | 覆盖反推 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/research/asset-safety-01.md:88` | `日记系统.md:283` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:88` | `落地顺序.md:418` | 记忆系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:97` | `记忆系统.md:104` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:97` | `日记系统.md:283` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:98` | `三部分架构.md:614` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:98` | `世界系统.md:687` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:99` | `世界系统.md:19` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:99` | `落地顺序.md:138` | 施工决策.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/asset-safety-01.md:99` | `落地顺序.md:418` | 记忆系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/research/radar-chart-01.md:15` | `team/spec-ui.md:116` | team/design-gaps.md | 逐字命中 | 所标行含引文（逐字） |
| `team/roles/README.md:112` | `team/INDEX.md:55` | 第 24 条＝「未核 | 逐字命中 | 所标行含引文（逐字） |
| `team/roles/README.md:112` | `team/tools/README.md:295` | team/INDEX.md | 逐字命中 | 所标行含引文（逐字） |
| `team/session-defects.md:11` | `team/theory-ledger.md:4221` | team/write-log.md | 逐字命中 | 所标行含引文（逐字） |
| `team/session-defects.md:17` | `功能模块.md:193` | token | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/session-defects.md:71` | `team/INDEX.md:18` | spec-mobile-client.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-admin-ascension.md:66` | `术语表.md:487` | 刺激与接口.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-admin-ascension.md:67` | `术语表.md:768` | 三部分架构.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-breakpoints-rulings.md:94` | `app/reports/preset-lib-onepage.md:3` | app/data/preset-library.json | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-init-options.md:82` | `team/spec-ui-answers.md:24` | 该件订正不在本单写域，本单只读未改 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-init-options.md:82` | `app/reports/design-hidden-preset.md:77` | 作废（改为必拖） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-init-options.md:85` | `team/spec-ui-answers.md:24` | 该件订正不在本单写域，本单只读未改 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-plugin-permissions.md:113` | `team/impl-readiness-init.md:70` | **档位表尚未落到代码**（现在只是规格） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/spec-plugin-runtime.md:69` | `team/theory-ledger.md:3856` | src/core/** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-preset-classes.md:15` | `team/research/personality-taxonomy-01.md:33` | **维度重测信度 r≈.56–.72** | 行号错位 | 行号对（L33），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-preset-classes.md:24` | `team/spec-init-options.md:82` | **每项均有一个从"该项文档区间／方向"推出的默认位置……拖动＝覆盖它** | 行号错位 | 行号对（L82），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-preset-classes.md:25` | `team/spec-init-options.md:20` | **不得覆盖或改写**已落的 **26 项区间** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-preset-classes.md:48` | `app/reports/init-S3-design.md:18` | **10 只各自的象限栏**……**降级为偏移量的方向先验** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-preset-classes.md:52` | `app/reports/preset-lib-design.md:3` | ‘只有两条轴’系**我方误记**，不得作依据 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-preset-classes.md:53` | `app/reports/init-S3-design.md:9` | **S3 的"像不像"只能在 2 维上量**……把它写成 29 维是空转 | 行号错位 | 行号对（L9），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-preset-classes.md:54` | `team/research/ecr-norm-anchor-01.md:175` | **不得**默认两轴独立再做笛卡尔插值 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-refusal-visibility.md:28` | `team/spec-mobile-client.md:4` | team/spec-ui.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-stage8.md:231` | `术语表.md:736` | 归开发者层 | 无法判定 | 引文过短（5 字：归开发者层）且被引文件中不存在 |
| `team/spec-time-traceability.md:12` | `世界系统.md:515` | \\| 当前时刻 \\| 真实时间戳,精确到秒 \\| | 行号错位 | 行号对（L515），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-time-traceability.md:13` | `app/reports/impl-event-driven.md:20` | **① 事件入口读一次真实钟**…函数体内 `clock.now()` **恰一次** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-time-traceability.md:14` | `世界系统.md:426` | tick 概念待删 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-time-traceability.md:15` | `team/spec-funcmod-outline.md:83` | 清掉＝替她删掉一段过去＝另一种读档 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-time-traceability.md:22` | `三部分架构.md:741` | **没有回滚,没有撤回,没有"我后悔了"。** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-time-traceability.md:23` | `team/spec-funcmod-outline.md:86` | "她用过它"＝她的经历，**只增不删、不得抹掉**（**可追溯**） | 行号错位 | 行号对（L86），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-trap-margin.md:5` | `team/spec-admin-ascension.md:8` | **道德陷阱机制** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:12` | `参数清单.md:393` | **飞升确认的次数** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:12` | `team/spec-admin-ascension.md:88` | **闸门数＝3** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-trap-margin.md:13` | `team/spec-admin-ascension.md:9` | **触发判据＝严格** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:13` | `team/spec-admin-ascension.md:97` | **取消＝拒绝（任何一步）** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:14` | `刺激与接口.md:481` | 事无巨细都可以查验,**而一个字都写不进去** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:15` | `team/spec-admin-ascension.md:93` | **冻结角色后才可以启用管理员权限** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:22` | `刺激与接口.md:481` | 事无巨细都可以查验,**而一个字都写不进去** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:22` | `刺激与接口.md:513` | **日记(全部)** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:22` | `刺激与接口.md:515` | **死亡前的情绪断层** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:23` | `日记系统.md:644` | **而那份加密的备份,是在那之后才向用户打开的。** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:24` | `刺激与接口.md:30` | **管理员动作** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-trap-margin.md:24` | `刺激与接口.md:474` | **管理员动作** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-trap-margin.md:26` | `刺激与接口.md:273` | **管理员动作不进入角色对话** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-trap-margin.md:56` | `参数清单.md:394` | **飞升确认的冷却时长** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:12` | `team/spec-ui-plan.md:96` | 未建角色则创造 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:12` | `team/spec-ui-plan.md:31` | 已确认过角色时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:13` | `team/spec-ui-plan.md:97` | P4 独立成页 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:13` | `team/spec-ui-plan.md:15` | 从 P3 侧栏；或为 P0 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:14` | `team/spec-ui-plan.md:98` | 是否可见、在哪一页？ | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:14` | `team/spec-ui-plan.md:17` | 用户索要管理员权限时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/spec-ui-plan.md:45` | 恒空（无拒绝时不显示任何东西） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/spec-ui-plan.md:45` | **不得**预置文案 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/pending-owners.md:88` | 已闭（2026-10-16 所有者批） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:16` | `team/spec-ui-plan.md:100` | 调试入口是否只在开发者版可见？ | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:16` | `team/spec-ui-handoff.md:68` | 不另做一套 UI | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:17` | `team/spec-ui-plan.md:101` | 配色/排版/动效可自定 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:17` | `team/spec-ui-handoff.md:57` | **不得阻塞功能验收** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:23` | `app/reports/design-hidden-preset.md:76` | 未拖动＝阻塞，必拖 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:23` | `app/reports/design-axes-sliders.md:44` | 偏移量 m 的 0 值只属**未拖动**＝接受默认档 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:24` | `app/reports/design-hidden-preset.md:77` | 作废（改为必拖） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:24` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:25` | `app/reports/design-hidden-preset.md:78` | 用户面为准（开发者调试字典不计） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:25` | `team/spec-ui-handoff.md:72` | 不做第二套界面 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:26` | `app/reports/design-hidden-preset.md:79` | 中线取哪个数 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:26` | `team/spec-ui-plan.md:34` | **中线不可选** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:26` | `app/reports/design-axes-sliders.md:44` | 中线 5.5＝**开区间** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:27` | `app/reports/design-hidden-preset.md:80` | 端点＝1 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:28` | `app/reports/design-hidden-preset.md:81` | 预设名／类别标签 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:28` | `app/reports/design-hidden-preset.md:81` | 白名单第 5 条禁令 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:29` | `app/reports/design-hidden-preset.md:82` | 世界同理 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:29` | `team/spec-ui-plan.md:38` | 没有默认值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:33` | 档案文本域 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:35` | 任一条未拖动时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:40` | 写档案提交（C1③·补缺新增） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:41` | 编译（C1④·补缺新增） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:35` | 无（旁注原因） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:35` | 原因文字（不静默） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:39` | **确认后**重来＝**置灰＋旁注原因** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui.md:99` | **手机在外经隧道／HTTPS 层接入** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui.md:202` | C5 改判：解冻 → 重写 → 重新冻结 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui-handoff.md:72` | 不做第二套界面 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:46` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:12` | `team/spec-ui-plan.md:96` | 未建角色则创造 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:12` | `team/spec-ui-plan.md:31` | 已确认过角色时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:13` | `team/spec-ui-plan.md:97` | P4 独立成页 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:13` | `team/spec-ui-plan.md:15` | 从 P3 侧栏；或为 P0 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:14` | `team/spec-ui-plan.md:98` | 是否可见、在哪一页？ | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:14` | `team/spec-ui-plan.md:17` | 用户索要管理员权限时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/spec-ui-plan.md:45` | 恒空（无拒绝时不显示任何东西） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/spec-ui-plan.md:45` | **不得**预置文案 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:15` | `team/pending-owners.md:88` | 已闭（2026-10-16 所有者批） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:16` | `team/spec-ui-plan.md:100` | 调试入口是否只在开发者版可见？ | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:16` | `team/spec-ui-handoff.md:68` | 不另做一套 UI | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:17` | `team/spec-ui-plan.md:101` | 配色/排版/动效可自定 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:17` | `team/spec-ui-handoff.md:57` | **不得阻塞功能验收** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:23` | `app/reports/design-hidden-preset.md:76` | 未拖动＝阻塞，必拖 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:23` | `app/reports/design-axes-sliders.md:44` | 偏移量 m 的 0 值只属**未拖动**＝接受默认档 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:24` | `app/reports/design-hidden-preset.md:77` | 作废（改为必拖） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:24` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:25` | `app/reports/design-hidden-preset.md:78` | 用户面为准（开发者调试字典不计） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:25` | `team/spec-ui-handoff.md:72` | 不做第二套界面 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:26` | `app/reports/design-hidden-preset.md:79` | 中线取哪个数 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:26` | `team/spec-ui-plan.md:34` | **中线不可选** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:26` | `app/reports/design-axes-sliders.md:44` | 中线 5.5＝**开区间** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:27` | `app/reports/design-hidden-preset.md:80` | 端点＝1 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:28` | `app/reports/design-hidden-preset.md:81` | 预设名／类别标签 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:28` | `app/reports/design-hidden-preset.md:81` | 白名单第 5 条禁令 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:29` | `app/reports/design-hidden-preset.md:82` | 世界同理 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:29` | `team/spec-ui-plan.md:38` | 没有默认值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:33` | 档案文本域 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:35` | 任一条未拖动时 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:40` | 写档案提交（C1③·补缺新增） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:35` | `team/spec-ui-plan.md:41` | 编译（C1④·补缺新增） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:35` | 无（旁注原因） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:35` | 原因文字（不静默） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:37` | `team/spec-ui-plan.md:39` | **确认后**重来＝**置灰＋旁注原因** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui.md:99` | **手机在外经隧道／HTTPS 层接入** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui.md:202` | C5 改判：解冻 → 重写 → 重新冻结 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:39` | `team/spec-ui-handoff.md:72` | 不做第二套界面 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-answers.md:48` | `team/spec-init-options.md:82` | 用户不拖动＝接受该值，拖动＝覆盖它 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-handoff.md:47` | `变量定义.md:580` | 驱动表从来不该出现在给模型的上下文里 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-handoff.md:47` | `app/reports/spec-expression-derivation.md:29` | 变量定义.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-handoff.md:57` | `team/theory-ledger.md:4333` | 配色／排版／动效仍只在「非必须 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:30` | `team/spec-ui.md:54` | ＝**初始化界面** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:31` | `team/spec-ui-handoff.md:27` | 不要求时间线／历史回看 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:32` | `team/spec-ui.md:56` | 功能模块 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:33` | `team/spec-ui-handoff.md:35` | **必填** | 无法判定 | 引文过短（2 字：必填），不足以比对 |
| `team/spec-ui-plan.md:34` | `app/reports/design-hidden-preset.md:34` | 中线＝**开区间** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:35` | `app/reports/design-hidden-preset.md:35` | 下一步**禁用** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:37` | `team/spec-ui-handoff.md:19` | 恒 `null` | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:39` | `team/spec-ui-handoff.md:37` | 先落盘再置确认时间 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:39` | `team/spec-ui-handoff.md:38` | **确认后拒绝** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:40` | `team/spec-ui-handoff.md:35` | 初始化①**写档案** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:41` | `team/spec-ui-handoff.md:36` | 初始化内部步骤：**编译** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:43` | `team/spec-ui-handoff.md:39` | **对话一轮** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:44` | `team/spec-ui-handoff.md:12` | 现算**标签** | 行号错位 | 行号对（L12），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-ui-plan.md:45` | `team/spec-ui-handoff.md:50` | **不得**挂在「不生效／通过 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:46` | `team/spec-ui.md:56` | 日程／通道／花费… | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:47` | `team/spec-ui-handoff.md:21` | **可读不可改** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:48` | `team/spec-ui-handoff.md:22` | 现算（`activationOf`） | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:49` | `team/spec-ui-handoff.md:23` | 现回 `undetermined` | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:51` | `team/spec-ui-handoff.md:50` | 三态之分 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:52` | `team/spec-admin-ascension.md:88` | 三闸门逐景 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:53` | `team/spec-admin-ascension.md:93` | 冻结角色后才可以启用管理员权限 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:54` | `team/spec-admin-ascension.md:143` | 没有"先改再冻"的阶段 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:55` | `team/spec-admin-ascension.md:97` | 整链终止 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:56` | `team/spec-admin-ascension.md:116` | 唯一能做的事＝扫墓 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:57` | `team/spec-admin-ascension.md:119` | 日记(全部) | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:58` | `team/spec-admin-ascension.md:119` | 死亡前的情绪断层 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:59` | `team/spec-ui.md:24` | 装了什么看得见 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:60` | `team/spec-ui.md:24` | 能装能卸 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:61` | `team/spec-ui-handoff.md:68` | 同壳＋调试入口 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:71` | `team/spec-ui-handoff.md:47` | 驱动表从来不该出现在给模型的上下文里 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:71` | `team/spec-ui-handoff.md:49` | 不知道内容 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:72` | `team/spec-ui-handoff.md:4` | **能写的只有 5 条** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:73` | `team/theory-ledger.md:7583` | 不再运行 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:73` | `team/spec-admin-ascension.md:145` | 飞升＝她停止运行 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:74` | `team/spec-ui-handoff.md:52` | 不得补默认值 | 行号错位 | 行号对（L52），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/spec-ui-plan.md:80` | `app/reports/design-hidden-preset.md:34` | 中线＝**开区间** | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui-plan.md:81` | `app/reports/design-hidden-preset.md:35` | 下一步**禁用** | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui-plan.md:82` | `app/reports/design-hidden-preset.md:10` | 不得出现「预设／分类 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui.md:27` | `team/HANDOVER.md:57` | team/status.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui.md:89` | `team/spec-stage3.md:101` | 结构跑通 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/spec-ui.md:99` | `team/closure-pending-rulings.md:75` | app/reports/task-c5-thaw.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui.md:118` | `team/theory-ledger.md:3729` | team/status.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui.md:119` | `team/spec-poststage.md:12` | 能呈现 | 无法判定 | 引文过短（3 字：能呈现），不足以比对 |
| `team/spec-ui.md:120` | `team/spec-poststage.md:68` | team/spec-poststage.md | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-ui.md:147` | `team/dev-brief.md:94` | R-032 | 无法判定 | 引文过短（5 字：R-032）且被引文件中不存在 |
| `team/spec-variable-classes.md:27` | `变量列表.md:20` | 派生量(只能重算) | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-variable-classes.md:28` | `变量关系表.md:21` | 这张表的全部价值,在于把 I 和 D 分开。 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-variable-classes.md:29` | `变量关系表.md:22` | 而它们此前被混了 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-variable-classes.md:30` | `派生量与动力学.md:18` | 已定(术语表 5.1)。写了就会与来源静默不一致 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-variable-classes.md:31` | `参数清单.md:20` | 由已有参数算出 | 逐字命中 | 所标行含引文（逐字） |
| `team/spec-variable-classes.md:32` | `参数清单.md:144` | 表达基线(数值部分) | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:1572` | `蓝安安-设计转折梳理.md:107` | 档案编译规范 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:2973` | `team/HANDOVER.md:24` | **重建稿 · 依据不足** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:2978` | `team/HANDOVER.md:24` | **本条为"重建稿 · 依据不足"** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:3078` | `team/HANDOVER.md:77` | write-log | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4181` | `定义层.md:209` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4182` | `感情更新机制.md:764` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4183` | `dsh-plugins-table.md:82` | 参数清单 | 无法判定 | 引文过短（4 字：参数清单）且被引文件中不存在 |
| `team/theory-ledger.md:4184` | `术语表.md:803` | 参数清单 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:4185` | `术语表.md:803` | 参数清单 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:4185` | `人格原型库.md:400` | find | 无法判定 | 引文过短（4 字：find）且被引文件中不存在 |
| `team/theory-ledger.md:4200` | `落地顺序.md:107` | 本地 10 秒 | 无法判定 | 引文过短（5 字：本地10秒）且被引文件中不存在 |
| `team/theory-ledger.md:4200` | `修订档案.md:101` | 三重闸门 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:4200` | `术语表.md:723` | 雷达图 | 无法判定 | 引文过短（3 字：雷达图），不足以比对 |
| `team/theory-ledger.md:4200` | `落地顺序.md:417` | 角色初始化.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4201` | `team/spec-stage3.md:122` | tol | 无法判定 | 引文过短（3 字：tol），不足以比对 |
| `team/theory-ledger.md:4202` | `team/spec-stage8.md:149` | 保护用户｜为谁｜给谁 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 50%（需人工复核） |
| `team/theory-ledger.md:4203` | `team/spec-stage8.md:171` | `刺激与接口` §九 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4204` | `日记系统.md:283` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4204` | `落地顺序.md:418` | 记忆系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4207` | `team/spec-stage8.md:149` | 上帝阻止是否属保护用户 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 73%（需人工复核） |
| `team/theory-ledger.md:4207` | `施工决策.md:227` | 保护用户 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:4247` | `app/reports/ui-spec-verification.md:111` | team/write-log.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:4290` | `术语表.md:541` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:5246` | `team/env-deps.md:11` | R-031 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:5247` | `team/env-deps.md:19` | oldfox→reviewer | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:5655` | `team/INDEX.md:18` | R-031 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:5695` | `文档索引.md:277` | **已裁（2026-10-15）：档案不许推出环境** | 行号错位 | 行号对（L277），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/theory-ledger.md:5695` | `asset-provenance-map.md:47` | T-008 | 无法判定 | 被引文件不存在（候选：asset-provenance-map.md） |
| `team/theory-ledger.md:5827` | `team/closure-pending-rulings.md:36` | O1 | 无法判定 | 引文过短（2 字：O1），不足以比对 |
| `team/theory-ledger.md:5887` | `remaining-work-20261015.md:39` | skipList | 无法判定 | 被引文件不存在（候选：remaining-work-20261015.md） |
| `team/theory-ledger.md:5917` | `team/eng-standards.md:44` | 新超线=["adapters/ui-api.ts:buildUiRoutes:81","adapters/ui-api.ts:buildWriteRoutes:95"] | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:5926` | `remaining-work-20261015.md:39` | check-turn-model | 无法判定 | 被引文件不存在（候选：remaining-work-20261015.md） |
| `team/theory-ledger.md:5957` | `*.md:17` | 归档/** | 无法判定 | 被引文件不存在（候选：*.md） |
| `team/theory-ledger.md:6045` | `team/dsh/remaining-work-20261015.md:39` | 静态枚举 12 件 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 57%（需人工复核） |
| `team/theory-ledger.md:6250` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6383` | `参数清单.md:329` | 每世界一枚 | 无法判定 | 引文过短（5 字：每世界一枚）且被引文件中不存在 |
| `team/theory-ledger.md:6394` | `参数清单.md:354` | 一个整数 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:6467` | `team/spec-param-basis.md:94` | 表头亦未见载 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6494` | `team/theory-usage-charter.md:80` | 改前→改后 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:6494` | `team/tools/README.md:143` | README | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6686` | `文档索引.md:315` | 项目现状.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6847` | `世界系统.md:515` | \| 当前时刻 \| 真实时间戳,精确到秒 \| | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6847` | `app/reports/impl-event-driven.md:20` | **① 事件入口读一次真实钟**…函数体内 `clock.now()` **恰一次** | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6847` | `世界系统.md:426` | tick 概念待删 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6848` | `team/spec-funcmod-outline.md:83` | 清掉＝替她删掉一段过去＝另一种读档 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6849` | `三部分架构.md:741` | **没有回滚,没有撤回,没有"我后悔了"。** | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:6859` | `错题本.md:1379` | 单向越界 | 无法判定 | 引文过短（4 字：单向越界）且被引文件中不存在 |
| `team/theory-ledger.md:6913` | `世界系统.md:676` | 三处入口 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:6930` | `记忆系统.md:383` | 长时间 | 无法判定 | 引文过短（3 字：长时间），不足以比对 |
| `team/theory-ledger.md:7004` | `世界系统.md:518` | 时间一律与现实同步 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7060` | `app/reports/verify-sup2.md:5` | 不虚构 | 无法判定 | 引文过短（3 字：不虚构），不足以比对 |
| `team/theory-ledger.md:7062` | `人格原型库.md:719` | ✅ 2 ＋ ❌ 27 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7099` | `记忆系统.md:266` | library.ts | 无法判定 | 引文片段「library.ts」为短串且被引文件中不存在，疑非引文 |
| `team/theory-ledger.md:7116` | `世界系统.md:768` | dimension-wall.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7148` | `app/reports/impl-c-batch7.md:115` | 1521 字节 | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7149` | `定义层.md:209` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7158` | `app/reports/impl-c-batch7.md:115` | c-batch8 | 无法判定 | 引文片段「c-batch8」为短串且被引文件中不存在，疑非引文 |
| `team/theory-ledger.md:7337` | `日记系统.md:415` | 长眠日记 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/theory-ledger.md:7337` | `初始化清单.md:222` | 日记系统.md | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7458` | `team/spec-breakpoints-rulings.md:29` | rec-defaults | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7491` | `team/pending-owners.md:26` | 追认 | 无法判定 | 引文过短（2 字：追认），不足以比对 |
| `team/theory-ledger.md:7493` | `app/reports/qa-theory-invariants.md:14` | **这条划分是我们加的**，**资产未载** | 行号错位 | 行号对（L14），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/theory-ledger.md:7494` | `世界系统.md:437` | 次元壁挡东西的那条边界 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7499` | `team/pending-owners.md:26` | 已闭 | 无法判定 | 引文过短（2 字：已闭），不足以比对 |
| `team/theory-ledger.md:7556` | `app/reports/cover-recheck.md:13` | 滑块 | 无法判定 | 引文过短（2 字：滑块），不足以比对 |
| `team/theory-ledger.md:7556` | `初始化清单.md:48` | 常量 | 无法判定 | 引文过短（2 字：常量），不足以比对 |
| `team/theory-ledger.md:7556` | `世界预设库.md:134` | PRNG(种子,0,"wx") | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7557` | `app/reports/preset-lib-onepage-v2.md:61` | 待你拍（8 条，裁完这页才算真可用） | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7559` | `app/reports/rebuild-gate8.md:20` | check-code-health.mjs | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7640` | `参数清单.md:316` | [316,967,971]→[340,991,995] | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7663` | `理论总纲.md:480` | 无损失／等价 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7674` | `参数清单.md:1108` | L316／L967／L971 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/theory-ledger.md:7724` | `team/spec-ui-answers.md:36` | C2 | 无法判定 | 引文过短（2 字：C2），不足以比对 |
| `team/theory-ledger.md:7728` | `team/spec-ui-answers.md:62` | ui-api.ts | 行号错位 | 引文实际在 L35（所标 L62） |
| `team/theory-ledger.md:7734` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7738` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/theory-ledger.md:7746` | `app/reports/fix-mobile-stars.md:15` | /** | 无法判定 | 引文过短（0 字：），不足以比对 |
| `team/theory-ledger.md:7763` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7770` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/theory-ledger.md:7782` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/theory-ledger.md:7786` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/theory-ledger.md:7794` | `team/spec-ui-answers.md:68` | app/src/adapters/ui-api-mobile.ts | 行号错位 | 引文实际在 L40（所标 L68） |
| `team/theory-ledger.md:7930` | `app/reports/impl-partial-5.md:80` | partial-6 | 无法判定 | 引文片段「partial-6」为短串且被引文件中不存在，疑非引文 |
| `team/theory-ledger.md:7934` | `app/reports/verify-partial-6b.md:5051` | abcd107c0ddcc305 | 无法判定 | 行号 L5051 超出被引文件行数（38 行） |
| `team/theory-ledger.md:7934` | `app/reports/verify-partial-7.md:6542` | 4ad707567892a3bd | 无法判定 | 行号 L6542 超出被引文件行数（51 行） |
| `team/theory-ledger.md:7934` | `app/reports/rebuild-gate26.md:2901` | 2b3d6b7b4b6f53ae | 无法判定 | 行号 L2901 超出被引文件行数（36 行） |
| `team/theory-ledger.md:7993` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `team/theory-ledger.md:8004` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `team/tools/README.md:98` | `功能模块.md:193` | 路径污染 ＋ 上限 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/tools/README.md:151` | `team/HANDOVER.md:88` | team/team-charter.md | 逐字命中 | 所标行含引文（逐字） |
| `team/tools/asset-catalog-detail-20261015.md:2637` | `team/HANDOVER.md:24` | **重建稿 · 依据不足** | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/ui-closeout-for-code-group.md:14` | `team/spec-ui-plan.md:92` | ## 6 · 需拍板（**6 条**；本件不自行裁） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 56%（需人工复核） |
| `team/ui-closeout-for-code-group.md:15` | `team/spec-ui-answers.md:44` | **0 条**。19 条均有 Lead 已定口径 | 行号错位 | 引文为原文截断/排版差异（L42–L46 覆盖 100%） |
| `team/ui-closeout-for-code-group.md:27` | `team/spec-init-options.md:81` | **已裁（Lead，2026-10-12）** | 逐字命中 | 所标行含引文（逐字） |
| `team/ui-closeout-for-code-group.md:28` | `team/spec-ui-answers.md:24` | 现行口径『用户不拖动＝接受该值』**作废**（改必拖） | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 91%（需人工复核） |
| `team/ui-closeout-for-code-group.md:41` | `app/reports/ui-answers-verify.md:33` | 5 处 | 无法判定 | 引文过短（2 字：5处），不足以比对 |
| `team/ui-questions-for-code-group.md:9` | `team/spec-ui-handoff.md:60` | :72 | 无法判定 | 引文过短（3 字：:72），不足以比对 |
| `team/ui-questions-for-code-group.md:20` | `team/spec-ui-plan.md:43` | signal | 行号错位 | 引文实际在 L50（所标 L43） |
| `team/ui-questions-for-code-group.md:21` | `team/spec-ui-handoff.md:71` | 不另做一套 UI | 行号错位 | 引文实际在 L68（所标 L71） |
| `team/ui-questions-for-code-group.md:22` | `team/spec-ui-handoff.md:57` | 不得阻塞功能验收 | 逐字命中 | 所标行含引文（逐字） |
| `team/ui-questions-for-code-group.md:34` | `team/spec-ui-handoff.md:72` | 无配色／无动效 | 逐字命中 | 所标行含引文（逐字） |
| `team/ui-questions-for-code-group.md:46` | `team/spec-ui-plan.md:33` | 提交＝`POST /init/archive` | 逐字命中 | 所标行含引文（逐字） |
| `team/ui-questions-for-code-group.md:48` | `team/spec-ui-plan.md:39` | **确认后不得**留重来 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/ui-questions-for-code-group.md:79` | `team/spec-ui-handoff.md:62` | team/env-deps.md | 行号错位 | 引文实际在 L58（所标 L62） |
| `team/write-log.md:236` | `team/HANDOVER.md:18` | 锚点 | 无法判定 | 引文过短（2 字：锚点），不足以比对 |
| `team/write-log.md:489` | `app/reports/stage2-verification-r2.md:41` | archive.sample.json | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:490` | `功能模块.md:193` | --max | 无法判定 | 引文过短（5 字：--max）且被引文件中不存在 |
| `team/write-log.md:490` | `感情更新机制.md:434` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:490` | `感情更新机制.md:764` | 参数清单.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:495` | `世界系统.md:704` | **删掉她** | 无法判定 | 引文过短（3 字：删掉她），不足以比对 |
| `team/write-log.md:495` | `team/spec-stage8.md:171` | `刺激与接口` §九 | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:506` | `team/INDEX.md:61` | 未取到 | 无法判定 | 引文过短（3 字：未取到），不足以比对 |
| `team/write-log.md:508` | `读文档的顺序.md:16` | asset-index | 无法判定 | 引文片段「asset-index」为短串且被引文件中不存在，疑非引文 |
| `team/write-log.md:514` | `术语表.md:541` | 派生量与动力学.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:521` | `team/spec-poststage.md:11` | 雷达图 | 无法判定 | 引文过短（3 字：雷达图），不足以比对 |
| `team/write-log.md:521` | `team/spec-ui.md:20` | spec-poststage.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:521` | `team/design-gaps.md:156` | spec-ui.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:539` | `team/design-gaps.md:53` | 无网络、无本地模型、无凭据类环境变量 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 100%（需人工复核） |
| `team/write-log.md:539` | `app/data/README.md:9` | extraction.standard-sample.json | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 74%（需人工复核） |
| `team/write-log.md:625` | `team/tools/README.md:151` | team/HANDOVER.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:634` | `team/env-deps.md:19` | oldfox→reviewer | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:663` | `team/INDEX.md:18` | R-031 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/write-log.md:674` | `remaining-work-20261015.md:39` | skipList | 无法判定 | 被引文件不存在（候选：remaining-work-20261015.md） |
| `team/write-log.md:679` | `team/theory-ledger.md:6052` | B-392 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/write-log.md:681` | `team/tools/README.md:284` | 第 26 条④ | 无法判定 | 引文过短（5 字：第26条④）且被引文件中不存在 |
| `team/write-log.md:682` | `team/design-gaps.md:168` | spec-stage8.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:682` | `team/design-gaps.md:148` | grep 'G-02' | 无法判定 | 引文片段「grep'G-02'」为短串且被引文件中不存在，疑非引文 |
| `team/write-log.md:689` | `team/HANDOVER.md:138` | 本批另一单 `c3-e2e-real` 正在补真机 e2e，结论以它为准 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 12%（需人工复核） |
| `team/write-log.md:692` | `team/pending-numbers.md:65` | \| PN-19 \| \ | 行号错位 | 行号对（L65），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/write-log.md:692` | `team/dsh/world-triage-20261015.md:30` | #62 | 无法判定 | 引文过短（3 字：#62），不足以比对 |
| `team/write-log.md:719` | `世界系统.md:515` | \\| 当前时刻 \\| 真实时间戳,精确到秒 \\| | 行号错位 | 行号对（L515），但引文与原文仅差 Markdown 装饰（` ** \| 等） |
| `team/write-log.md:719` | `app/reports/impl-event-driven.md:20` | **① 事件入口读一次真实钟**…`clock.now()` **恰一次** | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:719` | `三部分架构.md:741` | **没有回滚,没有撤回,没有"我后悔了"。** | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:722` | `错题本.md:1379` | 单向 | 无法判定 | 引文过短（2 字：单向），不足以比对 |
| `team/write-log.md:725` | `世界系统.md:676` | 三处入口 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/write-log.md:731` | `team/INDEX.md:826` | 索引只写指针，不写数值 | 行号错位 | 引文实际在 L854（所标 L826） |
| `team/write-log.md:742` | `记忆系统.md:266` | library.ts | 无法判定 | 引文片段「library.ts」为短串且被引文件中不存在，疑非引文 |
| `team/write-log.md:743` | `世界系统.md:768` | dimension-wall.ts | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/write-log.md:745` | `app/reports/impl-c-batch7.md:115` | 1521 字节 | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:745` | `定义层.md:209` | 术语表.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:746` | `初始化清单.md:284` | 取最后一对 | 行号错位 | 引文实际在 L295（所标 L284） |
| `team/write-log.md:754` | `刺激与接口.md:144` | 目标｜依据 | 无法判定 | 引文过短（4 字：目标依据）且被引文件中不存在 |
| `team/write-log.md:765` | `初始化清单.md:48` | = 基线值 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/write-log.md:765` | `世界预设库.md:134` | 初始天气 | 逐字命中 | 所标行含引文（逐字）｜短引文≤5 字，命中证据弱 |
| `team/write-log.md:765` | `app/reports/preset-lib-onepage-v2.md:61` | 待你拍（8 条，裁完这页才算真可用） | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:767` | `team/write-log.md:731` | team/INDEX.md | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:771` | `参数清单.md:1108` | L316／L967／L971 | 无法判定 | 所标行及其 ±6 行内找不到该引文；被引文件全篇覆盖 0%（需人工复核） |
| `team/write-log.md:777` | `team/spec-ui-answers.md:36` | C2 | 无法判定 | 引文过短（2 字：C2），不足以比对 |
| `team/write-log.md:779` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:779` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/write-log.md:781` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:781` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/write-log.md:782` | `team/spec-ui-answers.md:68` | ui-api-mobile.ts | 逐字命中 | 所标行含引文（逐字） |
| `team/write-log.md:782` | `team/spec-ui-answers.md:68` | 217 | 无法判定 | 引文过短（3 字：217），不足以比对 |
| `team/write-log.md:783` | `team/spec-ui-answers.md:68` | app/src/adapters/ui-api-mobile.ts | 行号错位 | 引文实际在 L40（所标 L68） |
| `team/write-log.md:799` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
| `team/write-log.md:800` | `app/reports/impl-partial-12.md:7` | 14 行 | 无法判定 | 引文过短（3 字：14行），不足以比对 |
