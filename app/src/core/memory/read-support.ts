/**
 * core/memory/read-support.ts —— 〔B3〕**回忆／遗忘的同步支持库（只读）**
 *
 * ## 出处
 * `docs/plan-memory-v2-mainline.md`：
 * - §五：「回忆／遗忘投影是**同步支持库**（出话前要读，等不了请求）：读文件、投影、返回；**不是章程**。」
 * - §十 B3：「新建 `app/src/core/memory/read-support.ts`（只读：遗忘投影／按块回忆／涌现，
 *   复用 `forget-wire`、`recall-emergence`、`recall-window`，**不写盘**）」。
 *
 * ## 它是什么（三个同步读口）
 * | 口 | 干什么 | 复用的算法（一行算式都没重写） |
 * |---|---|---|
 * | `forgetProjectionOf` | 把块链投影成「此刻还记得的样子」 | `adapters/forget-wire.ts:projectChainForRead`（R9／R10／R11／R7） |
 * | `recallBlockOf` | 按块键开窗：先投影，再取该时段原句 | `core/memory/recall-window.ts:recallWindowOf`（§4「只读最粗一级」） |
 * | `emergenceRecallOf` | 涌现三定位 ＋ 再记忆的**纯读数** | `recall-emergence.ts:recallEmergenceOf`／`rememberAgainOf`（R13／R14／R15） |
 *
 * 为什么是「同步」：出话前的记忆装配等不了调度器排队（§二「回忆/遗忘投影是同步支持库」），
 * 所以这一层是**函数调用**，不是章程、不是请求／信号。
 *
 * ## 纪律（本件逐条守，`app/scripts/check-charter-recall.mjs` 静态扫 + 运行核都钉住）
 * 1. **只读**：不 import 任何写口（`node:fs`／`writeTopicStore`／`writeMemoryIndex`／`writeRecallLinkFile`），
 *    不写盘、不建目录、不取时钟；「该写什么」只以**读数**交出（`rememberAgain`／`recallHitRefs`），
 *    由调用方（`adapters/ui-api.ts`）用既有写口落盘——写口只有一套。
 * 2. **不改入参**：块链／索引／链／链接账都只读；投影产出新对象（`projectChainForRead` 自带这条纪律）。
 * 3. **不复制第二套**：三个口的算法全部来自既有纯函数，本件只做「串接 + 读数归一」。
 * 4. **不吞缺口**：三路各自的 `gaps` 原样汇总；判不了就说判不了（不猜重合、不编原文）。
 *
 * ## 分层说明（写在这里，免得把反向 import 当成"顺手加的一层"）
 * `projectChainForRead` 落在 `adapters/forget-wire.ts`（历史落点：遗忘投影最初是接线口）。
 * 本件按派单原文「复用 `forget-wire`」**直接调它**：core → adapters 的反向 import **仅此一处**，
 * 且目标是纯函数、零 I/O。要正过来得把 `forget-wire` 搬进 core——那不在 B3 的写域，故不做。
 * `app/scripts/check-layers.mjs` 的扫描面是 `core/modules/**`／`core/subconscious/**`／`core/*.ts`，
 * 不含 `core/memory/**`；本条如实记在这里，不假装「已经没人管」。
 *
 * ## 本件不做什么
 * 不接 serve、不注册能力、不判断「该不该回忆」、不记次数、不追加再记忆块（那是调用方与写口的活）；
 * 不改 `docs/memory-v2.md` 的任何口径。
 */

import { projectChainForRead } from '../../adapters/forget-wire.js';
import type { ForgetProjectionInput, ForgetProjectionReading } from '../../adapters/forget-wire.js';
import type { Belief } from './belief.js';
import type { MemoryBlock } from './blockchain.js';
import type { ExpectationChain } from './expectation-chain.js';
import type { MemoryIndex } from './index-store.js';
import { recallEmergenceOf, rememberAgainOf } from './recall-emergence.js';
import type {
  RecallEmergenceHit,
  RecallEmergenceParams,
  RecallEmergenceReading,
  RecallMemoryLink,
  RememberAgainReading,
} from './recall-emergence.js';
import { recallWindowOf } from './recall-window.js';
import type { RecallWindowReading } from './recall-window.js';
import type { SourceLine } from './record.js';

/** 支持库的形状版本（改读数形状就改它；调用方按它对齐）。 */
export const READ_SUPPORT_VERSION = 'read-support/v1';

/** 本件只读（读数用：自检逐字比对「这层不写盘」这条声明）。 */
export const READ_SUPPORT_READONLY = true;

/** 统一抛法（同仓风格：前缀标模块；不合形状即抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-read-support] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

// ─────────────────────────────────────────────────────────────────────────────
// 一、遗忘投影（R9／R10／R11／R7）—— 直接复用 `forget-wire.ts:projectChainForRead`
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **投影**：把块链投影成「此刻还记得的样子」（未挂桩 5 天／30 天、挂桩 30 天、Like、闭合期待链）。
 *
 * 纯转调：判据与算式都在 `core/memory/forget-stages.ts`（`applyForget`），本件不重写。
 * 入参形状见 {@link ForgetProjectionInput}；`thresholds` 不给 ⇒ 走路 `loadForgetStages()` 的缺省。
 */
export function forgetProjectionOf(input: ForgetProjectionInput): ForgetProjectionReading {
  if (!isRecord(input)) fail(`投影入参须为对象：${JSON.stringify(input)}`);
  return projectChainForRead(input);
}

// ─────────────────────────────────────────────────────────────────────────────
// 二、按块回忆（§4「同一时间段只读最粗一级」）—— 投影 → `recallWindowOf`
// ─────────────────────────────────────────────────────────────────────────────

/** 按块回忆的入参（块链／索引／链／时刻／块键；预算与 `recallWindowOf` 同）。 */
export interface ReadSupportRecallInput {
  /** 块链（`topic-store.json` 的 `blocks`；本件不写它）。 */
  readonly chain: readonly MemoryBlock[];
  /** 可变索引（挂桩／情绪／标记／次数）；省略 ⇒ 空索引（一律未挂桩、0 次，不编）。 */
  readonly index?: MemoryIndex;
  /** 期待链（R7 闭合链涉及条目「完整挂桩」）；省略 ⇒ 没有完整挂桩。 */
  readonly chains?: readonly ExpectationChain[];
  /** 「现在」（epoch **秒**；遗忘按它算龄）。 */
  readonly now: number;
  /** 块键：`YYYY-MM-DD#时段名` 或 `YYYY-MM-DD`。 */
  readonly seg: string;
  /** 每块进检索展开上限（条数）；省略 ⇒ `recall-window.ts` 的缺省。 */
  readonly maxEntries?: number;
  /** 词元字数预算；省略 ⇒ `recall-window.ts` 的缺省。 */
  readonly maxChars?: number;
}

/** 按块回忆的读数：投影在前、开窗在后（两份都原样，不概括）。 */
export interface ReadSupportRecallReading {
  readonly kind: typeof READ_SUPPORT_VERSION;
  /** 投影读数（`kept`／`tokensOnly`／`forgotten`／`bases`）。 */
  readonly projection: ForgetProjectionReading;
  /** 开窗读数（该块键下的原句、预算裁剪、`orderedBy`／`scoreSource`）。 */
  readonly recall: RecallWindowReading;
  /** 两路缺口的汇总（投影不带缺口；这里给开窗的缺口原样）。 */
  readonly gaps: readonly string[];
}

/**
 * **按块回忆**：先按 R9–R11／R7 投影（完全遗忘的不再被翻出来），再在本时段最粗一级块里开窗。
 *
 * 只读：投影产出新块、`recallWindowOf` 只出读数；盘上一个字节都没动。
 */
export function recallBlockOf(input: ReadSupportRecallInput): ReadSupportRecallReading {
  if (!isRecord(input)) fail(`按块回忆入参须为对象：${JSON.stringify(input)}`);
  if (!Array.isArray(input.chain)) fail(`chain 须为数组：${JSON.stringify(input.chain)}`);
  if (typeof input.seg !== 'string' || input.seg.trim() === '') {
    fail(`seg 须为非空块键（YYYY-MM-DD 或 YYYY-MM-DD#时段名）：${JSON.stringify(input.seg)}`);
  }
  const projection = forgetProjectionOf({
    chain: input.chain,
    ...(input.index === undefined ? {} : { index: input.index }),
    ...(input.chains === undefined ? {} : { chains: input.chains }),
    now: input.now,
  });
  const recall = recallWindowOf({
    chain: projection.chain,
    ...(input.index === undefined ? {} : { index: input.index }),
    seg: input.seg,
    ...(input.maxEntries === undefined ? {} : { maxEntries: input.maxEntries }),
    ...(input.maxChars === undefined ? {} : { maxChars: input.maxChars }),
  });
  return Object.freeze({
    kind: READ_SUPPORT_VERSION,
    projection,
    recall,
    gaps: Object.freeze([...recall.gaps]) as readonly string[],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 三、涌现（R14）＋ 再记忆的纯读数（R15／R13）—— 投影 → `recallEmergenceOf` → `rememberAgainOf`
// ─────────────────────────────────────────────────────────────────────────────

/** 涌现的入参（查询／块链／索引／信念／链／链接账／时刻；词元抽取可注入）。 */
export interface ReadSupportEmergenceInput {
  /** 查询原文（非空；不许编查询）。 */
  readonly queryText: string;
  /** 查询词元（给了就**优先用**，不再自己抽）；省略 ⇒ 用 `tokensOf` 抽。 */
  readonly tokens?: readonly string[];
  readonly chain: readonly MemoryBlock[];
  readonly index?: MemoryIndex;
  /** 信念库里的信念（只取 `replacedBy === null` 的当前信念）。 */
  readonly beliefs?: readonly Belief[];
  /** 期待链（只取 `status === 'open'` 且未过期的）。 */
  readonly chains?: readonly ExpectationChain[];
  /** 再记忆链接账（串链用）。 */
  readonly links?: readonly RecallMemoryLink[];
  /** 「现在」（epoch **秒**；判期待链过期、算遗忘龄、定再记忆块时段）。 */
  readonly now: number;
  /** 涌现参数（省略 ⇒ `recall-emergence.ts` 的缺省；生产接线从数据件读后传入）。 */
  readonly params?: RecallEmergenceParams;
  /** 词元抽取（信念／段点只有正文，没有词元字段 ⇒ 由调用方注入）。 */
  readonly tokensOf?: (text: string) => readonly string[];
  /** 再记忆词元抽取（省略 ⇒ 沿用原条目 `tokens`：原样追加，不重抽）。 */
  readonly rememberTokensOf?: (line: SourceLine) => readonly string[];
}

/** 涌现的读数：三定位 ＋ 再记忆纯读数 ＋ 该记哪些次数（**写盘留给调用方**）。 */
export interface ReadSupportEmergenceReading {
  readonly kind: typeof READ_SUPPORT_VERSION;
  /** 投影读数（完全遗忘的条目已不在这条链上）。 */
  readonly projection: ForgetProjectionReading;
  /** 三定位读数（`hits`／`counts`／`droppedByBudget`／`gaps` 原样）。 */
  readonly emergence: RecallEmergenceReading;
  /** 可见命中（拿掉「整条都已被完全遗忘」的命中）。 */
  readonly visibleHits: readonly RecallEmergenceHit[];
  /** 可再记忆的命中（再拿掉「只剩词元」的：R15 不许把清空前的原文重新写回去）。 */
  readonly rememberHits: readonly RecallEmergenceHit[];
  /** R15 纯读数：再记忆**应该**追加成什么样（`chain`／`block`／`links`／`reason`／`gaps`）；本件不落盘。 */
  readonly rememberAgain: RememberAgainReading;
  /** R13：该记一次「被想起」的 ref（去重；调用方拿去写索引，本件不写）。 */
  readonly recallHitRefs: readonly string[];
  /** 缺口汇总（涌现三路 ＋ 再记忆；判不了／没追加的原话）。 */
  readonly gaps: readonly string[];
}

/** 一条命中的「落点 ref」（`originRefs` 优先，退到 `entryRef`）。 */
function refsOfHit(hit: RecallEmergenceHit): readonly string[] {
  return hit.originRefs.length > 0 ? hit.originRefs : (hit.entryRef === '' ? [] : [hit.entryRef]);
}

/**
 * **涌现 ＋ 再记忆读数**（R14／R15／R13；纯函数，不写盘）：
 *
 * 1. 先投影（R9–R11）：完全遗忘的不再被想起来、只剩词元的不再把原文写回去；
 * 2. 三定位（`recallEmergenceOf`）：内容重合→条目／与当前信念重合→链式／与活跃期待重合→段点；
 * 3. 过滤：`visibleHits`（整条遗忘的不摆）／`rememberHits`（含只剩词元的也不许再记忆）；
 * 4. 纯读数：`rememberAgainOf`（R15 只追加原文；`seg-taken` 之类如实给 `reason`）＋ `recallHitRefs`（R13 只记次数）。
 *
 * **写盘不在这里**：调用方按 `rememberAgain`／`recallHitRefs` 用既有写口落盘（写口只有一套）。
 */
export function emergenceRecallOf(input: ReadSupportEmergenceInput): ReadSupportEmergenceReading {
  if (!isRecord(input)) fail(`涌现入参须为对象：${JSON.stringify(input)}`);
  if (typeof input.queryText !== 'string' || input.queryText.trim() === '') {
    fail('queryText 不许为空（不编查询）');
  }
  if (!Array.isArray(input.chain)) fail(`chain 须为数组：${JSON.stringify(input.chain)}`);
  if (typeof input.now !== 'number' || !Number.isFinite(input.now)) {
    fail(`now 须为有限数（epoch 秒）：${JSON.stringify(input.now)}`);
  }
  const gaps: string[] = [];
  const projection = forgetProjectionOf({
    chain: input.chain,
    ...(input.index === undefined ? {} : { index: input.index }),
    ...(input.chains === undefined ? {} : { chains: input.chains }),
    now: input.now,
  });
  if (projection.forgotten > 0 || projection.tokensOnly > 0) {
    gaps.push(`涌现前的遗忘投影：kept=${String(projection.kept)} tokensOnly=${String(projection.tokensOnly)}`
      + ` forgotten=${String(projection.forgotten)}（${JSON.stringify(projection.bases)}）`);
  }
  const emergence = recallEmergenceOf({
    query: Object.freeze({
      text: input.queryText,
      ...(input.tokens === undefined ? {} : { tokens: Object.freeze([...input.tokens]) as readonly string[] }),
    }),
    blocks: projection.chain,
    ...(input.index === undefined ? {} : { index: input.index }),
    ...(input.beliefs === undefined ? {} : { beliefs: input.beliefs }),
    ...(input.chains === undefined ? {} : { chains: input.chains }),
    ...(input.links === undefined ? {} : { links: input.links }),
    ...(input.params === undefined ? {} : { params: input.params }),
    ...(input.tokensOf === undefined ? {} : { tokensOf: input.tokensOf }),
    now: input.now,
  });
  for (const gap of emergence.gaps) gaps.push(gap);

  const forgottenRefs = new Set(projection.forgottenRefs);
  const tokensOnlyRefs = new Set(projection.tokensOnlyRefs);
  const visibleHits = emergence.hits.filter((hit) => refsOfHit(hit).every((ref) => !forgottenRefs.has(ref)));
  const rememberHits = visibleHits.filter((hit) => refsOfHit(hit).every((ref) => !tokensOnlyRefs.has(ref)));

  // R15：只追加原文（纯读数；`rememberAgainOf` 自己核「原文逐字」并按 `(seg)` 判能不能追加）。
  const rememberAgain = rememberAgainOf({
    chain: input.chain,
    hits: rememberHits,
    at: input.now,
    ...(input.links === undefined ? {} : { existingLinks: input.links }),
    ...(input.rememberTokensOf === undefined ? {} : { tokensOf: input.rememberTokensOf }),
  });
  for (const gap of rememberAgain.gaps) gaps.push(gap);

  // R13：命中的条目各记一次「被想起」（完全遗忘的不记；只记次数，不加分）。
  const hitRefs: string[] = [];
  for (const hit of visibleHits) for (const ref of refsOfHit(hit)) if (ref !== '' && !hitRefs.includes(ref)) hitRefs.push(ref);

  return Object.freeze({
    kind: READ_SUPPORT_VERSION,
    projection,
    emergence,
    visibleHits: Object.freeze([...visibleHits]) as readonly RecallEmergenceHit[],
    rememberHits: Object.freeze([...rememberHits]) as readonly RecallEmergenceHit[],
    rememberAgain,
    recallHitRefs: Object.freeze(hitRefs) as readonly string[],
    gaps: Object.freeze(gaps) as readonly string[],
  });
}
