# rebuild-gate24 —— 重建 dist ＋ 总闸 ＋ 单跑八件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate24.md`、`_tmp/rebuild-gate24/**`）
本单只做重建＋总闸＋单跑八件；未改 `app/src/**`、未改资产、未改检查件与总闸口径。八件清单沿用上一道口径。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
  （`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，`--version` = v24.21.0）
- 退出码：**0**；日志 `_tmp/rebuild-gate24/rg24-build.log`（**0 行**，无诊断）

## 2. 单跑八件（逐件独立进程，非总闸内跑；原始输出 `_tmp/rebuild-gate24/rg24-<件名>.log`）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=369；函数=842；债额=3（`chain.ts:compileChain`／`stage5.ts:main`／`main.ts:main`）；越线=[]；新超线=[]；陈旧例外=[]；显式 any=0；core 违例=[]；写入口=5 条（`/init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据 8/8；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true/true/true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3 项均报错 |
| mobile-render | **0** | 来源 dist 渲染；字符 14206；字节 18196；sha256 `ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee`；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=369；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | nc=6；failed=0；`script_sha16=8a56b1eb3f2348c0`；PC1/PC2/NC1–NC4 逐条 PASS |
| hidden-preset | **0** | M1 pass（用户面源件 59／命中 1，豁免后 0）；M2 pass；M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |

八件全绿（8×exit 0），无红项 ⇒ 无「红则只报不改」条目。
本报告落盘后八件已再跑一遍（`_tmp/rebuild-gate24/post-<件名>.log`），读数与上表逐位一致。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**0**
- 读数：`total=171 passed=148 failed=0 skipped=23 exit=0`（`failures=[]`）
- 跳过 23 件理由仍为「自身／含 `child_process`·`spawn`／含写操作」三类，清单与上一道逐条一致。
- 与简报背景基线（170 项／147 过／0 失败）对比：实测 total +1、passed +1、failed 仍 0、skipped 仍 23。本单未增删检查件、未改总闸口径；此处只登记读数，**不作增量归属判定**。
- 本报告落盘后再跑一遍（`_tmp/rebuild-gate24/post-check-all.log`）：读数同上，逐位一致。

## 4. 结论
- 重建 exit 0（0 行诊断）；八件单跑 8×exit 0；总闸 exit 0 且 `failed=0`。
- 红项：无。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate24/**`。
