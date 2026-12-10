# CPED 标注映射表（spec-cped-mapping）

对象：`_models/corpus/cped-{train_split,test}.csv` → `_models/corpus/cped-normalized.jsonl`。
范围：**只做标注同化**，不跑工序（不切事件、不判承接、不评分）。

## 0 · 口径

1. `kind` 恒为 `"speech"`：CPED 全部是台词，**不判** thought/narration（不许凭空造内心独白）。
2. `t` 是**合成秒**，每行带 `"tSynth":true`：对话内按 `Utterance_ID` 序号每句 **+20 s**；对话之间按 `Dialogue_ID` 排序每段起点 **+4 h（14400 s）**，首段起点 0。CPED 无真实时间戳，**此 `t` 不可当下游真实时间用**。
3. 情绪源＝`src.emotion`（13 类）；`src.sentiment`（positive/neutral/negative）只作旁证，不单独定维。
4. 映射原则：**有依据才给维**；只知效价、不知具体情绪的一律记「无法映射」，不摊派、不硬塞多维。
5. 语料行里**不写**映射后的九维数值（本单的 `src` 只保留 CPED 原标注）：维度由下游工序按本表换算/使用时再落，避免把「映射规则」冻成「读数」。

## 1 · 情绪 13 类 → 我们的九维

计数＝train＋test 合计（121,625 句）。

| CPED Emotion | 句数 | 占比 | 归属 | 理由 |
|---|---:|---:|---|---|
| happy | 6,151 | 5.06% | `emo_joy` | 正效价高唤醒的「高兴」，与喜同义 |
| relaxed | 9,617 | 7.91% | `emo_acceptance` | 低唤醒正面、无具体对象，是「接受现状/松弛」而非喜的兴奋；只给一维，不双写给 joy |
| grateful | 237 | 0.19% | `emo_acceptance` | 感恩＝受惠后的接纳与认同，不是主动愉悦 |
| astonished | 3,863 | 3.18% | `emo_surprise` | 惊讶；我们的 `emo_surprise` 在规格里也是瞬时维（`team/spec-emotion-v4.md` §1） |
| sadness | 2,747 | 2.26% | `emo_sadness` | 同名同义 |
| depress | 12,609 | 10.37% | `emo_sadness` | 抑郁/低落与悲伤同维、程度更深；不另立维 |
| fear | 2,852 | 2.34% | `emo_fear` | 同名同义 |
| worried | 7,631 | 6.27% | `emo_fear` | 担忧＝低强度恐惧，与 fear 同维；强弱差留给工序用上下文定，本表**不代定数值** |
| anger | 16,431 | 13.51% | `emo_anger` | 同名同义 |
| disgust | 1,788 | 1.47% | `emo_disgust` | 同名同义 |
| neutral | 39,749 | 32.68% | **无维**（显式） | CPED 明标中性 ⇒ 落成「九维全 0」，属**有归属**，不是无法映射 |
| positive-other | 5,674 | 4.67% | **无法映射** | 只知效价正，具体情绪未标；塞 joy 即伪造读数 |
| negative-other | 12,276 | 10.09% | **无法映射** | 同上（只知效价负） |

逐维落点（供工序读）：`emo_joy` 6,151 ／ `emo_sadness` 15,356 ／ `emo_acceptance` 9,854 ／
`emo_disgust` 1,788 ／ `emo_fear` 10,483 ／ `emo_anger` 16,431 ／ `emo_surprise` 3,863 ／
`emo_approach` 0 ／ `emo_distance` 0。

九维里 `emo_approach`／`emo_distance` **CPED 无对应标注 ⇒ 全 0、无法映射**（不拿 sentiment 顶替）。

**无法映射清单（合计 17,950 句／14.76%，不并入任何维）**
- `positive-other` 5,674（4.67%）
- `negative-other` 12,276（10.09%）

处置建议（不代裁，供工序与所有者定）：下游若需要这两类的用法，只能读 `src.sentiment` 的极性，
或在该工序里另打标签；**不许**把它们并进 `emo_joy`／`emo_sadness` 来「凑覆盖率」。

## 2 · DA → 启／承／转 参考

弱先验，只供事件切分参考（`team/spec-pipeline-steps.md` 第 2 步），**不据此强制切分**。

| DA | 句数 | 倾向 | 说明 |
|---|---:|---|---|
| question | 23,179 | **启**（强） | 问句抛出新话头/索求信息，最典型的开局 |
| command | 1,582 | **启**（强） | 命令开启新动作或新要求 |
| greeting | 220 | 启（弱） | 会话开场边界，起换的锚点 |
| conventional-closing | 507 | 转（弱） | 收束边界：本段结束、下一段另起，作事件「收口/换段」信号 |
| answer | 4,004 | **承** | 回答必承接前一问，是承的最纯样本 |
| acknowledge | 1,514 | 承（强） | 确认/回应对方，无新内容 |
| agreement | 530 | 承 | 附和，立场不变 |
| thanking | 478 | 承 | 承接对方行为后的回应 |
| appreciation | 280 | 承 | 同上 |
| comfort | 703 | 承 | 承接对方情绪，是回应不是开局 |
| apology | 505 | 承 | 回应冲突并试图缓和；转不转看后一句，本表只记承 |
| disagreement | 740 | **转** | 抵触/否定对方，话线拐向对立 |
| reject | 543 | **转** | 拒绝＝明确的转向信号 |
| statement-non-opinion | 52,669 | 中性 | 陈述事实，可启可承可转，**靠上下文**，不给倾向 |
| statement-opinion | 29,358 | 中性 | 同上（表观点，仍然上下文决定） |
| irony | 914 | 中性 | 反讽的真实意图必须靠上下文 |
| quotation | 795 | 中性 | 引述他人话，与当前话线关系不定 |
| interjection | 778 | 中性 | 语气/感叹，只说「有反应」不说方向 |
| other | 2,326 | 中性 | 原标注即未分类 |

给工序的用法：只在**首句**与**相邻句**两端取这条先验（`question/command` 首句⇒偏启，`answer/acknowledge` 紧随⇒偏承，
`disagreement/reject` 出现⇒提示转），拿到上下文证据就以后者为准；**中性项（合计 86,840 句／71.4%）不提供任何切分依据**。

## 3 · 大五 → 我们的说话人档案

| CPED 列 | 落到我们哪 | 用法 |
|---|---|---|
| `Gender`（female 56,382／male 51,633／unknown 13,610） | `profile.gender` | 原样保留字符串，不猜 |
| `Age`（young 74,091／middle-aged 25,173／teenager 5,605／elderly 2,882／children 264／unknown 13,610） | `profile.age` | 原样保留年龄段，**不折算成数字年龄**（CPED 只给段） |
| `Neuroticism` `Extraversion` `Openness` `Agreeableness` `Conscientiousness`（high/low/unknown） | `profile.big5.{neuroticism,extraversion,openness,agreeableness,conscientiousness}` | 原样保留 high/low/unknown |

**先不用的部分（明确不用，不是漏做）**

1. **五维都不进我们的数值层**：`grep -rin "big5\|neuroticism\|agreeableness" app/src app/data` → **0 命中**，
   `team/spec-*.md` 除本件外亦 **0 命中**（2026-11-11 实测，命令见 §4）：产品侧没有大五字段可落。
2. **不换算成 0–1 数值**：high/low 是相对分档，没有分位点/常模，换算出来的数就是编的。
3. **不映射到 `aff_attach_anx`／`aff_attach_avo`**（`app/data/init-s3-prototypes.json` 的两轴）：大五特质与依恋焦虑/回避不是同一构造，换算即伪造。
4. **`unknown` 不插补**：五列 unknown 各 13,111–13,158 行（约 10.8%），一律保留 `unknown`，不按同说话人众数填。
5. `profile` 是**句级冗余**（CPED 每行都重复同一角色的属性）：同一 `src.tv` + `speaker` 下属性恒定，下游若要做「说话人档案」按 (tv, speaker) 去重取值，不要按行累加。

## 4 · 复算方式

```
python _tmp/h202-norm/normalize.py   # 重生成 jsonl 与 stats.json（只读输入，写前写后对 CSV 取 sha256 比对）
PYTHONIOENCODING=utf-8 python _tmp/h202-norm/check.py > _tmp/h202-norm/check.json   # 独立复核：计数/tSynth/字段/t 递增/情绪归属
```
