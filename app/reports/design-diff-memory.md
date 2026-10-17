# design-diff-memory —— `记忆系统.md` ↔ 代码 差异**判定**（缺失／过度设计／偏差）

- 波次：判定批 I · 记忆系统；卡号 `t-mv9bje8k-zmigga`；档案官口径（**只挂账不修**）。
- 设计件：`记忆系统.md` —— `ctx-probe` 口径 **行=734 / 字节=31303 / sha256_16=01edfeeb871414fa**（本单分段直读，未整份读入 >32K）。
- 代码侧检索范围：`app/src/**`（排除 `node_modules`）。每条判定均**回查资产与代码原文**，不采信早前对账表结论。
- 三类定义：**缺失**＝资产写了、代码里没有；**过度设计**＝代码里有、资产没写；**偏差**＝两边都有但对不上。
- 建议口径：`修代码`／`改文案`／`先不管`（**只建议，不执行**）。证据等级：查到／未载／未转述。
- **计数（本表 20 条）**：缺失 **12** ／ 过度设计 **3** ／ 偏差 **2** ／ 另 3 条属「登记备查」不计数。
- ⚠️ 代码侧一律**无默认参数值**（`types/memory.ts` L6–7），故「缺数值」不计为缺失。

## 一、判定表

| # | 资产条款（行号＋原样句） | 代码落点（行号＋原样句） | 判定 | 建议 | 优先级 |
|---|---|---|---|---|---|
| 1 | L252–253「`B_i = ln( Σ t_j^(-d) )`」；L256「`d` = 衰减参数」 | `core/memory/activation.ts` L23「`const decayed = base * Math.pow(0.5, hoursSinceUse / config.halfLifeHours);`」 | **偏差**：公式族不同——资产＝对数幂律（多次使用求和）；代码＝指数半衰期（单次近期性），`d` 全库无落点 | 修代码（或明确改文案，**需所有者裁定以哪侧为准**） | 高 |
| 2 | L507「Step 3  写入记忆库（初始激活值由情感强度决定）」 | `core/memory/library.ts` L27「`activation: config.initialActivation,`」 | **偏差**：代码用**统一初始激活值**，不由情感强度决定；依据是另一件 `team/spec-stage5.md` L46，两件口径互斥 | 修代码（或在 `记忆系统.md` 记一笔口径让渡） | 高 |
| 3 | L284「**情境匹配** 当前输入与记忆的「关联标签」重合」（另有 L285–287 三条触发） | — 检索词 `情境匹配\|情感共鸣\|主动联想\|显式请求`（`app/src/**`）**0 命中**；宽模式 `trigger\|唤醒\|recall` 亦无第四条通路；正样本＝`retrieve()`（`library.ts` L41）仅「激活>阈值」一条通路 ⇒ 排除「检索写在别处」 | **缺失**：四种触发条件全缺，检索退化为单一阈值通路 | 修代码 | 高 |
| 4 | L429「**记忆 → 评价注入** …**这是记忆影响现在的最短路径**」；L435–436 同义 | `core/numeric/eight-steps.ts` L51「`inputs: ['appr6', 'memoryInjection', 'perceptionModulation', 'previousDisplacement'],`」 | **缺失**：全库仅此 1 处（枚举项）；**无生产者**（`grep -rn memoryInjection app/src` ⇒ 1 命中＝该行本身）⇒ 资产宣称的最短路径在代码里是断的 | 修代码 | 高 |
| 5 | L268–269「`P(A) = 1 / (1 + e^((τ − A_i) / s))`」；L272「`s` = 噪声参数」 | `core/memory/library.ts` L48「`.filter((item) => item.activation > config.retrievalThreshold)`」 | **缺失**：sigmoid 检索概率未实现，代码为硬阈值；`s` 无落点（`Math.exp` 仅见于 `core/numeric/decay.ts` L33/L59，属情绪衰减） | 修代码（若所有者裁定硬阈值够用 ⇒ 改文案） | 高 |
| 6 | L204–215 九字段表（内容·类型·情感标签·情感强度·重要性·关联标签·时间戳·激活值·遗忘度·巩固级别） | `app/src/types/memory.ts` L13–21（`id/text/createdAtEpochSeconds/lastUsedAtEpochSeconds/useCount/activation`） | **缺失**：缺**情感标签·情感强度·重要性·关联标签·遗忘度·巩固级别**六项（宽模式 `情感标签\|关联标签\|emotionalTag` 0 命中） | 修代码 | 高 |
| 7 | L195「**所以存储里的「类型」字段只有三个值**:情景 / 语义 / 程序」 | — `grep -rn -E "情景记忆\|语义记忆\|程序记忆\|memoryType"`（`app/src/**`）**0 命中**；正样本＝同库枚举 `DiaryState` 在 `types/memory.ts` L48 照常可写 ⇒ 排除「该库不写枚举」 | **缺失**：类型枚举（含 L170–177 四类表）无落点 | 修代码 | 中 |
| 8 | L227「原设计只写了情感强度,**重要性从未进入记忆**——…**现在补上**」；L460「**重要性** `appr_importance`（评价）」 | `core/phase-order.ts` L65「`writes: ['评价六维', 'appr_importance'],`」 | **缺失**：`appr_importance` 只在评价侧写出，**无一处流入记忆**（`writeMemory` 入参 L18 无此字段） | 修代码 | 中 |
| 9 | L72–74 三字段表「`mem_weight`（分量）／`mem_mood`（当时的心情）／`mem_mood_now`（此刻的感受）」；L90「检索打分读的是 `mem_mood_now`,不是 `mem_mood`」 | — `grep -rn -E "mem_weight\|memWeight\|mem_mood\|mood_now"`（`app/src` + `app/selfcheck`）**0 命中** | **缺失**：三字段及其写入／重算通路全缺 | 修代码 | 中 |
| 10 | L100「提取使记忆进入一个**可以被改写的窗口**（再巩固）」 | — `grep -rn -E "再巩固\|reconsolidat"`（`app/src`）**0 命中** | **缺失**：再巩固窗口无落点 | 修代码 | 中 |
| 11 | L262「**当前输入中的关键词会向关联的记忆片段扩散激活。**」；L264「扩散量取决于**关联强度**」 | — `grep -rn -E "spread\|扩散\|关联强度"`（`app/src`）**0 命中** | **缺失**：扩散激活无落点（且缺 #6 的「关联标签」宿主） | 修代码 | 中 |
| 12 | L322–331「检索时取 top 2k … 紧随其后 k 条 → 竞争者,**分数减半**」；L512「Step 6 执行竞争抑制」 | `core/compile/param-ranges-derived.ts` L236–246（`mem_top2k_candidates` low2/high4，自标 `team-constructed`） | **缺失**：只有参数区间登记，**无抑制实现**（`grep -rn -E "抑制\|inhibit"`（`app/src`）仅 2 处衰减口径注释 + 1 处无关插件文案） | 修代码 | 中 |
| 13 | L320「遗忘度超过阈值(如 70)→ **进入模糊状态**」；L709「常规检索 只有**未模糊**的记忆」 | — `grep -rn -E "遗忘度\|fuzzy\|模糊"`（`app/src`）仅命中 `param-ranges-derived.ts` L107/L109/L113/L125/L251/L299 注释与单位串 | **缺失**：字段不存在 ⇒ 阈值无宿主，模糊通道无落点 | 修代码 | 中 |
| 14 | L361–367 三触发：情感强度 ≥8 ／ 连续 ≥3 轮 ／ `//记住`；L369–375 三级门槛 100/60/20 | `core/compile/param-ranges-derived.ts` L260–269（照录、`documented-direction`）；`app/src/cli/stage5.ts` L220「`consolidationThreshold: '桩 · 巩固门槛未载(待回查确认)⇒ 本轮不实现巩固判定',`」 | **缺失**：仅参数登记＋自认桩，**无巩固运行时**；且 L269 明写「本单未自行读 `记忆系统` L365–L367 原文」（证据等级＝**未转述**） | 修代码（本单已直读，可据此撤掉「未转述」标） | 中 |
| 15 | L405「1. **单次注入不超过 3 条**」（另 L395「不是全量加载」、L397–401 极简提示样例） | — `grep -rn -E "记忆注入\|memoryInjection\|injection.*memory"`（`app/src/core`）仅 `eight-steps.ts` L50–51；`core/injection.ts` 全文 0 处「记忆」 | **缺失**：≤3 条上限与极简提示形态均无落点 | 修代码 | 中 |
| 16 | L654「实际底色 = 基础值 经 成长值 变换   (滤镜,不是加法)」；L663「**表达**…**读实际底色,不读原始基础值**」 | — `grep -rn -E "实际底色\|底色"`（`app/src`）**0 命中** | **缺失**：定义与两个消费者（表达／评价）均无落点 | 修代码（须待所有者先认滤镜函数形式） | 中 |
| 17 | L145／L725「**核心记忆表(≤ 5 条)**」；L602–604 规则一「每条核心记忆携带一个 29 维偏移向量」、规则二「成长值 = 各条偏移之和」、规则三「整体封顶」；L476–477 §8.3 两次读 | `core/compile/param-ranges-derived.ts` L212–222（`mem_self_cognition_limit` 3–8）／L224–234（`mem_growth_recalc_period` 1–24 tick） | **缺失**：无表结构、无 ≤5 上限、无 29 维偏移、无求和与封顶（`grep -rn -E "coreMemory\|核心记忆"` 仅命中注释与 `basisRef`） | 先不管（`参数清单.md` L297–301 #88–#92 已登记**待定**） | 低 |
| 18 | L23–35「不是情绪去找记忆,是它们两个都被同一件事点亮」（评价层为共同上游） | `core/memory/activation.ts` L24「`return decayed + entry.useCount * config.usageBoost;`」；`library.ts` L72「`activation: entry.activation + usageBoost,`」 | **过度设计**：**每次「使用」直接加增益**的通路——资产侧检索词 `使用增益\|usageBoost\|使用计数`（`记忆系统.md` 全文）**0 命中** | 改文案（在 `记忆系统.md` 登记「使用增益」为已实现位点） | 中 |
| 19 | L39–49「非单调：编码前/中**损害**／编码后**增强**／**提取时一律损害**」 | `core/memory/library.ts` L47–49「`.filter(…).sort((left, right) => (right.activation - left.activation) \|\| left.id.localeCompare(right.id))`」 | **过度设计**：排序确定性规则（激活降序→id 升序）——资产侧检索词 `排序\|确定性\|降序`**0 命中**（属工程约束） | 先不管（工程必要，不必入文案） | 低 |
| 20 | L237「**遗忘度** 清晰度 —— 检索到的时候**有多清楚**」（观测语义） | `core/memory/library.ts` L33–35 `memoryCount`；L79–89 `activationOf`（L86「`throw new Error(\`记忆库中没有 ${id}\`);`」）；`types/memory.ts` L40「`readonly considered: number;`」 | **过度设计**：三条**观测/留档**辅助（条目数、单条激活值、参与比较数）——资产侧检索词 `条目数\|观测\|留档\|considered`**0 命中** | 先不管（留档需要，收尾再登文案） | 低 |

## 二、登记备查（不计数，非缺口）

- **阈值数值不属缺口**：`library.ts` L13「测试输入 · 非产品数值(文档只载「超阈值才被检索」的机制,未载阈值数值)」↔ 资产 L274 只给机制 ⇒ 一致。
- **团队构造区间**：`param-ranges-derived.ts` L108（`mem_forgetting_speed_dfdt` 自标 `team-constructed`）／L120（`mem_oblivion_span`）——**只有参数区间、无运行时曲线**；资产 L303–312 给的是曲线与 4 个实测点。属「参数件已登记、运行期未实现」，与 #1／#13 同源，不重复计数。
- **边界机检已在位**：`core/diary/index.ts` L5「本目录不得导入 `../memory/**`」↔ 资产 L419「接收**当前检索到的**记忆片段供检索后的激活值更新写回」——边界方向一致。

## 三、本模块最该先动的 3 条

1. **#1 激活公式口径（`activation.ts` L23 ↔ 资产 L252–253）**——它是检索／遗忘两节的共同底座，不定下来，后面 12 条缺失项都没有可对的口径。**优先级高。**
2. **#2 初始激活值来源（`library.ts` L27 ↔ 资产 L507）**——两件规格互斥（`记忆系统` 说由情感强度决定 vs `spec-stage5` 说统一值），属**所有者必须裁定**的一处，代码正在按后者跑。**优先级高。**
3. **#4 记忆→评价的 `memoryInjection`（`eight-steps.ts` L51 ↔ 资产 L429）**——代码里已有输入位却无人生产，资产称之为「记忆影响现在的**最短路径**」；这是**断边**而非未开工，修一处即可接通。**优先级高。**

---
本报告只作判定与出处登记；**条款解释权在所有者，本单仅具检索权与建议权**。未改动任何代码／资产／规格。
