/**
 * core/phase-order.ts —— **轮内相位**(附录 §8 的逐相位语义)
 *
 * 出处:`team/spec-stage3-appendix.md` **§8**(源 `刺激与接口` §5.13.0 L1064–1102;
 * 附录明确:相位表**属未转述、不是未载**,本轮已补)＋ `team/spec-stage3.md` §2.2 / §4。
 *
 * ## 附录 §8 表直接给出的语义(逐相位:谁跑 / 读什么 / 写什么)
 * | 相位 | 谁跑 | 读 | 写 |
 * |---|---|---|---|
 * | A | 感知层 | 世界(天气/时段/潮汐/事件 ＋ `world_seq`)· 时钟 · 感情四维 · 两个缓存 | 环境描述 · 调制信号 · 注意到的事件 · `cache_world_cursor` |
 * | B | 记忆 | `cache_attention` · 情绪 · 输入 | 检索结果(注入 · 评价) |
 * | C | 评价 | 输入 · A 的产出 · B 的产出 · 情绪 · 感情 · 档案 | 评价六维 · `appr_importance` |
 * | D | 情绪 → 感情 → 派生 → 表达 | C 的产出 · 上轮位移 · B 的产出 · A 的调制 · 档案 | 情绪十维 · 感情六维 · 派生量 · 表达六维 |
 * | E | 断面组装 | A–D 的全部产出 ＋ 档案基线 | 断面 |
 * | F | 模型 | 断面 | 七条写回 |
 * | G | 记忆 · 情绪窗口 | F 的写回 · D 的产出 | 记忆条目 · 情绪滑动窗口 `win_` |
 *
 * ## 三条关系(原文标注)与两条不变量
 * A 必须在 C 之前;A 不能在 D 之后;D 内序＝情绪→感情→派生→表达;G 与 F 分开;
 * ① 相位顺序确定性(同输入重跑逐位相同);② **相位不是时基** —— 本文件**不接收任何时间输入**。
 */
import type { PhaseId, PhaseRunResult, PhaseSpec } from '../types/numeric.js';
/** D 的内部顺序(**文档载明**,固定)。 */
export declare const D_INTERNAL_ORDER: readonly string[];
/** 相位全序(满足全部已载约束;其余相对位置由本文件声明,见回报的待确认项)。 */
export declare const PHASE_ORDER: readonly PhaseId[];
/** 一轮开始时**已经在场**的键(上一轮的产物 / 宿主输入);供「不许读别人当前值」的机检使用。 */
export declare const INITIAL_STATE_KEYS: readonly string[];
/** 七个相位的声明(逐字对附录 §8 的表)。 */
export declare const PHASE_SPECS: readonly PhaseSpec[];
/** 按**已载约束**复核一个相位顺序,返回违约项(空＝无违约)。 */
export declare function validatePhaseOrder(order: readonly PhaseId[]): readonly string[];
/** 检查各相位的读取是否**只来自**初始输入或**更早**相位的写入(=违反「读别人当前值」)。 */
export declare function validatePhaseDependencies(order: readonly PhaseId[], specs: readonly PhaseSpec[], initialKeys?: readonly string[]): readonly string[];
/** 跑一轮相位。**纯确定性**:无时间、无随机、无 IO。 */
export declare function runPhases(state: Readonly<Record<string, string>>, options?: {
    readonly order?: readonly PhaseId[];
    readonly specs?: readonly PhaseSpec[];
    readonly numericSteps?: Readonly<Record<string, string>>;
}): PhaseRunResult;
