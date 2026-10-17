# 刷新机制定论表：逐条给定论（保留／删／改触发式）

**性质**：只查＋只加标注；**未改任何既有文件**；写域＝本件＋`_tmp/refresh-ruling/**`。
**行数口径**：一律 `team/tools/ctx-probe.mjs` L42 `text.split(/\r?\n/).length`（末尾有 LF 时多算 1 个空串）。
**依据件指纹（本单当场算，sha256 全 64 位｜ctx-probe 行数）**

| 件 | sha256（前 16｜全 64 位见 `_tmp/refresh-ruling/sources.sha256.txt`） | 行(口径) | 状态 |
|---|---|---|---|
| `app/reports/rebuild-blueprint.md`（§5＝14 条底表） | `e8a94c932340e323`｜`e8a94c932340e3237790bf1ff34427a58b39508e619b44247e07562bdaab6f16` | 92 | 存在 |
| `app/reports/rebuild-gapfill.md`（§B＝补 3 处） | `23d0f05a5023dc51`｜`23d0f05a5023dc51aed2fc1098be6b7c93786d4042d1a9a6bacd709b57d2f4b0` | 94 | 存在 |
| `app/reports/qa-time-numeric-tick.md`（§4＝11 条原始清单） | `e803f83376f7f9cd`｜`e803f83376f7f9cd8c22b84e0490034c25ba7924376fc8ad01ab8e99f7428c99` | 99 | 存在 |
| **`app/reports/tick-removal-symptoms.md`**（第三源） | `217454d9623577a6`（本单收尾复算；与镜像副本**逐字节相同**） | 93 | **开场缺席 → 收尾出现**（见 §0） |

> **本件自身指纹**见 `_tmp/refresh-ruling/final.sha256.txt`；正文自指值见 §0b-1。

---

## §0 · 来源件时点：第三源「开场缺席 → 收尾出现」（如实报，不改他人写域）

派单点名三源：`rebuild-blueprint.md` §5 ✓、`rebuild-gapfill.md` ✓、`tick-removal-symptoms.md`（由**并行单**产出）。
- **开场（本单 22:2x）**：检索 1 `find . -iname "*symptom*" -not -path "*/node_modules/*"` ⇒ **无输出**；检索 2 `grep -rn "tick-removal-symptoms" . --include=*.md` ⇒ **无输出**。⇒ 当时**正本不存在**。
- **中场（22:31）**：检索 3 命中 6 处，但只落在 `app/**` 的**影写副本** `./.pnpm-store/v11/projects/.ignored_c1620a29cb9a99a939105269187c787f/reports/tick-removal-symptoms.md`（93 行／10365 字节｜sha256_16＝`217454d9623577a6`，mtime 22:29）与调度件 `.dsh-swarm/**`。⇒ 我按「正本仍缺席」记录，并**只把镜像副本用作交叉核对**（M23–M26 的依据即此）。
- **收尾（22:35）**：正本 `app/reports/tick-removal-symptoms.md` **已出现**，`diff -q` 与镜像副本 ⇒ **IDENTICAL**；`ctx-probe` ⇒ **93 行／10365 字节｜sha256_16＝`217454d9623577a6`**。
  ⇒ **缺席只是时点差，不是缺口**：§3-W2 由此**降级为「已解释的时点现象」**（保留留痕，不再计为待审事项）→ 待审计数由 **11 改为 10**。
- 处置：第三源**不阻塞本表**（蓝图 §5 的 14 条＋gapfill §B 的 3 条已覆盖全部条目，逐条另有独立出处），且其内容已作**交叉核对**（M23–M26／W1／W9／W12）。

**当前态校准（本单自己跑，2026-10-15 22:3x）**：`check-event-driven.mjs` ⇒ **19/19 通过，exit 0**（① 代码层 tick 命中 0／② core 零定时器 0／③ `scheduleAt` 调用点 0／④ `readCache|writeCache` 调用点 0）。
⇒ 「删 tick ＋ 事件驱动」**已落地**；故下面「删／改触发式」不是纸面裁决，而是**已执行后的追认**；「保留」是**现行仍需成立**的口径。

---

## §0b · 三行结论（本单交付口径）

1. **报告路径＋指纹**：`app/reports/refresh-mechanisms-ruling.md`｜sha256-self=129280d62a296d35｜ctx-probe 行=164。
   - **口径（自指指纹，稳定可复算）**：把**本行**的 16 进制值整体替换为固定占位符 `&lt;SELF&gt;`，再对全文算 sha256 ⇒ 本行里写什么都不改变该值。复算：`$n _tmp/refresh-ruling/fingerprint.mjs`（输出里 `sha256-self:` 一行）；逐字节原始值见同输出的 `sha256-raw`。
2. **机制共 26 条**：**保留 22 ／ 删 1 ／ 改触发式 3**（计数机检见 §4；其中 M15 的最终归类（保留 vs 改／删）待所有者裁 ⇒ W1，本表按现行动作归入「改触发式」）。
3. **待所有者审 10 处**（W1／W3–W12，见 §3；W2「第三源缺席」已解释、不计入），其中与机制本身直接相关 **7 处**。

---

## §1 · 定论表（**26 条**：保留 **22** ／ 删 **1** ／ 改触发式 **3**）

计数口径＝本小节三段的表格行数（`^| M数字 |`），**实跑读数见 §4（26＝22＋1＋3）**。条目编号：**1–11** 承 `qa-time-numeric-tick.md` §4 原清单；**12–16** 为其后补入（蓝图漏项＋gapfill §B）；**17–22** 为本单补立（现行件里既有但清单未列的机制，防漏，逐条有原件出处）；**23–26** 为本单据第三源（`tick-removal-symptoms.md` 镜像副本，见 §0）的「真实钟读取／类型声明」逐处定论。

### A · 保留（22 条）

| # | 机制 | 出处（文件＋行号＋原样句） | 定论 | 依据 |
|---|---|---|---|---|
| M3 | 情绪衰减（连续退 `d·r`） | `app/src/core/numeric/decay.ts` L36「离散步数(原为 `ticks`;tick 已删 ⇒ 事件驱动改名,2026-10-15 所有者裁定)」；源头 `刺激与接口.md` L1123「`d·r`,按 **Δt** 连续退」 | **保留连续式**（节拍＝事件 Δt，非 tick 计数） | `感情更新机制.md` L18「**漂移:按 `Δt`**…那条写法**已废**」；**速率↔真实时间换算依据未取得 ⇒ W10** |
| M4 | 记忆激活值衰减 | `app/src/core/memory/activation.ts` L39 `export function activationAt(`（L40–L41 入参 `atEpochSeconds: number`） | **保留**（每次调用按真实时刻重算） | 已是事件驱动，唯一合规样本；`rebuild-blueprint.md` §5 第 4 条 |
| M6 | 睡眠巩固 | `记忆系统.md` L384「**触发**:**长时间未互动后再次唤醒**时,执行一次「睡眠巩固」。」 | **保留**（触发式；**「长时间」阈值未定 ⇒ W3**） | 同上 §5 第 6 条；阈值落 §6-W3 |
| M7 | 巩固级别检查（升格） | `记忆系统.md` L511「└─ 巩固检查：高情感强度 / 高频检索的记忆升格」 | **保留**，并入睡眠巩固**同一事件** | 资产未给节拍 ⇒ 不新增节拍、不新增写入口（§5 第 7 条） |
| M8 | 成长值重算 | `记忆系统.md` L582「成长值 ⚙ 派生 重算:tick」／L643「重算可以挂在 tick 上」 | **保留**，随巩固**同事件结算**；`1–24 tick` 区间作废 | 源头只说「**可以**」未说必须（§5 第 8 条）；区间已随 `param-ranges-derived.ts` L227 单位串改写 |
| M12 | 缓存**过期判据** | `app/src/ports/store.ts` L34「/** **缓存**(三部分③,意识场)。 */」＋L35–L36 两口只有声明 | **保留「不设过期」**：缓存是快照，无 TTL、无失效扫描 | 蓝图 §5-1 后半「「多久算过期」→ **不设过期**」；机检④ 无自走调用点 |
| M16 | **收尾等待**（杀残留进程后的 1.5 s） | `app/src/cli/turn-local.ts` L217 `await new Promise((resolve) => setTimeout(resolve, 1500));`（`finally` 块内，杀 `llama-server` 之后） | **保留**（**一次性**收尾，非周期）⚠️ 但同属 `setTimeout` 实调用 ⇒ **另见 W9** | `rebuild-gapfill.md` §C 末段「`setTimeout(` 实调用全库仅 2 处，均在 `turn-local.ts`（L172／**L217**）」；一次性≠节拍 ⇒ 按 §2-2 判为**不违静默** |
| M9 | 模型超时／降级／取消 | `app/src/ports/llm.ts` L41「**超时**:由 `request.deadline` 表达(裁决三)。**适配器到点 reject**,core 不碰定时器。」 | **保留**（绝对截止时刻驱动，非轮询；**在途超时形态未定 ⇒ W4**） | `app/src/adapters/model-remote.ts` L9「在途超时的执行形态**待裁**(R4 零真实定时器)」 |
| M10 | 清理式回滚（插件装载失败） | `app/src/core/plugin/host.ts` L139 `export interface PluginHost {`（L134–L145 区段） | **保留** | Q-008／T-204 已有定论（§5 第 10 条） |
| M11 | 世界状态重算（纯函数重建） | `世界系统.md` L335「**任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。**」 | **保留**（无节拍，随时可算） | 同输入⇒同产出，是静默可机检的基础（§5 第 11 条） |
| M13 | `cache_world_cursor` | `世界系统.md` L253「\| **`cache_world_cursor`** \| **缓存数据(她这一侧)** \| **感知层**读取时更新 \|」 | **保留**（读时更新＝事件驱动） | 触发写死在句里；`rebuild-gapfill.md` §B-B2 |
| M14 | 「落基线」 | `三部分架构.md` L126「**它**不只是一个初始化步骤** —— 它是**可重复调用的**,因为至少有两个调用者:**」（L130 初始化／L131 熔断 `safe_breaker`） | **保留**，并作**静默恢复基准**（仅在事件内执行） | 调用者俱全；`rebuild-gapfill.md` §B-B3 |
| M17 | 日记「重读刷新」分支（激活值刷新） | `app/src/core/diary/index.ts` L5「重读只刷新激活值,不产生新记忆条目」 | **保留**（读时刷新） | 与 M4 同族；非定时分支 |
| M18 | 端口层绝对截止时刻 `scheduleAt(dueAt, cb)` 的**语义** | `app/src/ports/scheduler.ts` L51 `scheduleAt(dueAt: Timestamp, callback: () => void): Cancel;` | **保留声明**（`dueAt` 是绝对时刻，不是"多久一次"） | 调用点 0（机检③）⇒ 端口在、定时器不在 |
| M19 | 真实墙上时刻**到点补算**（日切／巩固窗口） | `日记系统.md` L30「…每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ **离线补写**」 | **保留**（只在**事件到达时**补算跨过的边界，各结算一次） | 原文「离线补写」即补算语义；蓝图 §2 第 3 类触发器 |
| M20 | `lastAppliedAnchor` 锚点推进（静默恢复） | `app/src/core/event/anchor.ts` L10「本文件**不读真实钟、不设定时器、不轮询**」 | **保留**（锚点只增，事件内推进一次） | 机检⑥d「倒拨后锚点=100」／蓝图 §3-7 |
| M21 | 宿主契约里**不挂** tick 位点 | `harness/src/types/wiring.ts` L205／L411／L557／L578／L745（`tick: never;` 等） | **保留「不挂」这一现状**（不落手；`harness/src` 不在任何单写域内） | 蓝图 §4-2 记为「删」，实为 `never` ⇒ 无位点可挂；**写域外，只登记** |
| M22 | 日记 **`trigger24h` 的调用方**（生产侧接线） | `app/src/cli/stage5.ts` L20／L118／L160／L168（`trigger24h` 显式调用）；`app/src/ports/scheduler.ts` L51 调用点 **0** | **保留「显式调用」**（**不接线**为定时器；若日后接线 ⇒ 立刻变定时路径 ⇒ W11） | `rebuild-gapfill.md` §D-4「**若日后接线，该路径将立刻变为定时路径，需重新判**」；机检③ 调用点 0 |
| M23 | **事件入口读真实钟恰一次**（不是心跳） | `app/src/cli/turn-local.ts` L146 `openEvent({ now: () => ({ … epochSeconds: Math.floor(Date.now() / 1000) }) }, null)` | **保留**（触发时读一次；`core/**` 读钟 0） | `check-event-driven.mjs` ⑤b「`clock.now()` 出现 1 次」；第三源 §3-3 判「**符合**静默」 |
| M24 | **截止时刻比对读钟**（模型调用） | `app/src/cli/turn-local.ts` L181 `… nowMilliseconds: () => Date.now() })`（L187 `deadline { … nowSeconds + 120 }`） | **保留**（只在**触发后**读，非周期） | 第三源 §3-4「**符合**（触发后才读，非自走）」 |
| M25 | **CLI 取一次真实钟落档** | `app/src/cli/extract-real.ts` L130 `const nowMs = Date.now();`（L136 同族） | **保留**（单次取时，非重算节拍） | 第三源 §3-5／3-6「**符合**」 |
| M26 | **`setTimeout` 类型声明**（无运行时） | `app/src/adapters/node-builtins.d.ts` L66 `declare function setTimeout(handler: (value?: unknown) => void, ms: number): unknown;` | **保留**（**只是类型声明**，不产生定时器） | 第三源 §3-8「非残留：**建议保留**」 |

### B · 删（1 条）

| # | 机制 | 出处（文件＋行号＋原样句） | 定论 | 依据 |
|---|---|---|---|---|
| M2 | **`tick ＝ 1 小时` 契约**（含 `TICK_SECONDS`／自走计时） | 现状 `app/src/core/world/world.ts` L7「旧口径(本文件旧 L7／L11／L20／L64):**`tick = 1 小时`** 是已载产品契约 ⇒ `TICK_SECONDS = 3600`」（原句已机器可查地被判死） | **删**（已执行） | 所有者 2026-10-15「tick 的概念应该被删掉了」，取代 T-279「契约保留」；机检① 代码层 tick 命中 **0** |

### C · 改触发式（3 条）

| # | 机制 | 出处（文件＋行号＋原样句） | 定论 | 依据 |
|---|---|---|---|---|
| M1 | **世界缓存刷新**（原每小时） | `世界系统.md` L642「每小时 tick 只做一件事：把当前结果写进缓存（可省）」；`app/src/ports/store.ts` L35 `readCache(): Promise<unknown>;`／L36 `writeCache(value: unknown): Promise<void>;` | **改触发式**：删「每小时」节拍；缓存＝**上次结算的纯函数快照**，**不设过期**，只在事件落盘时刷新 | `世界系统.md` L335（「不需要一路上有人守着」）＋ L426「**（所有者裁决 2026-10-15：**tick 概念待删**；刷新机制待定论。）**」——**本表即该「待定论」的落定**。机检④ 调用点 0 ⇒ 现行无自走刷新 |
| M5 | **日记 24h 触发／`CacheRefresh`** | `app/src/core/diary/library.ts` L60 `export function trigger24h(`；`施工决策.md` L54「\| **`CacheRefresh`** \| **缓存刷新**(世界读游标/注意力/天气) \| **下一轮的模块** \|」 | **改触发式**：删 `scheduleAt` 定时器与「下一轮」节拍 ⇒ 并入**事件边界**（落盘前一次） | `rebuild-gapfill.md` §B-B1（「下一轮」为非每小时节拍）；机检③ `scheduleAt` 调用点 **0** |
| M15 | **本机模型就绪轮询**（500 ms×≤240） | `app/src/cli/turn-local.ts` L172 `await new Promise((resolve) => setTimeout(resolve, 500));`（L170 注「最多 120s＝240×500ms」，循环体 L169–L175） | **改触发式**：不设周期等待 ⇒ 探到就绪即走；（或）**删**并改「起服务后一次探测＋显式失败」——**二选一待所有者裁 ⇒ W1** | `rebuild-gapfill.md` §C 判为**唯一不符合「空闲静默」**项；L174「本机模型未就绪…**不退回 stub**」 |

### D · 覆盖性说明（无遗漏）

- `qa-time-numeric-tick.md` §4 的 **11 条** ⇒ 全部落表（M1–M11，1:1，含 M3）。
- `rebuild-gapfill.md` §B 的**补 3 处** ⇒ 全部落表（B1→M5／B2→M13／B3→M14）。
- 蓝图 §5 的**漏项 5／6／7** ⇒ 同三处，不重复计。
- 蓝图 §5-1／§5-5 各含**两个**机制（"每小时"节拍 vs "不设过期"判据；24h 触发 vs `CacheRefresh`）⇒ 拆为 M1／M12 与 M5／（触发口径并入 M5），并另立 M17（重读刷新）、M22（`trigger24h` 调用方）以免漏项。
- **M17–M26 均不是新设计**：各自有现行原件出处（`core/diary/index.ts` L5、`ports/scheduler.ts` L51、`日记系统.md` L30、`core/event/anchor.ts` L10、`app/src/cli/stage5.ts` L118、`harness/src/types/wiring.ts` L205、`cli/turn-local.ts` L146／L181、`cli/extract-real.ts` L130、`adapters/node-builtins.d.ts` L66）。本单**未新增**任何机制，只做**归类与定论**。

---

## §2 · 触发式口径（本表裁决的统一依据，三条）

1. **空闲期零活动**：无事件时不计算、不写盘、不轮询（蓝图 §1「两零一单」）。
2. **节拍只能来自事件**：`Δt` 由事件入口读一次真实钟后传入；**不存在自走定时器**（蓝图 §2 注「不存在第 3 类自走定时器」）。
3. **到期只补算，不预跑**：跨过的日切／巩固窗口在事件到达时**各结算一次**（M19）。

---

## §3 · 待所有者审（对齐前作，**不猜**）

| # | 事项 | 出处（文件＋行号＋原样句） | 前作记录 |
|---|---|---|---|
| W1 | **本机模型就绪轮询**（M15）的处置：**(a)** 保留＋写进头注／**(b)** 改回调式等待 | `app/src/cli/turn-local.ts` L172 `await new Promise((resolve) => setTimeout(resolve, 500));`（L170 注释「最多 120s＝240×500ms」） | `rebuild-gapfill.md` §C 唯一不符合项＋§D-3；**第三源 §5-1** 判「触发边界内的等待、按字面口径**不算违规**」——**两说并存，须所有者选 (a)/(b)** |
| W2 | ~~第三源缺席~~ ⇒ **已解释**：正本由并行单在 22:29–22:35 间落盘，与镜像副本逐字节相同 | `app/reports/tick-removal-symptoms.md`（93 行｜sha256_16＝`217454d9623577a6`） | 本单新报（**降级：不计入待审**，仅留痕） |
| W3 | **睡眠巩固「长时间未互动」＝多久** | `记忆系统.md` L383 原文只有「**长时间**」 | 蓝图 §8-⑤ |
| W4 | **模型「在途超时」执行形态** | `app/src/adapters/model-remote.ts` L9「在途超时的执行形态**待裁**(R4 零真实定时器)」 | 蓝图 §8-⑥（＋`model-local-endpoint.ts` L15 同族） |
| W5 | **"未落手"承接方式**：`harness/src`（41 处）／`app/data/numeric-landing-20261015.json`（11 处）在**任何单写域外** | `impl-event-driven.md` §1「越界（未落手）」行 | 本单新报（定论表引用不受影响） |
| W6 | **每机制定论数**与前作「无定论 4 条」**对不齐**：本表「机制级无定论」＝**1 条**（M6 阈值）＋**1 条**（M9 在途超时） | `qa-time-numeric-tick.md` §4「**「无定论 · 待问所有者」＝4 条**(7／8／9／1 的缓存过期判据)」 | 本表对比报出，两读法并存 |
| W7 | **来源引用行号漂移 3 处**（见 §5） | 见 §5 | 本单新报 |
| W8 | **资产侧 25 件／93 行**「保留、不落手」是否随本表追认 | `rebuild-blueprint.md` L47（T-008／T-279；`世界系统.md` L426 有裁决行） | 本单新报（本表不落手资产） |
| W9 | **M16 的 1.5 s 死等**是否也算「静默破口」／是否改轮询进程数下降 | `app/src/cli/turn-local.ts` L217 `await new Promise((resolve) => setTimeout(resolve, 1500));` | 本单新报；**第三源 §5-2** 判「与触发才更新无冲突，但与**确定性/耗时**冲突」⇒ **两条口径**待所有者定 |
| W10 | **M3 的「速率 ↔ 真实时间」换算依据**：`decay.ts` L16–L18「该改写列入报告的待裁项」＋速率本身仍未定（`emo.decay_rate`） | `app/src/core/numeric/decay.ts` L16–L18 | 本单新报（同 `impl-event-driven.md` §2-5「数值语义一字未动」） |
| W11 | **M22 若把 `trigger24h` 接到 `scheduleAt`** ⇒ 立刻变定时路径，须重判 | `rebuild-gapfill.md` §D-4 原句 | gapfill §D-4 |
| W12 | **`check-static.mjs` C2 口径**（该件在现树恒 FAIL，属「检查件旧假定」，非机制本身的节拍） | 第三源 §2-①／§5-3（**必须由所有者选 (a)/(b)/(c)**） | 本单转报（不改检查件） |

**报数**：待审 **10 处**（W1／W3–W12；W2 已解释、不计入），其中与机制本身直接相关 **7 处**（W1／W3／W4／W6／W9／W10／W12）。

---

## §4 · 计数机检（**本单实跑**；下面的输出即"条目数"的唯一口径）

计数脚本＝`_tmp/refresh-ruling/count.mjs`（本单写域内），按小节切段、逐段数 `^| M数字 |`：

```
cd <workspace-root>
$n _tmp/refresh-ruling/count.mjs
```

**实跑输出（2026-10-15 23:xx，exit 0）**

```
保留 22 删 1 改触发 3 总 26 唯一 26
```

⇒ 三节标题的 **26＝22＋1＋3** 与脚本读数逐字一致；`唯一 26` ⇒ **无重复行**；编号 1–26 **全部立表**（M3 首跑漏立，已补，见 §4-注）。

**§4-注（自检留痕，不掩盖）**：首跑读数为 `保留 17 删 1 改触发 3 总 21` —— 差 1 的原因是 **M3 被写在了 M4 同一行**（Markdown 行合并），脚本按行匹配故漏计；补上行分隔后为 22，再经两轮补立（M23–M26）到 26。三次读数均保留在 `_tmp/refresh-ruling/count-*.txt` 与 `ledger.txt`。

---

## §5 · 引文核验（本单实读；**行号漂移 3 处**如实报）

| 引文 | 前作写法 | 本单实读 | 判定 |
|---|---|---|---|
| `ports/store.ts` 缓存口 | 蓝图 §5-1 写 **L33–L34** | `readCache()`＝**L35**、`writeCache()`＝**L36**（L33 是 `writeLongTerm`） | **漂移**（-2 行） |
| `model-remote.ts` 路径 | 蓝图 §8-⑥ 写 `app/src/core/model/model-remote.ts` | 实在 **`app/src/adapters/model-remote.ts`**（L9 原句吻合） | **路径漂移**（行号对） |
| `记忆系统.md` 成长值重算 | 蓝图 §5-8 写 `L580／L641–L642` | L580「成长值 ⚙ 派生 重算:tick」／L643「重算可以挂在 tick 上」 | **区间漂移**（L641–L642→**L643**；与 gapfill §B 报的 L114–L137 同类瑕疵） |
| `三部分架构.md` 落基线 | gapfill 已改报 **L114–L137** | L126／L130／L131 三句逐字吻合 | **一致** |
| `世界系统.md` L642／L253／L335／L426 | 蓝图原样 | 逐字吻合 | 一致 |
| `turn-local.ts` 轮询 | gapfill §C 写 L172 | L172 命中；L170 注「最多 120s＝240×500ms」；循环体 L169–L175 | **一致（可加固为 L169–L175）** |

---

## §6 · 边界与未核项（不写成通过）

- **未核**：① `harness/src/types/wiring.ts` 的 5 处行号（L205 等）**未逐处实读**（该件不在本单写域，只登记 M21）；② 「资产侧 25 件／93 行」**未复算**（承 `rebuild-blueprint.md` L47）。三源指纹已全部复算，见卷首表。
- **未改**：本单只新增 `app/reports/refresh-mechanisms-ruling.md` 与 `_tmp/refresh-ruling/**`；**未改任何被引件**（改他人件＝越界）。
- **裁决力**：本表是**团队拍**，不具所有者裁定力；W1／W3–W12 一律入「待所有者审」，团队不代裁。
