# 心云 · 主线归属（MAINLINE-xinyun）

> **回答的所有者原话**：「感觉我们是不是漏掉了 main 作为主线的原因？」→「主线要有意识，一听到 `/turn` 就要警觉。」
>
> **本单是什么**：把 `POST /turn` 这条入口里**所有非输入侧的步骤**清点一遍（19 条调用点，逐条 `文件:行`），
> 逐条判它该进 main 还是该留在输入侧，并把「现在只靠代码位置保证的顺序」揪出来。
>
> **纪律**：只读＋只写文档；**不动代码**；信号 id **不新造**——`core/events.ts:62-82` 现有 19 条里没有对应物就写「需新增信号」。
> **底账**：清点命令与逐行输出在 `_tmp/b16/scan.md`；隐患正文在 `_tmp/b16/order.md`（本文件 §4 只给摘要）。

---

## §0 一句话结论

**`/turn` 不是「翻译成信号就完事」，它自己还干了 15 件该由 main 干的事**（19 条调用点里 15 条是状态推进／写盘），
其中 6 条直接读写**长期状态**（期待台账、心云记忆、潜意识状态、桩库、信念池、断面）。

主线之所以「不够主线」，不是 main 少了什么，而是**入口把 main 的五件套在函数体里私藏了一份**：
顺序靠上下相邻的代码行，幂等靠函数内局部变量（`tidied`／`try`），落盘靠入口自己 `io.writeText`，
游标只知道「这条信号处理完了」，不知道「这一轮还顺手改了多少长期状态」。

- 现有 19 条信号 id 里，**能对上语义的 7 条**（`turn.open`／`s6.emotion`／`s8.memory-write`／`s13.diary`／`s16.ascension`／`turn.close`／`turn.persist`；
  `s14.time` 作参照——心跳档一拍已经是 main 的处理器）；
  ⚠️ 其中 `s6.emotion`／`s8.memory-write`／`s13.diary`／`s16.ascension` **现盘没有任何生产者**（见 §2 附注），
  所以「用现成 id」的完整含义是「id 现成，但要补一个生产点」，不是「插上就能跑」；
- **需新增信号**的只有一处候选（天气抓取，若所有者坚持它不是输入侧）。

---

## §1 主线图（信号 → 分派 → 单写队列 → 游标 → 阻塞门）

```mermaid
flowchart TD
  subgraph ENTRY["入口 · adapters/ui-api.ts · POST /turn（turnHandler :1611）"]
    E0["claimed：claimMessage :1631（INPUT·去重闸）"] --> E1["refreshWxAtTurnStart :1661（INPUT·外部 I/O）"]
    E1 --> E2["createSignalBridge :1673 ⇒ createWiredMain :1142<br/>★ 一次 /turn ＝ 新建一个 main（游标从盘上续）"]
  end
  E2 --> Q["信号队列 · events.ts:217<br/>signalOf :205 · seq 由 seq.json 发号（main.ts:1105）"]
  Q --> P["pump() · main.ts:1243"]
  P --> BS["beforeSignal：到期结算 · main.ts:1307（已在 main）"]
  BS --> GATE{"阻塞门 · main.ts:1345<br/>lane=cloud 且 gate.cloud=parallel ？"}
  GATE -- "否（本地·写死串行）" --> L["逐监听者 handle → writers.drain() · :1369-1384"]
  GATE -- "是（云端·可并行）" --> CL["Promise.all 收齐 → 一次落盘 · :1345-1364"]
  L --> DISP["分派表 buildDispatch · main.ts:886（由各模块 on[] 反向生成）"]
  CL --> DISP
  DISP --> M1["lifecycle → hibernate → dialogue → self-initiate → diary"]
  M1 --> M2["8 段：wall→appraisal→emotion→affection→expression→speech→turn-write→memory-write<br/>turn-chain.ts:367 / 登记 main.ts:2531"]
  M2 --> M3["turn-chain 链尾守卫 · turn-chain.ts:384"]
  M3 --> M4["★ 入口模块 turn（TURN_PARTITION）· ui-api.ts:1682 → runTurnRound :794<br/>本单 19 条线外步骤全部在 runTurnRound／turnHandler 体内"]
  M4 --> WQ["单写队列 createWriteQueue · main.ts:315（patch.owner 必须＝模块 id）"]
  WQ --> SW["过期清理 sweepAfter · :1390"]
  SW --> TT["时间贯穿 sealTimeTrace · :1396"]
  TT --> CUR["游标 advanceCursor · :1416 ＋ drainIo :1417（游标最后落）"]
  CUR --> EM["emits 追加队尾 · :1432（＝下一段信号）"]
  EM --> P
```

**看图三处要点**

1. **`/turn` 的位置＝`M4` 那个方块**：它不在主线的「外面」，但在主线的「里面」又长了一条平行支流——
   `runTurnRound` 一个函数体里，指令执行序排着 19 条步骤（见 §2）。主线此时**已经在 pump 里**，
   只是这个处理器自己不交 patch、自己写盘、自己 `try/catch`。
2. **单写队列只收 `patch`**（`main.ts:1331-1338`；越界即抛在 `main.ts:907-908`／`:320`），
   而 `/turn` 那 6 条长期状态**一个 patch 都没交**：它们走的是入口自己的写口（`io.writeText`：`main.ts:1072` 同步立即写，
   或更外面的 `node:fs`——`expectation-wire.ts:34`／`cognition-side-store.ts:22`／`topic-store-file.ts:137`）。
3. **游标（`:1416`）前移时，它只知道「这条信号处理完了」**；这一轮 `runTurnRound` 顺手改的
   `expectations.json`／`memory.json`／`cognition-side.json`／`topic-store.json`／`snapshot.json` 都在同一个 handle 里，
   所以「已落盘」这件事**碰巧**成立（都排在 `advanceCursor` 之前），但它**不是被 main 保证的**，是被代码位置保证的。

---

## §2 归属表（清点 × 判定，合并表）

> 「位置」一栏：**之前**＝`turnHandler` 里、`bridge.run()` 之前；**之中**＝`runTurnRound`（在 `turn` 模块的 `handle` 内）；
> **之后**＝`bridge.run()` 返回之后、`turnHandler` 的返回之前。
> 「片／件」一栏写的是**真落盘的东西**（路径都相对工作区根）。
> **条数对账**：本表 19 行（#1–#19）**逐行 ＝ `_tmp/b16/scan.md` §一 主命令输出的 19 条**，行号升序一一对应；
> `#9a`／`#9b` 两行是 `runCreedInduction` **体内**的 ⑦／⑦b 子步（不在那 19 条里，另用 `scan.md` §二 的两条 grep 取证），**不计入账**。

| # | 步骤（谁） | 文件:行 | 触发条件 | 写哪些片／件 | 位置 | 归属 | 信号 id ／插入点 |
|---|---|---|---|---|---|---|---|
| 1 | `deliverAtEntry`：回合开始结算＋交付待发事件 | `ui-api.ts:884` → `deliver-entry.ts:22` → `entry-pipeline.ts:609` | 每轮 | 不写盘（`clearDelivered` 只改内存断面，随 #16 落 `snapshot.json`） | 之中（管道前） | **MAIN** | `turn.open`（现成），插在 `lifecycle` 之后、8 段 `wall` 之前（`main.ts:2490` vs `:2531`）；依据：消费掉待发队列＝状态推进，要幂等、要跟游标走 |
| 2 | `promptEnvOf`：把模型名／钟／提示词写口交给 core | `ui-api.ts:890` → `prompt-env.ts:42` → `core/prompt/call.ts:39-42` | 每轮 | `app/runtime/cache/prompts.json`（**直写片区，不经单写队列**） | 之中（管道前，装配） | **INPUT** | —；依据：装配件，本身不推进状态；它的写口是旁路（隐患 O6），不是「该不该进 main」的问题 |
| 3 | `selfActFeedOf`：取「已收尾未交」窗口 | `ui-api.ts:942` → `cognition-side-store.ts:195` | 每轮 | 不写（纯读窗口） | 之中（管道前） | **INPUT** | —；依据：纯读 |
| 4 | `recordPromises`：他那句话带承诺措辞⇒记一条明示期待 | `ui-api.ts:955` → `expectation-wire.ts:410` | 每轮 | `app/runtime/expectations.json` ＋ `app/runtime/readings/expectations.jsonl` | 之中（管道前） | **MAIN** | `turn.open`（现成），与 #5 合成**一个**模块，注册在 8 段 `wall` 之前；依据：状态推进＋幂等（id 已存在跳，`expectation-wire.ts:386`） |
| 5 | `advanceExpectations`：判兑现→结账（信任位移）→算渴望 | `ui-api.ts:958` → `expectation-wire.ts:288` | 每轮 | 同 #4 ＋ **心云** `app/runtime/memory.json`（`expectation-wire.ts:318-320`） | 之中（管道前） | **MAIN** | 同 #4 的模块内**第二句**（`await` 序）；依据：它的 `driverValues`／`trustDelta` 要被本轮 s7 吃（`ui-api.ts:1049-1056`）⇒ 必须早于管道 |
| 6 | `markSelfActConsumed`：把交出去过的窗口标已交 | `ui-api.ts:1060` → `cognition-side-store.ts:205` | 本轮真有 selfAct 事件（`:1060` 的 `if`） | `app/runtime/cognition-side.json`（`writeSideFile:81`，`.tmp`→`rename`） | 之中（管道后） | **MAIN** | `s6.emotion`（现成，**无生产者**）：先读 `s5` 片区判 `produced` 再标；依据：消费标记＝状态推进，标早了就是**吞事件**（隐患 O5） |
| 7 | `wireTurnEndWithReply`：确认轮末「她这句话」入库 | `ui-api.ts:1128` → `subconscious/turn-write.ts:1044` | 每轮出话之后 | 潜意识 `state.json` ＋ `wire-log`（经 `io.writeText('memory'/'wire-log')`，`turn-write.ts:985-987`） | 之中（出话后） | **MAIN** | `s8.memory-write`（现成，**无生产者**，「记忆写」正是这一段）；依据：这就是链上第 8 段，现在它绕过段模块自己写 |
| 8 | `closeDaypartOnBoundary`：时段收尾⇒整理⇒落桩 | `ui-api.ts:1209` → `daypart-tidy-wire.ts:122` → `topic-store-file.ts:137` | 时段键变化（`ui-api.ts:1184` 的三格判定） | `app/runtime/topic-store.json`（桩库，真写盘）＋ `patch`（断面 `character.lastTidyAt`） | 之中（管道后） | **MAIN** | `s13.diary`（现成，「日记」＝日切／时段收尾，**无生产者**），插在 `diary-trigger` 模块之后；依据：状态推进＋幂等（同段第二次直接跳过，`daypart-tidy-wire.ts:127-132`） |
| 9 | `runCreedInduction`：征兆→推荐→选举→立住→升核心→成长 | `ui-api.ts:1251` → `creed-induction-wire.ts:286` | `daypartTidy.tidied === true`（`ui-api.ts:1243`） | `topic-store.json`（信念池＋核心集，`:676-684` 一次写）＋ `readings/creed-induction.jsonl` | 之中（整理后） | **MAIN**（**BOTH?** 见下） | `s16.ascension`（现成，**无生产者**，「飞升」＝升核／换核），由 `s13.diary` 成功时 `emits`；依据：改**长期人格状态**，且要可重放（幂等） |
| **9a** | ↳ ⑦ 底色重算（`affectionWrite`）**子步**（不计入 19） | `creed-induction-wire.ts:534-601`（`:566`） | 核心集变了 | 不写，只交读数 | 之中 | **MAIN**（随 #9） | 同 `s16.ascension`；依据：纯函数，写盘归 #17 |
| **9b** | ↳ ⑦b 13 轴重算（`axesWrite`）**子步**（不计入 19） | `creed-induction-wire.ts:604-665`（`recomputeAxes:621`／`rebaseAxes:622`） | 给了 `initAxes` 且核心集变动 | 不写，只交读数 | 之中 | **MAIN**（随 #9） | 同 `s16.ascension`；依据：同 9a，写盘归 #18 |
| 10 | `recordExpectations`：她这一轮的话＋整理摘要⇒记期待 | `ui-api.ts:1284` → `expectation-wire.ts:367` | 每轮 | `expectations.json` ＋ `readings/expectations.jsonl` | 之中（出话后） | **MAIN** | `turn.close`（现成「回合收尾」，现有监听者只有 `lifecycle`，`core/lifecycle.ts:399`，可直接加模块）；依据：状态推进＋幂等；**必须晚于出话**（隐患 O2） |
| 11 | `applyBaseWriteback`：新基座并进本轮内存断面 | `ui-api.ts:1302` → `base-writeback.ts:69` | 成长轮（`affectionWrite !== null`） | 不写（纯函数；内嵌来路闸 `assertWritebackSource:60`） | 之中（写盘前） | **MAIN·闸**（不单独成信号，随 #16） | `turn.persist`；依据：闸与写必须同一条信号，否则闸可绕过 |
| 12 | `assertSnapshotBaseUnchanged`（抖动轮） | `ui-api.ts:1311` → `core/numeric/base-layer.ts` | `initParamsBase === null`（抖动轮） | 不写（断言） | 之中 | **MAIN·闸**（随 #16） | `turn.persist`；依据：同上 |
| 13 | `assertSnapshotBaseUnchanged`（成长轮·改写前那一份） | `ui-api.ts:1314` | 成长轮 | 不写（断言） | 之中 | **MAIN·闸**（随 #16） | `turn.persist`；依据：同上 |
| 14 | `claimMessage`：同 `messageId` 只处理一次 | `ui-api.ts:1631` → `user-said.ts:159` | 每条 `/turn`（第一件事） | 读 `cache/turn.json`；写**进程内**台账 `MESSAGE_LEDGER`（不落盘） | 之前 | **INPUT** | —；依据：守门，不推进状态；且必须早于任何写（重复投递要能整轮早退） |
| 15 | `refreshWxAtTurnStart`：按 TTL 抓天气／定位 | `ui-api.ts:1661` → `wx-refresh.ts:405` → `weather-reality-store.ts:56` | 装配给了 `wxRefresh` 且 TTL 到期（`:406` 没给⇒不抓） | `app/runtime/cache/wx-reality.json`（原子写） | 之前 | **INPUT** | —（若所有者判它该进 main ⇒ **需新增信号**，如 `world.refresh`；现成 `s12.world` 是「世界段」语义不符）；依据：外部 I/O，不是状态推进，失败只进读数（`wx-refresh.ts:424`） |
| 16 | `writeSnapshot`：本轮断面合并写 | `ui-api.ts:1705` → `core/snapshot.ts:211` → `mergeSnapshot:202` | 每轮 | `app/runtime/snapshot.json`（`character`／`world`／`gates`／`gaps`／`turn`／`at`） | 之后 | **MAIN** | `turn.persist`（现成，「落盘」）；依据：断面是 main 的「五大落点」之一（`main.ts:80-90`），却由入口写 |
| 17 | `writeBaseBack`：新基座写回顶层 `initParams.affectionBase` | `ui-api.ts:1711` → `base-writeback.ts:91` → `init-params.ts:190` | `bundle.initParamsBase !== null`（成长轮） | 同一份 `snapshot.json` 的顶层 `initParams`（**第三个读改写者**） | 之后 | **MAIN** | `turn.persist`（与 #16 **同一次写**）；依据：同文件三次读改写＝隐患 O4 |
| 18 | `writeAxesBack`：13 轴当前值写回 `initParams.axisValues` | `ui-api.ts:1719` → `axis-writeback.ts:58` | `bundle.initParamsAxes !== null`（升核／换核） | 同上（`initParams.axisValues`） | 之后 | **MAIN** | `turn.persist`；依据：同 #17 |
| 19 | `assertAxesUnchanged`：抖动轮核一遍「13 轴一格没动」 | `ui-api.ts:1721` | `initParamsAxes === null` | 不写（断言，读盘两次比） | 之后 | **MAIN·闸**（随 #16） | `turn.persist`；依据：它是 #18 的负控制，必须与写在同一条信号里 |

**§2 附注：id 现成 ≠ 有人发（本表每条的落地前提）**

现盘上真正有生产者的信号只有三条承载信号：`turn.open`（`ui-api-wired.ts:1219` 的 `enqueue`／`main.trigger`）、
`turn.close`、`s14.time`（`tick` 折过来，`EVENT_SIGNALS`／`TRIGGER_CARRIER`，`main.ts:1541-1549`）。
**其余 16 条信号在产品路径上没有生产者**——取证：

```bash
cd app/src && grep -rnE "emits: \[" core | grep -vE "emits: \[\]" | wc -l
# 输出：1   （唯一那条在 core/main.ts:1951，是 trigger 模块的通用转交，不是任何业务模块在发信号）
```

⇒ 本表写「`s6.emotion`／`s8.memory-write`／`s13.diary`／`s16.ascension`」时，**id 是现成的、语义是对得上的，
但落地要先补一个生产点**（上游处理器 `emits`，或入口按序入队）；这不是新增信号，是新增一次 `emits`。
⚠️ 还有一个具体障碍：入口模块的适配器把 `emits` **写死成空表**（`ui-api-wired.ts:638`
`handle: async (…) => ({ patch: […], emits: [] })`）⇒ 任何「上游 emits 下游」的搬法都要先放开这一格，
否则处理器返回的 `emits` 一步也传不出去（`main.ts:1339-1344` 只转交模块真交上来的 `emits`）。
`turn.open`／`turn.close`／`turn.persist` 三条**已有**生产点或可直接入队（`main.ts:1432` 的队尾追加），落地代价最低。

**合并成信号后的形状（MAIN 类 15 条 → 7 条信号）**

| 信号（全部现成） | 承载的行 | 号 | 说明 |
|---|---|---|---|
| `turn.open` | #1 #4 #5 | 3 | 回合开始：交付清队列（#1）＋ 期待窗口推进（#4/#5 合一个模块 `expectation-open`） |
| `s6.emotion` | #6 | 1 | s5 跑完才标已交 |
| `s8.memory-write` | #7 | 1 | 轮末记忆入库（潜意识） |
| `s13.diary` | #8 | 1 | 时段收尾整理（落桩库） |
| `s16.ascension` | #9（含 9a／9b） | 1 | 信念链（⑦／⑦b 只交读数） |
| `turn.close` | #10 | 1 | 后半段期待识别（她这轮说的话） |
| `turn.persist` | #11 #12 #13 #16 #17 #18 #19 | 7 | **一次** `deepMerge` 写全断面＋两个 initParams 块；三道闸与写同一处 |
| `s14.time` | —（本单不涉及） | 0 | 参照：心跳档一拍已经是 main 的处理器（`modules/heartbeat-beat.ts`） |

**BOTH?（唯一一处）**：**#9 `runCreedInduction`**。两难在于——
它是纯状态推进（该进 main 走游标），但它内部有 **3 次以上模型调用**（推荐 `creed-induction-wire.ts:351`／选举 `:380`／成长 `:516`）。
进本地串行道（`main.ts:1369` 一段一 `drain`）会把整轮的阻塞门拖长到「模型时长 × N」；
不进 main 又回到今天这样：入口一换壳（CLI／OpenAI 端点／心跳）这条链就得重写一遍或干脆漏掉。
**建议**：进 main，但**不进串行主链**——按 `due-settlement` 的形状做成 runner（`jobRunners`，`ui-api-wired.ts:1123`），
由 `s13.diary` 成功时把「整理物证」入账，`s16.ascension` 只负责起跑并把结果回落片区。
这条建议要动信号语义，属所有者裁定，本单只登记。

---

## §3 迁移清单（MAIN 类逐条：先后顺序 / 依赖 / 风险）

> 原则：**一次搬一条链，每条都保持「搬完后重放同一轮不双计」**。顺序＝下面的 M1→M7。
> 每条都写明「先决条件」与「回滚点」。

| 步 | 搬什么 | 先决条件（依赖） | 落地形状 | 主要风险 | 回滚点 |
|---|---|---|---|---|---|
| **M1** | #16 #17 #18 #19（断面三写 ＋ 13 轴负控制）→ `turn.persist` | 无（现成信号已登记且无处理器：`events.ts:157`） | 一个处理器：读本轮各产物的片区（`turn` 片区 ＋ `s13`／`s16` 片区），**一次** `deepMerge` 写 `snapshot.json`（`character`＋`initParams.affectionBase`＋`initParams.axisValues`），写口仍 `io.writeText('snapshot',…)` | 现盘上「三写」的顺序保证（O4）会换载体：若三块数据有一块缺，必须**整份不写**并如实报（不许写半截）；`writeInitParams` 的回读校验要跟着搬 | 保留 `writeBaseBack`／`writeAxesBack` 两个函数体不动，只换调用点 ⇒ 一键切回 |
| **M2** | #11 #12 #13（基座回写的来路闸 ＋ 两条互斥的断面级断言）挂进 M1 同一处理器 | M1 完成（同一条信号才有意义） | 闸变成「写之前先比、写之后回读再比」 | 抖动轮与成长轮走两条互斥分支（`ui-api.ts:1310-1321` 的 `if/else`），搬的时候**不许合成一条**，否则成长轮的「只许成长改基座」会退化成全量断言 | 闸函数原样保留（`core/numeric/base-layer.ts`），只是调用点挪 |
| **M3** | #8 `closeDaypartOnBoundary` → `s13.diary` | M1（它要往断面交 `patch`；若 M1 已把断面收口，这里改成交**片区数据**） | 处理器：判定时段边界 → 调链 → **patched 产物落 `s13` 片区**（不再直接写断面） | 这步有模型调用（`ui-api.ts:1203` 的 `askModel`），本地串行道会被拖长（同 #9 的两难，规模小一档）；另外它现在 `persist:false`（`daypart-tidy-wire.ts:82`）——搬后必须真的改成「交 patch」而不是「偷偷写盘」 | `persist:false` 分支保留了一个入口，切回入口仍在 |
| **M4** | #9 `runCreedInduction`（含 9a／9b）→ `s16.ascension` | M3（`pegIds` 来自整理链 `readBack.pegs`，O3） | `s13.diary` 成功时 `emits: [{id:'s16.ascension'}]`（队尾追加＝保证在后，`main.ts:1432`） | 模型调用多（两难，见 §2 BOTH?）；`writeTopicStore` 是**整库写**（`:681`），重放必须靠信念 id／核心集幂等（`setCore`／`setCreeds` 已幂等）；失败要记 `skipped`＋原因，不许吞 | 该件的写盘集中在 `:681` 一处，切回入口只改调用点 |
| **M5** | #7 `wireTurnEndWithReply` → `s8.memory-write` | s8 段已是 main 的模块（`turn-chain.ts:367`，但**产品路径常年 `missing`**，见 `ui-api-wired.ts:140-163` 的 `MEMORY_WRITE_INJECTION_BLOCKERS`） | 把「潜意识入库」变成 s8 段的**能力**（端口注入），段交出 `cache:memory-write.id` | s8 段的入参缺三格（`library`／`id`／`initialActivation`，见上引 blockers）——搬之前要么补权威来源，要么让 s8 明写 `missing` 而由处理器接管写口；**不许**把 legacy 形状的记忆冒充 `MemoryEntry[]` | 现在的 `wireTurnEndWithReply` 调用点保持可切回 |
| **M6** | #4 #5（期待链前半段）→ `turn.open`；#10（后半段）→ `turn.close` | M1（两条链都写 `expectations.json`／`memory.json`，且要可重放） | `turn.open` 上一个模块 `expectation-open`（两句 `await`，O1）；`turn.close` 上一个模块 `expectation-record` | 两份 JSON 都**不在 main 的五大落点里**（`main.ts:80-90`）⇒ 要决定：是继续直写（旁路），还是给 `MainIoKind` 加一格（**改口径，要所有者裁**）。另：`turn.close` 现在只有 `app.close` 在折（`TRIGGER_CARRIER`，`main.ts:1543`），别和「回合收尾」混成一条语义 | 两步分开搬，先 #4/#5（它们决定 s7 的驱动值），后 #10 |
| **M7** | #6 `markSelfActConsumed` → `s6.emotion` | s5 段在 main 里真产出（`main.ts:2531`）；且 s6 从 s5 片区读 | 处理器：读 `s5` 片区 `status==='produced'` ⇒ 标已交；否则记 `skipped` 不标 | 若 s5 常年 `missing`（产品路径 s5 走 act 档，`ui-api.ts:1015`），这条会永远不标 ⇒ 事件每轮重交。必须把这格写进读数（`selfActSkipped`） | 现在的 `if (selfActFeed.events.length > 0)` 一行保留 |

**不搬的（INPUT 类，逐条给理由）**

- #14 `claimMessage`：守门；它必须早于任何写（重复投递要能整轮早退，`ui-api.ts:1632-1653` 那段就是「不读断面、不跑段、不调模型、不写断面」）。
- #15 `refreshWxAtTurnStart`：外部 I/O（HTTP），失败也只进读数（`wx-refresh.ts:424-426`）；进 main 会把「网」挂在游标上。
- #3 `selfActFeedOf`：纯读。
- #2 `promptEnvOf`：装配件（把模型名／钟／写口交给 core），本身不推进状态；
  **但它随手开的那条写口是旁路**（`core/prompt/call.ts:39-42` 直写 `cache/prompts.json`，不经单写队列）——见隐患 O6。

---

## §4 隐患清单（摘要；正文 `_tmp/b16/order.md`）

七处「顺序只靠代码位置」，按危害排：

| 编号 | 现象（文件:行） | 现在靠什么 | 搬进 main 后会怎样 | 怎么改 |
|---|---|---|---|---|
| **O1** | 先 `recordPromises`（`ui-api.ts:955`）再 `advanceExpectations`（`:958`） | 同一 `try` 块里相邻两行 | 两条模块 ⇒ 序＝**注册序**（`main.ts:2553`），与语义无关；反了就「新承诺当轮被判失约」，**判据不报错** | 合成一个模块，`handle` 内 `await` 两句 |
| **O2** | 她这轮新说的期待必须下一轮才判兑现（`ui-api.ts:1284`） | 它排在管道（`:965`）与出话（`:1092`）之后那一行 | 若与前半段同挂 `turn.open` ⇒ 两阶段被压平（R87 口径破了） | 挂 `turn.close`；先后由「`bridge.run()` 之后再 `main.enqueue({id:'turn.close'})`」保证（或放开 `asTriggerModule` 的 `emits: []`，`ui-api-wired.ts:638`），不能靠注册序 |
| **O3** | 整理（`:1209`）必须先于信念链（`:1251`，`pegIds` 取自 `:1260-1262`） | 同一 `if` ＋ `tidied` 局部变量 ＋ 相邻代码 | 拆两条信号后，若落并行道（`main.ts:1345`）⇒ 信念链读到空桩表，**不报错**，只记「该桩没有可判的段落」 | `s13.diary` 成功时 `emits:['s16.ascension']`；`s16` 从片区读物证，缺就 `skipped` |
| **O4** | 同一 `snapshot.json` 一轮三次读改写（`:1705`／`:1711`／`:1719`） | 三行相邻＋`io.writeText` 是**同步立即写**（`main.ts:1072`） | 若其中一次改成**排队写**（像 `io.writeTurn` `:1066`），它的文本在读盘时已定死 ⇒ 后落的基座/轴回写**被覆盖**，`writeInitParams` 的回读校验还查不出来 | 三合一成 `turn.persist` 的一次 `deepMerge`；或 main 内按 `path` 串行 |
| **O5** | `markSelfActConsumed`（`:1060`）必须在 s5 之后 | 「它在 `await runSnapshotTurn` 之后那一行」 | 注册到管道模块之前 ⇒ 事件被标已交却没人消费 ⇒ **永久丢失**，无读数 | 挂 `s6.emotion`，先判 s5 `produced` |
| **O6** | `prompts` 片区直写（`core/prompt/call.ts:39-42`） | 无保证（旁路） | 「唯一写手」这句话不成立；且它与 `turn` 同根，会被 main 的过期清理当自家片区扫（`:1390`） | 换成注入端口（需新增 `MainIoKind`，要裁） |
| **O7** | 一次 `/turn` ＝ 建一个 main（`ui-api.ts:1673`→`ui-api-wired.ts:1142`） | 跨请求连续靠 `cursor.json`／`seq.json` ＋跨进程锁 | 阻塞门只在**本实例内**生效，同进程可同时有 N 个 main（`/turn`／三条生命周期／心跳各一） | 架构口径（要不要「一进程一 main」），本单只登记 |

---

## §5 一句话：如果只搬一条，搬哪条

**搬 `closeDaypartOnBoundary → runCreedInduction` 这一整条（`ui-api.ts:1209-1275` → `s13.diary` → `s16.ascension`）。**

理由三条，按分量排：

1. 它是 `/turn` 里**唯一决定长期人格状态**的推进（桩库／信念池／核心集／基座／13 轴），
   其余 14 条 MAIN 全是「这一轮的记忆与账」；把长期状态交给游标，才叫「main 是主线」。
2. 它今天的安全**完全靠两处局部变量**（`tidied` 与两个 `try`）：换一个入口（CLI／OpenAI 兼容端点／心跳拍）
   这段就没了——`/v1/chat/completions` 已经复用了同一个 `turnHandler`（`ui-api.ts:1839`），
   只要有人写第三条不带 `runTurnRound` 的入口，整理与信念链就静默不跑。
3. 它的写口是 main **完全看不见**的一个库文件（`topic-store.json`），
   搬进去之后「单写队列／游标／可重放」这三件事第一次覆盖到人格层——而不是只覆盖 8 段的 `cache/*.json`。

次优：搬 **M1（断面三写三合一进 `turn.persist`）**——它每轮都发生、且是 O4 这条「同文件三次读改写」的唯一根治办法；
但它治的是「写得不干净」，不是「主线缺一块」，所以排第二。
