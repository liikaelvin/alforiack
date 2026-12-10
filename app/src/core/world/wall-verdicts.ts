/**
 * 未见211·世界（第十三组）—— `世界系统.md` §9.6／§9.8 的判据位。
 * 为何在世界侧：§9.5 原话「上帝行为阻止是**世界法则**对写入的过滤」——这两节是那次过滤的判定形态。
 * 形态：零 import／零写路径／零真实时钟；数据位零数字；引用**剥 Markdown 记号后逐字对齐**。
 */

export type GodActForm = '需要一次"操作"' | '只是一句话';
export type GodActDisposal = '拒绝' | '不生效';

/** §9.6 L794：两种形态，处置完全不同。 */
export const FORMS_RULE = '上帝行为有两种形态,处置完全不同';

/** §9.6 L798–L799：形态 → 处置 → 例 → 她（四列，同序）。 */
export const FORM_ROWS: ReadonlyArray<{
  form: GodActForm; disposal: GodActDisposal; example: string; her: string;
}> = [
  { form: '需要一次"操作"', disposal: '拒绝', example: '改法则 / 删她 / 给超能力 / 进她的世界', her: '不经历' },
  { form: '只是一句话', disposal: '不生效', example: '否认她身份 / 改写她过去的话', her: '听到了,会反应,但不会变' },
];

/** §9.6 L820：约束的是「写入」，不是「说话」。 */
export const WRITE_NOT_SPEECH_RULE = '它约束的是"写入",不是"说话"。';

/** §9.8 L918–L919：他能看到她；她看不到他。 */
export const ONE_WAY_ROWS = [
  { who: '他能看到她', can: true, why: '她的世界对他是开着的' },
  { who: '她能看到他', can: false, why: '她只能通过他说的话知道他的世界' },
] as const;

/** §9.8 L922：单向是——他有一扇窗，她没有。 */
export const ONE_WAY_RULE = '单向是:他有一扇窗,她没有。';

export class GodActError extends Error {
  constructor(message: string) { super(message); this.name = 'GodActError'; }
}

/** 形态决定处置：答错的处置当场抛，不静默纠正。 */
export function assertGodActForm(form: string, claimed: GodActDisposal): GodActDisposal {
  const row = FORM_ROWS.find((item) => item.form === form);
  if (!row) throw new GodActError(`上帝行为只有两种形态，没有「${form}」`);
  if (row.disposal !== claimed) throw new GodActError(`「${form}」的处置是「${row.disposal}」，不是「${claimed}」`);
  return row.disposal;
}

/** 把「约束写入」说成「约束说话」即抛。 */
export function assertConstrainsWriteNotSpeech(claim: string): void {
  if (!claim.includes('写入')) throw new GodActError('世界法则约束的是「写入」，不是「说话」');
}

/** 反过来声称「她能看到他」即抛。 */
export function assertOneWay(who: string, claimsSheSeesHim: boolean): void {
  const row = ONE_WAY_ROWS.find((item) => item.who === who);
  if (!row) throw new GodActError(`单向只有两行，没有「${who}」`);
  if (claimsSheSeesHim && !row.can) throw new GodActError(`「${who}」为假：他有一扇窗，她没有`);
}
