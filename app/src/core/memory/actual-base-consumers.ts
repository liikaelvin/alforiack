/**
 * core/memory/actual-base-consumers.ts —— **「实际底色」的两个消费者：表达／评价**（资产 `记忆系统.md` L665–L677）
 * 出处（原样句）：L669「| **表达** | 五个标量的驱动式**读实际底色,不读原始基础值** |」；
 * L670「| **评价** | **成长滤镜**——长期层的那一半偏见 |」
 * 本条补什么：改前「成长滤镜」在 `app/src/core/memory` **0 命中** ⇒ 消费者怎么读「实际底色」无处可查：
 * 表达侧可以照旧读**原始基础值**、评价侧可以绕开成长滤镜，**代码不报错**。
 * 现函数**只判**——不接表达层、不改评价口径 ⇒ **不是写入口**。
 * 数值纪律（R9）：本文件**不含数值常量**；两行消费者的读者名／读法＝L669–L670 原样。
 */
/** L669–L670 两行（`line` 只作出处标注）。 */
export const ACTUAL_BASE_CONSUMERS = [
  { reader: '表达', does: '五个标量的驱动式读实际底色,不读原始基础值', line: 669 },
  { reader: '评价', does: '成长滤镜——长期层的那一半偏见', line: 670 },
] as const;
/** L669 的拒收面原样（表达不许读原始基础值）。 */
export const NO_RAW_BASELINE = '五个标量的驱动式读实际底色,不读原始基础值';
/** L672 原样句（两个派生量各就各位）。 */
export const TWO_DERIVED_QUANTITIES = '这条定义顺带让两个派生量各就各位';

/** 一次消费者申报：`reader`＝谁读，`reads`＝读的是哪个量。 */
export interface ConsumerSpec { readonly reader: string; readonly reads: string }

/**
 * 核对消费者读的是哪个量（**只判，不写**）。
 * - `reader` 不在 L669–L670 两行 ⇒ **抛错**（不代拟第三个读者）；
 * - 表达读「原始基础值／基础值」⇒ **抛错**（L669）；
 * - 评价不读「成长滤镜」⇒ **抛错**（L670）；
 * - `reads` 空 ⇒ **抛错**（不许留空顶替）。
 */
export function requireConsumerReadsActualBase(spec: ConsumerSpec): string {
  const row = ACTUAL_BASE_CONSUMERS.find((consumer) => consumer.reader === spec.reader);
  if (row === undefined) {
    throw new Error(`实际底色只有两个消费者(L669–L670):${ACTUAL_BASE_CONSUMERS.map((consumer) => consumer.reader).join('／')};收到 ${JSON.stringify(spec.reader)}`);
  }
  if (typeof spec.reads !== 'string' || spec.reads.trim() === '') throw new Error(`消费者 ${spec.reader} 的读物不得为空(L669–L670:空＝无从对账)`);
  if (spec.reader === '表达' && spec.reads !== '实际底色') {
    throw new Error(`${NO_RAW_BASELINE}(L669):表达读到的是 ${JSON.stringify(spec.reads)},不是「实际底色」`);
  }
  if (spec.reader === '评价' && spec.reads !== '成长滤镜') {
    throw new Error(`${TWO_DERIVED_QUANTITIES}(L672):评价读到的是 ${JSON.stringify(spec.reads)},不是「成长滤镜」(L670)`);
  }
  return row.does;
}
