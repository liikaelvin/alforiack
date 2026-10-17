# rebuild-gate28 —— 重建 dist ＋ 总闸 ＋ 单跑八件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate28.md`、`_tmp/rebuild-gate28/**`）
本单只做重建＋总闸＋单跑八件；未改 `app/src/**`、未改资产、未改检查件与总闸口径。八件清单沿用 gate27 口径。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`--version` = v24.21.0）。
**总闸红：1 件失败（`check-partial-7.mjs`）。按约束「红则只报不改」，本单未修该件、未改任何检查件。**

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate28/rg28-build.log`（**0 行**，无诊断）

## 2. 单跑八件（逐件独立进程；原始输出 `_tmp/rebuild-gate28/rg28-<件名>.log`）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=374；函数=858；写入口=5 条（`/init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；显式 any=0；TODO/FIXME/HACK=0；core 违例=[]；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据 6 条全 PASS；冲突行=129；文件=26；写入口=5；负控 3/3 |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3 项均报错 |
| mobile-render | **0** | 来源 dist 渲染；全文 `**`=0；内部记号 task-=7／团队构造=3／spec-=1；判定 PASS |
| source-newer-than-dist | **0** | 源 .ts=374；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 sha16=`19d84a424029c5b3`；报告级 锚上=29 未锚=55；条目级 锚上=56 锚不回=125 无法判定=3 |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |

八件全绿（8×exit 0）。

## 3. 总闸（**红**）
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**1**
- 读数：`total=175 passed=150 failed=1 skipped=24`（日志 `_tmp/rebuild-gate28/rg28-check-all.log`）
- 失败项：`failures=[{"file":"check-partial-7.mjs","code":1,"error":""}]`
- 单跑复现：`"$n" app/selfcheck/check-partial-7.mjs` → exit **1**，`34/35 通过`，唯一失败行
  `FAIL P3 主表行可检索 —— master-hit`（日志 `_tmp/rebuild-gate28/rg28-check-partial-7.log` 第 8 行）。
- 失败原因（只登记，不判归属、不改）：该件 `app/selfcheck/check-partial-7.mjs:66` 硬编码期望主表含
  `L540~L544︱N｜§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）`；主表现行
  `app/reports/design-code-pending-master.md:76` 为 `L540~L546︱N｜§6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）｜src/`，
  即期望串 `L540~L544` 已不在主表中 ⇒ P3 落空。该件的其余 34 条（含 P2 引文整行 L544／L545／L546、P9 真值件 L540–L546、NC1–NC11）全 PASS。
- 与 gate27 读数对比：total 174→175（+1＝新增 `check-partial-9.mjs`，被判「含写操作」跳过，skipped 23→24）；
  passed 151→150、failed 0→1。主表 sha16 由 `119d1e8a027bd169`（gate27）变为 `19d84a424029c5b3`。
  以上只登记读数，**不作增量归属判定、不声明因果**。
- 本单未增删检查件、未改总闸口径；修复动作属写域外（`app/selfcheck/**`），本单不做。

## 4. 结论
- 重建 exit 0（0 行诊断）；八件单跑 8×exit 0；**总闸 exit 1、failed=1**（`check-partial-7.mjs` P3 master-hit）。
- 红项：1 条（见 §3），按「红则只报不改」只登记未修。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate28/**`。
