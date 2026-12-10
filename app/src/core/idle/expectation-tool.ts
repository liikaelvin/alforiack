/**
 * core/idle/expectation-tool.ts —— **「查期待」只读口**（B-27 新增工具 · 纯函数 · 零 I/O）
 *
 * ## 口径（B-27 简报逐字）
 * ```
 * 入参：无（或可选 includeMissed）
 * 返回：**她还悬着的期待**（what／何时到期／明示还是隐形／分量），按到期升序
 *   —— 不给内部维名、不给数值、不给计票过程
 * 缺件（期待账本不存在）⇒ 返回「还没有在等什么」，不许编
 * ```
 * ## 三条纪律怎么落
 * 1. **只读**：本件零 I/O、零钟；账本记录由调用方读好递进来（`ExpectationRow[]`）；
 * 2. **不给内部维名／数值／计票**：只出现 `what`（她要的那件事）／到期时刻／`明示` 或 `隐形`／分量圆点；
 *    **`family`（惯例归一键）、`hits`（第几次）、`weight` 原始数、`id`、`state` 一律不出现在回执里**；
 * 3. **缺件不编**：账本不存在 ⇒ 回执就是 `还没有在等什么`（与「账本在、但一条都没悬着」同一句，另用 `code` 区分给读数看）。
 *
 * ## 排序
 * 按 `dueAt` 升序（**早到期的排前面**）；同一到期时刻按 `what` 字典序（稳定的第二键，不随机）。
 * `pending` 之外的状态（`fulfilled`／`missed`）**不出现**在默认回执里；`includeMissed:true` 时
 * `missed` 也列（`fulfilled` 仍不列——兑现过的不是「悬着」）。
 *
 * ## 团队构造（不是所有者裁定）
 * - **到期怎么写**：仓内时区口径未载（`core/diary/library.ts:TIMEZONE_SPLIT_STUB` 同一缺口）⇒ 缺省按 **UTC**
 *   写成 `YYYY-MM-DD HH:mm`，可注入 `formatDue` 换成本地口径；
 * - **分量怎么写**：`weight`（0..1）折成 5 个圆点（`round(weight×5)`，至少 1 个实心）——**呈现用映射**，
 *   不是产品参数；之所以不写原始数，是为了「不给数值」。
 */

/** 工具的中文名（提示词与解析器共用这一份字面）。 */
export const EXPECTATION_TOOL_LABEL = '查期待';
/** 工具的机读名（可写中英任一）。 */
export const EXPECTATION_TOOL_ID = 'expectation';
/** 一条请求行的形态：**无入参**（行内不写关键词）。 */
export const EXPECTATION_REQUEST_FORM = '〔检索〕期待';
/** 账本里一条都没悬着（或账本不在）时**唯一**的那一句回执。 */
export const EXPECTATION_EMPTY_TEXT = '还没有在等什么';

/** 账本一行（本件要看的最小面；`ExpectationRecord` 结构上满足它）。 */
export interface ExpectationRow {
  readonly id: string;
  readonly what: string;
  /** 到期时刻（**epoch 毫秒**，与 `core/memory/expectation-window.ts:ExpectationRecord.dueAt` 同单位）。 */
  readonly dueAt: number;
  readonly state: string;
  /** `explicit`＝说出口的／`implicit`＝不必再说的惯例。 */
  readonly kind: string;
  /** 分量 0..1（**只在内部折成圆点**，不回执原始数）。 */
  readonly weight: number;
}

/** 回执里的一行（读数用；`text` 才是给她看的那一份）。 */
export interface PendingExpectationRow {
  readonly what: string;
  readonly dueAt: number;
  readonly kindLabel: '明示' | '隐形';
  /** 整行原文（进回执）。 */
  readonly line: string;
}

/** 一次查期待的回执。 */
export interface ExpectationLookup {
  readonly tool: typeof EXPECTATION_TOOL_ID;
  /** `ok=true` ⇔ 至少一条悬着（负控制看 `code`：账本缺 vs 没悬着）。 */
  readonly ok: boolean;
  readonly code: 'ok' | 'none-pending' | 'ledger-missing';
  readonly count: number;
  /** 给她看的那一段（非空；空态＝`EXPECTATION_EMPTY_TEXT`）。 */
  readonly text: string;
  readonly rows: readonly PendingExpectationRow[];
}

/** 缺省的到期格式（UTC；团队构造，见文件头）。 */
export function formatDueUtc(dueMs: number): string {
  if (!Number.isFinite(dueMs)) throw new Error(`[idle/expectation] dueAt 必须是有限毫秒数（实得 ${JSON.stringify(dueMs)}）`);
  const date = new Date(dueMs);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${String(date.getUTCFullYear())}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}`;
}

/** 分量圆点（5 格；呈现用映射，`weight` 非 0..1 ⇒ 抛，不夹取）。 */
export function weightDots(weight: number): string {
  if (!Number.isFinite(weight) || weight < 0 || weight > 1) {
    throw new Error(`[idle/expectation] weight 必须在 0..1（实得 ${JSON.stringify(weight)}；不夹取、不猜）`);
  }
  const filled = Math.min(5, Math.max(1, Math.round(weight * 5)));
  return `${'●'.repeat(filled)}${'○'.repeat(5 - filled)}`;
}

const kindLabelOf = (kind: string): '明示' | '隐形' => (kind === 'implicit' ? '隐形' : '明示');

/**
 * **她还悬着的期待**（默认只 `pending`，按到期升序）。
 * @throws 行字段不合法（`what` 非串／`dueAt` 非有限数／`weight` 越 0..1）⇒ 抛（不跳行、不按 0 顶）。
 */
export function pendingExpectationsOf(input: {
  readonly records: readonly ExpectationRow[];
  /** 此刻（epoch 毫秒）——只用于判「已过期」这半句，不参与排序。 */
  readonly nowMs: number;
  readonly includeMissed?: boolean;
  readonly formatDue?: (dueMs: number) => string;
}): readonly PendingExpectationRow[] {
  const { records, nowMs } = input;
  const formatDue = input.formatDue ?? formatDueUtc;
  if (!Number.isFinite(nowMs)) throw new Error(`[idle/expectation] nowMs 必须是有限毫秒数（实得 ${JSON.stringify(nowMs)}）`);
  const wanted = input.includeMissed === true ? ['pending', 'missed'] : ['pending'];
  const rows = records.filter((row) => wanted.includes(row.state)).map((row) => {
    if (typeof row.what !== 'string') throw new Error(`[idle/expectation] what 必须是字符串（id=${String(row.id)}）`);
    if (!Number.isFinite(row.dueAt)) throw new Error(`[idle/expectation] dueAt 必须是有限毫秒数（id=${String(row.id)}）`);
    const overdue = row.dueAt < nowMs;
    const due = formatDue(row.dueAt);
    const line = `还等着：${row.what}｜到期：${due}${overdue ? '（已过期）' : ''}｜${kindLabelOf(row.kind)}｜分量：${weightDots(row.weight)}`;
    return { what: row.what, dueAt: row.dueAt, kindLabel: kindLabelOf(row.kind), line };
  });
  return rows.sort((a, b) => (a.dueAt - b.dueAt) || a.what.localeCompare(b.what, 'zh-Hans-CN'));
}

/** 「查期待」的唯一入口：给账本行 → 回执（`text` 即她看到的那一段）。 */
export function lookupExpectations(input: {
  readonly records: readonly ExpectationRow[];
  readonly nowMs: number;
  readonly includeMissed?: boolean;
  readonly formatDue?: (dueMs: number) => string;
}): ExpectationLookup {
  const rows = pendingExpectationsOf(input);
  if (rows.length === 0) {
    return { tool: EXPECTATION_TOOL_ID, ok: false, code: 'none-pending', count: 0, text: EXPECTATION_EMPTY_TEXT, rows };
  }
  const text = rows.map((row, index) => `${String(index + 1)}. ${row.line}`).join('\n');
  return { tool: EXPECTATION_TOOL_ID, ok: true, code: 'ok', count: rows.length, text, rows };
}

/**
 * **账本缺件**时的回执（`EXPECTATION_EMPTY_TEXT`，`code:'ledger-missing'`）：
 * 与「账本在、没悬着」同一句给她看，读数侧分得清（`code`）。
 */
export function missingLedgerLookup(): ExpectationLookup {
  return { tool: EXPECTATION_TOOL_ID, ok: false, code: 'ledger-missing', count: 0, text: EXPECTATION_EMPTY_TEXT, rows: [] };
}

/**
 * 提示词**材料块**里的工具声明一行（不是 `spec.ts` 的逐字件；那段一个字不许动，这一行属于「已有材料」）。
 * 读点：`core/idle/cycle.ts:idleMaterialsOf` 把它接在逐字提示词之后。
 */
export function expectationToolDeclaration(): string {
  return [
    `- ${EXPECTATION_TOOL_LABEL}（${EXPECTATION_TOOL_ID}）：你悬着的期待（还等着什么、什么时候到期、明示还是隐形、分量）。入参：无。`,
    `  查法：单独一行写 ${EXPECTATION_REQUEST_FORM}（这一行不写关键词）。`,
  ].join('\n');
}

/** 请求行的标记（与 `core/retrieval-round.ts:RETRIEVAL_REQUEST_MARK` 同一字面；本件不 import 它，免得两条协议互相拉扯）。 */
export const IDLE_LOOKUP_MARK = '〔检索〕';

/**
 * 从模型输出里认「查期待」请求：行首 `〔检索〕` ＋ 工具名是 `查期待`／`期待`／`expectation`（不带关键词）。
 * 返回命中的行（原文）；其余行不认（交给 JSON 解析器）。**空条目**行（`〔检索〕期待｜xx`）不算——
 * 这个工具没有入参，带了关键词说明她理解错了，交给调用方回告（`rejected`）。
 */
export function parseExpectationLookups(text: string): { readonly requests: readonly string[]; readonly rejected: readonly string[] } {
  const requests: string[] = [], rejected: string[] = [];
  for (const rawLine of String(text).split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith(IDLE_LOOKUP_MARK)) continue;
    const body = line.slice(IDLE_LOOKUP_MARK.length).trim();
    const [head, ...rest] = body.split(/[｜|]/u);
    const label = (head ?? '').trim();
    if (![EXPECTATION_TOOL_LABEL, '期待', EXPECTATION_TOOL_ID].includes(label)) continue;
    if (rest.join('｜').trim() !== '') { rejected.push(line); continue; }
    requests.push(line);
  }
  return { requests, rejected };
}
