# 计划：把记忆 V2 焊进 main 主链路（代码，不是数据）

> 2026-12-01。**先查证、后写计划；本文件不动代码。**
> 目标不是“把沙盒数据搬进产品”，是把记忆 V2 的**元器件**从 `/turn` 入口里摘出来，
> 接进 **main 主链路 ＋ 支持库**；一条链不够就加链。

## 〇、先给结论（对你那句话的回应）

**你说得对：沙盒里没有“整理的 loop”。** 但原因不是“整理坏了”，是软件形状：

- 现在**每个 HTTP 请求新建一套 main**（`ui-api.ts:3092 createSignalBridge`；`ui-api-wired.ts:1620`）。
  请求结束，main 的内存队列就没了；
- 整理是 `turn.post` 这一条**信号**，由 `/turn` 返回后同一个请求闭包里的 `setImmediate` 后台泵跑；
  没有“没人说话也自己转”的循环；
- 触发器（`trigger-wire.ts`）**没有定时器**：每次 `/turn`／`/tick`／`/app/open` 进来才 `fire()` 一拍
  （文件头逐字：「没有定时器、没有自转循环」）；
- 所以沙盒里只能“手动前推时钟 → 发一轮 `/turn` → 逼出一拍整理”，**证不了常驻 loop**。

⇒ 要把它焊成“元器件”，必须先有**常驻的 main 链**；否则整理永远只是 `/turn` 的尾巴。

## 一、查证：现在的软件形状

### 1.1 main 是什么

`core/main.ts` 五件套（文件头）：

1. 信号清单（`core/events.ts`，21 条 id）；
2. 分派表（模块 `on[]` 反向生成，不手写第二份）；
3. 单写队列（模块只交 `patch`，`owner` 必须＝模块 id；写盘只在 drain）；
4. 游标（`signals/cursor.json`，只前移，`seq <= 游标` 跳过）；
5. 阻塞门（local 串行、cloud 可并行）。

持久件写入走 `main.io`（`MainIoKind` 含 `cursor/state/step/diary/turn/memory/wire-log/shadow-log/snapshot`）；
模块**不许自己写盘**。

### 1.2 「一条链」现在长什么样

- 每条外部事件 → `createSignalBridge` 新建 main → `trigger.fire()` 一拍 → `enqueue` → `pump()`；
- `/turn` 这条请求里：入口把 `user.said`/`turn.open` 入队 → main 派给 `turn` 模块 →
  `turn` 模块跑 16 段流水线（`runTurnRound`）→ 返回；
- 返回后入口调 `startBackgroundPostTurn`：把 `turn.post` 入**后台队列**，`setImmediate` 起 `pumpBackground`；
- `creed.post` 是第二个后台分区，紧跟在整理后；
- 请求结束 ⇒ main 与后台泵一起释放。

### 1.3 `/turn` 下面“基本没有东西”？现状不是

现状 `/turn` 很胖：`ui-api.ts` 的 `turnHandler` / `runTurnRound` 里仍有十几条直接步骤；
记忆 V2 的调用点全在入口/`turn.post`：

| 记忆动作 | 现在在哪 |
|---|---|
| 写行式记录 | `/turn` 内 `appendRecordLines`（`ui-api.ts` 约 3194） |
| 打包成块 | 时段收尾整理链内部 `closeDaypartAndPersist`（`topic-store-file.ts:509`） |
| 涌现／再记忆 | `/turn` 出话前 `memoryV2EmergenceWireOf`（`ui-api.ts` 约 1669） |
| 按块回忆 | 检索闭包 `blockRecall`（`ui-api.ts` 约 1704） |
| 挂桩／期待／信念 | `turn.post` 的 `postTurnWork` → `memoryV2TidyWireOf`（约 2555） |
| 周期合并 | 同 `postTurnWork` → `mergePreviousPeriods`（约 2597） |

⇒ 目标“入口薄、main 厚”现在**还没发生**；这是本计划的活。

### 1.4 现成的“支持库”有什么

- 触发器：`core/trigger/*` ＋ `adapters/trigger-wire.ts`（唯一时间源，事件驱动，无自转）；
- 到期结算：`core/modules/due-settlement.ts`（每条信号前跑）；
- 请求队列：`core/request-queue.ts`；
- 检查单/轨迹：`adapters/checklist-wire.ts`；
- 后台泵：`WiredMain.pumpBackground`；
- 模型闸：`gatedLlm(...,'post')`（前台优先、后台上限 1）。

### 1.5 记忆侧在 main 里的现状

- `createMain` 里 `memory` 是 **stub**（`on: s8/s9/s10`，`core/main.ts:1935`）；
- `createWiredMain` 挂的是 8 段 turn-chain（`user.said` 上），不是 V2 模块；
- `core/memory/handlers/memory.ts` 是**旧** s8/s9 的 handler（writeMemory/retrieve），没有 V2；
- ⇒ V2 的 pack/peg/expectation/belief/merge 都**不是 main 模块**。

## 二、目标形状

### 2.1 三条链（不够再加）

```
链 T  turn（前台）        每条外部事件 → 16 段流水线 → 出话；只入队，不直接做记忆
链 M1 memory-fast（常驻） 记录 → 打包 → 索引；无模型；turn 后/时段收尾触发
链 M2 memory-slow（常驻） 整理挂桩 → 期待 → 信念 → 合并；有模型；后台
支持库 memory-read（同步） 遗忘投影 / 按块回忆 / 涌现；出话前同步读，不是链
```

- **链 T**：可继续每请求一套；只保留 16 段与出话，不再碰记忆写盘。
- **链 M1/M2**：在 `serve.js` 启动时建**常驻 main**（一个进程一套），自己的游标/缓存/写锁；
  `SIGINT` 时停。一个常驻 main 里先做两个分区（fast/slow）；若模型调用拖住 fast，
  **再拆成两个 main**（各自游标），这就是“加链”。
- **memory-read**：同步、只读，给 speech/retrieval 用；不能做成信号（提示词装配等不了）。

### 2.2 信号与模块

- 新增 3 条信号（`core/events.ts` ＋ 分派/负控）：`memory.write`、`memory.tidy`、`memory.maintain`；
- 或复用 s8/s9/s10（旧记忆语义）——**建议新增**，语义不混；
- 模块（`core/modules/memory-*.ts`）：
  - `memory.write`：读输入行（port）→ `pack.ts` → 交 `patch`/写单；无模型；
  - `memory.tidy`：`tidy-run` → `pegIndexWritesOf` → `expectation-chain` → `belief`；模型经注入端口；
  - `memory.maintain`：`mergePreviousPeriods` ＋ 链过期；周期触发；
- 模块**只交 patch**；块/索引/信念/链/记录经 `main.io.writeText('memory', …)` 或专用 memory ports 落盘。

### 2.3 调度

- `/turn` 返回后只 `enqueue memory.write`（不等）；
- 时段收尾（跨 daypart）→ `enqueue memory.tidy`；
- `memory.maintain` 由常驻 runtime 的**轻定时器**（建议 60s，可配）或外部 `/tick` 驱动；
  定时器只“叫一拍”，不改变“唯一时间源在 trigger”的口径；也可先只事件驱动，由所有者选。

### 2.4 `/turn` 最终

- HTTP 翻译 → `enqueue` → `pump` → 返回；不再 `import` `memoryV2*`、不再 `appendRecordLines`、不再 `mergePreviousPeriods`；
- 记忆读（blockRecall/涌现/遗忘投影）改为注入 `memory-read` 支持库，入口不碰实现。

## 三、迁移步骤（每步可回滚）

1. **P0 查证/冻结**：现状读数、调用点清单、feature flag `MEMORY_RUNTIME=legacy|resident`（缺省 legacy）。
2. **P1 常驻骨架**：`serve.js` 建 memory main（空模块），游标/缓存/停服；gate 加“boot/停服/游标”。
3. **P2 M1 写链**：`memory.write` 模块接管记录/打包/索引；`ui-api` 删 `appendRecordLines` 与 pack 调用；
   legacy 分支保留；对比两份磁盘指纹。
4. **P3 M2 整理链**：`memory.tidy` 接管 tidy/peg/expectation/belief；`postTurnWork` 只入队；
   `turn.post` 旧路径置 legacy。
5. **P4 M3 维护链**：`memory.maintain` 接管 merge/过期；`postTurnWork` 删 merge；定时/事件二选一。
6. **P5 memory-read**：遗忘投影/按块回忆/涌现做成支持库注入；`ui-api` 删 `blockRecall`/涌现调用。
7. **P6 收口**：`/turn` 只剩 enqueue/pump；`MEMORY_RUNTIME=resident` 默认；legacy 保留一个版本。
8. **P7 真机**：产品进程常驻跑跨天/跨段，读游标/信号/块/索引/信念/链。

每步验收：`tsc 0`、gate PASS、legacy 行为逐字不变、resident 行为读数可复现；失败可 flag 回 legacy。

## 四、兼容性

- **数据**：v8 不变；不迁移旧 v6/v7；旧档案与 `turn.post` 旧路径保留。
- **入口契约**：`/turn` 请求/响应字段、`WRITE_ACTIONS`（仍 5 条）、路由表不变。
- **两个 main 的写锁**：memory main 与请求 main 写同一批文件时，必须沿用既有跨进程锁；
  `turn.post` 与 resident 同时开 ⇒ 用 flag 二选一，禁止双跑。
- **进程生命周期**：常驻 main 随 `serve.js` 起停；launcher 关窗杀后端 ⇒ 整理循环随之停，
  下次 `/app/open` 由 trigger 补一拍（不假装跨关机持续）。
- **模型**：memory-slow 用 `gatedLlm(...,'post')`；不占前台；失败只记读数。
- **旧 creed**：`creed.post` 仍是旧链；V2 信念落地 `beliefs.json`；两者不同文件、不同模块，
  在 P3 明确“V2 信念不触发旧 creed”，避免双写。

## 五、验收（本计划自身的判据）

- 静态：`ui-api.ts` 不再出现 `memoryV2TidyWireOf`／`memoryV2EmergenceWireOf`／`appendRecordLines`／`mergePreviousPeriods`；
- 启动：`serve.js` 起一个常驻 memory main（读数：cursor、模块表、停服）；
- 空转：无 `/turn` 时，定时器/外部 tick 能让 `memory.tidy`／`memory.maintain` 真跑（游标前进）；
- 单写：同一文件不被两个 main 同时写（锁冲突必须真报错）；
- 回滚：`MEMORY_RUNTIME=legacy` 时读数与现在逐字相同；
- 真机：跑过时段边界与跨天，块/索引/信念/链/合并读数与 resident 读数一致。

## 六、风险与未定

1. **常驻 main 的形态**：进程内常驻 vs 独立进程；本计划倾向前者（同一 `serve.js`），拆链时再分 main。
2. **模块模型调用**：main 契约是“只 patch、不写盘”；模型调用应走注入端口（同 `turn-chain` 的做法），
   不把模型塞进 main 本体。
3. **写口**：`main.io.writeText('memory', …)` 已存在 kind，但路径/回读/锁要按文件逐个登记。
4. **定时器**：现在“无自转”是明确口径；加 60s 定时器是一次口径变更，需所有者点头。
5. **双跑**：P2–P5 期间 legacy 与 resident 不能同时开；flag 是硬闸。
6. **旧 `turn.post` 的边界件/断面写者**：整理移走后，`state/tidy-boundary.json` 与“前台唯一写断面”的约定要重新归属。

## 七、需要所有者拍板的三件

1. **链数**：先“一个常驻 memory main（fast/slow 两分区）”，还是直接拆成三个 main？
2. **调度**：`memory.maintain` 用 60s 自转定时器，还是只由 `/tick`/`/turn` 事件驱动？
3. **模型在模块里**：允许 memory-slow 模块经端口调模型，还是继续把模型留在 adapters、模块只交 patch？

你定这三件，我按 P0→P7 写实现；不定的话，我按“一个常驻 main、事件驱动、模型留 adapters”推进。
