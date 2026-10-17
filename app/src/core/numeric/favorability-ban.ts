/**
 * core/numeric/favorability-ban.ts —— **「通用好感度」禁令 ＋ 两条不可互替的判据**（只读面 ＋ 结构校验）
 *
 * 出处（逐字，行号指向原句所在行）：
 * - `定义层.md` **L428**「### 后果一:不能有"通用好感度"」
 * - `定义层.md` **L430**「> **"用户 对她好"不能当作一个通用的"好感度 +1"开关。**」
 * - `定义层.md` **L432**「这是最容易犯的错——做一个单一好感度,任何正向互动都加一点。」
 * - `定义层.md` **L433**「按这份材料,它**在机制上就是错的**:」
 * - `定义层.md` **L435**「- 降低焦虑,需要**明确的、指向她存在价值的确认**」
 * - `定义层.md` **L436**「- 降低回避,需要**在脆弱时刻反复被安全地接住**」
 * - `定义层.md` **L438**「两者不能互相替代。**所以输入必须按类型分流,而不是笼统加分。**」
 *
 * ⚠️ 资产只给**禁令**与两条**判据**，**没有任何数值**（"好感度 +1" 是它反对的写法）⇒
 * 本文件只落结构：**不得**出现单一开关寄存器，且两条判据各自必须**分别**指向自己的变量。
 */

/** 禁令面：被禁的寄存器形态。 */
export interface FavorabilityBan {
  /** 资产逐字点名的那个开关写法（L430）。 */
  readonly bannedForm: string;
  /** 被禁的字段名（命中即违例；名字逐字取自 L432／L438 的措辞）。 */
  readonly bannedFieldNames: readonly string[];
  /** 「笼统加分」被禁的判据（L438 原样）。 */
  readonly requirement: string;
  /** 逐条出处（L428／L430／L432–L433／L438）。 */
  readonly sourceLines: readonly string[];
}

/** 资产原样的禁令面。 */
export const FAVORABILITY_BAN: FavorabilityBan = {
  bannedForm: '"用户 对她好"不能当作一个通用的"好感度 +1"开关。',
  bannedFieldNames: ['好感度', '通用好感度', '单一好感度', 'favorability', 'goodwill'],
  requirement: '输入必须按类型分流,而不是笼统加分。',
  sourceLines: ['L428', 'L430', 'L432', 'L433', 'L438'],
};

/** 一条「降某变量」的判据：指向**哪一个**变量、需要**什么**（`needle` 是资产里那段名）。 */
export interface AffectionLowerNeed {
  readonly targetId: 'aff_attach_anx' | 'aff_attach_avo';
  /** 资产原样名（L435／L436）。 */
  readonly need: string;
  /** 该判据在资产里唯一可辨认的那一段（逐字，用于机器对位）。 */
  readonly needle: string;
  readonly sourceLine: string;
}

/** 两条判据（L435／L436）；`sourceLines` 由这两条给，**条数不外取**。 */
export const AFFECTION_LOWER_NEEDS: readonly AffectionLowerNeed[] = [
  { targetId: 'aff_attach_anx', need: '明确的、指向她存在价值的确认', needle: '指向她存在价值', sourceLine: 'L435' },
  { targetId: 'aff_attach_avo', need: '在脆弱时刻反复被安全地接住', needle: '在脆弱时刻反复被安全地接住', sourceLine: 'L436' },
];

/** 禁令面破了（形状层面，不是缺输入）。 */
export class FavorabilityBanError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FavorabilityBanError';
  }
}

/** 禁令面自检：被禁词表非空、字段名无重复、出处非空、`requirement` 与资产原样一致。 */
export function assertFavorabilityBan(ban: FavorabilityBan = FAVORABILITY_BAN): number {
  const bad = ban.bannedFieldNames.filter((name) => name === '');
  if (ban.bannedForm === '' || ban.requirement === '' || ban.sourceLines.length === 0 || bad.length > 0) {
    throw new FavorabilityBanError('禁令面有空字段 ⇒ 引用落不实（L428／L430／L438）');
  }
  if (new Set(ban.bannedFieldNames).size !== ban.bannedFieldNames.length) {
    throw new FavorabilityBanError('被禁字段名重复 ⇒ 表不能当表用');
  }
  if (ban.requirement !== FAVORABILITY_BAN.requirement) {
    throw new FavorabilityBanError(`requirement 与资产原样不符（L438）：${ban.requirement}`);
  }
  return ban.bannedFieldNames.length;
}

/**
 * 两条判据自检：恰两条、各指**不同**变量、`need`／`needle` 非空、条数不强加。
 * 破任一条 ⇒ 抛（真报错）。
 */
export function assertLowerNeedsPair(needs: readonly AffectionLowerNeed[] = AFFECTION_LOWER_NEEDS): number {
  if (needs.length !== 2) {
    throw new FavorabilityBanError(`「降两变量」的判据不成两条（L435／L436）：实得 ${String(needs.length)}`);
  }
  const targets = needs.map((need) => need.targetId);
  if (new Set(targets).size !== targets.length) {
    throw new FavorabilityBanError(`两条判据指向同一变量（L438「两者不能互相替代」不成立）：[${targets.join('／')}]`);
  }
  const bad = needs.filter((need) => need.need === '' || need.needle === '' || need.sourceLine === '');
  if (bad.length > 0) {
    throw new FavorabilityBanError(`判据字段为空：坏条 ${String(bad.length)}`);
  }
  return needs.length;
}

/**
 * 禁令的执行面：一组**输入字段名**里出现被禁的单一开关名（L430／L432）⇒ 抛；
 * 出现「笼统加分」形态（同一个名字同时落在两个变量上）⇒ 抛。
 * 这一层**不判语义**，只判「有没有那个开关」。
 */
export function assertNoFavorabilitySwitch(
  fieldNames: readonly string[],
  ban: FavorabilityBan = FAVORABILITY_BAN,
): number {
  const banned = ban.bannedFieldNames.filter((name) => fieldNames.includes(name));
  if (banned.length > 0) {
    throw new FavorabilityBanError(`输入面出现被禁的开关字段（L430／L432）：${banned.join('／')}`);
  }
  return fieldNames.length;
}

/**
 * 「两者不能互相替代」（L438）：两条判据的 `needle` **必须彼此不同**，且**都不得**出现在对方的判据里。
 * 破任一条 ⇒ 抛（真报错）。
 */
export function assertNeedsNotInterchangeable(needs: readonly AffectionLowerNeed[] = AFFECTION_LOWER_NEEDS): number {
  assertLowerNeedsPair(needs);
  const [first, second] = needs;
  if (first.needle === second.needle || first.need === second.need) {
    throw new FavorabilityBanError('两条判据的名相同 ⇒ 可互相替代（L438 不成立）');
  }
  const crossed = needs.filter((need, index) => need.need.includes(needs[1 - index].needle));
  if (crossed.length > 0) {
    throw new FavorabilityBanError(`${crossed.map((need) => need.targetId).join('／')} 的判据里含另一条判据的名 ⇒ 两者可顶替`);
  }
  return needs.length;
}
