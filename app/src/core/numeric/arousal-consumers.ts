/**
 * core/numeric/arousal-consumers.ts —— `emo_arousal` 的**三个**消费者（内容锚）
 *
 * 出处（原样句，按内容锚检索；行号仅作注释）：`派生量与动力学.md` L159
 * 「它的三个消费者已经在用:句长(3.1)、动作密度(3.2)、注意力焦点(三部分架构 8.2)。」
 *
 * ⚠️ 不取任何数值：个数＝原句「三个」；名字与出处标签＝原句逐字。
 */

/** 原句整行（内容锚：检件按这一唯一子串检索资产，不靠行号）。 */
export const AROUSAL_CONSUMER_SENTENCE = '它的三个消费者已经在用:句长(3.1)、动作密度(3.2)、注意力焦点(三部分架构 8.2)。';

/** 一个消费者一行：名字＋出处标签（原句括号内）＋整段引文＋资产行号。 */
export interface ArousalConsumer {
  readonly name: string;
  readonly where: string;
  readonly quote: string;
  readonly source: string;
}

/** 个数＝原句「三个」。 */
export const AROUSAL_CONSUMER_COUNT = 3;

export const AROUSAL_CONSUMERS: readonly ArousalConsumer[] = [
  { name: '句长', where: '3.1', quote: '句长(3.1)', source: 'L159' },
  { name: '动作密度', where: '3.2', quote: '动作密度(3.2)', source: 'L159' },
  { name: '注意力焦点', where: '三部分架构 8.2', quote: '注意力焦点(三部分架构 8.2)', source: 'L159' },
];

export function arousalConsumerViolations(rows: readonly ArousalConsumer[] = AROUSAL_CONSUMERS): readonly string[] {
  const out: string[] = [];
  const canonical = AROUSAL_CONSUMERS.map((row) => row.name).join('/');
  const names = rows.map((row) => row.name);
  if (rows.length !== AROUSAL_CONSUMER_COUNT) {
    out.push(`消费者必须恰 ${String(AROUSAL_CONSUMER_COUNT)} 个（原句「三个」）：实际 ${String(rows.length)} 个`);
  }
  if (names.join('/') !== canonical) out.push(`消费者名称或次序必须＝「${canonical}」`);
  if (new Set(names).size !== names.length) out.push('消费者重复登记');
  for (const row of rows) {
    const segment = `${row.name}(${row.where})`;
    if (!AROUSAL_CONSUMER_SENTENCE.includes(segment)) out.push(`「${row.name}」的出处标签「${row.where}」不在原句里`);
    else if (row.quote !== segment) out.push(`「${row.name}」的引文必须整段＝「${segment}」（不得拼接）`);
    if (!/^L\d+$/.test(row.source)) out.push(`「${row.name}」缺资产行号（trace 断开）`);
  }
  return out;
}

export function assertArousalConsumers(rows: readonly ArousalConsumer[] = AROUSAL_CONSUMERS): void {
  const bad = arousalConsumerViolations(rows);
  if (bad.length > 0) throw new Error(`emo_arousal 消费者登记违例 ${String(bad.length)} 处：\n${bad.join('\n')}`);
}

export function arousalConsumerOf(name: string, rows: readonly ArousalConsumer[] = AROUSAL_CONSUMERS): ArousalConsumer {
  const hits = rows.filter((row) => row.name === name);
  if (hits.length === 0) throw new Error(`「${name}」不是 emo_arousal 的消费者（原句只登记三个）`);
  if (hits.length > 1) throw new Error(`消费者「${name}」重复登记`);
  return hits[0];
}
