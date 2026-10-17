/**
 * core/world/daypart-modulation.ts —— **昼夜八段的调制表（只落记号，不落幅度）**
 * （`世界系统.md` §2.4 乙：L187／L189／L191／L193–L199）
 *
 * ⚠️ 资产**未载任何幅度**（`./daypart.ts` 文件头已登记「调制度量属另一档、承接形状未定」）
 * ⇒ 本件只落记号（`↓↓`／`↓`／`↑`／`——`），幅度与调制函数**一律不落**；
 * 记号位一旦出现数字 ⇒ 真抛（防把未载幅度写成既成事实）。零 import（自足）、零数值。
 */

/** L189 逐字。 */
export const DAYPART_MODULATION_LANDING = '**落点是「明暗节律」——它调的是清醒程度和话的长短。**';

/** L191 表头逐字（三列记号列）。 */
export const DAYPART_MODULATION_COLUMNS = ['唤醒基线', '句长', '自我暴露'] as const;

/** 记号词表（**只由 L193–L199 出现过的记号归纳**；`——`＝该列无调制）。 */
export const MODULATION_MARKS = ['↓↓', '↓', '↑', '——'] as const;

/** 一个记号。 */
export type ModulationMark = (typeof MODULATION_MARKS)[number];

/** 资产一行（`上午 / 中午` 是资产原样的合并行，本件不拆）。 */
export interface DaypartModulationRow {
  readonly slot: string; readonly span: string;
  readonly wakeBaseline: ModulationMark; readonly sentenceLength: ModulationMark; readonly selfDisclosure: ModulationMark;
}

/** L193–L199 七行，逐字同序（不换序、不合并、不新增行）。 */
export const DAYPART_MODULATION_ROWS: readonly DaypartModulationRow[] = [
  { slot: '凌晨', span: '00–05', wakeBaseline: '↓↓', sentenceLength: '↓', selfDisclosure: '↑' },
  { slot: '深夜', span: '22–00', wakeBaseline: '↓', sentenceLength: '↓', selfDisclosure: '↑' },
  { slot: '清晨', span: '05–08', wakeBaseline: '↑', sentenceLength: '——', selfDisclosure: '——' },
  { slot: '上午 / 中午', span: '', wakeBaseline: '↑', sentenceLength: '——', selfDisclosure: '——' },
  { slot: '下午', span: '14–17', wakeBaseline: '——', sentenceLength: '——', selfDisclosure: '——' },
  { slot: '傍晚', span: '17–19', wakeBaseline: '↓', sentenceLength: '——', selfDisclosure: '——' },
  { slot: '夜晚', span: '19–22', wakeBaseline: '↓', sentenceLength: '——', selfDisclosure: '——' },
];

/** 表体行数（＝L193–L199 行数；不变量，守卫用）。 */
export const DAYPART_MODULATION_ROW_COUNT = 7;

/**
 * **表守卫**（L191＋L193–L199）：行数、时段列逐字同序、三个记号位都在词表内；
 * 记号位出现**数字** ⇒ 抛（资产只给记号、未给幅度）。
 */
export function assertDaypartModulation(rows: readonly DaypartModulationRow[]): void {
  if (rows.length !== DAYPART_MODULATION_ROW_COUNT) {
    throw new Error(`昼夜八段调制表应为 ${String(DAYPART_MODULATION_ROW_COUNT)} 行（世界系统.md L193–L199），收到 ${String(rows.length)}`);
  }
  const seen = rows.map((row) => row.slot).join('|');
  const canon = DAYPART_MODULATION_ROWS.map((row) => row.slot).join('|');
  if (seen !== canon) throw new Error(`时段列应逐字同序为 ${canon}，收到 ${seen}（世界系统.md L193–L199）`);
  for (const [index, row] of rows.entries()) {
    const cells = [['唤醒基线', row.wakeBaseline], ['句长', row.sentenceLength], ['自我暴露', row.selfDisclosure]] as const;
    for (const [column, mark] of cells) {
      if (/\d/.test(mark)) throw new Error(`第 ${String(index)} 行「${column}」＝${mark}：资产（世界系统.md L191／L193–L199）只给记号、未给幅度 ⇒ 数字即发明`);
      if (!(MODULATION_MARKS as readonly string[]).includes(mark)) throw new Error(`第 ${String(index)} 行「${column}」记号＝${mark}：不在 L193–L199 出现过的记号内`);
    }
  }
}
