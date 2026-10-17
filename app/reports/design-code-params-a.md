# 设计↔代码 覆盖对账 · 参数清单 第 1–3 节（片 A）

- 基准：`参数清单.md`（字节 57278／行 1080；sha256_16=`97c7c888204f87fd`，`ctx-probe` 口径）。
- 切片＝一级标题 §一、§二、§三（L12–L113）：含 `## 1.1`（L14）、`## 1.2`（L70）、`## 3.1`（L96）、`## 3.2`（L105）四个 `##` 节。
- 口径：“条款”＝切片内带公式／阈值／权重／枚举／定值状态的条文（表格行 L86–L112 共 10 条，#1–#10）。
- 证据等级：下列各行均为**查到**（文件＋行号）；**未转述**项在行内明写。只报不改，无修改建议。

## 对账表

| 条款（`参数清单` 行号） | 代码落点（文件:行） | 三态 |
|---|---|---|
| **#1 六维取值范围** `[−1,+1]` 与 `[0,1]` 混用（L86；框架 ✅） | `app/data/parameters.json` index 1–6 `range`（前 3 项 `[-1,1]`／后 3 项 `[0,1]`）；`app/src/core/compile/param-ranges.ts` L48–49 两条口径注 ＋ L53–56 band 1–6 | **已实现** |
| **#2 评价偏见强度** `bias = Σ(aff − aff基础值)×w`（L87；人格 ⚠️） | `app/src/core/numeric/bias.ts` L5 式子／L22 `BIAS_DIMENSION_COUNT=6`／L55–81（任一元留空 ⇒ `undetermined('appr.bias_w')`）；`undetermined.ts` L69–73；`param-ranges.ts` L176–179（GAPS index 29 `appr_bias`）；`data/approved-values-stage3.json` L298+（`appr.bias_w` 36 元列在 `notProposed`） | **部分实现**（形状＋未定登记在；`w` 各元值未见） |
| **#3 评价→情绪八维映射权重** 约 6×8（L100；框架 ⚠️） | `app/src/core/numeric/eight-steps.ts` L48–53（第 2 步＝代码侧；“四个加项都要在场”，公式“由调用方注入”） | **部分实现**（步骤槽位在；权重值未见，全库无对应未定 id） |
| **#4 第五对输入权重 5 个**（渴望/焦虑/回避/喜悦/恐惧）（L101；框架 ⚠️） | `eight-steps.ts` L57–62（第 3 步；“第五对必须由前八维与感情共同产生”，公式注入）；`app/src/core/numeric/vad.ts` L10／L36 `FIFTH_PAIR` 只声明“不参与 P/N／A/D” | **部分实现**（槽位在；5 个权重值未见） |
| **#5 恐惧/愤怒阈值**（一条线在应对潜能上，位置由可控性移动）（L102；框架 ⚠️形状已定） | `app/src/core/numeric/dynamics.ts` L104–124 `thresholdUnderAnxiety`（`θ_base`/`θ_min`＋下移函数由调用方注入）；`undetermined.ts` L44–49 `impact.theta`；`data/approved-values-stage3.json` L104–115 `impact.theta={base:0.6,min:0.35}` | **部分实现**（阈值线已定值、下移形状未载；**驱动量对不上**：搜 `可控性`／`应对潜能`／`coping`／`controllab`（src＋data，宽模式）**0 命中**，代码用的是「焦虑」） |
| **#6 惊讶的效价贡献＝0**（L103；框架 ✅） | `app/src/core/numeric/vad.ts` L8 注／L32–34（负向 4 维；`NEUTRAL_DIMENSIONS=['emo_surprise']`）＋L104–126 `composeVad` 不把惊讶计入 P／N | **已实现** |
| **#7 十维静息值** 10 个零点（L109；人格 ⚠️） | `app/data/parameters.json` index 10–19（组＝情绪静息值）；`param-ranges.ts` L85–94 band 10–19（note 引“静息值越高＝安静时也不落零位”）；`app/src/core/numeric/decay.ts` L2／L21（`d = 当前值 − 静息值`，值由调用方给）；`app/src/core/numeric/regression.ts` L18（“基础值…不是未定项，由调用方给”） | **部分实现**（槽位＋口径在；10 个零点值未见——`静息`／`rest` 在 `approved-values-stage3.json` 0 命中） |
| **#8 每轮的更新速率**（“情绪跟随评价的快慢”）（L110；框架 ⚠️） | `data/approved-values-stage3.json` L128–236（`emo.decay_rate.<dim>` 十维已批准值）；`app/src/core/numeric/decay.ts` L20–85；`undetermined.ts` L21–25；`app/src/core/compile/param-ranges-derived.ts` L128–186 | **部分实现**（十维速率值在，但口径＝**拉回静息值** `d·r`；“跟随评价”这一通道未见） |
| **#9 惯性残留的比例**（上一轮位移带入本轮）（L111；框架 ⚠️） | `eight-steps.ts` L51（第 2 步输入 `previousDisplacement`）／L53（“惯性残留必须有位置”，公式注入）；`dynamics.ts` L32–57（`推动 = 原始推动 × k × g(d)`，`g(d)=1/(1+β·d)`）；`undetermined.ts` L33–43 | **部分实现**（槽位＋β／k 在；搜 `惯性`／`inertia`／`残留`——“残留比例”本身的定值未见） |
| **#10 世界调制幅度**（天气 7 种 × 时段 8 段）（L112；框架 ⚠️落点已定、幅度未定） | `param-ranges-derived.ts` L200–210 `mod_world_on_decay` 0.5–1.0 倍（上界由“变慢”方向推出）；`app/src/core/world/weather.ts` L7／L21（**权重数值＝世界预设库内容 ⇒ 已挂起**，须由调用方传入）；`core/world/world.ts` L40、L98；`core/perception/perceive.ts` L26（调制信号只表达环境量、不含幅度） | **部分实现**（方向＋倍率区间在；7×8 的幅度值未见；“时段”在 `app/src` 仅 `core/phase-order.ts` L10 一处提及，无 8 段枚举） |

## 计数

- 已实现 **2**（#1、#6）；部分实现 **8**（#2–#5、#7–#10）；未见（整条）**0**。
- “部分实现”统一含义＝代码侧有落点（公式／槽位／未定 id／已批准值）而**条款所指的那个数或口径不齐**；差在哪已逐行写在表内。
- 无正样本可举的整条“未见”不存在于本切片；子句级未见的宽搜词已逐条列出（`可控性`／`应对潜能`／`coping`／`controllab`；`静息`／`rest`；`6×8`／`映射权重`／`emo8`＋weight）。

## 缺口性质（一句话，只挂账）

- 本切片最值得注意的一条：**#5 的驱动量与文档不一致**——文档写“位置由**可控性**移动”，代码与已批准数值走的都是**焦虑**（`thresholdUnderAnxiety`＋`impact.theta`），且“可控性”在 `app/src`＋`app/data` 宽模式 0 命中；这是**口径错位**，不是缺一个数。

## 附注（文档内部一致性的观察，不影响上表判定）

- L87 表行给 #2 的状态是「⚠️（形状已定）」，而 L89 紧邻正文写“它现在完全没有形状”——两处口径不一，属文档侧自述冲突，此处只登记。

## 片段说明

- 未读取本资产的其他节（§四以后）；未读取他人报告；未改任何资产／代码／账本。
- 报告本身可复核：所有行号取自 `grep -n`／`sed -n` 直读，指纹见文件头。
