# rebuild-gate31 —— 重建 dist ＋ 总闸 ＋ 单跑十件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate31.md`、`_tmp/rebuild-gate31/**`）
本单只做重建＋总闸＋单跑十件；未改 `app/src/**`、未改资产、未改检查件与总闸口径（`check-all.mjs` 未改动）。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`--version` = v24.21.0）。
运行脚本（≤50 行）：`_tmp/rebuild-gate31/run.sh`；原始日志 `_tmp/rebuild-gate31/rg31-*.log`。

## 0. 单跑十件清单（口径沿用 gate30 内容锚，不按行号）
十件＝gate30 既有八个基础件 ＋ 本批两个 C 类检件：
`check-code-health`、`check-ts-refs`、`check-time-sweep`、`check-reanchor`、`check-mobile-render`、
`check-source-newer-than-dist`、`check-master-anchor`、`check-hidden-preset`、`check-partial-11`、`check-partial-12`。
附跑（不占十件名额、不减少覆盖）：`check-partial-7`。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate31/rg31-build.log`（**0 行**，无诊断）
- 产物：`app/dist/**/*.js` 共 **377** 个（与 `check-source-newer-than-dist` 的源 `.ts`=377 一致，该件判定 PASS）

## 2. 单跑十件（逐件独立进程）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=377；函数=867；债额=3；写入口=5 条（`POST /init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；①–⑥ 全 PASS；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据=8/8 通过；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制（插行／改哈希／抹标注）全 PASS |
| mobile-render | **0** | 来源 dist 渲染；字符 14206·字节 18196；sha256 `ff87445063bf420e…`；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=377；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 137 行／片=22／sha16=`19d84a424029c5b3`；报告=84／条目=184；nc=6 failed=0；script_sha16=`8a56b1eb3f2348c0` |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |
| **partial-11** | **0** | **断言 29/29 通过**；负控制报错文本种类 7/7；M1–M4 pass（标签映射双向闭合、坏形状 5 类 NC3–NC7、写盘符号归口＝本脚本）；P6 新件写盘符号 0 |
| **partial-12** | **0** | **41/41 通过**；负控制报错文本种类 **14/14**；P1 行数＝WEATHER_NAMES.length（7/7）；P6 写入口仍 5 条 |
| （附）partial-7 | **0** | 35/35 通过；负控制报错文本种类 10/10 |

十件全绿（10×exit 0）；附跑 1×exit 0。本单无红项。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**0**
- 读数：`{"total":178,"passed":151,"failed":0,"skipped":27,"exit":0,"failures":[]}`（日志 `_tmp/rebuild-gate31/rg31-check-all.log`）
- skipped 27 项理由仍为三类：自身 1／含 `child_process`·`spawn` 7／含写操作 19（总闸不改盘）。其中 `check-code-health`、`check-ts-refs`、`check-mobile-render`、`check-source-newer-than-dist`、`check-partial-11`、`check-partial-12` 已在 §2 单跑覆盖。

## 4. 与上一道（gate30）读数登记（只登记，不作因果判定）
| 项 | gate30 | gate31 |
|---|---|---|
| 总闸 total／passed／failed／skipped | 178／151／0／27 | 178／151／0／27 |
| 总闸 exit | 0 | 0 |
| 构建退出码／诊断行数 | 0／0 | 0／0 |
| code-health 文件／函数／债额／写入口 | 377／867／3／5 | 377／867／3／5 |
| master-anchor 主表 sha16 | `19d84a424029c5b3` | `19d84a424029c5b3` |
| mobile-render sha256 前缀 | `ff87445063bf420e` | `ff87445063bf420e` |
| partial-11 断言数 | 25/25 | **29/29** |
| partial-12 断言数／负控种类 | 37/37／11/11 | **41/41／14/14** |
- partial-11、partial-12 的断言数与负控种类数上升，对应上游 `p11-fix`、`p12-fix` 新增机器检查与负控重排；本单不改检件，仅登记读数，**不判定其改动正确性**（归核验方）。

## 5. 结论
- 重建 exit 0（0 行诊断）；单跑十件 10×exit 0（附跑 1×exit 0）；**总闸 exit 0、failed=0**。
- 无非绿项，本单无「红则只报不改」项。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate31/**`（`run.sh` ＋ 13 份日志）。
