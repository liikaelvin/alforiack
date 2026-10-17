/**
 * core/init/param-block-sentinel-pick.ts —— §5.5.1「哨兵出现两次 ⇒ 取最后一对」的消歧规则
 *
 * 出处（原样句）：`初始化清单.md` L294「**⚠️ 哨兵在本文件里出现两次** —— 一次是上面这段说明(示例),一次是下面那张真表。」／
 * L295「**⇒ 请取**最后一对**(或取"内含恰好 29 行数据的那一对")。** 这是不得已:任何"说明哨兵写法"的文字本身都会含哨兵。」
 * 状态：对账格 `design-code-pending-master.md` L88 标 **N**（`L294~L295︱N｜§5.5.1 哨兵出现两次⇒取最后一对｜/`；
 * 波4 切片 `design-code-init-list.md` L37 记「无解析器 ⇒ 该消歧规则无人执行；资产侧确有两对（L289／L290／L305／L336）」。
 * 口径：只落**选哪一对**的规则（出现两次＝L294 原话；取最后一对／取内含 29 行的那一对＝L295 原话）；
 * 哨兵串与 29 行上限由调用方提供（不在此另存一份数字）；不读文件、不落盘、不新增写入口。
 */
/** L294 逐字：哨兵在「本文件」里出现两次（＝两对；不含同一行同现的写法）。 */
export const SENTINEL_PAIR_COUNT_IN_ASSET = 2;

export interface SentinelPair {
  /** 1 基行号（BEGIN 行）。 */
  readonly beginLine: number;
  /** 1 基行号（END 行）。 */
  readonly endLine: number;
  /** 该对内**数据行**数（跳过空行与注释行后的行数，由调用方按 §5.5.1 口径数）。 */
  readonly dataLineCount: number;
}

/** L294：本文件里恰两对哨兵。**真抛**：非数组／不是两对／配对行号倒挂。 */
export function assertSentinelPairCount(pairs: readonly SentinelPair[]): readonly SentinelPair[] {
  if (!Array.isArray(pairs) || pairs.length !== SENTINEL_PAIR_COUNT_IN_ASSET) {
    throw new Error(`§5.5.1 哨兵在本文件里恰出现两次（两对）：初始化清单.md L294，收到 ${Array.isArray(pairs) ? pairs.length : String(pairs)} 对`);
  }
  pairs.forEach((p, i) => {
    if (!Number.isInteger(p?.beginLine) || !Number.isInteger(p?.endLine) || p.endLine <= p.beginLine) {
      throw new Error(`§5.5.1 第 ${i + 1} 对哨兵行号须为递进的整行号：初始化清单.md L289／L290`);
    }
  });
  return pairs;
}

/** L295 首选口径：取**最后一对**。**真抛**：不是数组／没有配对。 */
export function chooseLastPair<T>(pairs: readonly T[]): T {
  if (!Array.isArray(pairs) || pairs.length === 0) {
    throw new Error('§5.5.1 取「最后一对」需至少一对哨兵：初始化清单.md L295');
  }
  return pairs[pairs.length - 1];
}

/**
 * L295 括号内的替代口径：取「内含**恰好** N 行数据的那一对」（N 由调用方传，本件不另存数字）。
 * **真抛**：非数组／N 非正整数／符合者为零／符合者不止一对（那就不止一对「真表」）。
 */
export function chooseSinglePairByRowCount(pairs: readonly SentinelPair[], expectedRowCount: number): SentinelPair {
  if (!Array.isArray(pairs)) throw new Error('§5.5.1 按行数选对须给配对数组：初始化清单.md L295');
  if (!Number.isInteger(expectedRowCount) || expectedRowCount <= 0) {
    throw new Error(`§5.5.1 期望行数须为正整数：初始化清单.md L295，收到 ${String(expectedRowCount)}`);
  }
  const hits = pairs.filter((p) => p.dataLineCount === expectedRowCount);
  if (hits.length !== 1) {
    throw new Error(`§5.5.1 「内含恰好 ${expectedRowCount} 行数据的那一对」须恰一对：初始化清单.md L295，命中 ${hits.length} 对`);
  }
  return hits[0];
}
