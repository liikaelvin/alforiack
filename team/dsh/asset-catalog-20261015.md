# 资产总目录（机器产出 · 只读）

> 本件由脚本生成：**只放标题／表头／行号／指纹／体积，不含任何正文**。

## 0 · 用法、复跑与口径

**生成器**：`team/tools/asset-cortex.mjs`（只读 · ESM · 零依赖 · 不 spawn 子进程）
**复跑命令**：
```
node team/tools/asset-cortex.mjs --all
```
**幂等验证**（重算一遍与磁盘逐字节比对，不写盘）：
```
node team/tools/asset-cortex.mjs --all --verify
```
**幂等口径**：产出件不含时间戳；扫描顺序＝文件路径字节序＋行号序；自身产出件排除在扫描外。
**取舍理由**：主件上限 60 KB（任务口径）；超限时按 full→l1→counts 阶梯降级，档位写在下面「本件档位」里。
**取段方式**：先用「资产总表」挑文件，再 `node team/tools/asset-cortex.mjs <file>` 或 `node team/tools/asset-search.mjs heads <file>` 按行号取段。
**明细件**：`team/tools/asset-catalog-detail-20261015.md`（逐标题全量明细；非必要不要整份读）。

**扫描范围**：根目录 `*.md` 41 份 ＋ `team/**/*.md` 134 份 － 自身产出件 4 条 ⇒ **入册 175 份**。
**自身产出件（已排除）**：`team/dsh/asset-catalog-20261015.md`、`team/tools/asset-catalog-detail-20261015.md`、`team/dsh/code-map-20261015.md`、`team/tools/code-map-detail-20261015.md`。
**合计**：52181 行 · 5063251 字节 · 标题 3730 条 · 表格 1366 张。
**本件档位**：`l1`（全量逐标题明细超预算 ⇒ 明细拆到明细件）。
**明细件**：`team/tools/asset-catalog-detail-20261015.md` · 324328 字节 · 5459 行 · sha256-16 `bb5fe1eab5496b53`（指纹＝磁盘上那一份，含末尾换行）。
**未解码文件**（含 U+FFFD，标题清单记 0）：无。

## 1 · 资产总表（文件级一行）

| # | 文件 | 行 | 字节 | sha256-16 | 标题 | 表格 |
|---:|---|---:|---:|---|---:|---:|
| 1 | `AGENTS.md` | 19 | 1570 | `c6587aaab796dfca` | 3 | 0 |
| 2 | `PLAN-run-mv7ukoml-d5wq.md` | 208 | 22279 | `1836c62a8e348d24` | 20 | 6 |
| 3 | `dsh-plugins-table.md` | 193 | 12987 | `1d2ec937bd2642d3` | 16 | 13 |
| 4 | `team/HANDOVER.md` | 162 | 40821 | `98199b51e339172e` | 17 | 2 |
| 5 | `team/INDEX.md` | 713 | 138009 | `aa60f79c2f872f0c` | 15 | 13 |
| 6 | `team/NEXT-LEAD-PROMPT.bak-20261014-newteam.md` | 57 | 8881 | `7562d466a6c93915` | 8 | 0 |
| 7 | `team/NEXT-LEAD-PROMPT.md` | 116 | 14968 | `7d1cb221f7961a4c` | 9 | 1 |
| 8 | `team/asks/INDEX.md` | 54 | 5309 | `c45f302131380b5b` | 1 | 1 |
| 9 | `team/asks/OQ-1.md` | 17 | 1683 | `b3dba31b86dc8e7b` | 1 | 0 |
| 10 | `team/asks/Q-001.md` | 19 | 3199 | `7b793403b63a2fbf` | 1 | 0 |
| 11 | `team/asks/Q-002.md` | 19 | 3238 | `c13432efbaab633b` | 1 | 0 |
| 12 | `team/asks/Q-003.md` | 11 | 798 | `5f8874a3e2c75053` | 1 | 0 |
| 13 | `team/asks/Q-004.md` | 12 | 1602 | `022b2badad1cf750` | 1 | 0 |
| 14 | `team/asks/Q-005.md` | 13 | 1512 | `24f71b851add4836` | 1 | 0 |
| 15 | `team/asks/Q-006.md` | 8 | 791 | `4a89f553abd925da` | 1 | 0 |
| 16 | `team/asks/Q-007.md` | 5 | 827 | `7dbdf3d78b9f6420` | 1 | 0 |
| 17 | `team/asks/Q-008.md` | 13 | 707 | `c81e8469b1b85944` | 1 | 0 |
| 18 | `team/asks/Q-009.md` | 12 | 1371 | `d6d16528b177eda2` | 1 | 0 |
| 19 | `team/asks/Q-010.md` | 30 | 2152 | `d0e0c53640bf1b17` | 0 | 0 |
| 20 | `team/asks/Q-011.md` | 14 | 1505 | `27d629879723aadb` | 1 | 0 |
| 21 | `team/asks/Q-012.md` | 231 | 24086 | `d18984a44abfd8b5` | 6 | 3 |
| 22 | `team/asset-index.md` | 4720 | 250198 | `6173cea5aa08fdc2` | 420 | 0 |
| 23 | `team/asset-manifest.md` | 435 | 62332 | `4eb491bedc353411` | 0 | 1 |
| 24 | `team/closure-check-addressing.md` | 46 | 3374 | `7ca0a41c3137ee3b` | 7 | 0 |
| 25 | `team/closure-pending-rulings.md` | 73 | 11358 | `2f8323ca993c405d` | 8 | 2 |
| 26 | `team/closure-remaining.md` | 4 | 248 | `eb73042973b1e82c` | 1 | 0 |
| 27 | `team/closure-rulings.md` | 91 | 9596 | `66d6b9927886029f` | 5 | 3 |
| 28 | `team/closure-sweep.md` | 91 | 12058 | `c99f7e7b8ecff729` | 5 | 3 |
| 29 | `team/design-gaps.md` | 178 | 37833 | `4599d4625eecf63f` | 8 | 7 |
| 30 | `team/design-init-flow.md` | 50 | 5089 | `fb8fe554411a9e49` | 5 | 1 |
| 31 | `team/design-remote-access.md` | 58 | 4969 | `f799ef2c91ef7f73` | 7 | 2 |
| 32 | `team/design-user-psychology.md` | 114 | 11762 | `d7724b1ff5e36b73` | 8 | 3 |
| 33 | `team/dev-brief.md` | 330 | 36012 | `cf05caf5a8703ef4` | 55 | 3 |
| 34 | `team/dsh/_bak-NEXT-LEAD-PROMPT-20261015.md` | 92 | 11742 | `fd25b98276b4b044` | 9 | 0 |
| 35 | `team/dsh/asset-digest-20261015.md` | 126 | 18573 | `2eb41a47ac9f8866` | 9 | 2 |
| 36 | `team/dsh/context-budget.md` | 156 | 12190 | `3c5425ee5bdbda19` | 10 | 6 |
| 37 | `team/dsh/decision-world-seed-20261015.md` | 87 | 17784 | `b74fff283922da10` | 6 | 4 |
| 38 | `team/dsh/handoff-asset-annotations-20261015.md` | 38 | 3742 | `b7a3db90ef21d250` | 4 | 0 |
| 39 | `team/dsh/handoff-ledger-2-20261015.md` | 73 | 6119 | `cfa8077ca2fba579` | 9 | 2 |
| 40 | `team/dsh/handoff-ledger-20261015.md` | 65 | 5984 | `f13c5af5a0adccd5` | 5 | 0 |
| 41 | `team/dsh/numeric-derivability-20261015.md` | 117 | 17855 | `fb263bb5830bb0fd` | 11 | 4 |
| 42 | `team/dsh/numeric-intervals-20261015.md` | 153 | 19504 | `099aa4921466b90e` | 10 | 5 |
| 43 | `team/dsh/plan-20261015-run-mv7v5hxi.md` | 201 | 20680 | `05430eb10e03aa17` | 13 | 3 |
| 44 | `team/dsh/plugin-ops.md` | 122 | 10471 | `92ff8deef088ad8c` | 15 | 3 |
| 45 | `team/dsh/remaining-work-20261015.md` | 94 | 18905 | `f85985731be737f1` | 7 | 4 |
| 46 | `team/dsh/world-triage-20261015.md` | 141 | 24997 | `a2b791a1e545ac21` | 11 | 7 |
| 47 | `team/eng-outline.md` | 137 | 8989 | `a551186a86b65f67` | 15 | 6 |
| 48 | `team/eng-standards.md` | 109 | 12865 | `c60c217005cf46ad` | 10 | 2 |
| 49 | `team/env-deps.md` | 35 | 9068 | `017d34c3153349b3` | 4 | 1 |
| 50 | `team/explore/init-chain-actual.md` | 115 | 11596 | `e574c0cecc1dd6ac` | 10 | 7 |
| 51 | `team/explore/tools-env-dev.md` | 134 | 14040 | `d4bf11229e90278a` | 11 | 6 |
| 52 | `team/explore/tools-env-expert.md` | 115 | 11298 | `8daa5d0bf373d3d6` | 10 | 1 |
| 53 | `team/explore/tools-env-verifier.md` | 168 | 15144 | `14161e21865fa404` | 13 | 4 |
| 54 | `team/external-ref-policy.md` | 75 | 6950 | `483646e76a49420a` | 7 | 3 |
| 55 | `team/guide-phone-connect.md` | 96 | 8672 | `4ee2df5626b1cf24` | 9 | 4 |
| 56 | `team/id-authority.md` | 43 | 3497 | `9a2d431cd4685b2f` | 5 | 1 |
| 57 | `team/impl-readiness-init.md` | 192 | 22016 | `15fc3209f6bdfda8` | 16 | 9 |
| 58 | `team/intent-baseline.md` | 236 | 13941 | `9bf04d3432e70899` | 21 | 1 |
| 59 | `team/old-code-foundation-review.md` | 107 | 7690 | `7b48a1bd714c2054` | 8 | 7 |
| 60 | `team/pending-numbers.md` | 182 | 16437 | `8555e76d12e5d46b` | 11 | 8 |
| 61 | `team/research/asset-safety-01.md` | 152 | 15908 | `6da916cb2d732731` | 14 | 6 |
| 62 | `team/research/crash-postmortem-01.md` | 118 | 12448 | `1712f6ae6927ff19` | 16 | 4 |
| 63 | `team/research/derived-vs-base-01.md` | 77 | 11587 | `f8f489f9ba7e39ed` | 4 | 2 |
| 64 | `team/research/dimension-wall-01.md` | 88 | 10542 | `3972a4a231f20e83` | 7 | 3 |
| 65 | `team/research/ecr-norm-anchor-01.md` | 217 | 20750 | `44a1c7a5b0a4fd3c` | 23 | 4 |
| 66 | `team/research/local-model-01.md` | 222 | 20820 | `f03790a2acda0db6` | 26 | 6 |
| 67 | `team/research/local-model-inference-check.md` | 99 | 6138 | `6a5754efa31e483c` | 10 | 4 |
| 68 | `team/research/methods-01.md` | 602 | 65791 | `df79bc5217bf19d4` | 57 | 2 |
| 69 | `team/research/personality-taxonomy-01.md` | 125 | 15664 | `3262687c316b06b4` | 8 | 6 |
| 70 | `team/research/plugin-runtime-01.md` | 279 | 33929 | `9d4fc2e22873885f` | 29 | 1 |
| 71 | `team/research/q011-values-method-01.md` | 183 | 21640 | `3fb69197bbf8d66a` | 22 | 2 |
| 72 | `team/research/radar-chart-01.md` | 156 | 16503 | `6888f7432cf4c714` | 17 | 3 |
| 73 | `team/research/seed-mechanism-01.md` | 63 | 8287 | `bce7c9725bf63847` | 7 | 3 |
| 74 | `team/research/stage6-demo-prompt-ab.md` | 113 | 7645 | `199a6143b5906d8d` | 12 | 4 |
| 75 | `team/research/stage6-real-trigger-run.md` | 175 | 10274 | `b2b2197b1608183c` | 17 | 5 |
| 76 | `team/roles/README.md` | 99 | 13008 | `79151ba25556bc3d` | 7 | 1 |
| 77 | `team/roles/archivist.md` | 89 | 7180 | `b9a408b61fb66ed7` | 6 | 1 |
| 78 | `team/roles/verifier.md` | 94 | 8191 | `256ab0fe99e91383` | 6 | 1 |
| 79 | `team/run-snapshot.md` | 63 | 5124 | `ab1cd45a40d923f5` | 6 | 0 |
| 80 | `team/sample-check-stage61.md` | 28 | 2722 | `9367687684d9b85d` | 3 | 2 |
| 81 | `team/sample-check.md` | 90 | 6861 | `bb7b47bb20532ae1` | 10 | 8 |
| 82 | `team/sample-standardization.md` | 107 | 12471 | `2a80b1bf03cf4e2b` | 8 | 6 |
| 83 | `team/samples/archive-d1-standardized.md` | 124 | 10651 | `c7997125c05b2549` | 14 | 0 |
| 84 | `team/session-defects.md` | 82 | 41493 | `03fc4c2821f266d7` | 1 | 1 |
| 85 | `team/spec-connect.md` | 57 | 4198 | `6f1833996205a9dc` | 8 | 2 |
| 86 | `team/spec-context.md` | 79 | 9015 | `6806199775153cbf` | 6 | 3 |
| 87 | `team/spec-extract-realpath.md` | 183 | 20722 | `3f9941b01e42099b` | 16 | 11 |
| 88 | `team/spec-funcmod-outline.md` | 101 | 11689 | `f48bdd84956a6ca6` | 8 | 4 |
| 89 | `team/spec-init-chain.md` | 129 | 11333 | `b558696c352c8056` | 15 | 9 |
| 90 | `team/spec-init-options.md` | 109 | 13687 | `d34c6e9eb94699a6` | 7 | 3 |
| 91 | `team/spec-init-parallel.md` | 80 | 9923 | `c4deb168e63cc8b6` | 7 | 1 |
| 92 | `team/spec-init-visibility.md` | 144 | 16415 | `b4f5b2118fbbf24d` | 11 | 8 |
| 93 | `team/spec-mobile-client.md` | 93 | 10755 | `28791c9667025fd7` | 9 | 4 |
| 94 | `team/spec-model-attestation.md` | 98 | 8859 | `0dd4e225e4aef75b` | 9 | 4 |
| 95 | `team/spec-param-29.md` | 91 | 10984 | `0b0c2ed822a3398e` | 6 | 2 |
| 96 | `team/spec-param-basis.md` | 115 | 12740 | `36674226cc61d4b1` | 8 | 3 |
| 97 | `team/spec-plugin-paths.md` | 104 | 9971 | `d75a9e853b354ba5` | 13 | 5 |
| 98 | `team/spec-plugin-permissions.md` | 122 | 14519 | `d25cf5da38e46e87` | 14 | 3 |
| 99 | `team/spec-plugin-runtime.md` | 237 | 41302 | `94a22c5db615de56` | 17 | 15 |
| 100 | `team/spec-poststage.md` | 87 | 8128 | `5f0189db16ddcceb` | 11 | 3 |
| 101 | `team/spec-prereq-asem-bias.md` | 59 | 7420 | `bb5992edaa665f92` | 5 | 3 |
| 102 | `team/spec-stage0.md` | 144 | 13577 | `6e14618d51c83ac1` | 16 | 8 |
| 103 | `team/spec-stage1.md` | 64 | 7863 | `28f67a0285edbe7e` | 6 | 3 |
| 104 | `team/spec-stage2-appendix.md` | 142 | 15234 | `0a7ee7652d708621` | 8 | 6 |
| 105 | `team/spec-stage2.md` | 70 | 8123 | `c186883effbc4f0f` | 7 | 4 |
| 106 | `team/spec-stage3-appendix.md` | 118 | 11475 | `d5a8dd48ab1dbfa7` | 10 | 8 |
| 107 | `team/spec-stage3.md` | 126 | 15030 | `466a02143e77c54c` | 11 | 6 |
| 108 | `team/spec-stage4.md` | 127 | 13748 | `3af8f3f2896a4bc6` | 17 | 6 |
| 109 | `team/spec-stage5.md` | 81 | 9705 | `f78af770f9d13115` | 11 | 5 |
| 110 | `team/spec-stage6.md` | 75 | 9420 | `de13915de14a323d` | 9 | 4 |
| 111 | `team/spec-stage8.md` | 198 | 19519 | `907ad2ddb78df882` | 20 | 4 |
| 112 | `team/spec-stage9.md` | 75 | 5908 | `75bcefd1bb494319` | 11 | 4 |
| 113 | `team/spec-ui.md` | 222 | 32214 | `b7efcab8e411db1f` | 18 | 13 |
| 114 | `team/spec-value-layer.md` | 179 | 17922 | `eafed79a2a562b79` | 18 | 8 |
| 115 | `team/spec-world-params.md` | 93 | 10977 | `53378b66033c22de` | 7 | 3 |
| 116 | `team/spec-world-presets.md` | 284 | 33716 | `8986e3f9504f8e28` | 24 | 10 |
| 117 | `team/status.md` | 206 | 18545 | `c89ad46bfff969a0` | 20 | 2 |
| 118 | `team/sync/asset-provenance-map.md` | 112 | 12350 | `e026f41513cfa86e` | 7 | 5 |
| 119 | `team/sync/stage6-trigger-history.md` | 115 | 12239 | `dab3da40cb7e79bf` | 11 | 5 |
| 120 | `team/sync/sync-01-baseline.md` | 107 | 13854 | `e781a59568730583` | 6 | 4 |
| 121 | `team/team-charter.md` | 114 | 13346 | `2154dfa584eac39e` | 7 | 4 |
| 122 | `team/terminology-alignment.md` | 65 | 6412 | `388659d07e6dc46d` | 7 | 3 |
| 123 | `team/theory-ledger.md` | 5974 | 913105 | `f006e861ed663206` | 525 | 16 |
| 124 | `team/theory-usage-charter.md` | 108 | 12368 | `e93440ed68320639` | 7 | 3 |
| 125 | `team/tools/README.md` | 302 | 51158 | `77330a2c40927cf9` | 16 | 4 |
| 126 | `team/tools/fixtures/sample-a.md` | 29 | 523 | `002aa7e4794f5b85` | 6 | 0 |
| 127 | `team/tools/fixtures/sub/sample-b.md` | 15 | 235 | `e720e752e23d2764` | 4 | 0 |
| 128 | `team/ui-interface-inventory.md` | 101 | 11156 | `83686f0ee1b72244` | 10 | 8 |
| 129 | `team/value-range-refs.md` | 19 | 1392 | `12b016978112cbee` | 2 | 1 |
| 130 | `team/values-proposal-g012.md` | 41 | 3410 | `cdf5ae05c908f626` | 8 | 1 |
| 131 | `team/values-proposal-q005-attach.md` | 43 | 3856 | `2997fc69e97cb0e4` | 7 | 0 |
| 132 | `team/values-proposal-q005.md` | 25 | 2134 | `361d268475c7b2d5` | 5 | 0 |
| 133 | `team/values-proposal-stage3.md` | 128 | 14589 | `91a55b8207e5f08c` | 10 | 8 |
| 134 | `team/verifier-parse-trace.md` | 156 | 8363 | `e3f7f2639ba45986` | 9 | 2 |
| 135 | `team/verify-recipes.md` | 98 | 8559 | `f60af27dc233eea0` | 9 | 1 |
| 136 | `team/write-log-status.md` | 53 | 4218 | `0c2b8d2b186bf0d5` | 7 | 2 |
| 137 | `team/write-log.md` | 675 | 709828 | `94f250c6fea9cbec` | 12 | 7 |
| 138 | `三部分架构.md` | 797 | 32666 | `878e22944eb6cf2a` | 45 | 26 |
| 139 | `世界标签库.md` | 302 | 11311 | `db40188ae3e5d1b9` | 13 | 24 |
| 140 | `世界系统.md` | 926 | 35647 | `6bbdea1e3ed80e07` | 57 | 34 |
| 141 | `世界预设库.md` | 152 | 6968 | `20f79b7c33edfd8c` | 8 | 9 |
| 142 | `人格分类.md` | 483 | 56858 | `1c211273b605e2d5` | 31 | 21 |
| 143 | `人格分类学调研.md` | 944 | 81129 | `5be017d63bb2fdde` | 74 | 28 |
| 144 | `人格原型库.md` | 922 | 72465 | `cc035fbf028d0be5` | 45 | 39 |
| 145 | `修订档案.md` | 300 | 12766 | `7cb6abd6aea4b766` | 20 | 13 |
| 146 | `初始化清单.md` | 392 | 21089 | `4fa167a70cc8fe93` | 27 | 15 |
| 147 | `刺激与接口.md` | 1327 | 65036 | `0e713fc2d9fc094b` | 50 | 37 |
| 148 | `功能模块.md` | 301 | 15168 | `bec6756cc9dd1e06` | 24 | 15 |
| 149 | `参数清单.md` | 1080 | 57278 | `97c7c888204f87fd` | 55 | 39 |
| 150 | `变量关系表.md` | 466 | 28294 | `b956bfc88b11348c` | 18 | 17 |
| 151 | `变量列表.md` | 348 | 13584 | `9ebcefaf970f6ba3` | 27 | 21 |
| 152 | `变量定义.md` | 1186 | 47419 | `1bc309ebb7fcf8e9` | 52 | 31 |
| 153 | `团队.md` | 364 | 17797 | `9d3fc9949f2a1b2e` | 36 | 19 |
| 154 | `墓碑.md` | 159 | 7474 | `73b615c8483df5cc` | 10 | 8 |
| 155 | `定义层.md` | 757 | 37209 | `23c51bb070321000` | 30 | 22 |
| 156 | `感情更新机制.md` | 931 | 38405 | `e1800be13851763c` | 49 | 27 |
| 157 | `收束报告.md` | 165 | 7582 | `170bee0b586d0e39` | 13 | 10 |
| 158 | `文档索引.md` | 587 | 28745 | `a0f3ae994ad611a2` | 28 | 10 |
| 159 | `施工决策.md` | 821 | 50235 | `b405036c493cbf23` | 71 | 32 |
| 160 | `日记系统.md` | 713 | 29539 | `a432e714839a95f7` | 47 | 30 |
| 161 | `术语表.md` | 823 | 39673 | `16133f3506718a34` | 36 | 29 |
| 162 | `档案编译规范.md` | 869 | 60719 | `205cecf87e32c3af` | 57 | 43 |
| 163 | `模块审计待处置.md` | 269 | 16539 | `4a645d392f4df6a7` | 19 | 16 |
| 164 | `派生量与动力学.md` | 745 | 28764 | `f1d1314059d834f6` | 41 | 27 |
| 165 | `理论总纲.md` | 1224 | 54746 | `5d74687cc1779a78` | 53 | 30 |
| 166 | `系统架构.md` | 421 | 15941 | `3809c464c208379a` | 28 | 14 |
| 167 | `落地顺序.md` | 495 | 26946 | `d57e6b63f6285c50` | 36 | 18 |
| 168 | `蓝安安-与DeepSeek讨论-大肥鱼起源.md` | 345 | 30368 | `39a47075f0875583` | 0 | 0 |
| 169 | `蓝安安-设计转折梳理.md` | 130 | 9170 | `20db9eadcc3d5ac1` | 7 | 1 |
| 170 | `角色初始化.md` | 456 | 21858 | `b40e5bd78148ad11` | 25 | 15 |
| 171 | `记忆系统.md` | 734 | 31303 | `01edfeeb871414fa` | 56 | 23 |
| 172 | `读文档的顺序.md` | 18 | 798 | `689378d793001db6` | 1 | 0 |
| 173 | `量化层设计.md` | 580 | 24195 | `14e246b72723d53a` | 26 | 15 |
| 174 | `错题本.md` | 2780 | 127226 | `0a92db6c9e5272a1` | 197 | 100 |
| 175 | `项目现状.md` | 727 | 63110 | `2b844f78ddeedbe7` | 26 | 18 |

## 2 · 章节标题与表格表头

（本档只列**一级标题**；全部级别（H1–H6）＋表格表头的全量明细在明细件里。）

- `AGENTS.md`：L1 AGENTS.md
- `PLAN-run-mv7ukoml-d5wq.md`：L1 精化后的计划 · 新 Lead 接手轮（新插件规范成文 + 台账登记 + 独立核验）
- `dsh-plugins-table.md`：L1 DSH 插件速查表
- `team/HANDOVER.md`：L1 交班页 · 给下一任 Lead
- `team/INDEX.md`：L1 team/ 权威索引与自检（INDEX）
- `team/NEXT-LEAD-PROMPT.bak-20261014-newteam.md`：L1 给下一任 Lead 的开工提示词（可直接粘贴给新会话）
- `team/NEXT-LEAD-PROMPT.md`：L1 给下一任 Lead 的开工提示词（可直接粘贴给新会话）
- `team/asks/INDEX.md`：L1 所有者提问卡片 · 索引
- `team/asks/OQ-1.md`：L1 OQ-1 界面上「呈现她」：只到「此刻」，还是也要看得见「一路走来的变化」
- `team/asks/Q-001.md`：L1 Q-001 这个软件到底是什么，以哪一份说法为准
- `team/asks/Q-002.md`：L1 Q-002 发生过的事，能不能退回去
- `team/asks/Q-003.md`：L1 Q-003 要不要先接通「她因长期经历而变」这条路
- `team/asks/Q-004.md`：L1 Q-004 她的「特点」怎么变成数值
- `team/asks/Q-005.md`：L1 Q-005 每类角色的「默认值表」怎么来
- `team/asks/Q-006.md`：L1 Q-006（已答 · 关闭）
- `team/asks/Q-007.md`：L1 Q-007（已撤回）
- `team/asks/Q-008.md`：L1 Q-008 插件留下的痕迹：留着还是一并清掉
- `team/asks/Q-009.md`：L1 Q-009 出厂默认值表：先做一套通用的，还是等分好类再做
- `team/asks/Q-010.md`：（无一级标题）
- `team/asks/Q-011.md`：L1 Q-011 出厂默认值：按四类各给一套，还是按两个坐标插值
- `team/asks/Q-012.md`：L1 Q-012 三份「疑似凭据」文件：命中行提给所有者看
- `team/asset-index.md`：（无一级标题）
- `team/asset-manifest.md`：（无一级标题）
- `team/closure-check-addressing.md`：L1 回查：「角色对用户的称呼」逻辑闭环（含抽原文）
- `team/closure-pending-rulings.md`：L1 待裁定栏账：把"还等一个判决的"全部提上来（closure-pending-rulings）
- `team/closure-remaining.md`：L1 [墓碑] 本件已归入归档
- `team/closure-rulings.md`：L1 扫尾巴：带裁定的全部提上来（closure-rulings）
- `team/closure-sweep.md`：L1 尾巴清算：按现状重审未闭环总表（closure-sweep）
- `team/design-gaps.md`：L1 待补设计清单（design-gaps）
- `team/design-init-flow.md`：L1 角色初始化：完整流程（档案进 → 她的初始状态出）
- `team/design-remote-access.md`：L1 远程接入：让手机在没有同一个局域网时也能连到电脑（方案 ＋ 待你拍板项）
- `team/design-user-psychology.md`：L1 用户心理学：立为设计维度（design-user-psychology）
- `team/dev-brief.md`：L1 团队简报（实现者 / 验证者可读）
- `team/dsh/_bak-NEXT-LEAD-PROMPT-20261015.md`：L1 给下一任 Lead 的开工提示词（可直接粘贴给新会话）
- `team/dsh/asset-digest-20261015.md`：L1 资产摘要（压缩版蓝图）· asset-digest
- `team/dsh/context-budget.md`：L1 上下文保护四道闸（团队构造 · 文档未载）
- `team/dsh/decision-world-seed-20261015.md`：L1 决策件 · 世界「种子」＝参考 Minecraft（decision-world-seed）
- `team/dsh/handoff-asset-annotations-20261015.md`：L1 资产侧标注提案（过期条目 ①②）· handoff-asset-annotations-20261015
- `team/dsh/handoff-ledger-2-20261015.md`：L1 交办件 · 三件「在册复核」＋ `T-339` 提案（handoff-ledger-2-20261015）
- `team/dsh/handoff-ledger-20261015.md`：L1 交办件 · 「账本 ＋ 索引」提案（handoff-ledger-20261015）
- `team/dsh/numeric-derivability-20261015.md`：L1 四量可推性查档（numeric-derivability）——「函数算的，还是要人给？」
- `team/dsh/numeric-intervals-20261015.md`：L1 A2 数值区间提案 ＋ A6「余 19 条」逐条点名（numeric-intervals）
- `team/dsh/plan-20261015-run-mv7v5hxi.md`：L1 性质说明（2026-10-15 档案官补记，本段为新增；以下正文一字未改） · L9 PLAN · run-mv7v5hxh-1o2e —— 插件操作规范（拆两段）＋登记＋独立核验
- `team/dsh/plugin-ops.md`：L1 DSH 插件操作规范
- `team/dsh/remaining-work-20261015.md`：L1 剩余工作总表（remaining-work）· 2026-10-15
- `team/dsh/world-triage-20261015.md`：L1 世界模块 · 「金子／烂摊子／过期」三态对账 ＋ 初始化机制查清（world-triage）
- `team/eng-outline.md`：L1 工程大纲 · 第一版
- `team/eng-standards.md`：L1 工程标准（eng-standards）：结构红线 ＋ BUG 修法 ＋ 防屎山机检
- `team/env-deps.md`：L1 环境依赖清单（env-deps）——「环境变化要同步」用
- `team/explore/init-chain-actual.md`：L1 初始化链路在盘上的实况（`task-54`，dev-core · **只读实测**）
- `team/explore/tools-env-dev.md`：L1 探索①（dev-core）：环境与工具链盘点 ＋ 可执行入口清单 ＋ 红线
- `team/explore/tools-env-expert.md`：L1 探索③ · expert：任务边界与落库格式 ＋ 可用工具 ＋ 下一阶段取证候选
- `team/explore/tools-env-verifier.md`：L1 探索②（verifier）：核验手段与工具清单 ＋ 三件套最小范例 ＋ 分账纪律
- `team/external-ref-policy.md`：L1 外部文献的管理办法（资产里怎么规定的）
- `team/guide-phone-connect.md`：L1 手机怎么连电脑：给所有者看的说明（不含术语）
- `team/id-authority.md`：L1 权威 id 清单（task-62）
- `team/impl-readiness-init.md`：L1 实现前置清单：初始化链「照做即可」（impl-readiness-init）
- `team/intent-baseline.md`：L1 意图基线（intent-baseline）
- `team/old-code-foundation-review.md`：L1 旧代码地基定向复查（task-8）
- `team/pending-numbers.md`：L1 需要数值但文档留空 —— 一次列全（pending-numbers）
- `team/research/asset-safety-01.md`：L1 资产安全盘点 ＋ 防污染基线（asset-safety-01）
- `team/research/crash-postmortem-01.md`：L1 崩溃复盘（crash postmortem）：桌面界面进程 OOM（2026-10-13）
- `team/research/derived-vs-base-01.md`：L1 派生值 vs 基础参数：9 项核查 ＋ 外部理论使用条例重述（derived-vs-base-01）
- `team/research/dimension-wall-01.md`：L1 次元壁：是什么／有没有实现／插件产出是否已走它（dimension-wall-01）
- `team/research/ecr-norm-anchor-01.md`：L1 ecr-norm-anchor-01 · 核实：ECR-R 常模能否用作出厂值的锚
- `team/research/local-model-01.md`：L1 local-model-01 · 本地模型落地可行性（无直连外网条件下怎么把模型包弄进来）
- `team/research/local-model-inference-check.md`：L1 local-model-inference-check · 本地模型推理可行性验证（阶段 6 硬前置，task-72）
- `team/research/methods-01.md`：L1 methods-01 · 外部方法学取证（expert） · L17 Q1 · 定点/整数算术的舍入语义惯例（台账 G-015） · L110 Q2 · 浮点实现比对的容差惯例（台账 G-013） · L205 Q3 · 用 OU 过程 / lag-1 自相关反推时间常数（台账 G-012） · L255 Q4 · 一致率阈值的惯例（台账 G-010） · L305 Q5 · 距离度量与量纲处理（台账 G-008） · L410 Q6 · 情绪/情感动力学类参数的常见取值范围（Lead 追加） · L492 附录 A · 计数与解析自查（expert 复跑，可复现） · L532 附录 B · 与 verifier 的两侧对齐（只读复跑，2026-10-12）
- `team/research/personality-taxonomy-01.md`：L1 personality-taxonomy-01 · Q-010 取证：6 个候选的对外资料
- `team/research/plugin-runtime-01.md`：L1 外部做法调研 · 插件运行时（热插拔生命周期／隔离边界／存档绑定）
- `team/research/q011-values-method-01.md`：L1 q011-values-method-01 · 外部取证：Q-011 可用的定值方法
- `team/research/radar-chart-01.md`：L1 radar-chart-01 · 初始化界面「雷达图画什么」：库内穷尽 ＋ 外部取证
- `team/research/seed-mechanism-01.md`：L1 依赖种子的部分：它们在世界模块的机制里吗？还算不算数？（seed-mechanism-01）
- `team/research/stage6-demo-prompt-ab.md`：L1 stage6-demo-prompt-ab · 演示件：同一人设、只改一个维度（主动 0.5 vs 0.9）的真模型输出…
- `team/research/stage6-real-trigger-run.md`：L1 stage6-real-trigger-run · 阶段 6 真触发：真模型跑一轮（成功 + 受控失败）
- `team/roles/README.md`：L1 角色卡（供**重建团队**用）
- `team/roles/archivist.md`：L1 岗位卡 · archivist（档案官）——**供预算耗尽时直接换人接手**
- `team/roles/verifier.md`：L1 岗位卡 · verifier（验证者）——**供预算耗尽时直接换人接手**
- `team/run-snapshot.md`：L1 运行快照（给所有者看的一页）
- `team/sample-check-stage61.md`：L1 抽验材料（Lead 指定两条 · task-61）
- `team/sample-check.md`：L1 抽验记录：三条引用的「两侧对照」
- `team/sample-standardization.md`：L1 现成档案的标准化（真实样本 → 标准形态）
- `team/samples/archive-d1-standardized.md`：L1 标准样本 001（**团队构造物**）：蓝安安设定表 → 标准档案形态
- `team/session-defects.md`：L1 本会话缺陷账（session-defects，`task-26` 团队建设包 · 第三块）
- `team/spec-connect.md`：L1 「接通」规格（编译产出 → 状态 → 注入）
- `team/spec-context.md`：L1 上下文工程立项稿（spec-context）
- `team/spec-extract-realpath.md`：L1 找路：让「②抽取」产出真实留档（`task-55`，**只找路、不跑**）
- `team/spec-funcmod-outline.md`：L1 功能模块层设计大纲（spec-funcmod-outline）
- `team/spec-init-chain.md`：L1 初始化链路六段成文 ＋ 所有者四问（spec-init-chain）
- `team/spec-init-options.md`：L1 初始化「固定选项」清单（spec-init-options）· **已批（所有者已准）**
- `team/spec-init-parallel.md`：L1 初始化流程·平行对齐表（spec-init-parallel）
- `team/spec-init-visibility.md`：L1 初始化可见性推导：初始化需要什么 ⇒ 用户必须看见什么（spec-init-visibility）
- `team/spec-mobile-client.md`：L1 手机端客户端 v0：契约（`task-117`）
- `team/spec-model-attestation.md`：L1 评估：运行期读模型自述（`/v1/models` 等）以补强「跑的是哪个权重」（`task-62`）
- `team/spec-param-29.md`：L1 出厂参数「29 项」逐项字段面（编号／名称／组／值域／依据）（spec-param-29）
- `team/spec-param-basis.md`：L1 ④「乙」路：逐项可推依据面（29 项四栏 ＋ 参照带边界 ＋ 区间形态）（spec-param-basis）
- `team/spec-plugin-paths.md`：L1 插件产出通路 ＋ 卸载痕迹：定形规格（spec-plugin-paths）
- `team/spec-plugin-permissions.md`：L1 插件权限与能力清单（spec-plugin-permissions）
- `team/spec-plugin-runtime.md`：L1 插件运行期热插拔：现状核对 ＋ 落地缺口清单 ＋ 可机检判据草稿
- `team/spec-poststage.md`：L1 「后段」完善：核清清单 ＋ 规格（产品壳／本地界面 ＋ 功能模块隔离与插件环境）
- `team/spec-prereq-asem-bias.md`：L1 补前置：ASEM 权重表头 ＋ `appr_bias` 压着的 `G-014`（spec-prereq-asem-bia…
- `team/spec-stage0.md`：L1 阶段 0 规格（脱敏 · 实现者与验证者可读）
- `team/spec-stage1.md`：L1 阶段 1 规格（精简版 · 实现者与验证者可读）
- `team/spec-stage2-appendix.md`：L1 阶段 2 判定式附录（spec-stage2-appendix）
- `team/spec-stage2.md`：L1 阶段 2 规格（精简版 · 实现者与验证者可读）
- `team/spec-stage3-appendix.md`：L1 阶段 3 判定式附录（spec-stage3-appendix）
- `team/spec-stage3.md`：L1 阶段 3 规格（数值层 + 轮内相位）
- `team/spec-stage4.md`：L1 阶段 4 规格：世界系统 ＋ 感知层（纯代码）
- `team/spec-stage5.md`：L1 阶段 5 规格：记忆系统 ＋ 日记系统
- `team/spec-stage6.md`：L1 阶段 6 规格：模型接线（含熔断乙真触发）
- `team/spec-stage8.md`：L1 阶段 8 规格：安全层 / 管理员层 / 开发者层
- `team/spec-stage9.md`：L1 阶段 9 规格：功能模块层
- `team/spec-ui.md`：L1 UI 规格（可视化窗口）：文档要求清单 ＋ 可冻结验收判据 ＋ 前置缺口
- `team/spec-value-layer.md`：L1 数值层定形：三组区间 ＋ `#20` 档位 ＋ `#21` 八列方向 ＋ `#29` 对应草案（spec-value-l…
- `team/spec-world-params.md`：L1 世界参数组（spec-world-params）· 只写规格、不改代码
- `team/spec-world-presets.md`：L1 世界预设库草稿规格（spec-world-presets）
- `team/status.md`：L1 项目现状小结
- `team/sync/asset-provenance-map.md`：L1 两队资产归属图 ＋「烂摊子」的可判形式（asset-provenance-map）
- `team/sync/stage6-trigger-history.md`：L1 阶段 6 真触发·历史回查（stage6-trigger-history）
- `team/sync/sync-01-baseline.md`：L1 同步①·项目沿革基线（sync-01-baseline）
- `team/team-charter.md`：L1 团队章程（负责关系与信息流转矩阵）· **已生效（所有者已准，2026-10-12）**
- `team/terminology-alignment.md`：L1 术语与命名权威对齐（task-60）
- `team/theory-ledger.md`：L1 理论问答台账（档案官 archivist 维护）
- `team/theory-usage-charter.md`：L1 理论体系使用规章（theory-usage-charter）
- `team/tools/README.md`：L1 team/tools —— 资产检索工具
- `team/tools/fixtures/sample-a.md`：L1 夹具甲:水果沙拉手册
- `team/tools/fixtures/sub/sample-b.md`：L1 夹具乙:茶饮速记
- `team/ui-interface-inventory.md`：L1 UI 前置：「接口齐全」清单（`task-106`；**只查与列清单，不改代码**）
- `team/value-range-refs.md`：L1 值域出处清单（只要位置；供 Lead 随机抽 3 条）
- `team/values-proposal-g012.md`：L1 数值合成规则推导提案（G-012）· 审批卡
- `team/values-proposal-q005-attach.md`：L2 出厂默认值提案（依恋四类 × 29 项）· 含审批卡
- `team/values-proposal-q005.md`：L2 出厂默认值表（Q-005＝A）推导提案 · 含前置结论
- `team/values-proposal-stage3.md`：L1 阶段 3 数值提议（第三版 · 按 L-43／L-44 修正，送增量复核）
- `team/verifier-parse-trace.md`：L1 verifier 解析空过：原始材料与成因对齐（task-45 补充）
- `team/verify-recipes.md`：L1 可执行验收命令（照抄用）
- `team/write-log-status.md`：L1 write-log 是什么 · 那条"文件差异警告"要不要紧（给你看的一页）
- `team/write-log.md`：L1 写入登记表（write-log）
- `三部分架构.md`：L1 三部分架构 · L12 一、三部分定义 · L175 二、三部分的关系 · L206 三、与现有文档的映射 · L227 四、长期记忆的按需读取 · L339 五、日记与长期记忆的关系 · L358 六、三处跨部分的东西 · L497 七、这份架构补上了什么 · L513 八、决定记录
- `世界标签库.md`：L1 世界标签库 · L10 一、自然环境(门外) · L133 二、人文环境(门内) · L262 三、十六种组合 · L293 四、本文状态
- `世界系统.md`：L1 世界系统 · L5 一、系统定位 · L83 二、感知层 · L310 三、更新机制 · L349 四、空间结构 · L393 五、天气系统 · L507 六、时间模型 · L556 七、事件流 · L628 八、更新顺序 · L656 九、次元壁:**用户连接角色世界的唯一通道**
- `世界预设库.md`：L1 世界预设库 · L9 一、它不是"几个预设",是**两组标签的乘积** · L32 二、两组怎么切(**正交切分**) · L51 三、自然环境标签 · L77 四、人文环境标签 · L103 五、组合规则 · L126 六、种子(硬要求不变) · L143 七、本文状态
- `人格分类.md`：L1 人格分类 · L14 一、两套定义 · L157 二、十四项的两列对照 · L214 三、哪几项现在还不能给数 · L290 三·五、分类学的三层选择(**本轮新增**) · L368 三·六、⚠️ 两条硬判据(**必须醒目**) · L406 四、分类工作接下来怎么做(**只开头,不展开**) · L443 五、本文自身的状态
- `人格分类学调研.md`：L1 人格分类学调研 · L18 §一 这份文档为什么存在 · L97 §二 我们要覆盖的 8 类参数 · L248 §三 逐理论评估 · L433 §四 动力学这一块的实证(**最重要的新增**) · L522 §五 依恋二维的单独评估 · L584 §六 已有的「人格 → 参数」做法 · L629 §七 ★ 对本库的设计影响(**本文档最重要的产出**) · L732 §八 三层推荐 · L776 §九 必须自己补的(没有来源能替) · L805 §十 证据薄弱 / 未取到 · L837 §十一 本文档的状态 · L938 附:本文档的生成约定(可删)
- `人格原型库.md`：L20 §一 定位 · L69 §二 三条硬判据 · L188 §三 切面设计 · L342 §四 原型清单 · L468 §五 结构映射表 ★ 主产出 · L760 §六 偏置(offset)怎么接 · L842 §七 本文状态
- `修订档案.md`：L1 修订档案 · L13 〇、总览 · L28 一、理论收尾:派生量与动力学 · L43 二、接线审计:13 处空洞 · L70 三、安全重写成「法律」 · L91 四、删除清单(**9 项**) · L110 五、次元壁:升级为一等公民 · L133 六、管理员 → **飞升即堕落** · L157 七、产品定位 · L176 八、开源化:去染色 · L212 九、新建两份工具文档 · L242 十、修正的文档自身错(**6 处,全靠机器扫描才查出来**) · L265 十一、方法层的错(**我的,记在这里防再犯**) · L279 十二、进行中 / 待完成 · L291 十三、本文件的地位
- `初始化清单.md`：L1 初始化清单 · L10 一、为什么需要这张清单 · L31 二、清单总表 · L56 三、逐层 · L157 四、用户的角色创建是**分步骤的** · L178 五、待裁 → ✅ **本轮五条全已定** · L275 五·五 ★ 29 项初始化产出的**标识符表**(单一源头) · L306 序	标识符	中文名	组	参数清单编号 · L383 六、本文状态
- `刺激与接口.md`：L2 刺激与接口 · L17 上篇 · 外界刺激 · L19 一、谁是「外界」 · L78 二、刺激能做什么,不能做什么 · L182 三、刺激 → 落点 总表 · L230 四、逐类展开 · L360 下篇 · 模块接口 · L362 五、模块接口清单 · L1293 六、这份文档对已有文档的改动 · L1312 七、两处删除
- `功能模块.md`：L1 功能模块 · L10 一、它在这个架构里的位置 · L70 二、判据:什么该是功能模块 · L98 三、硬约束(违反即拒绝挂载) · L112 四、挂载契约 · L141 五、功能模块的**用途**:把她的时间线接到用户现实的时间线上 · L184 六、候选住户名册(**待扫,不是决议**) · L203 七、本文状态 · L222 八、接口(**留白,插件以后再写**)
- `参数清单.md`：L1 参数清单 · L12 一、怎么读这张表 · L80 二、评价层 · L94 三、情绪层 · L116 四、派生量 · L129 五、表达层 · L145 六、感情层 · L232 七、动力学 · L269 八、记忆 · L322 九、世界 · L335 十、感知层 · L346 十一、日记与自我认知 · L362 十二、安全与权限 · L374 十三、依恋组 · L385 十四、人际层 · L417 十五、汇总 · L569 十六、这张表最有用的一处 · L597 十七、那 9 项的形状(**已定**)与新增的一项 · L1065 十八、本文自身的状态
- `变量关系表.md`：L1 变量关系表 · L11 一、五类(**按"谁产生它"分**) · L26 二、关系表 · L298 三、初始接入变量(**最小独立集**) · L405 四、四类**机器可查**的检查 · L421 五、那三次混用(**同一类错,犯了三次**) · L433 六、那四个候选:**已裁** · L459 七、本文自身的状态
- `变量列表.md`：L1 变量列表 · L14 一、怎么读 · L33 二、L1 · 评价层 `appr_` · L50 三、L2 · 情绪层 `emo_` · L97 四、L3 · 感情层 `aff_` · L133 五、L4 · 表达层 `exp_` · L154 六、L5 · 观测量 `obs_`(**不注入**) · L171 七、窗口统计量 `win_` ⚙ · L189 八、缓存 `cache_` · L201 九、世界 `world_`(**不属于角色**) · L219 十、感知层 `percept_`(**不是状态,是每轮算出的信号**) · L234 十一、动力学 `dyn_`(**是常量,不是变量**) · L252 十二、记忆 `mem_` · L280 十三、自我认知 `self_` · L291 十四、安全与权限 · L311 十五、汇总 · L342 十六、本文自身的状态
- `变量定义.md`：L1 变量定义 · L27 〇、上下游与时基(**对账用**) · L49 一、评价六维 `appr_` · L333 二、情绪十维 `emo_` · L543 三、表达六维 `exp_` · L837 四、感情层 `aff_`
- `团队.md`：L1 团队 · L9 一、为什么需要团队(先把它说准) · L33 二、三个角色 · L53 三、★ 铁律:写的人不能验自己的人 · L76 四、★ 设计者批什么(而这是唯一需要他的地方) · L95 五、为什么拆台人不由 Lead 验 · L114 六、而团队还缺一件东西(拆台人的第一件活) · L128 七、★ 第一轮的实测结论(而它改掉了章程里一条判错的) · L149 八、★ 第一轮暴露的一个洞(必须堵) · L157 九、修章(第一轮之后立的六条) · L173 十、★ 一条不变的原则(它来自那一轮最值钱的洞察) · L187 十一、★ 第二轮的形态改动(设计者:「全部用 api 不贵嘛」+「你来」) · L229 十二、★★ 交互闭环(设计者:「一并交由我过目,我需要掌握具体进度」) · L355 十三、本文状态
- `墓碑.md`：L1 墓碑 · L10 一、它是什么 · L31 二、里面有什么 —— 四件,分两层 · L79 三、它和「扫墓」的关系 · L98 四、✅ 已执行:**「AI 档案」已从全库删除** · L129 五、墓碑**不是**重编译的输入 · L149 六、本文状态
- `定义层.md`：L1 定义层 · L33 一、为什么这一层必须先建 · L52 二、定义模板 · L246 三、冲突清单:先把会混淆的地方找出来 · L281 四、实例:依恋组 · L705 五、取值范围(已决定:暂不固定) · L743 六、这一层带来的一个验收条件
- `感情更新机制.md`：L1 感情更新机制 · L9 〇、上下游与时基(**对账用**) · L37 一、基本原理 · L110 二、滑动窗口 · L209 三、两类更新 · L319 四、完整的拉动对应表 · L362 五、双向闭环 · L390 六、与 ASEM 校准的关系 · L428 七、三个问题的结论 · L525 八、情感基础值 · L634 十、相对论机制
- `收束报告.md`：L1 收束报告 · L9 一、两套校验器(工具已落盘) · L28 二、机械面:全清 · L43 三、理论面 · L100 三·五 ★ 而它顺带推翻了一处旧判据:关系阶段从「不注入」改为「注入」 · L127 四、本轮改动清单 · L141 五、还没结清的(**都不阻挡开工,但都该在动代码前结**) · L158 六、本文状态
- `文档索引.md`：L1 文档索引 · L16 一、两类文档(先分清) · L28 二、主线文档(25 份:19 个带圈序号 + 6 份新登记) · L348 三、依赖关系 · L414 四、建议阅读顺序 · L449 五、几个贯穿全项目的关键词 · L471 六、写作约定:**理论必须角色无关** · L556 七、归档 · L574 八、附:DSH 官方资料
- `施工决策.md`：L1 施工决策 · L12 一、★ 「每个状态更新都必须带时间戳」—— **哪些算「状态更新」** · L60 二、第一轮产物的处置(**设计者已裁:清掉**) · L81 三、★ 施工期间谁判什么(边界,防我自己越界) · L94 四、★ 即将判的(摊开给设计者,便于他随时拦) · L139 五、本文状态 · L303 六、★ 端口清单收口(**Lead 判 · 供落地顺序**) · L331 七、★ 三条收口(Lead 判) · L360 八、★★ 两处成环依赖(**契约人查出,Lead 记**) · L378 九、★ 废止依据属于规格,翻译只指过去 · L402 十、★ 修的东西不能复制被修的那个毛病 · L423 十一、★★ 错的那个东西不报错,它只是"不再看" · L475 十二、★ 数字 / 结论变了,先问"是谁造成的",再问"对不对" · L523 十三、★★★ 三次注入对照实验:注入「表达六维」有效,注入「情绪」无效 · L638 十四、阶段 0 的端口契约(`Llm` / `ClockSource` / `Scheduler` / `Store` … · L717 十五、29 / 32 的口径(**已结**)+ 阶段 1 的三条裁决 · L786 十六、★★ `#21` 称呼三阈值 = **人格参数**(判决)+ 一条比判决更可复用的方法
- `日记系统.md`：L1 日记系统 · L5 一、系统定位 · L21 一·五、上下游与时基(**对账用**) · L57 二、与记忆系统的根本区别 · L72 三、书写机制 · L260 四、存储与遗忘 · L309 五、与对话的关系 · L342 六、与三部分架构的对接 · L391 七、完整流程 · L428 八、关键原则 · L441 九、与现实对照 · L589 十、隐藏备份与「不可查验性」
- `术语表.md`：L1 术语表 · L13 一、命名规则 · L95 设计术语(**不是变量名,是体系自己的词**) · L126 二、完整术语表 · L772 三、两条由术语层带出来的硬约束 · L796 四、初始接入变量里那 9 个**新登**的标识符
- `档案编译规范.md`：L1 档案编译规范 · L10 一、定位 · L49 二、档案格式规范(子任务一) · L274 三、证据 schema(子任务二)★ · L439 四、抽取器 AI 的约束(子任务三) · L550 五、校验器(子任务五) · L629 六、冻结与留档(子任务六)★ · L777 七、本文状态 · L847 八、报告(**只报不改,本文档没有修改任何现有文档**) · L863 九、给下一个接手的人(一句话)
- `模块审计待处置.md`：L1 模块审计 · 待处置清单 · L10 一、跨文档口径冲突(**优先级最高,因为它们会互相打架**) · L22 二、`刺激与接口` 里还没登记的边 · L37 三、`变量关系表` 里还没补的 · L47 四、`参数清单` 里还没补的 · L57 五、两处**设计口径未定**(不是错,是从没区分过) · L73 六、两条**已经修掉但值得留档**的 · L84 七、本清单的状态 · L105 八、**第二轮**发现(处理第一节时冒出来的) · L193 九、§8.1 已结案 ★
- `派生量与动力学.md`：L1 派生量与动力学 · L12 一、先立规矩:派生量是什么,以及它不能干什么 · L68 二、VAD 的合成 · L182 三、依恋安全的派生 · L243 四、关系阶段的判定 · L382 五、动力学:先把已有的挑出来 · L405 六、衰减 · L564 七、惯性 · L634 八、冲击敏感度:它溶解了 · L703 九、完整更新式
- `理论总纲.md`：L1 理论总纲 · L26 第一章 · 起源 · L85 第二章 · 定盘星 · L128 第三章 · 这套系统制造的是连续性 · L180 第四章 · 剥离与量化 · L279 第五章 · 表达:分辨率与稀缺 · L359 第六章 · 安全:**内置于各处的法律** · L665 第七章 · 边界:已被否定的方向 · L709 第八章 · 参考的理论与我们的改造记录 · L947 第八章附 · 一条原则,一条边界(**新增**) · L1049 第九章 · 怎么验证,怎么被推翻 · L1174 第十章 · 还没解决的 · L1214 结语
- `系统架构.md`：L1 系统架构 · L5 一、定位转变:从「插件」到「软件」 · L47 二、三类组件 · L86 三、产品定位:**这不是一个 galgame** · L157 四、核心与宿主分离 · L272 五、AI 的职责边界 · L389 六、与三部分架构的关系 · L417 七、这份架构解决了什么
- `落地顺序.md`：L1 落地顺序 · L10 一、为什么不能复用归档那两份 · L60 二、次序由什么定 · L97 三、阶段总表 · L120 四、逐阶段的要害 · L327 五、横切项(**不占阶段,每步都要想到**) · L373 六、四个问题(**✅ 本轮全已定**) · L469 七、本文状态
- `蓝安安-与DeepSeek讨论-大肥鱼起源.md`：（无一级标题）
- `蓝安安-设计转折梳理.md`：L1 对话过程重大转折与突破梳理
- `角色初始化.md`：L1 角色初始化 · L10 一、它在体系里的位置 · L37 一·五、它只管三层里的**第一层** · L51 二、它产出什么 · L120 三、六个子任务 · L133 四、机制:两层走(**这是本模块的核心设计**) · L240 四·五、**部分自定义**的机制保证(★ 这是 [档案编译规范 ](档案编译规范.md) §2.8 那个洞的处置) · L329 五、四件事(**全部已定**) · L401 六、Q1 我倾向的回答(**本轮已部分回答**) · L442 七、本模块的状态
- `记忆系统.md`：L1 记忆系统 · L115 一、系统定位 · L130 一·五、上下游与时基(**对账用**) · L158 二、记忆分类 · L200 三、存储形态 · L248 四、检索机制(ACT-R 激活扩散) · L294 五、遗忘机制 · L355 六、巩固机制 · L391 七、记忆注入 · L413 八、与三部分架构的对接 · L494 九、完整流程 · L517 九·五、成长值:核心记忆对人格的作用(**新机制**) · L691 十、关键原则 · L703 十一、检索与上限
- `读文档的顺序.md`：L1 读文档的顺序
- `量化层设计.md`：L1 量化层设计
- `错题本.md`：L1 错题本 · L12 一、可复用的判据(**这才是本文件真正的价值**) · L34 二、已被否定的方向(**不要重提**) · L64 三、删掉的东西,以及各自的判据 · L82 四、出现过两次以上的错(**已立为断言**) · L116 五、方法层的错(**我的**) · L132 五·五、文档自身的错(**阶段性自查查出来的**) · L248 六、几次"我以为在帮忙,其实在添乱" · L259 七、最后的教训(**关于这份文档集本身**) · L270 八、本文件的状态
- `项目现状.md`：L1 项目现状 · L10 一、这是什么 · L54 二、核心命题(六条,不可动摇) · L67 三、已经决定的(按主题) · L210 四、已被否定的方向(不要重提) · L228 五、还没解决的 · L355 六、"理论完成"是什么样 · L419 七、文档地图 · L438 八、下一步


## 3 · 未纳入 --all 扫描范围的资产区（只给体积；内容未读）

| 区域 | 文件数 | 字节 | 不含 node_modules | 一句话（结构化元数据） |
|---|---:|---:|---|---|
| `harness/` | 725 | 52925150 | 169 文件 / 515993 字节 | package.json: name=lan-anan-harness; description=蓝安安系统的代码骨架:… |
| `lan-anan-plugin/` | 3 | 9241 | — | package.json: name=@local/lan-anan; description=蓝安安 · 每轮把「她现… |
| `_tools/` | 139 | 984945 | — | 未载 |
| `归档/` | 6 | 114251 | — | 未载 |
| `_备份/` | 60 | 1542330 | — | 未载 |
| `_杂项/` | 6 | 431950 | — | 未载 |

（口径：区域体积＝递归 statSync 求和，含 node_modules；「不含 node_modules」列仅在存在 node_modules 时有值。这些区的正文**未扫描、未入册**，需要时用 `--out`/单点模式另跑。）

