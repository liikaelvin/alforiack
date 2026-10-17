# rebuild-gate33 —— 重建 dist ＋ 总闸 ＋ 单跑十件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate33.md`、`_tmp/rebuild-gate33/**`）
本单只做重建＋总闸＋单跑十件；未改 `app/src/**`、未改资产、未改检件与总闸口径（`check-all.mjs` 未改动）。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。
运行脚本：`_tmp/rebuild-gate33/run-ten.sh`（11 行）；日志 `_tmp/rebuild-gate33/rg33-*.log`（13 份）。

## 0. 单跑十件清单（件名即口径，内容锚，不按行号）
十件＝gate32 既有八件 ＋ 两个 C 类检件：
`check-code-health`、`check-ts-refs`、`check-time-sweep`、`check-reanchor`、`check-mobile-render`、
`check-source-newer-than-dist`、`check-master-anchor`、`check-hidden-preset`、`check-partial-11`、`check-partial-12`。
附跑（不占十件名额、不减少覆盖）：`check-partial-7`。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**；日志 `_tmp/rebuild-gate33/rg33-build.log`（**0 行**，无诊断）
- 产物：`app/dist/**/*.js` 共 **388** 个（与源 `.ts` 不含 `.d.ts` = 388 一致；`check-source-newer-than-dist` 独立判定 stale=0／missing=0）
- 与 gate32 的 377 相比 +11 个：本批 `batch-memory`／`batch-world`／`batch-init`／`batch-safety` 新增的源件经本次 tsc 一并对齐（不判定其正确性）。

## 2. 单跑十件（逐件独立进程，各件原始日志在 `_tmp/rebuild-gate33/`）
| 件 | 退出码 | 读数（原文摘要） |
|---|---|---|
| code-health | **0** | 文件=388；函数=896；债额=3；写入口=5 条（`POST /init/archive`·`/init/compile`·`/init/confirm`·`/init/restart`·`/turn`）；①–⑥ 全 PASS；负控制 7/7 有效 |
| ts-refs | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | **0** | 判据=8/8 通过；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制（插行／改哈希／抹标注）全 PASS |
| mobile-render | **0** | 来源 dist 渲染；判定 PASS（①`**`=0；内部记号 task-=7·团队构造=3·spec-=1，均在 `<p class="hint">` 出处内） |
| source-newer-than-dist | **0** | 源 .ts=388；stale=0；missing=0 ⇒ PASS |
| master-anchor | **0** | 主表 137 行／片=22／sha16=`19d84a424029c5b3`；报告=84／条目=184／锚上=56／锚不回=125／无法判定=3；nc=6 failed=0；script_sha16=`8a56b1eb3f2348c0` |
| hidden-preset | **0** | M1/M2/M3 pass（区间 17 维／两遍逐位相同／指纹 `7a4dc941572d4670`）；负控制 3/3 皆红；VERDICT: PASS |
| partial-11 | **0** | 断言 31/31 通过；负控制报错文本种类 7/7；J3–J7 全 PASS；P6 新件写盘符号 0 ＋ P6b 检测器非空转 |
| partial-12 | **0** | 46/46 通过（判据/断言=10/43）；负控制文本种类 14/14；M1/M2/M3 全 PASS（执行=43/待跑=43） |
| （附）partial-7 | **0** | 35/35 通过；负控制报错文本种类 10/10 |

十件全绿（10×exit 0）；附跑 1×exit 0。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`；退出码：**1**
- 读数：`{"total":183,"passed":156,"failed":2,"skipped":25,"exit":1}`
- 失败两项（总闸 `failures` 原文）：`check-invariants-world.mjs`（code 1）、`check-miss-world18.mjs`（code 1）。
  单跑复核两件同为 **exit 1**（`rg33-check-invariants-world.log`／`rg33-check-miss-world18.log`）。
- **红则只报不改**：本单不改这两件、不改其被测源码（落点均在 `app/src/core/protection/**` 与 `app/src/core/world/**`，不在本单写域）。以下为检件自身输出的失败文本，原文登记，不作判定归属：
  - `check-invariants-world` INV-034／035：`世界被消费于` 列表含 `core/protection/safety-layer-speaks.ts -> core/world/miss-world18.js`，被判「非感知层／非托管侧」；本件 9/10 通过、failed=1。
  - `check-miss-world18` D4：`已在既有源码出现（不满足未见）：平时只拦,不出声。`；本件 total=10 failed=1。
  - 两件的负控制读数：invariants-world 报红 4/10、未报红 6 项（原文「不得当已证」）；miss-world18 负控制未见失败行。
- skipped 25 项理由仍为三类：自身 1／含 `child_process`·`spawn` 7／含写操作 17。

## 4. 与上一道（gate32）读数登记（只登记，不作因果判定）
| 项 | gate32 | gate33 |
|---|---|---|
| 总闸 total／passed／failed／skipped | 178／153／0／25 | 183／156／**2**／25 |
| 总闸 exit | 0 | **1** |
| 构建退出码／诊断行数 | 0／0 | 0／0 |
| dist `.js` ／ 源 `.ts` | 377／377 | 388／388 |
| code-health 文件／函数／债额／写入口 | 377／867／3／5 | 388／896／3／5 |
| master-anchor 主表 sha16 | `19d84a424029c5b3` | `19d84a424029c5b3` |
| partial-11 断言数 | 31/31 | 31/31 |
| partial-12 断言数／负控种类 | 46/46／14/14 | 46/46／14/14 |
- 总闸 total 178→183（+5 检件纳入）、passed 153→156、failed 0→2：新增条目与两项红的来源归上游各批（`batch-*`）与总闸清单，本单未触碰总闸口径。

## 5. 结论
- 重建 exit 0（0 行诊断）；单跑十件 10×exit 0（附跑 1×exit 0）。
- 总闸 exit 1、failed=2（`check-invariants-world`、`check-miss-world18`），按「红则只报不改」只登记、未修。
- 写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate33/`（`run-ten.sh` ＋ 13 份日志）。
