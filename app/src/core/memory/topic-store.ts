/**
 * core/memory/topic-store.ts —— 〔H311〕**话题库的磁盘形状（纯函数，零 I/O）**
 *
 * ## 为什么有这个文件
 * H310 自报的问题属实：tidy 库（桩结点 ＋ 未成条池 ＋ 待定池）原先只在
 * `daypart-close-tidy.ts:tidyDaypartSegments` 的**局部变量／返回值**里存活，
 * 进程重启即丢（调查见 `_tmp/h311/persistence-audit.md`）。本件只给**形状与校验**：
 * ```
 * toDiskShape(store)          ⇒ 可序列化对象（含 version）
 * fromDiskShape(json, pegIds) ⇒ store（校验版本／字段／桩 id；旧版本迁移）
 * ```
 * **读写在适配层**：`app/src/adapters/topic-store-file.ts`（磁盘读写、原子落盘、坏文件不静默清空）。
 * 本件不 import `node:fs`，不读盘、不写盘、不读时钟 —— 纯进纯出。
 *
 * ## 磁盘形状（`app/runtime/topic-store.json`；路径由 `app/data/topic-store-file.json` 给，可配）
 * 〔memory-v2 覆盖版·§7〕**v8**：`blocks[]` 换成块 v8（`id/level/seg/entries[{ref,at,text,tokens,level}]/prevHash/hash/mergedFrom[]`）；
 * 块里不再有 `types/peg/score`（那些进 `memory-index`，按 `ref` 指回块）；**旧 v6／v7 库不读、不迁移**。
 * 〔H317〕v5：`core` 追加**信念本体** `creedIds`（≤5；每条必须是对应 `creeds.items` 里 status='standing' 的 id）。
 * 〔H316〕v4：追加**信念池** `creeds`（`{ items, guesses, updatedAt }`；形状与校验在 `creed-store.ts`）。
 * 〔H314〕v3：追加**核心记忆集合** `core`（`{ entryIds ≤5, pegIds 派生, updatedAt }`）。
 * 〔H312〕v2：待定池（`pendingPool`）→ 太泛池（`tooGenericPool`）。
 * ```json
 * {
 *   "kind": "topic-store",
 *   "version": "topic-store/v5",
 *   "pegs": [{ "peg": "F01-P1", "topic": "…", "entries": [
 *     { "segmentId": "A#1", "summary": "…", "sentences": [1,2], "at": 1700000000000, "ties": 0 } ] }],
 *   "unpegged": { "items": [{ "segmentId", "summary", "sentences", "at" }], "expireAt": 0 },
 *   "tooGenericPool": { "items": [{ "segmentId", "groupKey", "summary", "sentences", "at", "expireAt",
 *                                   "runs": [{ "face", "peg", "ties" }] }] },
 *   "core": { "creedIds": ["creed:F08-P3#1"], "entryIds": ["A#1#3,4"], "pegIds": ["F01-P1"],
 *             "updatedAt": 1700000000000 },
 *   "creeds": { "items": [{ "id": "creed:F08-P3#1", "peg": "F08-P3", "claim": "…", "supports": ["A#1#3,4"],
 *                           "counters": [], "status": "standing", "since": 1700000000000,
 *                           "omen": { "kind": "表态", "at": 1700000000000, "segmentId": "A#1" },
 *                           "history": [] }],
 *               "guesses": [{ "peg": "F07-P1", "claim": "…", "votes": [{ "id": "…", "vote": "支持" }], "at": 0 }],
 *               "updatedAt": 1700000000000 }
 * }
 * ```
 * 运行时形状的唯一事实源仍是 `topic-agent.ts:TidyStore` 与 `app/data/topic-store-schema.json`；
 * 本件是它的一份**可序列化镜像**（字段逐项同形，不新增、不改名）。
 * 〔H314〕`core` 是**本件独有的形状**（TidyStore 类型暂未扩；见「未接线」）：条目在库里没有
 * `id` 字段，所以 `entryIds` 的条目身份＝`entryIdOf(peg, entry)` 的派生键 `segmentId#句序号`；
 * `pegIds` **不独立存两份真相**——由 `entryIds` 派生，读盘时重算并与文件比对，不一致即抛。
 *
 * ## 读旧写新（H314 迁移口径，逐条）
 * - v2（带 `tooGenericPool`、无 `core`）与 v1（带 `pendingPool`，另按 H312 迁进太泛池）都能**读**：
 *   读出来时 `core` **自动补空集**（`{ creedIds: [], entryIds: [], pegIds: [], updatedAt: 0 }`）——旧文件里没有核心集，
 *   补空是「没有核心」的如实表达，不是编造（`_tmp/h314/migrate.md` 有往返读数）。
 * - 〔H317〕v4 文件（`core` 没有 `creedIds`）读入时 `core.creedIds` **自动补空数组**——v4 的核心集只记了撑住断言的
 *   条目、没记信念本体，补空＝如实表达「这份文件里没有被当作核心的信念」（`_tmp/h317/migrate.md` 有往返读数）。
 * - 写出去一律 v5（带 `creeds` ＋ `core.creedIds`）。v5 文件缺 `core`／`core.creedIds`／`creeds` ⇒ 抛（形状不符；
 *   不静默补空，免得把「丢了核心」「丢了信念本体」当正常）。〔H316〕v3 及更旧的文件读入时 `creeds` **自动补空池**。
 * - 本件只管形状：`toDiskShape`／`fromDiskShape`／`setCore` 都是纯函数，I/O 在适配层
 *   `app/src/adapters/topic-store-file.ts`。
 *
 * ## 未接线（如实登记）
 * 本单只给 `core` 的形状、`setCore` 与校验，**没有产品调用点**：`topic-agent.ts` 的
 * `applyTidySegment`／`appendTooGeneric` 返回的新库仍不带 `core`（扩那两个纯函数＝下一单）。
 * 在那之前，整理链写出的是**空 core**；`toDiskShape` 不因此抛（抛会把整条整理链打断），
 * 但会在报告里标明这条缺口——不是「已经保住核心集」。
 *
 * ## 读旧写新（H312 待定池 → 太泛池；v1 专用）
 * - 认得 `version='topic-store/v1'`（带 `pendingPool`）：读出来时把每条待定池条目**迁进太泛池**
 *   ```
 *   { segmentId, groupKey, summary:'', sentences:[],
 *     at, expireAt: at + LEGACY_PENDING_TTL_MS（1 小时，最短档）,
 *     runs: [{ face, peg, ties }] }        // 旧 runId 不再落库，票面留着
 *   ```
 *   旧条目没存摘要与句序号（H308 的待定池形状本来就没有），迁移后这两个字段为空串／空数组——
 *   **不编造摘要**；`expireAt` 按 H312 最短档给 1 小时（旧待定池没有 DDL，从迁移时刻起算）。
 * - 写出去一律是 v2（`tooGenericPool`），**不再写 `pendingPool`**。
 * - v2 文件里若同时出现 `pendingPool`：忽略它（写新不写旧；旧字段只是读兼容）。
 *
 * ## 校验纪律（坏文件不静默清空）
 * `fromDiskShape` 只抛不修：
 * - 版本不符（既不是当前 v5 也不在旧版本白名单）⇒ 抛，并在消息里给恢复建议（**不**当空库继续，**不**覆盖原文件）；
 * - 字段缺／类型不对 ⇒ 抛，点名到字段路径（如 `tooGenericPool.items[0].runs[1].ties`）；
 * - 桩 id 不在 `motifs.json`（调用方传 `pegIds`）⇒ 抛，点名那个 id。
 */

import type { CreedPool } from './creed-store.js';
import { emptyCreedPool, readCreedPool, writeCreedPool } from './creed-store.js';
// 〔R70〕档位只有一套：条目 DDL 的 `tierId` 按 `forget-ddl.json:ladder` 的四档校验（本件不另造档位）。
import { FORGET_DDL_TIER_ORDER } from './forget-ddl.js';
// 〔H324〕条目身份键的**公式只写在 topic-agent.ts 一处**（落库去重与核心集校验必须同键，
// 各写一份迟早漂）；本件只做校验后调用它。
import { tidyEntryIdentityOf } from './topic-agent.js';
import type {
  TidyEntryDdl,
  TidyGenericItem,
  TidyGenericRun,
  TidyPegEntry,
  TidyPegNode,
  TidyRawRecord,
  TidyRawSentence,
  TidyStore,
  TidyUnpeggedItem,
} from './topic-agent.js';
import { rawRecordsOf } from './topic-agent.js';
// 〔memory-v2·R2〕块链的形状与校验（唯一出处 `blockchain.ts`；本件只做镜像与往返）。
import { verifyChain, type MemoryBlock } from './blockchain.js';

/**
 * 磁盘形状的版本号（改形状必须改它，并写迁移；不静默兼容）。
 * 〔memory-v2 覆盖版·§7〕v7 → **v8**：块形状换成 v8（`id/level/seg/entries[{ref,at,text,tokens,level}]/prevHash/hash/mergedFrom[]`）。
 * **旧 v6／v7 文件不读、不迁移**（`docs/memory-v2.md` §6「旧块…按新格式重来」；`docs/plan-memory-v2-override.md` §二）。
 */
export const TOPIC_STORE_VERSION = 'topic-store/v8';

/**
 * 还能**读**的旧版本：**空**（旧数据作废）。
 * `docs/memory-v2.md` §6：「旧数据迁移：无时刻的旧 `records`、旧块（旧的不沿用，按新格式重来）」；
 * `docs/plan-memory-v2-override.md` §二：「旧 `product/archives/**`、`app/runtime/**`、v6/v7 库：**不读、不迁移、不转换**」。
 * ⇒ v7 及更旧的库文件一律按「版本不符」拒读（不静默清空、不自动迁移、原文件原样留着）。
 */
export const TOPIC_STORE_LEGACY_VERSIONS = Object.freeze([] as const);

/** 磁盘上带 `core` 的版本（v3 起；旧数据作废后只剩当前版本）。 */
const CORE_VERSIONS = Object.freeze([TOPIC_STORE_VERSION] as const);

/** 磁盘上带 `creeds` 的版本（v4 起；旧数据作废后只剩当前版本）。 */
const CREEDS_VERSIONS = Object.freeze([TOPIC_STORE_VERSION] as const);

/** 旧待定池条目迁移时的 DDL：最短档 1 小时（与 `tidy-vote.json:params.tooGenericTtlMs` 同值）。 */
export const LEGACY_PENDING_TTL_MS = 60 * 60 * 1000;

/** 旧待定池所在的版本（只有它能带 `pendingPool`；v2 起忽略该字段）。 */
const LEGACY_PENDING_VERSION = 'topic-store/v1';

/**
 * 核心集里**信念本体**的槽位数（〔R61b〕口径：核心位置＝12 个母题面，每面 1 条）。
 * 旧口径「核心记忆 ≤5，超了报错」已由所有者裁定取消（「每个面一条，面内选举」）；
 * 面内唯一性由 `creed-face.ts:electCoresByFace` 保证，本件只判「不超 12 个槽」。
 * 条目侧（`entryIds`）不再设固定条数上限：它是核心信念支撑条目的派生读数，条数随核心信念走。
 */
export const TOPIC_STORE_CORE_MAX = 12;

/** 磁盘形状的 kind（与 version 一起作双重指纹：防止别的 JSON 被当成本库）。 */export const TOPIC_STORE_KIND = 'topic-store';

/**
 * 〔R70〕条目级遗忘 DDL 的磁盘形状（与 `topic-agent.ts:TidyEntryDdl` 逐项同形）。
 * 五个字段全是读数：`expiresAt`＝落桩时刻 ＋ `ttlMs`，`tierId`／`tierLabel` 引用
 * `app/data/forget-ddl.json:ladder` 的档位，`why` 是「为什么这档」那一句。
 */
export interface TopicStoreDiskEntryDdl {
  readonly expiresAt: number;
  readonly ttlMs: number;
  readonly tierId: string;
  readonly tierLabel: string;
  readonly why: string;
}

/** 一条桩上 entry 的磁盘形状（与 `TidyPegEntry` 逐项同形）。 */
export interface TopicStoreDiskEntry {
  readonly segmentId: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  readonly ties: number;
  /** 〔R70〕可选：缺席＝还没算过 DDL（旧文件／旧条目）；有 ⇒ 到期由整理链末尾的扫除真删。 */
  readonly ddl?: TopicStoreDiskEntryDdl;
}

/** 一个桩结点的磁盘形状（与 `TidyPegNode` 逐项同形）。 */
export interface TopicStoreDiskPeg {
  readonly peg: string;
  readonly topic: string;
  readonly entries: readonly TopicStoreDiskEntry[];
}

/** 未成条池一条的磁盘形状（与 `TidyUnpeggedItem` 逐项同形；`at` 供 DDL 判断）。 */
export interface TopicStoreDiskUnpeggedItem {
  readonly segmentId: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  /** 〔R70〕可选：无桩 ⇒ 定档走最短档（1 小时）；缺席＝还没算过。 */
  readonly ddl?: TopicStoreDiskEntryDdl;
}

/** 太泛池里一跑的磁盘形状（与 `TidyGenericRun` 逐项同形）。 */
export interface TopicStoreDiskGenericRun {
  readonly face: string;
  readonly peg: string;
  readonly ties: number;
}

/** 太泛池一条的磁盘形状（与 `TidyGenericItem` 逐项同形；`expireAt` 供 DDL 判断）。 */
export interface TopicStoreDiskGenericItem {
  readonly segmentId: string;
  readonly groupKey: string;
  readonly summary: string;
  readonly sentences: readonly number[];
  readonly at: number;
  readonly expireAt: number;
  readonly runs: readonly TopicStoreDiskGenericRun[];
}

/**
 * 〔H314〕**核心记忆集合**：核心信念的入集 ＋ 由它们派生的核心线（桩）。
 * 〔H317〕追加 `creedIds`：**信念本体进核心集**（每条都必须是对应信念池里 status='standing' 的那条）。
 * 〔R61b〕容量口径改「按面 12 槽」：核心位置＝12 个母题面每面 1 条（`≤12`），`≤5` 已取消。
 * ```
 * { creedIds: [≤12], entryIds: [不限条数，派生], pegIds: [派生，指含核心条目的桩], updatedAt }
 * ```
 * 合计口径（写清，免得两处口径打架）：
 * - `creedIds` 是**主路径**：核心记忆的语义是「被事实顶住够久的那句断言」，所以核心集里放的是 creed id；
 * - `entryIds` 是**兼容旧路径**：仍记撑住那些断言的条目身份键（H314 起的核心条目，供旧消费者与关联级沿用）；
 * - `creedIds` 按 12 个槽校验（`TOPIC_STORE_CORE_MAX`）；「一面对一条」由选举保证
 *   （`creed-face.ts:electCoresByFace`），本件不重算面。
 * 纪律：`pegIds` **不独立存两份真相**（由 `entryIds` 派生）；条目 id 由 `entryIdOf` 派生
 * （库里的 entry 没有 `id` 字段，见文件头）；超槽报错，不静默截断。
 */
export interface TopicStoreCore {
  /** 〔H317〕进核心的信念（creed id）；≤12（按面 12 槽），每条必须在信念池里 status='standing'。 */
  readonly creedIds: readonly string[];
  readonly entryIds: readonly string[];
  readonly pegIds: readonly string[];
  readonly updatedAt: number;
}

/** 带核心集的库（`fromDiskShape` 与 `setCore` 的返回类型；仍可当 `TidyStore` 用）。 */
export type TidyStoreWithCore = TidyStore & { readonly core: TopicStoreCore };

/**
 * 〔H316〕带**信念池**的库：`creeds`（`{items, guesses, updatedAt}`，形状与校验在 `creed-store.ts`）。
 * `fromDiskShape` 返回它；`setCore`／`setCreeds` 都保留另一个字段（互不覆盖）。
 */
export type TidyStoreWithCreeds = TidyStoreWithCore & { readonly creeds: CreedPool };

/** 核心集在磁盘上的形状（与 `TopicStoreCore` 逐项同形；v5 起必带 `creedIds`）。 */
export interface TopicStoreDiskCore {
  readonly creedIds: readonly string[];
  readonly entryIds: readonly string[];
  readonly pegIds: readonly string[];
  readonly updatedAt: number;
}

/** 〔H330〕原始记录里一句的磁盘形状（与 `TidyRawSentence` 逐项同形）。 */
export interface TopicStoreDiskRawSentence {
  readonly idx: number;
  readonly speaker: string;
  readonly text: string;
  readonly t: number | null;
  readonly at: number;
  readonly referencedBy: readonly string[];
}

/** 〔H330〕一段原始记录的磁盘形状（与 `TidyRawRecord` 逐项同形）。 */
export interface TopicStoreDiskRawRecord {
  readonly segmentId: string;
  readonly sentences: readonly TopicStoreDiskRawSentence[];
}

/** 整库的磁盘形状。 */
export interface TopicStoreDisk {
  readonly kind: typeof TOPIC_STORE_KIND;
  readonly version: string;
  readonly pegs: readonly TopicStoreDiskPeg[];
  readonly unpegged: {
    readonly items: readonly TopicStoreDiskUnpeggedItem[];
    readonly expireAt: number;
  };
  readonly tooGenericPool: {
    readonly items: readonly TopicStoreDiskGenericItem[];
  };
  /** 〔H314〕核心记忆集合（v3 起必有；旧文件读入时补空集；〔H317〕v5 起必带 `creedIds`）。 */
  readonly core: TopicStoreDiskCore;
  /** 〔H316〕信念池（v4 起必有；v3 及更旧的文件读入时补空池）。 */
  readonly creeds: CreedPool;
  /** 〔H330〕原始记录（v6 起必有；v5 及更旧的文件读入时补空数组）。 */
  readonly rawRecords: readonly TopicStoreDiskRawRecord[];
  /** 〔memory-v2 覆盖版·§7〕记忆块链（v8 起必有；块形状 v8，见 `blockchain.ts`）。 */
  readonly blocks: readonly MemoryBlock[];
}

function fail(message: string): never {
  throw new Error(`topic-store: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 版本不符时的恢复建议（**不许静默清空**：原文件一个字都不动）。 */
function versionAdvice(found: unknown, source: string): string {
  const readable = [TOPIC_STORE_VERSION, ...TOPIC_STORE_LEGACY_VERSIONS].map((version) => `'${version}'`).join('｜');
  return [
    `版本不符（${source} 的 version=${JSON.stringify(found)}，本代码只认 ${readable}）`,
    '未清空、未覆盖原文件。恢复建议：',
    `① 先备份 ${source}（坏文件留着才能查）；`,
    `② 若文件是更老的版本：按 app/data/topic-store-file.json 的 storeVersion 手工迁移到 '${TOPIC_STORE_VERSION}'（字段同形，别删条目）；`,
    '③ 若文件被写坏／版本来源不明：把坏文件改名留档（如 topic-store.json.bad-<时间戳>），再由人确认后从空库重建；',
    '④ 想让程序自动重建，必须由人明确指示——本模块不会自己把库清空。',
  ].join(' ');
}

/**
 * **库 → 磁盘形状**（纯函数）：字段逐项抄，不排序、不去重、不补默认值（顺序即库的现状）。
 * 返回的对象既可直接 `JSON.stringify` 落盘，也可原样回喂 `fromDiskShape` 做往返比对。
 * 〔H312〕写 `tooGenericPool`（**不写** `pendingPool`）。〔H314〕写 `core`（库缺该字段 ⇒ 空集，见文件头「未接线」）。
 */
export function toDiskShape(store: TidyStore): TopicStoreDisk {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`toDiskShape 入参须为库：${JSON.stringify(store)}`);
  if (!isRecord(store.unpegged) || !Array.isArray(store.unpegged.items)) {
    fail(`toDiskShape 入参缺 unpegged.items：${JSON.stringify(store.unpegged)}`);
  }
  const genericItems: readonly unknown[] = isRecord(store.tooGenericPool) && Array.isArray(store.tooGenericPool.items)
    ? (store.tooGenericPool.items as readonly unknown[])
    : [];  // 读旧库兼容：内存里的旧库可能没有这个字段（≡空池）

  const pegs: TopicStoreDiskPeg[] = store.pegs.map((node: TidyPegNode, index) => {
    if (!isRecord(node) || typeof node.peg !== 'string' || !Array.isArray(node.entries)) {
      fail(`toDiskShape 库的 pegs[${String(index)}] 形状不对：${JSON.stringify(node)}`);
    }
    return Object.freeze({
      peg: node.peg,
      topic: typeof node.topic === 'string' ? node.topic : '',
      entries: Object.freeze(node.entries.map((entry: TidyPegEntry, entryIndex) => {
        if (!isRecord(entry)) {
          fail(`toDiskShape 库的 pegs[${String(index)}].entries[${String(entryIndex)}] 须为对象`);
        }
        const ddl = writeDdlOf(entry.ddl, `pegs[${String(index)}].entries[${String(entryIndex)}].ddl`);
        return Object.freeze({
          segmentId: entry.segmentId,
          summary: entry.summary,
          sentences: Object.freeze([...entry.sentences]),
          at: entry.at,
          ties: entry.ties,
          // 〔R70〕DDL 缺席 ⇒ 磁盘上不带这个键（不写 `null`：缺席＝还没算过，null 会被读成「算过但没有」）。
          ...(ddl === undefined ? {} : { ddl }),
        });
      })),
    });
  });

  return Object.freeze({
    kind: TOPIC_STORE_KIND,
    version: TOPIC_STORE_VERSION,
    pegs: Object.freeze(pegs),
    unpegged: Object.freeze({
      items: Object.freeze(store.unpegged.items.map((item: TidyUnpeggedItem, index) => {
        if (!isRecord(item)) fail(`toDiskShape 库的 unpegged.items[${String(index)}] 须为对象`);
        const ddl = writeDdlOf(item.ddl, `unpegged.items[${String(index)}].ddl`);
        return Object.freeze({
          segmentId: item.segmentId,
          summary: item.summary,
          sentences: Object.freeze([...item.sentences]),
          at: item.at,
          ...(ddl === undefined ? {} : { ddl }),
        });
      })),
      expireAt: store.unpegged.expireAt,
    }),
    tooGenericPool: Object.freeze({
      items: Object.freeze(genericItems.map((item, index) => {
        if (!isRecord(item)) fail(`toDiskShape 库的 tooGenericPool.items[${String(index)}] 须为对象`);
        const generic = item as unknown as TidyGenericItem;
        return Object.freeze({
          segmentId: generic.segmentId,
          groupKey: generic.groupKey,
          summary: typeof generic.summary === 'string' ? generic.summary : '',
          sentences: Object.freeze(Array.isArray(generic.sentences) ? [...generic.sentences] : []),
          at: generic.at,
          expireAt: generic.expireAt,
          runs: Object.freeze((Array.isArray(generic.runs) ? generic.runs : []).map((run: TidyGenericRun) => Object.freeze({
            face: String(run.face),
            peg: String(run.peg),
            ties: Number(run.ties),
          }))),
        });
      })),
    }),
    core: writeCoreOf(store),
    creeds: writeCreedsOf(store),
    // 〔memory-v2·R2〕块链：库里有就逐项抄（已冻结对象，不改写）；没有 ⇒ 空数组（读旧写新）。
    blocks: Object.freeze(blocksOf(store)) as readonly MemoryBlock[],
    // 〔H330〕原始记录：库缺这个字段（内存里的旧库／旧调用点）⇒ 空数组；有 ⇒ 逐项抄（不排序、不去重）。
    rawRecords: Object.freeze(rawRecordsOf(store).map((record, recordIndex) => {
      if (!isRecord(record) || typeof record.segmentId !== 'string' || !Array.isArray(record.sentences)) {
        fail(`toDiskShape 库的 rawRecords[${String(recordIndex)}] 形状不对：${JSON.stringify(record)}`);
      }
      return Object.freeze({
        segmentId: record.segmentId,
        sentences: Object.freeze(record.sentences.map((sentence: TidyRawSentence, index) => {
          if (!isRecord(sentence)) fail(`toDiskShape 库的 rawRecords[${String(recordIndex)}].sentences[${String(index)}] 须为对象`);
          return Object.freeze({
            idx: sentence.idx,
            speaker: typeof sentence.speaker === 'string' ? sentence.speaker : '',
            text: sentence.text,
            t: sentence.t ?? null,
            at: sentence.at,
            referencedBy: Object.freeze([...sentence.referencedBy]),
          });
        })),
      });
    })),
  });
}

function requireText(value: unknown, path: string): string {
  if (typeof value !== 'string' || value === '') fail(`字段缺或非空串：${path}＝${JSON.stringify(value)}`);
  return value;
}

function allowEmptyText(value: unknown, path: string): string {
  if (typeof value !== 'string') fail(`字段缺或非字符串：${path}＝${JSON.stringify(value)}`);
  return value;
}

function requireTime(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`字段缺或非有限数：${path}＝${JSON.stringify(value)}`);
  return value;
}

function requireInteger(value: unknown, path: string, min: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min) {
    fail(`字段缺或非 ≥${String(min)} 的整数：${path}＝${JSON.stringify(value)}`);
  }
  return value;
}

/**
 * 〔R70〕写盘用的那一段 DDL：缺席 ⇒ `undefined`（磁盘上不带这个键）；有 ⇒ 逐项抄＋校验。
 * 字段顺序固定（expiresAt／ttlMs／tierId／tierLabel／why）：回读逐字比对靠它稳定。
 */
function writeDdlOf(raw: unknown, path: string): TopicStoreDiskEntryDdl | undefined {
  if (raw === undefined) return undefined;
  return readDdlOf(raw, path, 'toDiskShape');
}

/** 〔R70〕读一段 DDL（磁盘／内存同口径）：五个字段逐项校验，坏的一律抛（不补、不猜档位）。 */
function readDdlOf(raw: unknown, path: string, source: string): TopicStoreDiskEntryDdl | undefined {
  if (raw === undefined) return undefined;
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）＝${JSON.stringify(raw)}`);
  const ttlMs = requireInteger(raw.ttlMs, `${path}.ttlMs`, 1);
  const expiresAt = requireTime(raw.expiresAt, `${path}.expiresAt`);
  const tierId = requireText(raw.tierId, `${path}.tierId`);
  const tierLabel = requireText(raw.tierLabel, `${path}.tierLabel`);
  const why = requireText(raw.why, `${path}.why`);
  // 档位只有一套：tierId 必须是 forget-ddl.json:ladder 的四档之一（不认第五档、不认空串）。
  if (!(FORGET_DDL_TIER_ORDER as readonly string[]).includes(tierId)) {
    fail(`档位 id 不是已知四档（${FORGET_DDL_TIER_ORDER.join('｜')}）：${path}.tierId＝${JSON.stringify(tierId)}（${source}）`);
  }
  return Object.freeze({ expiresAt, ttlMs, tierId, tierLabel, why });
}

/** 〔R70〕内存库 → 磁盘形状用的那一段 DDL（与 `readDdlOf` 同一个形状常量）。 */
function entryDdlOfDisk(raw: TopicStoreDiskEntryDdl | undefined, path: string): TidyEntryDdl | undefined {
  const read = readDdlOf(raw, path, 'fromDiskShape');
  if (read === undefined) return undefined;
  return Object.freeze({
    expiresAt: read.expiresAt,
    ttlMs: read.ttlMs,
    tierId: read.tierId,
    tierLabel: read.tierLabel,
    why: read.why,
  });
}

function requireSeqs(value: unknown, path: string): readonly number[] {
  if (!Array.isArray(value)) fail(`字段缺或非数组：${path}＝${JSON.stringify(value)}`);
  const out: number[] = [];
  value.forEach((seq, index) => {
    if (typeof seq !== 'number' || !Number.isInteger(seq) || seq < 1) {
      fail(`句序号须为 ≥1 的整数：${path}[${String(index)}]＝${JSON.stringify(seq)}`);
    }
    out.push(seq);
  });
  return Object.freeze(out);
}

/** 太泛池条目（v2）的校验 + 冻结。`summary` 可空、`sentences` 可空（旧待定池迁移来的没有这些）。 */
function readGenericItem(raw: unknown, path: string, source: string): TidyGenericItem {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  if (!Array.isArray(raw.runs)) fail(`字段缺或非数组：${path}.runs（${source}）`);
  const at = requireTime(raw.at, `${path}.at`);
  const expireAt = requireTime(raw.expireAt, `${path}.expireAt`);
  if (expireAt <= at) {
    fail(`字段须晚于 ${path}.at（DDL 只能往后走）：at=${String(at)} expireAt=${String(expireAt)}（${source}）`);
  }
  const runs: TidyGenericRun[] = raw.runs.map((run, runIndex) => {
    const runPath = `${path}.runs[${String(runIndex)}]`;
    if (!isRecord(run)) fail(`字段须为对象：${runPath}（${source}）`);
    return Object.freeze({
      face: allowEmptyText(run.face, `${runPath}.face`),
      peg: allowEmptyText(run.peg, `${runPath}.peg`),
      ties: requireInteger(run.ties, `${runPath}.ties`, 0),
    });
  });
  return Object.freeze({
    segmentId: requireText(raw.segmentId, `${path}.segmentId`),
    groupKey: requireText(raw.groupKey, `${path}.groupKey`),
    summary: allowEmptyText(raw.summary, `${path}.summary`),
    sentences: requireSeqs(raw.sentences, `${path}.sentences`),
    at,
    expireAt,
    runs: Object.freeze(runs),
  });
}

/** 旧待定池条目（v1）⇒ 太泛池条目（读旧写新的迁移；不编造摘要、不保留 runId）。 */
function migratePendingItem(raw: unknown, path: string, source: string): TidyGenericItem {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  if (!Array.isArray(raw.runs)) fail(`字段缺或非数组：${path}.runs（${source}）`);
  const at = requireTime(raw.at, `${path}.at`);
  const runs: TidyGenericRun[] = raw.runs.map((run, runIndex) => {
    const runPath = `${path}.runs[${String(runIndex)}]`;
    if (!isRecord(run)) fail(`字段须为对象：${runPath}（${source}）`);
    return Object.freeze({
      face: allowEmptyText(run.face, `${runPath}.face`),
      peg: allowEmptyText(run.peg, `${runPath}.peg`),
      ties: requireInteger(run.ties, `${runPath}.ties`, 0),
    });
  });
  return Object.freeze({
    segmentId: requireText(raw.segmentId, `${path}.segmentId`),
    groupKey: requireText(raw.groupKey, `${path}.groupKey`),
    // 旧待定池没存摘要与句序号 ⇒ 空串／空数组（不编造）；票面照样留着供核查。
    summary: '',
    sentences: Object.freeze([] as number[]),
    at,
    expireAt: at + LEGACY_PENDING_TTL_MS,
    runs: Object.freeze(runs),
  });
}

/**
 * **磁盘形状 → 库**（纯函数；校验只抛不修）。
 * 〔memory-v2 覆盖版〕只认当前形状 `topic-store/v8`：旧 v7 及更旧的库**不读、不迁移**
 * （`docs/plan-memory-v2-override.md` §二），版本不符 ⇒ 抛并给恢复建议（不清空、不覆盖）。
 *
 * @param raw   已 `JSON.parse` 出来的值（本件不读盘）
 * @param pegIds `app/data/motifs.json` 里的桩 id 集合（36 个）——桩 id 不在里面 ⇒ 抛
 * @param source 出错时点名的来源（缺省 `app/runtime/topic-store.json`）
 */
export function fromDiskShape(
  raw: unknown,
  pegIds: ReadonlySet<string>,
  source: string = 'app/runtime/topic-store.json',
): TidyStoreWithCore {
  if (!isRecord(raw)) fail(`磁盘内容须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw.kind !== TOPIC_STORE_KIND) {
    fail(`kind 不符（${source} 的 kind＝${JSON.stringify(raw.kind)}，本代码只认 '${TOPIC_STORE_KIND}'）⇒ 这不是话题库文件；未清空、未覆盖。`);
  }
  const legacy = raw.version === LEGACY_PENDING_VERSION;
  const legacyShape = (TOPIC_STORE_LEGACY_VERSIONS as readonly unknown[]).includes(raw.version);
  if (raw.version !== TOPIC_STORE_VERSION && !legacyShape) fail(versionAdvice(raw.version, source));
  if (!pegIds || typeof pegIds.has !== 'function') fail('fromDiskShape 需传入 motifs.json 的桩 id 集合（pegIds）');
  if (!Array.isArray(raw.pegs)) fail(`字段缺或非数组：pegs（${source}）`);
  if (!isRecord(raw.unpegged)) fail(`字段缺或非对象：unpegged（${source}）`);
  if (!Array.isArray(raw.unpegged.items)) fail(`字段缺或非数组：unpegged.items（${source}）`);
  if (legacy) {
    // 读旧写新：v1 必须带 pendingPool；v2 里的 v1 字段（若有）忽略。
    if (!isRecord(raw.pendingPool)) fail(`字段缺或非对象：pendingPool（${source} 的 version=${String(raw.version)}，该版本必须带它）`);
    if (!Array.isArray(raw.pendingPool.items)) fail(`字段缺或非数组：pendingPool.items（${source}）`);
  } else if (!isRecord(raw.tooGenericPool)) {
    fail(`字段缺或非对象：tooGenericPool（${source}）`);
  } else if (!Array.isArray(raw.tooGenericPool.items)) {
    fail(`字段缺或非数组：tooGenericPool.items（${source}）`);
  }

  const pegs: TidyPegNode[] = raw.pegs.map((node, index) => {
    const path = `pegs[${String(index)}]`;
    if (!isRecord(node)) fail(`字段须为对象：${path}（${source}）`);
    const peg = requireText(node.peg, `${path}.peg`);
    if (!pegIds.has(peg)) {
      fail(`桩 id 不在 app/data/motifs.json：${path}.peg＝${JSON.stringify(peg)}`
        + `（桩表里没有这个 id ⇒ 库与桩表不同源。恢复建议：核对 motifs.json 版本；坏条目由人决定是改库还是改桩表，本模块不自动删除）`);
    }
    const topic = allowEmptyText(node.topic, `${path}.topic`);
    if (!Array.isArray(node.entries)) fail(`字段缺或非数组：${path}.entries（${source}）`);
    const entries: TidyPegEntry[] = node.entries.map((entry, entryIndex) => {
      const entryPath = `${path}.entries[${String(entryIndex)}]`;
      if (!isRecord(entry)) fail(`字段须为对象：${entryPath}（${source}）`);
      const ddl = entryDdlOfDisk(entry.ddl as TopicStoreDiskEntryDdl | undefined, `${entryPath}.ddl`);
      return Object.freeze({
        segmentId: requireText(entry.segmentId, `${entryPath}.segmentId`),
        // 〔memory-v2·R3〕**`summary` 允许空串**：§八-2 把它降级为「块标签」、不再进提示词，
        // 整理改口径后就不再产摘要（空串＝没有块标签，不是「数据坏了」）。空串照旧可读、可往返。
        summary: allowEmptyText(entry.summary, `${entryPath}.summary`),
        sentences: requireSeqs(entry.sentences, `${entryPath}.sentences`),
        at: requireTime(entry.at, `${entryPath}.at`),
        ties: requireInteger(entry.ties, `${entryPath}.ties`, 0),
        ...(ddl === undefined ? {} : { ddl }),
      });
    });
    return Object.freeze({ peg, topic, entries: Object.freeze(entries) });
  });

  const unpeggedItems: TidyUnpeggedItem[] = raw.unpegged.items.map((item, index) => {
    const path = `unpegged.items[${String(index)}]`;
    if (!isRecord(item)) fail(`字段须为对象：${path}（${source}）`);
    const ddl = entryDdlOfDisk(item.ddl as TopicStoreDiskEntryDdl | undefined, `${path}.ddl`);
    return Object.freeze({
      segmentId: requireText(item.segmentId, `${path}.segmentId`),
      // 〔memory-v2·R3〕同 entries：`summary` 允许空串（块标签；整理改口径后不再产摘要）。
      summary: allowEmptyText(item.summary, `${path}.summary`),
      sentences: requireSeqs(item.sentences, `${path}.sentences`),
      at: requireTime(item.at, `${path}.at`),
      ...(ddl === undefined ? {} : { ddl }),
    });
  });

  let genericItems: TidyGenericItem[];
  if (legacy) {
    const pendingItems = (raw.pendingPool as Record<string, unknown>).items as readonly unknown[];
    genericItems = pendingItems.map((item, index) => migratePendingItem(item, `pendingPool.items[${String(index)}]`, source));
  } else {
    const items: unknown = (raw.tooGenericPool as Record<string, unknown>).items;
    if (!Array.isArray(items)) fail(`字段缺或非数组：tooGenericPool.items（${source}）`);
    genericItems = (items as readonly unknown[]).map((item, index) => readGenericItem(item, `tooGenericPool.items[${String(index)}]`, source));
  }

  // 〔H316〕信念池：v4 起必须有（缺 ⇒ 抛）；v3／v2／v1 读入时自动补空池（没存过信念＝空池）。
  // 先读它，是因为〔H317〕核心集的 `creedIds` 要按信念池校验（每条必须 standing）。
  const creeds = (CREEDS_VERSIONS as readonly unknown[]).includes(raw.version)
    // 信念的桩按桩表（`motifs.json`，就是本函数的 `pegIds` 入参）校验，按库里的结点校验会把
    // 「条目已被遗忘清掉、信念还立着」这种正常情形误判成坏文件。
    ? readCreedPool(raw.creeds, source, pegIds)
    : emptyCreedPool();
  // 〔H314〕核心集：v3 起必须有（形状不符 ⇒ 抛，不静默补空）；v2／v1 迁移时自动补空集并重算 pegIds。
  // 〔H317〕`creedIds`：v5 起必须有（缺 ⇒ 抛）；v4／v3 读入时自动补空数组（那时核心集只记了撑住断言的条目）。
  const core = (CORE_VERSIONS as readonly unknown[]).includes(raw.version)
    ? readCoreOf(raw.core, pegs, creeds, 'core', source, raw.version === TOPIC_STORE_VERSION)
    : emptyCore();
  // 〔H330〕原始记录：v6 起必须带（形状不符 ⇒ 抛，不静默补空）；v5 及更旧的文件读入时补空数组
  // （那时还没有原始记录，「没有」＝空数组，不是编造）。
  const rawRecords = (RAW_RECORDS_VERSIONS as readonly unknown[]).includes(raw.version)
    ? readRawRecordsOf(raw.rawRecords, source, raw.version === TOPIC_STORE_VERSION)
    : Object.freeze([] as TidyRawRecord[]);
  // 〔memory-v2 覆盖版·§7〕块链：v8 起必须带（形状／链不符 ⇒ 抛，不静默补空）；旧版本已作废（不读）。
  const blocks = (BLOCKS_VERSIONS as readonly unknown[]).includes(raw.version)
    ? readBlocksOf(raw.blocks, source, raw.version === TOPIC_STORE_VERSION)
    : Object.freeze([] as MemoryBlock[]);

  return Object.freeze({
    pegs: Object.freeze(pegs),
    unpegged: Object.freeze({ items: Object.freeze(unpeggedItems), expireAt: requireTime(raw.unpegged.expireAt, 'unpegged.expireAt') }),
    tooGenericPool: Object.freeze({ items: Object.freeze(genericItems) }),
    core,
    creeds,
    rawRecords,
    blocks,
  });
}

/** 磁盘上带 `blocks` 的版本（v8 起；旧数据作废后只剩当前版本）。 */
const BLOCKS_VERSIONS = Object.freeze([TOPIC_STORE_VERSION] as const);

/** 库里的块链（缺 ⇒ 空数组；不改写、不排序）。 */
export function blocksOf(store: { readonly blocks?: readonly MemoryBlock[] }): readonly MemoryBlock[] {
  const blocks = store.blocks;
  if (blocks === undefined) return Object.freeze([] as MemoryBlock[]);
  if (!Array.isArray(blocks)) fail(`库的 blocks 须为数组：${JSON.stringify(blocks)}`);
  return Object.freeze([...blocks]) as readonly MemoryBlock[];
}

/**
 * 读磁盘上的块链（〔memory-v2 覆盖版·§8「打包：同段输入行进同一块；块链断则抛」〕）：
 * 逐项做**形状 v8 + 链**校验，**断链／被改过 ⇒ 抛**（这是链存在的意义；不静默放行）。
 * 形状（§1 逐字）：`id/level/seg/entries[{ref,at,text,tokens,level}]/prevHash/hash/mergedFrom[]`；
 * 旧 v7 形状（`seg/types/entries[{ref,peg,score,tokens}]`）**作废**：缺 `id/level/mergedFrom` ⇒ 抛。
 * `requireField`：v8 必须带 `blocks`（旧版本已作废，不再有「更旧文件补空」这条路）。
 */
function readBlocksOf(raw: unknown, source: string, requireField: boolean): readonly MemoryBlock[] {
  if (raw === undefined) {
    if (requireField) fail(`字段缺：blocks（${source} 的 version 是当前形状 v8，必须带块链）`);
    return Object.freeze([] as MemoryBlock[]);
  }
  if (!Array.isArray(raw)) fail(`字段须为数组：blocks（${source}）`);
  const blocks = raw.map((item, index) => {
    const path = `blocks[${String(index)}]`;
    if (!isRecord(item)) fail(`字段须为对象：${path}（${source}）`);
    if (typeof item.id !== 'string' || item.id === '') fail(`字段缺或为空串：${path}.id（块 v8 带 id；${source}）`);
    if (typeof item.seg !== 'string') fail(`字段缺：${path}.seg 须为字符串（${source}）`);
    if (typeof item.prevHash !== 'string') fail(`字段缺：${path}.prevHash 须为字符串（${source}）`);
    if (typeof item.hash !== 'string') fail(`字段缺：${path}.hash 须为字符串（${source}）`);
    if (item.level === undefined) {
      fail(`字段缺：${path}.level（块 v8 必须有 level＝时段／天／周／月／年；旧 v7 形状已作废）（${source}）`);
    }
    if (!Array.isArray(item.mergedFrom)) {
      fail(`字段缺或非数组：${path}.mergedFrom（块 v8 必须带 mergedFrom；非合并块＝空数组）（${source}）`);
    }
    if (!Array.isArray(item.entries)) fail(`字段须为数组：${path}.entries（${source}）`);
    return item as unknown as MemoryBlock;
  });
  const reading = verifyChain(blocks);
  if (!reading.ok) {
    fail(`块链校验不通过（${source}）：${reading.red.join('；')}`
      + ' ⇒ 按 §3「追加即不可改」不静默放行。恢复建议：从 topic-store 的备份取回该文件，或由人确认后人工修复那一块。');
  }
  return Object.freeze(blocks) as readonly MemoryBlock[];
}

/** 磁盘上带 `rawRecords` 的版本（v6 起；v8 也带；旧数据作废后只剩当前版本）。 */
const RAW_RECORDS_VERSIONS = Object.freeze([TOPIC_STORE_VERSION] as const);

/**
 * 读磁盘上的原始记录（〔H330〕）：逐项校验，不补、不猜。
 * `requireField`：当前形状（v6）必须带 `rawRecords`；更旧文件由调用方补空数组。
 */
function readRawRecordsOf(raw: unknown, source: string, requireField: boolean): readonly TidyRawRecord[] {
  if (raw === undefined) {
    if (requireField) fail(`字段缺：rawRecords（${source} 的 version 是当前形状，必须带原始记录；旧 v5 文件才自动补空）`);
    return Object.freeze([] as TidyRawRecord[]);
  }
  if (!Array.isArray(raw)) fail(`字段须为数组：rawRecords（${source}）`);
  const records: TidyRawRecord[] = [];
  const seenSegments = new Set<string>();
  raw.forEach((record, recordIndex) => {
    const path = `rawRecords[${String(recordIndex)}]`;
    if (!isRecord(record)) fail(`字段须为对象：${path}（${source}）`);
    const segmentId = requireText(record.segmentId, `${path}.segmentId`);
    if (seenSegments.has(segmentId)) fail(`同一段的原始记录出现两次：${path}.segmentId=${JSON.stringify(segmentId)}（${source}）`);
    seenSegments.add(segmentId);
    if (!Array.isArray(record.sentences)) fail(`字段缺或非数组：${path}.sentences（${source}）`);
    const sentences: TidyRawSentence[] = record.sentences.map((sentence, index) => {
      const sentencePath = `${path}.sentences[${String(index)}]`;
      if (!isRecord(sentence)) fail(`字段须为对象：${sentencePath}（${source}）`);
      const referencedBy = sentence.referencedBy;
      if (!Array.isArray(referencedBy)) fail(`字段缺或非数组：${sentencePath}.referencedBy（${source}）`);
      const ids: string[] = [];
      referencedBy.forEach((id, idIndex) => {
        const value = requireText(id, `${sentencePath}.referencedBy[${String(idIndex)}]`);
        if (ids.includes(value)) fail(`同一句被同一摘要引用两次：${sentencePath}.referencedBy＝${JSON.stringify(value)}（${source}）`);
        ids.push(value);
      });
      const t = sentence.t;
      if (t !== null && (typeof t !== 'number' || !Number.isFinite(t))) {
        fail(`字段须为有限数或 null：${sentencePath}.t＝${JSON.stringify(t)}（${source}）`);
      }
      return Object.freeze({
        idx: requireInteger(sentence.idx, `${sentencePath}.idx`, 1),
        speaker: allowEmptyText(sentence.speaker, `${sentencePath}.speaker`),
        text: requireText(sentence.text, `${sentencePath}.text`),
        t: t as number | null,
        at: requireTime(sentence.at, `${sentencePath}.at`),
        referencedBy: Object.freeze(ids),
      });
    });
    records.push(Object.freeze({ segmentId, sentences: Object.freeze(sentences) }));
  });
  return Object.freeze(records);
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔H314〕核心记忆集合：条目身份 · 校验 · setCore（全纯函数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 一条桩上 entry 的**身份键**：`segmentId#句序号`（如 `A#1#3,4`）。
 *
 * 库里的 entry 没有 `id` 字段（`TidyPegEntry` 与 `app/data/topic-store-schema.json` 同形，本单不改那个形状），
 * 所以核心集用这个派生键指条目：同一段里同一群句子的条目唯一（句序号在同一段里不重叠），
 * 与「第几条」这种会随追加而漂的序号无关。
 * 〔H324〕公式本体在 `topic-agent.ts:tidyEntryIdentityOf`（落库去重与这里必须同一个键）；
 * 本函数只负责**校验并点名到字段**，再把公式交给它。
 */
export function entryIdOf(
  peg: string,
  entry: { readonly segmentId: string; readonly sentences: readonly number[] },
): string {
  if (typeof peg !== 'string' || peg === '') fail(`entryIdOf.peg 须为非空串：${JSON.stringify(peg)}`);
  if (!isRecord(entry)) fail(`entryIdOf.entry 须为对象：${JSON.stringify(entry)}`);
  if (!Array.isArray(entry.sentences)) fail(`entryIdOf.entry.sentences 须为数组：${JSON.stringify(entry.sentences)}`);
  const segmentId = requireText(entry.segmentId, 'entryIdOf.entry.segmentId');
  const seqs = requireSeqs(entry.sentences, `entryIdOf(${peg}, ${segmentId}).sentences`);
  return tidyEntryIdentityOf({ segmentId, sentences: seqs });
}

/** 空核心集（旧库迁移的落点：没有核心＝空集，不是编造一条核心）。 */
export function emptyCore(): TopicStoreCore {
  return Object.freeze({
    creedIds: Object.freeze([] as string[]),
    entryIds: Object.freeze([] as string[]),
    pegIds: Object.freeze([] as string[]),
    updatedAt: 0,
  });
}

/** 条目身份 → 所在桩（同一身份对上两条条目 ⇒ 抛：身份键不唯一时不猜）。 */
function entryPegIndex(pegs: readonly TidyPegNode[], source: string): ReadonlyMap<string, string> {
  const index = new Map<string, string>();
  pegs.forEach((node, pegIndex) => {
    if (!isRecord(node) || typeof node.peg !== 'string' || !Array.isArray(node.entries)) {
      fail(`库的 pegs[${String(pegIndex)}] 形状不对（${source}）`);
    }
    node.entries.forEach((entry, entryIndex) => {
      if (!isRecord(entry)) fail(`库的 pegs[${String(pegIndex)}].entries[${String(entryIndex)}] 须为对象（${source}）`);
      const id = entryIdOf(node.peg, entry as unknown as TidyPegEntry);
      const seen = index.get(id);
      if (seen !== undefined) {
        fail(`同一条目身份对上两条条目：${JSON.stringify(id)}（${seen} 与 ${node.peg}，${source}）——核心集不猜是哪条`);
      }
      index.set(id, node.peg);
    });
  });
  return index;
}

/** 由 entryIds 派生 pegIds（顺序＝entryIds 顺序，去重；不独立存两份真相）。 */
function derivePegIds(
  entryIds: readonly string[],
  pegs: readonly TidyPegNode[],
  path: string,
  source: string,
): readonly string[] {
  const index = entryPegIndex(pegs, source);
  const pegIds: string[] = [];
  entryIds.forEach((entryId, position) => {
    const peg = index.get(entryId);
    if (peg === undefined) {
      fail(`核心集引用的条目不在库的桩 entries 里：${path}[${String(position)}]＝${JSON.stringify(entryId)}（${source}）`
        + '——不补、不猜；要么改核心集，要么先确认那条条目确实还在库里');
    }
    if (!pegIds.includes(peg)) pegIds.push(peg);
  });
  return Object.freeze(pegIds);
}

/**
 * entryIds 的形状校验：数组、非空串、不重复。返回冻结副本。
 *
 * 〔R61b〕**条数上限取消**：`entryIds` 是核心信念支撑条目的派生读数（`core.entryIds` 由
 * `creed-face.ts:electCoresByFace` 从胜出信念的 `supports` 并集算出），核心信念可以有 12 条、
 * 每条 ≥5 条支撑，按 5 条卡它只会把合法状态判成坏数据。容量口径归「按面 12 槽」（见 `TOPIC_STORE_CORE_MAX`）。
 */
function readCoreEntryIds(raw: unknown, path: string, source: string): readonly string[] {
  if (!Array.isArray(raw)) fail(`字段缺或非数组：${path}（${source}）`);
  const ids: string[] = [];
  raw.forEach((value, index) => {
    const id = requireText(value, `${path}[${String(index)}]`);
    if (ids.includes(id)) fail(`核心集条目重复：${path}[${String(index)}]＝${JSON.stringify(id)}（同一 id 会出现两条真相，${source}）`);
    ids.push(id);
  });
  return Object.freeze(ids);
}

/**
 * 〔H317〕核心集的信念本体校验：数组、≤12（〔R61b〕按面 12 槽，不再按 5）、非空串、不重复，
 * 且**每条都必须是信念池里 status='standing' 的那条**。
 * 非 standing（challenged／retired／superseded）⇒ 抛：核心是「被事实顶住够久的那句断言」，带反例的信念还不是核心。
 */
function readCoreCreedIds(
  raw: unknown,
  creeds: CreedPool,
  path: string,
  source: string,
): readonly string[] {
  if (!Array.isArray(raw)) fail(`字段缺或非数组：${path}（${source}）`);
  if (raw.length > TOPIC_STORE_CORE_MAX) {
    fail(`核心集超上限：${path}.length＝${String(raw.length)} > ${String(TOPIC_STORE_CORE_MAX)}（${source}）`
      + '——超了报错，不静默截断；请先删掉不需要的核心信念');
  }
  const ids: string[] = [];
  raw.forEach((value, index) => {
    const id = requireText(value, `${path}[${String(index)}]`);
    if (ids.includes(id)) fail(`核心信念重复：${path}[${String(index)}]＝${JSON.stringify(id)}（同一 id 会出现两条真相，${source}）`);
    const found = creeds.items.find((item) => item.id === id);
    if (found === undefined) {
      fail(`核心集引用的信念不在 creed 池里：${path}[${String(index)}]＝${JSON.stringify(id)}（${source}）`
        + '——不补、不猜；要么改核心集，要么先确认那条信念确实还立着');
    }
    if (found.status !== 'standing') {
      fail(`核心集引用的信念状态是 ${found.status}（须为 standing）：${path}[${String(index)}]＝${JSON.stringify(id)}（${source}）`
        + '——核心＝被事实顶住够久的那句断言；带反例／已作废的信念进不了核心集');
    }
    ids.push(id);
  });
  return Object.freeze(ids);
}

/**
 * 读一个已序列化的核心集（磁盘 / 内存同口径）：字段校验 ＋ 派生 pegIds 并比对。
 * `requireCreedIds`：当前形状（v5）必须带 `creedIds`；v4／v3 旧文件读入时补空数组。
 */
function readCoreOf(
  raw: unknown,
  pegs: readonly TidyPegNode[],
  creeds: CreedPool,
  path: string,
  source: string,
  requireCreedIds: boolean,
): TopicStoreCore {
  if (raw === undefined) fail(`字段缺：${path}（${source} 的 version 是当前形状，必须带核心集）`);
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  if (!Array.isArray(raw.pegIds)) fail(`字段缺或非数组：${path}.pegIds（${source}）`);
  if (requireCreedIds && raw.creedIds === undefined) {
    fail(`字段缺：${path}.creedIds（${source} 的 version 是当前形状，必须带信念本体；旧 v4 文件才自动补空）`);
  }
  const creedIds = raw.creedIds === undefined ? Object.freeze([] as string[]) : readCoreCreedIds(raw.creedIds, creeds, `${path}.creedIds`, source);
  const entryIds = readCoreEntryIds(raw.entryIds, `${path}.entryIds`, source);
  const updatedAt = requireTime(raw.updatedAt, `${path}.updatedAt`);
  const derived = derivePegIds(entryIds, pegs, `${path}.entryIds`, source);
  const storedPegIds: string[] = [];
  raw.pegIds.forEach((value, index) => {
    storedPegIds.push(requireText(value, `${path}.pegIds[${String(index)}]`));
  });
  if (JSON.stringify(storedPegIds) !== JSON.stringify([...derived])) {
    fail(`核心集的 pegIds 与 entryIds 派生值不一致：${path}.pegIds＝${JSON.stringify(storedPegIds)}`
      + `，按 entryIds 应为 ${JSON.stringify([...derived])}（${source}）`
      + '——pegIds 不独立存两份真相；派生值不同说明文件被改过或换了桩表，本模块不猜以谁为准');
  }
  return Object.freeze({ creedIds, entryIds, pegIds: derived, updatedAt });
}

/** 库里的核心集（内存库可能没有这个字段 ⇒ 空集：读旧库兼容；有 ⇒ 校验后返回）。 */
export function coreOf(store: unknown, source: string = 'store'): TopicStoreCore {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`coreOf 入参须为库（含 pegs）：${JSON.stringify(store)}`);
  if (store.core === undefined) return emptyCore();
  const creeds = store.creeds === undefined ? emptyCreedPool() : readCreedPool(store.creeds, `${source}.creeds`);
  return readCoreOf(store.core, store.pegs as readonly TidyPegNode[], creeds, 'core', source, true);
}

/**
 * 写盘用的核心集：库缺 `core` ⇒ 空集（整理链目前不保留该字段，见文件头「未接线」）；
 * 有 ⇒ 按读盘同口径校验后逐项抄（坏核心集不静默修，抛）。
 */
function writeCoreOf(store: TidyStore | unknown): TopicStoreDiskCore {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`toDiskShape 库的 pegs 须为数组：${JSON.stringify(store)}`);
  const creeds = writeCreedsOf(store);
  const core = store.core === undefined
    ? emptyCore()
    : readCoreOf(store.core, store.pegs as readonly TidyPegNode[], creeds, 'core', 'toDiskShape', true);
  return Object.freeze({
    creedIds: Object.freeze([...core.creedIds]),
    entryIds: Object.freeze([...core.entryIds]),
    pegIds: Object.freeze([...core.pegIds]),
    updatedAt: core.updatedAt,
  });
}

/**
 * 写盘用的信念池：库缺 `creeds` ⇒ 空池（内存里的旧库没有这个字段，见文件头「未接线」同款处置）；
 * 有 ⇒ 按 `creed-store.ts:writeCreedPool` 逐项抄（坏池不静默修，抛）。
 */
function writeCreedsOf(store: TidyStore | unknown): CreedPool {
  if (!isRecord(store)) fail(`toDiskShape 入参须为对象：${JSON.stringify(store)}`);
  if (store.creeds === undefined) return emptyCreedPool();
  return writeCreedPool(readCreedPool(store.creeds, 'toDiskShape.creeds'));
}

/** `setCore` 的读数（`store` 是新库，入参不动）。 */
export interface SetCoreReading {
  readonly store: TidyStoreWithCore;
  readonly core: TopicStoreCore;
}

/**
 * **设核心集**（纯函数）：`entryIds` 手工／模型指定，`creedIds` 由升核心的读数给，`now` 由调用方给。
 *
 * 五条纪律（任一条不满足 ⇒ 抛，不静默改）：
 * 1. `entryIds` 里的每个 id 必须能对上 store 桩 entries 里的条目（`entryIdOf` 派生键），否则点名到下标；
 * 2. `pegIds` 由 `entryIds` 派生（不独立存两份真相，调用方不给）；
 * 3. 上限 `TOPIC_STORE_CORE_MAX`＝12（〔R61b〕按面 12 槽）：`creedIds` 超 12 条报错，**不静默截断**；重复 id 同样报错；
 *    `entryIds` 不再设固定条数上限（它是核心信念支撑条目的派生读数，见 `readCoreEntryIds`）；
 * 4. 〔H317〕`creedIds` 每条必须是 store 的信念池里 status='standing' 的那条（非 standing／查无此条 ⇒ 抛）；
 * 5. `now` 必须是有限数（本件不读时钟）。
 * 不传 `creedIds` ⇒ 空数组（H314 起的旧调用只设条目，等价于「这次没有信念入核心」）。
 */
export function setCore(
  store: TidyStore | TidyStoreWithCore,
  entryIds: readonly string[],
  now: number,
  options: { readonly creedIds?: readonly string[]; readonly source?: string } = {},
): TidyStoreWithCore {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`setCore 的 store 须为库（含 pegs）：${JSON.stringify(store)}`);
  const source = options.source ?? 'setCore';
  const updatedAt = requireTime(now, 'setCore.now');
  const ids = readCoreEntryIds(entryIds, 'setCore.entryIds', source);
  const pegs = store.pegs as readonly TidyPegNode[];
  // 〔H317〕信念本体：不给就空数组（兼容 H314 起的旧调用：只有条目入集）；给了就逐条按信念池校验。
  const creeds = store.creeds === undefined ? emptyCreedPool() : readCreedPool(store.creeds, `${source}.creeds`);
  const creedIds = options.creedIds === undefined
    ? Object.freeze([] as string[])
    : readCoreCreedIds(options.creedIds, creeds, 'setCore.creedIds', source);
  const core = Object.freeze({
    creedIds,
    entryIds: ids,
    pegIds: derivePegIds(ids, pegs, 'setCore.entryIds', source),
    updatedAt,
  });
  return Object.freeze({ ...store, core }) as TidyStoreWithCore;
}

/**
 * **设信念池**（纯函数〔H316〕）：先按 `creed-store.ts:readCreedPool` 校验（桩 id 对桩表、一桩最多一条未作废、
 * id 不重复、支撑与反例不交叉），再整段写进库；`core` 原样保留（两个段互不覆盖）。
 *
 * @throws 池形状不对／桩 id 不在 `motifs.json`／同桩两条未作废 ⇒ 抛并点名（不静默丢弃坏的信念）
 */
export function setCreeds(
  store: TidyStore | TidyStoreWithCore | TidyStoreWithCreeds,
  creeds: unknown,
  now: number,
  options: { readonly source?: string; readonly pegIds?: ReadonlySet<string> } = {},
): TidyStoreWithCreeds {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`setCreeds 的 store 须为库（含 pegs）：${JSON.stringify(store)}`);
  requireTime(now, 'setCreeds.now');
  const source = options.source ?? 'setCreeds';
  // 桩的合法性按调用方给的桩表判（`motifs.json` 的 id 集合）；不给就只校验形状。
  const pool = readCreedPool(creeds, source, options.pegIds);
  // 核心集的 creedIds 按**这次写进去的池**校验（换池时核心里引用的信念也必须仍立着）。
  const core = store.core === undefined
    ? emptyCore()
    : readCoreOf(store.core, store.pegs as readonly TidyPegNode[], pool, 'core', source, true);
  return Object.freeze({ ...store, core, creeds: Object.freeze({ ...pool, updatedAt: now }) }) as TidyStoreWithCreeds;
}
