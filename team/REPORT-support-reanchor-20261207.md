# 报告 · 支持库重锚（54 条 catalog ＋ 18 条 consumers）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-SUPPORT-REANCHOR-20261207` |
| 日期 | 2026-12-07 |
| 执行者 | **lead**（本会话；署名＝实际执行者） |
| 结论 | 54 条 catalog 锚点全部重锚回现盘；h49 的 18 条红全部清零；两条检查**接进门禁**（gate-fast 31→**33 步**） |

---

## 一 · A1：`h110-support-lib.mjs anchors` 原始末行

```
ANCHORS ok=57 unresolved=0 total=57 dup=0
```

（57＝54 条历史条目 ＋ 本仓新增的 S18／L08／V14 三条；`dup=0`。）

## 二 · B1：`h49-consumers.mjs` 原始末行

```
CONSUMERS PASS：登记表 12 条产出／18 个读者；负控制=（无）
```

## 三 · A2：54 条 old→new 映射（`main.ts` → 拆分件）

| id | old | new | text（前 44 字） |
|---|---|---|---|
| S01 | `app/src/core/main.ts` | `app/src/core/main-run.ts:189` | "function enqueueInto(rt: MainRuntime, request |
| S02 | `app/src/core/main.ts` | `app/src/core/main-enqueue.ts:37` | "signalSpecOf(request.id); // 未知信号 ⇒ 抛（带原串）；清单 |
| S03 | `app/src/core/main.ts` | `app/src/core/main-enqueue.ts:17` | "export function takeSeq(rt: MainRuntime, expl |
| S04 | `app/src/core/main.ts` | `app/src/core/main-enqueue.ts:42` | "queue.push(signal);" |
| S05 | `app/src/core/main.ts` | `app/src/core/main-trigger-signals.ts:69` | "if (isTriggerSignalId(name)) return TRIGGER_C |
| S06 | `app/src/core/main.ts` | `app/src/core/main-dispatch.ts:30` | "export function buildDispatch(modules: readon |
| S07 | `app/src/core/main.ts` | `app/src/core/main-run.ts:181` | "function registerModule(rt: MainRuntime, modu |
| S08 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:179` | "if (!background && signal.trace.seq <= rt.cur |
| S09 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:202` | "const now = rt.roundAt!;" |
| S10 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:252` | "hookOut = await rt.deps.beforeSignal(signal,  |
| S11 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:281` | "if (signal.lane === 'cloud' && rt.gate.cloud  |
| S12 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:301` | "for (const id of sr.listeners) {" |
| S13 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:354` | "const emitRequest = { id: emit.id, trigger: e |
| S14 | `app/src/core/main.ts` | `app/src/core/main-wired.ts:181` | "const result = schedulerTimer(input);" |
| S15 | `app/src/core/main.ts` | `app/src/core/main-wired.ts:150` | "const prior = readLifecycleState(main.cache.r |
| S16 | `app/src/core/main.ts` | `app/src/core/main-wired-register.ts:111` | "const module = injected === undefined ? timeS |
| S17 | `app/src/core/main.ts` | `app/src/core/main-wired-register.ts:89` | "for (const spec of glue.createTurnChainSpecs( |
| P01 | `app/src/core/main.ts` | `app/src/core/main-io-atomic.ts:22` | "export function writeTextAtomic(file: string, |
| P02 | `app/src/core/main.ts` | `app/src/core/main-io-atomic.ts:24` | "if (parent !== '' && !existsSync(parent)) mkd |
| P03 | `app/src/core/main.ts` | `app/src/core/main-io-atomic.ts:39` | "function appendLineAtomic(file: string, line: |
| P04 | `app/src/core/main.ts` | `app/src/core/main-io-atomic.ts:49` | "function appendRawAtomic(file: string, text:  |
| P05 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:65` | "export function enqueueIo(state: MainIoState, |
| P06 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:70` | "export function drainIo(state: MainIoState):  |
| P07 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:131` | "enqueueIo(state, () => ioWrite(state, 'state' |
| P08 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:137` | "const written = appendShardedLine(file, JSON. |
| P09 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:143` | "enqueueIo(state, () => ioWrite(state, 'diary' |
| P10 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:147` | "enqueueIo(state, () => ioWrite(state, 'diary' |
| P11 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:151` | "enqueueIo(state, () => ioWrite(state, 'turn', |
| P12 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:115` | "const chars = mode === 'append' ? appendRawAt |
| P13 | `app/src/core/main.ts` | `app/src/core/main-write-queue.ts:32` | "export function createWriteQueue(cache: Cache |
| P14 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:123` | "withFileLock(rt.cursorFile, () => { writeCurs |
| P15 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:319` | "const sealed = sealTimeTrace({" |
| P16 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:34` | "function artifactsNow(host: MainIoHost): Main |
| P17 | `app/src/core/main.ts` | `app/src/core/main-contract.ts:86` | "export function handlerCacheOf(cache: CachePo |
| L01 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:233` | "rt.lastSweep = sweepAfter(rt, seq, now, sr.wr |
| L02 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:98` | "function advanceCursor(rt: MainRuntime, signa |
| L03 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:120` | "enqueueIo(rt.ioState, () => ({ kind: 'cursor- |
| L04 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:195` | "rt.ioState.seq = null;" |
| L05 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:186` | "const dropped = rt.ioState.queue.length;" |
| L06 | `app/src/core/main.ts` | `app/src/core/main-run.ts:72` | "const selfMaxAge = deps.cacheMaxAge ?? CACHE_ |
| L07 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:189` | "const landedText = run.landedOwners.length == |
| V01 | `app/src/core/main.ts` | `app/src/core/main-errors.ts:22` | "function requireInjected<T>(value: T | null | |
| V02 | `app/src/core/main.ts` | `app/src/core/main-run.ts:57` | "if (gate.local !== 'serial') throw new Error( |
| V03 | `app/src/core/main.ts` | `app/src/core/main-dispatch.ts:12` | "function assertModule(module: RegisteredModul |
| V04 | `app/src/core/main.ts` | `app/src/core/main-dispatch.ts:52` | "if (item.owner !== moduleId) throw new Error( |
| V05 | `app/src/core/main.ts` | `app/src/core/main-dispatch.ts:60` | "if (!isSignalId(emit.id)) throw new Error(`模块 |
| V06 | `app/src/core/main.ts` | `app/src/core/main-write-queue.ts:37` | "if (job.owner !== job.moduleId) {" |
| V07 | `app/src/core/main.ts` | `app/src/core/main-pump.ts:171` | "if (maxSteps !== undefined && (!Number.isInte |
| V08 | `app/src/core/main.ts` | `app/src/core/main-io-atomic.ts:34` | "if (back !== text) throw new Error(`[main] 写后 |
| V09 | `app/src/core/main.ts` | `app/src/core/main-io-build.ts:100` | "if (typeof path !== 'string' || path === '')  |
| V10 | `app/src/core/main.ts` | `app/src/core/main-wired.ts:65` | "if (deps.strictTriggers === true) assertTrigg |
| V11 | `app/src/core/main.ts` | `app/src/core/main-wired.ts:102` | "return checkAssembly({" |
| V12 | `app/src/core/main.ts` | `app/src/core/main-wired.ts:72` | "assertAssembly(assemblyReport, 'createWiredMa |
| V13 | `app/src/core/main.ts` | `app/src/core/main-dialogue.ts:83` | "function assertDialogueEmit(moduleId: string, |

## 四 · B2：consumers 的 old→new（11 处）

| 产出/读者 | old | new |
|---|---|---|
| settlement-state | `main.ts:1012`（越界）＋`due-settlement.ts:646`（非写行） | `due-settlement.ts:722`（`writeText('state'`） |
| settlement-steps | `main.ts:1016`＋`due-settlement.ts:674` | `due-settlement.ts:750`（`writeText('step'`） |
| settlement-diary-ledger | `main.ts:1020`＋`due-settlement.ts:697` | `due-settlement.ts:773`（`writeText('diary'`） |
| diary-text | `main.ts:1024`＋`due-settlement.ts:746` | `due-settlement.ts:822`（`writeText('diary'`） |
| memory-library | `due-settlement.ts:759`（`*/` 行） | `due-settlement.ts:835`（`writeText('memory'`） |
| turns | `main.ts:1028`（越界） | `main-io-build.ts:151`（`ioWrite(state, 'turn'`） |
| signals-cursor | `main.ts:1147` | `main-pump.ts:125`（`kind: 'cursor'`） |
| cursor-at-rollback | `main.ts:1142` | `main-pump.ts:120`（`kind: 'cursor-rollback'`） |
| subconscious-state | `ui-api-wired.ts:1183`（文件缩到 187 行） | `ui-api-wired-signal-bridge.ts:102`（`writeText('memory'`） |
| subconscious-wire-log | `ui-api-wired.ts:1184` | `ui-api-wired-signal-bridge.ts:103`（`writeText('wire-log'`） |
| subconscious-shadow-log | `ui-api-wired.ts:1185` | `ui-api-wired-signal-bridge.ts:104`（`writeText('shadow-log'`） |
| snapshot（两处） | `ui-api-wired.ts:997`／`ui-api.ts:792` | `ui-api-turn-handler.ts:238`／`ui-api-wired-bridge-modules.ts:57` |
| 读者 main-boot-read-cursor | `main.ts:1054` | `main-pump.ts:99`（`readCursor(rt.cursorFile)`） |

另有一处**判据尺**的配套订正（不是放宽）：`h49-consumers.mjs` 的写点匹配原只认
`writeText('KIND'`／`ioWrite('KIND'`／`kind: 'KIND'`；拆件后 `ioWrite` 多了 `state` 实参
（`ioWrite(state, 'state', …)`），因此补上 `ioWrite(state, 'KIND'` 这一种**当前调用形状**。
判据仍是「这一行必须真的是写该 kind 的调用」，没有放宽成「包含 kind 字样就算」。

## 五 · A3/B3：删改说明

- **没有删任何条目**：54 条动作语义未动，只换 `anchor.file`／`anchor.text`／`line`（行号仍只作快照）；
- 新增三条（S18／L08／V14）原样保留；
- 读者 `prompt-render-waits-memory-version` → 改名 `prompt-render-waits-versions`（读记忆库＋断面），
  属另一单（提示词等待）的同批改动，本单未删读者。

## 六 · G：门禁

| 项 | 结果 |
|---|---|
| `h110-support-lib.mjs anchors` | `ok=57 unresolved=0 dup=0`（96ms） |
| `h49-consumers.mjs` | `CONSUMERS PASS`（215ms） |
| `gate-fast` | **PASS（33 步；83.7s）**（31＋这两条） |
| `app/data/**` | 0 diff |
| 写入口/工具 | 5 条／四件（未动） |
| 成品 | `build-product.mjs` 已重建 |

## 七 · `git show --stat` 与动了哪些文件

（与同批的提示词等待单合并提交；本单直接涉及：）

| 文件 | 为什么 |
|---|---|
| `app/src/core/support-catalog.ts` | 54 条锚点文本重锚（文件/文本/行号快照） |
| `app/src/core/support-consumers.ts` | 12 处写点/读点锚点重锚 |
| `app/scripts/h49-consumers.mjs` | 写点匹配补当前调用形状 `ioWrite(state, 'KIND'` |
| `app/scripts/gate-fast.mjs` | 两条检查接进门禁（31→33 步） |

## 八 · 残余风险

1. `h49` 是**行号锚**，源码一改就漂；本单把两条检查接进门禁后，漂了会当场红（不再静默）。
2. `support-catalog` 的 `line` 仍只是快照（`h110` 不判行号），改代码时只需保证 `text` 是原样子串。
3. 若以后再有拆件，应同时跑这两条机检——它们现在就在 `gate-fast` 里。
