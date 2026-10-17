# rebuild-gate32 —— 重建 dist ＋ 总闸 ＋ 单跑十件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate32.md`、`_tmp/rebuild-gate32/**`）
本单只做重建＋总闸＋单跑十件；未改 `app/src/**`（故未再触发重构建）、未改资产、未改检查件与总闸口径（`check-all.mjs` 未改动）。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。
运行脚本（21 行）：`_tmp/rebuild-gate32/run.sh`；原始日志 `_tmp/rebuild-gate32/rg32-*.log`（13 份）。

## 0. 单跑十件清单（件名即口径，内容锚，不按行号）
十件＝gate31 既有八件 ＋ 本批两个 C 类检件：
`check-code-health`、`check-ts-refs`、`check-time-sweep`、`check-reanchor`、`check-mobile-render`、
`check-source-newer-than-dist`、`check-master-anchor`、`check-hidden-preset`、`check-partial-11`、`check-partial-12`。
附跑（不占十件名额、不减少覆盖）：`check-partial-7`。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate32/rg32-build.log`（**0 行**，无诊断）
- 产物：`app/dist/**/*.js` 共 **377** 个（与源 `.ts`=377 一致，`check-source-newer-than-dist` 独立判定 PASS）

## 2. 单跑十件（逐件独立进程）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=377；函数=867；债额=3；写入口=5 条（`POST /init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；①–⑥ 全 PASS；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据=8/8 通过；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制（插行／改哈希／抹标注）全 PASS |
| mobile-render | **0** | 来源 dist 渲染；字符 14206·字节 18196；sha256 `ff87445063bf420e…`；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=377；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 137 行／片=22／sha16=`19d84a424029c5b3`；报告=84／条目=184／锚上=56／锚不回=125／无法判定=3；nc=6 failed=0；script_sha16=`8a56b1eb3f2348c0` |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |
| **partial-11** | **0** | **断言 31/31 通过**；负控制报错文本种类 7/7；J3–J7 全 PASS；P6 新件写盘符号 0 ＋ P6b 检测器非空转 |
| **partial-12** | **0** | **46/46 通过**（判据/断言=10/43）；负控制文本种类 14/14；M1/M2/M3 全 PASS（无静默跳过：执行=43/待跑=43） |
| （附）partial-7 | **0** | 35/35 通过；负控制报错文本种类 10/10 |

十件全绿（10×exit 0）；附跑 1×exit 0。本单无红项，故无「红则只报不改」项。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**0**
- 读数：`{"total":178,"passed":153,"failed":0,"skipped":25,"exit":0,"failures":[]}`
- skipped 25 项理由仍为三类：自身 1／含 `child_process`·`spawn` 7／含写操作 17。
- 本单只登记读数：`skipList` 中已**不含** `check-partial-11.mjs` 与 `check-partial-12.mjs`（gate31 时二者在此列，故 passed 151→153、skipped 27→25）。该变化来自上游 `c11-script`／`c12-script` 两件的改动，本单未触碰总闸口径，**不判定其正确性**（归核验方）。
- 仍在 skipList 但已在 §2 单跑覆盖的件：`check-code-health`、`check-ts-refs`、`check-mobile-render`、`check-source-newer-than-dist`。

## 4. 与上一道（gate31）读数登记（只登记，不作因果判定）
| 项 | gate31 | gate32 |
|---|---|---|
| 总闸 total／passed／failed／skipped | 178／151／0／27 | 178／153／0／25 |
| 总闸 exit | 0 | 0 |
| 构建退出码／诊断行数 | 0／0 | 0／0 |
| dist `.js` ／ 源 `.ts` | 377／377 | 377／377 |
| code-health 文件／函数／债额／写入口 | 377／867／3／5 | 377／867／3／5 |
| master-anchor 主表 sha16 | `19d84a424029c5b3` | `19d84a424029c5b3` |
| mobile-render sha256 前缀 | `ff87445063bf420e` | `ff87445063bf420e` |
| partial-11 断言数 | 29/29 | **31/31** |
| partial-12 断言数／负控种类 | 41/41／14/14 | **46/46／14/14** |
- partial-11、partial-12 的断言数上升，对应上游 `c11-script`／`c12-script` 两件；本单不改检件，仅登记读数。

## 5. 结论
- 重建 exit 0（0 行诊断）；单跑十件 10×exit 0（附跑 1×exit 0）。
- 总闸 exit 0、failed=0、total 178。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate32/`（`run.sh` ＋ 13 份日志）。
