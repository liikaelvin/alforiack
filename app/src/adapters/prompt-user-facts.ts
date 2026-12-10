/**
 * adapters/prompt-user-facts.ts —— 提示词读侧的两条小函数（从 `prompt-layers-wire.ts` 抽出，纯函数、零 I/O）
 *
 * 抽出原因：`prompt-layers-wire.ts` 已登记在代码健康债（471 行），加行必触「变长 ⇒ FAIL」。
 *
 * 两条都只做「按序取第一个有值的来源 + 如实点名」：
 * - {@link relationAnchorOf}：「TA是你的什么人」先读 `persona-blocks.blocks.relation_anchor`（建档落盘），旧档案退回 draft；
 * - {@link userNameOf}：「你的名字」先读 draft 的 `archive.user_name`，退回死档案 `fields.user_name`。
 */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 关系锚点（「TA是你的什么人」）：persona-blocks 优先，其次 draft.archive。空 ⇒ `''`。 */
export function relationAnchorOf(personaBlocks: unknown, draft: unknown): string {
  const blocks = isObject(personaBlocks) && isObject(personaBlocks['blocks']) ? personaBlocks['blocks'] : null;
  const raw = blocks === null ? undefined : blocks['relation_anchor'];
  const fromPersona = Array.isArray(raw)
    ? raw.filter((row): row is string => typeof row === 'string' && row.trim() !== '').join('；')
    : textOf(raw);
  if (fromPersona !== '') return fromPersona;
  const archive = isObject(draft) ? draft['archive'] : undefined;
  return isObject(archive) ? textOf(archive['relation_anchor']) : '';
}

/** 对方的名字／性别／生日月份：draft 优先，死档案 `fields` 兜底（草稿丢了也能认人）。 */
export function userFactsOf(draft: unknown, deadArchive: unknown): {
  readonly userName: string;
  readonly userGender: string;
  readonly userBirthMonth: string;
} {
  const draftArchive = isObject(draft) && isObject(draft['archive']) ? draft['archive'] : null;
  const deadFields = isObject(deadArchive) && isObject(deadArchive['fields']) ? deadArchive['fields'] : null;
  return {
    userName: textOf(draftArchive?.['user_name']) || textOf(deadFields?.['user_name']),
    userGender: textOf(draftArchive?.['user_gender']) || textOf(deadFields?.['user_gender']),
    userBirthMonth: textOf(draftArchive?.['user_birth_month']) || textOf(deadFields?.['user_birth_month']),
  };
}
