# rebuild-gate21 —— 重建 dist ＋ 总闸 ＋ 单跑八件

日期：2026-10-14（沿用 check-code-health 源码取数口径；该脚本自报取数日＝2026-10-13）
执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate21.md`、`_tmp/rebuild-gate21/**`）

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**（日志 `_tmp/rebuild-gate21/rg21-build.log`，0 行、无诊断）
- 说明：仅由 tsc 重生成 `app/dist/**`；本单未改 `app/src/**`、未改任何资产文件。

## 2. 单跑八件（逐件单独进程执行）
| 件 | 脚本 | 退出码 | 读数 |
|---|---|---|---|
| code-health | `app/selfcheck/check-code-health.mjs` | **0** | 文件=364；函数=828；债额=3；`:any`=0；TODO=0；写入口=5 条（`POST /init/archive`、`/init/compile`、`/init/confirm`、`/init/restart`、`/turn`）；负控制 7/7 有效 |
| ts-refs | `app/selfcheck/check-ts-refs.mjs` | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | `app/selfcheck/check-time-sweep.mjs` | **0** | 判据 8/8；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | `app/selfcheck/check-reanchor.mjs` | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3/3 PASS |
| mobile-render | `app/selfcheck/check-mobile-render.mjs` | **0** | 来源 dist 渲染；字符 14206；字节 18196；sha256 `ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee`；判据 ① =0 ⇒ PASS；判定 PASS |
| source-newer-than-dist | `app/selfcheck/check-source-newer-than-dist.mjs` | **0** | 源 .ts=364；stale=0；missing=0 ⇒ PASS |
| master-anchor | `app/selfcheck/check-master-anchor.mjs` | **0** | nc=6；failed=0；`script_sha16=8a56b1eb3f2348c0` |
| hidden-preset | `app/selfcheck/check-hidden-preset.mjs` | **0** | M1/M2/M3 全 pass｜用户面源件 59｜命中 1（豁免后 0）｜区间 17 维｜指纹 `7a4dc941572d4670`｜负控制 3/3 皆红｜VERDICT: PASS |

八件全绿，无红项，故无「只报不改」条目。逐件原始输出留在 `_tmp/rebuild-gate21/rg21-<件名>.log`。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`
- 退出码：**0**
- 读数：`total=167 passed=144 failed=0 skipped=23 exit=0`（failures=[]）
- 注：跳过 23 件均按总闸既有口径给出（自身／含 `child_process`·`spawn`／含写操作），其中 code-health、ts-refs、mobile-render、source-newer-than-dist 已在第 2 节单跑覆盖。
- 注：相对背景基线（162 项／139 过／0 失败／跳过 23），本次实测 total 与 passed 各 ＋5、failed 仍 0、skipped 仍 23；本单未新增／未删除任何检查件，也未改动总闸口径（未逐件核对这些增量的归属，此处只登记读数，不作归属判定）。原始输出：`_tmp/rebuild-gate21/rg21-check-all.log`。

## 4. 结论
重建（exit 0）、八件单跑（8×exit 0）与总闸（exit 0，failed=0）均无红项；本轮未改 `app/src/**` 源码与资产文件，写域内产出为 `app/dist/**`、本报告、`_tmp/rebuild-gate21/**`。红项：无。
