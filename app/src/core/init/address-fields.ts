/**
 * core/init/address-fields.ts —— 〔R56〕**两栏归属**：「TA是你的什么人」进档案，「你是TA的什么人」进认知层
 *
 * 依据：`team/spec-address-frame.md`（v2）§五「两栏的归属（不变）」：
 * ```
 * TA是你的什么人    档案（关系锚点）—— 她把他定位成什么
 * 你是TA的什么人    认知层（她的认知）—— 形如「他认为我是女仆」；可被推翻，不进心云、不进桩
 * ```
 *
 * ## 本件只做三件（不建库、不给清单、不做越界检查）
 * ① `readAddressFields`：把调用方给的两栏**校验成形状**（两侧都可空；前者标签式 ≤3 条；空串当没填，不留空条）；
 * ② `cognitionEntryOf`：后者 ⇒ **认知层的一条**（`text` 形如「他认为我是女仆」，`mutability:'stance'` ⇒ 一念可改）；
 * ③ `iAmWhoOfCognitionText`：从那条认知的 `text` 反取回那个词（表达层渲染关系句用它，**不从档案读**）。
 *
 * 纪律：
 * - **它不是称呼库**：没有候选词表、没有阈值、没有 requires；只有「归属」这一件事；
 * - 数字／`emo_` 一类注入脏字 ⇒ 抛（提示词不许带数字与维名；本件不替调用方改写）；
 * - 纯函数：无 I/O、无时钟、无随机。
 */

import { createHash } from 'node:crypto';

/** 两栏的**已校验**形状（都 trim 过；空数组／`null` ＝ 这一侧没填）。 */
export interface AddressFields {
  /** 「TA是你的什么人」——进档案。 */
  readonly taIsWho: readonly string[];
  /** 「你是TA的什么人」——进认知层；`null` ＝ 没填。 */
  readonly iAmWho: string | null;
}

/** 一栏的条数上限（spec：「标签式 ≤3 条」）。 */
export const TA_IS_WHO_MAX_TAGS = 3;

/** 认知层条目的 id 前缀（作用：认得出「这条是 R56 建档时写的那一栏」，不是靠文案猜）。 */
export const IAM_WHO_ENTRY_PREFIX = 'cog-r56-iam-who-';

/** 认知层条目原文的固定句式（spec §五逐字：「形如『他认为我是女仆』」）。 */
export const IAM_WHO_SENTENCE = '他认为我是';

const fail = (message: string): never => { throw new Error(`[address-fields] ${message}`); };

/** 注入脏字：数字／情绪维 id（与 `core/expression-prompt.ts` 的判据同口径，只是本件只挡这两类）。 */
function assertClean(text: string, where: string): string {
  if (/[0-9０-９]/u.test(text)) fail(`${where} 里有数字（「${text}」）⇒ 不能进提示词；本件不替调用方改写`);
  if (/emo_|d_/u.test(text)) fail(`${where} 里有维度 id（「${text}」）⇒ 不能进提示词`);
  return text;
}

/** 一条标签：trim 后必须非空（**不留空条**：空串＝没填，不是一条空标签）。 */
function tagsOf(raw: unknown, where: string): readonly string[] {
  if (raw === undefined || raw === null) return [];
  const list = typeof raw === 'string' ? [raw] : Array.isArray(raw) ? raw : fail(`${where} 须为字符串或字符串数组（读到 ${JSON.stringify(raw)}）`);
  const out: string[] = [];
  for (const [index, item] of (list as readonly unknown[]).entries()) {
    if (typeof item !== 'string') fail(`${where}[${String(index)}] 不是字符串（读到 ${JSON.stringify(item)}）`);
    const text = (item as string).trim();
    if (text === '') continue;
    out.push(assertClean(text, `${where}[${String(index)}]`));
  }
  if (out.length > TA_IS_WHO_MAX_TAGS) fail(`${where} 给了 ${String(out.length)} 条，上限 ${String(TA_IS_WHO_MAX_TAGS)} 条（标签式 ≤3）`);
  return out;
}

/**
 * 读两栏（**都可空**；`undefined`／`null`／空串／空数组一律当没填，不编默认值）。
 * 键名：`taIsWho`（「TA是你的什么人」）、`iAmWho`（「你是TA的什么人」）。
 */
export function readAddressFields(raw: unknown): AddressFields {
  if (raw === undefined || raw === null) return { taIsWho: [], iAmWho: null };
  if (typeof raw !== 'object' || Array.isArray(raw)) fail(`两栏须为对象 {taIsWho, iAmWho}（读到 ${JSON.stringify(raw)}）`);
  const bag = raw as Record<string, unknown>;
  const unknown = Object.keys(bag).filter((key) => key !== 'taIsWho' && key !== 'iAmWho');
  if (unknown.length > 0) fail(`未知键 ${unknown.join('／')}（只认 taIsWho／iAmWho）`);
  const taIsWho = tagsOf(bag['taIsWho'], 'TA是你的什么人');
  const meRaw = bag['iAmWho'];
  let iAmWho: string | null = null;
  if (typeof meRaw === 'string' && meRaw.trim() !== '') iAmWho = assertClean(meRaw.trim(), '你是TA的什么人');
  else if (meRaw !== undefined && meRaw !== null && typeof meRaw !== 'string') fail(`你是TA的什么人 须为字符串（读到 ${JSON.stringify(meRaw)}）`);
  return { taIsWho, iAmWho };
}

/** 认知层条目（`CognitionStatement` 的形状；`mutability:'stance'` ＝一念可改、可被推翻）。 */
export interface IAmWhoEntry {
  readonly id: string;
  readonly text: string;
  readonly mutability: 'stance';
  readonly basis: readonly string[];
}

/** 稳定 id（同一句话重跑 ⇒ 同一条 ⇒ 幂等）：`cog-r56-iam-who-<文本的 12 位十六进制>`。 */
export function iAmWhoEntryId(iAmWho: string): string {
  // 只借 `node:crypto` 的 sha256（与 `adapters/init-render.ts:itemIdOf` 同一做法，不引第三方）。
  return `${IAM_WHO_ENTRY_PREFIX}${createHash('sha256').update(iAmWho, 'utf8').digest('hex').slice(0, 12)}`;
}

/**
 * 「你是TA的什么人」⇒ **认知层的一条**：`text` ＝「他认为我是女仆」（spec §五逐字句式）。
 * 没填 ⇒ `null`（**不写空条目**；也不写占位）。
 */
export function cognitionEntryOf(fields: AddressFields): IAmWhoEntry | null {
  if (fields.iAmWho === null) return null;
  return Object.freeze({
    id: iAmWhoEntryId(fields.iAmWho),
    text: `${IAM_WHO_SENTENCE}${fields.iAmWho}`,
    mutability: 'stance' as const,
    basis: Object.freeze([]) as readonly string[],
  });
}

/** 从认知层条目的 `text` 反取回那个词（「他认为我是女仆」⇒「女仆」）；句式不符 ⇒ `null`（不猜）。 */
export function iAmWhoOfCognitionText(text: string): string | null {
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed.startsWith(IAM_WHO_SENTENCE)) return null;
  const value = trimmed.slice(IAM_WHO_SENTENCE.length).trim();
  return value === '' ? null : value;
}
