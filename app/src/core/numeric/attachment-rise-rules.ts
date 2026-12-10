/**
 * core/numeric/attachment-rise-rules.ts —— **依恋两变量的「升／降」条件清单**（只读面 ＋ 结构校验）
 *
 * 出处（逐字，行号指向原句所在行）：
 * - `定义层.md` **L299**「**升**(满足任一)」（`aff_attach_anx`）／**L301**「1. **关系信号模糊或矛盾** —— …」
 *   ／**L303**「2. **参照物出现** —— …」／**L305**「3. **个人自信受挫** —— …」
 * - `定义层.md` **L308**「**降**(**全部**满足)」／**L310**「1. **关系信号的明确性与稳定性** —— …」
 *   ／**L312**「2. **个人价值被直接确认** —— …」／**L314**「3. **持续一段时间** —— …」
 * - `定义层.md` **L361**「**升**(满足任一)」（`aff_attach_avo`）／**L363**「1. **亲密请求被拒绝或惩罚** —— …」
 *   ／**L365**「2. **脆弱暴露后被用于攻击** —— …」／**L366**「3. **被迫依赖但结果不确定** —— …」
 * - `定义层.md` **L369**「**降**(**全部**满足)」／**L371**「1. **正向关系事件反复出现** —— …」
 *   ／**L373**「2. **信任被建立,而非仅仅"被对待得好"** —— …」／**L376**「3. **正向依赖体验** —— …」
 *   ／**L378**「4. **情绪高涨或压力时刻的"无法抑制"暴露** —— …」
 *
 * ⚠️ 资产**一个数都没有**：条件是文字判据、量词是「任一／全部」⇒ 本文件只落结构，**不取任何数值**，
 * 也不把任一条件算成阈值或权重。
 */

/** 受影响的依恋坐标（id 取自资产用语；本文件不新造 id 写法）。 */
export type AttachmentAxisId = 'aff_attach_anx' | 'aff_attach_avo';

/** 量词：资产原样分两档（升＝满足任一；降＝**全部**满足）。 */
export type AttachmentQuantifier = 'any' | 'all';

/** 一条升降条目：`index` 是资产里的有序号，`itemId` 与 `qty` 由调用方给出的原表决定。 */
export interface AttachmentRiseItem {
  /** 资产里的序号（整数，资产自带，不是本文件取的量值）。 */
  readonly index: number;
  /** 条目 id：调用方给的原表里的名字（本文件不落默认表，见文件头 ⚠️）。 */
  readonly itemId: string;
  /** 逐字取自资产该行，行号见 `sourceLine`。 */
  readonly qty: string;
  /** 该条目在资产里占的起行（本清单不引用续行）。 */
  readonly sourceLine: string;
  /** 条目的名（资产该行 `**…**` 里那一段，逐字）。 */
  readonly label: string;
}

/** 一个方向（升或降）的一整组条目。 */
export interface AttachmentRiseGroup {
  readonly coordinateId: AttachmentAxisId;
  readonly direction: 'rise' | 'fall';
  readonly quantifier: AttachmentQuantifier;
  readonly quantifierLine: string;
  readonly sourceLines: readonly string[];
  readonly items: readonly AttachmentRiseItem[];
}

/** 「本文件不落默认表」的稳定说明（供机器识别，不是数值）。 */
export const ATTACHMENT_RISE_TABLE_SOURCE = '定义层.md L299–L315（anx）／L361–L380（avo）' as const;

/** 量表破了（形状层面，不是缺输入）。 */
export class AttachmentRiseRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AttachmentRiseRuleError';
  }
}

/** 条数不是本文件取的数：调用方与资产对齐后一并给（见 `assertAttachmentRiseGroups` 的 `expectedCounts`）。 */
export interface AttachmentRiseExpectation {
  readonly anx: { readonly rise: number; readonly fall: number };
  readonly avo: { readonly rise: number; readonly fall: number };
}

/** 四组的键：`<coordinate>/<direction>`（供调用方按组给条数）。 */
const groupKey = (group: AttachmentRiseGroup): string => `${group.coordinateId}/${group.direction}`;

/**
 * 结构自检：恰四组（anx 升／anx 降／avo 升／avo 降）；
 * 逐组：量词与资产原样一致（升＝`any`、降＝`all`）、行号非空、条目序号从 1 连续、
 * 条目 `itemId` 无重复且非空、组间不重复；`expectedCounts` 给了就逐组对数。
 * 破任一条 ⇒ 抛（真报错）。
 */
export function assertAttachmentRiseGroups(
  groups: readonly AttachmentRiseGroup[],
  expectedCounts?: AttachmentRiseExpectation,
): number {
  const keys = ['aff_attach_anx/rise', 'aff_attach_anx/fall', 'aff_attach_avo/rise', 'aff_attach_avo/fall'];
  const seen = groups.map(groupKey);
  if (groups.length !== 4 || new Set(seen).size !== 4 || seen.some((key) => !keys.includes(key))) {
    throw new AttachmentRiseRuleError(`依恋升降组不成四组（L299／L308／L361／L369）：实得 [${seen.join('／')}]`);
  }
  let items = 0;
  for (const group of groups) {
    const wantQuantifier = group.direction === 'rise' ? 'any' : 'all';
    if (group.quantifier !== wantQuantifier) {
      throw new AttachmentRiseRuleError(
        `${groupKey(group)} 的量词≠资产原样（L299／L361 升＝任一 ⇒ any；L308／L369 降＝全部 ⇒ all）：实得 ${group.quantifier}`,
      );
    }
    if (group.quantifierLine === '' || group.sourceLines.length === 0 || group.sourceLines.some((line) => line === '')) {
      throw new AttachmentRiseRuleError(`${groupKey(group)} 引用行号为空 ⇒ 引用落不实`);
    }
    if (group.items.length === 0) {
      throw new AttachmentRiseRuleError(`${groupKey(group)} 条目为空 ⇒ 清单落不实`);
    }
    const indexes = group.items.map((item) => item.index);
    const ids = group.items.map((item) => item.itemId);
    const bad = group.items.filter((item) => item.itemId === '' || item.qty === '' || item.sourceLine === '' || item.label === '');
    if (bad.length > 0) {
      throw new AttachmentRiseRuleError(`${groupKey(group)} 有条目字段为空（itemId／qty／sourceLine／label）：坏条 ${String(bad.length)}`);
    }
    if (ids.some((id) => id === '') || new Set(ids).size !== ids.length || new Set(indexes).size !== indexes.length) {
      throw new AttachmentRiseRuleError(`${groupKey(group)} 条目 id／序号重复或有空 ⇒ 清单不能当清单用`);
    }
    for (let i = 0; i < indexes.length; i += 1) {
      if (indexes[i] !== i + 1) {
        throw new AttachmentRiseRuleError(`${groupKey(group)} 条目序号非从 1 连续：实得 [${indexes.join(',')}]`);
      }
    }
    if (!group.items.every((item) => group.sourceLines.includes(item.sourceLine))) {
      throw new AttachmentRiseRuleError(`${groupKey(group)} 有 sourceLine 不在本组 sourceLines 内 ⇒ 引用对不上`);
    }
    items += group.items.length;
  }
  if (expectedCounts !== undefined) {
    const want: readonly (readonly [string, number])[] = [
      ['aff_attach_anx/rise', expectedCounts.anx.rise],
      ['aff_attach_anx/fall', expectedCounts.anx.fall],
      ['aff_attach_avo/rise', expectedCounts.avo.rise],
      ['aff_attach_avo/fall', expectedCounts.avo.fall],
    ];
    for (const [key, count] of want) {
      const hit = groups.find((group) => groupKey(group) === key);
      if (hit === undefined || hit.items.length !== count) {
        throw new AttachmentRiseRuleError(`${key} 条数与给定期望不符：实得 ${String(hit?.items.length)}／期望 ${String(count)}`);
      }
    }
  }
  return items;
}

/** 量词一致性（跨组）：升一组一个 `any`、降一组一个 `all`，且两坐标不能互相顶替。 */
export function assertRiseFallAsymmetry(groups: readonly AttachmentRiseGroup[]): { readonly riseAny: number; readonly fallAll: number } {
  const rise = groups.filter((group) => group.direction === 'rise');
  const fall = groups.filter((group) => group.direction === 'fall');
  const wrong = groups.filter((group) => (group.direction === 'rise' ? group.quantifier !== 'any' : group.quantifier !== 'all'));
  if (rise.length !== 2 || fall.length !== 2 || wrong.length > 0) {
    throw new AttachmentRiseRuleError(
      `升／降量词不成对（升 ${String(rise.length)} 组／降 ${String(fall.length)} 组／错量词 ${String(wrong.length)} 组）`,
    );
  }
  return { riseAny: rise.length, fallAll: fall.length };
}
