# 五类自动化任务的触发时机 · 设计原文 vs 现状

> **回答的所有者原话**：「能接上的都要接上。这些任务触发的时机都已经设计过了。先查一下，我好确认。」
>
> **本件是什么**：`app/data/trigger-config.json` 里登记的五类任务（心跳／自主开口／睡眠整理／时段整理／用户信息），
> 逐条把**设计原文**查出来（文件:行 ＋ 逐字），再与**现值**并列成一张给所有者确认的表，并给「能接上的都接上」的接线清单。
>
> **纪律**：只读产品代码，只写文档（本件 ＋ `app/reports/REVIEW-B20-trigger-timing.md` ＋ `_tmp/b20/**`）。
> **查到就引原文；查不到写「设计未载」；不拿现值冒充设计。**
> 证据（命令＋逐条输出）在 `_tmp/b20/evidence.md`，原始输出在 `_tmp/b20/raw/all.txt`。

---

## §0 先说三件事（读表的前提）

1. **时序表 ≠ 触发时机**：`team/spec-triggers.md` 是「触发器批」的规格，但它管的是**信号与作业的编排**（谁入队、谁去重、谁落盘），
   §3 明写心跳拍子的数值**不归它管**（`spec-triggers.md:123`「心跳间隔＝`core/heartbeat.ts` 的 `intervalMs`（档位在
   `app/data/proactive-config.json`，本件不重写）」）。所以「时机」的原文要去理论件（`docs/origin/**`、根目录 `*.md`）里找，
   不能拿 `spec-triggers` 的时序表当触发时机。
2. **有一份 2026-10-16 的时间口径裁定，把多行「tick／每小时／每 24 小时」正文标成「不得作依据」**
   （`docs/origin/世界系统.md:931-948`、`日记系统.md:715-731`、`记忆系统.md:140/583/640/647/649/743-745`）。
   本件凡引到被判定的行，**照引原文并同时标注该行已被判定**，不让它冒充有效依据。
3. **触发器的「现值」全是团队构造**：`trigger-config.json` 首行 `"provenance": "团队构造·待确认"`，
   每个任务的 `note` 都写「承载信号沿用既有 …（团队构造·待确认）」。所以下表里「现值」一栏**没有一条来自设计**。

---

## §一 五类任务的设计原文（逐条）

### 1 · 心跳 heartbeat

| 项 | 原文 |
|---|---|
| **时机** | `docs/origin/世界系统.md:545`：「\| **心跳节律** \| **每次模型调用前(步)** \| 当前时间 + 会话开始时间 + 距上次心跳 \|」 |
| **时基补充** | `docs/origin/世界系统.md:552`：「> **时基写清:**这里的 `心跳节律` 触发在**步**上(一次模型调用),」 |
| **时基定义** | `刺激与接口.md:1113-1119`：「\| **步** \| 一次模型调用 \| **注入(断面)**、安全规则求值 \|」／「\| **轮** \| 一个用户回合(可含多步) \| 感知层、评价、情绪值、表达、记忆读写 \|」／「\| **tick** \| 真实时间单位 \| 世界、**衰减**、日记、记忆遗忘 \|」 |
| **时标规矩** | `刺激与接口.md:1033-1037`：「\| 「每 N **轮**」 \| `Δt = t_now − t_last`,而 `t` 是轮的时间戳 \|」／「\| 「每 4 **小时**」 \| 同一个 `Δt`,单位换成小时 \|」／「\| 「每小时 tick」 \| 同一条轴上的一个刻度 \|」；同节 `:1019`：「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 |

**结论（心跳）**：设计**说清了时机**＝「**每次模型调用前（步）**」，且给的是**事件相对位置**，不是秒数。
**设计未载任何秒数**：`app/data/proactive-config.json:13` 自陈「heartbeat.bands[*].intervalMs=…：本批派单硬口径给定（团队构造·可调）；**文档未载任何心跳间隔数值**」。

### 2 · 自主开口 self-initiate

| 项 | 原文 |
|---|---|
| **频率** | `team/spec-proactive.md:28`：「- **不设统一“每天几次”**：频率**与触发源绑定**——」／`:29-30`「衰减腿：慢（它本来就要等记忆淡）」「情绪腿：快（密集聊天里可连珠炮）」 |
| **唯一硬约束** | `team/spec-proactive.md:31`：「- 唯一硬约束：**同一件事不许重复主动提**（否则就是复读）。」 |
| **触发点** | `team/spec-triggers.md:193`：「\| `TRG-T7` \| 主动开口 \| ①`tick` 作业调用 ②回合末（情绪／矛盾变了） \| …」 |
| **冷却** | `team/spec-triggers.md:18`：「\| 0.7 \| …；**主动开口冷却：打开后 10 分钟内不主动** \| 派单硬口径 \|」（数值落点 `app/data/lifecycle-params.json` 的 `proactiveCooldownMinutes: 10`） |
| **理论依据（想到 vs 被问到）** | `docs/origin/初始化清单.md:236`：「\| **2** \| **"第一次想起"谁触发** \| ✅ **两边都行** —— ① 用户问到了 → 走检索;② **她自己无端想起**(激活值随时间自然落,落到阈下就该被想起) \|」 |

**结论（自主开口）**：设计**说清了时机**＝**两个触发点**（tick 拍上判 ＋ 回合末判），频率**明确拒绝统一周期**，只给一条 10 分钟冷却。
设计**未载**任何「距上次开口满 N 秒」的统一间隔。

### 3 · 睡眠整理 sleep-consolidate

| 项 | 原文 |
|---|---|
| **触发（理论件）** | `记忆系统.md:384`：「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」。」 |
| **触发（本轮裁定件）** | `team/spec-memory-revision-01.md:41`：「引入生物节律后，**用睡眠代替日切**。确认一次**长睡眠**后，当天的记忆做：」／`:39` 节标题「## §6 睡眠代替日切：当天的记忆做两件事」 |
| **整理内容** | `team/spec-memory-revision-01.md:45-54`：6.1 清理（可读度低 ⇒ 删）／6.2 整理与浓缩（一轮按情景、二轮跨情景、三层老资历浓缩） |
| **实现件的自陈** | `app/src/core/memory/sleep-consolidation.ts:80-81`：「⚠️ 本函数**不判定**「现在是不是睡眠巩固时机」（L384 的触发条件由调用方按真实时间判定）——」 |

**结论（睡眠整理）**：设计**说清了时机**＝「**长睡眠结束／长时间未互动后再次唤醒**那一刻」，即**事件驱动**（睡眠结束事件），不是每日固定钟点。
**设计未载「凌晨 4 点」这个时刻**——4 点在 `docs/origin/参数清单.md:375`「\| 72 \| "一天"的切点 \| 默认凌晨 4 点 \| 框架 \| ✅ \|」有出处，
但 #72 属「十一、日记与自我认知」的**日记日切口径**，不是睡眠整理的触发时刻。

### 4 · 时段整理 period-consolidate

| 项 | 原文 |
|---|---|
| **挂哪个钟** | `team/spec-dispatch-architecture.md:73`：「"时段收尾整理"       属日历档（按真实钟点），应挂 jobs.timer，不挂 beat」 |
| **前置条件** | `team/spec-dispatch-architecture.md:44-46`：「"requestType": "时间.时段收尾",  "handler": "closeDaypartAndPersist",  "preconditions": ["跨时段", "空闲≥15min", "轮数≥3"],」 |
| **「时段」是什么** | `docs/origin/世界系统.md:524-533` 昼夜八段：「\| 凌晨 \| 00:00–05:00 \|」…「\| 深夜 \| 22:00–00:00 \|」（八段边界＝00/05/08/11/14/17/19/22 点） |
| **实现件（判据）** | `app/src/core/memory/daypart-close-tidy.ts:186` `shouldTidyAtDaypartEnd`（纯判定，跨时段＋空闲＋轮数）；`app/src/adapters/topic-store-file.ts:415` 注释「① shouldTidyAtDaypartEnd({now,lastTurnAt,daypartTurns,minTurns,idleMs})（H277，纯判定）」 |

**结论（时段整理）**：设计**说清了时机**＝「**跨过八段边界那一刻**（日历档／按真实钟点）＋空闲≥15min＋该时段≥3 轮」。
**设计未载「每 3600 秒」**；最像 1 小时出处的 `记忆系统.md:139`「遗忘 / 巩固 / 成长值重算:**tick**(按真实时间戳…)」已被 2026-10-16 裁定标注：
`记忆系统.md:743`「\| `记忆系统.md` L139：…与『所有时间严格与现实同步』冲突，不得作依据（2026-10-16 裁定）」。

### 5 · 用户信息 user-info

| 项 | 原文 |
|---|---|
| **是什么** | `docs/origin/三部分架构.md:32`：「\| **用户信息** \| 用户 的基础档案(年龄、学校、喜好、心理侧写等) \|」 |
| **怎么进来** | `docs/origin/初始化清单.md:170`：「\| **六 · 用户自己** \| **自由描述** \| 用户的基础档案 \|」（初始化清单全篇只有「写进哪里」，无「多久刷新一次」） |
| **在记忆层的地位** | `team/spec-memory.md:21`：「\| **死档案** \| `_tmp/i1/dead-archive.json` \| 原创 \| **只有 6 项不变量**（名字／自称／性别／生日／**用户信息**）。**身份、性格都不在这里** \|」 |

**结论（用户信息）**：**设计未载**。全仓（`docs/origin/**`、`team/spec-*.md`、`team/*.md`、`archive/reports/design-*`）
**没有一句**说用户信息要按周期刷新；它在设计里的位置是**死档案的 6 项不变量之一**（即不随时间变），
进产品的时机只有初始化（`初始化清单.md:170`）。**「每 86400 秒刷新一次」是团队构造，无设计依据。**

---

## §二 对照表（给所有者确认：本卡主产出）

| 任务 | 设计说的时机（原文 ＋ 文件:行） | trigger-config 现值 | 一致？ | 若不一致谁改 |
|---|---|---|---|---|
| **心跳** heartbeat | **每次模型调用前（步）**——`docs/origin/世界系统.md:545`「\| **心跳节律** \| **每次模型调用前(步)** \| 当前时间 + 会话开始时间 + 距上次心跳 \|」＋`:552`「触发在**步**上(一次模型调用)」（时标规矩 `刺激与接口.md:1029`「所有"多久一次"都写成 `Δt` 的函数」） | `intervalSeconds: 300`（`s14.time`） | **不一致**：设计给的是**事件相对位置（步）**，不是 300s；且**设计未载任何秒数**（`proactive-config.json:13` 自陈）。另：仓内已有**第二套**心跳数值 `proactive-config.json` `heartbeat.bands`＝120000/60000/20000/8000/3000 ms（同样是无文档依据的团队构造）⇒ 同一件事两个数值源 | **数据件**：`trigger-config.json` 的 300s 与 `proactive-config.json` 的档位必须二选一或明确分工（谁读哪一份）；**「步」上的注入时机**归感知／注入侧，不归触发器。要所有者裁：心跳拍子是「按唤醒档位」还是「固定 300s」 |
| **自主开口** self-initiate | **两个触发点 ＋ 拒绝统一周期**——`team/spec-triggers.md:193`「①`tick` 作业调用 ②回合末（情绪／矛盾变了）」；`team/spec-proactive.md:28`「**不设统一“每天几次”**：频率**与触发源绑定**」；`:31`「唯一硬约束：同一件事不许重复主动提」；冷却 `team/spec-triggers.md:18`「**打开后 10 分钟内不主动**」（`lifecycle-params.json` `proactiveCooldownMinutes: 10`）；理论依据 `docs/origin/初始化清单.md:236`「激活值随时间自然落,落到阈下就该被想起」 | `minGapSeconds: 1800`（`turn.open`） | **不一致（部分）**：设计的冷却语义是「**打开后** 10 分钟内不主动」（相对 app.open 的单次冷却），现值是「**距上次开口**满 30 分钟」（滚动间隔）——判据不同源；30 分钟**设计未载**；「回合末」这第二个触发点现值里没有；`spec-proactive.md` 明确不要统一周期 | **数据件 ＋ 接线**：`trigger-config.json` 的 `minGapSeconds:1800` 建议改挂数据件已有的 `proactiveCooldownMinutes:10`（语义按「打开后」）或明说保留 30 分钟并标团队构造；「回合末」触发点归 `self-initiate` 模块的 `on[]`（现为 `app.open`＋`s7.affection`，见 §三） |
| **睡眠整理** sleep-consolidate | **长睡眠结束那一刻（事件驱动）**——`记忆系统.md:384`「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」。」；`team/spec-memory-revision-01.md:41`「引入生物节律后，**用睡眠代替日切**。确认一次**长睡眠**后，当天的记忆做：」；实现件自陈 `sleep-consolidation.ts:80-81`「本函数**不判定**…（L384 的触发条件由调用方按真实时间判定）」 | `hourOfDay: 4`／`offsetHours: 8`（当地 04:00，每日一次，`s13.diary`） | **不一致**：设计是「睡完那一刻」（长睡判定），现值是「固定墙上时刻 04:00」。4 点这个数在 `参数清单.md:375` #72 有出处，但 #72 是**日记日切**的切点，不是睡眠整理时刻 ⇒ 现值**借了别处的数** | **数据件**：要所有者裁——① 睡眠整理改成「唤醒时判长睡」（判据用哪些量：`offlineHibernateDays`？可读度？）；② 或明确承认睡眠整理就是「每日 04:00 结算」并改写设计件。现状 `sleep-consolidation.ts` 的调用方**一个都没有**（`grep` 只命中定义），改哪边都得先有调用方 |
| **时段整理** period-consolidate | **跨八段边界那一刻（日历档）＋三条前置**——`team/spec-dispatch-architecture.md:73`「"时段收尾整理" 属日历档（按真实钟点），应挂 jobs.timer，不挂 beat」；`:46`「"preconditions": ["跨时段", "空闲≥15min", "轮数≥3"]」；时段定义 `docs/origin/世界系统.md:524-533` 八段；实现件判据 `daypart-close-tidy.ts:186`／`topic-store-file.ts:415` | `periodSeconds: 3600`（`s13.diary`） | **不一致**：设计＝「时段边界（八段之一）＋空闲≥15min＋≥3 轮」，现值＝「距上次满 3600s」（与八段无关，也不看空闲／轮数）；3600s **设计未载**，最像出处的 `记忆系统.md:139`（tick 每小时）已被 `:743` 裁定「不得作依据」 | **数据件 ＋ 接线**：`trigger-config.json` 的 3600s 应换成「时段边界判定」（八个起始整点＋H277 门控）；真正的缺口不是数值而是**静置时没人判时段结束**（产品侧唯一触发点在回合末 `ui-api.ts:1184`，`archive/reports/h326-blackbox-audit.md:83` 已登记） |
| **用户信息** user-info | **设计未载时机**。设计只说它是什么（`docs/origin/三部分架构.md:32`「用户 的基础档案(年龄、学校、喜好、心理侧写等)」）、只在初始化进来（`初始化清单.md:170`）、在记忆层是**死档案 6 项不变量**之一（`team/spec-memory.md:21`） | `intervalSeconds: 86400`（`s8.memory-write`） | **设计未载**（现值是团队构造，无原文可对） | **所有者先定**：用户信息要不要周期刷新、以什么为触发、刷新后写哪里；定之前 `trigger-config.json` 的 86400 只能当占位。另：`s8.memory-write` 的既有处理器（`memory/handlers/memory.ts`）做的是**记忆落库**，不是「刷新用户资料」，承载信号本身语义也不对 |

### §二·附 三处容易被误当成依据的句子（已被裁定或口径不对）

| 句子 | 位置 | 为什么不能当依据 |
|---|---|---|
| 「每 24 小时强制触发一次」 | `日记系统.md:76`（正文 `:74-80` §3.1 触发:24 小时强制） | 该行被 `日记系统.md:722` 判定：「\| `日记系统.md` L76：「- **每 24 小时强制触发一次**」与『所有时间严格与现实同步』冲突，不得作依据（2026-10-16 裁定）」；且它说的是**日记**，不是五类任务里的任何一类 |
| 「\| 73 \| 强制触发周期 \| 24 小时 \| 框架 \| ✅ \|」 | `docs/origin/参数清单.md:376` | 属「十一、日记与自我认知」表——是**日记**的强制触发周期；`refresh-config.json` 也照此把它映射成「巩固周期」并把映射标为团队构造。**不是睡眠整理／用户信息的 24 小时** |
| 「\| 每小时 tick \| **只刷新缓存,不决定任何事** \|」「**基数:每小时**(不是每轮)。」 | `docs/origin/世界系统.md:425`／`:606` | 两行都在 `世界系统.md:942`／`:947` 的裁定清单里（「不得作依据」）；即便有效，它们说的是**世界系统主动更新**与**随机事件基数**，不是记忆整理周期 |

---

## §三 接线清单（「能接上的都接上」）

> 判据：每条给 ① 承载信号（既有 id）② 对应处理器／整理链（既有件，给行号）③ **现在缺什么才能真跑** ④ 预估改动面。
> 「既有」＝本件落笔时实读到的仓内件，不写「应该有」。

### 0 · 五类共用的那个缺口（先说，免得每条重复）

**触发器本身没有装配调用方。** `app/src/core/trigger/wire.ts:66` 定义 `createTriggerRunner`，
`app/src/core/trigger/index.ts:40` 只做导出——全仓 `grep -rn "createTriggerRunner" app/src` 命中数为 **2**（定义处＋导出处），**没有任何入口调用它**。
所以五类任务今天**一拍都不会被敲**；B-17 的「静置自发」是在仪器里自己调 runner 跑出来的（`app/reports/REVIEW-B17-trigger.md`「②静置自发 成立：七次拨钟、零 HTTP」）。
另有一条 B-17 自陈的挂账：触发器状态格缺省是**内存格**，进程重启 `lastAt`／`seen` 全丢（`REVIEW-B17-trigger.md`「挂账 2」）。

### 1 · 心跳 heartbeat

| 项 | 内容 |
|---|---|
| ① 承载信号 | `s14.time`（`trigger-config.json` `carrier`） |
| ② 处理器／整理链 | `app/src/core/modules/heartbeat-beat.ts`（`s14.time` 的监听者，`main.ts` 里以 `heartbeatPorts` 注入，见 `team/spec-support-graph.md:70` 的 A31）；同一信号还有 `app/src/core/diary/trigger.ts:75` `DIARY_IDLE_SIGNAL='s14.time'`、`:199`（日记空闲复查） |
| ①-补 已有生产者 | `app/src/adapters/ui-api-heartbeat.ts:21/124`（`GET /heartbeat` 把这一拍折成 `s14.time`）；`app/src/adapters/ui-api-wired.ts:275` `tick: 's14.time'` |
| ③ 缺什么 | (a) `createTriggerRunner` 的装配调用方（无）；(b) 持久化的 `TriggerStateStore`（现值内存格，重启丢 `lastAt`）；(c) 数值口径二选一（`trigger-config.json` 300s vs `proactive-config.json` 档位 120s…3s，见 §二） |
| ④ 改动面 | **只接线**：入口装配处调一次 runner ＋ 换持久状态格。不改 `s14.time` 的处理器（它已能跑） |

### 2 · 自主开口 self-initiate

| 项 | 内容 |
|---|---|
| ① 承载信号 | `turn.open`（`trigger-config.json` `carrier`）——**语义不对**，见③(c) |
| ② 处理器／整理链 | 判定件 `app/src/core/self-initiate.ts`（`decideIntent`／`intentEmitOf`，`INTENT_WHO` 在 `:54`）；模块 `app/src/core/main.ts:1945` `selfInitiateModule`（`id=SELF_INITIATE_MODULE_ID`，`on: ['app.open','s7.affection']`，`:1952-1953`），冷却起算在 `:1962`（读 `proactiveCooldownMinutes`） |
| ①-补 已有生产者 | `turn.open` 有生产者（入口 `main.trigger`／`enqueue`，`docs/MAINLINE-xinyun.md:106`）；`app.open` 靠 `TRIGGER_CARRIER` 折到 `turn.open`（`app/src/core/main.ts:1559-1567`） |
| ③ 缺什么 | (a) runner 装配调用方（同上）；(b) **`s7.affection` 没有生产者**（`events.ts:117-118` 段 7 注「本批：空桩」；`docs/MAINLINE-xinyun.md:24` 同结论）⇒ 「回合末判一次」这条触发点今天不成立；(c) `carrier: turn.open` 会让触发器**伪造一次「用户回合开始」**，下游 `turn` 模块会当作用户说话处理——数据件自己留了后路：「入口若改走 intent 折表，只改这一格」（`trigger-config.json` self-initiate `note`）。实读：`intent` 作为**触发器名**存在（`app/src/core/support-catalog.ts:719` 的 `SUPPORT_TRIGGER_SIGNAL_IDS`，经 `main.ts:1548` 导出），但**不在** `events.ts` 的 19 条 `SIGNAL_IDS` 里（`grep "'intent'" app/src/core/events.ts` 0 命中），所以 `main.ts:1559` 的 `TRIGGER_CARRIER` 把它折成 `turn.open`，`:1566` 的 `carrierOfSignal()` 也只在 `SIGNAL_IDS` 里认同名 id ⇒ **今天走 `intent` 一样落到 `turn.open`**。`team/spec-triggers.md:24` 登记的那一步（把 7 条追加进 `SIGNAL_IDS`＋`SIGNAL_REGISTER`，否则 `signalOf()` 抛未知信号）**至今没做**——`signalOf` 见 `events.ts:205`。(d) 冷却语义要与 `proactiveCooldownMinutes:10` 对齐（见 §二） |
| ④ 改动面 | **要接线 ＋ 要新增**：carrier 改挂 `intent`（需先把 7 条触发器信号收进 `SIGNAL_IDS`）＋ 补 `s7.affection` 生产者（段 7）＋ runner 装配。判定件本身不用改 |

### 3 · 睡眠整理 sleep-consolidate

| 项 | 内容 |
|---|---|
| ① 承载信号 | `s13.diary`（`trigger-config.json` `carrier`） |
| ② 处理器／整理链 | 睡眠巩固执行件 `app/src/core/memory/sleep-consolidation.ts:85` `simulateSleepConsolidation`（`:80-81` 明写「本函数**不判定**时机…由调用方按真实时间判定」） |
| ③ 缺什么 | (a) **处理器零调用点**：`grep -rn "simulateSleepConsolidation" app/src` 只命中定义处，`archive/reports/h326-blackbox-audit.md:47` 也记「睡眠巩固 `simulateSleepConsolidation` 零引用」；(b) carrier 对不上：`s13.diary` 的既有处理器是 `app/src/core/memory/handlers/diary.ts`（要 `payload.modelOutput`，做「日记判定＋摘要」，`requireField` 缺就抛），**它不是睡眠整理链**；且该模块 `MEMORY_SIDE_MODULES`（`memory/handlers/index.ts:20`）在产品里**零注册**，`main.ts:1508` 挂的是 `stubModule({id:'diary', on:['s13.diary']})` 空桩；(c) 没有「长睡结束」这个事件源（复苏在 `hibernate.ts`，但没把睡眠结算挂上去）；(d) runner 装配调用方 |
| ④ 改动面 | **要改处理器 ＋ 要新增**：一件「睡眠结束 ⇒ 调 `simulateSleepConsolidation`」的作业 runner（挂到 `app.open` 的复苏段之后，或 `s13.diary` 的新处理器——但后者要先解决「一个片区只有一个写手」的撞名问题）＋ 唤醒判据（设计说长睡眠，判据要所有者定） |

### 4 · 时段整理 period-consolidate

| 项 | 内容 |
|---|---|
| ① 承载信号 | `s13.diary`（`trigger-config.json` `carrier`） |
| ② 处理器／整理链 | **已有整条链，且已在产品路径上跑**：触发点 `app/src/adapters/ui-api.ts:1180-1184`（回合末判「本轮时段键 ≠ 上一回合时段键」）→ `app/src/adapters/daypart-tidy-wire.ts:122` `closeDaypartOnBoundary`（`:153` 调链）→ `app/src/adapters/topic-store-file.ts:433` `closeDaypartAndPersist`（门控 `shouldTidyAtDaypartEnd` `app/src/core/memory/daypart-close-tidy.ts:186`：跨时段＋空闲≥15min＋≥3 轮） |
| ③ 缺什么 | (a) **只在回合末判**：静置／无对话时没有任何拍子去判「时段已结束」（`archive/reports/h326-blackbox-audit.md:83`：「产品侧没有「时段结束」信号（`core/events.ts` 内无 `daypart*` 信号 id），也没有任一 runner 调它；前置＝把判定门挂到 `due-settlement` 的 runner 或 `/tick`」）⇒ 这正是 `period-consolidate` 想补的位置，但**它现在挂 `s13.diary` 是挂错了线**：`s13.diary` 的处理器是「日记判定」，不是这条整理链（见上一行 (b)）；(b) runner 装配调用方；(c) 数值语义（3600s vs 八段边界，见 §二） |
| ④ 改动面 | **要接线**：把「时段结束」判定挂到 `tick`（日历档）＋ 触发时**直接调 `closeDaypartOnBoundary`**（不经 `s13.diary`），并保留回合末那条路径作为第二触发点（H277 门控本来就幂等）。整理链与门控一行都不用改 |

### 5 · 用户信息 user-info

| 项 | 内容 |
|---|---|
| ① 承载信号 | `s8.memory-write`（`trigger-config.json` `carrier`） |
| ② 处理器／整理链 | 记忆写处理器 `app/src/core/memory/handlers/memory.ts:25/83`（`s8.memory-write` → `core/memory/library.ts:writeMemory`）；**它做的是「记忆落库」，不是「刷新用户资料」** |
| ③ 缺什么 | (a) **没有「用户资料刷新」这件业务**：全仓 `grep -rniE "用户资料\|user-profile\|档案刷新"` 在 `app/src` 只命中无关的 `USERPROFILE` 环境变量与 `trigger/tasks/user-info.ts` 自己的注释——**处理器根本不存在**；(b) 设计未载时机（见 §一·5），先要所有者定；(c) `s8.memory-write` 在 `main.ts:1506` 是 `stubModule({id:'memory',…})` 空桩，真模块 `MEMORY_SIDE_MODULES` 零注册；(d) 生产者：`docs/MAINLINE-xinyun.md:24` 记「`s8.memory-write` 现盘没有任何生产者」，`:88` 指出真正该产它的是 `wireTurnEndWithReply`（`ui-api.ts:1128`） |
| ④ 改动面 | **要新增**：一件「用户资料刷新」的判定＋写入件（设计都还没有）＋ 其承载信号（现借 `s8.memory-write` 属借用语义）＋ runner 装配。**在所有者定时机之前，这条不建议接** |

---

## §四 与 B-16 归属表的交叉核对（`docs/MAINLINE-xinyun.md`）

| 本件结论 | B-16 的原文 | 核 |
|---|---|---|
| `s13.diary` 无生产者、`main` 里是空桩 | `MAINLINE-xinyun.md:24`「⚠️ 其中 `s6.emotion`／`s8.memory-write`／`s13.diary`／`s16.ascension` **现盘没有任何生产者**」＋`:89` #8「`s13.diary`（现成，「日记」＝日切／时段收尾，**无生产者**）」 | **与 B-16 一致** |
| `s16.ascension` 缺生产者（时段整理的下游信念链） | `MAINLINE-xinyun.md:90` #9「`s16.ascension`（现成，**无生产者**」） | **与 B-16 一致** |
| `s8.memory-write` 空桩、无生产者 | `MAINLINE-xinyun.md:88` #7「`s8.memory-write`（现成，**无生产者**」） | **与 B-16 一致** |
| 时段整理链 `closeDaypartOnBoundary` 确实在产品路径上（`ui-api.ts:1209`），只是「时段结束」没有独立信号 | `MAINLINE-xinyun.md:89` #8 把它判为 **MAIN**、建议以 `s13.diary` 承载；`:154` M3 注「它现在 `persist:false`…搬后必须真的改成「交 patch」」 | **一致**（B-16 主张「搬进 main 走 `s13.diary`」，本件补一句：`s13.diary` 的既有处理器是日记判定件，搬之前要新建处理器或改 id） |
| `s14.time` 已经是 main 的处理器 | `MAINLINE-xinyun.md:133`「`s14.time` \| —（本单不涉及） \| 0 \| 参照：心跳档一拍已经是 main 的处理器（`modules/heartbeat-beat.ts`）」 | **与 B-16 一致** |
| `intent` 等 7 条触发器信号不在 19 条里 | B-16 只清点 `/turn`，未列 `intent`；`team/spec-triggers.md:24` 记「必须由 T8 追加进 `SIGNAL_IDS`＋`SIGNAL_REGISTER`…否则 `signalOf()` 会抛」；实读：`SUPPORT_TRIGGER_SIGNAL_IDS`（`support-catalog.ts:719`）＋`TRIGGER_CARRIER`（`main.ts:1559`）已建，但 `events.ts` 的 `SIGNAL_IDS` 仍未收录 | **B-16 未覆盖，本件补充登记**（不矛盾，是它的清点范围外） |

---

## §五 要所有者确认的六条（本件只问，不代裁）

1. **心跳**拍子：按唤醒档位（`proactive-config.json` 五档 120s…3s）还是固定 300s？两套数值留哪一套？「每次模型调用前（步）」的注入要不要一起落？
2. **自主开口**：30 分钟统一间隔（现值）与「打开后 10 分钟内不主动」（`spec-triggers.md` 0.7）哪个算数？「回合末」这条触发点要不要（它现在是死的，`s7.affection` 无生产者）？
3. **睡眠整理**：触发到底是「长睡眠结束那一刻」还是「每日 04:00」？若是前者，长睡的判据用什么（`offlineHibernateDays: 5`？可读度？）。
4. **时段整理**：确认按八段边界（`世界系统.md:524-533`）＋空闲≥15min＋≥3 轮，`3600s` 作废？
5. **用户信息**：要不要周期刷新？（设计里它是死档案不变量）若要，触发是什么。
6. **触发器 runner** 装到哪个入口（`/tick`？`/app/open`？）＋状态格是否改持久化。

---

## 附 · 本件的取证与边界

- 证据文件：`_tmp/b20/evidence.md`（E1–E21，每条含命令与输出）；原始输出 `_tmp/b20/raw/all.txt`（脚本 `_tmp/b20/raw/run.sh`）。
- **本件未改任何代码、数据件与台账**：只新增 `docs/TRIGGER-TIMING.md`、`_tmp/b20/**`、`app/reports/REVIEW-B20-trigger-timing.md`。
- **未做的核对**：没有跑任何产品入口（本件是静态审计）；「落 `TriggerStateStore` 后跨重启只发一次」未验（B-17 挂账，属另一单）。
- 本件引用的 `archive/reports/**` 只作为**现状线索**（h277／h326 等），不是设计原文；设计原文一律来自 `docs/origin/**`、根目录理论件与 `team/spec-*.md`（后者为团队规格，逐条标了来源）。
