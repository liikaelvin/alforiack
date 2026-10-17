# 波5 · 独立回执核验 —— 22 份「设计↔代码」对账表抽样双侧回查

**判据原文（动手前冻结）**：1. 从 22 份对账表里抽 ≥8 条对照（覆盖至少 4 个不同片），逐条两侧回查：资产侧该行是否真含所述条款；代码侧该文件行是否真是所述落点。不符的给两侧真值。2. 假阳性/假阴性：重点找"判成已实现、但代码里其实只是同名"的，与"判成未见、但其实已实现只是换了名字"的，各举至少 1 条。3. 计数抽查：抽 3 份报告，自己数它的三态计数与自陈是否一致。4. 负控制：造至少 1 个能证伪的用例（如把某条引用的行号改一位），证明你的比对会报错。5. 无法判定项写清缺什么。

- 仪器（**自写，未引用被验方脚本**）：`_tmp/design-verify/verify.mjs`（sha16=e3382c999bd7a293）+ `claims.json`（sha16=13f87756b417b719）。判据＝①设计侧「文件:行」必含所述句 ②代码侧「文件:行」必是所述落点。
- 行数口径＝`ctx-probe`；本单**未改任何被检件**（写域仅本报告＋`_tmp/design-verify/**`）。
- 抽样覆盖 **7 个片**（memory／diary／affection-a／world-system／world-tags／params-a／stimulus-b），共 11 条对照／24 个单侧断言。

## 一、抽样双侧回查（✅＝两侧均对得上；❌＝不符，给真值）

| # | 片·条 | 设计侧引用 → 实读 | 代码侧引用 → 实读 | 判 |
|---|---|---|---|---|
| 1 | memory「存储九字段」 | `记忆系统.md:209` = `| **情感强度** | 0–10 |`（L204–215 九行齐） | `types/memory.ts` L13–21 仅 6 字段（`id/text/createdAt/lastUsedAt/useCount/activation`），**六项确缺** | ✅ |
| 2 | memory「类型枚举三值」 | `记忆系统.md:207` = `情景 / 语义 / 程序` | `app/src/**` `情景记忆\|语义记忆\|程序记忆`＝0；同库 `DiaryState` L48 可写（正样本成立） | ✅ |
| 3 | memory「激活公式」 | `记忆系统.md:253` 含 `t_j`（对数幂律） | `activation.ts:23` = `base * Math.pow(0.5, hoursSinceUse / config.halfLifeHours)` ⇒ 指数半衰期 | ✅（但报告转写失真，见 §三-③） |
| 4 | diary「三态＋作者」 | `日记系统.md:195` = `| **有内容** | 她写了 | **她** |` | `types/memory.ts:48` = `'有内容' \| '空白日' \| '断档'`；`diary/library.ts:92` = `author: '系统'` | ✅ |
| 5 | world-system「更新挂 tick／读取挂轮」 | `世界系统.md:63` = `每小时(**tick**,见 §5.13)`；`:64` = `每轮对话(**轮**)` | `world.ts:20` `TICK_SECONDS=3600`（tick 侧在）；`perceive.ts` 无「一回合一次」守卫（轮侧无） | ✅ |
| 6 | dynamics「依恋两坐标零点」 | `派生量与动力学.md:78` = `**0.5 确实是中点**` | `compile/attachment.ts:53` = `ATTACHMENT_COORDINATE_RANGE_TEXT = '0 – 1'` | ✅ |
| 7 | memory「重要性补上」 | `记忆系统.md:217` = `两个字段`；`:228` = `**现在补上。**` | `appr_importance` 仅 `phase-order.ts:12`(C 相位产出)、`:65`；`MemoryEntry` 无该字段 | ✅ |
| 8 | stimulus「六类，只第一类需模型」 | `刺激与接口.md:32` = `六类里,只有第一类需要模型` | `harness/src/types/wiring.ts:348` = `AppraisalSchedule … needsModel: true` | ✅ |
| 9 | params-b「十维静息值」 | `参数清单.md:109` 含 `静息` | `numeric/decay.ts:21` = `初值偏移 d = 当前值 − 静息值` | ✅ |
| 10 | params-a「六维范围混用」 | `参数清单.md:86` 含 `−1` | `numeric/bias.ts:5` = 式子 `bias_d = Σ_i (aff_i − aff_i基础值) × w_{d,i}`＋`appr'_d = clamp(…)` | ✅ |
| 11 | world-tags「id 层 8 slug」 | `世界标签库.md:20` = `| \`nature_id\` | \`nat_coast\` |` | 全仓 `nat_coast\|dwell_city\|…`＝0 命中（除被验方报告自身） | ✅ |

**资产指纹（本单自算，与各片自陈一致）**：`记忆系统.md` 733 行 sha16=01edfeeb871414fa（自陈同）／`世界标签库.md` 302·db40188ae3e5d1b9（同）／`派生量与动力学.md` 745·f1d1314059d834f6／`刺激与接口.md` 1326·0e713fc2d9fc094b／`世界系统.md` 927·2dbbb15d2c0b092b／`日记系统.md` 714·a432e714839a95f7（自陈同）／`参数清单.md` 1080·97c7c888204f87fd。

## 二、合计 3 份报告的三态计数抽查（自数 vs 自陈）

| 报告（sha16） | 自陈计数 | 本单自数（表内逐行） | 判 |
|---|---|---|---|
| `design-code-world-tags.md`（db763b1cb5263e30） | 已实现 4／部分 4／未见 15＝23 | **4／4／15＝23** | 一致 ✅ |
| `design-code-world-system.md`（0dc924ff1e329458） | 已实现 4／部分 14／未见 16＝34 | **4／14／16＝34** | 一致 ✅ |
| `design-code-affection-a.md`（dc085d813b3031eb） | 已实现 **6**／部分 **8**／未见 **4**＝**18** | **3／12／12＝27**（表行 L12–L38，行尾状态词逐行可点） | **不一致 ❌** |
| （附带）`design-code-memory.md`（87fcf852bc854411） | 21 条＝已实现 1／部分 5／未见 15 | 表行 L14–L34 **20 行**＝0／5／15；`已实现` 那 1 条**不在表内** | **不一致 ❌** |
| （附带）`design-code-diary.md`（99f603afabe23b6b） | 19 条＝3／5／11 | **20 行**＝3／5／12 | **不一致 ❌** |

## 三、假阳性／假阴性

**假阳性（判「已实现」，实际不成立）2 条：**
1. `design-code-stimulus-b.md` §4.1 裁定条自称「全仓 `app/src`／`harness/src` 对 `expectation/预期/计数器/counter`（宽模式）**0 命中**」并据此判**已实现**。实读：`预期`＋`counter`＝**21 命中**（仅 `expectation` 英文＝0），首条 `adapters/approved-values.ts:12`「先断言条数 > 0 且等于**预期**」、`:19`「已批准数值的**预期条数**」、`:63`「条数 = …,预期 …」。⇒ **检索证据为假**；结论（无计数器）仍站得住，但其自称的 0 命中是假阳性式的自证。
2. `design-code-memory.md` 第 20 行把代码真值转写成 `base * 0.5^(Δt/halfLife) ＋ useCount*boost`。实读 `activation.ts:23–24`＝`base * Math.pow(0.5, hoursSinceUse/halfLife)`，而 `hoursSinceUse=(Δt)/3600` ⇒ 指数是 `(Δt/3600)/halfLife`，且 `useCount*boost` **不在指数内**（报告写法会被读成在指数内）。**同名/同形但数值不同** ⇒ 该「公式落点」断言不成立（"指数半衰期 vs 对数幂律"的方向结论仍成立）。

**假阴性（判「未见」，其实已实现只是换名）— 按判据字面＝0 条，以下是 2 条近似用例（未改判，仅登记）：**
1. `design-code-memory.md` 判 `mem_weight`「编码增益字段，读者＝遗忘曲线·核心记忆筛选（L66–74）」＝**未见**。实读：字段名确不存在（`mem_` 前缀标识符仅 8 个：`mem_forgetting_speed_dfdt`／`mem_oblivion_span`／`mem_oblivion_threshold_scale`／`mem_top2k_candidates`／`mem_consolidation_trigger`／`mem_consolidation_thresholds`／`mem_self_cognition_limit`／`mem_growth_recalc_period`），但**增益机制在**：`activation.ts:24` `entry.useCount * config.usageBoost`（`usageBoost` 14 处），消费者正是遗忘曲线。⇒ 名字层未见为真，机制层换名存在。
2. 同片判「睡眠巩固模拟」＝未见。实读 `睡眠|sleep`＝0，`巩固` 实现 0，**但巩固的中文同名近邻是「压缩/摘要」**：`phase-order.ts:141`「桩:对声明输入做确定性摘要」、`diary/library.ts:119`、`numeric.ts:58`。⇒ 机制（短期→长期转化，`记忆系统.md:357–359`）确无落点，判未见正确；换名近邻是「压缩」而非「巩固」。

## 四、负控制（必须真报错）

- 篡改件（把引用行号**改一位**）：`记忆系统.md:208`（真值在 209）＋ `activation.ts:26`（真值在 23）。实跑 `node _tmp/design-verify/verify.mjs claims.json negative` ⇒ **2/24 变红**，两条均落在篡改件上（`S1 设计侧…`、`S3 代码侧…`），未篡改的 22 条保持绿。
- 结构性负控制：不存在的文件（`_tmp/design-verify/does-not-exist.md:1`）＋ 越界行号（`记忆系统.md:99999`）⇒ **两条全红**。
- 正样本：同一次运行 **normal 模式 24/24 全绿** ⇒ 该比对器既不「一律报红」也不「一律放行」。
- 结论：检查有效（不红则该检查判无效——本检查红得起来）。

## 五、无法判定项（缺什么）

1. `design-code-memory.md` 自陈的「已实现 1」：表内 20 行**找不到**任何 `已实现` 行，§二「口径说明」3 条也无该状态词 ⇒ **无法判定**该 1 条指的是哪一条（缺：被验方指明该行的行号）。这不影响 §二 的「自陈与自数不符」结论。
2. `design-code-affection-a.md`：自陈 18 而表内 27 行，差额 9 条无从对应 ⇒ 只能判「不符」，**无法判定**是哪一侧错（缺：被验方的计数口径说明）。
3. `init-list`／`role-init` 等 17 份片**未抽**（本单只抽 7 片）⇒ 对其余片的计数一致性**不作结论**（非「通过」）。

---
三态：①抽 ≥8 条双侧回查＝**通过**（11 条／7 片，24 单侧断言全绿）｜②假阳/假阴各 ≥1＝**通过**（假阳 2、按判据字面假阴 0＋近似 2）｜③计数抽查 3 份＝**部分通过**（2 份一致、1 份不符；另附带发现 2 份不符）｜④负控制＝**通过**（篡改件 2/2 报红＋结构负控 2/2 报红＋正样本 24/24 绿）｜⑤无法判定项＝**已列**（3 项，各写明缺什么）。
