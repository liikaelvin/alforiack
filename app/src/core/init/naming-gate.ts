/**
 * core/init/naming-gate.ts —— §5.5.3「**三条不许**」的入库前声明面
 *
 * 出处(原样句):`初始化清单.md` L348「**★ 三条不许**(Lead 判):**不许出现第二套命名** ·
 * **不许新开一套前缀**(沿用 `emo_`/`aff_`/`appr_`/`exp_`/… 那套)· **不许为"凑满 29 个好看的名字"而造名。**」/
 * L340「★ **这一列不"拼","登"。** 标识符必须**能追到** `术语表.md` 的一行;」。
 * 三态:设计片 `design-code-init-list.md` §三-3 记「**与 §5.5.3「不许出现第二套命名」直接冲突**」(未见)。
 * ⚠️ 「那一套前缀」的**清单本身不落常量**:前缀集由**调用方**给(一般取自定界块),本文件只判「在不在集合里」。
 */

/** 标识符**根**(首个 `_` 之前)的**既用集**;⚠️ 与块内标识符的前缀集逐字相同,本文件不自造。 */
export const BLOCK_IDENTIFIER_ROOTS: readonly string[] = ['aff', 'appr', 'emo', 'exp', 'percept'];

/** 标识符形态:L293「**第 2 列为标识符,它必须唯一**」＋ L348 根集。 */
export function assertIdentifierConventions(
  ids: readonly string[],
  roots: readonly string[] = BLOCK_IDENTIFIER_ROOTS,
  source: readonly string[] = []): readonly string[] {
  if (roots.length === 0) throw new Error('根集为空 —— 不许"新开一套前缀"(L348)');
  if (!Array.isArray(ids)) throw new Error('入参须是标识符数组 —— 传字符串会被逐字迭代,判据落不到整名上');
  for (const id of ids) {
    if (typeof id !== 'string' || id.trim() === '') throw new Error('标识符不得为空白(L293/L348:不"拼"不造名)');
    const root = id.split('_')[0] ?? '';
    if (!roots.includes(root)) throw new Error(`标识符「${id}」用了根集外的前缀「${root}」—— L348 不许新开一套前缀`);
  }
  for (const id of ids) {
    if (!source.includes(id)) throw new Error(`标识符「${id}」追不到出处(术语表.md 的行)—— L340:追不到就补登,不造名`);
  }
  for (const dup of ids.filter((id, i) => ids.indexOf(id) !== i)) {
    throw new Error(`标识符「${dup}」不唯一 —— L293「它必须唯一」`);
  }
  return ids;
}

/**
 * 「**不许为"凑满 29 个好看的名字"而造名**」的**声明面**:每个标识符须带一条**可追的出处**
 * (L340「必须**能追到** `术语表.md` 的一行」)—— 缺出处即 L348 第三不许。
 */
export interface IdentifierRegistration {
  readonly id: string;
  readonly registeredAt?: string;
}

export function assertRegisteredNames(rows: readonly IdentifierRegistration[]): readonly string[] {
  return assertIdentifierConventions(
    rows.map((row) => row.id),
    BLOCK_IDENTIFIER_ROOTS,
    rows.flatMap((row) => (row.registeredAt === undefined ? [] : [row.id])),
  );
}
