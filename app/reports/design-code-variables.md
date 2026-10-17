# 波1 · 变量定义.md ＋ 变量关系表.md ↔ 代码 覆盖对账

片名 d2-variables｜方法＝按 `##` 节读资产 → 摘「可实现的条款」（公式/阈值/枚举/范围/状态迁移）→ `grep -rn` 关键标识符找落点 → 三态判定。
代码基准目录 `app/src`（137 个 .ts）。**行数口径＝ctx-probe**：
`变量定义.md` 字节=47419 行=1186 sha256_16=1bc309ebb7fcf8e9；`变量关系表.md` 字节=28294 行=466 sha256_16=b956bfc88b11348c。
只报不改：下表不含修改建议，缺口性质只写一句话。

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| 愉悦性范围 −1–+1（变量定义.md L107） | 未见落点；`id-authority.ts` 65 行内无 `appr_pleasantness`（`appr_` 前缀仅 `param-ranges.ts:170 appr_asem_weight`／`:176 appr_bias`） | 未见（搜过：appr_、appr_pleasantness、评价六维、appraisal；正样本＝同表 `emo_*` 十维均在 `id-authority.ts:25–34`） |
| 预期性范围 0–1（L142） | 未见（同上检索） | 未见 |
| 归因／可控性（L173 起） | 未见（同上检索） | 未见 |
| 应对潜能范围 0–1（L246） | 未见（同上检索） | 未见 |
| 重要性范围 0–1（L265） | 部分：名词落点 `phase-order.ts:12,65`（`appr_importance` 只作注释字符串）；无数值、无 id | 部分（差：只登记名字，无刻度、无登记表项） |
| 六维→情绪总表（L290–322，必要条件、非完整函数） | 未见映射实现；`eight-steps.ts:42` 只述「评价六维由模型产生」 | 未见（搜过：六维、评价→情绪、appreciation 映射；正样本＝`vad.ts:30–36` 维度分组已实装） |
| 两轴独立＝同端可同时高（L335–348） | `vad.ts:30,32,34,36`（正 3／负 4／中性 1／第五对 2，各自独立数组，无互斥） | 已实现 |
| 第五对＝关系冲动，输入 `aff_longing`/`anx`/`avo`/`emo_joy`/`emo_fear`（L463–471） | `vad.ts:36 FIFTH_PAIR`（仅命名＋声明「不参与 VAD」）；`eight-steps.ts:58–61` 明写「公式未逐式转述 ⇒ 由调用方注入」 | 部分（差：只有常量与占位，映射式整体缺） |
| 衰减目标＝十维静息值 #7（L518） | `approved-config.ts:20–30 EMOTION_DIMENSIONS`＋`param-ranges.ts:85–94` 十维区间；静息值作为**衰减目标**的算式未见 | 部分（差：维度与区间在，衰减目标未接） |
| 衰减基础速率按维度分、不是共用 `r`（L519） | `param-ranges-derived.ts:68 r_emo_all_dimensions`／`:128,140,152,164,176` 五条分组带宽；`approved-config.ts:79–88` 逐维取 `emo.decay_rate.<dim>` | 已实现 |
| 十维共用一个衰减率＝错（L540） | `approved-config.ts:79–88` 按维循环；`decay.ts:141 decayDimensions(ratesByDimension)` | 已实现 |
| 输出纪律五条（L823–828：内容层优先／无工具腔／无状态描述／留白接口／恐惧不点破） | 未见校验落点（`core/` 内搜 `工具腔|纪律|discipline` 无命中；`injection.ts` 无「内容层」字样） | 未见（正样本＝`scope.ts:77–80 UNIMPLEMENTED_THIS_ROUND` 有「显式登记未实现」的先例） |
| 表达六维键名与顺序（L596–796） | `expression.ts:37–52 EXPRESSION_DIMENSIONS`（6 项，`exp_address_form` 为 selector） | 已实现 |
| 称呼三路选择器＝三权威选项名（变量关系表 L118 注） | `file-inputs.ts:84–101`（`DIMENSION_NAMES` 含「称呼」）、`:125 parseSelector` | 已实现 |
| 感情六维 id（变量定义.md L881 起） | `id-authority.ts:36–41`（6 项） | 已实现 |
| 六基础值＝I、只有初始化能写（变量关系表 L66） | 未见独立常量；`parameters.json:1–20` 首组 `group:"感情基础值"` 含 6 项 | 部分（差：数据表在，`I 只能被初始化写` 无校验实现） |
| `aff_security = (1−anx)·(1−avo)` 乘积型（变量定义.md L1160；关系表 L71） | `compose.ts:16 attachmentSecurity`（`(1-anxious)*(1-avoidant)`） | 已实现 |
| 链接一：`aff_trust` ↑ → `aff_attach_avo` ↓（L1080–1088，原文要求「实现时必须显式写出」） | 未见（搜过：trust、aff_trust、attach_avo、链接；`aff_trust` 仅出现在 `id-authority.ts:38`／`param-ranges.ts:55` 的 id 表与区间表） | 未见（正样本＝`param-ranges.ts:97,106,115` 三条更新速率 id 已登记） |
| 链接二：`aff_longing` 主输入＝客观空闲时长（L1090–1096） | 未见（搜过：longing、空闲、idle、elapsed；`aff_longing` 只在 id/区间表中） | 未见 |
| 链接三：`aff_intimacy` 与 `aff_longing` 由同批事件反向驱动（L1098–1120） | 未见（同上检索） | 未见 |
| §4.6 驱动汇总表 15 行（L1123–1140） | 未见逐行落点 | 未见（搜过：驱动、drive、增量表；正样本＝`decay.ts`/`regression.ts` 的通用更新式已实装） |
| 各源独立叠加、不得先合成再叠加（L1170–1178 硬要求） | `compose.ts:43 composeDimension`（`baseline + Σ stains`，顺序固定）＋`:57 composeThenDerive`（先合成再派生） | 已实现 |
| `emo_valence = P − N`／`emo_ambivalence = min(P,N)`（关系表 L57–59） | `vad.ts:122–123`（`valence: positive.value - negative.value`、`ambivalence: Math.min(...)`） | 已实现 |
| `emo_arousal` 由前四对（8 维）合成，第五对不参与（关系表 L60） | `vad.ts:10,105`（「由 8 维合成，不是 10 维」） | 已实现 |
| 正 3 维＝喜悦/接纳/期待（变量定义.md L290 表＋关系表 L57） | `vad.ts:30 POSITIVE_DIMENSIONS`（joy/acceptance/anticipation） | 已实现 |
| 负 4 维（关系表 L58） | `vad.ts:32 NEGATIVE_DIMENSIONS`（sadness/disgust/fear/anger） | 已实现 |
| `emo_pos_mass`/`emo_neg_mass` 公式（关系表 L56–57） | `vad.ts:50 mass()`＋`composeVad`；数值形态未落（权重来自未批准项） | 部分（差：函数在，P/N 权重 `vad.pn_weights` 见 `undetermined.ts:98` 未载） |
| 关系阶段 `aff_stage` 判定＝六当前值＋「到达过」（关系表 L72） | `approved-config.ts:92–103`（三轴边界 `stage.boundary.*`）；「到达过」持久化未见 | 部分（差：边界在，到达过的持久化未见） |
| 称呼阈值＝I 类人格参数、不降 D；合计 32（关系表 L316–320、L109 注） | `id-authority.ts:50`（仅 1 项 `exp_address_thr_emo`）；另两项 `:55–56` 列进 `SELF_INVENTED_IDS`（「未载」） | 部分（差：3 项只登记 1 项为权威，2 项自标未载） |
| 动力学格＝`r`／`β_emo`／`β_aff`，**不含 `k`**（关系表 L322、L337、L381 自称「收口」） | 未见此版：`approved-values-stage3.json:284 inertia.push_gain_k`（`value: 1.0`）**在册**；`undetermined.ts:54`＋`dynamics.ts:54`＋`approved-config.ts:141 pushGain` 三处读它 | 未见（搜过：k、push_gain、inertia.push_gain_k、gain；正样本＝`β_emo`/`β_aff` 三处同名在册） |
| `r` 按情绪维度分组、不是一个全域常数（关系表 L162；变量定义.md L519） | `param-ranges-derived.ts:68,128,140,152,164,176`；`approved-config.ts:79–88` | 已实现 |
| 位移刚度 `β_emo`／`β_aff` 为 I 类并已取值 | `undetermined.ts:33,39`；`approved-values-stage3.json:260,272`（0.5／0.2）；`dynamics.ts:35–56 softConstraint/inertiaPush` | 已实现 |
| 独立集 32 ＝ 29（由档案推演）＋ 3（框架常数）（关系表 L315、L328） | `scope.ts:24 FRAMEWORK_CONSTANT_COUNT=3`、`:73–75 countsAreConsistent()`（29+3===32） | 已实现 |
| 写代码用的常量 `INITIAL_PARAM_COUNT` = 29（关系表 L312） | `scope.ts:40 INITIAL_PARAM_COUNT = 31`（`parameters.json` 实测 31 条 `"id"`） | 未见（搜过：INITIAL_PARAM_COUNT、29、paramCount；正样本＝同文件 `NUMBERED_PARAM_COUNT = 28` 与关系表一致） |
| 时间感知调制 ×4（关系表 L170） | `id-authority.ts:60–63`（4 项，标「团队自造 · 文档未载」） | 部分（差：4 项在册但无权威 id） |
| 依恋机制 4 项（ASEM 权重／焦虑速率／回避速率内部＋表达侧）（关系表 L324） | `param-ranges.ts:97,106,115`；`id-authority.ts:57–59` | 已实现 |
| `win_` 五量＝情绪十维时间序列（关系表 L153–154） | 仅 `phase-order.ts:16,89` 的阶段登记；无窗口实现文件 | 未见（搜过：win_、窗口、window、滑动；正样本＝`decay.ts:40 decayIterate` 已有按 tick 序列的迭代） |
| `cache_attention` S 类、四读者（关系表 L230） | `phase-order.ts:41,58`（登记为读） | 部分（差：只在阶段表里，无写入/更新式） |
| `cache_world_cursor` S 类（关系表 L231） | `phase-order.ts:10,53` | 部分（差：同上） |
| `mem_` 六量（关系表 L232） | `param-ranges-derived.ts:104–260` 有 8 条 `mem_*` 参数区间；条目本身的 S 类存储未见 | 部分（差：参数在，`mem_` 状态量落点未见） |
| `self_concept` S 类（关系表 L233） | `chain.ts:45 self_concept_seed`／`archive.ts:16`（仅种子块名） | 部分（差：只有种子，无更新式） |
| 核心记忆表 ≤5 条、模型决定替换（关系表 L234） | 未见（搜过：核心记忆、core_memory、replace、5 条；正样本＝`approved-config.ts:143` 的 `aff.drift_band` 同类数值项都有读取点） | 未见 |
| 成长值 D／成长滤镜 D／实际底色 三段（关系表 L235–236、L246–253） | 未见（搜过：成长、growth、滤镜、底色、offset；命中仅 `param-ranges-derived.ts:224 mem_growth_recalc_period` 一条区间） | 未见 |
| 安全组 `safe_rules` C、无角色侧读者（关系表 L303–310） | `chain.ts:44,51 STRUCTURED_BLOCKS`（含 `safe_rules`）；`protection/registry.ts:40 safe_rules_eval` | 已实现 |
| `safe_breaker`/`fail_count`/`frozen`/`death_record` S 类、刻意无消费者（关系表 L304） | 未见这四名；`security.ts`/`authority` 是权限层，非此四量 | 未见（搜过：safe_breaker、fail_count、death_record、frozen；正样本＝`protection/registry.ts:40` 安全求值点已存在） |
| 观测量 `obs_` 八个、依赖输出文本（关系表 L290–294） | 未见（搜过：obs_、观测量、observ；`perception/perceive.ts:24` 的 observation 指世界观测，不是 `obs_`） | 未见 |
| 四条机器可查检查（D 不在等号左／D 无环／每量有消费者／I 只被初始化写）（关系表 L400–408） | 未见实现；`scope.ts:73 countsAreConsistent` 只查「32＝29＋3」这一条计数自洽 | 未见（搜过：consumers、acyclic、writeOnly、检查；正样本＝`scope.ts:73` 说明计数类检查已有先例） |

## 计数与最值得注意的一条

- 三态合计（机械计数，见 `_tmp/design-d2/count-tristate.mjs` 输出）：**已实现 17 条 · 部分实现 12 条 · 未见 17 条**（共 46 条）。
- 最值得注意的一条缺口：**`变量关系表.md` L322／L337／L381 明文「收口」的动力学格＝`r`／`β_emo`／`β_aff`（不含 `k`），而代码事实上认的是含 `k` 的那一版** —— `app/data/approved-values-stage3.json:284` 有 `inertia.push_gain_k: 1.0`（L-51 已批准），`dynamics.ts:54`／`approved-config.ts:141` 两处读它，缺它即 `undetermined`。这已不是「未实现」，而是**两份正典在代码里已经单方面选了边**：`param-ranges-derived.ts:288–289` 自己就把这条冲突记为待所有者裁决（认参数清单那一版含 #49，还是认变量关系表那一版不含 `k`）。缺口性质：**权威归属冲突，非缺工**。
- 附带（同源）：同一份关系表 L312 说「写代码时用的常量 `INITIAL_PARAM_COUNT` = **29**」，代码是 **31**（`scope.ts:40`）；且「独立集 32」这一支在代码里已由 `countsAreConsistent()`（`scope.ts:73–75`，29＋3）实现——**32 认了，29 没认**。
