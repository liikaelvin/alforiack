/**
 * core/authority/tomb-read-path.ts —— **墓碑进不了任何运行时的读取路径**（「未见211·安全/边界（第八组）」①）
 *
 * 依据（原样句，行号实测 `墓碑.md`）：
 * - L18「| **谁读它** | **只有扫墓的人(用户)** —— **没有任何模块读它** |」
 * - L24「> **它是说:墓碑进不了任何运行时的读取路径。**」
 * - L27「> **唯一读它的是人**(扫墓)。**系统自己一眼都不看。**」
 * 口径：**只落结构**（读者闭集／负存在性／判定无第三态）——**不新取值**、不写盘、不新增写入口。
 * ⚠️ 与 `tomb.ts` 的 `sweepRead` **不是同一件事**（**我方推演**）：那件管「扫墓能看哪两槽」，
 *    本件管「**谁**能读墓碑」——一个管面，一个管读者。
 */

/** 表行（`墓碑.md` L18「谁读它」一格，逐字；本件不自造第三个读者）。 */
export const TOMB_READER_ROW = {
  item: '谁读它',
  answer: '只有扫墓的人(用户) —— 没有任何模块读它',
  sourceLine: 18,
} as const;

/** L24／L27 逐字（拆成可机检片段，不连写、不释义）。 */
export const TOMB_NO_RUNTIME_READ_PATH = '墓碑进不了任何运行时的读取路径';
export const TOMB_ONLY_HUMAN_READER = '唯一读它的是人';
export const TOMB_SYSTEM_BLIND = '系统自己一眼都不看';

/** 读者闭集（**只有一档**：人；模块侧恒空）。 */
export const TOMB_READERS = [{ reader: '扫墓的人(用户)', sourceLine: 18 }] as const;

/** **恒空**：没有任何模块读它（L18）——填一条＝自造一条运行期读取路径。 */
export const TOMB_MODULE_READERS: readonly string[] = [];

/** 判定两态：在册（人读）／未载。**类型里没有「模块可读」这一态**。 */
export type TombReaderVerdict = '在册(人读)' | '未载';

export interface TombReaderDecision {
  readonly verdict: TombReaderVerdict;
  readonly code: string;
  readonly note: string;
}

/**
 * 判读一档读者名。**在册 ⇒ 人读；表外 ⇒ `未载`（不猜、不推定放行）**。
 * `未载` **不等于**「可以读」——墓碑进不了任何运行时的读取路径（L24）。
 */
export function judgeTombReader(reader: string): TombReaderDecision {
  const hit = TOMB_READERS.find((row) => row.reader === reader);
  if (hit !== undefined) {
    return { verdict: '在册(人读)', code: 'tomb-reader-recorded', note: `L${hit.sourceLine}：只有扫墓的人(用户)` };
  }
  return {
    verdict: '未载',
    code: 'tomb-reader-unrecorded',
    note: '未找到 ≠ 可读：没有任何模块读它（L18）；系统自己一眼都不看（L27）',
  };
}
