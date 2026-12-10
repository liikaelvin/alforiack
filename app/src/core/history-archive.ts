/**
 * core/history-archive.ts —— **历史对话导入导出**（⑥，照 `chat-demo` 的 zip schema 拿来，纯函数）
 *
 * 出处：`chat-demo/src/services/chat/history/schema.ts`（schema 版本号、`toArchive`／`fromArchive` 的形状）
 * 与 `importArchive.ts`（导入前的校验与覆盖语义）。
 *
 * 本件只做**形状与判据**：造档案、校验档案、给导入计划（是否必须备份、会覆盖什么）。
 * 真正的读写、压缩打包、备份落盘由调用方做（本件不碰 fs、不读时钟）。
 *
 * 纪律（所有者口径）：
 * - **导入会覆盖**，所以计划里 `backupRequired` 恒为 `true`，调用方不得绕过；
 * - 版本不认识 ⇒ 拒绝，不"尽力解析"；
 * - 只带**对话与轮档**，不带断面（断面含数值状态，另属记忆层，不进导出）。
 */

export const ARCHIVE_SCHEMA = 'xinyun-archives/v1';

export interface ArchiveTurn {
  /** 轮号（与 `turns/<n>.json` 对齐）。 */
  readonly n: number;
  /** 这一轮用户说的话。 */
  readonly sentence: string;
  /** 她的回答（可能分条，按顺序）。 */
  readonly replies: readonly string[];
  /** 这一轮的时刻（epoch 毫秒）。 */
  readonly at: number;
}

export interface ArchiveFile {
  readonly schema: typeof ARCHIVE_SCHEMA;
  readonly exportedAt: number;
  /** 导出时的产品名（给人看，不参与判据）。 */
  readonly product: string;
  readonly turns: readonly ArchiveTurn[];
}

export interface ArchiveReadReading {
  /** 认得的档案 ⇒ 原样交回；认不得 ⇒ `archive:null` 并给原因。 */
  readonly archive: ArchiveFile | null;
  readonly reason: string | null;
  readonly turnCount: number;
}

/** 造档案（调用方给全部轮次与导出时刻）。 */
export function buildArchive(input: { readonly turns: readonly ArchiveTurn[]; readonly exportedAt: number; readonly product?: string }): ArchiveFile {
  return {
    schema: ARCHIVE_SCHEMA,
    exportedAt: input.exportedAt,
    product: input.product ?? '方寸心云',
    turns: [...input.turns].sort((a, b) => a.n - b.n),
  };
}

/** 校验一份外部档案。不认识的版本／形状坏 ⇒ `archive:null` ＋ 原因原文（不猜、不强解）。 */
export function readArchive(raw: unknown): ArchiveReadReading {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return { archive: null, reason: '不是对象', turnCount: 0 };
  const record = raw as Record<string, unknown>;
  if (record['schema'] !== ARCHIVE_SCHEMA) {
    return { archive: null, reason: `schema 不认识：${JSON.stringify(record['schema'] ?? null)}（只认 ${ARCHIVE_SCHEMA}）`, turnCount: 0 };
  }
  const turns = record['turns'];
  if (!Array.isArray(turns)) return { archive: null, reason: '缺少 turns 数组', turnCount: 0 };
  for (const [index, item] of turns.entries()) {
    if (item === null || typeof item !== 'object') return { archive: null, reason: `turns[${String(index)}] 不是对象`, turnCount: 0 };
    const turn = item as Record<string, unknown>;
    if (typeof turn['n'] !== 'number' || !Number.isInteger(turn['n']) || turn['n'] <= 0) return { archive: null, reason: `turns[${String(index)}].n 不是正整数`, turnCount: 0 };
    if (typeof turn['sentence'] !== 'string') return { archive: null, reason: `turns[${String(index)}].sentence 不是字符串`, turnCount: 0 };
    if (!Array.isArray(turn['replies']) || turn['replies'].some((reply) => typeof reply !== 'string')) return { archive: null, reason: `turns[${String(index)}].replies 形状不对`, turnCount: 0 };
    if (typeof turn['at'] !== 'number' || !Number.isFinite(turn['at'])) return { archive: null, reason: `turns[${String(index)}].at 不是数`, turnCount: 0 };
  }
  const exportedAt = typeof record['exportedAt'] === 'number' ? record['exportedAt'] : 0;
  const product = typeof record['product'] === 'string' ? record['product'] : '';
  return {
    archive: { schema: ARCHIVE_SCHEMA, exportedAt, product, turns: (turns as ArchiveTurn[]).slice().sort((a, b) => a.n - b.n) },
    reason: null,
    turnCount: turns.length,
  };
}

export interface ImportPlan {
  /** 恒为 `true`：导入会覆盖，调用方必须先备份（不得绕过）。 */
  readonly backupRequired: true;
  readonly overwrite: true;
  /** 会被覆盖的现有轮数。 */
  readonly existingTurns: number;
  /** 会被写进去的轮数。 */
  readonly incomingTurns: number;
  /** 一句话交代（给她/给日志看）。 */
  readonly note: string;
}

/** 导入计划。`existingTurns` 由调用方数好传进来（本件不读盘）。 */
export function planImport(input: { readonly existingTurns: number; readonly incomingTurns: number }): ImportPlan {
  return {
    backupRequired: true,
    overwrite: true,
    existingTurns: input.existingTurns,
    incomingTurns: input.incomingTurns,
    note: `导入会覆盖现有 ${String(input.existingTurns)} 轮（先备份），写进 ${String(input.incomingTurns)} 轮。`,
  };
}
