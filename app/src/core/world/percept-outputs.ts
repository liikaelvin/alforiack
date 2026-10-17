/**
 * 感知层产出**恰五项** ＋ 每项的**来源**（A 条）。
 *
 * 出处（逐字）：
 * - `世界系统.md:107`「产出一共**五项**(第四、五两项都算「注意到的变化」那一类):」
 * - `世界系统.md:121~125` 五行：
 *   「| 当前**天气** | **调制信号**(见 2.4) |」
 *   「| 当前**时段**(昼夜八段) | **环境描述**(一段可读文本)+ **调制信号**(见 2.4 · 6.2) |」
 *   「| **潮汐 / 月相** | 只进**环境描述**——**不调制**(见 7.1.1) |」
 *   「| 正在发生的**事件** | 一条**可被注意到的变化**(若无则空) |」
 *   「| 空间中的**变更**(新增物品等) | 一条"她注意到什么" |」
 * - `世界系统.md:127`「| **边界拒绝**(次元壁拒绝后) | `percept_denied` ——**"用户的消息被世界拒绝了。"就一句**(见 §9.7 乙) |」
 * - `世界系统.md:130`「**边界拒绝来自次元壁,不是来自世界。** 它列在这里,是因为它同样是**感知层的产出**。」
 *
 * ⚠️ 本件**只落产出名与来源**；「从四类里挑走哪些」的规则**不在资产里**（`世界系统.md:109`
 * 「而"从这四类里挑走哪些"的规则,**不在这份文档里 —— 它在档案的「驱动」区块**」）⇒ 本件不落。
 */

/** 恰好五项产出名（`世界系统.md:107` 的「五项」为**上界与下界**）。 */
export const PERCEPT_OUTPUTS: readonly string[] = [
  '调制信号',
  '环境描述',
  '一条可被注意到的变化',
  '一条"她注意到什么"',
  'percept_denied',
];

/** 产出计数（＝`PERCEPT_OUTPUTS.length`；`世界系统.md:107` 的「五项」）。 */
export const PERCEPT_OUTPUT_COUNT = 5;

/** 来源枚举：世界侧／次元壁侧。 */
export const PERCEPT_SOURCES = ['世界', '次元壁'] as const;
export type PerceptSource = (typeof PERCEPT_SOURCES)[number];

/** 逐项来源（与 `PERCEPT_OUTPUTS` **同序、等长**）。 */
export const PERCEPT_OUTPUT_SOURCES: readonly PerceptSource[] = [
  '世界',
  '世界',
  '世界',
  '世界',
  '次元壁',
];

/** `percept_denied` 的载体名（`世界系统.md:127` 逐字）。 */
export const BOUNDARY_SOURCE_RULE =
  '边界拒绝来自次元壁,不是来自世界。它列在这里,是因为它同样是感知层的产出。';

/** 产出名逐字比对的唯一失败通道（消息即原因）。 */
export class PerceptOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PerceptOutputError';
  }
}

/** 五项逐字同序、等条数；多／少／次序颠倒／改名 ⇒ 真抛。 */
export function assertPerceptOutputs(outputs: readonly string[]): void {
  if (outputs.length !== PERCEPT_OUTPUT_COUNT) {
    throw new PerceptOutputError(
      `感知层产出一共五项（世界系统.md:107），收到 ${outputs.length} 项`,
    );
  }
  for (let i = 0; i < PERCEPT_OUTPUT_COUNT; i += 1) {
    if (outputs[i] !== PERCEPT_OUTPUTS[i]) {
      throw new PerceptOutputError(
        `第 ${i + 1} 项应为「${PERCEPT_OUTPUTS[i]}」，收到「${outputs[i]}」`,
      );
    }
  }
}

/** **最后一项**的来源必须＝`次元壁`；其余项必须＝`世界`（L130／L132）。 */
export function assertPerceptSource(marker: string, source: string): void {
  const index = PERCEPT_OUTPUTS.indexOf(marker);
  if (index < 0) {
    throw new PerceptOutputError(`未知产出名「${marker}」`);
  }
  const expected = PERCEPT_OUTPUT_SOURCES[index];
  if (source !== expected) {
    throw new PerceptOutputError(
      `「${marker}」的来源应为「${expected}」，收到「${source}」`,
    );
  }
}
