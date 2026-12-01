/**
 * core/memory/blockchain.ts —— 〔memory-v2·N3〕**记忆块 ＋ 哈希链（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 所有者 2026-11-30 定稿（`docs/memory-v2.md` §四／§八-6）：记忆按时段切成**块**，
 * 每块带 `hash` ＋ `prevHash`，**追加即不可改**，断链必须能被检出，且校验进 gate。
 *
 * 原文（§八-6）：「区块链（硬要求，必须实现，不是可选）：每个块 `hash`＋`prevHash`，
 * 追加即不可改；附一条校验命令（断链要能被检出）。」
 *
 * ## 块的形状（照 §四 逐字，不新增字段）
 * ```jsonc
 * {
 *   "seg": "2026-11-29#睡前",
 *   "types": ["memory.tidy", "worker.dispatch"],
 *   "entries": [{ "ref": "raw#2026-11-29#睡前#12", "peg": "F01-P1", "score": 0.62, "tokens": ["冷", "窗边"] }],
 *   "prevHash": "…", "hash": "…"
 * }
 * ```
 * - `types`＝该块里**实际调用过的工具标识原文**（§二：标签就是工具标识本身，不建任何人工词表）；
 *   一轮什么工具都没调 ⇒ 空数组，渲染层写 §二 表里那一行字面「（无工具）」（**照抄文档措辞，不造词**）。
 * - `entries`＝块内的条目（每条指向 rawRecords／turns 的原句）：`ref` 是引用键，`peg` 是挂的桩，
 *   `score` 是 §五 的分值，`tokens` 是高权词元。
 *
 * ## 哈希口径（本件的实现选择，文档未规定算法）
 * - **规范化序列化**：对象键排序、数组保持原序、数字用 `String(n)`（`-0` 显式写 `-0`，
 *   非有限数显式写 `NaN`／`Infinity`，不落成 JSON 的 `null`）⇒「同样的内容、不同的键插入顺序」
 *   得到**同一串**，于是同一块永远同一个 hash；
 * - `hash = sha256(canonical(块体))`，块体＝除 `hash` 外的全部字段（**含 `prevHash`**，
 *   所以改上一块必然改到下一块）；
 * - **创世**：第一块的 `prevHash` ＝ 64 个 `0`（`GENESIS_PREV_HASH`）。
 *
 * ## 纪律
 * - **本件不读盘、不写盘、不读时钟**（形状与算术归 core；I/O 归 `adapters/topic-store-file.ts`
 *   与 `scripts/check-memory-chain.mjs`）；
 * - **不兜底**：不合形状一律抛（带 `[memory-chain]` 前缀），不静默修、不补默认；
 * - **追加不可改**：`appendBlock` 只接在链尾，`seg` 必须严格大于链尾（同一 seg 再追加 ⇒ 抛），
 *   `verifyChain` 对「改了一个字」的块必须报红。
 */

import { createHash } from 'node:crypto';

/** 统一抛法（同仓风格：前缀标模块；本件只在不合形状时抛，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[memory-chain] ${message}`);
}

/** 创世块的 `prevHash`（第一块没有上一块）：64 个 `0`。 */
export const GENESIS_PREV_HASH = '0'.repeat(64);

/** §二 表里「一轮什么工具都没调用」那一行的字面（照抄文档，不造词）。 */
export const MEMORY_BLOCK_NO_TOOL_LABEL = '（无工具）';

/** §八-3 的旧数据兼容口径：块里**没有**工具标识（未归因／旧数据）时印这个字（照抄文档，不造词）。 */
export const MEMORY_LOG_OTHER_LABEL = '其它';

/** 块内一条记忆（指向原句的引用 ＋ 桩 ＋ 分值 ＋ 词元）。 */
export interface MemoryBlockEntry {
  /** 引用键（指向 rawRecords／turns 的原句；空串 ⇒ 抛）。 */
  readonly ref: string;
  /** 挂的桩（§五「挂桩精确到条目」；空串 ⇒ 抛）。 */
  readonly peg: string;
  /** §五 的分值（有限数，0..1；越界 ⇒ 抛）。 */
  readonly score: number;
  /** 高权词元（§三：块头只出类型，细节靠这些词元；空数组合法）。 */
  readonly tokens: readonly string[];
}

/** 一个记忆块（§四 的形状 ＋ 链字段）。 */
export interface MemoryBlock {
  /** 时段键（`YYYY-MM-DD#时段名`，与 `daypartKeyOf` 同形）。 */
  readonly seg: string;
  /**
   * 该块里实际调用过的工具标识原文（空数组＝一轮没调工具）。
   * **省略** ＝「还没归因」（剧本行还没带时刻时，工作行归不到时段）⇒ 渲染层照 §八-3 印「其它」，
   * 与「（无工具）」是两件事，不许混。
   */
  readonly types?: readonly string[];
  /** 块内条目。 */
  readonly entries: readonly MemoryBlockEntry[];
  /** 上一块的 `hash`（第一块＝`GENESIS_PREV_HASH`）。 */
  readonly prevHash: string;
  /** 本块 hash（`sha256(canonical(块体))`）。 */
  readonly hash: string;
}

/** `appendBlock` 的入参：块体（不含链字段，链字段由链算）。 */
export interface MemoryBlockDraft {
  readonly seg: string;
  /** 省略＝还没归因（见 `MemoryBlock.types`）；空数组＝一轮没调工具。 */
  readonly types?: readonly string[];
  readonly entries: readonly MemoryBlockEntry[];
}

/** `verifyChain` 的读数：哪一块坏了、为什么坏（全绿时 `red` 为空）。 */
export interface MemoryChainReading {
  readonly ok: boolean;
  /** 人读的判红理由（逐块逐条，不合并、不概括）。 */
  readonly red: readonly string[];
  /** 进校验的块数（空链 ⇒ 0 且 `ok:true`）。 */
  readonly blocks: number;
  /** 链尾 hash（空链 ⇒ `GENESIS_PREV_HASH`）。 */
  readonly headHash: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// 规范化序列化（确定性哈希的地基）
// ─────────────────────────────────────────────────────────────────────────────

/** 数字的稳定文本形式（含 `-0`；`NaN`／`±Infinity` 显式写出，不落进 JSON 的 `null`）。 */
export function canonicalNumber(value: number): string {
  if (Number.isNaN(value)) return 'NaN';
  if (value === Number.POSITIVE_INFINITY) return 'Infinity';
  if (value === Number.NEGATIVE_INFINITY) return '-Infinity';
  if (Object.is(value, -0)) return '-0';
  return String(value);
}

/**
 * **规范化 JSON**：对象键按码点排序，数组保原序，数字走 `canonicalNumber`。
 * 同一个内容、不同的键插入顺序 ⇒ 同一个串（于是同一个 hash）。
 */
export function canonicalJsonOf(value: unknown): string {
  if (value === null) return 'null';
  if (typeof value === 'number') return canonicalNumber(value);
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'string') return JSON.stringify(value);
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJsonOf(item)).join(',')}]`;
  }
  if (typeof value === 'object') {
    const bag = value as Record<string, unknown>;
    const keys = Object.keys(bag).filter((key) => bag[key] !== undefined).sort();
    return `{${keys.map((key) => `${JSON.stringify(key)}:${canonicalJsonOf(bag[key])}`).join(',')}}`;
  }
  fail(`不能规范化的值（${typeof value}）：${String(value)}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 形状校验（不合形状一律抛，不修不补）
// ─────────────────────────────────────────────────────────────────────────────

/** 时段键的形状：`YYYY-MM-DD` 或 `YYYY-MM-DD#时段名`（与 `daypartKeyOf` 同形）。 */
const SEG_PATTERN = /^\d{4}-\d{2}-\d{2}(#[^\s#]+)?$/;

/** 一条条目的形状校验（返回冻结后的副本，不改入参）。 */
export function memoryBlockEntryOf(raw: MemoryBlockEntry): MemoryBlockEntry {
  if (raw === null || typeof raw !== 'object') fail(`条目须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.ref !== 'string' || raw.ref.trim() === '') {
    fail(`条目缺 ref（引用键必须非空）：${JSON.stringify(raw)}`);
  }
  if (typeof raw.peg !== 'string' || raw.peg.trim() === '') {
    fail(`条目缺 peg（§五：挂桩精确到条目，空桩条目不进块）：${JSON.stringify(raw)}`);
  }
  if (typeof raw.score !== 'number' || !Number.isFinite(raw.score)) {
    fail(`条目 score 须为有限数：${JSON.stringify(raw)}`);
  }
  if (raw.score < 0 || raw.score > 1) fail(`条目 score 须在 0..1：${JSON.stringify(raw)}`);
  if (!Array.isArray(raw.tokens)) fail(`条目 tokens 须为数组：${JSON.stringify(raw)}`);
  const tokens = raw.tokens.map((token) => {
    if (typeof token !== 'string' || token.trim() === '') {
      fail(`条目 tokens 里有空串或非字符串：${JSON.stringify(raw.tokens)}`);
    }
    return token;
  });
  return Object.freeze({
    ref: raw.ref,
    peg: raw.peg,
    score: raw.score,
    tokens: Object.freeze(tokens) as readonly string[],
  });
}

/** 块体的形状校验（`types` 空数组合法＝一轮没调工具）。 */
export function memoryBlockDraftOf(raw: MemoryBlockDraft): MemoryBlockDraft {
  if (raw === null || typeof raw !== 'object') fail(`块体须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.seg !== 'string' || !SEG_PATTERN.test(raw.seg)) {
    fail(`seg 须为 YYYY-MM-DD 或 YYYY-MM-DD#时段名：${JSON.stringify(raw.seg)}`);
  }
  // `types` 可省略（＝还没归因）；给了就必须是非空字符串数组（空数组＝一轮没调工具，合法）。
  let types: readonly string[] | undefined;
  if (raw.types !== undefined) {
    if (!Array.isArray(raw.types)) fail(`types 须为数组或省略（一轮没调工具就是空数组）：${JSON.stringify(raw.types)}`);
    types = Object.freeze(raw.types.map((type) => {
      if (typeof type !== 'string' || type.trim() === '') {
        fail(`types 里有空串或非字符串（标签＝工具标识原文，不许空）：${JSON.stringify(raw.types)}`);
      }
      return type;
    })) as readonly string[];
  }
  if (!Array.isArray(raw.entries)) fail(`entries 须为数组：${JSON.stringify(raw.entries)}`);
  return Object.freeze({
    seg: raw.seg,
    ...(types === undefined ? {} : { types }),
    entries: Object.freeze(raw.entries.map((entry) => memoryBlockEntryOf(entry))) as readonly MemoryBlockEntry[],
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 哈希 ＋ 追加 ＋ 校验
// ─────────────────────────────────────────────────────────────────────────────

/** 块体（要进哈希的那部分）：链字段里只含 `prevHash`，**不含 `hash` 自己**。 */
export interface MemoryBlockBody extends MemoryBlockDraft {
  readonly prevHash: string;
}

/** `hash` 的取料：`sha256(canonical(块体))`，十六进制 64 位。 */
export function memoryBlockHashOf(body: MemoryBlockBody): string {
  const canonical = canonicalJsonOf({
    seg: body.seg,
    types: body.types,
    entries: body.entries,
    prevHash: body.prevHash,
  });
  return createHash('sha256').update(canonical, 'utf8').digest('hex');
}

/** 链尾 hash（空链 ⇒ 创世值）。 */
export function headHashOf(chain: readonly MemoryBlock[]): string {
  return chain.length === 0 ? GENESIS_PREV_HASH : chain[chain.length - 1].hash;
}

/** `appendBlock` 的读数：新链 ＋ 新块（都不改入参）。 */
export interface MemoryChainAppend {
  readonly chain: readonly MemoryBlock[];
  readonly block: MemoryBlock;
}

/**
 * **追加一块**（照 §八-6「追加即不可改」）：
 * - `prevHash` 自动接链尾（空链 ⇒ 创世值）；
 * - `seg` 必须**严格大于**链尾的 `seg`（同一时段不许再追一块；旧块一个字都不许动）；
 * - 返回**新数组**，入参链原样不动（冻结）。
 */
export function appendBlock(chain: readonly MemoryBlock[], draft: MemoryBlockDraft): MemoryChainAppend {
  if (!Array.isArray(chain)) fail(`chain 须为数组：${JSON.stringify(chain)}`);
  const body = memoryBlockDraftOf(draft);
  const tail = chain.length === 0 ? null : chain[chain.length - 1];
  if (tail !== null) {
    if (tail.seg === body.seg) {
      fail(`同一时段不许再追加一块（追加即不可改）：seg=${body.seg}`);
    }
    if (!(body.seg > tail.seg)) {
      fail(`seg 必须严格大于链尾（只许往时间后面追加）：新 ${body.seg} / 链尾 ${tail.seg}`);
    }
  }
  const prevHash = headHashOf(chain);
  const hash = memoryBlockHashOf({ ...body, prevHash });
  const block: MemoryBlock = Object.freeze({
    seg: body.seg,
    ...(body.types === undefined ? {} : { types: body.types }),
    entries: body.entries,
    prevHash,
    hash,
  });
  return Object.freeze({ chain: Object.freeze([...chain, block]) as readonly MemoryBlock[], block });
}

/** 从零建链（逐块追加；顺序错／形状错都抛）。 */
export function buildChainOf(drafts: readonly MemoryBlockDraft[]): readonly MemoryBlock[] {
  let chain: readonly MemoryBlock[] = Object.freeze([] as MemoryBlock[]);
  for (const draft of drafts) chain = appendBlock(chain, draft).chain;
  return chain;
}

/**
 * **校验整条链**（§七-5：正常库通过；人为改一个块 ⇒ 必红）。
 * 逐块查四件事，**不短路**（一处坏不代表后面没坏）：
 * 1. `prevHash` 是否等于前一块的 `hash`（第一块必须＝创世值）；
 * 2. `hash` 是否等于重算值（改了内容没改 hash ⇒ 这里红）；
 * 3. `seg` 是否严格递增（插入／换序 ⇒ 这里红）；
 * 4. 块体形状是否仍合法（条目／类型被改坏 ⇒ 这里红）。
 */
export function verifyChain(chain: readonly MemoryBlock[]): MemoryChainReading {
  if (!Array.isArray(chain)) fail(`chain 须为数组：${JSON.stringify(chain)}`);
  const red: string[] = [];
  let previousHash = GENESIS_PREV_HASH;
  let previousSeg: string | null = null;
  chain.forEach((block, index) => {
    const where = `第 ${String(index + 1)} 块（seg=${String(block?.seg)}）`;
    if (block === null || typeof block !== 'object') {
      red.push(`${where}：不是对象`);
      return;
    }
    if (block.prevHash !== previousHash) {
      red.push(`${where}：prevHash=${String(block.prevHash)} 与上一块 hash=${previousHash} 不等（断链）`);
    }
    let body: MemoryBlockBody;
    try {
      const shape = memoryBlockDraftOf(block);
      body = { ...shape, prevHash: block.prevHash };
    } catch (error) {
      red.push(`${where}：块体形状不合法（${error instanceof Error ? error.message : String(error)}）`);
      previousHash = block.hash;
      previousSeg = block.seg;
      return;
    }
    const recomputed = memoryBlockHashOf(body);
    if (block.hash !== recomputed) {
      red.push(`${where}：hash=${String(block.hash)} 与重算值=${recomputed} 不等（内容被改过）`);
    }
    if (previousSeg !== null && !(block.seg > previousSeg)) {
      red.push(`${where}：seg 未严格递增（${previousSeg} → ${block.seg}；只许往时间后面追加）`);
    }
    previousHash = block.hash;
    previousSeg = block.seg;
  });
  return Object.freeze({
    ok: red.length === 0,
    red: Object.freeze(red) as readonly string[],
    blocks: chain.length,
    headHash: headHashOf(chain),
  });
}

/** 块头行（§三 的渲染口径）：`2026-11-29 睡前 ｜ memory.tidy · worker.dispatch`。 */
export function blockHeaderLineOf(block: Pick<MemoryBlock, 'seg' | 'types'>): string {
  const [dayKey = '', daypart = ''] = block.seg.split('#');
  const when = daypart === '' ? dayKey : `${dayKey} ${daypart}`;
  // 省略 `types` ＝还没归因 ⇒ 「其它」（§八-3 的旧数据兼容口径），**不许**印「（无工具）」冒充。
  const types = block.types === undefined
    ? [MEMORY_LOG_OTHER_LABEL]
    : block.types.length === 0 ? [MEMORY_BLOCK_NO_TOOL_LABEL] : block.types;
  return `${when} ｜ ${[...types].join(' · ')}`;
}
