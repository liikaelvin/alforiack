# 设计↔代码 覆盖对账 · 波1 · 定义层.md

- 资产切片＝`定义层.md` **全部**（`##` 节共 11 个，逐节读；未越界读其它文档）
- 体积（ctx-probe 口径）：`定义层.md | 字节=37209 | 行=758 | sha256_16=23c51bb070321000 | token粗估=18605 | 占32K=57%`
- 代码侧口径：`app/src/**`、`app/data/parameters.json`、`app/selfcheck/**`、`app/verify/*.mjs`（排除 `.task139-build/` 等构建副本）
- 只读对账，未改任何资产／代码／账本
- 三态计数：已实现 11 · 部分 10 · 未见 12（合计 33 条）

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 定义模板八槽（量什么/排他/判定依据/范围/由什么算出/时标/边界情形/表现）L116–126 | 未见：无槽位结构；`grep 量什么\|判定依据\|边界情形\|槽位\|template` 全库无命中（`排他` 命中处＝`cli/stage8.ts:226` 排他**闸门**，不是槽位） | 未见 |
| 派生量缺「升/降」两项不算缺项、时标填「继承自来源」L140–141 | 未见：无模板机检可豁免 | 未见 |
| **时标 ≠ 时基**（时标＝心理时间尺度／时基＝步·轮·tick）L66–70、L424–426 | `app/src/types/time.ts:54`（`TimeBaseKind='step'\|'turn'\|'tick'`）；`app/src/core/phase.ts:4–5`（相位不是时基）；`app/src/core/phase-order.ts:20` | 已实现 |
| 「表现」判据＝推不出来的才给；定性解释不许进注入 L171–179、L193 | `app/src/core/expression.ts:8`（不携带任何定性解释，不出现「高/低」标签）、`:48`（selector 维）；注入形态见 `:69–74`（`renderExpression`） | 已实现 |
| 「表现」三态处置：留／删／**移到 `obs_`** L175–179 | 未见：`grep 观测量\|可计数\|可二分﹨obs_` 在 app 全域 0 命中 | 未见 |
| 三类量「表现」的含义与合格判据（注入=推不出来／派生=有人读／观测=可计数）L217–233 | 未见：无按量类型分派的判据表 | 未见 |
| 情绪十维 0 – 1、0＝该情绪不存在（§五 L720） | `app/src/core/compile/param-ranges.ts:85–94`（#10–19 全部 0–1，照录） | 已实现 |
| 冲突①「信任」同名两处（情绪 10 维之一 vs 感情层）L252–258 | `app/src/core/id-authority.ts:38`（仅 `aff_trust`）；`emo_` 十维表 `:25–34` 无信任维 ⇒ 代码界面只剩一个 | 部分 |
| 层级混淆①VAD 由前四对 8 维合成、**第五对不参与** L274 | `app/src/core/numeric/eight-steps.ts:67–69`（requirement 明写第五对不参与）；`app/src/core/numeric/vad.ts:9–11` | 已实现 |
| 层级混淆②依恋安全是**派生**量、不是可独立更新的状态 L275、L611、L623 | `app/src/core/numeric/compose.ts:16`（`attachmentSecurity=(1−anx)(1−avo)`）；`app/data/parameters.json` 无 `aff_security` 行 | 已实现 |
| 派生量必须标明是派生的 L277 | `app/src/core/compile/param-ranges-derived.ts:21`（不冒充参数表行）；`app/src/core/compile/scope.ts:58`（`RULE_PARAM_IDS`）——只管派生**参数**，派生**变量**无标记表 | 部分 |
| `aff_attach_anx` 值域 0 – 1、中点为 0.5（强度量）L296–297 | `param-ranges.ts:59–61`（#5，照录 `变量列表` L105）；中点未落为任何常量，且 #5 note 明写「只作区间、**不取中点**」 | 部分 |
| `aff_attach_anx` 升 3 条（满足任一）／降 3 条（**全部**满足）L299–315 | 未见：无升/降条件表或其消费者 | 未见 |
| `aff_attach_anx` 时标＝中短期（数小时–数天）L318、L421 | `param-ranges.ts:96–103`（#22 `rate_attach_anx` 带 0.02–0.05，出处为 `参数清单`/`人格分类`，非本条时标） | 部分 |
| `aff_attach_avo` 值域 0 – 1、中点 0.5 L359 | `param-ranges.ts:72–74`（#6，照录 `变量列表` L106）；`app/src/core/compile/attachment.ts:53` 值域文本「0 – 1」；中点同上未落 | 部分 |
| `aff_attach_avo` 升 3 条／降 4 条 L361–380 | 未见 | 未见 |
| `aff_attach_avo` 时标＝长期（数周–数月）L388、L421 | `param-ranges.ts:105–113`（#23 `rate_attach_avo_internal`） | 部分 |
| 后果一：不能有「通用好感度」、输入不许笼统加分 L428–438 | 未见：`grep 好感度\|分流﹨classifyInput` 全库 0 命中 | 未见 |
| 后果二：**双通道** `#84i` 内部侧／`#84e` 表达侧 L485–490 | `app/data/parameters.json` #23 `rate_attach_avo_internal`／#24 `rate_attach_avo_expression`；`param-ranges.ts:105、114`；`id-authority.ts:58–59` | 已实现 |
| 后果二连锁：最小独立集 31 → 32 L496–499 | `app/src/core/compile/scope.ts:15`（`PRODUCTION_COUNT=32`）、`:18`（29）、`:21`（3）、`:73`（`countsAreConsistent`） | 已实现 |
| 后果三：两种输入走两条路 ⇒ 只能由**两个**变量承接 L505–513 | `app/src/core/compile/attachment.ts:44`（`ATTACHMENT_COORDINATE_IDS` 两坐标） | 已实现 |
| 后果四：焦虑高→调**衰减速度**／回避高→调**表达通道** L515–522 | `param-ranges-derived.ts:304`（`anx_decay_modulation_branch`＝**待裁项**，两支未定）；回避→表达的调制参数未见 | 部分 |
| 后果五：输入按类型分流表（9 行：↓焦虑 3／↓回避 3／↑焦虑 2／↑回避 2）L550–560 | 未见：无输入类型枚举、无分流器 | 未见 |
| §4.4 结论：两个维度（焦虑／回避），不是一个标量 L570–591 | `app/src/core/compile/attachment.ts:44`（两坐标并列，未以单标量代替） | 已实现 |
| §4.5 感情层＝6 状态量 + 1 派生量，`aff_trust` 关于对方 L593–624 | `app/data/parameters.json` #1–#6；`compose.ts:16`；`id-authority.ts:36–41` | 已实现 |
| §4.6一 `exp_address_form` 是**三路选择器**（默认／直呼／防御式）L633–646 | `app/src/types/expression.ts:40`（`AddressFormChoice`）；`app/src/adapters/file-inputs.ts:84–91`（只接受三个权威名）；`expression.ts:48`（kind=`selector`） | 已实现 |
| §4.6一 优先级合成规则（1 焦虑超阈→防御式；2 回避低于阈且情绪强度高→直呼；3 默认）L650–659 | 阈值参数在：`parameters.json` #7 `addr_threshold_anx`／#8 `addr_threshold_avo`／#9 `exp_address_thr_emo`，`id-authority.ts:50、55、56`；**三个阈值无任何消费者**，判定分支未见 | 部分 |
| §4.6二 **新增 `obs_` 观测量层** L677–701 | 未见：`grep obs_` 覆盖 `app/src`＋`app/data`＋`app/selfcheck`＋`app/verify` ⇒ **0 命中** | 未见 |
| §4.6二 L1–L5 层前缀表（`appr_`/`emo_`/`aff_`/`exp_`/`obs_`，`obs_` 不注入）L690–696 | `app/src/core/id-authority.ts:24`（情绪层 L2）、`:35`（感情层 L3）、`:42`（表达层 L4）＋各前缀登记；L1 `appr_` 无分层登记；`obs_` 缺 | 部分 |
| 感情 6 维**按维标**：亲密/承诺/信任 −1–+1；渴望/焦虑/回避 0–1（§五 L723） | `param-ranges.ts:53–56`（#1–#4）＋`:59、72`（#5/#6，0–1） | 已实现 |
| 评价 6 维范围 −1–+1 / 0–1「混用」（§五 L724） | 未见：评价六维仅作八步输入组名出现（`eight-steps.ts:44、51`），`parameters.json` 无评价维范围行 | 未见 |
| VAD：效价 −1 – +1；唤醒 0 – 1（§五 L722） | `app/src/core/numeric/vad.ts:11`（`arousal=min(1, Σ 负载×维度)` 上界在）、`:122`（`valence=P−N` 无显式界） | 部分 |
| 感情 −10..+10 仅作**显示刻度**，内部计算 −1..+1、显示 ×10（§五 L738–739） | 未见：`grep 显示刻度\|×10﹨displayScale` 全库 0 命中 | 未见 |
| §六 验收条件：**每一个状态变量都必须有可观察表现** L743–757 | 未见：无对应机检脚本（`app/selfcheck`、`app/verify` 无按变量查表现的检查） | 未见 |

## 备注（只报不改）

1. **最值得注意**：`obs_` 观测量层在代码侧**连类型都没有**——不是"算了但没接界面"，而是全库 0 处 `obs_`（含 `app/data`、机检脚本）。
   `变量列表.md` §六 已载该层「八个」量，但 `定义层.md` §4.6 二是把这一层确立为「**定义层通向验证层的桥**」，
   §2.1 的「表现」三态判据里 `移到 obs_` 这一支因此**无处可落**；§六 的验收条件（每个变量都要有表现）也没有承载物。
   缺口性质：**层未定义**（不是数值缺、不是接线缺）。
2. `exp_address_form` 的**三个阈值参数已在表内**（#7/#8/#9），但**零消费者**：三路选择器只落了形状（选项名枚举），
   优先级分支「焦虑超阈→防御式／回避低阈∧情绪高→直呼／否则默认」在代码里没有实现体。缺口性质：**规则未落**。
3. 「未见」条目的检索词（宽模式已复核）：
   - 模板八槽／三态判据／量类型判据：`量什么|排他|判定依据|边界情形|槽位|template|slot|观测量|可计数|可二分`
   - 升/降条件表：`升|降|关系信号|存在价值|脆弱|attachment|reference|驱动`（`驱动` 仅作 `attachment.ts:61` 的性质栏字符串）
   - 输入分流／通用好感度：`好感度|分流|classifyInput|inputType|InputKind|输入类型`
   - `obs_`／显示刻度：`obs_|observable|显示刻度|× 10|displayScale`（`observable` 命中处＝`compile-inputs.ts:246` 的条目字段与 `stage9`「可观察变化」，与观测量层无关）
4. 正样本（证明检索口径有效）：`aff_attach_anx` 命中 `param-ranges.ts:59`、`attachment.ts:44`；
   `rate_attach_avo_expression` 命中 `parameters.json` #24、`id-authority.ts:59`；
   `TimeBaseKind` 命中 `types/time.ts:54` —— 同类关键词在别处能命中，上表「未见」是真空缺。

---

指纹：本报告口径＝`ctx-probe`（`定义层.md | 字节=37209 | 行=758 | sha256_16=23c51bb070321000`）；生成侧 `app/reports/design-code-definition-layer.md`。
