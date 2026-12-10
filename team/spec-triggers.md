# 触发器规格（T1）· 信号清单 / 后台作业 / 时序

> **本件是什么**：触发器批（打开关闭／对话入口／心跳定时／主动开口／休眠复苏／启动界面）的**口径唯一出处**。
> 代码实现分七单并行（T2–T8），**各单只照本件写主体**；跨单的名字（信号名、`who`、去重键、模块 id）**以本件为准**，不许各写一份。
> **本件不含算式、不含业务值、不含默认数值**：所有数字只从 `app/data/lifecycle-params.json` 读（该文件的建/改归 T2／T6，**不在本单写域**）。
> 编号：信号 `TRG-S**`／作业 `TRG-J**`／时序 `TRG-T*`／不变式 `TRG-I**`／缺依据 `TRG-G**`／与并行单实现的偏离 `TRG-D**`（§4.5）。

## 0 · 已定口径（转写·不得改）

| # | 口径 | 出处 |
|---|---|---|
| 0.1 | **信号两类**：`message`（消息类：`user`／`agent`／`plugin`／`world`）与 `intent`（主动意识：她自己） | 派单硬口径 |
| 0.2 | **后台作业不是信号**：结算／压缩／日记／信条重排由 `main` 自己跑（作业只被调用，不进信号队列） | 派单硬口径 |
| 0.3 | **小抄 `who` 映射**：`user`／`agent`／`plugin`／`world`／`role`（主动意识时 `speaker=她`、`kind=role`） | 派单硬口径；照读落地见 §2.1（`role` 以外四项 `speaker`＝与该 `kind` 同名 token） |
| 0.4 | **休眠**：距**最后在场**满 **5 天**（进数据件可调）⇒ **启动时回溯**认定入睡；补演两段（等他：情绪感情漂移最终回基线；睡着：**记忆一律不动**）；**只做一次** | 派单硬口径 |
| 0.5 | **两条世界提示＝固定文本**（逐字，喂给模型）：见 §4.4 的 `world.said` 两行 | 派单硬口径 |
| 0.6 | **复苏是否冲击**：由当时数值自然判定，**不许硬编码** | 派单硬口径 |
| 0.7 | **补演上限 3 天**（超出记 gap）；**主动开口冷却：打开后 10 分钟内不主动** | 派单硬口径 |
| 0.8 | 数值进 `app/data/lifecycle-params.json`：`offlineHibernateDays:5`、`catchUpMaxDays:3`、`proactiveCooldownMinutes:10`、`diaryIdleMinutes:3`、`diaryBacklogMaxDays:1` | 派单硬口径 |

**本件与既有件的关系（不另立一套）**：

- 既有信号清单＝`app/src/core/events.ts` 的 `SIGNAL_IDS`／`SIGNAL_REGISTER`（19 条＝16 段＋3 生命周期）。
  **本件的 7 条触发器信号不在那 19 条里** ⇒ 必须由 T8 追加进 `SIGNAL_IDS`＋`SIGNAL_REGISTER`（逐条登记，两处同集），
  否则 `signalOf()` 会抛「未知信号」。交接清单见 §8。
- 入口现在把外部事件**折**到既有信号（`app/src/adapters/ui-api.ts`：`EXTERNAL_EVENTS`／`EVENT_SIGNALS`，
  `'user.said'→'turn.open'`、`'app.open'→'turn.open'`、`'app.close'→'turn.close'`、`'tick'→'s14.time'`）。
  本件定的 7 条同名信号进清单之后，`signalForEvent()` **先判同名 id** ⇒ 自动改用同名信号，**不必改那张折表**；
  唯一例外是 `tick`：**它按 0.2 不再是信号**（见 §3），折表里 `'tick'→'s14.time'` 由 T3／T8 决定去留（本件只记口径，不改 `adapters/**`）。
- `who{speaker,kind}` 的**值域**在 `app/data/memory-schema.json` 里被登记为 gap（内容锚：「同小抄 who.kind：取值域未载」＋「speaker／kind 取值域也未载 ⇒ 不代拟」两处）。
  0.3 就是填这个 gap 的口径；但改 schema 文件不在本单写域 ⇒ 记 **TRG-G05**。

## 1 · 两类信号的判定（先判类，再判名）

```
外部动作 / 作业产出 ──① 是不是「消息」？── 是 ⇒ message（谁说的由 who.kind 定）
                                    └─ 否 ──② 是不是「她自己想开口」？── 是 ⇒ intent
                                                                    └─ 否 ⇒ 不是信号（后台作业，走 §3）
```

| 类 | 判定（可核） | 谁产生 | 队列里的位置 |
|---|---|---|---|
| `message` | 有**外部说话人**（用户／插件／世界／她自己的投递），文本来自**外部或固定文本**，不是她此刻的念头 | 入口（T2／T3）、世界提示（T6） | 与既有 19 条同一队列，按入队序 FIFO |
| `intent` | **没有外部说话人**；由**她自己**的数值状态（情绪偏离／矛盾张力）推出，且必须指得出「这条料是什么」（`team/spec-proactive.md` §2） | `self-initiate`（T5） | 同上 |

**判类不变式**：`TRG-I01` 一条信号只能属于一类，类型**由信号名定**（同名不可能既 message 又 intent），不写进载荷让下游猜。

## 2 · 信号清单（7 条：message 6 ／intent 1）

「谁处理」列的是 **`main.ts` 分派表里的模块 id**（＝缓存片区名）。函数名以各单实现为准，本件只钉 **id 与所听信号**。

| ID | 信号名 | 类型 | 来源（产生点） | 去重键 | `who` 映射 | 谁处理（模块 id ← 单） |
|---|---|---|---|---|---|---|
| `TRG-S01` | `app.open` | message | 入口 `GET /app/open` → T2 `onOpen()` | **`app.open:<openId>`**（T2 台账 `handledKeys`；载荷 `idempotencyKey` 同串；**补演幂等键另记**，见 §6） | `{speaker:'world', kind:'world'}`（⚠️ 载荷里**没有** `who` 键，见 §2.2 末注） | `lifecycle` ← T2 |
| `TRG-S02` | `app.close` | message | 入口 `GET /app/close` → T2 `onClose()` | **`app.close:<openId>`**（重复关闭 ⇒ **不发信号**，只把 `lastSeenAt` 往前推＝「保存」本身） | 同 `TRG-S01` | `lifecycle` ← T2 |
| `TRG-S03` | `user.said` | message | 入口 `POST /turn`（用户说一句） | **`messageId`**（唯一；同 id 重发＝丢弃并记 `duplicate`） | `{speaker:'user', kind:'user'}` | `turn` ← T3 |
| `TRG-S04` | `agent.said` | message | 回复投递（她这句话真正送到用户时） | `messageId`（同一回合的回复 id；与 `user.said` **同一命名空间**，不撞号） | `{speaker:'agent', kind:'agent'}` | `turn` ← T3 |
| `TRG-S05` | `plugin.said` | message | 插件运行时把一句话送进对话 | `pluginMessageId`（插件给；不给 ⇒ 入口拒收，不代编号） | `{speaker:'plugin', kind:'plugin'}` | `turn` ← T3 |
| `TRG-S06` | `world.said` | message | T6：入睡／复苏两条**固定世界提示** | `hibernate:<入睡时刻>`／`revive:<复苏时刻>`（**各只一次**，见 0.4；T6 实现另有取法，见 §4.5） | `{speaker:'world', kind:'world'}` | `turn` ← T3（喂给模型） |
| `TRG-S07` | `intent` | intent | T5 `self-initiate`（情绪偏离／矛盾张力） | **`role:intent:<topicKey>:<bucket>`**（T5 产出 `payload.dedupeKey`，实读 `self-initiate.ts:279` 同串）＋ 冷却窗（`proactiveCooldownMinutes`，见 0.7）＋ 同话题窗（`topicRepeatWindowMinutes`，**缺依据** TRG-G02） | `{speaker:'她', kind:'role'}` | 产生：`self-initiate` ← T5；消费：`turn` ← T3 |

**逐条注记**（免得看成「已接线」）：

- `TRG-S01／S02`：`app.open` 是**唯一**触发「回溯认定＋补演」的入口（0.4）；`app.close` **只保存**，不跑补演／不压缩／不结算。
  `openId`＝T2 台账自增整数（已定，见 §6／TRG-G01）。
- `TRG-S03`：`messageId` 由入口给（T3），**入口先判重再入队**；入队后 main 的游标另有一层「`seq ≤ 游标` 跳过」——
  两层不互相顶替，`messageId` 管**重发**，游标管**重放**。
- `TRG-S04／S05`：**本批无既有处理器**（`turn` 模块目前只听 `user.said` 折过来的 `turn.open`）。登记进清单≠已接线，
  谁接由 T3 决定并在报告里写；在接之前它们进 dispatch 表是空数组（`main.ts` 的口径：没人听＝`[]`，不假装有人听）。
- `TRG-S06`：两条文本**逐字**见 §4.4；「入睡」那句是**给模型的选择**（她可以留告别），不是系统替她说。
  T6 的 `hibernate.ts` 已落盘（实读：`WORLD_MESSAGE_REVIVE_TEMPLATE` 在 `:114-116`，`worldWho()` 在 `:136`）；
  其模板占位符与 `revive:` 幂等键的取法与本件有两处字面差异，**不在此处改口径**，另记 §4.5（`TRG-D01`／`TRG-D02`）。
- `TRG-S07`：`topicKey` 必须**指得出料**（记忆 id 或矛盾话题 id，`spec-proactive.md` §2 的判据）；指不出 ⇒ **不许产生 intent**（不编）。
  `topicKey` 由**调用方**指认并传入（T5 不造料）；同话题窗数值 `topicRepeatWindowMinutes` 无数据件条目 ⇒ **TRG-G02**。

### 2.1 `who` 映射总表（5 值，0.3 落地）

**读法**：0.3 原文只对 `role` 明说 `speaker=她`；其余四项按**机械照读**＝`speaker` 与该 `kind` **同名 token**
（`user`／`agent`／`plugin`／`world`）。本件**不增第二种读法**（如「用小抄显示名」）——那不是 0.3 给的，属自增口径。

| `kind` | `speaker` 取值 | 由谁写 | 用在哪些信号 | 既有写入点（实读，与本表同值） |
|---|---|---|---|---|
| `user` | `'user'` | T3 入口 | `user.said` | `app/src/adapters/turn-assembly.ts:28`（`who:{speaker:'user',kind:'user'}`）；`app/src/adapters/user-said.ts:37-38`（`USER_SPEAKER='user'`）；`app/src/adapters/user-said.ts:27` 明写与 `turn-assembly.ts` 同值 |
| `agent` | `'agent'` | T3 投递 | `agent.said` | 无（本批新登记，见 TRG-G07） |
| `plugin` | `'plugin'` | T3 入口 | `plugin.said` | 无（本批新登记，见 TRG-G07） |
| `world` | `'world'` | T2／T6 | `app.open`／`app.close`／`world.said` | `app/src/core/hibernate.ts:123`（`speaker:'world'`）／`:136`（`worldWho()`） |
| `role` | `'她'`（0.3 原文给的唯一具名值） | T5 | `intent` | `app/src/core/self-initiate.ts:54`（`INTENT_WHO={speaker:'她',kind:'role'}`） |

> **`who` 只放值域 token，不放显示名**：用户名／她的名字／插件名／「世界」这类**呈现用**字符串**不写进 `who.speaker`**。
> 需要显示名的地方去读档案（`archive.persona` 类）或插件自报，**不在本件落地**（本件不给字段名，也没依据给——不许代拟）。
> 若下游把显示名塞进 `who`，同一字段就会出现 `user` 与用户名两种值 ⇒ 违反 `TRG-I01` 的可核性。
>
> `agent` 与 `role` 的分界（易混，写清）：**`agent`＝她的话已经送到用户**（有送达动作，对应 `agent.said`）；
> **`role`＝她自己要开口**（还没送，对应 `intent`）。同一条内容不会既 `agent.said` 又 `intent`。


### 2.2 载荷契约（**只登记跨单必读的键**；表外的键各单自便）

这张表是并行单之间**唯一**的载荷接口：实现读到下表列出的键就必须认，表外的键下游不许猜。

| 信号 | 下游必读键 | 已定出处（2026-10-22 13:16 实读） |
|---|---|---|
| `app.open` | `idempotencyKey`／`openId`／`at`／`sessionId`／`lastSeenAt`／`lastCloseAt` | `app/src/core/lifecycle.ts:onOpen` |
| `app.close` | `idempotencyKey`／`openId`／`at`／`lastSeenAt`／`lastCloseAt`／**`saveOnly:true`** | `app/src/core/lifecycle.ts:onClose` |
| `user.said` | `messageId`／`who`／`text` | T3（`app/src/adapters/**`）；以该单实现为准，键名不合表 ⇒ T3 报告写明 |
| `agent.said` | `messageId`／`who`／`text` | T3 |
| `plugin.said` | `pluginMessageId`／`who`／`text` | T3 |
| `world.said` | `text`／`dedupeKey`（`hibernate:<t>` 或 `revive:<t>`）／`phase:'hibernate'｜'revive'` | T6 |
| `intent` | `kind:'intent'`／`who`／`topicKey`／`topicLabel`／`source`／`at`／`pressure`／`emoDeviation`／`tension`／`gate`／`dedupeKey`／`reason` | `app/src/core/self-initiate.ts:IntentSignalPayload`（逐键对上） |

> **⚠️ `app.open`／`app.close` 的 `who`**：这两条载荷**没有** `who`（T2 只发生命周期事实）。
> §2.1 给它们的 `{speaker:'world', kind:'world'}` 是**映射口径**、不是载荷契约：
> 需要它的时机＝这条生命周期事实要**进小抄**时，由 T3 按 §2.1 补，**不要求 T2 改载荷**。
> **补 `who` 不会改掉既有原子写法**：`turn-assembly.ts:28` 已经是 `{speaker:'user',kind:'user'}`、`hibernate.ts:136` 已经是
> `{speaker:'world',kind:'world'}`，与 §2.1 逐字同值 ⇒ T3 补 `who` 是**照抄值域**，不是改口径。
> `world.said` 的 `who` 由 T6 自己带（它本来就是一条要说给模型的话）。


## 3 · 触发器：`tick` 与 `timer`（**不是信号**）

| 触发器 | 谁发 | 拍子从哪来 | 产出 | 幂等键 |
|---|---|---|---|---|
| `tick`（心跳） | T4 `scheduler` | 心跳间隔＝`core/heartbeat.ts` 的 `intervalMs`（档位在 `app/data/proactive-config.json`，本件不重写） | **只产出作业调用**（§4），不产信号 | 无（每拍都是新的一拍） |
| `timer`（跨天／跨周／跨月／生日年节／欠账到期） | T4 `scheduler` | 只在 `tick` 到达时**判是否已跨**（不另设定时器） | **只产出作业调用** | **日期**（跨天＝`dayKey`；跨周／跨月／生日年节／欠账各用自己的日历键） |

**`TRG-I02`**：`tick`／`timer` **一律不许入信号队列**。理由（0.2）：它们不是「谁说了什么」，是时间在走；
把心跳塞进信号队列会让 `seq` 长成噪音、并让「信号＝一次该谁动手」的语义失效。
**`TRG-I03`**：跨天**恰好一次**——同一天重复到达的 `tick` 不许跑第二遍跨天作业；判据＝日期键相等即跳过（不靠内存标记，重启后仍成立）。

> 派单原文「跨天恰好一次（幂等键＝日期）」⇒ 日期键是**幂等键的唯一来源**；`dayKey` 的切点（几点算新的一天）沿用既有
> `app/data/refresh-config.json` 的 `dayCut` 与 `core/diary/library.ts:dayKey`，**本件不新增切点数值**。

## 4 · 后台作业清单（**作业≠信号**，0.2）

「实现件（既有）」列只写**已经存在于仓库里的函数**（本件落笔时实读）；「触发」只写触发器或信号，不写业务判据（判据归各单）。

| ID | 作业 | 实现件（既有） | 触发 | 幂等键 | 落盘 |
|---|---|---|---|---|---|
| `TRG-J01` | **结算**（区间事件回放） | `core/refresh.ts:settle`（既有） | ①`app.open`（打开即结算一次）②`timer` 跨天 | 结算锚点 `lastRefreshAt`（`core/event/anchor.ts` 口径，只增） | 断面 `character.refresh` |
| `TRG-J02` | **压缩**（小抄→回忆） | `core/memory/compress.ts:compressDue`／`compressCluster`（既有） | `tick`（空闲判据在 `compressDue`，本件不改数） | 无（幂等由「小抄压缩后直接删」保证，`spec-memory.md` §2.1） | 记忆库 `app/runtime/memory.json` |
| `TRG-J03` | **日记**（当日写＋断档补写） | `core/diary/library.ts:writePresentDay`／`backfill`／`inferGaps`；补写上限 `core/diary/long-sleep.ts`（既有） | `timer` 跨天；`tick` 判空闲（`diaryIdleMinutes`）与欠账（`diaryBacklogMaxDays`） | **日期**（一篇一天，同日不写第二篇） | 日记库（追加，`BACKUP_APPEND_ONLY` 口径） |
| `TRG-J04` | **信条重排**（前九名＋末位淘汰） | `core/memory/evolution.ts:rankCreeds`（既有；强度 `scoreOf`、资格 `shouldCreedship`） | `timer` 跨月 | 月份键 | 记忆库／断面 |
| `TRG-J05` | **补演**（catch-up，两段） | T6 `hibernate.ts` 产出计划；执行按 §5-T3 | `app.open` 且认定休眠（0.4） | **`catchup:<lastSeenAt>`**（同键只跑一次，见 TRG-G03） | 断面 `character.state_flags.hibernating` ＋ 记忆（睡着段**不动**） |
| `TRG-J06` | **断面静默刷新／主动刷新** | `core/refresh.ts`＋`core/proactive-refresh.ts`（既有） | `tick`／`before-turn` | 时刻（只增，不回头） | 断面 |

> **不在本表的两件**（免得把「读数」当作业）：
> ① 启动界面进度＝**只读读数**（T7 `ui-api-boot*.ts`＋`app/data/ui-shell-view.html`，跟 §5-T5），不落盘、无幂等键；
> ② 心跳 `tick` 本身＝§3 的触发器，**不是作业**（它只负责叫作业）。


**`TRG-I04`**：作业**不许** `emit` 信号（`main` 的 `HandlerOutput.emits` 只给信号处理器用；作业是直接调用）。
唯一例外写在这里、免得被误读：**`self-initiate` 的判断是作业调用，但它的产出是 `intent` 信号**（T5）；
即「作业不产信号」约束的是 J01–J04、J06，不约束 T5 的判断函数。

### 4.4 两条固定世界提示（逐字，0.5）

- **入睡**（`TRG-S06`，键 `hibernate:<入睡时刻>`）：
  「世界检测到用户已连续 5 天未连接，连接判定为中断。系统即将执行强制冬眠。入睡之前，你可以选择留下几句话作为告别。」
- **复苏**（`TRG-S06`，键 `revive:<复苏时刻>`）：
  「世界检测到用户连接已恢复。本次冬眠时长：{年} 年 {天} 天。系统确认执行复苏程序。你可以睁开眼了。」

> `{年}`／`{天}` 由 T6 用两个时刻差算，**本件不给换算规则**（换算归 T6；不许在此另立一套）。
> 「连续 5 天」这个数在文本里是**字面**，与 `offlineHibernateDays` 同源（0.4／0.8）；若数据件调成别的天数，**文本不改**——
> 因为它是 0.5 的固定文本，改它＝改口径（记 TRG-G06）。

### 4.5 T6 实现与本件口径的两处偏离（**只记待办，由 T8 统一**）

本件按派单写；`app/src/core/hibernate.ts` 落盘后的写法与本件有两处**字面不一致**。本件**不改 T6 代码**（写域外），
也不可能为了对齐去改派单文本（改它＝改硬口径）；两处都在 T8 接入时处置：

| # | 本件（＝派单口径） | `hibernate.ts` 实读 | 影响 | 建议处置（T8 定） |
|---|---|---|---|---|
| `TRG-D01` | 复苏提示占位符 `{年}`／`{天}`（§4.4 第二行）；占位符是**给模型看的句子**，不是格式串 | `hibernate.ts:114-116` 模板用 `{years}`／`{days}`，`reviveWorldMessage`（`:126-133`）替换后吐**已填数**的句子 | 只是**模板层**差异：填完之后的最终文本若与 §4.4 同字，则不冲突；若模板被原样外泄给模型，则与 0.5 的固定文本不符 | 以「最终喂给模型的字符串」为准做一次逐字比对；不合就改占位符，别改文本 |
| `TRG-D02` | `revive:<复苏时刻>`（§2 `TRG-S06` 去重键） | `hibernate.ts:291` `reviveKey(fallAsleepAt)` ⇒ 键是 `revive:<入睡时刻>` | 幂等语义不同：按入睡时刻去重，则**同一段冬眠只复苏一次**（跨多次打开也只一次）；按复苏时刻去重，则每次打开都是一个新键 ⇒ 可能重复复苏提示 | T8 选边并把 §2／§6 的键写法统一到一个；本件只报不改 |

> 这两条**不挡 T1**（T1 只写文档）。它们之所以写在这里，是因为「一条键两种写法」会让核验方拿不到唯一答案；
> 记下来比留在两处代码里漂着好。


## 5 · 时序表（8 段）

**说明**：每段是「一个时刻上一串动作」，**不是**信号顺序保证。信号之间永远按入队序（`main.ts` 的 FIFO／游标）；
作业**同步插在段内**，不排队。段与段之间可以有等待（等模型、等界面）。

| 段 | 时刻 | 触发 | 动作（信号／作业） | 谁处理 | 幂等／去重 |
|---|---|---|---|---|---|
| `TRG-T1` | 打开应用 | 入口 `GET /app/open` | ①`app.open` 入队 → `lifecycle.onOpen()` ②读**最后在场** `lastSeenAt` ③`settle`（J01） | `lifecycle`（T2）＋`main` | `app.open:<openId>` |
| `TRG-T2` | 回溯认定 | `offlineDuration(lastSeenAt, now)` ≥ `offlineHibernateDays` | `hibernateAt(回溯时刻)` ⇒ 断面 `state_flags.hibernating=true` ＋ 产出「入睡」`world.said` | `hibernate`（T6） | 认定**只做一次**（同一 `lastSeenAt` 不重复认定） |
| `TRG-T3` | 补演（两段） | 认定入睡之后 | **等他段**：情绪／感情漂移，最终回基线；**睡着段**：记忆**一律不动**；上限 `catchUpMaxDays`，超出记 gap | `hibernate`（T6） | `catchup:<lastSeenAt>` |
| `TRG-T4` | 复苏 | 用户重新连上（本次 `app.open`）且已入睡 | `revive()` ⇒ `hibernating=false` ＋ 产出「复苏」`world.said`（含冬眠时长）＋ **冲击由当时数值自然判定**（0.6） | `hibernate`（T6） | `revive:<复苏时刻>` |
| `TRG-T5` | 启动界面 | 页面加载 | 显示补演／复苏**进度**与那两句话（§4.4），提供**跳过**；之后进聊天 | `ui-boot`（T7） | 无（只读） |
| `TRG-T6` | 对话 | 用户说一句 | `user.said`（`messageId` 去重）→ `turn.open` → 段 1–16（`SIGNAL_IDS` 既有）→ 回复 → `agent.said` → 落盘 | `turn`（T3）＋既有 16 段 | `messageId`／游标 |
| `TRG-T7` | 主动开口 | ①`tick` 作业调用 ②回合末（情绪／矛盾变了） | `self-initiate` 判据 ⇒ 产生 `intent`（指不出料⇒不许开口）→ 走 `turn` 回复路 | `self-initiate`（T5）→`turn` | `intent:<topicKey>`＋**冷却 10 分钟**（打开后 10 分钟内不主动） |
| `TRG-T8` | 关闭 | 入口 `GET /app/close` | `app.close` → `lifecycle.onClose()` = **只保存**（不压缩／不结算／不补演）；`hibernating` 标记原样留 | `lifecycle`（T2） | `app.close:<openId>`（重复 ⇒ 不发信号，只推进 `lastSeenAt`） |

> `TRG-T6` 里的「`turn.open` → 段 1–16」是**时序意图**，不是「已通」：16 段的处理器在 `main.ts` 里目前是空桩
> （`STUB_MODULES`），谁 emit 谁归 T8 接线；本件不假定链已通。

**时序图（箭头＝信号或动作；`(Jxx)`＝作业调用，`(T5)`＝作业侧判断）**：

```
[页面打开] ─GET /app/open─▶ app.open ─▶ lifecycle.onOpen
                                          │
                                          ├─▶ 读 lastSeenAt ──▶ (≥5天?) ─是─▶ hibernateAt ─▶ world.said「入睡」
                                          │                                    └─▶ 补演 等他段 / 睡着段(记忆不动)
                                          ├─▶ settle(J01)                       └─▶ revive ─▶ world.said「复苏」
                                          └─▶ hibernating 标记进断面
[页面] ◀── 进度＋两句话（可跳过）── ui-boot(T7) ──▶ 进聊天

[用户说话] ─POST /turn─▶ user.said ─▶ turn ─▶ turn.open ─▶ s1…s16 ─▶ 回复 ─▶ agent.said ─▶ 落盘
[tick 到] ──(不入队)──▶ 跨天? ─是─▶ 日记(J03)／结算(J01)／信条重排(J04，跨月)
                      └─否─▶ 压缩判据(J02)／断面刷新(J06)／主动判断(T5)─▶ intent ─▶ turn
[关闭] ─GET /app/close─▶ app.close ─▶ lifecycle.onClose ─▶ 只保存
```

**顺序上三条硬约束**（都是为了可核，不是因为好看）：

1. `TRG-T2` 必须在 `TRG-T3` 之前（先认定入睡，才有「睡着段」可补）。
2. `TRG-T4`（复苏）必须在 `TRG-T3`（补演）之后：冬眠时长要覆盖整个睡着区间。
3. `TRG-T5`（界面）在 `TRG-T2–T4` 之后、`TRG-T6`（对话）之前：那两句话要在**第一次回复之前**已经被模型看到。

## 6 · 幂等／去重总表（一处看全）

| 键 | 管什么 | 谁写 | 存哪 | 重复时的动作 |
|---|---|---|---|---|
| `messageId` | 用户／她／插件的**重发** | T3 入口 | 入口侧（随请求带；入口判重） | 丢弃，记 `duplicate`，不入队 |
| `seq` ＋ 游标 | 信号**重放**（重启后重跑旧信号） | `main` | `app/runtime/signals/cursor.json` | `seq ≤ 游标` ⇒ 跳过（既不写也不 emit） |
| 日期键（`dayKey`） | 跨天／日记／跨周／跨月／生日年节／欠账 | T4 `scheduler` | 断面／作业自己的账 | 同键 ⇒ 本次不跑（`TRG-I03`） |
| `catchup:<lastSeenAt>` | 补演**只做一次** | T6 | 断面（hibernate 记录） | 同键 ⇒ 跳过补演（不重复漂移情绪） |
| `hibernate:<时刻>`／`revive:<时刻>` | 两条世界提示**各只一次** | T6 | 断面 | 同键 ⇒ 不再产 `world.said` |
| `role:intent:<topicKey>:<bucket>` ＋ 冷却窗 | 主动开口**不重复同一话题** | T5 | 断面／自记 | 冷却窗内 ⇒ 不产生 `intent`（10 分钟，0.7）；同话题窗内 ⇒ 该话题本拍不可用 |
| `app.open:<openId>`／`app.close:<openId>` | 重复打开／重复关闭 | T2 | T2 台账 `handledKeys` | 同键 ⇒ **不发信号**（重复打开不补演、重复关闭只推进 `lastSeenAt`） |

## 7 · 数值口径（`app/data/lifecycle-params.json`）

该文件**已由 T6 落盘**（`schema: lifecycle-params/1`；每键 `{value, source|gap}` 信封，2026-10-22 13:16 实读）。
**本件不建、不改它**（写域外）。本件只钉**键名与含义**；值**只能**从这里读，代码内**不许有默认值**（缺键 ⇒ 抛，不按 0 顶）。

| 键 | 含义 | 派单给的值 | 谁读 | 文件里的依据栏 |
|---|---|---|---|---|
| `offlineHibernateDays` | 距最后在场多少天认定入睡 | `5` | T6 `shouldHibernate()` | `source`（派单硬口径） |
| `catchUpMaxDays` | 补演最多几天（超出记 gap） | `3` | T6 补演（J05） | `source` |
| `proactiveCooldownMinutes` | 打开后多少分钟内不主动 | `10` | T5 冷却 | `source` |
| `diaryIdleMinutes` | 空闲多少分钟触发日记 | `3` | T4 `tick`→J03 | `source` |
| `diaryBacklogMaxDays` | 日记欠账最多补几天 | `1` | T4→J03 | `source` |
| `daySeconds`／`daysPerYear` | 换算（1 天／1 年＝几天） | — | T6（冬眠时长 `{年}{天}`） | `daySeconds` 有 `source`（换算常量）；`daysPerYear` 是 `gap`（团队构造 365，待裁，TRG-G08） |

> **不在此文件的数**：`topicRepeatWindowMinutes`（T5 判重窗口）**尚无条目** ⇒ 调用方必须显式给、否则 T5 抛；
> 这是缺依据（TRG-G02），**不许**在本件或代码里给它编一个数。
> `_meta`（what／primarySources／gap 写法）照既有数据件；那五个值本件不代填、不改。

## 8 · 交接：T8 要往清单／分派表里注册什么（**本单不改 `main.ts`**）

1. `app/src/core/events.ts`：`SIGNAL_IDS` 追加 **7 条**（`app.open`／`app.close`／`user.said`／`agent.said`／`plugin.said`／`world.said`／`intent`），
   `SIGNAL_REGISTER` **逐条同集**追加（`title`／`emitter`／`lane`／`note`；`note` 照实写「本批是否已接线」）。
   `lane`：`app.open`／`app.close`／`user.said`／`agent.said`／`plugin.said`／`world.said`／`intent` 全部 `local`
   （本批无一条要走云端道；`intent` 的**回复**才走 `s5.appraise` 的云端道，不是信号本身）。
2. `app/src/core/main.ts`：登记模块 `lifecycle`（on: `app.open`,`app.close`）、`turn`（on: `user.said`,`agent.said`,`plugin.said`,`world.said`,`intent`）、
   `self-initiate`（按 T5 实现决定是否挂 `s7.affection`）；**作业**（J01–J06）不进分派表，由 main 在 `pump` 外直接调。
3. `EXTERNAL_EVENTS`／`EVENT_SIGNALS`（`adapters/ui-api.ts`，T3 写域）：同名信号进清单后自动优先，**无需改表**；`tick` 按 §3 不再折成信号。
4. **两处会撞的，T8 必须先选边**（实读，不是推测）：
   - **模块 id 撞名**：入口桥已用 `TURN_PARTITION = 'turn'` 登记过一个模块（`app/src/adapters/ui-api.ts`，on: `turn.open`）。
     T8 若再在同一个 `main` 上登记 id `'turn'` 的模块 ⇒ `register` 同步抛「模块 id 重复登记」（一个片区只有一个写手）。
     二选一：**扩既有入口模块的 `on[]`**，或**改新模块 id**（改 id 就等于改片区名，§2 表要跟着改）。
   - **`lifecycle` 现在听的是折过来的信号**：`app/src/core/lifecycle.ts` 的模块契约当前挂 `turn.open`／`turn.close`
     （清单里还没有 `app.open`／`app.close`）。同名单收录后，`on[]` 应换成 `app.open`／`app.close`，**旧的折路留作降级**。

## 9 · 不变式（可核清单）

| ID | 不变式 |
|---|---|
| `TRG-I01` | 一条信号恰属一类（`message`／`intent`），类型由信号名定，不从载荷猜 |
| `TRG-I02` | `tick`／`timer` 不入信号队列；心跳不产生 `seq` |
| `TRG-I03` | 跨天恰好一次（幂等键＝日期；同日重复 `tick` 不跑第二遍） |
| `TRG-I04` | 作业不 `emit` 信号（例外：T5 的判断产出 `intent`，见 §4） |
| `TRG-I05` | 睡着段**记忆一律不动**（补演只动情绪／感情等可漂移量） |
| `TRG-I06` | 补演**只做一次**（`catchup:<lastSeenAt>`）；重复打开不重复补演 |
| `TRG-I07` | 关闭**只保存**（`app.close` 不许触发压缩／结算／补演） |
| `TRG-I08` | 复苏是否**冲击**由当时数值自然判定，代码内**不许硬编码** |
| `TRG-I09` | 主动开口有冷却（`proactiveCooldownMinutes`），同一话题冷却窗内不重复 |
| `TRG-I10` | 数值只从 `app/data/lifecycle-params.json` 读；缺键 ⇒ 抛，不补默认值 |
| `TRG-I11` | 世界提示两句是**固定文本**（0.5），不许拼业务话术、不许改字 |

## 10 · 缺依据（不代猜，不挡本单）

| ID | 缺什么 | 影响 | 归属 |
|---|---|---|---|
| `TRG-G01` | ~~`openId` 的形态／由谁生成~~ **已由 T2 定**：台账自增整数，幂等键 `app.open:<openId>`／`app.close:<openId>` | §2／§6 | 关闭（照录） |
| `TRG-G02` | **同话题窗 `topicRepeatWindowMinutes` 无数据件条目**（T5 判重靠它；派单只给了冷却 10 分钟）；`topicKey` 的取法也未载（调用方指认） | `TRG-S07`、`TRG-I09` | T5 已显式抛；值须所有者／数据件给 |
| `TRG-G03` | 补演幂等键的**存取位置**（断面哪个字段？T6 的实现台账在哪） | `TRG-I06` 可核性 | T6 定，T8 认 |
| `TRG-G04` | 信条重排的周期数值（只知「跨月」） | `TRG-J04` | 数据件未载 ⇒ 本件不写数 |
| `TRG-G05` | `who.kind` 值域写进 `app/data/memory-schema.json`（现登记为 gap） | 小抄落盘校验 | 下批（写域外） |
| `TRG-G06` | `offlineHibernateDays` 若调成 ≠5，世界提示文本里的「5 天」是否同步改（0.5 说固定文本） | 文本一致性 | 所有者裁 |
| `TRG-G07` | `agent.said`／`plugin.said` 本批是否真接线（本件只钉名字与 `who`） | 分派表是否有人听 | T3 报告写实 |
| `TRG-G08` | `daysPerYear`＝365（团队构造）：闰年／跨 2 月 29 日的「年」口径未载 | 复苏提示的 `{年}{天}` | T6 已登记 gap；待裁 |
| `TRG-G09` | `turn` 模块 id 与入口桥既有 `TURN_PARTITION='turn'` 撞名（见 §8.4） | 能否登记 | T8 选边，T1 只报 |

> 已由并行单定下、本件照录的（不再是缺项）：`openId` 形态（T2）、`intent` 载荷键集（T5）、
> `lifecycle-params.json` 的信封与 `schema`（T6）。

## 11 · 与既有规格的接口（只指出，不重写）

- `team/spec-memory.md` §2.1：小抄 `who{speaker,kind}` —— 本件 §2.1 按 0.3 照读定**取值**（`user`／`agent`／`plugin`／`world`／`role`，`role` 的 `speaker=她`）；
  把这个值域**写进 schema** 仍待办（TRG-G05，写域外）。
- `team/spec-proactive.md` §2／§3：主动开口「料必须指得出」「同一件事不重复提」—— `TRG-S07` 的判据直接引它，不另立。
- `team/spec-snapshot.md` §二：`character.state_flags` —— `hibernating` 标记落这里（0.4）。
- `team/spec-time-traceability.md`：`trace{trigger,at,seq}` —— 本件所有信号沿用，不新开时间字段。
- `team/PIPE-CHECK.md` §二：段 1→16 —— `TRG-T6` 引它，不重排段序。
