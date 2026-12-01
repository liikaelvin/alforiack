# B-16 · 主线归属审计（`/turn` 首尾的线外步骤）

> 只读审计，不动代码。正文 `docs/MAINLINE-xinyun.md`；底账 `_tmp/b16/scan.md`；隐患正文 `_tmp/b16/order.md`。

## 一 · 条数对账

- 命令：`cd app/src/adapters && grep -nE "(claimMessage|refreshWxAtTurnStart|deliverAtEntry|promptEnvOf|selfActFeedOf|recordPromises|advanceExpectations|wireTurnEndWithReply|markSelfActConsumed|closeDaypartOnBoundary|runCreedInduction|recordExpectations|applyBaseWriteback|writeSnapshot|writeBaseBack|writeAxesBack|assertAxesUnchanged|assertSnapshotBaseUnchanged)\(" ui-api.ts | grep -vE '^[0-9]+: *(//|\*|/\*)' | grep -vE '^[0-9]+:import ' | wc -l`
- 输出：**19**（`_tmp/b16/scan.md` §一 有逐行原文）。
- 归属表 **19 行 ＝ 19 条**，行序＝行号升序，一一对应（`:1311`／`:1314` 是同一断言的两处调用，各算一行）。
- 附录另计 7 条「已在 main 内」的步骤（命令与输出见 `scan.md` §三）：到期结算 `main.ts:1307`／过期清理 `:1390`／
  时间贯穿 `:1396`／游标 `:1416`／落盘收口 `:1417`／8 段登记 `:2531`／轮档落口 `ui-api-wired.ts:1179`。
- `runCreedInduction` 内部 ⑦b 轴重算另计 2 条调用（`creed-induction-wire.ts:621`／`:622`）。

## 二 · 归属表摘要（15 MAIN ／ 4 INPUT）

| 归属 | 条 | 换成信号（**全部现成 id**） |
|---|---|---|
| **MAIN** | #4 `recordPromises`、#5 `advanceExpectations` | `turn.open`（两条合成**一个**模块 `expectation-open`；#1 是同一信号上的另一个模块） |
| **MAIN** | #6 `markSelfActConsumed` | `s6.emotion`（先判 s5 `produced`） |
| **MAIN** | #7 `wireTurnEndWithReply`（潜意识入库） | `s8.memory-write` |
| **MAIN** | #8 `closeDaypartOnBoundary` | `s13.diary` |
| **MAIN** | #9 `runCreedInduction`（含 ⑦／⑦b）——**唯一 BOTH?** | `s16.ascension`（模型调用多，建议做成 runner） |
| **MAIN** | #10 `recordExpectations` | `turn.close` |
| **MAIN** | #1 `deliverAtEntry` | `turn.open`（交付清队列） |
| **MAIN·闸/写** | #11 #12 #13 #16 #17 #18 #19（断面＋基座＋13 轴三写与三道闸） | `turn.persist`（三合一，一次 `deepMerge`） |
| **INPUT** | #15 `refreshWxAtTurnStart` | 外部 I/O；若要进 main ⇒ **需新增信号**（如 `world.refresh`） |
| **INPUT** | #3 `selfActFeedOf`（纯读）、#14 `claimMessage`（守门）、#2 `promptEnvOf`（装配，写口是旁路见 O6） | — |

落地前提（`scan.md` §六）：19 条信号里**真正有生产者的只有 `turn.open`／`turn.close`／`s14.time`**（`grep -rnE "emits: \[" core | grep -vE "emits: \[\]" | wc -l` ⇒ `1`，
且那条是通用转交口）⇒ `s6/s8/s13/s16` 四条要**补一次 `emits`**（新增生产点，不是新增 id）。

## 三 · 隐患摘要（7 处，正文 `_tmp/b16/order.md`）

1. **O1** `recordPromises`→`advanceExpectations`（`ui-api.ts:955/958`）只靠相邻两行；搬后序＝注册序（`main.ts:2553`），反了静默判失约。
2. **O2** 她的新期待必须下一轮才兑现（`:1284`）只靠「排在出话之后」；同挂 `turn.open` ⇒ 两阶段被压平。
3. **O3** 整理（`:1209`）→ 信念链（`:1251` 取 `:1260-1262` 的桩）只靠同一 `if`＋`tidied`；落并行道后读到空桩表**不报错**。
4. **O4** 同一 `snapshot.json` 一轮三次读改写（`:1705`／`:1711`／`:1719`）只靠三行相邻＋`io.writeText` 同步立即写；
   若一次改排队 ⇒ 基座/轴回写**被覆盖**且回读校验查不出。
5. **O5** `markSelfActConsumed`（`:1060`）必须在 s5 之后；挪前＝事件被标已交却没人消费，永久丢失。
6. **O6** `prompts` 片区直写（`core/prompt/call.ts:39-42`）绕开单写队列与 `io.entries()`。
7. **O7** 一次 `/turn` ＝ 建一个 main（`ui-api.ts:1673`），阻塞门只在实例内生效。

## 四 · 一句话

**如果只搬一条：搬「时段收尾整理 → 信念链」（`ui-api.ts:1209-1275` → `s13.diary` → `s16.ascension`）**——
它是 `/turn` 里唯一改长期人格状态的那段，现在只靠两个局部变量（`tidied`＋`try`）站着，写口是 main 完全看不见的 `topic-store.json`；
次优是把断面三写收口成 `turn.persist`（治 O4，但它治的是「写得不干净」，不是「主线缺一块」）。

## 五 · 纪律与边界

- 信号 id **一个没新造**；唯一需要「新增」的候选是天气抓取（#15），本单判它 INPUT，故实际零新增。
- 未改动任何代码／数据件；写域只有 `docs/MAINLINE-xinyun.md`、`_tmp/b16/scan.md`、`_tmp/b16/order.md`、本文件。
- 已知口径缺口（不粉饰）：`/turn` 里「入口钟」与 main 的 `now` 是两个源（`ui-api.ts:805-810` 自陈），本单不处理。
