# rebuild-gate23 —— 重建 dist ＋ 总闸 ＋ 单跑八件

执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate23.md`、`_tmp/rebuild-gate23/**`）
本单只做重建＋总闸＋单跑八件；未改 `app/src/**`、未改任何资产文件、未改检查件与总闸口径。

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
  （`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，`node --version` = v24.21.0）
- 退出码：**0**
- 日志：`_tmp/rebuild-gate23/rg23-build.log`（**0 行**，无诊断输出）

## 2. 单跑八件（逐件独立进程执行，非总闸内跑）
| 件 | 脚本 | 退出码 | 读数（原文摘要） |
|---|---|---|---|
| code-health | `app/selfcheck/check-code-health.mjs` | **0** | 文件=368；函数=839；债额=3；新超线=[]；陈旧例外=[]；`:any`=0；TODO=0；core 违例=[]；写入口=5 条（`POST /init/archive`、`/init/compile`、`/init/confirm`、`/init/restart`、`/turn`）；负控制 7/7 有效（含陈旧例外假条目⇒FAIL） |
| ts-refs | `app/selfcheck/check-ts-refs.mjs` | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | `app/selfcheck/check-time-sweep.mjs` | **0** | 判据 8/8；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3 = true/true/true |
| reanchor | `app/selfcheck/check-reanchor.mjs` | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3/3 PASS |
| mobile-render | `app/selfcheck/check-mobile-render.mjs` | **0** | 来源 dist 渲染；字符 14206；字节 18196；sha256 `ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee`；全文 `**`=0；NC1/NC2 皆 FAIL（期望）；判定 PASS |
| source-newer-than-dist | `app/selfcheck/check-source-newer-than-dist.mjs` | **0** | 源 .ts=368；stale=0；missing=0 ⇒ PASS |
| master-anchor | `app/selfcheck/check-master-anchor.mjs` | **0** | nc=6；failed=0；`script_sha16=8a56b1eb3f2348c0`；PC1/PC2/NC1/NC2/NC3/NC4 逐条 PASS |
| hidden-preset | `app/selfcheck/check-hidden-preset.mjs` | **0** | M1/M2/M3 全 pass；用户面源件 59；命中 1（豁免后 0）；区间 17 维；两遍逐位相同=true；指纹 `7a4dc941572d4670`；负控制 3/3 皆红；VERDICT: PASS |

八件全绿（8×exit 0），无红项 ⇒ 无「只报不改」条目。逐件原始输出：`_tmp/rebuild-gate23/rg23-<件名>.log`。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`
- 退出码：**0**
- 读数：`total=170 passed=147 failed=0 skipped=23 exit=0`（`failures=[]`）
- 跳过 23 件的 `skipList` 与上一道一致，理由仍为「自身／含 `child_process`·`spawn`／含写操作」三类；其中 code-health、ts-refs、mobile-render、source-newer-than-dist 已在本报告第 2 节单跑覆盖。
- 与简报背景基线（169 项／146 过／0 失败）对比：实测 total **+1**、passed **+1**、failed 仍 0、skipped 仍 23。本单未新增／删除任何检查件、未改总闸口径；此处只登记读数，**不作增量归属判定**。原始输出：`_tmp/rebuild-gate23/rg23-check-all.log`。

## 4. 结论
- 重建 exit 0（0 行诊断）；八件单跑 8×exit 0；总闸 exit 0 且 `failed=0`。
- 红项：**无**（故无「红则只报不改」条目）。
- 本单写域内产出：`app/dist/**`（tsc 重生成）、本报告、`_tmp/rebuild-gate23/**`。
