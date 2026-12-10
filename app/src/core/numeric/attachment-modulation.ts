/**
 * core/numeric/attachment-modulation.ts —— **后果四:焦虑与回避走两条不同的通路**(只读结构面)
 *
 * 出处(`定义层.md` 逐字,行号指向原句):
 * - **L515**「### 后果四:焦虑与回避走两条不同的通路(已确认)」
 * - **L517**「焦虑与回避对**情绪衰减**的作用路径不是同一条:」
 * - **L521**「| **焦虑高** | **衰减速度** | 负面情绪**赖着不走**(反复思虑) |」
 * - **L522**「| **回避高** | **表达通道** | 负面情绪**被压下不说**,但内部强度未必衰减 |」
 * - **L527**「**焦虑调衰减,回避调表达。**」
 * - **L529**「两条**独立的通路**,而且可以分别观测:」
 * - **L530**「一个看负面情绪的**持续时间**,一个看负面情绪的**说出比例**。」
 * - **L537–L540**「**跨的是**」＝本后果「**两个变量**」/ 后果二「**同一个变量的两层**」;
 *   「**不要用同一个名字把它们当成一条。**」
 *
 * ⚠️ 资产**不给强度、不给权重、不给阈值**:两行只给「变量 → 影响的是哪个面」⇒
 * 本文件只落**结构**(通路的两端),**一个量值都不写**。
 */

/** 通路起点:依恋二维(资产 L519 首列的两个变量)。 */
export type AttachmentVariable = 'aff_attach_anx' | 'aff_attach_avo';

/** 通路终点:被调制的那一面(资产 L521／L522 第二列逐字)。 */
export type ModulatedFace = '衰减速度' | '表达通道';

/** 一条通路登记。 */
export interface AttachmentModulationRow {
  readonly variable: AttachmentVariable;
  /** 变量在中文字面(逐字:L521「焦虑高」／L522「回避高」)。 */
  readonly label: string;
  readonly face: ModulatedFace;
  /** 「表现为」列逐字(L521／L522 第三列)。 */
  readonly manifestation: string;
  readonly sourceLine: string;
}

/** 两条通路(行序＝资产 L521 → L522)。 */
export const ATTACHMENT_MODULATION_ROWS: readonly AttachmentModulationRow[] = [
  { variable: 'aff_attach_anx', label: '焦虑高', face: '衰减速度', manifestation: '负面情绪赖着不走(反复思虑)', sourceLine: 'L521' },
  { variable: 'aff_attach_avo', label: '回避高', face: '表达通道', manifestation: '负面情绪被压下不说,但内部强度未必衰减', sourceLine: 'L522' },
];

/** 读法(逐字,L527／L529／L530／L537／L540)。 */
export const MODULATION_CHANNEL_READING = {
  summary: '焦虑调衰减,回避调表达。',
  independentPaths: true,
  observable: '一个看负面情绪的持续时间,一个看负面情绪的说出比例。',
  crossedOver: '两个变量',
  notTheSameAs: '同一个变量的两层',
  doNotMerge: '不要用同一个名字把它们当成一条。',
  sourceLines: 'L527／L529／L530／L537／L540',
} as const;

/** 通路表破了(结构层面,不是缺输入)。 */
export class AttachmentModulationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AttachmentModulationError';
  }
}

const FACES: readonly ModulatedFace[] = ['衰减速度', '表达通道'];
const REQUIRED: Readonly<Record<AttachmentVariable, ModulatedFace>> = {
  aff_attach_anx: '衰减速度',
  aff_attach_avo: '表达通道',
};

/** 两条通路破了 ⇒ 返回**具名**违规句;合法 ⇒ `null`。 */
export function modulationViolation(rows: readonly AttachmentModulationRow[]): string | null {
  const list: readonly AttachmentModulationRow[] = rows ?? [];
  if (list.length === 0) return '通路表为空:资产 L517「作用路径不是同一条」要求两条具名通路。';
  for (const row of list) {
    const need = REQUIRED[row.variable];
    if (need === undefined) return `未知通路起点「${String(row.variable)}」:资产只给两个变量(L521／L522)。`;
    if (!FACES.includes(row.face)) return `「${row.label}」的调制面「${String(row.face)}」不在合法集 ${JSON.stringify(FACES)} 内(L521／L522)。`;
    if (row.face !== need) {
      const quote = need === '衰减速度' ? 'L521「焦虑高 ｜ **衰减速度**」' : 'L522「回避高 ｜ **表达通道**」';
      return `「${row.label}」的调制面写成「${row.face}」,与资产 ${quote} 相反(L527「焦虑调衰减,回避调表达」)。`;
    }
    if (typeof row.sourceLine !== 'string' || row.sourceLine.length === 0) return `「${row.label}」未标注资产行号,trace 断开。`;
  }
  for (const variable of Object.keys(REQUIRED) as AttachmentVariable[]) {
    const hit = list.filter((row) => row.variable === variable).length;
    if (hit !== 1) return `变量「${variable}」登记 ${String(hit)} 条,应为 1 条(L529「两条**独立的通路**」)。`;
  }
  if (list.length > 2) return `通路表 ${String(list.length)} 行:资产只给两条(L521／L522),多登即等于另立通路。`;
  return null;
}

/** 真表过校验;不合 ⇒ `throw`(不静默)。 */
export function assertAttachmentModulation(rows: readonly AttachmentModulationRow[]): void {
  const bad = modulationViolation(rows);
  if (bad !== null) throw new AttachmentModulationError(bad);
}
