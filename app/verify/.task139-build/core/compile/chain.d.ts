/**
 * core/compile/chain.ts —— **真实编译链**:档案 → 证据 → 参数（确定性、离线、无定时器）
 *
 * 依据:`team/spec-stage2-appendix.md` §1(判定式)、§3(29 项清单)、§4(证据字段表)、§5(区块清单)、§6(处置映射)。
 *
 * ## 本文件**不产生任何数值**
 * 初始化产出要求「29 项数值」,但**数值合成规则(证据的方向/强度 → 具体数值)文档未载**,
 * 而 T2 依赖的原型预设 `p*` 又属 **G-008**(未载)。
 * ⇒ 按纪律「宁可不判,不可自定」:`ParameterProduction.value` **恒为 `null`**,
 *   并逐项写明 `valueReason`。
 *
 * ## 确定性
 * 同一份档案 ＋ 同一份**已记录的抽取留档** ＋ 同一份清单 ⇒ 逐位相同的产出
 * (无时间、无随机、无模型调用、无 IO;IO 在适配层)。
 */
import type { ArchiveBlockId, ArchiveInput } from '../../types/archive.js';
import type { ArchiveCheck, ChainOutput, DegenerationMetric, EvidenceEntry, EvidenceSource, ExtractionRecord, ParameterSpec, SupportEvidence } from '../../types/evidence.js';
/** 必需区块(缺 ⇒ 编译期直接拒绝)。 */
export declare const REQUIRED_BLOCKS: readonly ArchiveBlockId[];
/** 可选区块(缺省＝空;**不许给默认值**)。 */
export declare const OPTIONAL_BLOCKS: readonly ArchiveBlockId[];
/** 自由散文区块(给抽取器读;内部**不许出现任何数字** —— §2.7 第①条的可机检部分)。 */
export declare const FREE_TEXT_BLOCKS: readonly ArchiveBlockId[];
/** 半结构化区块(一行一条,给代码读)。 */
export declare const STRUCTURED_BLOCKS: readonly ArchiveBlockId[];
/** 三块文本产出的固定顺序(§2.5)。 */
export declare const TEXT_BLOCK_ORDER: readonly string[];
/** 数值合成未实现的原因(逐字用于产出项与报告)。 */
export declare const VALUE_UNDETERMINED_REASON = "\u6570\u503C\u5408\u6210\u89C4\u5219\u6587\u6863\u672A\u8F7D;\u4E14 T2 \u4F9D\u8D56\u7684\u539F\u578B\u9884\u8BBE\u5C5E G-008 \u21D2 \u4E0D\u81EA\u9020\u6570\u503C";
/** 区块正文(缺省＝'';数组按行拼)。 */
export declare function blockText(archive: ArchiveInput, id: ArchiveBlockId | string): string;
/** 段落切分(空行分段;保持原文,不 trim/不改写)。 */
export declare function paragraphsOf(text: string): readonly string[];
/** `source` 指向的位置是否**存在**(区块存在;给了段号则段号也要存在)。 */
export declare function sourceLocation(archive: ArchiveInput, source: EvidenceSource): string | null;
/** 规范化后的证据条目(带代码生成的 id)。 */
export interface NormalizedEntry {
    readonly normalizedId: string;
    readonly entry: EvidenceEntry;
}
/**
 * **由代码生成规范化 `evidence_id`**(§4:不由模型自由编)。
 * 顺序:参数名 → 类别 → 原 id(于是「输入顺序变了、产出不变」)。
 * 同时把 C / D 类的 `evidence_refs` **重写**为规范化 id。
 */
export declare function normalizeEvidence(entries: readonly EvidenceEntry[]): readonly NormalizedEntry[];
/**
 * **代理判据(已停用,仅留痕迹 —— 不得删除)**
 *
 * 曾用「自由散文区块内出现**任何数字**即报」。回查结论:`档案编译规范` §2.7 第①条(L219)
 * 禁的是「**29 项参数的取值**」(如「焦虑 = 0.x」式的写法),**不是任何数字** ⇒ 代理判据**过严**,
 * 已按原文精确化(见 `PARAM_VALUE_RULE` / `PARAM_VALUE_PATTERN`)。
 */
export declare const FREE_TEXT_NUMERIC_PROXY_LEGACY = "\u5DF2\u505C\u7528\u7684\u4EE3\u7406\u5224\u636E:\u81EA\u7531\u6563\u6587\u533A\u5757\u5185\u51FA\u73B0\u4EFB\u4F55\u6570\u5B57\u5373\u62A5(\u8FC7\u4E25)\u3002\u56DE\u67E5\u540E\u6309 \u00A72.7 \u7B2C\u2460\u6761\u7CBE\u786E\u5316(\u4E0D\u5F97\u5220\u6B64\u75D5\u8FF9)\u3002";
/** 现行判据(`档案编译规范` **§2.7 第①条**,L219):禁**29 项参数的取值**写法。 */
export declare const PARAM_VALUE_RULE = "\u00A72.7 \u7B2C\u2460\u6761:\u81EA\u7531\u6563\u6587\u533A\u5757\u5185**\u4E0D\u5F97\u51FA\u73B0 29 \u9879\u53C2\u6570\u7684\u53D6\u503C**(\u300C\u540D\u79F0 = \u6570\u5B57\u300D\u5F0F\u5199\u6CD5,\u5982\u300C\u7126\u8651 = 0.x\u300D)";
/** **可机检形式**:自由散文区块里出现「名称 = 数字」。 */
export declare const PARAM_VALUE_PATTERN: RegExp;
/**
 * **T5(§2.8,L237/L258–267)**:档案里不许存在**能替代 29 项做事的文本**。
 *
 * ## 判定口径(**L-62**,取代此前"先定义注入清单"的路线)
 * 1. **文本单位**＝**一条 A 类证据条目的 `quote` 完整文本**
 *    (原文**未界定**粒度 —— 此为**最接近**的单位,**标推断**;该事实**留痕**);
 * 2. **关系**＝该 quote **整块／逐项相等**地出现在**产出侧的三块注入文本**里
 *    (**不取子串包含**;比对对象＝真正被注入的文本,而非枚举源区块);
 * 3. **辅以原文的操作判据(反事实检验)**:删掉该 quote,**29 项是否变化**;
 *    **会变 且 被原样注入 ⇒ 越界**。
 *
 * ⚠️ **已知限制**:反事实检验的范围**只是产出的可观测部分**
 * (覆盖类别 A/B/C、方向、证据集合、T6 缺口);**数值层待 G-012 落地后补做**。
 * ⇒ 不用「数值不变」这类**无法验证**的断言充数。
 */
export declare const T5_RULE: string;
/** 单位口径(**原文未界定粒度**,此为最接近的单位 ⇒ 推断)。 */
export declare const INJECTION_UNIT_NOTE = "\u6587\u672C\u5355\u4F4D\uFF1D\u4E00\u6761 A \u7C7B\u8BC1\u636E\u7684 quote \u5B8C\u6574\u6587\u672C(**\u539F\u6587\u672A\u754C\u5B9A\u7C92\u5EA6** \u21D2 \u6B64\u4E3A\u6700\u63A5\u8FD1\u7684\u5355\u4F4D,\u6807**\u63A8\u65AD**;\u8BE5\u4E8B\u5B9E\u7559\u75D5)";
/** 反事实检验的范围与已知限制(触发＝G-012 落地时用数值层重做)。 */
export declare const T5_COUNTERFACTUAL_SCOPE: string;
/** T5 的一条候选命中。 */
export interface T5Hit {
    readonly normalizedId: string;
    readonly parameter: string;
    readonly quote: string;
    /** 命中的是哪一个注入文本块的哪一项。 */
    readonly injectedAs: string;
    /** 反事实检验:删掉该 quote,29 项(可观测部分)是否变化。 */
    readonly changes29: boolean;
    readonly verdict: '越界' | '不越界';
}
/** 产出侧三块注入文本 → **整块 + 逐项**的文本集合(用于"整块／逐项相等"比对)。 */
export declare function injectionItems(textBlocks: readonly {
    readonly id: string;
    readonly text: string;
}[]): readonly {
    readonly block: string;
    readonly item: string;
}[];
/**
 * **T5**:候选命中 ＋ 反事实复核。
 * @param textBlocks 产出侧三块注入文本(**不是**源区块枚举)
 */
export declare function checkT5(textBlocks: readonly {
    readonly id: string;
    readonly text: string;
}[], entries: readonly NormalizedEntry[], registry: readonly ParameterSpec[]): {
    readonly status: 'pass' | 'fail';
    readonly detail: string;
    readonly findings: readonly string[];
    readonly hits: readonly T5Hit[];
};
/**
 * **区块名的权威写法对照**(task-61 P1;★ **集中映射只此一处**)。
 * 口径:**内部标识符可保留**(不暴露给产出使用者),但**产出与文档一律用权威写法**。
 * 出处:`team/terminology-alignment.md` §4 #5／#6、§5 P1:`address_terms`→**称呼词表**、
 * `notice_whitelist`→**抓取白名单**。
 */
export declare const BLOCK_TERMS: Readonly<Record<string, string>>;
/** 取区块的**权威写法**(映射不到时原样返回)。 */
export declare function blockTerm(id: string): string;
/** 档案的机械校验(§2.3 必需区块、§2.7 第①条**按原文**、半结构化区块的形状)。 */
export declare function validateArchive(archive: ArchiveInput): ArchiveCheck;
/** 单条 A 类的三项校验(T3 的①②③)。 */
export declare function validateSupport(entry: SupportEvidence, archive: ArchiveInput, registry: readonly ParameterSpec[]): readonly string[];
/** 一个参数的覆盖情况。 */
interface Coverage {
    readonly a: readonly string[];
    readonly b: readonly string[];
    readonly c: readonly string[];
}
/** 逐参数求覆盖(A 只算**有效**的;B / C 原样)。 */
export declare function computeCoverage(entries: readonly NormalizedEntry[], invalidSupport: ReadonlySet<string>, registry: readonly ParameterSpec[]): ReadonlyMap<string, Coverage>;
/** 一次编译的**全部输入**(适配层读文件后交给核心)。 */
export interface CompileInputs {
    readonly archive: ArchiveInput;
    readonly extraction: ExtractionRecord;
    readonly registry: readonly ParameterSpec[];
    /** 独立集口径(32 = 29 ＋ 3 个框架常数)。 */
    readonly independentSetCount: number;
}
/** 真实编译链。 */
export declare function compileChain(inputs: CompileInputs): ChainOutput;
/** T4 的五条退化检查:能算的算,缺阈值的**不判**。 */
export declare function degenerationMetrics(entries: readonly NormalizedEntry[], validSupportIds: ReadonlySet<string>, coverage: ReadonlyMap<string, Coverage>, registry: readonly ParameterSpec[]): readonly DegenerationMetric[];
/** 因**文档未载**而无法判定的部分(报告里单列)。 */
export declare function buildUndeterminedList(): readonly string[];
export {};
