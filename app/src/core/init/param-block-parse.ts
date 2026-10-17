/**
 * core/init/param-block-parse.ts —— §5.5.1「定界符与解析规则」：实现人 `parse` 那个块的规则与校验
 *
 * 出处（原样句）：`初始化清单.md` L284「### 定界符(实现人照此解析)」／
 * L286「**块以这两个哨兵开头/结尾,各占一整行;块内是 TSV(制表符分隔),`#` 开头的行为注释:**」／
 * L289「<!-- BEGIN: INIT_PARAMS (29 rows, TSV, #-comments) -->」／L290「<!-- END: INIT_PARAMS -->」／
 * L293「**⇒ 解析规则**:取两哨兵**之间**的内容 · 跳过空行与 `#` 开头的行 · **按 `\t` 切 5 列** · **行数必须为 29** · **第 2 列为标识符,它必须唯一**。」
 * 状态：对账格 `design-code-pending-master.md` L88 标 **N**（`L284~L295︱N｜§5.5.1 定界符与解析规则（实现人 parse 该块）｜/`；
 * 波4 切片 `design-code-init-list.md` L36 记「全仓 `BEGIN: INIT_PARAMS` **0 命中** ⇒ **无解析器、无 29 行校验、无唯一性校验**」。
 * 口径：只落**规则**（哨兵逐字、5 列、29 行 —— 数字逐字取自 L289／L293），**不落取值**；
 * 不读文件、不落盘、不新增写入口（仍恰 5 条）。本件不 import 任何模块（供机检件以 `data:` 直接导入）。
 */
export const PARAM_BLOCK_BEGIN = '<!-- BEGIN: INIT_PARAMS (29 rows, TSV, #-comments) -->';
export const PARAM_BLOCK_END = '<!-- END: INIT_PARAMS -->';
export const PARAM_BLOCK_COLUMN_COUNT = 5;
export const PARAM_BLOCK_ROW_COUNT = 29;
export const PARAM_BLOCK_COMMENT_PREFIX = '#';
export const PARAM_BLOCK_COLUMN_SEPARATOR = '\t';

export interface ParamBlockRow {
  readonly seq: string;
  readonly id: string;
  readonly zhName: string;
  readonly group: string;
  readonly ref: string;
}

/** L293 第一句：取两哨兵**之间**的内容。**真抛**：非数组／无 BEGIN／BEGIN 之后无 END。 */
export function innerLinesBetweenSentinels(lines: readonly string[]): string[] {
  if (!Array.isArray(lines)) throw new Error('§5.5.1 取哨兵之间须给行数组：初始化清单.md L293');
  const begin = lines.indexOf(PARAM_BLOCK_BEGIN);
  const end = begin < 0 ? -1 : lines.indexOf(PARAM_BLOCK_END, begin + 1);
  const hasBegin = begin >= 0;
  const hasEnd = end >= 0;
  if (!hasBegin) throw new Error(`§5.5.1 未见 BEGIN 哨兵「${PARAM_BLOCK_BEGIN}」：初始化清单.md L289`);
  if (!hasEnd) throw new Error(`§5.5.1 BEGIN 之后未见 END 哨兵「${PARAM_BLOCK_END}」：初始化清单.md L290`);
  return lines.slice(begin + 1, end);
}

/**
 * L293 其余四条：跳过空行与 `#` 行 · 按 `\t` 切 5 列 · 行数必须为 29 · 第 2 列必须唯一。
 * 四条**各自真抛**；第 2 列为空亦抛（「标识符」为空即不是标识符）。
 */
export function parseParamBlock(lines: readonly string[]): readonly ParamBlockRow[] {
  if (!Array.isArray(lines)) throw new Error('§5.5.1 解析输入须给行数组：初始化清单.md L293');
  const dataLines = lines.filter((l) => l.trim() !== '' && !l.trimStart().startsWith(PARAM_BLOCK_COMMENT_PREFIX));
  if (dataLines.length !== PARAM_BLOCK_ROW_COUNT) {
    throw new Error(`§5.5.1 块内数据行必须恰 ${PARAM_BLOCK_ROW_COUNT} 行：初始化清单.md L293，收到 ${dataLines.length}`);
  }
  const rows = dataLines.map((line, i) => {
    const cells = line.split(PARAM_BLOCK_COLUMN_SEPARATOR);
    if (cells.length !== PARAM_BLOCK_COLUMN_COUNT) {
      throw new Error(`§5.5.1 第 ${i + 1} 行须按 \\t 切 ${PARAM_BLOCK_COLUMN_COUNT} 列：初始化清单.md L293，收到 ${cells.length} 列`);
    }
    const [seq, id, zhName, group, ref] = cells;
    return { seq, id, zhName, group, ref } as ParamBlockRow;
  });
  const seen = new Set<string>();
  for (const row of rows) {
    if (row.id.trim() === '') throw new Error(`§5.5.1 第 2 列为标识符，不得为空（序 ${row.seq}）：初始化清单.md L293`);
    if (seen.has(row.id)) throw new Error(`§5.5.1 第 2 列必须唯一，重复「${row.id}」：初始化清单.md L293`);
    seen.add(row.id);
  }
  return rows;
}
