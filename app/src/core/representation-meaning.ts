/** core/representation-meaning.ts —— **「表现」逐类含义与合格判据**的机验形态（`定义层.md` L221–L225／L230–L233）
 * 原样句：注入→「**给模型的指导** —— 高了低了该往哪走」→`AI`／派生→「**它被谁读** —— 没有消费者就是装饰」→`代码`／
 * 观测→「**可检查的行为** —— 怎么判定」→`人`；判据：注入「**推不出来**」／派生「**有人读**」／观测「**可计数 / 可二分**」。
 * ⚠️ 「某个具体的量属于哪一类」由**调用方传入**；本文件**不含任何数值**。
 */
/** 量的三类（＝「表现」被重载三次的那三类）。 */
export type MeaningFamily = '注入的' | '派生的' | '观测的';
/** 一类的含义＋合格判据＋读者（次序＝`定义层.md` L221–L225 的表序）。 */
export interface MeaningSpec {
  readonly family: MeaningFamily;
  readonly slotMeaning: string;
  readonly criterion: string;
  readonly reader: string;
  readonly source: string;
}
export const MEANING_SPECS: readonly MeaningSpec[] = [
  { family: '注入的', slotMeaning: '给模型的指导 —— 高了低了该往哪走', criterion: '推不出来', reader: 'AI', source: '定义层 L221–L225／L230–L233' },
  { family: '派生的', slotMeaning: '它被谁读 —— 没有消费者就是装饰', criterion: '有人读', reader: '代码', source: '定义层 L221–L225／L230–L233' },
  { family: '观测的', slotMeaning: '可检查的行为 —— 怎么判定', criterion: '可计数 / 可二分', reader: '人', source: '定义层 L221–L225／L230–L233' },
];
/** 「表现」三态处置（`定义层.md` L175–L179：留／删／移到 `obs_`）。 */
export const DISPOSITIONS: readonly { readonly handling: string; readonly criterion: string }[] = [
  { handling: '留', criterion: '它携带了量推不出来的东西' },
  { handling: '删', criterion: '它只是把某个注入量换个说法' },
  { handling: '移到 obs_', criterion: '它是"该被检查的行为"：可计数、可判定' },
];
/** 一条判定：该量按本类判据算不算合格。 */
export interface MeaningVerdict {
  readonly family: MeaningFamily;
  readonly criterion: string;
  readonly satisfied: boolean;
  readonly reason: string;
}/** 取一类的判据材料；类别未知 ⇒ `null`（**不推定**）。 */
export function specFor(family: string): MeaningSpec | null {
  return MEANING_SPECS.find((item) => item.family === family) ?? null;
}
/**
 * 按**类别的判据**判定「表现」合不合格（观测类的判据原文是「可计数 / 可二分」——**只比字面**，
 * 不替文档决定什么叫可计数）。类别未知 ⇒ `null`。
 */
export function judgeRepresentation(
  family: string,
  evidence: { readonly inferable?: boolean; readonly readerCount?: number; readonly countable?: boolean } = {},
): MeaningVerdict | null {
  const spec = specFor(family);
  if (spec === null) return null;
  const rows: Readonly<Record<MeaningFamily, readonly [boolean, string, string]>> = {
    注入的: [evidence.inferable === false, '推不出来', '只是把某个注入量换个说法'],
    派生的: [(evidence.readerCount ?? 0) > 0, '有人读', '没有消费者就是装饰'],
    观测的: [evidence.countable === true, '可计数 / 可二分', '不可计数也不可二分'],
  };
  const [satisfied, pass, fail] = rows[spec.family];
  return { family: spec.family, criterion: spec.criterion, satisfied, reason: satisfied ? pass : fail };
}
/** 不合格 ⇒ **抛错**（判据要能真拦）。 */
export function assertRepresentation(row: MeaningVerdict | null): void {
  if (row === null) throw new Error('「表现」的类别未知：不推定（定义层 L217 三类重载）');
  if (row.satisfied) return;
  throw new Error(`「${row.family}」的合格判据「${row.criterion}」不满足：${row.reason}`);
}
