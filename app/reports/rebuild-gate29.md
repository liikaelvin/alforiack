# rebuild-gate29 —— 重建 dist ＋ 总闸 ＋ 单跑九件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate29.md`、`_tmp/rebuild-gate29/**`）
本单只做重建＋总闸＋单跑九件；未改 `app/src/**`、未改资产、未改检查件与总闸口径。
九件＝gate28 八件 ＋ `check-partial-7`（本单新增进单跑清单）。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`--version` = v24.21.0）。
**总闸绿：failed=0。**

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate29/rg29-build.log`（**0 行**，无诊断）

## 2. 单跑九件（逐件独立进程；原始输出 `_tmp/rebuild-gate29/rg29-<件名>.log`）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=375；函数=861；写入口=5 条（`/init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据=8/8 通过；冲突行=129；文件=26；写入口仍 5 条；负控 nc1/nc2/nc3=true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制（插行／改哈希／抹标注）全 PASS |
| mobile-render | **0** | 来源 dist 渲染；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=375；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 137 行／片=22／sha16=`19d84a424029c5b3`；报告级 锚上=29 未锚=55；条目级 锚上=56 锚不回=125 无法判定=3；nc=6 failed=0 |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |
| **partial-7** | **0** | **35/35 通过**；负控制报错文本种类=10/10（P3 改用内容锚后已复绿） |

九件全绿（9×exit 0）。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**0**
- 读数：`total=176 passed=151 failed=0 skipped=25 exit=0 failures=[]`（日志 `_tmp/rebuild-gate29/rg29-check-all.log`）
- skipped 25 项均为自身／含 child_process／含写操作（总闸不改盘），与 gate28 同口径；本单未增删检查件、未改总闸口径。

## 4. 与 gate28 读数对照（只登记，不作因果判定）
- 总闸 failed：1 → **0**；total 175 → 176；passed 150 → 151；skipped 24 → 25；exit 1 → **0**
- 主表 sha16：`19d84a424029c5b3`（两轮一致，本单未改主表）
- code-health 文件数 374 → 375、函数 858 → 861（上游任务产物落盘所致，本单不改 `app/src/**`，仅登记读数）

## 5. 结论
- 重建 exit 0（0 行诊断）；九件单跑 9×exit 0；**总闸 exit 0、failed=0**。
- 无非绿项，本单无「红则只报不改」项。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate29/**`。
