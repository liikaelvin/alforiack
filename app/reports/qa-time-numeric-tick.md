# 查档：β／θ 能不能算出来 ＋ tick 与刷新机制现状（qa-time）

**性质**：**只查不改**——本件未改任何既有文件，唯一新增＝本文件＋`_tmp/qa-time/**`（证据留痕 `scan-tick.txt` §A–§E 逐文件计数／§F 正样本／§G 负对照、`positive-negative-control.txt`）。
**口径**：每条给「**文件＋行号＋原样句**」；分三栏＝**证据等级**（资产/契约原文 ＞ 代码实读 ＞ 团队构造）／**与既有结论的关系**（`采纳`／`升华`〔附改造理由〕／`纠错`／`自有`）／**落点**（进哪节、改什么、为什么）。**铁律**：外部文献**不当判据**；**拿不准入「待所有者审」**，不猜；**未整份读 >32K 件**（grep＋按段读）；本单无外部文献引用。
**锚（当场算）**：`team/dsh/numeric-derivability-20261015.md`＝`06f22cc86fe8e52e…`；`app/data/approved-values-stage3.json`＝`3b264fcbe6ae8fe8…`。

---

## §1 · β／θ 可推性（逐项三态）

| 量 | 源头式子／约束式（行号＋原句） | 现行值（`.json` 行号＋值＋批准痕） | 三态 | 关系（＋改造理由） | 建议改哪侧 |
|---|---|---|---|---|---|
| **β_emo／β_aff 方向** | **有式子、有方向**：`派生量与动力学` **L608**「g(d) = 1 / (1 + β·d)」；**L615／L616**「情绪 \| **小** \| 情绪摆得开——她可以一下子很高兴」「感情 \| **大** \| 关系推不动——数周才会动一格」；**L618**「`β_emo` 小,`β_aff` 大」；`参数清单` **L241／L242**「\| 47 \| **位移刚度 `β_emo`** \| 情绪层 \| 框架 \| ⚠️ \|」／「\| 48 \| **位移刚度 `β_aff`** \| 感情层,应远大于情绪 \| 框架 \| ⚠️ \|」 | **L260–269** `inertia.beta_emo`＝**0.5**（`"unit":"每轮"`，`"approvalRef":"L-51"`）／**L272–281** `inertia.beta_aff`＝**0.2**（同，`"note":"同上;感情比情绪更慢"`） | **不可推**（无界值可推） | **纠错**：`numeric-derivability` §1 量 1a 判「文档给方向但不可推（界值取不到）」——采此判；但**该件 §2.3 的「量程比 ≥2 ⇒ β_aff ≤ 0.5」是团队构造**（该件 L14 自标）⇒ **不得当判据** | **改数值侧**：现「0.5／0.2」**方向与 L615–L618 相反**；但两值带 **L-51** 痕（`team/theory-ledger.md` **L1549**「## L-51 批准记录…**获批准**」／**L1554**「**这些数值可作为初值进入实现，仅表示「可以先跑起来」**」）⇒ **须所有者先撤／重走 L-51** |
| **β_emo／β_aff 量级（倍数）** | **无约束式**：资产侧仅方向句（上格三处）＋`量化层设计` **L79**「分 `β_emo`(小)/ `β_aff`(大)`」 | 同左 | **不可推**（只有方向） | **采纳**：同 `numeric-derivability` §1 量 1c「确未载」；本单按其 §1d 口径重扫**未命中新条目** | **无侧可改**：`β` 的**量纲**未载（`参数清单` **L240／L241** 只给类与方向）⇒ **入待审 §1b-1** |
| **θ 基准值** | **只有拍值、没有式子**：`参数清单` **L216**「\| 34 \| **冲击阈值 `θ`** \| 默认 0.9 \| 框架 \| ✅ \|」；`量化层设计` **L81**「某维 ≥ θ 才触发冲击(**默认 0.9**)」；`派生量与动力学` **L643**「\| 情绪要**多高**才触发 \| 阈值 `θ` = 0.9 \| ✅ 已定 \|」 | **L104–113** `impact.theta`＝`{ "base": 0.6, "min": 0.35 }`（`"approvalRef":"L-51"`，`"note":"θ_min 必须存在;下移的具体形状文档未载"`） | **不可推**（两份口径亦不一致） | **纠错**：`app/reports/design-code-dynamics-derivation.md` **L43／L55／L62** 已记「资产 L643 写 0.9 而在册点值 0.6」并「待所有者裁」——**本单复现该冲突，判其成立** | **两侧都过不了**：`.json:111` 的 0.6 **无出处**（源＝`team/values-proposal-stage3.md` **L52**「**②（界）＋③（数）**｜数值与下限值**均无出处**」）；L-51 效力仅「可先跑起来」⇒ **入待审 §1b-2** |
| **θ 随状态下移的形状** | **只有方向、没有式**：`派生量与动力学` **L662／L665**「\| **依恋焦虑高** \| **下移** \|」「\| **依恋回避高** \| **上移** \|」；**L725**「离散:  冲击(θ 被焦虑调制,C 封顶)」；系数本身标未定：`参数清单` **L219／L220**「\| 37 \| 焦虑对阈值的调制系数 \| 下移多少 \| 框架 \| ⚠️ \|」「\| 38 \| 回避对阈值的调制系数 \| 上移多少 \| 框架 \| ⚠️ \|」 | `min: 0.35` 在册（同 L111）；**下移函数式**：`app/src/core/numeric/undetermined.ts` **L111／L196** `impact.theta_shift_shape`（**形状未载**，由调用方注入） | **不可推**（源头只说「已定」） | **采纳并补理由**：`app/reports/design-code-affection-b.md` **L22** 已记「「回避→上移」这一半在代码里 0 命中」；**本件补**：源头无式 ⇒ **不是实现漏工** | **改源头侧（补式）**：① 补 #37／#38 调制式；② 补 `θ_min` 数值出处——`派生量与动力学` **L698** 只写「**它必须存在**」 |

**§1b · 入「待所有者审」（不裁、不猜）**：**①** β 的**量纲**＝无量纲刚度还是带档位量纲的系数？（源头未载，同 `numeric-derivability` §2.3 末句；**不答此问，β 永远只能拍**；落点＝`参数清单` §七 L240–L242 补口径）**②** θ 基准以哪份为准＝资产 0.9（`参数清单` L216／`派生量与动力学` L643）vs 在册 0.6／0.35（`.json` L111）——**两值都无推导式** **③** β 方向冲突的处置＝改资产文案（`派生量与动力学` L615–L618）还是重走 **L-51**？（触批准痕 ⇒ **只能所有者定**）

---

## §2 · tick：源头哪写了、代码哪真用

### 2.1 源头（现行资产根目录 `*.md`，**排除** `_备份/`／`归档/`／`team/`）

| 件 | 行号 | 原样句（节选） |
|---|---|---|
| `刺激与接口.md` | **L1012／L1117／L1180／L1189／L1212** | 「## 5.13 时基:步 / 轮 / tick(**已定**)」／「\| **tick** \| 真实时间单位 \| 世界、**衰减**、日记、记忆遗忘 \|」／「\| 世界 / 衰减 / 日记 / 记忆遗忘 \| **tick** \|」／「**在裁定之前,凡是"每轮/每 tick"的说法都不适用于管理员层。**」／「\| tick:按 Δt 计算的连续演化 \| —— \|」 |
| `世界系统.md` | **L63／L65／L313／L327／L425／L642** | 「\| **更新**(上游·写入) \| **自己**;以及**次元壁交互**(§3.2) \| 每小时(**tick**,见 §5.13) \| **零 token** \|」／L65 追加标注「**缓存刷新契约(`tick ＝ 1 小时`)保留**」／「## 3.1 主动更新:每小时一次(tick)」／「### tick 是缓存刷新,不是状态推进」／「\| 每小时 tick \| **只刷新缓存,不决定任何事** \|」／「每小时 tick 只做一件事：把当前结果写进缓存（可省）」 |
| `记忆系统.md` | **L139／L580／L641–L642** | 「**遗忘 / 巩固 / 成长值重算:tick**(按真实时间戳,不依赖轮次)」／「成长值 ⚙ 派生  重算:tick」／「**重算可以挂在 tick 上**」 |
| `日记系统.md` | **L30／L85** | 「**时基** \| **tick** —— **等距真实时间**,每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)」／「"每 24 小时"是 tick 上的一个周期」 |
| `三部分架构.md` | **L437／L450／L757–L766** | 「**时基是 tick**」／「\| **进**(写入) \| 时钟(**tick**) \|」／「## 它挂在哪个时基上:**步 / 轮 / tick 三个都不挂**」 |
| 其余 18 件 | — | `错题本`14 ／ `理论总纲`4 ／ `感情更新机制`4 ／ `项目现状`3 ／ `人格分类`3 ／ `蓝安安-…起源`2 ／ `功能模块`2 ／ `修订档案`L49／L61 ／ `人格原型库`2 ／ `人格分类学调研`2 ／ `参数清单`L327 ／ `变量定义`／`变量关系表`／`定义层`／`团队`／`文档索引`／`施工决策`／`术语表`／`模块审计待处置`／`派生量与动力学` 各 1 |

**源头计数**：含 `tick` 的件 **25 件 / 合计 93 行**（逐件逐行见 `_tmp/qa-time/scan-tick.txt` §D）。

### 2.2 代码（真用 tick 的地方）

- **类型与契约**：`app/src/types/time.ts` **L54**＝`export type TimeBaseKind = 'step' | 'turn' | 'tick';`；`app/src/core/world/world.ts` **L19–L20**＝`/** **tick 时长(秒)**:1 小时 —— **已载契约**(spec §8.1),非测试输入、非发明。 */` / `export const TICK_SECONDS = 3600;`。
- **世界时间累加**：`world.ts` **L11／L64**＝「**零真实时钟**:时间从锚点/夹具给定的初始时刻起,按 tick 累加(不读 `Date.now`)」／`atEpochSeconds: inputs.initialEpochSeconds + (index + 1) * TICK_SECONDS`；`app/src/core/perception/perceive.ts`＝`perceiveTick`（tick 为入参；11 处）。
- **数值层（衰减/回归）**：`app/src/core/numeric/decay.ts` **L26／L40／L44**＝`readonly ticks: number;`／`decayIterate(deviation, rate, ticks, variant)`／`for (let i = 0; i < ticks; i += 1)`；`regression.ts` **L7**＝「逐 tick 迭代:`x_{n+1} = x_n + (base − x_n)·k`」。
- **编译登记**：`app/src/core/compile/param-ranges-derived.ts` **L62／L71／L227**＝「Δt 取 1 h（tick＝1 小时）」／`'1/小时（＝1/tick）'`／`'tick（1 tick＝1 小时）'`。
- **宿主契约**：`harness/src/types/wiring.ts` **L205／L411／L557／L578／L745**＝`tick: never;`（管理员层）／`tick: 'turn' | 'tick'`／`DiarySchedule … tick: 'tick'`／`export type Tick = 'tick' | 'step' | 'turn';`。
- **其余（逐文件计数）**：`app/src/types/world.ts`12、`app/src/cli/world.ts`6、`app/src/core/time.ts` L86、`app/src/core/phase.ts` L5、`app/src/core/numeric/undetermined.ts`1、`app/src/core/plugin/host.ts`1、`app/src/types/memory.ts`1、`app/src/core/world/prng.ts`1、`app/src/core/world/index.ts`1、`app/src/core/perception/index.ts`1。

**代码计数（当场复算）**：`app/src/**/*.ts` **115 行 / 16 文件**；`harness/src` **22 行 / 1 文件**；`app/data`＋`app/selfcheck` **56 行 / 10 文件**（`check-stage3.mjs`22、`numeric-landing-20261015.json`11、`check-stage4.mjs`8、`fixtures/stage3-check-inputs.json`5、其余 6 文件 10 行）；**代码侧合计 193 行**。`app/verify/.task139-build/**`＝生成物，单列于 §5·D14。

**注**：`世界系统.md` **L426** 已有**所有者当日口径行**：「> **（所有者裁决 2026-10-15：**tick 概念待删**；刷新机制待定论。）**」——**本单只登记，不落手**。

---

## §3 · 时间来源（逐处行号）＋ 与「与真实同步」的冲突

| # | 来源／事实：文件＋行号＋原样句 | 与「与真实同步」的关系 |
|---|---|---|
| 1 | **真实钟**：`harness/src/adapters/system-clock.ts` **L20**：`return { __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) };` ／ `app/src/cli/turn-local.ts` **L141**：`const nowSeconds = Math.floor(Date.now() / 1000);` | **同步**（唯二读真实时间处） |
| 2 | **夹具钟（定格）**：`app/src/adapters/fixed-clock.ts` **L6／L23**：「★ **不读真实时间**(R4:零 `setTimeout`/`setInterval`/`Date.now`/`performance.now`/`hrtime`)」／`createFixedClock(epochSeconds)` | 不冲突（假实现）；**但证明 core 侧时间全靠注入** |
| 3 | **core 只见 `elapsed`＋`Δt` 唯一入口**：`app/src/core/state.ts` **L22／L45**：「`elapsed` 是**显式输入**(B4)」／「时间输入**只有** `elapsed` 一个 —— 没有轮数、没有次数、没有真实时钟」；`app/src/core/time.ts` **L60**：`static between(from, to) { return new DeltaT(to.epochSeconds - from.epochSeconds); }`（L86–L95 明写「**没有**第二个入口」） | 口径正确：core 不自造时钟 |
| 4 | **⚠️ 世界＝锚点累加**：`app/src/core/world/world.ts` **L11／L64**：「**零真实时钟**:时间从锚点/夹具给定的初始时刻起,按 tick 累加」／`initialEpochSeconds + (index + 1) * TICK_SECONDS` | **冲突①**：世界时刻是**累加推出来的**，非真实钟——离线几天再回来**不会自己走到现在** |
| 5 | **⚠️ 衰减／回归＝tick 计数**：`app/src/core/numeric/decay.ts` **L20–L26／L40**：`DecayInputs` 的量是 `ticks: number`，`decayIterate(..., ticks, ...)`；`regression.ts` **L7**：「逐 tick 迭代」 | **冲突②／③**：源头 `刺激与接口` **L1123** 要「`d·r`,按 **Δt** 连续退…秒 – 小时」、`感情更新机制` **L18**「**漂移:按 `Δt`**(自上次更新以来的真实时间——**不是"每 N 轮或每 4 小时"**,那条写法**已废**)」 |
| 6 | **超时＝绝对截止时刻**：`app/src/ports/llm.ts` **L41**：「**超时**:由 `request.deadline` 表达(裁决三)。**适配器到点 reject**,core 不碰定时器」；`model-remote.ts` **L52**：`if (config.nowMilliseconds() >= deadlineMs)` | **同步**（注入 `nowMilliseconds`；`turn-local.ts` **L175** 给 `() => Date.now()`） |
| 7 | **日记按日切分**：`app/src/core/diary/library.ts` **L26–L27**：`dayKey(epochSeconds, offsetHours)`；`new Date((epochSeconds + offsetHours * 3600) * 1000)` | 取决于上游时刻；时区口径自标「**未载 · 待回查**」（L14／L20） |

**冲突 3 处**：`world.ts` L11／L64 ⟂ 同步；`decay.ts` L20–L26 ⟂ `刺激与接口` L1123；`regression.ts` L7 ⟂ `感情更新机制` L18。**均在「时间源／量纲」层 ⇒ 本单只登记。**

---

## §4 · 刷新机制清单（在哪｜多久／何时｜谁定义｜是否已有定论）

**格式**：`机制｜在哪(行号)｜触发｜谁定义｜定论`。**「无定论 · 待问所有者」＝4 条**(7／8／9／1 的缓存过期判据)；口径冲突 1 条(3)；未接线 1 条(5 的 `scheduleAt`、6 重读刷新)。

1. **世界缓存刷新**｜`世界系统.md` **L327／L425／L642**（＋**L426 所有者口径行**）；`app/src/ports/store.ts` **L33–L34** `readCache()/writeCache()` **只有声明**｜每小时｜资产＋台账 **T-117**｜**有定论·部分**：语义已裁（`team/theory-ledger.md` **L4819–L4822** T-279「**语义取代、契约保留**」），**但「缓存多久算过期」无定论**。
2. **`tick ＝ 1 小时` 契约**｜`app/src/core/world/world.ts` **L20**｜—｜**T-117**；`team/spec-stage5.md` **L4**「**已载契约**」｜**有定论**（T-279 明写「契约保留」）。
3. **情绪衰减（连续退）**｜`decay.ts` **L40–L44**；`.json` **L128–L135**（十维，`"unit":"1/单位时间(秒–小时量级)"`）｜源头按 Δt／代码按 tick｜资产＋团队拍值｜**有定论·口径冲突**（§3 冲突②）。
4. **记忆激活值衰减**｜`app/src/core/memory/activation.ts` **L39–L56**｜每次调用按 `atEpochSeconds` 重算｜资产（`记忆系统` L252–L258）｜**有定论**。
5. **日记 24h 触发／重读刷新**｜`app/src/core/diary/library.ts` **L60** `trigger24h()`；`app/src/ports/scheduler.ts` **L51** `scheduleAt`；`日记系统.md` **L29／L292／L304**｜每 24h（墙上时刻默认凌晨 4 点）／重读时｜资产（`日记系统` L30／L74–L76）｜**契约有定论／生产侧无定论**：`scheduleAt` 全库**无调用点**，端口自标「**团队裁定 · 文档未载**」（L29–L37，缺口 **G-002**）；重读刷新**未接线**。
6. **睡眠巩固**｜`记忆系统.md` **L381–L387**「**长时间未互动后再次唤醒**时,执行一次」｜唤醒时｜资产｜**无定论·待问所有者**（「长时间」＝多久未载）。
7. **巩固级别检查（升格）**｜`记忆系统.md` **L510**「└─ 巩固检查：高情感强度 / 高频检索的记忆升格」｜未给节拍｜资产｜**无定论·待问所有者**。
8. **成长值重算**｜`记忆系统.md` **L580／L641–L642**；`param-ranges-derived.ts` **L224–L229** `mem_growth_recalc_period`＝**1–24 tick**｜「**可以**挂在 tick 上」｜团队构造（区间）｜**无定论·待问所有者**（源头只说「可以」、**未说必须**）。
9. **模型超时／降级／取消**｜`app/src/ports/llm.ts` **L11／L17／L41**；`model-remote.ts` **L9／L52／L61／L78**；`model-local-endpoint.ts` **L49–L51**；`scheduler.ts` **L20／L51** `type Cancel = () => void;`｜到绝对截止时刻／注册时｜团队裁定（`施工决策` §十四）｜**部分定论**：「core 定策略、适配器执行」已裁；**「在途超时」待裁**（`model-remote.ts` L9）。
10. **清理式回滚（插件装载失败）**｜`team/spec-plugin-runtime.md` **L30／L112**；`app/src/core/plugin/host.ts` **L134–L145**｜装载失败时｜团队裁定（Q-008／T-204）｜**有定论**（`transforms.delete`）。
11. **世界状态重算（纯函数重建）**｜`世界系统.md` **L329–L335**；`world.ts` **L70**｜随时（无节拍）｜资产＋T-279｜**有定论**（同输入 ⇒ 逐字节同产出）。

---

## §5 · 「删除 tick 要动的文件清单」（**不执行**，只列）

- **A 契约与类型**：①`app/src/types/time.ts` **L50／L54／L64–L68**（三刻度→两刻度）②`harness/src/types/wiring.ts` **L205／L301／L348／L411／L448／L505／L554／L557／L578／L634／L690／L729／L737–L745**（`Tick` 与各 `tick:` 字段）③`app/src/core/phase.ts` **L4–L5** ④`app/src/core/time.ts` **L86**。
- **B 数值与时间源**（删 tick 必须同时定「时间从哪来」，否则衰减无量纲）：⑤`world.ts` **L7／L11／L19–L20／L52／L64** ⑥`app/src/types/world.ts`（12 处）⑦`perceive.ts`（11 处）⑧`decay.ts` **L20–L26／L37–L44／L55–L57／L71／L80／L87–L128／L144–L149** ⑨`regression.ts` **L7** ⑩`undetermined.ts`（1 处）。
- **C 编译·数据·CLI·自检·生成物**：⑪`param-ranges-derived.ts` **L62／L71／L131／L143／L155／L167／L179／L224–L229** ⑫`app/data/numeric-landing-20261015.json`（11 处）⑬`app/src/cli/world.ts` **L31／L124–L127／L138／L147** ⑭`app/selfcheck/`（`check-stage3.mjs`22、`check-stage4.mjs`8、`check-stage6.mjs`3、`check-stage3b.mjs`3、`fixtures/stage3-check-inputs.json`5、`fixtures/world-window.json`1、`fixtures/stage3b-check-inputs.json`1、`tolerance.mjs`1、`check-world-weather.mjs`1）＋`app/verify/check-b5-b6.mjs`5／`check-static.mjs`3 ⑮**生成物**（重跑即消，勿手改）：`app/verify/.task139-build/**`、`app/verify/out/*.json`。
- **D 源头资产**（按 **T-008**／T-279 口径**资产正文我们不落手**，只登记）：⑯§2.1 所列 **25 件 / 93 行**（其中 `世界系统.md` **L426** 已有**所有者当日口径行**）。**合计：代码侧 15 项 193 行 ＋ 资产 25 件 93 行；本单一律不执行。**

---

## §6 · 边界与声明

- **未改任何既有文件**；唯一新增＝本件＋`_tmp/qa-time/**`。**未做**：不落点值、不取中点、不发明第四态、**不替所有者裁任何一条**。**⑥ 世界观（管理员＝撒旦）不在本单写域**：已由 `team/theory-ledger.md` **L6693**「## T-361 世界观裁定入账：管理员＝撒旦（**堕落的用户，非权限层**）＋ 新建记录件 `team/dsh/worldview-rulings-20261015.md`」处理，本单**不重复、不覆盖**。
- **检索**：`grep -rn` 全文（非采样、非 heads）；**排除** `_备份/**`、`归档/**`、`.pnpm-store/**`、`app/verify/.task139-build/**`。**正样本**：`grep -c "tick" 刺激与接口.md` ⇒ `16`、`世界系统.md` ⇒ `10`（已知确载件命中成功）。**负对照**：`grep -c "zzz_no_such_term_xyz" 刺激与接口.md` ⇒ `0`（exit 1）。
