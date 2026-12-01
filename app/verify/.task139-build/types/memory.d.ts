/**
 * memory.ts —— **记忆系统 ＋ 日记系统**的形状(纯类型)
 *
 * 出处:`team/spec-stage5.md` §1(范围)、§2.1(隔一段能想起)、§2.2(24h 触发)、§2.3(断档三态)、§4(边界)。
 *
 * ⚠️ **数值纪律**:检索阈值、统一初始激活值、遗忘曲线参数、使用增益 ——
 *   **文档未载(待回查确认)** ⇒ 一律为**测试输入 · 非产品数值**,由夹具传入,代码内**没有默认值**。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** 一条记忆片段。 */
export interface MemoryEntry {
    readonly id: string;
    readonly text: string;
    readonly createdAtEpochSeconds: number;
    readonly lastUsedAtEpochSeconds: number;
    readonly useCount: number;
    /** 当前激活值(由遗忘曲线与使用频率共同决定)。 */
    readonly activation: number;
}
/** 记忆系统的配置(**全部为测试输入**)。 */
export interface MemoryConfig {
    /** **检索阈值**(文档未载 ⇒ 测试输入);激活值**超过**它才会被检索。 */
    readonly retrievalThreshold: number;
    /** **统一初始激活值**:形状已定(所有初始条目同一个值),数值待标定 ⇒ 夹具值。 */
    readonly initialActivation: number;
    /** 遗忘曲线参数:**半衰期(小时)**(曲线形状已载、参数未载 ⇒ 夹具值)。 */
    readonly halfLifeHours: number;
    /** 每次使用带来的激活增益(**测试输入**)。 */
    readonly usageBoost: number;
}
/** 一次检索的结果(留档用)。 */
export interface RetrievalOutcome {
    readonly atEpochSeconds: number;
    /** 被召回的条目(标识 ＋ 激活值)。 */
    readonly recalled: readonly {
        readonly id: string;
        readonly activation: number;
    }[];
    /** 参与比较的条目数。 */
    readonly considered: number;
    readonly threshold: number;
    /** 阈值的性质声明(必须写明它是测试输入)。 */
    readonly thresholdKind: string;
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
}
/** 一次 24h 触发的记录(触发证据)。 */
export interface DiaryTriggerRecord {
    readonly atEpochSeconds: number;
    readonly date: string;
    /** 本 tick 边界是否触发了一次日记写入流程。 */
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
    readonly memoryConfig: MemoryConfig & {
        readonly thresholdKind: string;
    };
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
