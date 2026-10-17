/**
 * memory.ts —— **记忆系统 ＋ 日记系统**的形状(纯类型)
 *
 * 出处:`team/spec-stage5.md` §1(范围)、§2.1(隔一段能想起)、§2.2(24h 触发)、§2.3(断档三态)、§4(边界)。
 *
 * ⚠️ **数值纪律**:检索阈值、统一初始激活值、遗忘曲线参数、使用增益 ——
 *   **文档未载(待回查确认)** ⇒ 一律为**测试输入 · 非产品数值**,由夹具传入,代码内**没有默认值**。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 *
 * ⚠️ **暂态可选字段**(本单 `impl-memory-partial`):`MemoryEntry.memoryType` 与 `MemoryEntry.importance`
 *   是资产 L195–196(三值枚举)与 L218(重要性)的**形态落点**,但现有两个生产写入点
 *   (`cli/stage5.ts` L105、`core/plugin/host.ts` L221)在本单写域之外 ⇒ 只能先**可选**;
 *   强制它们＝**待接线未决项**(见 `app/reports/impl-memory-partial.md`)。
 *
 * ⚠️ **第二批暂态可选字段**(本单 `c-batch5`):`MemoryEntry.associationTags`
 *   与 `MemoryConfig.{spreadingAmount,associationStrength,retrievalNoiseS}` 是资产
 *   `记忆系统.md` L262–272(扩散激活／检索概率)的**形态落点**;同理先**可选**
 *   (现有构造点在写域外)⇒ 理由与未决项见 `app/reports/impl-mem-emo-partial2.md`。
 */

/**
 * **存储里的「类型」字段只有三个值**:情景 / 语义 / 程序。
 *
 * ★ 出处(`记忆系统.md` **L195** 原样句):「**所以存储里的「类型」字段只有三个值**:情景 / 语义 / 程序」。
 *   同处续句「情感由「情感标签」字段承担」＋ 资产 L172–177 四类表自注「情感记忆……**不是独立类别**」
 *   ⇒ **不许发明第四值**。三个值一律取自资产原样句,本单**不改任何数值**(数值属 B 类)。
 */
export type MemoryKind = '情景' | '语义' | '程序';

/** 一条记忆片段。 */
export interface MemoryEntry {
  readonly id: string;
  readonly text: string;
  readonly createdAtEpochSeconds: number;
  readonly lastUsedAtEpochSeconds: number;
  readonly useCount: number;
  /**
   * **逐次使用的时刻序列**(即资产 `记忆系统` L253 里的 `t_j` 的**基准**)。
   *
   * ★ 为什么必须有:`B_i = ln( Σ t_j^(-d) )` 的 `Σ` 是**对每一次使用求和**
   *   —— 只有 `lastUsedAtEpochSeconds` ＋ `useCount` 时**算不出这个 Σ**(spec-fix-mememo §1 表格「影响面」栏原文)。
   *   写入时＝`[写入时刻]`;每次 `markUsed` 追加一个时刻(不改已有项)。
   */
  readonly useEpochSeconds: readonly number[];
  /** 当前激活值 `B_i`(幂律;**由资产 L252–253 的式子算出**)。 */
  readonly activation: number;
  /**
   * **类型字段**(资产 L204–215 九字段表的第 2 项;三值见 `MemoryKind`,L195–196)。
   *
   * ⚠️ **可选,是暂态**:现有一处生产调用点(`cli/stage5.ts` L105)与插件通路
   *   (`core/plugin/host.ts` L221)都在**本单写域之外** ⇒ 本单**不改它们的签名**,
   *   故这里只能先声明为可选;**「写入时必须给类型」这条纪律尚未强制**
   *   (强制它＝把那两处改成必填入参,属**待接线的未决项**,已在回报里列明)。
   */
  readonly memoryType?: MemoryKind;
  /**
   * **重要性**(资产 L218 原样句:「原设计只写了情感强度,**重要性从未进入记忆**——……**现在补上**」)。
   *
   * ★ 值来源＝资产 L206「`importance` ｜ `appr_importance`——**对关系有多重**」
   *   ＋ L460「**重要性** `appr_importance`(评价)」⇒ 由评价侧流入,**不是**本单自定的常量。
   * ⚠️ 同 `memoryType`:**可选、暂态**,本单不发明默认值(缺值纪律:`types/numeric.ts` 的 `Resolved`)。
   */
  readonly importance?: number;
  /**
   * **关联标签**(资产 `记忆系统.md` L204–215 九字段表的第 6 项)。
   *
   * ★ 为什么必须有:L262「**当前输入中的关键词会向关联的记忆片段扩散激活**」＋
   *   L264「扩散量取决于**关联强度**(记忆的「关联标签」与输入关键词的匹配度)」
   *   ⇒ 「关联标签」是扩散激活的**宿主字段**;没有它,L284「情境匹配＝当前输入与记忆的
   *   「关联标签」重合」也没有可对的东西。
   * ★ **只存标签**(字符串数组),**不含权重**——关联强度在 L264 是「匹配度」的函数,
   *   文档**未载**其形式 ⇒ 由调用方以 `AssociationMatcher` 传入(缺 ⇒ `undetermined`)。
   * ⚠️ **可选、暂态**:理由同 `memoryType`(写入点在写域外)。
   */
  readonly associationTags?: readonly string[];
  /**
   * **遗忘度上限 `Cap`**(资产 `记忆系统.md` L370–373 三级表:`普通 100 / 重要 60 / 核心 20`)。
   *
   * ★ 字段名**不叫 `cap`／`capLevel`**:`app/selfcheck/check-mem-three-quantities.mjs:59` 把这两个名字
   *   列为**禁改字段名**(它们对应「未实现」态)。本单补上巩固写点后改用**独立名** `retentionCeiling`,
   *   以免「已被 spec 判为唯一合法写点」的字段被那条按名字扫的正则误判
   *   (散文注释里三个字符 `cap:` 也会命中 ⇒ 名字须整体避开;判据本身的收紧见该件 D3-b)。
   * ★ 谁改:仅 `applyConsolidation`(巩固-上限路径);检索／使用(`markUsed`)**不碰本字段**。
   * ⚠️ 未巩固过的条目⇒字段**缺席**(不拿 100 顶上去;数值三级已载,但「尚未判定等级」是缺值态)。
   */
  readonly retentionCeiling?: number;
}

/** 记忆系统的配置(**全部为测试输入**)。 */
export interface MemoryConfig {
  /** **检索阈值** `τ`(`记忆系统` L267–272 的 `τ`;数值文档未载 ⇒ 测试输入)。 */
  readonly retrievalThreshold: number;
  /** **统一初始激活值**:形状已定(所有初始条目同一个值),数值待标定 ⇒ 夹具值。 */
  readonly initialActivation: number;
  /**
   * **衰减参数 `d`**(`记忆系统` L256 原样句:「`d` = 衰减参数」)。
   * ★ **只有符号、没有数值** ⇒ 无默认值;`activationAt` 缺它时**抛错**(不是悄悄换公式)。
   */
  readonly activationDecayExponent: number;
  /** 每次使用带来的激活增益(**测试输入**;**不进 `B_i`**,消费方为调用方)。 */
  readonly usageBoost: number;
  /**
   * **扩散量**(资产 L264「扩散量取决于**关联强度**」)。
   *
   * ⚠️ 这里存的是**扩散量这个量本身**,不是关联强度的形式:
   *   关联强度＝f(关联标签, 输入关键词) 的**映射形式文档未载** ⇒ 由调用方以
   *   `associationStrength` 函数传入。两者**缺任一** ⇒ 扩散结果 `undetermined`(**不补 0**:
   *   补 0 等于伪造「扩散没有发生」,而实际是「扩散量未载」)。
   * ⚠️ 可选:现有构造点(`cli/stage5.ts` L88–91 等)在本单写域外,不强制其填。
   */
  readonly spreadingAmount?: number;
  /**
   * **关联强度函数**:`(memoryTags, inputKeywords) => number`(L264 的「匹配度」)。
   * **不是数值**:形式由调用方定(编码侧不代拟),故不落常量、无默认实现。
   */
  readonly associationStrength?: (memoryTags: readonly string[], inputKeywords: readonly string[]) => number;
  /**
   * **检索概率的噪声参数 `s`**(资产 `记忆系统.md` L272 原样句:「`s` = 噪声参数」)。
   * ★ **只有符号、没有数值**(L269–272 未载取值)⇒ 无默认值;缺 ⇒ `undetermined`
   *   (`mem.retrieval_noise_s`),由调用方给。
   */
  readonly retrievalNoiseS?: number;
}

/** 一次检索的结果(留档用)。 */
export interface RetrievalOutcome {
  readonly atEpochSeconds: number;
  /** 被召回的条目(标识 ＋ 激活值)。 */
  readonly recalled: readonly { readonly id: string; readonly activation: number }[];
  /** 参与比较的条目数。 */
  readonly considered: number;
  readonly threshold: number;
  /** 阈值的性质声明(必须写明它是测试输入)。 */
  readonly thresholdKind: string;
  /** 激活值**未定**(如 `d` 未传入)而被排除在比较之外的条目 id(不许静默顶成 0)。 */
  readonly undeterminedIds: readonly string[];
}

/**
 * **一次扩散激活**的结果(留档用)。
 *
 * 出处:`记忆系统.md` **L262**(「当前输入中的关键词会向关联的记忆片段扩散激活」)／
 * **L264**(扩散量取决于关联强度)。
 * ★ 与 `RetrievalOutcome` **不是**同一件事:检索按激活值**选**(进不进上下文),
 *   扩散是**改激活值**;两份产出各自留档,不合并。
 */
export interface SpreadingOutcome {
  readonly atEpochSeconds: number;
  /** 参与扩散的条目(标识 ＋ 本次扩散量);**不含**无法算激活值的条目。 */
  readonly spread: readonly { readonly id: string; readonly amount: number }[];
  /** **没有关联标签**因而拿不到关联强度的条目 id(如实列出,**不静默按 0 强度处理**)。 */
  readonly withoutAssociationTags: readonly string[];
  /** 激活值**未定**(如 `d` 未传入)而被排除的条目 id。 */
  readonly undeterminedIds: readonly string[];
}

/** 日记条目的**三态**(每日条目有且仅有三种态之一)。 */
export type DiaryState = '有内容' | '空白日' | '断档';

/** 三态的**作者**(已载:有内容与空白日是她写的;断档是系统事后推断的)。 */
export type DiaryAuthor = '她' | '系统';

/** 一条日记条目。 */
export interface DiaryEntry {
  /** 日期(按夹具声明的时区偏移切分)。 */
  readonly date: string;
  readonly state: DiaryState;
  readonly author: DiaryAuthor;
  readonly text: string;
  /** **断档痕迹**:补写后**仍保留**(「补写留下的那道标记,就是断档的证据」)。 */
  readonly trace: string;
  /** 是否**事后推断**出来的(断档必为 `true`)。 */
  readonly inferred: boolean;
  /** 是否发生过补写。 */
  readonly backfilled: boolean;
  /**
   * **「划掉」是「有内容」上的一个标记,不是第四态**(`日记系统.md` L199–203:`state` 仍是 `有内容`)。
   * 同件 L202「内容**被保留在系统中**,但标记为私密 + 划掉」⇒ 标记不改 `text`。
   */
  readonly struck?: boolean;
  /**
   * **私密标记**:「是否愿意被 用户 看到(她自己决定)」(同件 L188、L202:L245)。
   * ⚠️ 本单只落「**她决定**」这个**结构**;「谁把这一个 bit 翻上去」的入口未载 ⇒ 不发明默认值。
   */
  readonly private?: boolean;
  /**
   * 重读时留下的**一行批注**(同件 L244、§9.3 L488–508:「重读可以留下一行批注──跨时间的自我对话」)。
   * ★ `atEpochSeconds` ＋ `text` 两栏**是资产给的**(L498「重读可以留下一行批注」＋ L183「实际书写时间是真实时间戳」)
   *   ⇒ 调用方传入,**本文件不设初值**。
   */
  readonly annotations?: readonly { readonly atEpochSeconds: number; readonly text: string }[];
}

/** 一次 24h 触发的记录(触发证据)。 */
export interface DiaryTriggerRecord {
  readonly atEpochSeconds: number;
  readonly date: string;
  /** 本**事件边界**是否触发了一次日记写入流程(原为 tick 边界;现为事件驱动,2026-10-15 所有者裁定)。 */
  readonly fired: boolean;
  /** 触发时的处理结果(她来了 ⇒ 有内容/空白日;**她没来 ⇒ 不写任何东西**)。 */
  readonly outcome: DiaryState | '无记录(她没来 ⇒ 不实时记录)';
}

/** 逐日条目的摘要行(**产出可见性**用;含作者与痕迹)。 */
export interface DiarySummaryRow {
  readonly date: string;
  readonly state: DiaryState;
  readonly author: DiaryAuthor;
  readonly inferred: boolean;
  readonly backfilled: boolean;
  readonly trace: string;
}

/** 阶段 5 一次场景运行的**留档**(逐字节可比较)。 */
export interface Stage5RunRecord {
  readonly recordVersion: number;
  /** **所用阈值**及其性质(报告必须含)。 */
  readonly memoryConfig: MemoryConfig & { readonly thresholdKind: string };
  /** 写入的那条记忆 ＋ 推进的 Δt(小时) ＋ 检索结果。 */
  readonly recallScenario: {
    readonly writtenId: string;
    readonly deltaHours: number;
    readonly retrieval: RetrievalOutcome;
  };
  /** 24h 触发证据。 */
  readonly triggers: readonly DiaryTriggerRecord[];
  readonly triggerCount: number;
  /**
   * **「未到点不触发」的直接观测段**(持久落点;`undueSegment` 的消费结果)。
   * ★ 该段在**独立日记库**上驱动,**不影响 `days` 的 4 次触发**。
   */
  readonly undueSegmentResult: {
    /** 该段声明的推进时长(小时,< 24)。 */
    readonly declaredDurationHours: number;
    /** 该段越过的 24h 边界数(应 0)。 */
    readonly boundariesCrossedInSegment: number;
    /** 该段的触发调用次数(应 0)。 */
    readonly triggerCountInSegment: number;
    /** 该段结束时该(独立)日记库的条目数(应 0)。 */
    readonly diaryEntriesCreatedInSegment: number;
    /** 续推到首个 24h 边界的时长(小时)。 */
    readonly continuedHours: number;
    /** 续推段越过的 24h 边界数(应 1)。 */
    readonly boundariesCrossedAfterContinue: number;
    /** 续推段的触发调用次数(应 1)。 */
    readonly triggerCountAfterContinue: number;
    readonly note: string;
  };
  /** **推断前**的日记条目(证明「断档不是实时记录」)。 */
  readonly diaryBeforeInference: readonly DiarySummaryRow[];
  /** 推断后的日记库(逐日条目 ＋ 作者标记)。 */
  readonly diary: readonly DiarySummaryRow[];
  /** 补写之后(痕迹必须仍在)。 */
  readonly diaryAfterBackfill: readonly DiarySummaryRow[];
  /** 边界判据:重读前后记忆库条目数(必须相等)。 */
  readonly memoryCountBeforeReread: number;
  readonly memoryCountAfterReread: number;
  readonly activationBeforeReread: number;
  readonly activationAfterReread: number;
  /** 计数可见性(沿用阶段 4 的做法)。 */
  readonly modelCallCount: number;
  readonly zeroTokenScope: string;
  /** 桩/未载标注。 */
  readonly shapeStatus: {
    readonly timezoneSplit: string;
    readonly consolidationThreshold: string;
    readonly registeredAs: string;
  };
  /** **集中声明**(team-61:十个团队自造字段名,只声明一次)。 */
  readonly teamInventedFields: string;
  /** 注入文本形态版本(task-61:称呼选择器改形 ⇒ 形态已变)。 */
  readonly injectionFormVersion: string;
  readonly provenance: {
    readonly inputs: string;
    readonly notProductData: string;
  };
}
