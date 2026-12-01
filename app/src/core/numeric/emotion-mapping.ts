/**
 * core/numeric/emotion-mapping.ts —— **六维 → 八情绪「必要条件」总表**（只读面 ＋ 结构校验）
 *
 * 出处（逐字，行号指向原句所在行；`—` 在资产里就是「不构成必要条件」）：
 * - `变量定义.md` **L294**「| 情绪 | 愉悦性 | 预期性 | 归因 | 可控性 | 应对 | 重要性 |」（表头六列）
 * - `变量定义.md` **L296–L303** 八行（喜悦／悲伤／接纳／厌恶／恐惧／愤怒／惊讶／期待）
 * - `变量定义.md` **L305**「**读法**:每一行列出**必要条件**,不是完整函数。」
 * - `变量定义.md` **L306**「真实的映射还有惯性、记忆注入、感情调制的参与。」
 * - `变量定义.md` **L322**「**关于惊讶的效价**:表里写"任意",意思是——」／**L323**「> **惊讶这一维本身不带好坏。**」⇒ 惊讶行的愉悦性＝「任意」
 *
 * ⚠️ 本文件**只落结构**：行的条数／列名的条数／「必要条件 vs 完整函数」这一口径。
 * 表里**没有数**（值是「高／低／任意」或一个来源名）⇒ 本文件**不取任何数值**。
 * 行上只出现**资产里的中文情绪名**（不发明 id）；「哪一名对应哪个权威 id」由调用方给映射 ⇒ 本文件不裁。
 */

import { AUTHORITATIVE_IDS } from '../id-authority.js';
import { resolved, undeterminedBecause, undeterminedWithReason } from './undetermined.js';
import type { Resolved } from '../../types/numeric.js';

/** 评价六维的列名（L294 表头原样顺序；**列名不是 id**）。 */
export const EMOTION_CONDITION_COLUMNS: readonly string[] = ['愉悦性', '预期性', '归因', '可控性', '应对', '重要性'];

/**
 * 必要条件表的一格。
 * - `—` ⇒ `null`（资产原样：**不构成该情绪的必要条件**）；
 * - `任意` ⇒ `'any'`（L322：惊讶不带好坏）；
 * - 其余 ⇒ 字面串（`高`／`低`／`在对方`／`环境或自己`／`环境或未知`）。
 */
export type ConditionCell = string | null;

/** 一行：一种情绪（**资产里的中文名**）的必要条件六元组（逐列对 L294 表头）。 */
export interface EmotionConditionRow {
  readonly emotionName: string;
  readonly sourceLine: string;
  readonly conditions: readonly ConditionCell[];
}

/** 八情绪的必要条件表（行序＝L296–L303；情绪名逐字取自该行）。 */
export const EMOTION_CONDITION_ROWS: readonly EmotionConditionRow[] = [
  { emotionName: '喜悦', sourceLine: 'L296', conditions: ['高', null, null, null, null, '高'] },
  { emotionName: '悲伤', sourceLine: 'L297', conditions: ['低', '低', '环境或自己', null, '低', '高'] },
  { emotionName: '接纳', sourceLine: 'L298', conditions: ['高', null, '在对方', null, null, null] },
  { emotionName: '厌恶', sourceLine: 'L299', conditions: ['低', null, '在对方', null, null, null] },
  { emotionName: '恐惧', sourceLine: 'L300', conditions: ['低', '高', '环境或未知', null, '低', '高'] },
  { emotionName: '愤怒', sourceLine: 'L301', conditions: ['低', null, '在对方', '高', '高', '高'] },
  { emotionName: '惊讶', sourceLine: 'L302', conditions: ['any', '高', null, null, null, null] },
  { emotionName: '期待', sourceLine: 'L303', conditions: ['高', '高', null, null, null, null] },
];

/** 资产后缀（L305–L306）：这**不是**完整函数。 */
export const EMOTION_CONDITION_READING = {
  necessaryOnly: '每一行列出必要条件,不是完整函数',
  additionalInputs: ['惯性', '记忆注入', '感情调制'],
  sourceLine: 'L305–L306',
} as const;

/** 表破了（形状层面，不是缺输入）。 */
export class EmotionMappingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmotionMappingError';
  }
}

/** 表自检：恰八行（L296–L303）、每行六格、列名恰对 L294 表头、行号非空；多／少一行即抛。 */
export function assertEmotionConditionTable(
  rows: readonly EmotionConditionRow[] = EMOTION_CONDITION_ROWS,
  columns: readonly string[] = EMOTION_CONDITION_COLUMNS,
): number {
  if (rows.length !== 8) {
    throw new EmotionMappingError(`必要条件表行数≠8（L296–L303）：实得 ${String(rows.length)}`);
  }
  if (columns.length !== 6) {
    throw new EmotionMappingError(`表头列数≠6（L294）：实得 ${String(columns.length)}`);
  }
  const bad = rows.filter((row) => row.conditions.length !== columns.length || row.sourceLine === '' || row.emotionName === '');
  if (bad.length > 0) {
    throw new EmotionMappingError(`条件格数≠表头列数或行号／情绪名为空：${bad.map((row) => row.emotionName).join('／')}`);
  }
  return rows.length;
}

/* ─────────── 数值通路：评价六维 → 八维（前四对）推动量 ───────────
 * 出处：`app/reports/spec-eval-emo-derivation.md` §1.1（F1–F7 的归一式）§1.2（门控乘子）。
 * ⚠️ **强度系数**（`参数清单.md:101` `#3` 的 `W` 72 数＋`b` 8 数）**未载** ⇒ 本处只给**门控值**
 *   （必要条件满足度，`[0,1]`），**不补任何系数、不发明数值**；系数到位前，门控值即推动量的
 *   **团队构造**取值（形式取自规格，数一个未自定）。第五对（趋近/疏离）不在本表（八步第 3 步）。
 */

/** 评价六维的**权威标识符**（`变量列表.md` L38–43 原名；列名→id 的对应只此一处）。 */
export const APPRAISAL_IDS = {
  pleasantness: 'appr_pleasantness',
  expectancy: 'appr_expectancy',
  agency: 'appr_agency',
  controllability: 'appr_controllability',
  coping: 'appr_coping',
  importance: 'appr_importance',
} as const;

/** 规格 §1.1 的归一特征（F1–F7；`a_env`＝F8 规格取 0，故不出现）。 */
export interface AppraisalFeatures {
  readonly plea: number; readonly expe: number; readonly aOther: number;
  readonly aSelf: number; readonly ctrl: number; readonly cope: number; readonly impo: number;
}

/** 六维 → 归一特征（`(x+1)/2`／`x` 照规格 §1.1）；缺任一维 ⇒ `undetermined`（不代填）。 */
export function appraisalFeatures(appraisal: Readonly<Record<string, number>>): Resolved<AppraisalFeatures> {
  const missing = Object.values(APPRAISAL_IDS).filter((id) => typeof appraisal[id] !== 'number' || !Number.isFinite(appraisal[id]));
  if (missing.length > 0) return undeterminedBecause(`评价六维缺 ${missing.join('／')}（不代填）`);
  const at = (id: string): number => appraisal[id] as number;
  return resolved({
    plea: (at(APPRAISAL_IDS.pleasantness) + 1) / 2,
    expe: at(APPRAISAL_IDS.expectancy),
    aOther: (1 - at(APPRAISAL_IDS.agency)) / 2,
    aSelf: (at(APPRAISAL_IDS.agency) + 1) / 2,
    ctrl: at(APPRAISAL_IDS.controllability),
    cope: at(APPRAISAL_IDS.coping),
    impo: at(APPRAISAL_IDS.importance),
  });
}

/** 一格 → 门控因子：`高`⇒`f`、`低`⇒`1−f`（§1.2）；`—`／`任意` 不进门控。 */
function gateFactor(cell: ConditionCell, column: number, f: AppraisalFeatures): number | null {
  if (cell === null || cell === 'any') return null;
  if (column === 2) {
    if (cell === '在对方') return f.aOther;
    if (cell === '环境或自己') return f.aSelf;
    return null; // 「环境或未知」：§1.1 F8 取 0、§1.2 不进 G_fear（规格显式留白）
  }
  const base = [f.plea, f.expe, f.ctrl, f.ctrl, f.cope, f.impo][column] as number;
  if (cell === '高') return base;
  if (cell === '低') return 1 - base;
  throw new EmotionMappingError(`必要条件表出现规格未载的格值「${cell}」`);
}

/** **评价六维 → 八维推动量**（键＝权威 `emo_*` id；值＝门控乘积 `[0,1]`）。 */
export function emotionPushFromAppraisal(appraisal: Readonly<Record<string, number>>): Resolved<Record<string, number>> {
  const features = appraisalFeatures(appraisal);
  if (features.status !== 'resolved') return undeterminedWithReason<Record<string, number>>(features.reason);
  const idByName = new Map(AUTHORITATIVE_IDS.map((entry) => [entry.name, entry.id]));
  const push: Record<string, number> = {};
  for (const row of EMOTION_CONDITION_ROWS) {
    const id = idByName.get(row.emotionName);
    if (id === undefined) return undeterminedBecause<Record<string, number>>(`情绪「${row.emotionName}」无权威 id（不代拟）`);
    let gate = 1;
    row.conditions.forEach((cell, column) => {
      const factor = gateFactor(cell, column, features.value);
      if (factor !== null) gate *= factor;
    });
    push[id] = gate;
  }
  return resolved(push);
}

/** 引用层面：行上的情绪名必须出现在**调用方给的权威名单**里，且每名恰一行。 */
export function assertEmotionConditionNames(
  rows: readonly EmotionConditionRow[],
  authoritativeNames: readonly string[],
): number {
  const known = new Set(authoritativeNames);
  const foreign = rows.filter((row) => !known.has(row.emotionName));
  const names = rows.map((row) => row.emotionName);
  if (foreign.length > 0 || new Set(names).size !== names.length) {
    throw new EmotionMappingError(`情绪名不在权威名单内或重复：表外=[${foreign.map((row) => row.emotionName).join('／')}]`);
  }
  return rows.length;
}
