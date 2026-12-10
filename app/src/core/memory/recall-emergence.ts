/**
 * core/memory/recall-emergence.ts —— 〔memory-v2 覆盖版·R13／R14／R15〕
 * **涌现三定位 ＋ 再记忆（只追加原文）＋ 串链**（纯函数，零 I/O）
 *
 * ## 它是什么（设计逐字）
 * `docs/memory-v2.md` §3：
 * - R13「**回忆只连线**：不增加分数（旧「被想起加分」作废）；命中**次数**仍记，供 R5 使用。」
 * - R14「**涌现**：内容重合→条目定位；与现有信念重合→链式定位；与活跃期待重合→期待链段点定位。」
 * - R15「**再记忆**：被回忆到的内容**原样追加**为新区块（回忆到什么写什么），带 `originRef`
 *   指向原条目；下次回忆沿链接串链。」
 * §4 默认值：「涌现：默认 token 重合（Jaccard）≥ 0.5 视为「高度重合」，**阈值进数据件**；
 * 触发时机＝每轮出话前的记忆装配。」／「再记忆：新区块 level=时段，内容原文；`originRef` 指回原条目。」
 * §8 验收：「回忆：主动／涌现三条定位；再记忆追加原文并带 `originRef`；串链可复现。」
 *
 * ## 三条纪律
 * 1. **不造值**：判不了重合（没给词元／没给词元抽取器）就记 `gaps` 并**跳过那一路**，不猜；
 * 2. **只追加原文**：再记忆走 T1 的 `pack.ts`（`packSegmentOf`）与 `blockchain.ts`（`appendBlock`），
 *    新块条目的 `text` 必须与原文**逐字相同**（本件在追加前自己核一遍：`recordLineTextOf(line) === 原文`，
 *    不等就跳过并记 gap——不摘要、不改写、不补字）；
 * 3. **可复现**：同输入同输出（排序键全部有确定值：相似度→时刻→种类→引用键）。
 *
 * ## 为什么 `originRef` 不在块里（**接口变更请求，写进报告**）
 * §1 的 Entry 形状是 `ref, at, text?, tokens, peg?, emotion?, mark?, recallCount, level`——**没有 `originRef`**；
 * `blockchain.ts:MemoryBlockEntry` 也只有 `ref/at/text/tokens/level`，且 `memoryBlockEntryOf` 会把多余字段丢掉。
 * 因此本件把「指回原条目」放在**链接账**（`recall-links`：`{originRef, ref, blockId, at}`）里，按 `ref` 指回块——
 * 与 §1「不可改的只有区块内容；可变数据放索引／账本，按 `ref` 指回区块」同一口径。
 * 若所有者要求 `originRef` 进块字段，需要改 T1 的 `blockchain.ts`（Entry 增字段）与 `pack.ts`（打包时带来源），
 * 那两件不在本任务写域 ⇒ 见交付报告「未做／接口变更」。
 *
 * ## 已知设计冲突（**不自作主张改口径，写进报告**）
 * `blockchain.ts:appendBlock` 规定「同一层级同一 `seg` 不许再追加一块」。再记忆块 `level=时段`、
 * `seg＝回忆发生时刻所属时段`；若该时段**已经**打过包（块已在链上），再记忆就追加不进去。
 * 本件不绕：这种情况返回 `reason:'seg-taken'` ＋ gap 点名，由调用方／所有者决定（改时段归属？还是允许同时段第二块？）。
 */

import { daypartKeyOf } from '../subconscious/daypart.js';
import {
  appendBlock,
  blockOfSeg,
  type MemoryBlock,
  type MemoryBlockEntry,
  type MemoryBlockLevel,
} from './blockchain.js';
import { emptyMemoryIndex, indexEntryOf, type MemoryIndex, type MemoryIndexMark } from './index-store.js';
import { packSegmentOf } from './pack.js';
import { recordLineTextOf, sourceLineOfRecordText, type SourceLine } from './record.js';
import type { Belief } from './belief.js';
import type { ExpectationChain } from './expectation-chain.js';

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-recall-emergence] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 参数数据件的 kind／version（改形状必须改版本，不静默兼容旧形状）。 */
export const RECALL_EMERGENCE_KIND = 'recall-emergence';
export const RECALL_EMERGENCE_VERSION = 'recall-emergence/v1';

// ─────────────────────────────────────────────────────────────────────────────
// 一、参数（阈值进数据件，`app/data/recall-emergence.json`）
// ─────────────────────────────────────────────────────────────────────────────

/** 涌现参数（纯函数只认入参；数值唯一出处＝数据件）。 */
export interface RecallEmergenceParams {
  /** token Jaccard ≥ 本值 ⇒ 视为「高度重合」（§4 默认 0.5；`0 < 值 ≤ 1`）。 */
  readonly jaccardThreshold: number;
  /** 一次涌现最多交几条命中（超出如实记 `droppedByBudget`，不静默丢）。 */
  readonly maxHits: number;
}

/** 缺省快照（与 `app/data/recall-emergence.json` 同值；自检逐项比对，漂移即红）。 */
export const RECALL_EMERGENCE_DEFAULTS: RecallEmergenceParams = Object.freeze({
  jaccardThreshold: 0.5,
  maxHits: 8,
});

/** 参数项：数据件里既允许裸数字，也允许 `{value, source}`（与 `belief-params.json` 同形）。 */
function paramNumberOf(raw: unknown, where: string): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (isRecord(raw) && typeof raw['value'] === 'number' && Number.isFinite(raw['value'])) return raw['value'];
  fail(`参数 ${where} 须为有限数或 {value:有限数}：${JSON.stringify(raw)}`);
}

/**
 * 解析参数（纯函数；数据件／裸对象都认）：
 * - `{kind:'recall-emergence', version:…, params:{jaccardThreshold:{value}, maxHits:{value}}}`
 * - `{params:{jaccardThreshold:0.5, maxHits:8}}`
 * - `{jaccardThreshold:0.5, maxHits:8}`
 * 缺项／越界 ⇒ 抛（**不补默认**：阈值来源必须可查）。
 */
export function recallEmergenceParamsOf(raw: unknown): RecallEmergenceParams {
  if (!isRecord(raw)) fail(`参数须为对象：${JSON.stringify(raw)}`);
  if (raw['kind'] !== undefined && raw['kind'] !== RECALL_EMERGENCE_KIND) {
    fail(`数据件的 kind 应为 '${RECALL_EMERGENCE_KIND}'：${JSON.stringify(raw['kind'])}`);
  }
  const bag: Record<string, unknown> = isRecord(raw['params']) ? raw['params'] : raw;
  if (bag['jaccardThreshold'] === undefined) fail(`参数缺 jaccardThreshold（§4 默认 0.5，进数据件；代码不补）`);
  if (bag['maxHits'] === undefined) fail(`参数缺 maxHits（一次涌现最多几条命中；代码不补）`);
  const threshold = paramNumberOf(bag['jaccardThreshold'], 'jaccardThreshold');
  const maxHits = paramNumberOf(bag['maxHits'], 'maxHits');
  if (!(threshold > 0) || threshold > 1) {
    fail(`参数 jaccardThreshold 须在 (0, 1]：${JSON.stringify(threshold)}`);
  }
  if (!Number.isInteger(maxHits) || maxHits < 1) {
    fail(`参数 maxHits 须为 ≥1 的整数：${JSON.stringify(maxHits)}`);
  }
  return Object.freeze({ jaccardThreshold: threshold, maxHits });
}

// ─────────────────────────────────────────────────────────────────────────────
// 二、Jaccard（§4「token 重合（Jaccard）」）
// ─────────────────────────────────────────────────────────────────────────────

/** 词元归一（去空白、小写；空串剔除）。 */
function foldToken(token: unknown): string {
  if (typeof token !== 'string') fail(`词元须为字符串：${JSON.stringify(token)}`);
  return token.trim().toLowerCase();
}

/** 词元集合（去重；空串不进集合）。 */
export function tokenSetOf(tokens: readonly string[]): ReadonlySet<string> {
  if (!Array.isArray(tokens)) fail(`词元须为数组：${JSON.stringify(tokens)}`);
  const out = new Set<string>();
  for (const token of tokens) {
    const folded = foldToken(token);
    if (folded !== '') out.add(folded);
  }
  return out;
}

/**
 * **token Jaccard**：`|交| ÷ |并|`。
 * 任一侧为空 ⇒ `0`（「没有词元」不是「完全重合」，也不是「完全不重合」——0 是如实读数：无可比）。
 */
export function jaccardOf(left: readonly string[], right: readonly string[]): number {
  const a = tokenSetOf(left);
  const b = tokenSetOf(right);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}

// ─────────────────────────────────────────────────────────────────────────────
// 三、再记忆的链接账（`originRef` 指回原条目；串链靠它）
// ─────────────────────────────────────────────────────────────────────────────

/** 链接账的 kind／version。 */
export const RECALL_LINK_KIND = 'recall-links';
export const RECALL_LINK_VERSION = 'recall-links/v1';

/**
 * 一条再记忆链接（R15）：
 * `originRef`（原条目）←→ `ref`（新区块里的那条）；由本件在追加时同时写出，两边都可对账。
 */
export interface RecallMemoryLink {
  /** 原条目 ref（指回被回忆到的那条；非空）。 */
  readonly originRef: string;
  /** 新区块里那条的 ref（非空；不得等于 `originRef`）。 */
  readonly ref: string;
  /** 新区块的 id（`blk:…`）。 */
  readonly blockId: string;
  /** 追加时刻（epoch 秒）。 */
  readonly at: number;
}

/** 链接账（落盘件；形状见 `recallLinkStoreToDiskShape`）。 */
export interface RecallLinkStore {
  readonly kind: typeof RECALL_LINK_KIND;
  readonly version: string;
  readonly links: readonly RecallMemoryLink[];
}

/** 空账（没有再记忆＝空表，不是编造）。 */
export function emptyRecallLinkStore(): RecallLinkStore {
  return Object.freeze({
    kind: RECALL_LINK_KIND,
    version: RECALL_LINK_VERSION,
    links: Object.freeze([] as RecallMemoryLink[]),
  });
}

/** 一条链接的形状校验（返回冻结副本）。 */
export function recallLinkOf(raw: RecallMemoryLink): RecallMemoryLink {
  if (!isRecord(raw)) fail(`链接须为对象：${JSON.stringify(raw)}`);
  for (const key of ['originRef', 'ref', 'blockId'] as const) {
    if (typeof raw[key] !== 'string' || raw[key].trim() === '') {
      fail(`链接 ${key} 须为非空串：${JSON.stringify(raw)}`);
    }
  }
  if (raw.originRef === raw.ref) fail(`链接不许自指（ref ＝ originRef）：${JSON.stringify(raw.ref)}`);
  if (!Number.isFinite(raw.at)) fail(`链接 at 须为有限数（epoch 秒）：${JSON.stringify(raw.at)}`);
  return Object.freeze({ originRef: raw.originRef, ref: raw.ref, blockId: raw.blockId, at: raw.at });
}

/** 整份账的形状校验（`ref` 不许重复＝两份真相；返回冻结副本，不改入参）。 */
export function recallLinkStoreOf(raw: RecallLinkStore): RecallLinkStore {
  if (!isRecord(raw)) fail(`链接账须为对象：${JSON.stringify(raw)}`);
  if (!Array.isArray(raw.links)) fail(`链接账缺 links 数组：${JSON.stringify(raw.links)}`);
  const shaped = raw.links.map((link) => recallLinkOf(link));
  const seen = new Set<string>();
  for (const link of shaped) {
    if (seen.has(link.ref)) fail(`同一 ref 出现两条再记忆链接（两份真相）：${JSON.stringify(link.ref)}`);
    seen.add(link.ref);
  }
  return Object.freeze({
    kind: RECALL_LINK_KIND,
    version: RECALL_LINK_VERSION,
    links: Object.freeze(shaped) as readonly RecallMemoryLink[],
  });
}

/** 记一条链接（同 `ref` 已存在 ⇒ 原样返回，不重复记；不改入参）。 */
export function withRecallLinkOf(store: RecallLinkStore, link: RecallMemoryLink): RecallLinkStore {
  const shaped = recallLinkOf(link);
  const current = recallLinkStoreOf(store);
  if (current.links.some((seen) => seen.ref === shaped.ref)) return current;
  const links = [...current.links, shaped].sort((left, right) =>
    (left.at - right.at) || (left.ref < right.ref ? -1 : left.ref > right.ref ? 1 : 0));
  return Object.freeze({
    kind: RECALL_LINK_KIND,
    version: RECALL_LINK_VERSION,
    links: Object.freeze(links) as readonly RecallMemoryLink[],
  });
}

/** 账 → 磁盘形状（纯函数；字段逐项抄，不排序、不去重）。 */
export function recallLinkStoreToDiskShape(store: RecallLinkStore): RecallLinkStore {
  return recallLinkStoreOf(store);
}

/** 磁盘形状 → 账（纯函数；版本不符 ⇒ 抛，不清空、不覆盖）。 */
export function fromRecallLinkDiskShape(raw: unknown, source: string = 'app/runtime/recall-links.json'): RecallLinkStore {
  if (!isRecord(raw)) fail(`磁盘内容须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw['kind'] !== RECALL_LINK_KIND) {
    fail(`kind 不符（${source} 的 kind＝${JSON.stringify(raw['kind'])}，本代码只认 '${RECALL_LINK_KIND}'）；未清空、未覆盖。`);
  }
  if (raw['version'] !== RECALL_LINK_VERSION) {
    fail(`版本不符（${source} 的 version＝${JSON.stringify(raw['version'])}，本代码只认 '${RECALL_LINK_VERSION}'）`
      + '——旧链接账不迁移、不兼容读取；原文件未清空、未覆盖。');
  }
  return recallLinkStoreOf(raw as unknown as RecallLinkStore);
}

/**
 * **串链**（R15 末句「下次回忆沿链接串链」）：
 * 从 `originRef` 起，沿链接账一路走到所有再记忆副本，返回**原条目在前**的 ref 序列。
 *
 * - 顺序＝「按 `at`／`ref` 排过序的链接账」的扩展顺序（确定性；同输入同输出）；
 * - 同一个 ref 只出现一次（环也不会死循环）；
 * - 没有链接 ⇒ 只返回 `[originRef]`（如实：这条没被再记忆过，不编副本）。
 */
export function recallChainOf(originRef: string, links: readonly RecallMemoryLink[]): readonly string[] {
  if (typeof originRef !== 'string' || originRef.trim() === '') {
    fail(`串链起点须为非空 ref：${JSON.stringify(originRef)}`);
  }
  if (!Array.isArray(links)) fail(`链接账须为数组：${JSON.stringify(links)}`);
  const shaped = recallLinkStoreOf({ kind: RECALL_LINK_KIND, version: RECALL_LINK_VERSION, links }).links;
  const ordered = [...shaped].sort((left, right) =>
    (left.at - right.at) || (left.ref < right.ref ? -1 : left.ref > right.ref ? 1 : 0));
  const chain: string[] = [originRef];
  let grew = true;
  while (grew) {
    grew = false;
    const seen = new Set(chain);
    for (const link of ordered) {
      if (!seen.has(link.originRef) || seen.has(link.ref)) continue;
      chain.push(link.ref);
      seen.add(link.ref);
      grew = true;
    }
  }
  return Object.freeze(chain) as readonly string[];
}

/**
 * **从任意一条出发串链**（R15「下次回忆沿链接串链」，命中可能是副本）：
 * 先沿链接**往回找根**（`link.ref === 当前` ⇒ 退到 `originRef`），再从根往前串。
 * 因此命中一条「再记忆副本」时，交出来的链仍是「原条目 → 各副本」（原条目在前）；环也不会死循环。
 */
export function recallChainOfRef(ref: string, links: readonly RecallMemoryLink[]): readonly string[] {
  if (typeof ref !== 'string' || ref.trim() === '') fail(`串链起点须为非空 ref：${JSON.stringify(ref)}`);
  const chain = recallChainOf(ref, links);
  const root = rootRefOf(ref, links);
  return root === ref ? chain : recallChainOf(root, links);
}

/** 往回找根（`link.ref === ref` ⇒ 退到 `originRef`；最多走链接条数那么多步，防环）。 */
function rootRefOf(ref: string, links: readonly RecallMemoryLink[]): string {
  const shaped = recallLinkStoreOf({ kind: RECALL_LINK_KIND, version: RECALL_LINK_VERSION, links }).links;
  const byRef = new Map<string, string>();
  for (const link of shaped) byRef.set(link.ref, link.originRef);
  let current = ref;
  for (let step = 0; step < shaped.length + 1; step += 1) {
    const parent = byRef.get(current);
    if (parent === undefined) break;
    current = parent;
  }
  return current;
}

// ─────────────────────────────────────────────────────────────────────────────
// 四、涌现：三种定位（R14）
// ─────────────────────────────────────────────────────────────────────────────

/** 三种定位（§3-R14 逐字三条）。 */
export const RECALL_LOCALIZATIONS = Object.freeze(['entry', 'chain', 'point'] as const);
/** 定位种类联合。 */
export type RecallLocalization = (typeof RECALL_LOCALIZATIONS)[number];

/** 查询（正文 ＋ 词元；词元缺省时用注入的 `tokensOf` 抽）。 */
export interface RecallQuery {
  readonly text: string;
  /** 词元（tokenizer 的产物）；给了就**优先用**，不再自己抽。 */
  readonly tokens?: readonly string[];
}

/** 一条涌现命中（三种定位同形；不适用的字段给空串／空数组，不省略）。 */
export interface RecallEmergenceHit {
  /** 哪一路定位：`entry`＝内容重合；`chain`＝与信念重合；`point`＝与活跃期待重合。 */
  readonly kind: RecallLocalization;
  /** token Jaccard（0..1）。 */
  readonly similarity: number;
  /** 命中时刻（entry／point＝条目／段点 `at`；chain＝信念 `at`）。 */
  readonly at: number;
  /** 落到的那一条（chain 定位 = 该桩下最相近的条目；没有 ⇒ `''`）。 */
  readonly entryRef: string;
  /** 这一路定位到的**原条目** ref（entry 一个；chain 该桩全部条目；point 段点 `entryRefs`）。 */
  readonly originRefs: readonly string[];
  /** 串链结果（原条目在前，沿再记忆链接往后；没有链接就一条）。 */
  readonly chainRefs: readonly string[];
  /** 条目原文（entry 定位有；chain／point 定位若落到条目也给）。 */
  readonly text: string;
  /** 挂桩（从索引读；空串＝未挂桩）。 */
  readonly peg: string;
  /** 被回忆次数（从索引读，R13「次数保留」）。 */
  readonly recallCount: number;
  /** 信念定位命中的信念 id（其它定位＝`''`）。 */
  readonly beliefId: string;
  /** 期待定位命中的链 id（其它定位＝`''`）。 */
  readonly chainId: string;
  /** 期待定位命中的段点事件原文（其它定位＝`''`）。 */
  readonly pointEvent: string;
}

/** 涌现读数。 */
export interface RecallEmergenceReading {
  readonly kind: typeof RECALL_EMERGENCE_KIND;
  readonly queryText: string;
  /** 本次用的阈值（读数：阈值来自数据件，写在这里便于对账）。 */
  readonly threshold: number;
  readonly hits: readonly RecallEmergenceHit[];
  /** 每种定位各几条（三路都能为 0：没有就是没有）。 */
  readonly counts: Readonly<Record<RecallLocalization, number>>;
  /** 被 `maxHits` 裁掉的条数（如实报，不静默丢）。 */
  readonly droppedByBudget: number;
  /** 缺口（判不了的原因；全绿 ⇒ 空数组）。 */
  readonly gaps: readonly string[];
}

/** 涌现入参。 */
export interface RecallEmergenceInput {
  readonly query: RecallQuery;
  /** 块链（`docs/memory-v2.md` §1 Block；条目里有 `text/tokens/at/ref`）。 */
  readonly blocks: readonly MemoryBlock[];
  /** 可变索引（挂桩／情绪／标记／次数；不给 ⇒ 空索引：一律未挂桩、0 次，不编）。 */
  readonly index?: MemoryIndex;
  /** 信念库里的信念（只取 `replacedBy === null` 的当前信念）。 */
  readonly beliefs?: readonly Belief[];
  /** 期待链（只取 `status === 'open'` 且未过期的）。 */
  readonly chains?: readonly ExpectationChain[];
  /** 再记忆链接账（串链用；不给 ⇒ 每条链只有原条目本身）。 */
  readonly links?: readonly RecallMemoryLink[];
  /** 参数（省略 ⇒ `RECALL_EMERGENCE_DEFAULTS`；生产接线从数据件读后传入）。 */
  readonly params?: RecallEmergenceParams;
  /** 词元抽取（信念／段点只有正文，没有词元字段 ⇒ 由调用方注入；缺 ⇒ 那两路记 gap，不猜）。 */
  readonly tokensOf?: (text: string) => readonly string[];
  /** 「现在」（判期待链是否过期；缺 ⇒ 只按 `status === 'open'` 判活跃，不编过期）。 */
  readonly now?: number;
}

/** 块里一条 ＋ 索引里那一条（涌现的取料单元）。 */
interface EntryRow {
  readonly block: MemoryBlock;
  readonly entry: MemoryBlockEntry;
  readonly pegs: readonly string[];
  readonly marks: readonly MemoryIndexMark[];
  readonly emotion: number;
  readonly recallCount: number;
}

/** 把块链摊成条目行（索引按 `ref` 取值；缺索引 ⇒ 空值，不编）。 */
function rowsOf(blocks: readonly MemoryBlock[], index: MemoryIndex): readonly EntryRow[] {
  if (!Array.isArray(blocks)) fail(`blocks 须为数组：${JSON.stringify(blocks)}`);
  const rows: EntryRow[] = [];
  for (const block of blocks) {
    if (!isRecord(block)) fail(`块须为对象：${JSON.stringify(block)}`);
    if (!Array.isArray(block['entries'])) fail(`块缺 entries 数组：${JSON.stringify(block['entries'])}`);
    const shapedBlock = block as unknown as MemoryBlock;
    for (const entry of shapedBlock.entries) {
      if (!isRecord(entry)) fail(`条目须为对象：${JSON.stringify(entry)}`);
      if (typeof entry['ref'] !== 'string' || entry['ref'].trim() === '') {
        fail(`条目缺 ref（引用键必须非空）：${JSON.stringify(entry)}`);
      }
      const shaped = indexEntryOf(index, entry['ref']);
      rows.push(Object.freeze({
        block: shapedBlock,
        entry: entry as unknown as MemoryBlockEntry,
        pegs: shaped.pegs,
        marks: shaped.marks,
        emotion: shaped.emotion,
        recallCount: shaped.recallCount,
      }));
    }
  }
  return Object.freeze(rows) as readonly EntryRow[];
}

/** 一条行的定位读数（三种定位共用同一份形状，字段不省）。 */
function hitOf(part: {
  readonly kind: RecallLocalization;
  readonly similarity: number;
  readonly at: number;
  readonly entryRef: string;
  readonly originRefs: readonly string[];
  readonly chainRefs: readonly string[];
  readonly text: string;
  readonly peg: string;
  readonly recallCount: number;
  readonly beliefId: string;
  readonly chainId: string;
  readonly pointEvent: string;
}): RecallEmergenceHit {
  return Object.freeze({
    kind: part.kind,
    similarity: part.similarity,
    at: part.at,
    entryRef: part.entryRef,
    originRefs: Object.freeze([...part.originRefs]) as readonly string[],
    chainRefs: Object.freeze([...part.chainRefs]) as readonly string[],
    text: part.text,
    peg: part.peg,
    recallCount: part.recallCount,
    beliefId: part.beliefId,
    chainId: part.chainId,
    pointEvent: part.pointEvent,
  });
}

/** 排序键：相似度大→小，时刻新→旧，种类（entry→chain→point），最后按引用键定序（可复现）。 */
const KIND_ORDER: readonly RecallLocalization[] = ['entry', 'chain', 'point'];

function compareHits(left: RecallEmergenceHit, right: RecallEmergenceHit): number {
  if (left.similarity !== right.similarity) return right.similarity - left.similarity;
  if (left.at !== right.at) return right.at - left.at;
  const kindGap = KIND_ORDER.indexOf(left.kind) - KIND_ORDER.indexOf(right.kind);
  if (kindGap !== 0) return kindGap;
  const leftKey = `${left.entryRef}\u0000${left.beliefId}\u0000${left.chainId}`;
  const rightKey = `${right.entryRef}\u0000${right.beliefId}\u0000${right.chainId}`;
  return leftKey < rightKey ? -1 : leftKey > rightKey ? 1 : 0;
}

/** 一个 ref 的串链（没有链接 ⇒ 只有自己；命中副本时链上仍带原条目）。 */
function chainOfRef(ref: string, links: readonly RecallMemoryLink[]): readonly string[] {
  return ref === '' ? Object.freeze([] as string[]) : recallChainOfRef(ref, links);
}

/**
 * **涌现三定位**（R14；纯函数）：
 *
 * 1. `entry`＝**内容重合**：查询词元 vs 块里条目的 `tokens`，Jaccard ≥ 阈值 ⇒ 定位到该条目；
 * 2. `chain`＝**与现有信念重合**：查询词元 vs 当前信念正文的词元，≥ 阈值 ⇒ 定位到该信念，
 *    并把它桩下的条目作为「链式定位」的落点（`originRefs`），逐条串链；
 * 3. `point`＝**与活跃期待重合**：查询词元 vs 段点 `event` 的词元，≥ 阈值 ⇒ 定位到「期待链段点」。
 *
 * 判不了的路如实记 `gaps` 并跳过（不猜）；同一输入同一输出。
 */
export function recallEmergenceOf(input: RecallEmergenceInput): RecallEmergenceReading {
  if (!isRecord(input)) fail(`入参须为对象：${JSON.stringify(input)}`);
  const { query } = input;
  if (!isRecord(query) || typeof query.text !== 'string') {
    fail(`query 须为 {text, tokens?}：${JSON.stringify(query)}`);
  }
  if (query.text.trim() === '') fail('query.text 不许为空（不编查询）');
  const params = input.params === undefined ? RECALL_EMERGENCE_DEFAULTS : recallEmergenceParamsOf(input.params);
  const tokensOf = input.tokensOf;
  const gaps: string[] = [];
  if (input.now !== undefined && !Number.isFinite(input.now)) {
    fail(`now 须为有限数（epoch 秒）：${JSON.stringify(input.now)}`);
  }
  const index = input.index ?? emptyMemoryIndex();
  const rows = rowsOf(input.blocks ?? [], index);
  const linksShaped = input.links === undefined
    ? Object.freeze([] as RecallMemoryLink[])
    : recallLinkStoreOf({ kind: RECALL_LINK_KIND, version: RECALL_LINK_VERSION, links: input.links }).links;

  // ① 查询词元（优先用调用方给的；否则用注入的抽取器；都没有 ⇒ 三路都判不了）
  let queryTokens: readonly string[] | null = null;
  if (query.tokens !== undefined) {
    if (!Array.isArray(query.tokens)) fail(`query.tokens 须为数组：${JSON.stringify(query.tokens)}`);
    queryTokens = query.tokens;
  } else if (tokensOf !== undefined) {
    queryTokens = tokensOf(query.text);
  }
  const hits: RecallEmergenceHit[] = [];
  if (queryTokens === null) {
    gaps.push('query 没有词元且没给 tokensOf ⇒ 三种定位都判不了（不猜重合）');
  } else if (tokenSetOf(queryTokens).size === 0) {
    gaps.push('query 词元全为空串 ⇒ 三种定位都判不了（Jaccard 无意义）');
  } else {
    // ② entry：内容重合 → 条目定位
    for (const row of rows) {
      const similarity = jaccardOf(queryTokens, row.entry.tokens);
      if (similarity < params.jaccardThreshold) continue;
      const peg = row.pegs.length === 0 ? '' : row.pegs[0];
      hits.push(hitOf({
        kind: 'entry',
        similarity,
        at: row.entry.at,
        entryRef: row.entry.ref,
        originRefs: [row.entry.ref],
        chainRefs: chainOfRef(row.entry.ref, linksShaped),
        text: row.entry.text,
        peg,
        recallCount: row.recallCount,
        beliefId: '',
        chainId: '',
        pointEvent: '',
      }));
    }

    // ③ chain：与现有信念重合 → 链式定位（落点＝该桩下的条目）
    if ((input.beliefs ?? []).length > 0) {
      if (tokensOf === undefined) {
        gaps.push('给了信念但没给 tokensOf ⇒ 信念正文没有词元，链式定位判不了（不猜）');
      } else {
        for (const belief of input.beliefs ?? []) {
          if (!isRecord(belief)) fail(`信念须为对象：${JSON.stringify(belief)}`);
          if (belief.replacedBy !== null) continue; // 被替换的信念已不是「现有信念」
          const similarity = jaccardOf(queryTokens, tokensOf(belief.text));
          if (similarity < params.jaccardThreshold) continue;
          const members = rows.filter((row) => row.pegs.includes(belief.peg));
          const originRefs = members.map((row) => row.entry.ref);
          const chainRefs: string[] = [];
          for (const ref of originRefs) for (const link of chainOfRef(ref, linksShaped)) if (!chainRefs.includes(link)) chainRefs.push(link);
          const nearest = [...members].sort((left, right) => (right.entry.at - left.entry.at)
            || (left.entry.ref < right.entry.ref ? -1 : left.entry.ref > right.entry.ref ? 1 : 0))[0];
          if (members.length === 0) {
            gaps.push(`信念 ${belief.id}（桩 ${belief.peg}）重合了，但索引里该桩下一条条目都没有 ⇒ 链式定位没有落点（不编）`);
          }
          hits.push(hitOf({
            kind: 'chain',
            similarity,
            at: belief.at,
            entryRef: nearest === undefined ? '' : nearest.entry.ref,
            originRefs,
            chainRefs,
            text: nearest === undefined ? '' : nearest.entry.text,
            peg: belief.peg,
            recallCount: nearest === undefined ? 0 : nearest.recallCount,
            beliefId: belief.id,
            chainId: '',
            pointEvent: '',
          }));
        }
      }
    }

    // ④ point：与活跃期待重合 → 期待链段点定位
    if ((input.chains ?? []).length > 0) {
      if (tokensOf === undefined) {
        gaps.push('给了期待链但没给 tokensOf ⇒ 段点事件没有词元，段点定位判不了（不猜）');
      } else {
        for (const chain of input.chains ?? []) {
          if (!isRecord(chain)) fail(`期待链须为对象：${JSON.stringify(chain)}`);
          if (chain.status !== 'open') continue; // 只认活跃期待；闭合／废弃的链不是「活跃期待」
          if (input.now !== undefined && Number.isFinite(chain.expiresAt) && chain.expiresAt < input.now) {
            gaps.push(`期待链 ${chain.id} 已过期（expiresAt=${String(chain.expiresAt)}）⇒ 不算活跃期待（R8 整链废弃）`);
            continue;
          }
          for (const point of chain.points ?? []) {
            const similarity = jaccardOf(queryTokens, tokensOf(point.event));
            if (similarity < params.jaccardThreshold) continue;
            const originRefs = point.entryRefs;
            const chainRefs: string[] = [];
            for (const ref of originRefs) for (const link of chainOfRef(ref, linksShaped)) if (!chainRefs.includes(link)) chainRefs.push(link);
            hits.push(hitOf({
              kind: 'point',
              similarity,
              at: point.at,
              entryRef: originRefs.length === 0 ? '' : originRefs[0],
              originRefs,
              chainRefs,
              text: '',
              peg: '',
              recallCount: 0,
              beliefId: '',
              chainId: chain.id,
              pointEvent: point.event,
            }));
          }
        }
      }
    }
  }

  // ⑤ 定序 ＋ 预算（如实报裁掉几条）
  const sorted = [...hits].sort(compareHits);
  const kept = sorted.slice(0, params.maxHits);
  const counts = Object.freeze({
    entry: kept.filter((hit) => hit.kind === 'entry').length,
    chain: kept.filter((hit) => hit.kind === 'chain').length,
    point: kept.filter((hit) => hit.kind === 'point').length,
  });
  return Object.freeze({
    kind: RECALL_EMERGENCE_KIND,
    queryText: query.text,
    threshold: params.jaccardThreshold,
    hits: Object.freeze(kept) as readonly RecallEmergenceHit[],
    counts,
    droppedByBudget: sorted.length - kept.length,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 五、再记忆：只追加原文（R15）；走 T1 的 pack ＋ blockchain
// ─────────────────────────────────────────────────────────────────────────────

/** 再记忆入参。 */
export interface RememberAgainInput {
  /** 现有块链（新块追加到链尾）。 */
  readonly chain: readonly MemoryBlock[];
  /** 这一轮命中（取它们的 `originRefs`／`entryRef`，从链上**取原文**；命中自带的 `text` 不参与——原文只认块）。 */
  readonly hits: readonly RecallEmergenceHit[];
  /** 追加时刻（epoch 秒；再记忆块的 `seg` 由它所属时段决定）。 */
  readonly at: number;
  /** 现有链接账（给了就把新链接接在后面）。 */
  readonly existingLinks?: readonly RecallMemoryLink[];
  /** 词元抽取（省略 ⇒ 沿用原条目的 `tokens`：原样追加，不重抽）。 */
  readonly tokensOf?: (line: SourceLine) => readonly string[];
}

/** `rememberAgainOf` 的读数。 */
export interface RememberAgainReading {
  readonly chain: readonly MemoryBlock[];
  readonly block: MemoryBlock | null;
  /** 新块（或将要落的块）的时段键。 */
  readonly seg: string;
  readonly appended: boolean;
  /** 为什么没追加：`''`＝追加了；`empty`＝没有可解析的命中；`seg-taken`＝该时段已有块（设计冲突）；`chain-reject`＝链拒收。 */
  readonly reason: '' | 'empty' | 'seg-taken' | 'chain-reject';
  /** 新区块里条目的 ref（下标与 `links` 一一对应）。 */
  readonly packedRefs: readonly string[];
  /** 链接账（含 `existingLinks`；每个新条目一条，`originRef` 指回原条目）。 */
  readonly links: RecallLinkStore;
  readonly gaps: readonly string[];
}

/** 链上按 `ref` 找条目（找不到 ⇒ null；不猜）。 */
function entryOfRef(chain: readonly MemoryBlock[], ref: string): MemoryBlockEntry | null {
  for (const block of chain) for (const entry of block.entries) if (entry.ref === ref) return entry;
  return null;
}

/**
 * **再记忆**（R15「被回忆到的内容原样追加为新区块，带 `originRef` 指向原条目」）：
 *
 * 1. 命中 → 原条目 ref（`originRefs`；`entryRef` 只作退路）→ 从**链上**取原文（不用命中自带的 text：
 *    原文只认块，避免把中间层的改写带进来）；
 * 2. 原文 → 输入行（`record.ts:sourceLineOfRecordText`），并自核 `recordLineTextOf(line) === 原文`
 *    ⇒ 不是逐字原文就跳过并记 gap（**不摘要、不改写**）；
 * 3. 走 T1 打包接口 `pack.ts:packSegmentOf`（`level=时段`）→ `blockchain.ts:appendBlock` 追加链尾；
 * 4. 同时写出链接账（每个新条目一条 `{originRef, ref, blockId, at}`）——即「带 `originRef`」；
 * 5. 下次回忆把这些链接交给 `recallEmergenceOf` 的 `links`，命中就会沿链接**串链**（可复现）。
 *
 * 不该追加的情况**不硬来**：该时段已有块（`appendBlock` 的「同一时段同一层级不许再追加一块」）⇒
 * `reason:'seg-taken'` ＋ gap 点名（见文件头的「已知设计冲突」）。
 */
export function rememberAgainOf(input: RememberAgainInput): RememberAgainReading {
  if (!isRecord(input)) fail(`入参须为对象：${JSON.stringify(input)}`);
  const { chain, hits, at } = input;
  if (!Array.isArray(chain)) fail(`chain 须为数组：${JSON.stringify(chain)}`);
  if (!Array.isArray(hits)) fail(`hits 须为数组：${JSON.stringify(hits)}`);
  if (!Number.isFinite(at)) fail(`at 须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  const seg = daypartKeyOf(at).key;
  const gaps: string[] = [];
  const baseLinks = input.existingLinks === undefined
    ? emptyRecallLinkStore()
    : recallLinkStoreOf({ kind: RECALL_LINK_KIND, version: RECALL_LINK_VERSION, links: input.existingLinks });

  // ① 命中 → 原条目 ref（去重、保序）
  const refs: string[] = [];
  for (const hit of hits) {
    if (!isRecord(hit)) fail(`命中须为对象：${JSON.stringify(hit)}`);
    const candidates = Array.isArray(hit.originRefs) && hit.originRefs.length > 0 ? hit.originRefs : [hit.entryRef];
    for (const ref of candidates) {
      if (typeof ref !== 'string' || ref === '') {
        gaps.push(`一条 ${String(hit.kind)} 命中没有落在任何条目上 ⇒ 没有可追加的原文（跳过）`);
        continue;
      }
      if (!refs.includes(ref)) refs.push(ref);
    }
  }
  if (refs.length === 0) {
    return Object.freeze({
      chain: Object.freeze([...chain]) as readonly MemoryBlock[],
      block: null,
      seg,
      appended: false,
      reason: 'empty',
      packedRefs: Object.freeze([] as string[]),
      links: baseLinks,
      gaps: Object.freeze(gaps.length === 0 ? ['没有命中 ⇒ 没有可再记忆的内容（不编）'] : gaps) as readonly string[],
    });
  }

  // ② 原条目 → 原文 → 输入行（逐字自核）
  const lines: SourceLine[] = [];
  const origins: string[] = [];
  for (const ref of refs) {
    const entry = entryOfRef(chain, ref);
    if (entry === null) {
      gaps.push(`${ref}：链上没有这条条目 ⇒ 取不到原文，跳过（不编）`);
      continue;
    }
    let line: SourceLine;
    try {
      line = sourceLineOfRecordText(at, entry.text);
    } catch (error) {
      gaps.push(`${ref}：原文不是输入行形状（${error instanceof Error ? error.message : String(error)}）⇒ 跳过（不改写）`);
      continue;
    }
    if (recordLineTextOf(line) !== entry.text) {
      gaps.push(`${ref}：行文本往返与原文不逐字相同 ⇒ 不追加（只许原样追加）`);
      continue;
    }
    lines.push(line);
    origins.push(ref);
  }
  if (lines.length === 0) {
    return Object.freeze({
      chain: Object.freeze([...chain]) as readonly MemoryBlock[],
      block: null,
      seg,
      appended: false,
      reason: 'empty',
      packedRefs: Object.freeze([] as string[]),
      links: baseLinks,
      gaps: Object.freeze(gaps) as readonly string[],
    });
  }

  // ③ 该时段已有块 ⇒ 不硬追加（设计冲突：appendBlock 不许同时段第二块）
  const taken = blockOfSeg(chain, seg);
  if (taken !== null) {
    gaps.push(`时段 ${seg} 已有块 ${taken.id}（appendBlock 不许同一时段同一层级再追加）`
      + '⇒ 再记忆这次没落块；需要所有者裁定「同时段的再记忆块怎么挂」（见文件头「已知设计冲突」）');
    return Object.freeze({
      chain: Object.freeze([...chain]) as readonly MemoryBlock[],
      block: null,
      seg,
      appended: false,
      reason: 'seg-taken',
      packedRefs: Object.freeze([] as string[]),
      links: baseLinks,
      gaps: Object.freeze(gaps) as readonly string[],
    });
  }

  // ④ 走 T1 打包接口（tokens：缺省沿用原条目 tokens，原样追加不重抽）
  const tokensByLine = new Map<SourceLine, readonly string[]>();
  lines.forEach((line, position) => {
    const entry = entryOfRef(chain, origins[position]);
    tokensByLine.set(line, entry === null ? [] : entry.tokens);
  });
  const tokensOf = input.tokensOf === undefined
    ? (line: SourceLine): readonly string[] => tokensByLine.get(line) ?? []
    : input.tokensOf;
  const packed = packSegmentOf({ seg, lines, tokensOf, level: REMEMBER_AGAIN_LEVEL });
  if (packed.entryCount !== lines.length) {
    gaps.push(`打包只收下 ${String(packed.entryCount)}／${String(lines.length)} 行`
      + `（seg=${seg}；跨段的行不进本块）——按打包读数如实报，不补`);
  }
  if (packed.entryCount === 0) {
    return Object.freeze({
      chain: Object.freeze([...chain]) as readonly MemoryBlock[],
      block: null,
      seg,
      appended: false,
      reason: 'empty',
      packedRefs: Object.freeze([] as string[]),
      links: baseLinks,
      gaps: Object.freeze(gaps) as readonly string[],
    });
  }

  // ⑤ 追加链尾（形状错／链拒收 ⇒ 如实报，不吞）
  let appended: { readonly chain: readonly MemoryBlock[]; readonly block: MemoryBlock };
  try {
    appended = appendBlock(chain, packed.draft);
  } catch (error) {
    gaps.push(`appendBlock 拒收：${error instanceof Error ? error.message : String(error)}`);
    return Object.freeze({
      chain: Object.freeze([...chain]) as readonly MemoryBlock[],
      block: null,
      seg,
      appended: false,
      reason: 'chain-reject',
      packedRefs: Object.freeze([] as string[]),
      links: baseLinks,
      gaps: Object.freeze(gaps) as readonly string[],
    });
  }

  // ⑥ 逐条核「原文逐字」＋ 写链接（originRef 指回原条目）
  const { block } = appended;
  let links = baseLinks;
  const packedRefs: string[] = [];
  block.entries.forEach((entry, position) => {
    const origin = origins[position];
    const lineText = position < lines.length ? recordLineTextOf(lines[position]) : '';
    if (entry.text !== lineText) {
      gaps.push(`${entry.ref}：新块里的 text 与原文不逐字相同（${JSON.stringify(entry.text)}）⇒ 这条不记链接`);
      return;
    }
    if (origin === undefined) {
      gaps.push(`${entry.ref}：找不到对应的原条目 ref ⇒ 这条不记链接（不编 originRef）`);
      return;
    }
    packedRefs.push(entry.ref);
    links = withRecallLinkOf(links, { originRef: origin, ref: entry.ref, blockId: block.id, at });
  });

  return Object.freeze({
    chain: appended.chain,
    block,
    seg,
    appended: true,
    reason: '',
    packedRefs: Object.freeze(packedRefs) as readonly string[],
    links,
    gaps: Object.freeze(gaps) as readonly string[],
  });
}

/** 再记忆块的层级（R15／§4：「新区块 level=时段」）。 */
export const REMEMBER_AGAIN_LEVEL: MemoryBlockLevel = '时段';
