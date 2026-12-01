# 规格 · 情绪 v4（九维 · 评价七数 · 惊讶瞬时）

**立件**：架构·规划（run「H178/H179 · 情绪 v4」，2026-11-10）。**性质**：产品规格，把所有者定稿落成可机检口径；解释权在所有者。
**所有者定稿原话**（逐字）：「去掉期待，惊讶改成瞬间状态：存在一轮，不拉动，瞬时变化。」「改成 9 维。」「权重本来就该是独立的…这些不应该我们提供给模型，模型拿到了维度状态自己就会符合这部分状态」「唤醒 = max（九维）」「完事了这不」

## 1 · 九维（去 `emo_anticipation`）

| # | 维 | id | 性质 | 更新 |
|---|---|---|---|---|
| 1–6 | 喜／悲／接纳／厌恶／恐惧／怒 | `emo_joy` `emo_sadness` `emo_acceptance` `emo_disgust` `emo_fear` `emo_anger` | 持续 | `level += d_x × coeff`，clamp 0–1 |
| 7 | 惊讶 | `emo_surprise` | **瞬时** | 只写当轮字段，不累积 |
| 8–9 | 趋近／疏离 | `emo_approach` `emo_distance` | 持续 | **不由七数拉动**（不在 `PULL_PAIRS`） |

- 权威顺序与 id：`app/src/core/emotion9.ts:23-33 EMOTION9`；值域 0–1：`emotion9.ts:45 LEVEL_RANGE`；拉动配对：`emotion9.ts:48-55 PULL_PAIRS`（只有六对，趋近/疏离不在内）。
- `emo_anticipation` 从 `app/src/core/numeric/approved-config.ts:16-28 EMOTION_DIMENSIONS`（第 25 行）与 `app/data/parameters.json:265`（静息值 index 17）**移除**，见 §6 迁移说明。

## 2 · 编码器输出 7 个数

- 六推动维 `d_joy d_sadness d_acceptance d_disgust d_fear d_anger`：**每维推入量** −1…+1（0＝没被推，负＝往回推）。
- 一个瞬时量 `surprise`：0…1，**不带好坏**；`null` ＝判不了，**不补 0**。
- 权威件：`app/src/core/appraisal-delta.ts:20`（六键）、`:24,27-36`（`surprise`）、`:39-41`（两个值域）、`:65-103 parseAppraisalDelta`（多键／缺键／非有限数／越界一律点名抛）。
- 提示词只给「她刚收到的那一句话」，不给档案、不给记忆、不给权重（`appraisal-delta.ts:52-62`）。

## 3 · 惊讶：瞬时状态（四条硬口径）

1. **只存一轮**：写在当轮字段 `instantSurprise`（`emotion9.ts:99-108`）；轮末 `clearInstant`（`emotion9.ts:114-116`）清空 ⇒ 次轮 `null`，不残留。
2. **不累积**：`levels` 键集只有八个持续维，结构上没有惊讶（`emotion9.ts:64-72,85-93`）。
3. **不拉动**：`pushesOf` 只遍历 `PULL_PAIRS`，`pushes` 里没有 `emo_surprise`（`emotion9.ts:120-128`）。
4. **不进价性／不进 valen**：不参与任何正负分组求和（`valen` 一类量按 §6 整体作废）；`surprise === null` 时不参与任何求和与 max（`null` ≠ 0）。

## 4 · 表达：九维原样给模型，不再传派生量

- 情绪段给**九维原值**（含当轮惊讶）；维名与数值原样，不改名、不折算、不给权重表、不给档位映射。
- **不再传派生量**：`emo_valence`／`emo_ambivalence`／`emo_arousal` 不再作为「她此刻的整体感受」材料进提示词；`app/src/core/prompt/render.ts:40-52` 的 `derived` 段停用——该段的解读句（「正负基调决定整体色调，内心拉扯表示她自相矛盾，激活程度表示她有多紧绷」）是派生量的说明书，随量一并作废。
- 理由（所有者口径）：模型拿到维度状态自己就会符合该状态；再喂一套派生口径等于把我们构造的权重塞进模型。

## 5 · 唤醒 `emo_arousal = max(九维)`

- 一次 max，覆盖八个持续维＋当轮惊讶（`surprise !== null` 时计入，计 `instantSurprise`）。
- 值域 [0,1] 自动成立（九维本身 clamp 0–1）⇒ **不再需要**静息基线、`0.55 +`、负载表、二次 clamp。
- 三个数值消费者改读这一个量：`app/src/core/memory/atom.ts:116-120`（记忆原子唤醒）、`app/src/core/heartbeat.ts:37-44`（档位）、`app/src/core/numeric/bandwidth.ts:30-41`（`c = 1 − arousal`）。接线前它们分别读 `ctx.derived['emo_arousal']` 与调用方注入的 `arousal`。

## 6 · 退役清单（作废理由与影响面）

| 项 | 位置（证据） | 作废理由 | 影响面 |
|---|---|---|---|
| `vad.pn_weights` | `core/numeric/vad.ts:35,55-76`；`compile/derived-blockers.ts:33` | 权重是我们提供给模型的口径，所有者已否；九维原样表达后 P/N 无消费者 | `emo_valence`／`emo_ambivalence` 两行消失：`derive/live-derived.ts:99-104`、`compile/derived-current.ts:134-135`、`expression-derivation.ts:24-25,83` |
| `vad.arousal_loads` | `core/numeric/vad.ts:5,11,42-52`；`adapters/vad-loads.ts:1-40`（`app/data/vad-loads.json`） | 唤醒改 max 后负载不参与；负载值文档本就未载（`derived-blockers.ts:32`） | 句长／动作密度的 `vad.arousal_loads` 阻塞解除（`derived-blockers.ts:59-60`）；`compile/derived-current.ts:136,171` 的 arousal 换算式 |
| `emo_valence`／`emo_ambivalence` | 同上 | 派生量，无独立依据；九维原样给模型后不需要「整体感受」中转 | 见上两行；另 `adapters/snapshot-entry.ts:238-241`、`cli/init-first.ts:126,145` 的 VAD 断面三量 |
| 评价六维→情绪映射 | `numeric/appraisal-emotion.ts:1-16`（`raw = b + ΣW·f`、`FIRST_PAIR_EMOTION_IDS` 八维）；`numeric/emotion-mapping.ts:47`（「期待」行 L303） | 与「九维由七数直接推进」重复且互相打架；一套输入两个算子必冲突 | 旧六维调用点清零（判据⑤）：`core/pipeline.ts:738`、`adapters/ui-api-wired.ts:808`、`core/numeric/handlers/appraisal.ts:38`；`core/appraisal.ts:180 appraise()` 随之退役 |
| `emo_anticipation` | `approved-config.ts:25`、`parameters.json:265`、`param-ranges.ts:92`、`vad.ts:35,47`、`vad-loads.ts:31`、`id-authority.ts:32`、`window-drift.ts:29`、`window-stats.ts:39`、`affection-impact.ts:28`、`emotion-mapping.ts:47`、`preset-axis.json:191`、`preset-library.json`（4 处）、`eval-emo-coefficients.json:27`、`proactive-config.json:49` | 所有者定稿「去掉期待」 | 判据③要求全库 0 命中（现读数：`app/src` 13 处、`app/data` 63 处，2026-11-10）；`affection-impact.ts:28` 把 `aff_longing` 驱动到期待维，需另择替代（**登记为下游待定，本规格不代定值**） |

**迁移说明（`emo_anticipation` 去维）**：v3 断面里的 `character.emotion.emo_anticipation` 值**丢弃**，不并入 `emo_approach`、不摊到别维——凭空并入就是伪造读数；旧断面读取时该键按「未载」处理并记一条迁移日志；静息值不再提供（`parameters.json` 该条移除）。本规格之外**只许迁移说明**出现该 id。

## 7 · 接线面（口径由本规格定，改动由实现任务做）

- `app/src/core/pipeline.ts`：评价步由 `appraise()`（`:738`）改为 `parseAppraisalDelta` 的七数（**固定桩**喂数，不调模型）；情绪步用 `emotion9.applyDelta` 推进九维；轮末 `clearInstant`；`arousalNow`（`:690-692`）改 `max(九维)`。
- `app/src/core/turn-context.ts`：`pushes` 用 `emotion9.pushesOf`（`:120-128`）；`headrooms` 用 `headroomsOf`（口径未批准，见 `app/reports/h177-appraisal-delta.md` 未决项 2）；`derived` 段不再写 §6 退役量。
- **不改**：意群层、遗忘曲线（`numeric/window-drift.ts:29` 只摘 `LONGING` 里的 id，算式不动）。

## 8 · 验收（可机检，逐条贴读数）

1. 端到端一轮：一句话 ⇒ 7 数 ⇒ 九维更新 ⇒ `emo_arousal = max(九维)` ⇒ `memory/atom` 与 `heartbeat` 取到**真实值**（贴读数）。
2. 惊讶：本轮有值、次轮 `null`（贴两轮读数）。
3. `grep -rn emo_anticipation app/src app/data` **0 命中**（结果原样贴出；唯一允许地点是本件 §6 迁移说明）。
4. 案例 28 句跑完，九维轨迹**不顶天**（无维长期 =1）**不贴地**（无维长期 =0）（贴轨迹表）。
5. `grep -rn "appraise(" app/src` **无生产调用点**（结果原样贴出并说明）。
6. `node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` 与 `node app/scripts/check-layers.mjs --root .` 均 **exit 0**。

**纪律**：不调模型（固定桩）；不改意群层／遗忘曲线；先写最小报告再收尾，报告 ≤70 行。
