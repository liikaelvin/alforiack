# design-code-memory —— `记忆系统.md` ↔ 代码 覆盖审查

- 波次：覆盖审查 波2 · 记忆系统；任务 `w2-memory`；档案官口径（只挂账不修）。
- 设计件：`记忆系统.md` —— 字节=31303 / 行=734 / `ctx-probe` 口径 `sha256_16=01edfeeb871414fa`（本单已整份读，未超 32K）。
- 代码侧检索范围：`app/src/**`（排除 `.pnpm-store`、`verify/.task139-build` 等构建产物）。
- 三态定义：已实现＝有落点且语义一致；部分＝有落点但差字段/差口径/是桩；未见＝宽模式复核＋正样本后无落点。
- 证据等级：查到／未载／未转述。**未转述**＝只能引到团队件转述、本单未读原文。
- **计数（本表 21 条）**：已实现 **1** ／ 部分实现 **5** ／ 未见 **15**。

## 一、三列表

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 存储九个字段：内容/类型/情感标签/情感强度/重要性/关联标签/时间戳/激活值/遗忘度/巩固级别（L204–215） | `app/src/types/memory.ts` L13–21（仅 id/text/createdAt/lastUsedAt/useCount/activation 六字段） | **部分**：缺**情感标签·情感强度·重要性·关联标签·遗忘度·巩固级别**六项 |
| 类型枚举只有三值：情景／语义／程序（L195–196） | — | **未见**（检索词 `情景记忆\|语义记忆\|程序记忆`，范围 `app/src/**`，**0 命中**；宽模式复核 `memoryType\|MemoryKind\|memType` 亦 0 命中；正样本＝同库枚举 `DiaryState` 在 `types/memory.ts` L48 照常可写，排除「该库不写枚举」的解释） |
| 「重要性从未进入记忆——现在补上」（L217–228、L455–465） | — | **未见**（`appr_importance` 仅在 `core/phase-order.ts` L12/L65 作评价层写出，**无一处流入记忆**） |
| `mem_weight` 编码增益字段，读者＝遗忘曲线·核心记忆筛选（L66–74） | — | **未见**（`grep -rn -E "mem_weight\|memWeight"` 0 命中） |
| `mem_mood` 当时快照 ＋ `mem_mood_now` 每次提取重算（L73–74、L89–92） | — | **未见**（`grep -rn -E "mem_mood\|memMood\|mood_now"` 0 命中） |
| 提取使记忆进入可改写窗口（再巩固）（L100–113） | — | **未见**（`grep -rn -E "再巩固\|reconsolidat"` 0 命中） |
| 基础激活 `B_i = ln(Σ t_j^(-d))`（L252–254） | `app/src/core/memory/activation.ts` L13–25（`base * 0.5^(Δt/halfLife)` ＋ `useCount*boost`） | **部分**：**公式口径不同**——落到指数半衰期，非对数幂律；`d` 无落点 |
| 扩散激活／关联强度（L260–264） | — | **未见**（`grep -rn -E "扩散\|spread\|关联强度"` 0 命中） |
| 检索概率 sigmoid 公式（L266–272） | `library.ts` L48（`activation > threshold` 硬阈值） | **部分**：**sigmoid 未见**，`Math.exp` 仅出现在 `core/numeric/decay.ts` L33/L59（属情绪衰减，非检索概率） |
| 四种触发条件：情境匹配／情感共鸣／主动联想／显式请求（L280–290） | — | **未见**（`grep -rn -E "情境匹配\|情感共鸣\|主动联想\|显式请求"` 0 命中） |
| 艾宾浩斯四个实测点 58%／44.2%／33.7%／25%（L307–312） | `core/compile/param-ranges-derived.ts` L104–114、L116–126 | **部分**：**只作参数区间登记**（`mem_forgetting_speed_dfdt`、`mem_oblivion_span` 自标 `team-constructed`），**无运行时曲线** |
| 遗忘度 0–100 ＋ 超阈值（如 70）进模糊状态（L214、L318–320） | — | **未见**：`遗忘度` 字段不存在，故阈值无宿主（`grep -rn -E "遗忘度\|fuzzy\|模糊"` 仅命中 `param-ranges-derived.ts` 注释） |
| 竞争抑制：取 top 2k，前 k 强化／紧随 k 条**分数减半**（L322–331、L512） | `param-ranges-derived.ts` L236–246（`mem_top2k_candidates` low2/high4，`team-constructed`） | **未见**：**注释性登记，无抑制实现**（`grep -rn -E "抑制\|inhibit\|减半"` 仅命中 `cli/stage102.ts` L67 的无关文案「重力减半」） |
| 巩固三触发：情感强度 ≥8 ／ 连续 ≥3 轮 ／ `//记住`（L361–367） | `param-ranges-derived.ts` L260–269（照录，标 `documented-direction`） | **部分**：仅参数登记；且注释明写**依据只到团队件转引**（证据等级＝**未转述**） |
| 三级巩固门槛：普通 100／重要 60／核心 20（L369–375） | `param-ranges-derived.ts` L248–257（照录点值）；`cli/stage5.ts` L220 | **未见**：`stage5.ts` L220 原样句＝「桩 · 巩固门槛未载(待回查确认)⇒ **本轮不实现巩固判定**」 |
| 睡眠巩固模拟（L381–387） | — | **未见**（`grep -rn -E "睡眠\|sleep"` 0 命中） |
| 主动遗忘＝模型的决定（L342–347） | — | **未见**（`grep -rn -E "主动遗忘\|activeForget"` 0 命中） |
| 记忆注入：极简提示 ＋ 单次 ≤3 条（L393–401、L405） | `core/numeric/eight-steps.ts` L50–51（输入名 `memoryInjection`） | **未见**：**只有声明位的输入名，无生产者无消费者**（`grep -rn "memoryInjection" app/src` 仅 1 命中＝L51 该行本身）；≤3 条上限、极简提示形态均无落点 |
| 核心记忆表 ≤5 条（L145、L476–477、L725–727） | `param-ranges-derived.ts` L212–222（`mem_self_cognition_limit` 3–8，团队构造） | **未见**：无表结构、`grep -rn -E "coreMemory\|核心记忆表"` 仅命中注释 |
| 成长值＝各条 29 维偏移之和／整体封顶／不单独存储（L562–604） | `param-ranges-derived.ts` L224–234（`mem_growth_recalc_period` 1–24 tick） | **未见**：仅重算周期区间登记，**无偏移向量、无求和、无封顶** |
| 实际底色＝基础值经成长值着色，消费者＝表达·评价（L645–687） | — | **未见**（`grep -rn -E "实际底色\|底色"` 0 命中） |

## 二、口径说明（非缺口，登记备查）

- **检索阈值数值**：代码自标为夹具值 —— `library.ts` L13 原样句「测试输入 · 非产品数值（文档只载「超阈值才被检索」的机制，未载阈值数值）」，与设计件 L274 只给机制一致 ⇒ **已实现**（机制），数值不属缺口。
- **写入／检索／使用**三函数形态完整：`writeMemory`（L16–30）／`retrieve`（L41–57）／`markUsed`（L60–76），与 L497–513 流程的 Step 1/3/5 对得上；Step 4/6 **无对应实现**。
- **「记忆层」只做落地通路**：`core/plugin/host.ts` L215–221 把插件的记忆层产出经 `writeMemory` 落库，L52–53 的可见性计数写死为 `条目=0`（**桩**）。此为插件通路，非设计件 §九 机制。

## 三、待处置清单（文件＋行号，只挂账不修）

1. `app/src/types/memory.ts` L13–21 —— `MemoryEntry` 缺六字段（情感标签／情感强度／重要性／关联标签／遗忘度／巩固级别），设计件 L204–215 要求九项。
2. `app/src/types/memory.ts` L13–21 —— 缺「类型＝情景／语义／程序」枚举（L195–196）。
3. `app/src/core/memory/activation.ts` L13–25 —— 激活公式口径与 L252–254 不一致（指数半衰期 vs 对数幂律），需裁定以哪一侧为准。
4. `app/src/core/memory/library.ts` L48 —— 硬阈值取代 L266–272 sigmoid 检索概率；`s`（噪声参数，L272、L719–723「偏大」）无落点。
5. `app/src/core/memory/` —— 缺**竞争抑制**模块（L322–331、L512）：top 2k／竞争者分数减半无实现。
6. `app/src/core/memory/` —— 缺**巩固模块**（L361–375）：三触发条件与三级门槛均无运行时实现；`cli/stage5.ts` L220 自认桩。
7. `app/src/core/numeric/eight-steps.ts` L51 —— `memoryInjection` 被列为情绪合成的四个加项之一，但**全库无生产者**（设计件 L429–441「记忆 → 评价」这条最短路径**在此处是断的**）。
8. 缺 `mem_weight`／`mem_mood`／`mem_mood_now` 三字段及其写入-重算通路（L66–92）。
9. 缺**核心记忆表**与**成长值派生**（L517–604、L725–727）：无 ≤5 条上限、无 29 维偏移、无求和与封顶、无「实际底色」（L645–687）。
10. `app/src/core/compile/param-ranges-derived.ts` L269 —— 该条自述「未自行读 `记忆系统` L365–367 原文」⇒ **巩固三触发条件的文档侧证据未直读**（证据等级：未转述），建议补一次直读。
11. `app/src/core/plugin/host.ts` L52–53 —— 记忆层产出可见性计数写死 `条目=0`，为桩。

---
本报告只作覆盖与出处登记；**条款解释权在所有者**，本单仅具检索权与建议权。未改动任何代码／资产／规格。
