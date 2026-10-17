# 重建蓝图：空闲静默 ＋ 被触发则更新（事件驱动）

**性质**：只设计不写码；**未改任何既有文件**，唯一新增＝本件＋`_tmp/rebuild-blueprint/**`。每条给「**文件 L行号 原样句**」；拿不准入 §8。**实施前须所有者过目。**
**锚（当场算）**：`app/reports/qa-time-numeric-tick.md`＝`e803f83376f7f9cd…`｜`app/reports/qa-time-verify.md`＝`43da01305c335b07…`｜`app/data/approved-values-stage3.json`＝`298645444583e2cc…`｜`app/src/core/numeric/dynamics.ts`＝`2cdf9073fe18732e…`（全文见 `_tmp/rebuild-blueprint/anchors.txt`）。

## §1 静默的定义（口径＝「两零一单」，三条均可机检）

**静默 ＝ 无事件期间不计算、不写盘、不轮询**；只维护 **(a) 不可变锚点** `lastAppliedAnchor`（真实 epoch 秒，只增）——依据 `术语表.md` L353「每小时 tick 退化成缓存刷新;**离线期间可以由锚点精确重放。**」；**(b) append-only 事件日志**——`grep -rn "事件日志\|eventLog\|appendEvent"` 全库 ⇒ **0 命中** ⇒ **本件新定义**。机检 ①**零定时器零轮询**：`app/src/core/**` **剔注释后** `Date.now|setTimeout|setInterval|performance.now` 命中＝0（剔注释口径同 `app/verify/check-b5-b6.mjs` L64 `const S = new Map(files.map((f) => [f, stripComments(readFileSync(f, 'utf8'))]));`）；**未剔注释时恰 2 处命中且都是注释行**：`app/src/core/time.ts` L8「也**没有任何真实定时器**(`setTimeout`/`Date.now` 在这里一次都不出现)。」／`app/src/core/world/world.ts` L11「**零真实时钟**:…(不读 `Date.now`)」——两处**自证**零定时器（团队既有口径 `app/selfcheck/check-time-contract.mjs` L7–L8「**零真实定时器、零轮次计数**」）。
机检 ②**真实钟只在事件入口读一次**：`harness/src/adapters/system-clock.ts` L20 `epochSeconds: Math.floor(Date.now() / 1000)`／`app/src/cli/turn-local.ts` L141 `const nowSeconds = Math.floor(Date.now() / 1000);`（全库唯二读钟处）；③**静默期写盘＝0**：`app/src/ports/store.ts` L33–L34 `readCache(): Promise<unknown>;`／`writeCache(value: unknown): Promise<void>;` **只有声明**、调用点 0（`qa-time-verify.md` §3 复跑：`grep` exit 1）⇒ 重建只需**不接**这两口。

## §2 触发器清单（**5 类**；注：**不存在第 3 类自走定时器**——到点只在与事件同时到达时结算，否则违反 §1 机检 ①）

| # | 事件 | 触发后算哪些量 | 写盘 | 出处（文件 L行号 原样句） |
|---|---|---|---|---|
| 1 | **对话轮次**（一次交互断面） | Δt 推进（衰减／回归）→ θ 判定 → 冲击落值（β 惯性＋§6 上限）→ 七条写回 | **写**（一次原子落盘） | `刺激与接口.md` L894「**写**:见 §5.12 —— **七条写回路径**。」 |
| 2 | **次元壁／外部交互** | 同 1，另加世界四项重算 | **写** | `世界系统.md` L63「\| **更新**(上游·写入) \| **自己**;以及**次元壁交互**(§3.2) \| 每小时(**tick**,见 §5.13) \| **零 token** \|」 |
| 3 | **真实墙上时刻到点**（日切／巩固窗口） | **只补算已跨过的边界，各结算一次** | 仅当同轮有事件 | `日记系统.md` L30「\| **时基** \| **tick** —— **等距真实时间**,每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ 离线补写 \|」 |
| 4 | **人手动**（管理员路径） | 只跑该动作需要的量，**不触发全量重算** | 由该写入口定 | `刺激与接口.md` L1189「> > **在裁定之前,凡是"每轮/每 tick"的说法都不适用于管理员层。**」 |
| 5 | **唤醒／会话恢复**（离线后首个事件） | 先按 ② 补算 Δt，再跑睡眠巩固一次 | **写** | `记忆系统.md` L382／L383「## 6.4 睡眠巩固模拟」／「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」。」 |

## §3 更新顺序（事件到达 → 重算 → 落盘 → 回静默）

1. **事件到达**，入口读真实 epoch 秒**一次**（§1 机检 ②）。
2. **Δt ＝ now − `lastAppliedAnchor`**，唯一入口 `app/src/core/time.ts` L60 `static between(from: Timestamp, to: Timestamp): DeltaT { return new DeltaT(to.epochSeconds - from.epochSeconds); }`（L84–L92「这里**没有**第二个入口」）。
3. **按 Δt 推进连续通道**：衰减／回归由「数 tick」改为「按 Δt 求值」（`刺激与接口.md` L1123「`d·r`,按 **Δt** 连续退」；`感情更新机制.md` L18「**漂移:按 `Δt`**…**不是"每 N 轮或每 4 小时"**,那条写法**已废**」）。
4. **触发判定**：`θ` 按焦虑／回避调制后 clamp 到 `[θ_min, θ_base]`（`dynamics.ts` L109–L124 `thresholdUnderAnxiety`；L127 `isImpact(intensity, threshold) { return intensity >= threshold; }`）。
5. **冲击落值**：软＝`g(d)`（`dynamics.ts` L35–L37 `return 1 / (1 + beta * displacement);`）；硬＝§6 幅度上限 `C`；档数＝`IMPACT_MAX_STEPS = 3`（L29）。
6. **结算到点边界**：Δt 跨过的日切／巩固窗口**各一次**（§2-3；§5 第 5／6／7 条）。
7. **落盘一次**（原子），走既有写回路径，**不新增写入口**（§8-⑦ 口径冲突已登记）；**锚点推进** `lastAppliedAnchor ← now`（不可变、只增）→ **回静默**（§1）。

## §4 tick 处置表（**19 处**；代码／生成物侧，逐处给处置与理由）

**依据**：`qa-time-numeric-tick.md` §5（15 项）＋`qa-time-verify.md` §6A（核验另查出**漏 4 处**）。同族合并书写，逐处仍单列行号。
1. `app/src/types/time.ts` L54 `export type TimeBaseKind = 'step' | 'turn' | 'tick';` → **删**（三刻度→两刻度）；tick 非独立现实时间刻度。
2. `harness/src/types/wiring.ts` L205／L411／L557／L578／L745（`tick: never;` 等） → **删**；宿主契约里无处可挂（L205 本就 `never`）。
3. `app/src/core/phase.ts` L4–L5 → **删**；相位不参与时基（`app/verify/check-b5-b6.mjs` L108 已排除）。4. `app/src/core/time.ts` L86 → **改写（仅注释／刻度名）**；换算入口本身必须留（L60＋§3-2）。
5. `app/src/core/world/world.ts` L11／L19–L20／L52／L64 → **改写**为「锚点＋真实 Δt」；L11 自标「**零真实时钟**:时间从锚点/夹具给定的初始时刻起,按 tick 累加(不读 `Date.now`)」⟂ 所有者「与现实同步」。
6. `app/src/types/world.ts`（12 处） → **改写**；字段语义 ticks→Δt。7. `app/src/core/perception/perceive.ts`（11 处，`perceiveTick`） → **改写**；改名，入参 Δt。
8. `app/src/core/numeric/decay.ts` L20–L26／L40 `readonly ticks: number;` → **改写**为按 Δt 连续式；源头 L1123 要「按 **Δt** 连续退」。
9. `app/src/core/numeric/regression.ts` L7 `逐 tick 迭代` → **改写**；`感情更新机制.md` L18「那条写法**已废**」。10. `app/src/core/numeric/undetermined.ts`（1 处） → **改写**；未定项键名。
11. `app/src/core/compile/param-ranges-derived.ts` L62／L71／L227（`'1/小时（＝1/tick）'`） → **改写**；速率量纲必须与 Δt 同源。12. `app/data/numeric-landing-20261015.json`（11 处） → **改写**；随 11 重生成。
13. `app/src/cli/world.ts` L31／L124–L127／L138／L147 → **改写**；窗口入参改真实时刻区间。
14. `app/selfcheck/**`（`check-stage3` 21／`check-stage4` 14／`check-stage3b` 4／`check-stage6` 3／`fixtures/*`／`tolerance.mjs`／`check-world-weather.mjs`） → **改写**；断言从 tick 序列改 Δt 序列（详见 §7）。
15. `app/verify/.task139-build/**`、`app/verify/out/*.json` → **删**；生成物，重跑即消，勿手改。
16. **(漏项 1)** `app/dist/**`＝148 行／25 件 → **删**；`check-dist-sync.mjs` L7「**删除源码后 `dist` 会留下孤儿产物**」。17. **(漏项 2)** `harness/dist/types/wiring.d.ts`＝22 行 → **删**；同 16（`harness/src` 的产物）。
18. **(漏项 3)** `app/verify/check-values-proposal-r2.mjs` L91／`app/verify/check-values-proposal-r2-incr.mjs` L56（`['§一 正性维', '刺激与接口 §5.13 tick 注', false]`） → **改写**；引文锚点随 §5.13 更新。19. **(漏项 4)** `app/verify/out/task58-nc/nc-b-c1-available.md`＝4 行 → **改写／重跑覆盖**；负控留痕。
**资产侧另计**：25 件／93 行 → **保留、不落手**（T-008／T-279；`世界系统.md` L426 已有所有者裁决行）。
> **2026-10-16 所有者指正：取消「保留、不落手」档**（原句「啥叫只看不做」）⇒ 该档拆为**三分类**：**已实现**／**待实现（带触发条件）**／**废弃**。上行为**旧记法原样保留**（一字未改），**本行起新记法生效**；定义与抽例见 `app/reports/fix-nolanding-classification.md`。
> **口径**：25 件／93 行**逐条归类未在本件展开**（本单只抽 5 例，见上件 §二）；余下条目**待逐件归类**，未归类前**一律不得写成「保留、不落手」**。

## §5 刷新机制定论表（**14 条**，逐条给一个定论）

| # | 机制（出处） | 原节拍 | **定论** | 依据 |
|---|---|---|---|---|
| 1 | 世界缓存刷新（`世界系统.md` L327／L425／L642；`ports/store.ts` L33–L34 只有声明） | 每小时 | **删节拍**；「多久算过期」→ **不设过期**，缓存＝上次结算的纯函数快照 | `世界系统.md` L335–L335「**任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。**」 |
| 2 | `tick ＝ 1 小时` 契约（`app/src/core/world/world.ts` L20） | — | **删** | 所有者 2026-10-15「tick 的概念应该被删掉了」取代 T-279「契约保留」 |
| 3 | 情绪衰减（`decay.ts` L40–L44；`app/data/approved-values-stage3.json` L128–L135 单位「1/单位时间(秒–小时量级)」） | 按 tick | **定＝按 Δt** | `刺激与接口.md` L1130＋`感情更新机制.md` L18 |
| 4 | 记忆激活值衰减（`app/src/core/memory/activation.ts` L39–L56，按 `atEpochSeconds` 重算） | 每次调用 | **保留** | 已是事件驱动，唯一合规样本 |
| 5 | 日记 24h 触发／重读刷新（`diary/library.ts` L60 `trigger24h()`；`ports/scheduler.ts` L51 `scheduleAt` 调用点 0） | 墙上时刻／重读 | **改写**：删 `scheduleAt` 定时器，改「事件到达时补算跨过的日切」 | `日记系统.md` L30「+ **离线补写**」原文即补算语义 |
| 6 | 睡眠巩固（`记忆系统.md` L381–L387） | 唤醒时 | **触发保留**；「长时间」阈值 **未定** | L383 只写「**长时间未互动后再次唤醒**」（§8-⑤） |
| 7 | 巩固级别检查（`记忆系统.md` L511「└─ 巩固检查：高情感强度 / 高频检索的记忆升格」） | 未给节拍 | **拍定**：并入睡眠巩固同一事件 | 不新增节拍／不新增写入口 |
| 8 | 成长值重算（`记忆系统.md` L580／L641–L642；`param-ranges-derived.ts` L224–L229 `1–24 tick`） | 「**可以**挂在 tick 上」 | **拍定**：随巩固同事件结算；`1–24 tick` 区间作废（随 §4-11 重生成） | 源头只说「可以」、未说必须 |
| 9 | 模型超时／降级／取消（`app/src/ports/llm.ts` L41「**超时**:由 `request.deadline` 表达」） | 绝对截止时刻 | **保留**；**在途超时**未定 | `model-remote.ts` L9 自标待裁（§8-⑥） |
| 10 | 清理式回滚（插件装载失败）（`app/src/core/plugin/host.ts` L134–L145） | 装载失败 | **保留** | Q-008／T-204 已有定论 |
| 11 | 世界状态重算（`世界系统.md` L329–L335；`world.ts` L70） | 随时无节拍 | **保留** | 同输入⇒逐字节同产出，是 §1 静默可机检的基础 |
| 12 | **(漏项 5)** `CacheRefresh`（`施工决策.md` L54「\| **`CacheRefresh`** \| **缓存刷新**(世界读游标/注意力/天气) \| **下一轮的模块** \|」） | 「下一轮」 | **改写**：轮次已废 ⇒ 并入事件边界（落盘前一次） | 与第 1 条「每小时」是两种节拍，二者都收敛到事件 |
| 13 | **(漏项 6)** `cache_world_cursor`（`世界系统.md` L253「感知层**读取时更新**」） | 读时 | **保留** | 读时更新＝事件驱动，合规 |
| 14 | **(漏项 7)** 「落基线」（`三部分架构.md` L114–L134「★ 「落基线」—— 缓存的**第一个机制**」；调用者＝初始化＋`safe_breaker`） | 可重复调用 | **保留**，并作**静默恢复基准**（仅在事件内执行，不破坏静默） | 同上 |

## §6 安全层：冲击幅度上限（**团队拍定**）

**可机检定义**：对**每一维、每一次事件**：`Δ_out = clamp(Δ_raw, −C, +C)`；`|Δ_raw| > C` ⇒ 记一条 `clamp_trace{event, dim, raw, capped=C, anchor, rule}`。落点 `app/src/core/numeric/dynamics.ts` L95–L103 `capImpactMagnitude(value, capC)` → `return { status: 'resolved', value: Math.min(value, capC) };`——**只钳不留痕** ⇒ 重建须补留痕（本单只定口径：`grep -c "clamp_trace" app/src` 现状 **0**）。**建议数值**：**`C = 1.00`**（归一化幅度上限，沿用已批准值 `approved-values-stage3.json` L124 `"value": 1.0`，L126 `"note": "取归一化上界＝不额外放大"`，批准痕 `L-51`）；**档数上限 = 3**（`dynamics.ts` L29 `export const IMPACT_MAX_STEPS = 3;`）。
**依据**：① `dynamics.ts` L84「⚠️ **与 `C` 不是同一单位**:`C` 是**归一化幅度上限**(见 `capImpactMagnitude`)」；而 `量化层设计.md` L80「\| 冲击封顶 \| `dyn_impact_cap` (`C`) \| 单次冲击最多推几档(默认 3)——**这是惯性的离散通道** \|」把 `C` 写成「档」＝**单位错** ⇒ **团队拍：`C` 归归一化幅度（1.00），档数另立常量（3）**。② **值不改**＝不额外放大（`approved-values-stage3.json` L126 原注）。③ **越限留痕**为新增可机检要求。**与 `θ` 的关系**：`θ`＝**门槛**（进不进，`dynamics.ts` L127 `intensity >= threshold`）；`C`＝**天花板**（进多少）——**先判 `θ`、再钳 `C`，独立不可互换**。⚠️ 所有者口径「**冲击阈值＝冲击以此最多作用多少**」把 `θ` 读成**幅度上限**，与 `参数清单.md` L224「\| 34 \| **冲击阈值 `θ`** \| 默认 0.9 \| 框架 \| ✅ \|」／`量化层设计.md` L81「某维 ≥ θ 才触发冲击(**默认 0.9**)」的**门槛义冲突** ⇒ §8-④。**落点边界**：`档案编译规范.md` L87 记 `safe_rules`「**原样进安全层**;**不许产出数值**(§2.8)」⇒ 本单拍的数值落**安全层参数表**，不塞进 `safe_rules` 条文。

## §7 迁移风险（重建会破的 `check-*`）

| # | 检查件（L行号） | 会怎么红 | 应对 |
|---|---|---|---|
| 1 | `app/selfcheck/check-stage4.mjs` L106 `record.tickSeconds === 3600 && …` | 硬断 1 h ⇒ **必红** | 改为「窗口由输入声明」（同 L105 语义） |
| 2 | `app/selfcheck/check-stage3.mjs` L116／L133／L149／L161／L175／L190／L201 ＋ `tolerance.mjs` L6 | fixtures 全用 `ticks` ⇒ 签名改 Δt 后**整组红** | 同步改 fixture；**容差 1e-9 不动**；`check-stage3b.mjs` L138／L145 同族同改 |
| 3 | `app/selfcheck/check-stage6.mjs` L257–L262 | 局部计数器 `let tick = 0;` ⇒ 仅命名 | 改名即可（不涉契约） |
| 4 | `app/verify/check-b5-b6.mjs` L104（断言：`TimeBaseKind` 不入算式＋第二换算入口 0 处） | 删 `TICK_SECONDS` 后 `tbLines` 计数变，**断言仍成立**；真风险是误伤 `core/time.ts` L84–L92 | **保留** `DeltaT.between`＋`elapsedBetweenMarks`，只删刻度名 |
| 5 | `app/selfcheck/check-dist-sync.mjs` L7 | 删 src 后 `app/dist` 25 件残留 ⇒ **必红** | 构建前清 `outDir`（L10 原规矩） |
| 6 | `app/selfcheck/check-param-ranges.mjs` ＋ `param-ranges-derived.ts` L62／L71／L227 | 单位串 `'1/小时（＝1/tick）'` 变 ⇒ 区间断言红 | 单位与区间**同批重生成** |
| 7 | `app/verify/check-static.mjs` L196–L201（禁 `tickCount`／`turn/round/tick++`） | **护栏，不是风险** | 改写后保持 0 命中（勿以 `tick` 命名新代码） |
| 8 | `app/selfcheck/check-all.mjs` L3／L39（总闸串行跑全部） | 1–7 任一条红 ⇒ 总闸红 | 按 1→7 修完再跑总闸 |

## §8 待所有者审（**8 处**，不猜）

① **β 量纲**＝无量纲刚度还是带档位量纲的系数（`参数清单.md` L241／L242 只给类与方向；`qa-time-numeric-tick.md` §1b-① 已列）。② **θ 基准**：0.9（`参数清单.md` L422／`派生量与动力学.md` L643）vs 在册 0.6／0.35（`approved-values-stage3.json` L112 `"value": { "base": 0.6, "min": 0.35 }`）——**两值皆无推导式**。③ **β 方向冲突处置**：改资产（`派生量与动力学.md` L615–L618「情绪 \| **小**」「感情 \| **大**」）还是重走 **L-51**（触批准痕，只能所有者定）。
④ **θ 语义冲突**：所有者「冲击阈值＝冲击以此最多作用多少」（幅度上限）vs 资产门槛义（`参数清单.md` L202／`量化层设计.md` L81）——§6 已按门槛义设计，须确认。⑤ **睡眠巩固「长时间未互动」＝多久**（`记忆系统.md` L383 原文只有「**长时间**」）；⑥ **模型「在途超时」口径**（`app/src/core/model/model-remote.ts` L9 自标待裁）。⑦ **「写入口恰 5 条」vs 资产原文**：`刺激与接口.md` L894「**写**:见 §5.12 —— **七条写回路径**。」——派单约束与资产计数对不上；⑧ **`harness/src/types/wiring.notes.md`（19 行含 tick）是否计入清单**（`qa-time-verify.md` §6A「并列存疑，不算硬漏」）。

**边界**：未改任何既有文件；未跑构建、未跑 `check-all`（本单无代码改动）。**资产正文不落手**（T-008／T-279）。
