# rebuild-gate11 · 重建 dist ＋ 总闸 ＋ 单跑四个易红件（第十一道）

件：`rebuild-gate11`。写域：`app/dist/**`、`app/reports/rebuild-gate11.md`、`_tmp/rebuild-gate11/**`。
本单**只重建、只跑、只报**；红件不改。

## 0 · 重建（唯一写动作）
```
& $n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json
```
- 退出码 **0**，耗时 **3s**（$n＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）。
- 产物：`app/dist/**/*.js`＝**268** 件，全部为本次新写（`find -newermt '-15 minutes'` 计数＝268）。

## 1 · 总闸（check-all）
```
$n app/selfcheck/check-all.mjs
```
- 退出码 **0**；机器读数：`{"total":120,"passed":101,"failed":0,"skipped":19,"exit":0,"failures":[]}`。
- 跳过 19 件＝总闸口径（自身／含 child_process-spawn／含写操作），非失败。

## 2 · 单跑四个易红件（逐个退出码）

| 件（`app/selfcheck/`） | 源码 sha256[:16] | 退出码 | 末段读数 |
|---|---|---|---|
| `check-code-health.mjs` | `68374ac4d6f33350` | **1**（红） | ① 单文件 ≤400 行：越线 `["core/protection/registry.ts:408"]`；②–⑥ 全 PASS（含写入口恰 5、显式 any=0、TODO=0、依赖单向） |
| `check-turn-model.mjs` | `a263595aa4c91e88` | 0 | 判据 9/9 通过；四条负控制 NC-1..4 均真报错 |
| `check-time-sweep.mjs` | `210ffdd5c2b198b2` | 0 | 判据=8/8 通过；冲突行=129；文件=26；④ 异常=[]；负控制 nc1/nc2/nc3=true |
| `check-reanchor.mjs` | `f4faa70cc99f640a` | 0 | 检件=1；不一致检件=0；不一致资产=0；负控制三项 true |

**红件如实上报，未改**：唯一红＝`check-code-health.mjs` 判据①，越线件 `app/src/core/protection/registry.ts`（408 行 > 400）。
该件不在本单写域内（写域仅 `app/dist/**`、本报告、`_tmp/rebuild-gate11/**`），故**只报不改**。

## 3 · 附带复核：dist 同步（本单重建的直接对象）
```
$n app/selfcheck/check-dist-sync.mjs
```
- 退出码 **0**；`源 .ts=268;dist .js=268;.d.ts=268;.js.map=268`；`一一对应=true`。
- 注：本单不宣称他单前后差异的因果，仅记录本次单跑读数。

## 4 · 原始日志（可复核）
`_tmp/rebuild-gate11/check-{code-health,turn-model,time-sweep,reanchor,all,dist-sync}.log`。

## 5 · 未决（不自证）
- 红件成因归属未判（非本单写域，未读该件）；是否需要开新单修 `registry.ts` 由核验/用户裁。
- 本单未跑被总闸跳过的 19 件（含 `check-citations.mjs`）；不据此推断它们的状态。
