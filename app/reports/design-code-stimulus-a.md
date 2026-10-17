# 设计↔代码 覆盖审查 · 刺激与接口.md §1–3（片 w2-stimulus-a）

- 源件：`刺激与接口.md`｜65036 B／1327 行｜sha256_16=`0e713fc2d9fc094b`（= `team/asset-manifest.md` 383 行同指）
- 切片边界：§一（L19–77）· §二（L78–181）· §三（L182–229）＝ 53 条中摘出下列 22 条
- 检索范围：`app/src/**`、`harness/src/**`、`app/selfcheck/**`、`team/spec-*.md`
- 三态口径：**已实现**＝有可执行落点；**部分**＝有声明/骨架无行为或只落一半；**未见**＝检索无命中（附检索词）
- 本单**只挂账**，未改任何文件。

## 一、§一 谁是「外界」（L19–77）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 六类刺激源＋「只有第一类需要模型」L21–36 | `harness/src/types/wiring.ts:160–201`（FinishingTransition）＋ `:787`（`admin` 格）；「需要模型」＝ `:347–348` `AppraisalSchedule{needsModel:true}` | 部分（六类未汇总成一处枚举；「只有第一类需要模型」是逐接口声明，无单一判据） |
| 次元壁＝**唯一通道**＋两个过滤器 L38–50 | `app/src/core/protection/dimension-wall.ts:45–55`（`crossDimensionWall`，类别过滤＋口令过滤＋三态）；`app/selfcheck/check-wall-emission.mjs` | 已实现 |
| 「说话→评价」「做事→世界」两条去路 L52–55 | `harness/src/types/wiring.ts:308–325`（AppraisalReads.userMessage）＋ `:563–577`（World 读/写） | 部分（两条边类型层各有声明；「过墙之后」的转换点无代码） |
| 用户消息只能让她有反应、不能改她 L64–74 | `harness/src/types/wiring.ts:71`（`emo_*`）＋ `app/src/core/injection.ts:33–36`（`excluded` 剔 `emotion`） | 部分（无「不得写入」的守卫；见 §二第 3–4 行） |
| 管理员动作＝唯一权限入口 L30、L71 | `app/src/core/authority/permissions.ts:32–76`（`verifyMark`／`withGate`，凭据由闭包签发） | 部分（闸门机制在；「管理员动作」未作为一类入口枚举，`permissions.ts:12` 自陈三闸门定义未载） |

## 二、§二 刺激能做什么/不能做什么（L78–181）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 产出物＝「上下文＝指导＋材料」L80–91 | `app/src/core/injection.ts:22–39`（`assembleInjection`→`sections{archive,expression,constraint}`＋`text`） | 已实现（结构上是「指导／材料」两分的组装；未使用这两个词） |
| 两条结构检查（指导不引用材料／删材料指导仍完整）L107–119 | **未见**：`grep -rn '指导不能引用\|删掉材料\|结构检查' app/src harness/src app/selfcheck`＝0 命中；`app/selfcheck/` 全套无此项；正样本 `check-injection-form.mjs:1–14` 只检键名/顺序/形状 | 未见（「离线可跑」的机检未落地） |
| 六种落点 A 改输入·B 改基线·C 改速率·D 改阈值·E 改表达 L121–136 | `harness/src/types/wiring.ts:285`（「去向:评价/衰减/基线/阈值/表达 —— 落点类型:A–E(含 D)」）＋ `:321`（A 晴/雾）＋ `:592`（E 阴/雪/风暴）＋ `:362`（「改基线/衰减/阈值」） | 部分（落点**只活在注释里**；无类型/枚举/校验，代码中 0 处 `改输入|改基线|改速率|改阈值|改表达`） |
| F 写状态＝事件 L133–135 | `harness/src/types/wiring.ts:55`（写边去处全集） | 部分（同为注释口径，无实现） |
| 禁令一 情绪不能被直接写入 L144 | `app/src/core/injection.ts:20,33–36`（`injection.ts:20` 注：「注入情绪无效」） | 部分（只在**注入侧**剔除；核心侧无禁止写入情绪的断言；`app/src/core/numeric/*` 中无此判据） |
| 禁令二 感情值只读情绪窗口形态 L145、L149–158 | `harness/src/types/wiring.ts:381–382`（`windowStats`／`impact`「条件:某维 ≥ θ」） | 部分（链条形状有声明；`windowStats` 类型 `unknown`，无实现） |
| 禁令三 只有检索改变记忆分数 L146 | `app/src/core/memory/library.ts:41–57`（`retrieve` 不改库）＋ `:59–76`（`markUsed` 显式改 `activation`） | 已实现（检索只读；改分只有显式 `markUsed` 一个入口） |
| 禁令四 安全状态在因果之外 L147 | `app/src/core/protection/registry.ts:85–91`（`god_block`）＋ `harness/src/types/wiring.ts:718`（「`safe_breaker` 只是一条条文，不产生边」） | 部分（原则有落点；`god_block` 的 `ownerModule`／`coverage` 自陈「未载 ⇒ 不推定」） |
| 写权限表：世界状态/记忆新增/日记新增可写 L160–169 | `app/src/core/world/world.ts`（世界）、`app/src/core/memory/library.ts:16–30`（`writeMemory`）、`app/src/core/diary/library.ts:60`（`trigger24h`） | 已实现 |
| 写权限表右列：已有记忆分数不可写 L168 | `app/src/core/memory/library.ts:41–57` | 已实现（检索路径无写点） |
| 表达维度「可调制不可写入；熔断期间覆盖为基线」L170–178 | `harness/src/types/wiring.ts:610–628`（裁决五：表达层**自己**把六维换成基线，安全层不产生边） | 部分（口径已确；覆盖动作无实现，`expression6` 为类型占位） |

## 三、§三 刺激→落点 总表（L182–229）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 用户消息 A＋F L190–191 | 同 §二第 1、3 行落点 | 部分 |
| 管理员动作改为「只有接管」L192 | `harness/src/types/wiring.ts:176–187`（`takeover`／`frozenState:'safe_frozen'`）；`app/src/core/authority/ascension.ts:1–41`（`ascend`→墓碑）；`app/src/cli/stage8.ts:75–80` | 已实现（`AdminWrites` 已整张删除：`wiring.notes.md:55–57,215`；架构与代码一致） |
| 天气 晴/雨/雾/雪/风暴/阴/多云 七行 L193–199 | 抽取：`app/src/core/world/weather.ts:19–35`（`selectWeather`）；落点：`harness/src/types/wiring.ts:321`（晴/雾→A）＋ `:592`（阴/雪/风暴→E）；权重表：`team/spec-world-presets.md:109,136` | **部分**（七类名可被抽取；**B/C 两类落点未见代码**——`唤醒基线↓`／`负面衰减减慢` 在 `app/src` 中 0 命中；代码内**无权重数值**，`weather.ts:7–9` 自陈挂起） |
| 时段（八段）B＋E L200 | **未见**：`grep -rn '时段|八段|dayPart|timeOfDay' app/src harness/src --include=*.ts` 仅在 `phase-order.ts:10`、`wiring.ts:86,269` 的注释里出现（读表名），八段边界 0 命中 | 未见 |
| 潮汐／月相「内容，不调制」L201 | **未见**：同上 grep，`潮汐|月相` 只在 `phase-order.ts:10`、`wiring.ts:86,269` 注释中出现；无读值、无跨阈值判定 | 未见 |
| 随机事件 A→「注意到的变化」＋记忆候选 L202 | 抽取 `app/src/core/world/world.ts:56–65`（每 tick 由种子抽一条）；中转 `app/src/core/perception/perceive.ts:36–44`（`noticedEvents`）；`app/src/types/world.ts:89` | 部分（事件自身已实现；「注意到」到评价/记忆候选**无缝**，`perceive.ts` 自陈「只做中性搬运」） |
| 次元壁 投喂/摸摸/增减物品/上帝请求 L203–206 | 只有类别级拦截 `app/src/core/protection/dimension-wall.ts:45–55`；`registry.ts:85–91`（`god_block` 落点自陈未载） | 部分（**四个动作在代码中 0 处枚举**；`grep -rn '投喂|摸摸|增减物品' app harness --include=*.ts`＝0，仅 `wiring.notes.md:69,209` 追记） |
| 客观时间 空闲时长 A/C L207 | `app/src/core/time.ts:66–92`（`IntervalRule`／`everyAtLeast`／`everyExactly`）＋ `DeltaT` | 部分（机制在；「主观时长→渴望↑焦虑↑」无落点，`wiring.ts:287` 仍为类型占位） |
| 客观时间 离线时长／24 小时／每小时 L208–210 | `app/src/core/time.ts:79–92`；`app/src/core/diary/library.ts:57–60`（`trigger24h`）；`app/src/core/world/world.ts:20,74–76`（`TICK_SECONDS=3600`，可重放） | 部分（24h 与每小时已实现；「离线时长→休眠感知→注入」未见，`grep -rn '休眠' app/src`＝0） |
| 客观时间 流逝→情绪衰减、记忆遗忘 L211 | `app/src/core/numeric/decay.ts:1–40`；`app/src/core/memory/activation.ts` | 部分（两处机制在，且都按 `Δt`；速率值未载） |
| 系统信号 模型失败→保守兜底 L212 | `app/src/core/fuse.ts:18–40`（`guardedComplete`→baseline）＋ `:46–59`（`withFuseB`） | 已实现（`fuse.ts:9` 标注真触发在阶段 6；与熔断甲是两条，见 L220–223） |
| 系统信号 会话开始/结束／长时未互动 L213–215 | **未见**：`grep -rniE 'session.?start|session.?end|会话开始|会话结束|休眠感知|睡眠巩固' app/src harness/src app/selfcheck`＝0 命中（正样本：同法 `grep -rn '会话' app/src/core/*.ts` 亦 0，说明该词表在核心侧本就未用） | 未见 |
| 日记重读（用户触发）L216 | `harness/src/types/wiring.ts:568–570`（日记→情绪「写完/重读带来新情绪」） | 部分（类型声明在；重读路径无实现） |

## 四、待处置清单（只挂账，未改）

1. `stimulus-a-01` — §二两条结构检查（L107–119）：**「离线可跑」的机检缺失**，`app/selfcheck/` 全套无对应脚本。最值得注意的一项。
2. `stimulus-a-02` — §三天气行 L193–199：**B 改基线 / C 改速率两类落点在 `app/src` 0 命中**；且 `world/weather.ts` 无权重数值（自陈挂起）。
3. `stimulus-a-03` — §三 L200/L201：**时段（八段）与潮汐/月相无任何代码落点**，只作为读表名出现在注释。
4. `stimulus-a-04` — §三 L203–206：次元壁四个动作（投喂/摸摸/增减物品/上帝请求）**未在代码中枚举**；仅 `god_block` 登记为「落点未载，不推定」。
5. `stimulus-a-05` — §三 L213–215：**会话开始/结束、长时未互动唤醒、睡眠巩固 0 命中**。
6. `stimulus-a-06` — §二 L144/L145：禁令一、二**只有注入侧与类型侧声明**，核心侧无「不得写入情绪/感情」的可执行判据。
7. `stimulus-a-07` — §二 L121–136：六种落点 A–F **仅存于注释**（`wiring.ts:285`），无枚举/校验；建议登记为「形状已载、载体未定」。
8. `stimulus-a-08` — §一 L21–36：六类刺激源无单一汇总处，且「只有第一类需要模型」无判据，靠逐接口声明维持。
