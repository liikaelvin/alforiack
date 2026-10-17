/**
 * core/world/modulation-paths.ts —— **调制只调「倾向」／事件走另一条通路／世界是中性的**
 * 依据（`世界系统.md`，逐字）：L230「天气调制的是「倾向」,不是「值」。」
 * L232–L233「它让某种情绪**更容易发生**,但**不产生情绪**。」／「改变的是**敏感度和速率**,不是**结果**。」
 * L280「事件  →  注意到的变化        →  影响这次评价什么」；L285–L287 通路表三行；
 * L297「而没被注意到的事件**不会进入记忆**」；L302「**世界是中性的,意义由她赋予。**」；L601–L602「两样都要」。
 * 零 import；零数值；调制幅度／权重／速率资产未载 ⇒ 一律不落。
 */
export const TENDENCY_RULE = '天气调制的是「倾向」,不是「值」。';
export const TENDENCY_DETAILS = ['它让某种情绪更容易发生,但不产生情绪。', '改变的是敏感度和速率,不是结果。'] as const;
export const EVENT_PATH_LINE = '事件  →  注意到的变化        →  影响这次评价什么';
export const ATTENTION_MEMORY_RULE = '而没被注意到的事件**不会进入记忆**';

export type WorldSource = '天气 / 时段' | '事件' | '潮汐 / 月相';
export type PathRow = { readonly source: WorldSource; readonly channel: string; readonly landing: string };

/** L285–L287 三行（同序）。 */
export const WORLD_PATHS: readonly PathRow[] = [
  { source: '天气 / 时段', channel: '调制信号', landing: '评价 / 基线 / 衰减 / 阈值 / 表达(A–E)' },
  { source: '事件', channel: '`percept_notice`', landing: '**评价的输入** + **记忆候选**' },
  { source: '潮汐 / 月相', channel: '环境描述', landing: '**只进内容,不调制**' },
];
export const NEUTRAL_RULE = '**世界是中性的,意义由她赋予。**';
export const BOTH_NEEDED = [
  '一个只有调制的世界,会在输出里**看不见**;',
  '一个只有内容的世界,她**没什么可说的**。**两样都要。**',
] as const;

const fail = (message: string): never => {
  throw new Error(message);
};

/** §2.5：调制落点只认「倾向」；自称调「值」⇒ 真抛。 */
export function assertTendencyNotValue(target: string): void {
  if (target !== '倾向') fail(`调制落点＝「${target}」：L230 只说「${TENDENCY_RULE}」——值不在这里`);
}

/** §2.5：调制不产生情绪 ⇒ 产出名含「情绪」真抛。 */
export function assertNoEmotionProduced(outputs: readonly string[]): void {
  for (const output of outputs) {
    if (output.includes('情绪')) fail(`产出「${output}」就是情绪本身：L232「${TENDENCY_DETAILS[0]}」`);
  }
}

/** §2.7：按来源取通路／落点（表里没有这一行 ⇒ 真抛，L289「这条通路不能省」）。 */
export function pathOf(source: string): PathRow {
  const row = WORLD_PATHS.find((item) => item.source === source);
  if (row === undefined) throw new Error(`来源「${source}」不在 L285–L287 那张表里（L289「这条通路不能省」）`);
  return row;
}

/** §2.8／§7.1.1：只有调制或只有内容 ⇒ 真抛（L601–L602「两样都要」）。 */
export function assertBothNeeded(hasModulation: boolean, hasContent: boolean): void {
  if (!hasModulation || !hasContent) fail(`只有一侧：L601–L602「${BOTH_NEEDED.join('')}」`);
}
