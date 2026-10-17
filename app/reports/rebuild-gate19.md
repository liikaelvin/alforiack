# rebuild-gate19 —— 重建 dist ＋ 总闸 ＋ 单跑八件

日期：2026-10-14（源码取数日沿用 check-code-health 口径）
执行：dev-core（写域：`app/dist/**`、`app/reports/rebuild-gate19.md`、`_tmp/rebuild-gate19/**`）

## 1. 重建 dist
- 命令：`"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
- 退出码：**0**（无诊断输出）
- 说明：仅由 tsc 重生成 `app/dist/**`，未改任何 `app/src/**` 源码。

## 2. 单跑八件（逐件单独进程执行）
| 件 | 脚本 | 退出码 | 读数 |
|---|---|---|---|
| code-health | `app/selfcheck/check-code-health.mjs` | **0** | 文件=342；函数=790；债额=3；`:any`=0；TODO=0；写入口=5；负控制 7/7 有效 |
| ts-refs | `app/selfcheck/check-ts-refs.mjs` | **0** | 引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0 |
| time-sweep | `app/selfcheck/check-time-sweep.mjs` | **0** | 判据 8/8；冲突行=129；文件=26；写入口=5；nc1/nc2/nc3=true |
| reanchor | `app/selfcheck/check-reanchor.mjs` | **0** | 检件=1；不一致检件=0；不一致资产=0；负控制 3/3 PASS |
| mobile-render | `app/selfcheck/check-mobile-render.mjs` | **0** | 来源 dist 渲染；字符 14206；字节 18196；sha256 `ff87445063bf420e356174e34bdbad6fd62c811dcc8e1066987a290eb6d75eee`；判据 ① =0 ⇒ PASS；判定 PASS |
| source-newer-than-dist | `app/selfcheck/check-source-newer-than-dist.mjs` | **0** | 源 .ts=342；stale=0；missing=0 ⇒ PASS |
| master-anchor | `app/selfcheck/check-master-anchor.mjs` | **0** | nc=6；failed=0；`script_sha16=8a56b1eb3f2348c0` |
| hidden-preset | `app/selfcheck/check-hidden-preset.mjs` | **0** | M1/M2/M3 全 pass｜用户面源件 59｜命中 1（豁免后 0）｜区间 17 维｜指纹 `7a4dc941572d4670`｜负控制 3/3 皆红｜VERDICT: PASS |

八件全绿，无红项，故无「只报不改」条目。逐件原始输出留在 `_tmp/rebuild-gate19/rg19-<件名>.log`。

## 3. 总闸
- 命令：`"$n" app/selfcheck/check-all.mjs`
- 退出码：**0**
- 读数：`total=157 passed=134 failed=0 skipped=23 exit=0`（failures=[]）
- 注：跳过 23 件均由总闸既定口径给出（自身／含 `child_process`·`spawn`／含写操作），其中 code-health、ts-refs、mobile-render、source-newer-than-dist 已在第 2 节单跑覆盖。
- 注：total 157 相比上一道（rebuild-gate18）152 的增量＋5，passed ＋5、failed 仍 0、skipped 仍 23；本件未新增／未删除任何检查件，亦未改动总闸口径，增量为既有前置任务新落的机检件。原始输出：`_tmp/rebuild-gate19/rg19-check-all.log`。

## 4. 结论
重建、八件单跑与总闸均退出 0；本轮未改任何 `app/src/**` 源码与任何资产文件，dist 仅由 tsc 重生成，写域内产出为 `app/dist/**`、本报告、`_tmp/rebuild-gate19/**`。红项：无。
