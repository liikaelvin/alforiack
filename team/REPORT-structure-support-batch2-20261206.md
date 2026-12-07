# 执行报告 · 批次二（9 项定向拆件）收口

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-structure-support-20261206` 批次二 |
| 执行 | `split-ui-api`（1）／`split-ui-wired`（2）／`split-charter`（3、4）／`split-core`（6、8）／`split-mem`（7、9）／`split-main`（5）；**Lead 收口与验收** |
| 结论 | **9 项全部落地，单文件 ≤400 全部达成；机检 ①② PASS（债额 78/78）**；`gate-fast` 26 步（当时；〔TASK-REMEASURE-P0〕后为 **27 步**）、`build-product` 冒烟、`check-wiring --product` 全绿。**唯一未达字面：第 1 项里 8 个函数真实 AST 仍 >80**（见 §四） |

## 一 · 9 项 before/after

| # | 文件 | before → after | 最大新件 | 提交 |
|---|---|---|---|---|
| 1 | `adapters/ui-api.ts` | 4643 → **165** | `ui-api-post-turn.ts` 390 | `479bb27` |
| 2 | `adapters/ui-api-wired.ts` | 2239 → **186** | `ui-api-wired-bridge-settlement.ts` 329 | `3ae36d0` |
| 3 | `adapters/charter-memory-tidy-wire.ts` | 1450 → **114** | `…-runs.ts` 339 | `db4b737` |
| 4 | `adapters/charter-runtime.ts` | 1676 → **221** | `…-ledger.ts` 301 | `d8fa407` |
| 5 | `core/main.ts` | 3136 → **250** | `main-pump.ts` 390 | `9f3ca33` |
| 6 | `core/pipeline.ts` | 2008 → **41** | `pipeline-types-input.ts` 363 | `0655e5a` |
| 7 | `core/memory/topic-agent.ts` | 3345 → **121** | `topic-agent-line-merge.ts` 383 | `a7a1e2b` ＋ `1368cef` |
| 8 | `core/memory/daypart-close-tidy.ts` | 1184 → **63** | `…-exec.ts` 296 | `437ce61` |
| 9 | `adapters/creed-induction-wire.ts` | 713 → **51** | `…-writeback.ts` 204 | `40c9df1` |

共 228 个新职责件，全部 ≤400 行。基线只收紧：文件 85→**78**、函数 88→**78**。

## 二 · 行为不变（每项的证据）

- **每项**：`tsc -p app/tsconfig.build.json` exit 0；对外导出名逐名比对（`ui-api` 40/40、`ui-api-wired` 59/59、charter 56/56 与 39/39、`main` 93/93、`pipeline` 20/20、`topic-agent` 135/135、`daypart-tidy` 45/45、`creed` 11/11）。
- **第 1 项**：路由表条数／顺序／方法／路径／handler 逐条与 HEAD 相同；`check-routes` 44/44 已探测全过（仅既存 `POST /feedback` 未入计划）。
- **第 6、8 项**：临时仪器把拆前原件与新件在同一夹具上逐字节对拍（pipeline 4 场景全 SAME；daypart 17 项全 SAME）。
- **第 5 项**：`createMain` 11/11 SAME、`createWiredMain` 6/6 SAME（含 `wiring()`／`assembly()` 全量 JSON、`app.open` 载体载荷）；支持库扩展点那 4 行原样搬到 `main-wired-register.ts`。
- **第 7、9 项**：TS 编译器 API 逐函数比对（topic 64 个、creed 12 个，missing=none），文本差异只有 `export` 前缀与拆出的子函数。
- **第 3 项**：`three-chains 63/63`、`tidy-maintain 96/96`、`yellows 36/36`；**第 4 项**：`integration 56/56`、`recall 50/50`、`expectation-e2e 56/56`。

## 三 · 最终验证（Lead 实跑）

```
tsc -p app/tsconfig.build.json            → exit 0
check-code-health ① 文件=1027;越线=78;新超线=[];变长=[];陈旧登记=[]  → PASS
check-code-health ② 函数=4583;债额=78;新超线=[];陈旧登记=[]         → PASS
gate-fast                                 → GATE-FAST PASS（74.5s；26 步）
build-product                             → 冒烟通过（/health 200 → /v1/models 200 → /app/open 200）
check-wiring --product                    → verdict=PASS failed=0/6
```

`app/data/**` 0 diff；写入口仍 5 条；`product/archives/index.json` 未变。

## 四 · 唯一未达字面：第 1 项 8 个函数真实 AST 仍 >80

`check-code-health` 的朴素解析把「解构参数的 `{`」当函数体起点，这 8 个函数被少算而放行；按 TypeScript AST 实测：

| 函数 | 真实行数 |
|---|---|
| `ui-api-turn-handler.ts::turnHandler` | 258 |
| `ui-api-post-turn.ts::postTurnWork` | 250 |
| `ui-api-turn-reply.ts::turnRoundReply` | 229 |
| `ui-api-turn-layers.ts::turnRoundPromptLayers` | 210 |
| `ui-api-turn-core.ts::turnRoundPipeline` | 201 |
| `ui-api-turn-report.ts::turnRoundFinishTurn` | 141 |
| `ui-api-creed-post.ts::creedTick` | 145 |
| `ui-api-feedback.ts::confirmHandler` | 127 |

为什么没继续拆：这些函数是一轮 16 段的**状态接力**，再拆需要把几十个局部值改成显式入参（相当于再做一层状态接力）——那是重构，不是搬移，与 P2「行为逐字不变」冲突。执行方按纪律停在阶段边界并在 `team/REPORT-split-ui-api-20261206.md` §六-2 逐条登记。
**其余 8 项**：AST 实测函数 ≤80（如 `main` 项最大 61 行、`pipeline` 最大 65 行）。

## 五 · 收口时改的三处"读口径"（判据未改）

拆分后，静态扫描类自检仍按旧路径读单个文件 ⇒ 改成读同一实现域，断言一字未改：

- `b06-modulation-judge.mjs` G4：白名单认整组 `core/pipeline*.ts`；
- `h104-awareness-check.mjs` H5：读整组 `pipeline*.ts`；两处闸字符串随拆分后的 `S.heard.unheard` 写法原样更新（同一判据：写入被 unheard 拦住）；
- `check-memory-v2-e2e.mjs` W1／W1b：改用 `ui-api-source.mjs` 读 ui-api 实现域；
- 另：`check-support-extension.mjs` 的锚点路径、`check-scheduler-boundary.mjs` 与 `build-code-map.mjs`／`h74-wx-check.mjs` 的读文件口径，由各执行方跟进（断言未改）。

## 六 · 既存红（与本批无关，需另单）

1. `check-routes` R2：`POST /feedback` 在路由表、不在探测计划（`check-routes` 最后改动 12-04，feedback 是 12-05 加的）。
2. `check-wiring` 非 `--product` 模式 3/13：夹具缺 `MainDeps.cacheRoot`（错误早于本批改动段）。
3. `r60-creed-expectation-check`：夹具硬编码 `topic-store/v6`，而 store 已是 v8（两边都在 12-01 改，之后没跟上）。

## 七 · 回滚

每项一个提交 ⇒ 逐项 `git revert`；批界回滚可用 `git revert 9f3ca33 437ce61 1368cef a7a1e2b 0655e5a 40c9df1 d8fa407 db4b737 3ae36d0 479bb27`（按逆序自动处理）。
