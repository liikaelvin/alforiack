/**
 * adapters/topic-store-file.ts —— 〔H311〕**话题库落盘（读写都只在本层）**
 *
 * ## 为什么有本件
 * 调查（`_tmp/h311/persistence-audit.md`）钉死的事实：tidy 库（桩结点 ＋ 未成条池 ＋ 待定池）
 * 原先**全树只在 `core/memory/daypart-close-tidy.ts:tidyDaypartSegments` 的局部变量／返回值里存活**，
 * 没有任何 `writeFile`／`saveStore`／`app/runtime/*.json` 落点 ⇒ 进程重启即丢。
 * 本件只做**三件事**，形状与校验一律走 `core/memory/topic-store.ts`（纯函数，零 I/O）：
 * ```
 * readTopicStore()   ：读盘 → fromDiskShape（文件不存在 ⇒ 空库；坏文件 ⇒ 抛，不清空）
 * writeTopicStore()  ：toDiskShape → 原子写（.tmp → rename → 回读逐字校验）
 * tidyDaypartPersistingStore() ：一次整理一次写（整理前读一次、整理成功后落盘一次）
 * ```
 *
 * ## 纪律
 * - **核心零 I/O**：`core/memory/topic-store.ts` 不 import `node:fs`；磁盘读写只在本件。
 * - **一次整理一次写**：`tidyDaypartPersistingStore` 只在 `tidyDaypartSegments` 正常返回后写**一次**，不逐条写。
 * - **坏文件不静默清空**：`readTopicStore` 抛（版本不符／字段缺／桩 id 不在 motifs.json 三种都抛），
 *   抛之前**不写盘**；原文件原样留着，恢复建议写在异常消息里。
 * - **路径进数据件**：`app/data/topic-store-file.json` 的 `file`／`storeVersion`（可配）；
 *   自跑／门禁传 `storeFile` 指到 `_tmp/**` 就不会碰真实运行态。
 *
 * ## 谁调它（〔H313〕已接线）
 * 既有产品路径里**没有** `tidyDaypartSegments` / `shouldTidyAtDaypartEnd` 的调用点（时段收尾整理未接进
 * `/turn`／结算链）。〔H313〕补上唯一一处接线：`closeDaypartAndPersist`——**先用 H277 的判定门控
 * `tidyDaypartSegments`**，判定 `true` 才走「先 expire ⇒ 再整理 ⇒ 再落盘」，判定 `false` 则**碰都不碰库
 * 文件**、把该时段片段留成 `pendingFragments`。端到端读数见 `_tmp/h313/e2e.md`／`node app/scripts/h313-e2e-chain.mjs`。
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cwd } from 'node:process';
import { readJsonFile, writeJsonAtomic } from '../core/cache/atomic.js';
import { shouldTidyAtDaypartEnd, tidyDaypartSegments } from '../core/memory/daypart-close-tidy.js';
import type {
  PendingFragment,
  ShouldTidyReading,
  TidyDaypartSegmentsRequest,
  TidyDaypartSegmentsResult,
} from '../core/memory/daypart-close-tidy.js';
import { emptyTidyStore, loadTidyPegTable, rawRecordsOf } from '../core/memory/topic-agent.js';
import type { TidyPegTable, TidyStore } from '../core/memory/topic-agent.js';
// 〔memory-v2·R5-part2〕次元重要度＝现成的词元档位（`token-significance` 的档表）取最高一档；分词用既有分词器。
import { extractTokens } from '../core/memory/token-index.js';
import { SALIENCE_TIERS, tierOf } from '../core/memory/token-significance.js';
import { productSalienceWithKeyframes } from './salience-product.js';
// 〔memory-v2·R2／R5-part2〕块链 ＋ 打分：整理落桩之后，为这个时段落一块（条目带 score）。
import { appendBlock } from '../core/memory/blockchain.js';
import { componentsOf, loadScoreWeights, scoreOf, SCORE_WEIGHTS_FILE } from '../core/memory/memory-score.js';
import { entryIdOf } from '../core/memory/topic-store.js';
import { daypartKeyOf } from '../core/subconscious/daypart.js';
// 〔R70〕条目级遗忘 DDL：算（落桩完成时）＋ 扫（整理链末尾）。纯函数在 core，取料口／写口在本层。
import { assignEntryDdl, sweepExpiredEntries } from '../core/memory/entry-ddl.js';
import type { AssignEntryDdlReading, SweepExpiredEntriesReading } from '../core/memory/entry-ddl.js';
import { loadForgetDdlTable } from '../core/memory/forget-ddl.js';
import { fromDiskShape, toDiskShape, TOPIC_STORE_KIND, TOPIC_STORE_VERSION } from '../core/memory/topic-store.js';
import { coreOf, setCore, setCreeds } from '../core/memory/topic-store.js';
import type { TopicStoreCore } from '../core/memory/topic-store.js';
import { demoteCore } from '../core/memory/creed-demote.js';
import type { DemotedItem, DemoteParams } from '../core/memory/creed-demote.js';
import { emptyCreedPool, promoteCore } from '../core/memory/creed-store.js';
import type { CreedPool, CreedRecord, PromoteParams, PromoteReading } from '../core/memory/creed-store.js';
import { buildFaceTable } from '../core/memory/creed-face.js';
import type { FaceTable } from '../core/memory/creed-face.js';
import { loadCreedConfig, type CreedConfig } from './creed-config.js';

/** 路径与版本的数据件（可配；本件不自定位）。 */
export const TOPIC_STORE_FILE_CONFIG = 'app/data/topic-store-file.json';

/** 缺省落点（数据件缺失时的兜底字面量；与数据件逐字相同，由 `app/scripts/h311-topic-store-check.mjs` 比对）。 */
export const TOPIC_STORE_FILE = 'app/runtime/topic-store.json';

/** 数据件里的配置（读了就按它走）。 */
export interface TopicStoreFileConfig {
  readonly kind: string;
  readonly version: number;
  readonly file: string;
  readonly storeVersion: string;
}

/** 读路径配置（缺文件／字段不对一律抛；**不**猜路径）。 */
export function loadTopicStoreFileConfig(file: string = TOPIC_STORE_FILE_CONFIG): TopicStoreFileConfig {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`[topic-store] 配置件须为对象（${file}）：${JSON.stringify(raw)}`);
  }
  if (raw.kind !== 'topic-store-file') throw new Error(`[topic-store] 配置件 kind 不符（${file}）：${JSON.stringify(raw.kind)}`);
  if (typeof raw.file !== 'string' || raw.file === '') throw new Error(`[topic-store] 配置件缺 file（${file}）`);
  if (raw.storeVersion !== TOPIC_STORE_VERSION) {
    throw new Error(`[topic-store] 配置件 storeVersion=${JSON.stringify(raw.storeVersion)} 与代码里的 '${TOPIC_STORE_VERSION}' 不符（${file}）`
      + ' ⇒ 未读写任何库文件；请同步 app/data/topic-store-file.json 与 core/memory/topic-store.ts:TOPIC_STORE_VERSION。');
  }
  return Object.freeze({
    kind: 'topic-store-file',
    version: Number(raw.version),
    file: raw.file,
    storeVersion: TOPIC_STORE_VERSION,
  });
}

/** 一次读盘的读数（`exists:false` ⇒ 空库，不是错误）。 */
export interface TopicStoreRead {
  readonly file: string;
  readonly exists: boolean;
  readonly chars: number;
  readonly store: TidyStore;
}

/**
 * **读库**：文件不存在 ⇒ 空库（`exists:false`）；文件存在 ⇒ 按磁盘形状校验后还原。
 * 坏文件（版本／字段／桩 id）⇒ 抛，异常消息带恢复建议；**本函数不写盘**（不会把库清空）。
 */
export function readTopicStore(
  file: string = TOPIC_STORE_FILE,
  table: TidyPegTable = loadTidyPegTable(),
): TopicStoreRead {
  const raw = readJsonFile(file);
  if (raw === null) {
    return Object.freeze({ file, exists: false, chars: 0, store: emptyTidyStore() });
  }
  const pegIds = new Set(table.pegs.map((peg) => peg.id));
  const store = fromDiskShape(raw, pegIds, file);
  const chars = readFileSync(file, 'utf8').length;
  return Object.freeze({ file, exists: true, chars, store });
}

/** 一次落盘的读数（`verified`＝写后回读逐字相同；条目数是给人看的现状读数）。 */
export interface TopicStoreWrite {
  readonly file: string;
  readonly chars: number;
  readonly verified: boolean;
  readonly version: string;
  readonly kind: string;
  readonly pegs: number;
  readonly entries: number;
  readonly unpegged: number;
  /** 〔H312〕太泛池条数（旧读数里的 `pending` 已改名：待定池不存在了）。 */
  readonly tooGeneric: number;
  /** 〔H330〕原始记录：几段、几句（`referenced`＝被至少一条摘要引用的句数）。 */
  readonly rawSegments: number;
  readonly rawSentences: number;
  readonly rawReferenced: number;
}

/** **写库**：`toDiskShape` → 原子写（`.tmp` → `rename` → 回读逐字校验）。只在整理成功后由本层调一次。 */
export function writeTopicStore(file: string = TOPIC_STORE_FILE, store: TidyStore): TopicStoreWrite {
  const disk = toDiskShape(store);
  const written = writeJsonAtomic(file, disk);
  return Object.freeze({
    file,
    chars: written.chars,
    verified: written.verified,
    version: disk.version,
    kind: disk.kind,
    pegs: disk.pegs.length,
    entries: disk.pegs.reduce((sum, node) => sum + node.entries.length, 0),
    unpegged: disk.unpegged.items.length,
    tooGeneric: disk.tooGenericPool.items.length,
    rawSegments: disk.rawRecords.length,
    rawSentences: disk.rawRecords.reduce((sum, record) => sum + record.sentences.length, 0),
    rawReferenced: disk.rawRecords.reduce(
      (sum, record) => sum + record.sentences.filter((sentence) => sentence.referencedBy.length > 0).length,
      0,
    ),
  });
}

/** `tidyDaypartPersistingStore` 的入参：整理链入参 ＋ 可覆盖的落点（`store` 显式给了就不读盘）。 */
export interface PersistedTidyRequest extends TidyDaypartSegmentsRequest {
  /** 落点（缺省＝数据件的 `file`）。自跑／门禁指到 `_tmp/**`。 */
  readonly storeFile?: string;
  /** 显式库（给了就不读盘；用于回退与自检）。 */
  readonly store?: TidyStore;
}

/** `tidyDaypartPersistingStore` 的读数：整理读数 ＋ 落盘读数 ＋ 回读一致性。 */
export interface PersistedTidyReading {
  readonly result: TidyDaypartSegmentsResult;
  readonly store: TidyStore;
  readonly file: string;
  /** 整理前读盘的结果（`exists:false` ⇒ 空库起手；`chars` 是读到的原文件字节数）。 */
  readonly read: { readonly exists: boolean; readonly chars: number };
  /** 落盘读数（`verified`＝写后回读逐字相同）。 */
  readonly write: TopicStoreWrite;
  /** 落盘后**另起一次读盘**再 `fromDiskShape`：与写进去的库是否是同一个磁盘形状（逐字节比 `toDiskShape` 的产物）。 */
  readonly readBackEquals: boolean;
  /** 整理失败（`tidyDaypartSegments` 抛）时为 false ⇒ 不写盘、原文件保持原样。 */
  readonly persisted: boolean;
  /** 落盘后回读到的库（〔H318〕核心维护读它，**不再另读一次盘**）。 */
  readonly readBack: TidyStore;
  /** 〔R70〕落桩完成时算的条目 DDL（补算条数／逐条读数；已有 DDL 的条目不动）。 */
  readonly ddl: AssignEntryDdlReading;
}

/**
 * 〔H318〕**整理链返回值不带 `core`／`creeds`**（`tidyDaypartSegments` 重建的库只有四个池；H311/H314 登记过的缺口）。
 * 落盘前把**读盘时读到的**两段原样接回：否则「整理一次」＝把核心集与信念池写成空，
 * 调度链尾的 `promoteCore`／`demoteCore` 就永远看到空库（「核心也会掉」成了摆设）。
 * 条目只追加不删除（整理只改桩／两池），所以 `core.entryIds` 接回后仍能对上库里的条目。
 * 〔H330〕`rawRecords` 由整理链自己维护（入库／打标记），这里**只在整理链没带时**才接回旧值——
 * 不接回会把这一次入库的原始记录整段丢掉。
 */
export function carryCoreAndCreeds(next: TidyStore, previous: TidyStore): TidyStore {
  const carried: Record<string, unknown> = { ...next };
  const before = previous as unknown as Record<string, unknown>;
  if (before.core !== undefined) carried.core = before.core;
  if (before.creeds !== undefined) carried.creeds = before.creeds;
  if (carried.rawRecords === undefined && before.rawRecords !== undefined) carried.rawRecords = before.rawRecords;
  return Object.freeze(carried) as unknown as TidyStore;
}

/**
 * **时段收尾整理 ＋ 落盘一次**（本层是唯一 I/O 点）：
 * ```
 * ① 整理前读一次盘（文件不存在 ⇒ 空库；坏文件 ⇒ 抛，不写盘）
 * ② tidyDaypartSegments(store)（core，纯内存，返回新库）
 * ③ 〔R70〕**落桩完成时算 DDL**：`entry-ddl.ts:assignEntryDdl` 给每条还没算过的条目
 *    （桩条目 ＋ 未成条池条目）算 `expiresAt = 落桩时刻 + ttl` 并落进条目；已有 DDL 的一律不动（不续命）；
 * ④ 成功 ⇒ 写一次盘（一次整理一次写，不逐条写）＋ 写后回读逐字比对
 *    失败 ⇒ 抛，盘上原文件不动
 * ```
 * ③ 放在**写盘之前**：算 DDL 与落桩是同一次落盘（不额外多写一次盘）；取料口在这里
 * （`loadTidyPegTable`／`loadForgetDdlTable`），纯函数在 `core/memory/entry-ddl.ts`。
 */
export async function tidyDaypartPersistingStore(request: PersistedTidyRequest): Promise<PersistedTidyReading> {
  const file = request.storeFile ?? TOPIC_STORE_FILE;
  const loaded = request.store === undefined
    ? readTopicStore(file)
    : Object.freeze({ file, exists: false, chars: 0, store: request.store });
  const result = await tidyDaypartSegments({ ...request, store: loaded.store });
  // 〔H318〕整理返回值不带 core／creeds ⇒ 落盘前接回（见 `carryCoreAndCreeds` 的理由）。
  const carried = carryCoreAndCreeds(result.store, loaded.store);
  /**
   * 〔2026-11-29 真机事故：她的记忆被一次失败的整理清空〕
   * 整理链要调模型；模型成片失败时（当时读数 `deadline-exceeded(发起前即已过期)` 连报 10 次），
   * 返回的库会**一条摘要都没有**，随后原样落盘 ⇒ 把已有的历史摘要全冲掉（真机上 topic-store 从 5 条变 0 条，
   * 于是提示词里的对话日志只剩“当前时段”，她就“失忆”了）。
   *
   * 规矩：**一次整理不可能把历史抹成零**。算下来要清零、而盘上原本有内容 ⇒ 保留原库（照旧落盘一次，
   * 内容等于原样），宁可这一段时间“没整理成”，也不许悄悄失忆。
   */
  const totalEntriesOf = (store: TidyStore): number =>
    store.pegs.reduce((sum, node) => sum + node.entries.length, 0)
    + store.unpegged.items.length
    + store.tooGenericPool.items.length;
  const emptied = totalEntriesOf(carried) === 0 && totalEntriesOf(loaded.store) > 0;
  const base = emptied ? loaded.store : carried;
  // 〔R70〕**落桩完成 ⇒ 算条目 DDL**（算在写盘之前；已有 DDL 的条目原样保留，不续命）。
  const ddl = assignEntryDdl({
    store: base,
    now: request.now,
    pegTable: loadTidyPegTable(),
    ddlTable: loadForgetDdlTable(),
    core: coreOf(base, 'tidyDaypartPersistingStore.ddl'),
  });
  const store0 = ddl.store;
  /**
   * 〔memory-v2·R2〕**为这个时段落一块**（§四 的块 ＋ §八-6 的链）。
   *
   * - 条目＝本轮**新落桩**的那些（`ddl.store` 相对 `loaded.store` 的差集，身份键 `entryIdOf`）；
   * - 分＝`componentsOf` 的**挂桩那一项**（挂桩＝1）；情绪与次元重要度**这一轮还没接**（R5-part2 的下一段），
   *   读数里如实记 `degraded`，**不拿 0 冒充有值**；
   * - `tokens` 先给空数组（高权词元随 R5 的次元重要度一起落）；
   * - `types` **省略**：剧本行还没有时刻（open-questions ⑧ 未做）⇒ 归不到时段；省略＝「未知」，
   *   渲染层照 §八-3 印「其它」，**不冒充「（无工具）」**；
   * - **失败不打断整理**：块落不下就记一行读数，库照旧落盘（宁可少一块，不许把整理判死）。
   */
  let blockReading: { readonly seg: string; readonly hash: string; readonly entries: number; readonly gap: string | null } | null = null;
  let ddlWithBlock: TidyStore | null = null;
  {
    const seg = `${request.dayKey}#${request.daypart}`;
    // 〔2026-12-01 修〕**按「时段归属」取这个块的条目**，不是「新旧库差集」——
    // 调用方经常把已含条目的库直接传进来（`request.store`）⇒ 差集恒空 ⇒ 永远不落块（h311 夹具上实测到）。
    // 归属口径与 `core/memory/recall-window.ts` 同一份：段→最早一句的 `t`，没有才退回条目 `at`（毫秒）。
    const conversationAtOf = new Map<string, number>();
    for (const record of rawRecordsOf(store0)) {
      for (const sentence of record.sentences) {
        if (typeof sentence.t !== 'number' || !Number.isFinite(sentence.t)) continue;
        const seen = conversationAtOf.get(record.segmentId);
        if (seen === undefined || sentence.t < seen) conversationAtOf.set(record.segmentId, sentence.t);
      }
    }
    const keyOf = (segmentId: string, at: number): string => {
      const atSeconds = conversationAtOf.get(segmentId) ?? (Number.isFinite(at) ? at / 1000 : null);
      return atSeconds === null ? '' : daypartKeyOf(atSeconds).key;
    };
    const fresh = store0.pegs.flatMap((node) => node.entries
      .filter((entry) => keyOf(entry.segmentId, entry.at) === seg)
      .map((entry) => ({ peg: node.peg, entry })));
    if (fresh.length > 0) {
      try {
        const weights = loadScoreWeights();
        if (weights.weights === null) {
          blockReading = { seg, hash: '', entries: 0, gap: `权重未定（${SCORE_WEIGHTS_FILE}），这一块没有落（等所有者）` };
        } else {
          /**
           * 〔memory-v2·R5-part2〕三个分量逐项取料（**只取现成的，不编**）：
           * - **挂桩**：这些都是挂桩条目 ⇒ `pegged:true`（`pegGranularity` 决定 1.0 还是按面细分）；
           * - **次元重要度**：该条各句的**词元档位**取最高一档，按 `SALIENCE_TIERS` 的序归一到 `[0,1]`
           *   （`none/low/keyframe/assigned → 0/⅓/⅔/1`），档表＝产品那一份 `salience-product`（读不到 ⇒ 记 degraded）；
           * - **情绪**：星云库的条目**没有** `arousal` 字段（那是回合级读数，不是条目级）⇒ 按「没有加成」进算式，
           *   并在读数里记 `degraded:'arousal'`（**不拿 0 冒充有值**，也不编一个数）。
           */
          const sentenceText = new Map<string, string>();
          for (const record of rawRecordsOf(store0)) {
            for (const sentence of record.sentences) {
              sentenceText.set(`${record.segmentId}#${String(sentence.idx)}`, sentence.text);
            }
          }
          let table: ReturnType<typeof productSalienceWithKeyframes>['salience'] | null = null;
          try {
            table = productSalienceWithKeyframes().salience;
          } catch {
            table = null;
          }
          const tierValue = new Map<string, number>(
            SALIENCE_TIERS.map((tier, index) => [tier as string, index / (SALIENCE_TIERS.length - 1)]),
          );
          const entries = fresh.map(({ peg, entry }) => {
            const texts = entry.sentences.map((idx) => sentenceText.get(`${entry.segmentId}#${String(idx)}`) ?? '');
            const tokens = Object.freeze([...new Set(texts.flatMap((text) => extractTokens(text)))]
              .filter((token) => token.trim() !== '')
              .slice(0, 8)) as readonly string[];
            const tokenValue = table === null || tokens.length === 0
              ? 0
              : Math.max(0, ...tokens.map((token) => {
                const tier = tierOf(table as NonNullable<typeof table>, token);
                return tier === undefined ? 0 : (tierValue.get(String(tier)) ?? 0);
              }));
            const components = componentsOf({ pegged: true, token: tokenValue }, weights.config);
            return Object.freeze({
              ref: `${entry.segmentId}#${entry.sentences.join(',')}`,
              peg,
              score: scoreOf(components.parts, weights.weights as { w1: number; w2: number; w3: number }),
              tokens,
            });
          });
          const chain = appendBlock(store0.blocks ?? [], { seg, entries });
          blockReading = Object.freeze({ seg, hash: chain.block.hash, entries: entries.length, gap: null });
          ddlWithBlock = Object.freeze({ ...store0, blocks: chain.chain }) as TidyStore;
        }
      } catch (error) {
        blockReading = Object.freeze({ seg, hash: '', entries: 0, gap: `块没落上：${error instanceof Error ? error.message : String(error)}` });
      }
    }
  }
  const store = ddlWithBlock ?? store0;
  const write = writeTopicStore(file, store);
  const back = readTopicStore(file);
  // 〔H314〕比的是**磁盘形状**：`core` 是读盘时派生补上的字段（整理链返回的库不带它，
  // 见 core/memory/topic-store.ts 文件头「未接线」），拿内存对象直接比会把「形状相同」误判成不同。
  const readBackEquals = JSON.stringify(toDiskShape(back.store)) === JSON.stringify(toDiskShape(store));
  return Object.freeze({
    result,
    store,
    file,
    read: Object.freeze({ exists: loaded.exists, chars: loaded.chars }),
    write,
    readBackEquals,
    persisted: true,
    readBack: back.store,
    ddl,
  });
}

/** 磁盘形状的两个常量（给自检／读数用；形状本体在 `core/memory/topic-store.ts`）。 */
export const TOPIC_STORE_DISK = Object.freeze({ kind: TOPIC_STORE_KIND, version: TOPIC_STORE_VERSION });

// ─────────────────────────────────────────────────────────────────────────────
// 〔H313〕接线：时段收尾触发（H277）⇒ 整理（H310）⇒ 落盘（H311）⇒ 过期（H312）
// ─────────────────────────────────────────────────────────────────────────────

/** 收尾判定的参数件（`minTurns`／`idleMs` 的唯一事实源；代码常量只是运行时副本）。 */
export const DAYPART_CLOSE_PARAMS_FILE = 'app/data/daypart-close.json';

/** 收尾判定的两个阈值（数据件 `params` 里读出来的两格）。 */
export interface DaypartCloseParams {
  readonly minTurns: number;
  readonly idleMs: number;
}

/** 数据件路径：从 cwd 起向上找 ≤4 层（与 `topic-agent.ts:tidyDataFile` 同一口径；找不到就抛，不猜）。 */
function daypartParamsFileOf(relative: string): string {
  const candidates: string[] = [];
  let base = cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    candidates.push(join(base, relative));
    base = join(base, '..');
  }
  for (const candidate of candidates) if (existsSync(candidate)) return candidate;
  throw new Error(`[topic-store] 找不到数据件 ${relative}（试过：${candidates.join('｜')}）`);
}

/**
 * **读收尾判定参数**（`app/data/daypart-close.json` 的 `params.minTurns`／`params.idleMs`）。
 * 坏数据件（kind 不符／两格不是正整数）一律抛——不静默退回代码常量。
 */
export function loadDaypartCloseParams(file: string = DAYPART_CLOSE_PARAMS_FILE): DaypartCloseParams {
  const absolute = daypartParamsFileOf(file);
  const raw = JSON.parse(readFileSync(absolute, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>;
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(`[topic-store] 参数件须为对象（${file}）：${JSON.stringify(raw)}`);
  }
  if (raw.kind !== 'daypart-close-params') {
    throw new Error(`[topic-store] 参数件 kind 不符（${file}）：${JSON.stringify(raw.kind)}`);
  }
  const params = raw.params as Record<string, unknown> | undefined;
  if (params === undefined || typeof params !== 'object' || params === null || Array.isArray(params)) {
    throw new Error(`[topic-store] 参数件缺 params（${file}）`);
  }
  const read = (key: 'minTurns' | 'idleMs'): number => {
    const value = params[key];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
      throw new Error(`[topic-store] 参数件 params.${key} 须为 ≥1 的整数（${file}）：${JSON.stringify(value)}`);
    }
    return value;
  };
  return Object.freeze({ minTurns: read('minTurns'), idleMs: read('idleMs') });
}

/** `closeDaypartAndPersist` 的入参：整理链入参 ＋ 落点 ＋ **触发判定**用的三格。 */
export interface DaypartCloseRequest extends PersistedTidyRequest {
  /** 该时段最后一次对话的时刻（epoch 毫秒；判定 ② 用）。 */
  readonly lastTurnAt: number;
  /** 该时段内的对话轮数（判定 ③ 用；调用方数，本层不猜）。 */
  readonly daypartTurns: number;
  /** ③ 的下限；缺省读 `app/data/daypart-close.json:params.minTurns`（＝3）。 */
  readonly minTurns?: number;
  /** ② 的下限（毫秒）；缺省读同数据件 `params.idleMs`（＝900000）。 */
  readonly idleMs?: number;
  /** 判定参数件（缺省＝`app/data/daypart-close.json`）。 */
  readonly daypartCloseParamsFile?: string;
  /** 时区偏移（缺省 UTC+8，与 H274 同一份）。 */
  readonly utcOffsetHours?: number;
  /** 〔H318〕升／降的判据件（缺省读 `app/data/creed.json`；自跑可给对象，免得改真实参数件）。 */
  readonly creedConfig?: CreedConfig;
  /** 〔H318〕同上，给参数件路径（`creedConfig` 优先）。 */
  readonly creedConfigFile?: string;
}

/** 〔H318〕链尾一次核心维护的读数（纯函数，读内存库，无新调用）。 */
export interface CoreMaintenanceReading {
  /** `promoteCore` 的逐条读数（门槛过没过、why）。 */
  readonly promote: PromoteReading;
  /** 这一次新升进核心的 creed id（已在核心集里的不算）。 */
  readonly promoted: readonly string[];
  /** 这一次掉出核心的信念。 */
  readonly demoted: readonly DemotedItem[];
  /** 核心集／信念池是否有变动（`true` ⇒ 再落盘一次；`false` ⇒ 一次整理只写一次）。 */
  readonly changed: boolean;
  /** 升格被推迟的原因（核心集容量已满等）；没推迟 ⇒ null。 */
  readonly skipped: string | null;
  /** 第二次落盘的读数；`changed=false` ⇒ null。 */
  readonly write: TopicStoreWrite | null;
  /** 第二次落盘后回读与写进去的磁盘形状是否逐字相同；`changed=false` ⇒ null。 */
  readonly readBackEquals: boolean | null;
}

/** `closeDaypartAndPersist` 的读数。 */
export interface DaypartCloseReading {
  /** H277 的判定读数（`tidied` 完全由它决定；理由里带真实分钟数／轮数）。 */
  readonly reading: ShouldTidyReading;
  /** 判定 `true` 且整条链跑完 ⇒ true；判定 `false` ⇒ false（**没读盘、没调模型、没写盘**）。 */
  readonly tidied: boolean;
  /** 判定 `true` 后的整理＋落盘读数；判定 `false` ⇒ null。 */
  readonly persisted: PersistedTidyReading | null;
  /** 落盘读数（同 `persisted.write`）；判定 `false` ⇒ null。 */
  readonly write: TopicStoreWrite | null;
  /**
   * 要挂起、等下次一起整理的片段：
   * - 判定 `false` ⇒ **未整理待挂起**：原有未整理的 pending ＋ 本时段事件（`tidiedAt:null`，原文不丢）；
   * - 判定 `true` ⇒ 整理返回值里的 `pending`（N 跑全失败、原文保留的那些段）。
   */
  readonly pendingFragments: readonly PendingFragment[];
  /** 库文件是否被读过／写过（判定 `false` ⇒ false：一个字节都没动）。 */
  readonly touchedStore: boolean;
  /** 〔H318〕链尾核心维护的读数；判定 `false` ⇒ null（碰都不碰库文件）。 */
  readonly maintenance: CoreMaintenanceReading | null;
  /** 〔R70〕落桩完成时算的条目 DDL 读数（补算了几条、每条 ttl／档名／为什么这档）；判定 `false` ⇒ null。 */
  readonly ddl: AssignEntryDdlReading | null;
  /** 〔R70〕链尾扫除的读数（删了哪些到期条目、每条 ttl／档名／理由、核心集摘了几条）；判定 `false` ⇒ null。 */
  readonly sweep: SweepChainReading | null;
}

/** 〔R70〕链尾扫除 ＋ （只在真的删了东西时）第三次落盘的读数。 */
export interface SweepChainReading {
  /** 扫除读数本体（`deleted` 逐条带 entryId／peg／ttl／档名／理由／被谁引用）。 */
  readonly reading: SweepExpiredEntriesReading;
  /** 这次扫除是否落盘（`false` ⇒ 一条没删，盘上一个字节没动）。 */
  readonly write: TopicStoreWrite | null;
  /** 落盘后回读是否与写进去的磁盘形状逐字相同；`write=null` ⇒ null。 */
  readonly readBackEquals: boolean | null;
}

/** 判定不过时要挂起的片段：原有未整理的 pending 在前，本时段事件在后，按 eventId 去重。 */
function fragmentsToKeep(request: DaypartCloseRequest): readonly PendingFragment[] {
  const kept: PendingFragment[] = [];
  const seen = new Set<string>();
  for (const fragment of request.pendingFragments ?? []) {
    if (fragment.tidiedAt !== null) continue;
    if (seen.has(fragment.eventId)) continue;
    seen.add(fragment.eventId);
    kept.push(Object.freeze({
      eventId: fragment.eventId,
      daypartKey: fragment.daypartKey,
      sentences: Object.freeze(fragment.sentences.map((sentence) => Object.freeze({ ...sentence }))),
      since: fragment.since,
      tidiedAt: null,
      lastError: fragment.lastError,
    }));
  }
  for (const event of request.events) {
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);
    kept.push(Object.freeze({
      eventId: event.eventId,
      daypartKey: event.daypartKey,
      sentences: Object.freeze(event.sentences.map((sentence) => Object.freeze({ ...sentence }))),
      since: request.lastTurnAt,
      tidiedAt: null,
      lastError: null,
    }));
  }
  return Object.freeze(kept);
}

/**
 * **时段收尾一条链（〔H313〕接线点 ＋〔H318〕链尾核心维护 ＋〔R70〕条目级遗忘 DDL）**：
 * ```
 * ① shouldTidyAtDaypartEnd({now,lastTurnAt,daypartTurns,minTurns,idleMs})   （H277，纯判定）
 * ② false ⇒ 不整理、不落盘：返回 pendingFragments（原文挂着等下次），库文件不读不写
 * ③ true  ⇒ tidyDaypartPersistingStore：
 *      ③-a 读盘（缺文件 ⇒ 空库；坏文件 ⇒ 抛，不写盘）
 *      ③-b tidyDaypartSegments：**开头先 expireGenericPools**（H312：未成条池／太泛池按 TTL 真删）
 *          ⇒ 逐段 N 跑 → voteTidy → 落桩／未成条池／太泛池（H310）
 *      ③-c 〔R70〕**落桩完成时算条目 DDL**（`entry-ddl.ts:assignEntryDdl`：`expiresAt = 落桩时刻 + ttl`）
 *      ③-d 整理成功 ⇒ writeTopicStore 写一次（H311；DDL 随同一次落盘）
 * ④ 〔H318〕链尾跑一次 maintainCore：promoteCore（升核心）＋ demoteCore（30 天没用 ⇒ 掉核心），
 *    两个都是纯函数、读内存库（③-d 的回读结果），**无新调用**；有升／降 ⇒ 再写一次盘。
 * ⑤ 〔R70〕**链尾扫一次**（`sweepChainEnd` ⇒ `entry-ddl.ts:sweepExpiredEntries`）：删 `expiresAt <= now`
 *    的条目并逐条留读数；一条没删就不写盘（同一时刻连跑第二次走这条），删了才写第三次。
 *    睡眠结算链里**接不了**（H277·T9 钉死睡眠链内不许整理调用）。
 * ```
 * `minTurns`／`idleMs` 缺省从数据件读（不写死在接线层）；`tidy` 参数（runs／TTL）由
 * `tidyDaypartSegments` 自己从 `app/data/tidy-params.json`／`app/data/forget-ttl.json` 读；定档表走 `forget-ddl.ts:loadForgetDdlTable`。
 * **本函数只接线，不改任何一件的内部逻辑**（四档与算式一个字没动）。
 */
export async function closeDaypartAndPersist(request: DaypartCloseRequest): Promise<DaypartCloseReading> {
  const params = (request.minTurns === undefined || request.idleMs === undefined)
    ? loadDaypartCloseParams(request.daypartCloseParamsFile)
    : null;
  const reading = shouldTidyAtDaypartEnd({
    now: request.now,
    lastTurnAt: request.lastTurnAt,
    daypartTurns: request.daypartTurns,
    ...(request.minTurns === undefined ? (params === null ? {} : { minTurns: params.minTurns }) : { minTurns: request.minTurns }),
    ...(request.idleMs === undefined ? (params === null ? {} : { idleMs: params.idleMs }) : { idleMs: request.idleMs }),
    ...(request.utcOffsetHours === undefined ? {} : { utcOffsetHours: request.utcOffsetHours }),
  });
  if (reading.tidy !== true) {
    return Object.freeze({
      reading,
      tidied: false,
      persisted: null,
      write: null,
      pendingFragments: fragmentsToKeep(request),
      touchedStore: false,
      maintenance: null,
      ddl: null,
      sweep: null,
    });
  }
  const persisted = await tidyDaypartPersistingStore(request);
  const creedConfig = request.creedConfig ?? loadCreedConfig(request.creedConfigFile);
  const maintenance = maintainCore({
    store: persisted.readBack,
    file: persisted.file,
    now: request.now,
    promoteParams: creedConfig.promote,
    demoteParams: creedConfig.demote,
    pegIds: new Set(loadTidyPegTable().pegs.map((peg) => peg.id)),
  });
  const sweep = sweepChainEnd({
    file: persisted.file,
    // 核心维护若有升／降 ⇒ 盘上已经是新库（`maintainCore` 第二次写盘），扫除必须读那一份；
    // 没有变动 ⇒ 直接用整理落盘后的回读库，不再多读一次盘。
    store: maintenance.changed ? readTopicStore(persisted.file).store : persisted.readBack,
    now: request.now,
  });
  return Object.freeze({
    reading,
    tidied: true,
    persisted,
    write: persisted.write,
    pendingFragments: persisted.result.pending,
    touchedStore: true,
    maintenance,
    ddl: persisted.ddl,
    sweep,
  });
}

/**
 * 〔R70〕**整理链末尾的一次扫除**（`entry-ddl.ts:sweepExpiredEntries`，纯函数）：
 * ```
 * ① 删 `ddl.expiresAt <= now` 的条目（桩条目 ＋ 未成条池条目；到期即删，不是打标记）
 * ② 一条没删 ⇒ 不写盘（`write:null`，盘上一个字节没动；同一时刻连跑第二次走这条）
 * ③ 删了东西 ⇒ 用既有写口 `writeTopicStore` 写一次 ＋ 回读逐字比对（这是本链最多三次写盘里的一次，
 *    只在真有到期条目时发生；日常路径仍是一次整理 ＋ 一次核心维护）
 * ```
 * 只删条目：桩结点、太泛池、原始记录、信念本体都不动；被核心集引用的条目**照样删**（见 core 里的策略说明）。
 */
export function sweepChainEnd(input: {
  readonly file: string;
  readonly store: TidyStore;
  readonly now: number;
}): SweepChainReading {
  const reading = sweepExpiredEntries({ store: input.store, now: input.now });
  if (!reading.changed) {
    return Object.freeze({ reading, write: null, readBackEquals: null });
  }
  const write = writeTopicStore(input.file, reading.store);
  const back = readTopicStore(input.file);
  const readBackEquals = JSON.stringify(toDiskShape(back.store)) === JSON.stringify(toDiskShape(reading.store));
  return Object.freeze({ reading, write, readBackEquals });
}

/**
 * 〔H318〕**链尾核心维护**（`promoteCore` ＋ `demoteCore`，纯函数，读内存库，无新调用）：
 * ```
 * ① 从内存库取信念池与核心集（缺段 ⇒ 空池／空集）
 * ② promoteCore(池, 升核心门槛, now, 桩→面表, 当前核心集) ⇒〔R61b〕**按面 12 槽面内选举**：
 *    每面取一条为核；被同面更强顶掉的旧核转 `superseded` 并写沿革记录（不删）
 * ③ demoteCore({core, creeds, now, idleMs}) ⇒ 30 天没用到的那几条掉出核心集（信念仍 standing）
 * ④ 有变动 ⇒ setCreeds（记 demotedAt／supersededAt＋沿革）＋ setCore（新核心集）⇒ 再写一次盘 ＋ 回读比对
 *    无变动 ⇒ 只写一次（不产生第二次写盘）
 * ```
 * 〔R61b〕容量口径：**按面 12 槽**（12 个母题面 × `coresPerFace`）。旧「核心集条目 > `coreMax` ⇒ 整条推迟升格」
 * 已随 `coreMax` 取消：不再有「超了几条就一条都不升」这条路（同面比较决定谁占位，`skipped` 恒为 null）。
 */
export function maintainCore(input: {
  readonly store: TidyStore;
  readonly file: string;
  readonly now: number;
  readonly promoteParams: PromoteParams;
  readonly demoteParams: DemoteParams;
  readonly pegIds?: ReadonlySet<string>;
  /** 〔R61b〕桩→面表（缺省从 `app/data/motifs.json` 造；自跑可显式注入）。 */
  readonly faceTable?: FaceTable;
}): CoreMaintenanceReading {
  const creeds: CreedPool = (input.store as unknown as { creeds?: CreedPool }).creeds ?? emptyCreedPool();
  const coreBefore: TopicStoreCore = coreOf(input.store, 'closeDaypart.maintainCore');
  const faceTable = input.faceTable ?? buildFaceTable(loadTidyPegTable().faces);
  const promote = promoteCore(creeds, input.promoteParams, input.now, faceTable, coreBefore.creedIds);
  const fresh = promote.core.creedIds.filter((creedId) => !coreBefore.creedIds.includes(creedId));

  // 换核：旧核已转 superseded（promote.pool），30 天没用那条判据照旧在 demote 里。
  const demote = demoteCore({ core: coreBefore, creeds: promote.pool, now: input.now, idleMs: input.demoteParams.idleMs });

  const idleIds = new Set(demote.demoted.map((item) => item.creedId));
  const finalCreedIds = promote.core.creedIds.filter((creedId) => !idleIds.has(creedId));
  const creedById = new Map<string, CreedRecord>();
  for (const creed of promote.pool.items) creedById.set(creed.id, creed);
  const mergedEntries: string[] = [];
  for (const creedId of finalCreedIds) {
    const creed = creedById.get(creedId);
    if (creed === undefined) continue;
    for (const entryId of creed.supports) if (!mergedEntries.includes(entryId)) mergedEntries.push(entryId);
  }
  const promoted = finalCreedIds.filter((creedId) => fresh.includes(creedId));
  const skipped: string | null = null;

  const changed = demote.demoted.length > 0 || promoted.length > 0
    || promote.superseded.length > 0 || promote.successions.length > 0;
  if (!changed) {
    return Object.freeze({
      promote, promoted: Object.freeze([] as string[]), demoted: demote.demoted, changed: false,
      skipped, write: null, readBackEquals: null,
    });
  }

  // 新升进核心的信念：这一刻就算「被用到」一次（30 天计时从升格起算，不倒回去用 `since` 起算）。
  const creedsToWrite: CreedPool = promoted.length === 0
    ? demote.creeds
    : Object.freeze({
      items: Object.freeze(demote.creeds.items.map((item) => (promoted.includes(item.id)
        ? Object.freeze({ ...item, lastUsedAt: input.now })
        : item))),
      guesses: demote.creeds.guesses,
      ...(demote.creeds.successions === undefined ? {} : { successions: demote.creeds.successions }),
      updatedAt: input.now,
    });

  const withCreeds = setCreeds(input.store, creedsToWrite, input.now, {
    source: 'closeDaypart.maintainCore',
    ...(input.pegIds === undefined ? {} : { pegIds: input.pegIds }),
  });
  const nextStore = setCore(
    withCreeds,
    mergedEntries,
    input.now,
    { creedIds: finalCreedIds, source: 'closeDaypart.maintainCore' },
  );
  const write = writeTopicStore(input.file, nextStore);
  const back = readTopicStore(input.file);
  const readBackEquals = JSON.stringify(toDiskShape(back.store)) === JSON.stringify(toDiskShape(nextStore));
  return Object.freeze({
    promote, promoted: Object.freeze(promoted), demoted: demote.demoted, changed: true, skipped, write, readBackEquals,
  });
}
