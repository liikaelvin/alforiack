/**
 * evidence.ts —— **证据 / 参数 / 编译报告**的形状(纯类型)
 *
 * 出处:`team/spec-stage2-appendix.md` §1(判定式)、§2(稳定性规约)、§3(29 项清单)、
 * §4(证据字段表 §3.1–3.4)、§6(差异处置映射)。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
import type { CompileItem } from './compile.js';
/** 量纲/取值范围在文档中的状态。 */
export type RangeStatus = 
/** 文档给了明确的数值区间。 */
'documented'
/** 只给了基准带宽,本项档位未定(如三个更新速率)。 */
 | 'band_only'
/** 文档明写数值范围/上界未载。 */
 | 'undetermined';
/** 29 项清单里的一项(逐字取自附录 §3 表)。 */
export interface ParameterSpec {
    /** 1–29。 */
    readonly index: number;
    /** 组名(感情基础值 / 称呼阈值 / 情绪静息值 / 动力学 / 依恋机制 / 调制)。 */
    readonly group: string;
    /** 标识符。 */
    readonly id: string;
    /** 中文名。 */
    readonly name: string;
    /** 量纲(无量纲 / 阈值 / 倍率 …)。 */
    readonly dimension: string;
    /** 取值范围;`null` ＝ 文档未载。 */
    readonly range: readonly [number, number] | null;
    /** 取值范围的状态。 */
    readonly rangeStatus: RangeStatus;
    /** 出处(文档 + 行号)。 */
    readonly source: string;
}
/** A 类字段 `source`:可寻址位置(区块／段落:句)。 */
export interface EvidenceSource {
    /** 区块 id。 */
    readonly block: string;
    /** 段号(1 起;缺省＝整块)。 */
    readonly paragraph?: number;
    /** 句号(1 起;缺省＝整段)。 */
    readonly sentence?: number;
}
/** `direction` 只表方向(§3.1)。 */
export type EvidenceDirection = 'high' | 'low';
/** `abstain_reason`(§3.2)。 */
export type AbstainReason = 'absent' | 'unsupported' | 'ambiguous';
/** `pattern`(§3.3)。 */
export type ConflictPattern = 'contradictory_direction' | 'contradictory_strength';
/** `resolution` 只允许两个取值(§3.3)。 */
export type ConflictResolution = 'flagged_user' | 'deferred';
/** A 类:有依据(support)。 */
export interface SupportEvidence {
    readonly evidence_id: string;
    readonly kind: 'support';
    /** **只能取库内已登记标识符**。 */
    readonly parameter: string;
    readonly source: EvidenceSource;
    /** **必须在 `source` 处逐字命中**(允许整句,不许跨段拼接)。 */
    readonly quote: string;
    readonly direction: EvidenceDirection;
    /** 三档:指**这句话写得多硬**(档名由留档给出)。 */
    readonly strength: string;
    /** 三档:指 **AI 对自己这次抽取的把握**。 */
    readonly confidence: string;
    /** 一句,且**本身要被复核**。 */
    readonly rationale: string;
    /** §2.8 的抓手。 */
    readonly dual_use: boolean;
    readonly notes?: string;
}
/** B 类:无依据(no_evidence)。**不是空** —— 它指名哪一项必须走别的路。 */
export interface NoEvidence {
    readonly evidence_id: string;
    readonly kind: 'no_evidence';
    readonly parameter: string;
    readonly abstain_reason: AbstainReason;
    readonly notes?: string;
}
/** C 类:冲突登记(conflict)。**不新增证据**,只指向别的证据。 */
export interface ConflictEvidence {
    readonly conflict_id: string;
    readonly kind: 'conflict';
    readonly parameter: string;
    /** **≥2 条**,指回 A 类 `evidence_id`。 */
    readonly evidence_refs: readonly string[];
    readonly pattern: ConflictPattern;
    readonly resolution: ConflictResolution;
    readonly notes?: string;
}
/** D 类:成对记录(pair;附录标《推断》,本条为唯一可能变化处)。 */
export interface PairEvidence {
    readonly pair_id: string;
    readonly kind: 'pair';
    /** 两条 A 类,`direction` **必须同向**。 */
    readonly evidence_refs: readonly string[];
    readonly dual_use: boolean;
    readonly observable?: string;
}
/** 证据条目(四类)。 */
export type EvidenceEntry = SupportEvidence | NoEvidence | ConflictEvidence | PairEvidence;
/** 抽取留档(§4.4.4 的 S-1～S-3 就查这里)。 */
export interface ExtractionRecord {
    readonly extractor: {
        /** S-1:模型名(非空才合规)。 */
        readonly model: string | null;
        /** S-1:版本(非空才合规)。 */
        readonly revision: string | null;
        /** S-3:解码温度。 */
        readonly temperature: number | null;
        /** S-3:其余解码参数。 */
        readonly decoding?: Readonly<Record<string, unknown>>;
        /** 自由备注(不参与判定)。 */
        readonly note?: string;
    };
    readonly entries: readonly EvidenceEntry[];
}
/** 判定状态:**三条都允许**,`undetermined` 用于「文档未载阈值 ⇒ 不判」。 */
export type CheckStatus = 'pass' | 'fail' | 'undetermined';
/** 一条检查的判定(T1–T7)。 */
export interface CheckOutcome {
    readonly id: 'T1' | 'T2' | 'T3' | 'T4' | 'T5' | 'T6' | 'T7';
    readonly title: string;
    readonly status: CheckStatus;
    /** 一句话结论。 */
    readonly detail: string;
    /** 逐条发现(失败项/作废项/指标)。 */
    readonly findings: readonly string[];
}
/** T4 的五条退化检查:一条一项,可计算的给指标,缺阈值的给 `undetermined`。 */
export interface DegenerationMetric {
    /** a–e。 */
    readonly key: 'a' | 'b' | 'c' | 'd' | 'e';
    readonly symptom: string;
    readonly status: CheckStatus;
    /** 计算出的指标(缺阈值时也照样给出)。 */
    readonly metric: string;
    /** 为什么未判(仅 `undetermined` 时)。 */
    readonly note: string;
}
/** 一项参数的产出。 */
export interface ParameterProduction {
    readonly index: number;
    readonly group: string;
    readonly id: string;
    readonly dimension: string;
    readonly range: readonly [number, number] | null;
    readonly rangeStatus: RangeStatus;
    /**
     * **数值恒为 `null`**:数值合成规则文档未载(且 T2 依赖的 `p*` 属 G-008)
     * ⇒ 按纪律**不自造数值**。
     */
    readonly value: null;
    /** 为什么没数值。 */
    readonly valueReason: string;
    /**
     * ★ **口径修正(task-100)**:
     * - `number-cell` ＝ **数值格**(29 项里的 28 项,有编号 `#NN`);
     * - `rule` ＝ **规则/映射**(`aff_drift_band`:无编号、**无数值格**;出处 `参数清单` §6.2)。
     */
    readonly kind: 'number-cell' | 'rule';
    /** 规则项的**节号出处**(非规则项为 `null`)。 */
    readonly ruleSource: string | null;
    /** 覆盖到该项的**有效**证据类别(排序去重)。 */
    readonly coverage: readonly ('A' | 'B' | 'C')[];
    /** 由有效 A 类证据给出的方向;A 类互相矛盾时 `null`(那是冲突,不是选择)。 */
    readonly direction: EvidenceDirection | null;
}
/** 档案机械校验的结果(**不是** T1–T7 中的任何一条,故单独一类,避免与 T3 混淆)。 */
export interface ArchiveCheck {
    readonly title: string;
    readonly status: CheckStatus;
    readonly detail: string;
    readonly findings: readonly string[];
}
/** 编译链的完整产出。 */
export interface ChainOutput {
    /** 与既有比较层对接的**可比投影**(参数项 / 三块文本 / 证据集合)。 */
    readonly items: readonly ComparableItem[];
    /** 档案机械校验(§2.3 必需区块 / §2.7 第①条 / 称呼三路)。 */
    readonly archiveCheck: ArchiveCheck;
    /** 产出级指纹。 */
    readonly fingerprint: string;
    /** **整数语义声明**(L-55:实现须在产出中声明所用整数语义)。 */
    readonly integerSemantics: {
        readonly id: string;
        readonly note: string;
    };
    /**
     * **冻结状态**。依据附录 §6 的失败矩阵,**两类情形都带标记**:
     * - **"降级"类**:**T3／T4／T5／T7** 任一不通过(该节注:降级冻结也必须有标记);
     * - **"未执行"类**:**T1／T2** 在第四项缺位时 —— 该节明写「**只允许『未过校验的冻结』**」。
     *   ⚠️ G-008 未解期间 T1／T2 **恒为未执行** ⇒ 每份产物都应带这条原因;
     *   **欠标比多标危险:多标会被质疑,欠标会被相信**。
     */
    readonly freeze: {
        readonly status: '未过校验的冻结' | '已过校验';
        readonly reasons: readonly string[];
    };
    readonly parameters: readonly ParameterProduction[];
    readonly textBlocks: readonly {
        readonly id: string;
        readonly text: string;
    }[];
    readonly checks: readonly CheckOutcome[];
    readonly degeneration: readonly DegenerationMetric[];
    /** 因**文档未载**而无法判定的部分(报告里单列一节)。 */
    readonly undetermined: readonly string[];
    /** 计数口径。 */
    readonly counts: {
        readonly params: number;
        readonly independentSet: number;
    };
}
/** 可比投影里的一项 ＝ 比较层的 `CompileItem`(直接复用,不重复定义形状)。 */
export type ComparableItem = CompileItem;
