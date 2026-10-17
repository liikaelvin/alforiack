# 设计↔代码 覆盖对账 · 波3 · `世界系统.md`（**全部** · L1–927）

- 资产切片＝`世界系统.md` **整份**（§一 定位 L9／§二 感知层 L84／§三 更新机制 L311／§四 空间 L350／§五 天气 L394／§六 时间 L508／§七 事件流 L557／§八 更新顺序 L629／§九 次元壁 L657）
- 体积（ctx-probe 口径）：`世界系统.md | 字节=35939 | 行=928 | sha256_16=2dbbb15d2c0b092b | token粗估=17970 | 占32K=55%`
- 代码侧口径：`app/src/**`、`app/data/*.json`、`app/selfcheck/**`、`app/verify/*.mjs`（**排除** `app/dist/`、`node_modules`、`.pnpm-store/`、`verify/.task139-build/`、`*.bak`）。`harness/src/types/wiring.ts` 仅作**声明侧**旁证，单列标注。
- **已查台账（先索引用）**：`team/asset-index.md:4459`（本篇节号↔行号索引）、`app/reports/design-code-pending.md:48,63,64,77,93,94,96`（`dV:L48`／`pa:L21`／`pb:L14`／`pc:L12`／`pc:L32`／`pc:L33`／`pc:L36`）、`design-code-stimulus-a.md:31,41,47,56`、`design-code-stimulus-b.md:15,16,18,26,33,36,38`、`design-code-stimulus-c.md:18,33`。本片只做**增量与新口径**，不重复搬运。
- 只读对账，**未改任何资产／代码／账本**。
- 三态计数：已实现 **4** · 部分 **14** · 未见 **16**（合计 34 条）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| §1.1／1.2 双向无边：世界不读角色、角色不读世界（L9–58） | `app/src/core/world/index.ts:4–7`（**刻意不进 `core/index` 桶**，防传递拉边）；`app/src/types/world.ts:96–108`（`worldToRole`／`roleToWorld` 必须为 0）；机检 `app/selfcheck/import-graph.mjs`＋`check-stage4.mjs:65,70` | 已实现 |
| §1.3 时基＝**世界更新挂 tick／世界读取挂轮**（L63–71） | tick 侧：`app/src/core/world/world.ts:20`（`TICK_SECONDS = 3600`，「已载产品契约」）；**「轮」侧无落点**：`perception/perceive.ts:35 perceiveTick` 以 tick 为参数，**无「一回合只跑一次」的守卫**。检索词 `轮`／`round`／`oncePerTurn` | 部分 |
| §1.3 整节**需要模型＝否**、零 token（L73–75） | `world.ts:28–31 ZERO_TOKEN_SCOPE`；`check-stage4.mjs:62–76`（静态导入图 0 处＋运行时计数＝0 且**须出现在产出里**，`types/world.ts:59–60`） | 已实现 |
| §2.3 世界状态读**四类**：天气／时段／潮汐月相／**事件（含序号）**（L106） | `app/src/types/world.ts:36–41 WorldState` 只有 `time/space/weather/events` 四类，但 `events` **无序号字段**；**时段、潮汐、月相无落点**（宽模式 `grep -rn '凌晨\|清晨\|傍晚\|深夜\|潮汐\|月相\|daypart\|timeSlot\|昼夜\|tide\|moon' app/src app/data` ⇒ `app/src` **唯一命中＝`core/phase-order.ts:10` 的注释字符串**（相位 A 读清单），**无字段、无函数**；`app/data` 命中处＝`worldpreset-lint.json:26,97` 等**预设库标注文本**，非实现） | 部分 |
| §2.3 感知层产出**五项**（L107、L118–127 表 8 行） | `perception/perceive.ts:36–44` 只落**三项**（`environment`／`modulation{weather,eventCount}`／`noticedEvents`）；`phase-order.ts:10,53` 同为三项＋游标。**`percept_denied` 仅存在于 `harness/src/types/wiring.ts:80,110` 的**类型成员**，`app/src` 0 命中 | 部分 |
| §2.3.1 感知层读角色状态**只有两项**（感情四维＋`cache_attention`）（L141–144） | `cache_attention` 仅出现在 `phase-order.ts:11,41,58` 的**字符串清单／注释**，无类型、无读取点；`perceiveTick(tick)` 签名**不接收任何角色状态** ⇒ 上界（只有两项）与下界（至少读两项）**双向均无断言**。检索词 `cache_attention`／`感情四维`／`attention` | 未见 |
| §2.4 甲 七种天气**调制表**（晴/雨/雾/雪/风暴/阴/多云 → A–E 落点）（L177–185） | 抽取侧 `world/weather.ts:19–35` **只回类别名、无落点语义**；`harness/src/types/wiring.ts:321`（晴/雾→A）、`:592`（阴/雪/风暴→E）＝**类型层声明**。**B 改基线／C 改速率在 `app/src` 0 命中**（与 `stimulus-a:L41` 同源） | 部分 |
| §2.4 乙 昼夜八段调制表（唤醒基线／句长／自我暴露）（L191–199） | **未见**。检索词 `凌晨／清晨／上午／中午／下午／傍晚／夜晚／深夜`（`app/src`＋`app/data`，含 `--include=*.ts,*.json,*.mjs`）⇒ **0 命中**；宽模式 `daypart／timeSlot／昼夜／八段` ⇒ **0 命中**。正样本＝同表结构在 `param-ranges.ts:99–120` 有「带已载」条目可作模板 ⇒ 缺的是**表本身**，不是工具 | 未见 |
| §2.5 调制的是「倾向」，不是「值」（L230–233） | `perception/perceive.ts:26–32` 自陈「只表达**环境量**」、`NeutralModulation` 仅 `weather`／`eventCount` 两字段；**无「敏感度／时间常数」类接口** ⇒ 「调倾向」在代码里**没有承接形状** | 部分 |
| §2.6 读游标：`world_seq` 单调序号 ＋ `cache_world_cursor`（L241–266） | **声明与注释各一处、运行时 0 命中**：`phase-order.ts:10`（注释）、`:53`（`writes` 字符串）。`WorldTick`（`types/world.ts:26–32`）**无序号字段**；`percept_denied` 同法。与 `stimulus-b:L16`／`stimulus-c:L33` 同结论 | 未见 |
| §2.7 事件通路＝`percept_notice` → 评价输入 ＋ 记忆候选（L283–287） | `perceive.ts:43 noticedEvents` 已中转；`percept_notice` 见 `harness/src/types/wiring.ts`（类型成员）；**「→ 评价输入／记忆候选」的接线 0 命中**（无调用方把 `noticedEvents` 送评价） | 部分 |
| §3.1 主动更新每小时一次（tick），全部零 token（L313–325） | `world.ts:19–20`（`TICK_SECONDS = 3600`，注释明标「已载产品契约，非测试输入」）；`team/spec-stage4.md:105–111`（§8.1 回查结论：`tick ＝ 1 小时` **有出处、不需发明**） | 已实现 |
| §3.1 **tick 是缓存刷新，不决定任何事**（L327–335；表行 L425「每小时 tick 只刷新缓存」） | **反向**：`world.ts:56–65 advance()` **每 tick 现场抽一次天气**（`selectWeather(rng.nextFloat(), …)`）并把结果写进 `WorldTick.weather` ⇒ tick **在决定天气**。`types/world.ts:23–33` 的产出序列是**决定值**，不是缓存刷新结果；无「重算覆盖」路径 | 部分 |
| §3.2 交互更新四行表（物品增减／投喂／摸摸）（L339–344） | **未见**。检索词 `生活空间／物品／投喂／摸摸`（`app/src`＋`app/data`）⇒ `app/src` **0 命中**（`worldpreset-lint.json` 命中处＝预设库标注文本） | 未见 |
| §4.1 生活空间＝一个整体、**位置不追踪**（L352–370） | `types/world.ts:38` 只有 `space: Record<string, unknown>`（不透明）⇒「一个整体／不细分位置」这一条**无形状可判**（既不违背也无落点）。检索词 `生活空间／过渡空间／房间／rooms`（`app/src`＋`app/data`）⇒ `app/src` **0 命中**，`rooms` 仅 `app/data/worldpreset-lint.json:395` 等**预设库标注** | 未见 |
| §4.2 外景：可见但不可达（L372–390） | 同上：`space` 不透明，外景四类（远景／水面／天空／开阔地面）**0 命中** | 未见 |
| §5.1 **段时长式** `段时长(k) = 1 + floor(PRNG(种子,k,"dur") * 6)`（L411） | **未见**。检索词 `"dur"`／`段时长`／`段长`／`duration`（`app/src`＋`app/data`）⇒ **0 命中**；`prng.ts:35–51 createPrng` 是**单一连续流**，**无按 (k, domain) 派生独立子流的能力**（「域分离」结构不存在）。正样本＝`seedToState`（`prng.ts:11`）可复用为 `(seed,k,domain)` 的哈希，缺的是调用 | 未见 |
| §5.1 **转移式** `段天气(k) = 加权抽取(PRNG(种子,k,"wx"), 段天气(k-1))`（L412） | **未见**。`weather.ts:19 selectWeather(uniform, weights)` 签名**不含 k-1 参数**；`world.ts:57` 逐 tick 独立抽样。宽模式 `grep -rn '马尔可夫\|markov\|转移\|transition' app/src app/data` ⇒ **0 命中**。与 `pc:L32`（#62 7×7 转移矩阵未见）同源，本条为**增量确认** | 未见 |
| §5.1 「同一个 k，永远得到同一个结果」（L415–416） | 部分成立：`world.ts:72 createPrng(seed)` 保证**同种子同序列**（可重放，`check-stage4.mjs:88–105` 逐字节比对）；但式要求的是 **`(种子,k,"wx")` 独立域**，代码是**位置相关流**（第 k 个输出取决于前 k 次调用）⇒ 与「随时查阅的表」语义不同 | 部分 |
| §5.1 持久化「**只需一行锚点**」`(k₀, h₀, w₀)`（L423）＋重建「最多几十次迭代」（L424） | `types/world.ts:15–21 WorldAnchor` 只有 `seed` ＋ `opaque`（明写「七字段名称未转述 ⇒ 不解析」）；**`k₀／h₀／w₀` 三元组无解析、无重建函数**（无 `rebuild`／`advanceTo`）。检索词 `重建／rebuild／k₀／anchor.*hour` | 未见 |
| §5.1.2 随机事件每小时独立抽取、**约 5%/小时**（L442–446） | `world.ts:58` 每 tick **无条件抽一条**（`events: [event]`，长度恒为 1）⇒ 频率由权重表承担；**`0.05／5%` 在 `app/src`＋`app/data` 0 命中**（宽模式复核：`0.05` 命中全是情绪衰减率 `param-ranges.ts:99–120`，**另一件事**）。正样本＝夹具 `app/selfcheck/fixtures/world-window.json:15–19` 用权重表达概率（`6/3/1`） | 部分 |
| §5.2 **七种天气静态概率** 晴35/多云25/雨15/雾10/雪5/风暴5/阴5（L452–460） | **未见**。宽模式 `grep -rn '晴\|多云\|雨\|雾\|雪\|风暴\|阴' app/src app/data --include=*.ts,*.json,*.mjs` ⇒ `app/src` **0 命中**；`app/data` 仅 `worldpreset-lint.json:97` 的描述文本。**唯一数值处＝测试夹具** `app/selfcheck/fixtures/world-window.json:10–14`（**晴 5／阴 3／雨 2**，三名，自标「测试输入·非产品数值」）。正样本＝`weather.ts:19–35` 抽取器已可用 ⇒ 缺的是**七行数值** | 未见 |
| §5.3 **两维枚举** 天气 7 × 昼夜 8 ＝ **56 种**（L480–500） | **未见**。检索词 `56`／`7 × 8`／`7×8`／`组合`（`app/src`＋`app/data`）⇒ **0 命中**；两维的**两半都缺**：天气七类名 0 命中（见上）、昼夜八段名 0 命中（见 §2.4 乙）⇒ 乘积无从生成。单列为**本片最值得注意的缺口之一** | 未见 |
| §5.4 调制不在世界层产生，在感知层产生（L502–504） | `perception/perceive.ts:26–32`（`NeutralModulation` 只列环境量、不发明「光照/温差」）；`world.ts` 无任何调制字段 | 部分 |
| §6.1 与现实同步：真实时间戳／真实日期／**默认 UTC+8**／不加速不减速不暂停（L512–518） | **与资产冲突**：`world.ts:11` 硬约束「**零真实时钟**：不读 `Date.now`」、`:61` 由 `initialEpochSeconds + (index+1)*TICK_SECONDS` 累加。`UTC+8` 仅出现在**日记侧**（`cli/stage102.ts:91`、`cli/stage133.ts:63`、`cli/stage5.ts:82 offsetHours`），**非世界侧** | 部分 |
| §6.2 昼夜八段**范围表**（00:00–05:00 … 22:00–00:00）（L522–531） | **未见**。同 §2.4 乙：八段名 0 命中；`app/src` 无「时刻 → 段」的映射函数。正样本＝`cli/stage5.ts:95,151` 已有「本地零点／按小时切边界」的时刻运算可复用 | 未见 |
| §6.3 时间感知三层（休眠感知／心跳节律／生命周期锚定）（L540–544） | **未见**。检索词 `休眠`（`app/src`，含 `*.ts`）⇒ **0 命中**（与 `stimulus-a:L47` 同结论）；资产 L546 已自陈「这一层是感知层职责，不是世界系统的」⇒ 本片只登记，归属待感知层片 | 未见 |
| §7.1 周期事件（日出/日落／涨潮退潮**约 6 小时**／月相**29.5 天**）（L563–572） | **未见**。检索词 `29.5`／`6 小时`／`周期`／`涨潮`（`app/src`＋`app/data`）⇒ `29.5` **0 命中**；`6 小时` 命中 `param-ranges-derived.ts:98`／`numeric-landing-20261015.json:66`＝**情绪/感情时间常数比**，**同形不同义** | 未见 |
| §7.1.1 潮汐/月相**不调制**、只作内容（L578–583） | **负向一致**：`app/src` 无潮汐/月相字段 ⇒ 「不调制」自动成立（无落点＝无调制）。**但这是「缺席」不是「实现」**，同时 §7.1 的正向部分（周期推导）也缺 ⇒ 两者不可互证 | 已实现 |
| §8 更新顺序五步（世界纯函数 → 感知 Step1–3 → 人格 Step4 → 模型 Step5）（L631–653） | Step1 的游标判定**缺**（见 §2.6）；`phase-order.ts:10,53` 相位 A 的读/写清单与 Step1–3 名目一致，但**只是清单字符串**；世界侧 `world.ts:68 runWorld` 是纯函数（Step0 成立） | 部分 |
| §9.2／9.4／9.6 次元壁：两过滤器＋**三种结果**（通过／由她回应／系统拒绝）＋拒绝 vs 不生效（L689–713、L736–742、790–797） | `app/src/core/protection/dimension-wall.ts:21`（`WallResult = '通过'\|'拒绝'\|'不生效'`）、`:45–55 crossDimensionWall()`；判据**逐字引用资产 L754**（`:6,17`）。⚠️ 代码的两个过滤器＝「类别」＋「口令」，**资产的两个＝「安全层」＋「上帝行为阻止」**（L691–694）⇒ **同名不同物**，`:10` 已如实自陈 | 部分 |
| §9.5 上帝行为**一条判据＋五类**（改法则／改她／给她不属于她的／拿走她的选择／进去）（L762–774） | **未见五类**。检索词 `改法则`／`拿走她的选择`／`给她不属于她`（`app/src`＋`app/data`）⇒ **0 命中**；代码只有 `WallCategory = '世界法则级' \| '其它'`（`dimension-wall.ts:24`），且注释 `:23`／`host.ts:93–94` 明写「**由调用方声明**（团队构造）」⇒ 五类判据**未进代码** | 未见 |
| §9.7 乙 给她的那封＝`percept_denied`，**只一句**、不含被拒内容（L835–851） | **仅类型声明**：`harness/src/types/wiring.ts:80`（`ScalarName` 成员）、`:110`（「落点:注入(内容)」）、`:218`；`app/src` **0 命中** ⇒ 「内容不对称」（用户知详情／她只知有东西被挡，L847–851）**无从机检** | 未见 |
| §9.7 丙 代价走**已有通路**（关系信号模糊→依恋焦虑↑／愉悦性负＋重要性高→恐惧↑／长期→窗口慢漂移）（L879–883） | 前两行走评价（评价层已有）；**第三行 `窗口统计` 在 `app/src` 0 命中**（`win_*` 五量 0 命中，见 `design-code-affection-a.md`）⇒ 「长期如此」这条**无累积结构** | 部分 |

## 待处置清单（文件＋行号，**只挂账不修**）

1. `app/src/core/world/world.ts:56–65` —— **`tick` 在决定天气**，与资产 `世界系统.md:327–335`／表行 `:425`「tick 只刷缓存，不决定任何事」**语义相反**（前者是**决定者**，后者是**缓存刷新者**）。需所有者裁决：`WorldTick.weather` 是「当场抽出的决定值」还是「按 k 重算得到的缓存」。
2. `app/src/core/world/weather.ts:19` ＋ `app/src/core/world/world.ts:57` —— 转移式 `段天气(k) = 加权抽取(PRNG(种子,k,"wx"), 段天气(k-1))`（资产 `:412`）**缺 `k-1` 形参、缺转移矩阵**（宽模式 `马尔可夫／markov／转移／transition` ⇒ `app/src`＋`app/data` 0 命中）。与 `design-code-pending.md` `pc:L32`（#62）同源，本条为增量确认。
3. `app/src/core/world/prng.ts:35–51` —— **无「(种子, k, 域)」子流派生**；段时长式（资产 `:411`，域 `"dur"`）与天气域 `"wx"` 都无处挂。建议口径：`seedToState`（`:11`）可作 `(seed‖k‖域)` 的哈希原语，但**本片只登记，不建议改法**。
4. `app/selfcheck/fixtures/world-window.json:10–14` ＋ `app/src/core/world/weather.ts:7–9` —— **七种天气静态概率（资产 `:454–460`）在盘上不存在**；夹具只有三名（晴5/阴3/雨2）且自标「测试输入·非产品数值」。与 `pb:L14`／`pa:L21` 方向一致，本条补上**精确出处行**。注意与 `世界标签库.md` 的 `climate` 四组权重（`team/spec-world-presets.md:108–109`：海洋性 25/25/20/18/0/7/5 等）**不是同一张表**，需所有者裁决**以谁为准**（本片不裁）。
5. `app/src/types/world.ts:15–21` —— 锚点被当**不透明值**（只解析 `seed`）；资产 `:423` 的「一行锚点 `(k₀, h₀, w₀)`」与 `:424`「重建最多几十次迭代」**都没有解析与重建入口**。这是 ④ 的执行前提：不解析锚点则「按 k 重算」不可达。
6. `app/src/types/world.ts:36–41` —— `WorldState` 四类中**时段／潮汐／月相全缺**，`events` **无 `world_seq`** ⇒ 资产 §2.3（`:106`）、§2.6（`:241–249`）、§6.2（`:522–531`）、§7.1（`:563–572`）四处**同时**无落点。与 `stimulus-b:L16／L18` 同源；本条把四处**并成一条**（同一字段缺失的四个表现）。
7. `app/src/core/perception/perceive.ts:36–44` —— 产出**三项**（资产 `:107` 要**五项**，其中第四、五项都属「注意到的变化」）；`percept_denied` 仅 `harness/src/types/wiring.ts:80,110` 类型成员。`cache_attention` 同理（仅 `phase-order.ts:11,41,58` 字符串）。三者**并成一条**：感知层的**输入两侧都只有名字**。
8. `app/src/core/world/world.ts:11,61` vs `世界系统.md:512–514` —— 资产 §6.1 要求「真实时间戳／真实日期／默认 UTC+8」，代码硬约束「**零真实时钟**、不读 `Date.now`」。**这不是实现缺失，是口径冲突**（资产的 B10 标注 `:65` 只取代了「状态推进语义」，**未处理 §6.1**）⇒ 建议把 §6.1 与 `design-gaps.md` L172 的裁定一并回查。
9. `app/reports/design-code-pending.md` 建议增列本片新条：`ws:L327–335＋L425`（tick 只刷缓存 ↔ 代码在决定）、`ws:L411–412`（段长/转移式，含 `prng` 无域派生）、`ws:L452–460`（七种天气静态概率，盘上不存在）、`ws:L480–500`（7×8＝56 组合，两半皆缺）、`ws:L762–774`（上帝行为五类未见）、`ws:L835–851`（`percept_denied` 仅类型声明）、`ws:L512–518`（零真实时钟 ↔ 与现实同步，**冲突**）。
