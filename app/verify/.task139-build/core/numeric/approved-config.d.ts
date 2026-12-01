/**
 * core/numeric/approved-config.ts —— **把已批准数值接进实现**(L-51)
 *
 * 数据来源:`app/data/approved-values-stage3.json`(**唯一集中处**);读取在适配层,
 * 本文件只做**聚合与校验**(核心层不碰 IO)。
 *
 * ★ 纪律:本文件**不写任何数值**;所有数都从传入的文件来;缺项 ⇒ `undetermined`(**不给默认值**)。
 * ★ 产出中声明**整数语义**(L-55)。
 */
import type { ApprovedValuesFile } from '../../types/approved.js';
import type { Resolved } from '../../types/numeric.js';
/** 十个情绪维(与 `parameters.json` 的 `emo_*` 一致)。 */
export declare const EMOTION_DIMENSIONS: readonly string[];
/** 聚合后的阶段 3 配置(全部来自已批准数值)。 */
export interface Stage3ApprovedConfig {
    /** 每个情绪维的衰减速率(`emo.decay_rate.<dim>`)。 */
    readonly decayRateByDimension: Readonly<Record<string, number>>;
    /** 感情回归系数 #30。 */
    readonly regressionCoefficient: number;
    /** 漂移系数基准 #29。 */
    readonly driftCoefficient: number;
    /** 漂移分维三档。 */
    readonly driftBand: {
        readonly high: number;
        readonly base: number;
        readonly low: number;
    };
    /** 关系阶段三轴边界。 */
    readonly stageBoundaries: Readonly<Record<string, number>>;
    /** 非对称性端点。 */
    readonly asymmetry: {
        readonly from: number;
        readonly to: number;
    };
    /** 冲击阈值(基准 / 下限)。 */
    readonly theta: {
        readonly base: number;
        readonly min: number;
    };
    /** 冲击封顶 C。 */
    readonly capC: number;
    /** 位移刚度。 */
    readonly betaEmo: number;
    readonly betaAff: number;
    /** 推动增益 k。 */
    readonly pushGain: number;
    /** **整数语义声明**(L-55)。 */
    readonly integerSemantics: string;
    readonly integerSemanticsNote: string;
}
/**
 * 把已批准数值聚合成配置。
 * ⚠️ **任一项缺失即 `undetermined`**(逐个指名,不给默认值)。
 */
export declare function buildApprovedConfig(file: ApprovedValuesFile): Resolved<Stage3ApprovedConfig>;
