# rebuild-gate30 —— 重建 dist ＋ 总闸 ＋ 单跑十件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate30.md`、`_tmp/rebuild-gate30/**`）
本单只做重建＋总闸＋单跑十件；未改 `app/src/**`、未改资产、未改检查件与总闸口径（`check-all.mjs` 未改动）。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`--version` = v24.21.0）。
**总闸绿：failed=0。**

## 0. 单跑十件清单（口径）
十件＝上一道（gate29）既有的八个基础件 ＋ 本批两个新 C 类检件（`check-partial-11`、`check-partial-12`）：
`check-code-health`、`check-ts-refs`、`check-time-sweep`、`check-reanchor`、`check-mobile-render`、
`check-source-newer-than-dist`、`check-master-anchor`、`check-hidden-preset`、`check-partial-11`、`check-partial-12`。
附跑（不占十件名额、不减少覆盖）：`check-partial-7`（gate29 单跑项），读数见 §2 末行。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate30/rg30-build.log`（**0 行**，无诊断）

## 2. 单跑十件（逐件独立进程；原始输出 `_tmp/rebuild-gate30/rg30-<件名>.log`）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=377；函数=867；债额=3；写入口=5 条（`POST /init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；①–⑥ 全 PASS；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据=8/8 通过；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制（插行／改哈希／抹标注）全 PASS |
| mobile-render | **0** | 来源 dist 渲染；sha256 `ff87445063bf420e…`；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=377；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 137 行／片=22／sha16=`19d84a424029c5b3`；nc=6 failed=0；script_sha16=`8a56b1eb3f2348c0` |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |
| **partial-11** | **0** | **25/25 通过**；负控制报错文本种类 7/7；P6 新件写盘符号 0 |
| **partial-12** | **0** | **37/37 通过**；负控制报错文本种类 11/11；P6 写入口仍 5 条、新件写盘符号 0 |
| （附）partial-7 | **0** | 35/35 通过；负控制报错文本种类 10/10 |

十件全绿（10×exit 0）；附跑 1×exit 0。本单无红项。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**0**
- 读数：`{"total":178,"passed":151,"failed":0,"skipped":27,"exit":0,"failures":[]}`（日志 `_tmp/rebuild-gate30/rg30-check-all.log`）
- skipped 27 项理由仍为三类：自身／含 `child_process`·`spawn`／含写操作（总闸不改盘）。其中 `check-code-health`、`check-ts-refs`、`check-mobile-render`、`check-source-newer-than-dist`、`check-partial-11`、`check-partial-12` 已在 §2 单跑覆盖。

## 4. 与上一道（gate29）读数对照（只登记，不作因果判定）
- 总闸：total 176 → **178**（+2，对应本批两件新检件入场）、passed 151 → **151**、failed 0 → **0**、skipped 25 → **27**、exit 0 → **0**
- 主表 sha16：`19d84a424029c5b3`（两轮一致，本单未改主表）
- code-health：文件 375 → 377、函数 861 → 867（上游任务产物落盘所致，本单不改 `app/src/**`，仅登记读数）

## 5. 结论
- 重建 exit 0（0 行诊断）；单跑十件 10×exit 0（附跑 1×exit 0）；**总闸 exit 0、failed=0**。
- 无非绿项，本单无「红则只报不改」项。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate30/**`。
