# 设计↔代码 覆盖对账 · 待处置清单汇总（波1 · 五份对账表）

只摘不判：本件逐条从下面五份对账表抽出「部分实现／未见」项，**原文一行不改**，只做位置登记；判定与处置权在所有者。
片码＝`dL`＝`app/reports/design-code-definition-layer.md`（源行号 ｜ `dV`＝`design-code-variables.md` ｜ `pa`／`pb`／`pc`＝`design-code-params-a`／`-b`／`-c.md`）。
合并规则（照实声明）：①同一条款被两片重复对账、且状态相同 ⇒ 合一行；②源报告自陈的「整段／整块未见」⇒ 合一行；③单个「条款」列、单个「代码落点」列超长时按 110 字截断加 `…`（全文回原报告）。

| 行号（源报告内） | 资产条款（出处） | 代码落点或「未见」 | 三态 | 待处置 |
|---|---|---|---|---|
| dL:L11 | 定义模板八槽（量什么/排他/判定依据/范围/由什么算出/时标/边界情形/表现）L116–126 | 未见：无槽位结构；`grep 量什么\|判定依据\|边界情形\|槽位\|template` 全库无命中（`排他` 命中处＝`cli/stage8.ts:226` 排他**闸门**，不是槽位） | 未见 | 挂账 |
| dL:L12 | 派生量缺「升/降」两项不算缺项、时标填「继承自来源」L140–141 | 未见：无模板机检可豁免 | 未见 | 挂账 |
| dL:L15 | 「表现」三态处置：留／删／**移到 `obs_`** L175–179 | 未见：`grep 观测量\|可计数\|可二分﹨obs_` 在 app 全域 0 命中 | 未见 | 挂账 |
| dL:L16 | 三类量「表现」的含义与合格判据（注入=推不出来／派生=有人读／观测=可计数）L217–233 | 未见：无按量类型分派的判据表 | 未见 | 挂账 |
| dL:L18 | 冲突①「信任」同名两处（情绪 10 维之一 vs 感情层）L252–258 | `app/src/core/id-authority.ts:38`（仅 `aff_trust`）；`emo_` 十维表 `:25–34` 无信任维 ⇒ 代码界面只剩一个 | 部分实现 | 挂账 |
| dL:L21 | 派生量必须标明是派生的 L277 | `app/src/core/compile/param-ranges-derived.ts:21`（不冒充参数表行）；`app/src/core/compile/scope.ts:58`（`RULE_PARAM_IDS`… | 部分实现 | 挂账 |
| dL:L22 | `aff_attach_anx` 值域 0 – 1、中点为 0.5（强度量）L296–297 | `param-ranges.ts:59–61`（#5，照录 `变量列表` L105）；中点未落为任何常量，且 #5 note 明写「只作区间、**不取中点**」 | 部分实现 | 挂账 |
| dL:L23 | `aff_attach_anx` 升 3 条（满足任一）／降 3 条（**全部**满足）L299–315 | 未见：无升/降条件表或其消费者 | 未见 | 挂账 |
| dL:L24 | `aff_attach_anx` 时标＝中短期（数小时–数天）L318、L421 | `param-ranges.ts:96–103`（#22 `rate_attach_anx` 带 0.02–0.05，出处为 `参数清单`/`人格分类`，非本条时标） | 部分实现 | 挂账 |
| dL:L25 | `aff_attach_avo` 值域 0 – 1、中点 0.5 L359 | `param-ranges.ts:72–74`（#6，照录 `变量列表` L106）；`app/src/core/compile/attachment.ts:53` 值域文本「0 – 1」；中点同上未落 | 部分实现 | 挂账 |
| dL:L26 | `aff_attach_avo` 升 3 条／降 4 条 L361–380 | 未见 | 未见 | 挂账 |
| dL:L27 | `aff_attach_avo` 时标＝长期（数周–数月）L388、L421 | `param-ranges.ts:105–113`（#23 `rate_attach_avo_internal`） | 部分实现 | 挂账 |
| dL:L28 | 后果一：不能有「通用好感度」、输入不许笼统加分 L428–438 | 未见：`grep 好感度\|分流﹨classifyInput` 全库 0 命中 | 未见 | 挂账 |
| dL:L32 | 后果四：焦虑高→调**衰减速度**／回避高→调**表达通道** L515–522 | `param-ranges-derived.ts:304`（`anx_decay_modulation_branch`＝**待裁项**，两支未定）；回避→表达的调制参数未见 | 部分实现 | 挂账 |
| dL:L33 | 后果五：输入按类型分流表（9 行：↓焦虑 3／↓回避 3／↑焦虑 2／↑回避 2）L550–560 | 未见：无输入类型枚举、无分流器 | 未见 | 挂账 |
| dL:L37 | §4.6一 优先级合成规则（1 焦虑超阈→防御式；2 回避低于阈且情绪强度高→直呼；3 默认）L650–659 | 阈值参数在：`parameters.json` #7 `addr_threshold_anx`／#8 `addr_threshold_avo`／#9 `exp_address_thr_emo`，`id-authority… | 部分实现 | 挂账 |
| dL:L38 | §4.6二 **新增 `obs_` 观测量层** L677–701 | 未见：`grep obs_` 覆盖 `app/src`＋`app/data`＋`app/selfcheck`＋`app/verify` ⇒ **0 命中** | 未见 | 挂账 |
| dL:L39 | §4.6二 L1–L5 层前缀表（`appr_`/`emo_`/`aff_`/`exp_`/`obs_`，`obs_` 不注入）L690–696 | `app/src/core/id-authority.ts:24`（情绪层 L2）、`:35`（感情层 L3）、`:42`（表达层 L4）＋各前缀登记；L1 `appr_` 无分层登记；`obs_` 缺 | 部分实现 | 挂账 |
| dL:L41 | 评价 6 维范围 −1–+1 / 0–1「混用」（§五 L724） | 未见：评价六维仅作八步输入组名出现（`eight-steps.ts:44、51`），`parameters.json` 无评价维范围行 | 未见 | 挂账 |
| dL:L42 | VAD：效价 −1 – +1；唤醒 0 – 1（§五 L722） | `app/src/core/numeric/vad.ts:11`（`arousal=min(1, Σ 负载×维度)` 上界在）、`:122`（`valence=P−N` 无显式界） | 部分实现 | 挂账 |
| dL:L43 | 感情 −10..+10 仅作**显示刻度**，内部计算 −1..+1、显示 ×10（§五 L738–739） | 未见：`grep 显示刻度\|×10﹨displayScale` 全库 0 命中 | 未见 | 挂账 |
| dL:L44 | §六 验收条件：**每一个状态变量都必须有可观察表现** L743–757 | 未见：无对应机检脚本（`app/selfcheck`、`app/verify` 无按变量查表现的检查） | 未见 | 挂账 |
| dV:L10＋dV:L11＋dV:L12＋dV:L13 | 愉悦性范围 −1–+1（变量定义.md L107）；预期性范围 0–1（L142）；归因／可控性（L173 起）；应对潜能范围 0–1（L246） （源报告同一批检索「同上」，四条合一） | 未见落点；`id-authority.ts` 65 行内无 `appr_pleasantness`（`appr_` 前缀仅 `param-ranges.ts:170 appr_asem_weight`／`:176 app… | 未见 | 挂账 |
| dV:L14 | 重要性范围 0–1（L265） | 部分：名词落点 `phase-order.ts:12,65`（`appr_importance` 只作注释字符串）；无数值、无 id | 部分实现 | 挂账 |
| dV:L15 | 六维→情绪总表（L290–322，必要条件、非完整函数） | 未见映射实现；`eight-steps.ts:42` 只述「评价六维由模型产生」 | 未见 | 挂账 |
| dV:L17 | 第五对＝关系冲动，输入 `aff_longing`/`anx`/`avo`/`emo_joy`/`emo_fear`（L463–471） | `vad.ts:36 FIFTH_PAIR`（仅命名＋声明「不参与 VAD」）；`eight-steps.ts:58–61` 明写「公式未逐式转述 ⇒ 由调用方注入」 | 部分实现 | 挂账 |
| dV:L18 | 衰减目标＝十维静息值 #7（L518） | `approved-config.ts:20–30 EMOTION_DIMENSIONS`＋`param-ranges.ts:85–94` 十维区间；静息值作为**衰减目标**的算式未见 | 部分实现 | 挂账 |
| dV:L21 | 输出纪律五条（L823–828：内容层优先／无工具腔／无状态描述／留白接口／恐惧不点破） | 未见校验落点（`core/` 内搜 `工具腔\|纪律\|discipline` 无命中；`injection.ts` 无「内容层」字样） | 未见 | 挂账 |
| dV:L25 | 六基础值＝I、只有初始化能写（变量关系表 L66） | 未见独立常量；`parameters.json:1–20` 首组 `group:"感情基础值"` 含 6 项 | 部分实现 | 挂账 |
| dV:L27＋dV:L28＋dV:L29 | 链接一：`aff_trust` ↑ → `aff_attach_avo` ↓（L1080–1088，原文要求「实现时必须显式写出」）；链接二：`aff_longing` 主输入＝客观空闲时长（L1090–1096）；链接三：`aff_intimacy` 与 `aff_longing` 由同批事件反向驱动（L1098–1120） （源报告同一批检索，链接一/二/三合一行） | 未见（搜过：trust、aff_trust、attach_avo、链接；`aff_trust` 仅出现在 `id-authority.ts:38`／`param-ranges.ts:55` 的 id 表与区间表） ∥ 未… | 未见 | 挂账 |
| dV:L30 | §4.6 驱动汇总表 15 行（L1123–1140） | 未见逐行落点 | 未见 | 挂账 |
| dV:L36 | `emo_pos_mass`/`emo_neg_mass` 公式（关系表 L56–57） | `vad.ts:50 mass()`＋`composeVad`；数值形态未落（权重来自未批准项） | 部分实现 | 挂账 |
| dV:L37 | 关系阶段 `aff_stage` 判定＝六当前值＋「到达过」（关系表 L72） | `approved-config.ts:92–103`（三轴边界 `stage.boundary.*`）；「到达过」持久化未见 | 部分实现 | 挂账 |
| dV:L38 | 称呼阈值＝I 类人格参数、不降 D；合计 32（关系表 L316–320、L109 注） | `id-authority.ts:50`（仅 1 项 `exp_address_thr_emo`）；另两项 `:55–56` 列进 `SELF_INVENTED_IDS`（「未载」） | 部分实现 | 挂账 |
| dV:L39 | 动力学格＝`r`／`β_emo`／`β_aff`，**不含 `k`**（关系表 L322、L337、L381 自称「收口」） | 未见此版：`approved-values-stage3.json:284 inertia.push_gain_k`（`value: 1.0`）**在册**；`undetermined.ts:54`＋`dynamics.… | 未见 | 挂账 |
| dV:L43 | 写代码用的常量 `INITIAL_PARAM_COUNT` = 29（关系表 L312） | `scope.ts:40 INITIAL_PARAM_COUNT = 31`（`parameters.json` 实测 31 条 `"id"`） | 未见 | 挂账 |
| dV:L44 | 时间感知调制 ×4（关系表 L170） | `id-authority.ts:60–63`（4 项，标「团队自造 · 文档未载」） | 部分实现 | 挂账 |
| dV:L46 | `win_` 五量＝情绪十维时间序列（关系表 L153–154） | 仅 `phase-order.ts:16,89` 的阶段登记；无窗口实现文件 | 未见 | 挂账 |
| dV:L47 | `cache_attention` S 类、四读者（关系表 L230） | `phase-order.ts:41,58`（登记为读） | 部分实现 | 挂账 |
| dV:L48 | `cache_world_cursor` S 类（关系表 L231） | `phase-order.ts:10,53` | 部分实现 | 挂账 |
| dV:L49 | `mem_` 六量（关系表 L232） | `param-ranges-derived.ts:104–260` 有 8 条 `mem_*` 参数区间；条目本身的 S 类存储未见 | 部分实现 | 挂账 |
| dV:L50 | `self_concept` S 类（关系表 L233） | `chain.ts:45 self_concept_seed`／`archive.ts:16`（仅种子块名） | 部分实现 | 挂账 |
| dV:L51 | 核心记忆表 ≤5 条、模型决定替换（关系表 L234） | 未见（搜过：核心记忆、core_memory、replace、5 条；正样本＝`approved-config.ts:143` 的 `aff.drift_band` 同类数值项都有读取点） | 未见 | 挂账 |
| dV:L52 | 成长值 D／成长滤镜 D／实际底色 三段（关系表 L235–236、L246–253） | 未见（搜过：成长、growth、滤镜、底色、offset；命中仅 `param-ranges-derived.ts:224 mem_growth_recalc_period` 一条区间） | 未见 | 挂账 |
| dV:L54 | `safe_breaker`/`fail_count`/`frozen`/`death_record` S 类、刻意无消费者（关系表 L304） | 未见这四名；`security.ts`/`authority` 是权限层，非此四量 | 未见 | 挂账 |
| dV:L55 | 观测量 `obs_` 八个、依赖输出文本（关系表 L290–294） | 未见（搜过：obs_、观测量、observ；`perception/perceive.ts:24` 的 observation 指世界观测，不是 `obs_`） | 未见 | 挂账 |
| dV:L56 | 四条机器可查检查（D 不在等号左／D 无环／每量有消费者／I 只被初始化写）（关系表 L400–408） | 未见实现；`scope.ts:73 countsAreConsistent` 只查「32＝29＋3」这一条计数自洽 | 未见 | 挂账 |
| pa:L13＋pc:L57 | **#2 评价偏见强度** `bias = Σ(aff − aff基础值)×w`（L87；人格 ⚠️）；#2 评价偏见 `bias_d = Σ(aff_i − aff_i基础值)×w_{d,i}`／`clamp`（L649／L663–675） （两片同条：#2 评价偏见） | `app/src/core/numeric/bias.ts` L5 式子／L22 `BIAS_DIMENSION_COUNT=6`／L55–81（任一元留空 ⇒ `undetermined('appr.bias_w')`… | 部分实现 | 挂账 |
| pa:L14 | **#3 评价→情绪八维映射权重** 约 6×8（L100；框架 ⚠️） | `app/src/core/numeric/eight-steps.ts` L48–53（第 2 步＝代码侧；“四个加项都要在场”，公式“由调用方注入”） | 部分实现 | 挂账 |
| pa:L15 | **#4 第五对输入权重 5 个**（渴望/焦虑/回避/喜悦/恐惧）（L101；框架 ⚠️） | `eight-steps.ts` L57–62（第 3 步；“第五对必须由前八维与感情共同产生”，公式注入）；`app/src/core/numeric/vad.ts` L10／L36 `FIFTH_PAIR` 只声明“… | 部分实现 | 挂账 |
| pa:L16 | **#5 恐惧/愤怒阈值**（一条线在应对潜能上，位置由可控性移动）（L102；框架 ⚠️形状已定） | `app/src/core/numeric/dynamics.ts` L104–124 `thresholdUnderAnxiety`（`θ_base`/`θ_min`＋下移函数由调用方注入）；`undetermined… | 部分实现 | 挂账 |
| pa:L18＋pb:L11 | **#7 十维静息值** 10 个零点（L109；人格 ⚠️）；#7 十维静息值（L109） （两片同条：#7 十维静息值） | `app/data/parameters.json` index 10–19（组＝情绪静息值）；`param-ranges.ts` L85–94 band 10–19（note 引“静息值越高＝安静时也不落零位”）；`a… | 部分实现 | 挂账 |
| pa:L19＋pb:L12 | **#8 每轮的更新速率**（“情绪跟随评价的快慢”）（L110；框架 ⚠️）；#8 每轮更新速率（L110） （两片同条：#8 每轮更新速率） | `data/approved-values-stage3.json` L128–236（`emo.decay_rate.<dim>` 十维已批准值）；`app/src/core/numeric/decay.ts` L20… | 部分实现 | 挂账 |
| pa:L20＋pb:L13 | **#9 惯性残留的比例**（上一轮位移带入本轮）（L111；框架 ⚠️）；#9 惯性残留比例（L111） （两片同条：#9 惯性残留比例） | `eight-steps.ts` L51（第 2 步输入 `previousDisplacement`）／L53（“惯性残留必须有位置”，公式注入）；`dynamics.ts` L32–57（`推动 = 原始推动 × k… | 部分实现 | 挂账 |
| pa:L21 | **#10 世界调制幅度**（天气 7 种 × 时段 8 段）（L112；框架 ⚠️落点已定、幅度未定） | `param-ranges-derived.ts` L200–210 `mod_world_on_decay` 0.5–1.0 倍（上界由“变慢”方向推出）；`app/src/core/world/weather.ts`… | 部分实现 | 挂账 |
| pb:L14 | #10 世界调制幅度（天气 7 种 × 时段 8 段，L112） | 未见。检索词：`调幅`／`世界调制`／`amplitude`／`modulat`／`天气 7`／`时段 8`（`app/src/core/world/*` 只落天气**抽取**与权重表空则抛错）。正样本对照：`param… | 未见 | 挂账 |
| pb:L15 | #11 P/N 权重（正 3 维＋负 4 维，各归一到 1，L120） | `app/src/core/numeric/vad.ts` L49–68（`mass()`）／L108–113；`undetermined.ts` L99–101（`vad.pn_weights`）；正负维划分 `vad… | 部分实现 | 挂账 |
| pb:L16 | #12 唤醒负载 8 维（L121） | `vad.ts` L37–38（`AROUSAL_LOAD_ORDER`）／L82–96（`min(1, Σ 负载×维度)`）；`undetermined.ts` L105–106 | 部分实现 | 挂账 |
| pb:L17 | #13 矛盾度定值判据 `ambivalence >\|净值\|`（L122、L124–125） | `vad.ts` L9 / L123（`emo_ambivalence = min(P,N)`）；`app/selfcheck/check-stage3b.mjs` L252–254（P=N=0.8 ⇒ 净值 0、矛盾度… | 部分实现 | 挂账 |
| pb:L18＋pb:L19＋pb:L20＋pb:L21＋pb:L22＋pb:L24 | #14 句长驱动权重 6 输入（L133）；#15 动作密度驱动权重 5 输入（L134）；#16 比喻温度的驱动权重 4 输入（L135）；#17 自我暴露的驱动权重 5 输入（L136）；#18 主动行为的驱动权重 5 输入（L137）；#20 表达基线（数值部分，5 个数，L139） （源报告自陈「#14–#18＋#20 整段未见」，六条合一） | 未见。检索词：`driveWeight`／`驱动权重`／`6 个输入`／`句长`。正样本对照：`app/src/core/expression.ts` L39–43 只落**形状＋渲染**（`kind:'interval… | 未见 | 挂账 |
| pb:L23 | #19 下压优先的强度比（L138） | 未见。检索词：`下压`／`上抬`／`downpress`／`priority` —— **0 命中** | 未见 | 挂账 |
| pb:L25 | #21 称呼的三个阈值（L140） | `app/data/parameters.json` L103–150（index 7／8／9：`addr_threshold_anx`／`addr_threshold_avo`／`exp_address_thr_emo… | 部分实现 | 挂账 |
| pb:L27 | #23–#28 六个基础值（亲密／承诺／信任／渴望／依恋焦虑／依恋回避，L151–156） | `parameters.json` L7–102（index 1–6，range −1–1／0–1，`rangeStatus=documented`）＋`param-ranges.ts` L53–81；出厂值：`app/… | 部分实现 | 挂账 |
| pb:L31 | #32 窗口大小：N 轮（20–30）**或** 24 小时、取较长（L167） | 未见。检索词：`窗口大小`／`N 轮`／`20–30`／`24 小时`／`sliding window`（`24 小时` 命中 `time.ts` L78、`scheduler.ts` L26＝**日记/时钟节拍**，非… | 未见 | 挂账 |
| pb:L32＋pc:L59 | #33 形状统计：峰值＋回落两个量（L168，承诺感唯一机制）；#33 形状统计 `win_peak`＋`win_recovery`（含 `α`／`W`）（L651） （两片同条：#33 形状统计） | 未见。检索词：`峰值`／`回落`／`peak`／`shape stat`／`形状统计`（`峰值` 仅 `model/sources.ts` L23、`model/wiring.ts` L107＝显存/token 峰值；`… | 未见 | 挂账 |
| pc:L9 | #43 衰减基础速率**按维度分组**（L236） | `core/numeric/decay.ts` L1–30（头注「速率按维度分组」）；区间 `param-ranges-derived.ts` L68–78、L128–186 | 部分实现 | 挂账 |
| pc:L10 | #44 非对称性＝f(感情基础值)，连续、界 1.1–2.2（L237／L772–885） | `core/numeric/structure.ts` L66–81（`ASYMMETRY_ANCHOR=[1.1,2.2]`＋线性内插）；缺口登记 `undetermined.ts` L135–139 | 部分实现 | 挂账 |
| pc:L11 | #45 焦虑对衰减的调制（L238） | 区间 `param-ranges-derived.ts` L187–198；两分支未裁 L303–308；`decay.ts` 无 `m(·)` 因子 | 部分实现 | 挂账 |
| pc:L12 | #46 世界对衰减的调制「雨→变慢」（L239） | `param-ranges-derived.ts` L199–210（上界 1.0＝方向硬上界）；`core/world/world.ts` 无接线 | 部分实现 | 挂账 |
| pc:L13 | #47/#48 位移刚度 β_emo／β_aff（L240–241） | `core/numeric/dynamics.ts` L20+（`g(d)=1/(1+β·d)`）；`undetermined.ts` L33–43；倍数待裁 `param-ranges-derived.ts` L279… | 部分实现 | 挂账 |
| pc:L14 | #49 推动增益 `k`（L242） | **未见**。搜过 `k`／`推动增益`／`push`／`gain`；仅 `param-ranges-derived.ts` L285–290 把「k 是否算第三个框架常数」记为待裁 | 未见 | 挂账 |
| pc:L15 | 实际衰减率＝`r_基础 × 非对称性 × m(焦虑) × m(世界)`（L791–797） | `decay.ts` 只落 `r`；`structure.ts` L75–81 只落非对称性 | 部分实现 | 挂账 |
| pc:L16 | #50 ACT-R `B_i = ln(Σ t_j^(−d))`（L273） | `core/memory/activation.ts` L19–30（半衰期指数＋使用增益，**非 ACT-R 对数式**）；`d` 未见 | 部分实现 | 挂账 |
| pc:L17 | #51 检索阈值 τ（L274） | `core/memory/library.ts` L12 `THRESHOLD_KIND`（「文档只载机制、未载数值」，阈值由调用方传） | 部分实现 | 挂账 |
| pc:L18 | #52 检索噪声 `s`（L275） | **未见**。搜过 `noise`／`噪声`／`sigma`／`s` | 未见 | 挂账 |
| pc:L19 | #53 竞争抑制 `k` 取 top 2k（L276） | 区间 `param-ranges-derived.ts` L235–246（2–4 候选）；`memory/library.ts` 无 top-k 选择落点 | 部分实现 | 挂账 |
| pc:L20 | #54 落选者减半系数（L277） | **未见**。搜过 `减半`／`halve`／`loser`／`0.5` | 未见 | 挂账 |
| pc:L21 | #55 模糊化阈值 遗忘度 > 70（L278） | **未见**。搜过 `模糊`／`blur`／`遗忘度`／`70`（字面量仅出现在 L109／L125 的推导依据里） | 未见 | 挂账 |
| pc:L22 | #56/#57 巩固阈值（强度 ≥8／连续 ≥3 轮）（L279–280） | `param-ranges-derived.ts` L259–270（`pointLike:true`）；`cli/stage5.ts` L220 明写「巩固门槛未载 ⇒ 本轮不实现巩固判定」 | 部分实现 | 挂账 |
| pc:L23 | #58 三级巩固遗忘度上限 100／60／20（L281） | `param-ranges-derived.ts` L247–258（`pointLike:true`，跨度登记） | 部分实现 | 挂账 |
| pc:L24 | #59 核心记忆上限 ≤5 条（L282） | **未见**独立落点（仅 `param-ranges-derived.ts` L217 作锚点引用） | 未见 | 挂账 |
| pc:L25 | #60 单次注入上限 ≤3 条（L283） | **未见**独立落点（仅 L241 作上界引用） | 未见 | 挂账 |
| pc:L26 | #61 编码权重＝`min(归一化重要性, 注意力, 情感强度)`（L284／L624–628） | **未见**。搜过 `编码权重`／`encoding`／`weight`／`min(` | 未见 | 挂账 |
| pc:L27＋pc:L28＋pc:L29＋pc:L30＋pc:L31 | #88 核心记忆表 ≤5 条＋29 维偏移（L297）；#89 成长值＝各条偏移之和（L298）；#90 实际底色＝基础值经成长滤镜（L299）；#91 单条 29 维偏移有界（L300）；#92 整体封顶（L301） （源报告自陈「§8.1 #88–#92 整块零落点」，五条合一） | **未见** ∥ **未见** ∥ **未见** ∥ **未见**（`dynamics.ts` L20 `IMPACT_MAX_STEPS=3` 是冲击封顶，不是成长值） ∥ **未见**（唯一沾边＝`param-ran… | 未见 | 挂账 |
| pc:L32 | #62 天气转移概率矩阵 7×7（L326） | **未见**。搜过 `transition`／`转移`／`matrix`／`7×7`；`core/world/weather.ts` 只有单次按权重抽取 | 未见 | 挂账 |
| pc:L33 | #63 天气时长 1–6 小时（L327） | **未见**（`core/world/world.ts` L18 `TICK_SECONDS=3600` 是 tick 契约，非天气时长） | 未见 | 挂账 |
| pc:L34 | #64 随机事件概率 ≈5%/小时（L328） | **未见**（`weather.ts` L5 头注只有「每小时独立由种子抽取」） | 未见 | 挂账 |
| pc:L36 | #66 天气概率分布 7 类（L330） | `core/world/weather.ts` L19–40 `selectWeather`（按权重抽取；**权重表由调用方传**，7 类名未见） | 部分实现 | 挂账 |
| pc:L37 | #67 时段切分（八段边界时刻）（L331） | **未见**（`core/phase-order.ts` L30 是**轮内相位 A–G**，不是时段八段） | 未见 | 挂账 |
| pc:L38 | #68 环境调制幅度 天气7×时段8（L339） | **未见**。搜过 `调制幅度`／`modulation`／`env` | 未见 | 挂账 |
| pc:L39 | #69 时间感知四权重（L340） | `param-ranges.ts` L122–157 四个 id＋区间 0.5–1.5（团队构造）；`core/id-authority.ts` L60–63 source＝「未载」 | 部分实现 | 挂账 |
| pc:L40 | #70 抓取规则＝白名单（L341／L635–641） | **未见**。搜过 `白名单`／`whitelist`／`抓取` | 未见 | 挂账 |
| pc:L41 | #71 环境描述模板 7×8＝56（L342） | **未见**。搜过 `环境描述`／`env_desc`／`56` | 未见 | 挂账 |
| pc:L42 | #72 一天切点＝默认凌晨 4 点（L350） | **未见**（`core/diary/library.ts` L22–31 `dayKey(epoch, offsetHours)` 用**夹具声明偏移**；L20 `TIMEZONE_SPLIT_STUB` 标「时区口… | 未见 | 挂账 |
| pc:L44 | #74 补写上限 单次最多 7 天（L352） | `core/diary/library.ts` L92–107 `backfill(library, date, text)` —— **无跨度上限校验** | 部分实现 | 挂账 |
| pc:L45 | #75 封存判据＝合取（长期未重读 ∧ 重评为低）（L353） | **未见**。搜过 `封存`／`archive`／`seal`／`重读` | 未见 | 挂账 |
| pc:L46 | #76 自我认知条数上限（L354） | 区间 `param-ranges-derived.ts` L211–222（3–8 条） | 部分实现 | 挂账 |
| pc:L47 | #77 熔断进入（甲 情绪冲击≥θ／乙 评估失败单次即进）（L366） | 乙：`core/fuse.ts` L18／L46 `withFuseB`；`protection/registry.ts` L57–65（`fuse_b` 已覆盖）。甲：`registry.ts` L76–83 `fus… | 部分实现 | 挂账 |
| pc:L48 | #78 熔断退出＝连续三轮温和输入（L367） | **未见**。搜过 `连续三轮`／`三`／`温和`／`exit` | 未见 | 挂账 |
| pc:L49 | #79 飞升确认次数 ≥3（L368） | **未见**（`core/authority/ascension.ts` L1–20 只落「飞升⇒墓碑」形状，无次数） | 未见 | 挂账 |
| pc:L50 | #80 飞升确认冷却时长（L369） | **未见**。搜过 `冷却`／`cooldown`／`interval` | 未见 | 挂账 |
| pc:L52 | #82 ASEM 权重矩阵（事件类别×情绪维度）（L378／L1012–1045） | `core/numeric/structure.ts` L83–135 `AsemShape`／`checkAsemShape`；`undetermined.ts` L117–127（`asem.matrix_value… | 部分实现 | 挂账 |
| pc:L53 | #83 焦虑更新速率（中短期）（L379） | `param-ranges.ts` L95–103 `rate_attach_anx` `0.02–0.05`；`id-authority.ts` L57 source＝「未载」 | 部分实现 | 挂账 |
| pc:L54 | #84 回避更新速率·双通道（#84i/#84e）（L380／L915–923） | `param-ranges.ts` L104–121 `rate_attach_avo_internal`／`rate_attach_avo_expression`（各 `0.02–0.05`） | 部分实现 | 挂账 |
| pc:L55 | #85 四象限边界（两条线于 anx／avo）＋`aff_security=(1−anx)(1−avo)`（L381／L655／L708） | 公式：`core/numeric/compose.ts` L15–18 `attachmentSecurity`；两条线：`undetermined.ts` L57–61 `stage.boundaries`（数值未定） | 部分实现 | 挂账 |
| pc:L56 | #87 相对论五实例的调制强度（L390） | **未见**。搜过 `相对论`／`relativity`／`五实例` | 未见 | 挂账 |
| pc:L58 | #5 恐惧／愤怒阈值 `c*`（随可控性下移）（L650） | **未见**。搜过 `应对潜能`／`c*`／`可控性`／`threshold` | 未见 | 挂账 |
| pc:L60 | #41 关系阶段三轴依次判定（L652） | `core/numeric/structure.ts` L17–54 `STAGE_NAMES`／`STAGE_AXES`／`stageFromAxes`／`ratchetStage`；边界未定 `undetermine… | 部分实现 | 挂账 |
| pc:L61 | §五·二 衰减速率＝`1 − lag-1 自回归系数`；`τ = −Δt/ln(ρ)`（L943／L961／L967–970） | `param-ranges-derived.ts` L55–66（`tau_emo_recovery_time`，formula 逐字含 `τ = −Δt/ln(ρ)`）；app 内**无拟合／换算代码** | 部分实现 | 挂账 |

**合计**：待处置行 **109**（源自五份对账表共 128 条「部分实现／未见」；按上面的合并规则压缩）。**本件只挂账，不含修法**。
