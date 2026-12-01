/**
 * core/memory/association-rank.ts —— 〔H314·assoc〕**关联级（距核心几跳）的分级器**
 *
 * ## 为什么有这个件
 * `team/spec-forgetting-ddl.md` §二 与 `app/data/forget-ddl.json` 把 DDL 分成四档，但「一条记忆离核心
 * 有多远」从来没有**确定性算法**：H312 的 `forget-ddl.ts:forgetDdlOf` 只吃调用方给好的 `relation`
 * （core／direct／indirect／none），那个 `relation` 是假设、不是算出来的。本件把它落成**纯函数**：
 * ```
 * 跳数（association rank；核心线 ＝ 含核心记忆条目的桩）
 *   0  该条目的桩 ∈ 核心线集合                      ⇒ 同桩  ⇒ thirty-days（30 天）
 *   1  该条目的桩与某条核心线桩 **同面**（face 相同、peg 不同） ⇒ 同面  ⇒ five-days（5 天）
 *   2  该条目的桩与所有核心线桩 **不同面**              ⇒ 异面  ⇒ one-daypart（1 个时段）
 *   ∞  不成条／太泛（无桩）                          ⇒ 无桩  ⇒ one-hour（1 小时）
 * ```
 * **依据一句**：面是「处境类别」（`app/data/motifs.json` 的 12 个生活面），同面＝同一类终身的问
 * ⇒ 更相关；不同面 ⇒ 更远；无桩 ⇒ 不承载（连桩都挂不上，判太泛）。
 *
 * ## 只用桩表与核心集（不引入新抽取）
 * 入参只有：① 桩表 `topic-agent.ts:TidyPegTable`（12 面 × 36 桩，已读出的运行时形状）；
 * ② `topic-store.ts:TopicStoreCore`（核心记忆集合，`pegIds` 由 `entryIds` 派生）。本件**不做**
 * 语义抽取、不读盘、不读时钟、不看 ties 以外的模型输出。
 *
 * ## 与 H312 定档表的关系（不另造一套档位）
 * 档位只有一套：`app/data/forget-ddl.json:ladder`。本件把 rank 映射成**关联级**再交给
 * `forgetDdlOf`：
 * ```
 * rank 0 ⇒ relation 'core'        rank 1 ⇒ relation 'direct'
 * rank 2 ⇒ relation 'indirect'    rank ∞ ⇒ tooGeneric（＝太泛；走最短档，与 'none' 同 ttl）
 * ```
 * ∞ 走 `tooGeneric:true` 而不是 `relation:'none'`：所有者 H312 裁定逐字「接不上就是太泛」，
 * 不成条／无桩的东西是「泛化」，不是「没有关联的具体条目」；两条路拿到的 ttl 相同（都是 1 小时），
 * 但 `generalization` 读数不同（3 对 0）——报告与 `_tmp/h314/rank.md` 按 `generalization=3` 记账。
 *
 * ## 泛化压过关联级（H312 已定，不重议）
 * `ties` 决定泛化程度：`ties=0` 才看关联级；`ties=1 ⇒ 1 个时段`；`ties≥2 ⇒ 1 小时`。
 * 本件不重写这条，直接交给 `forgetDdlOf`（表在 `forget-ddl.json:rows` 的 generic-1／generic-2）。
 *
 * ## 空核心集（如实登记）
 * 核心集为空 ⇒ 没有任何核心线 ⇒ 任何**带桩**条目都判 2（「与所有核心线桩不同面」在空集上恒真），
 * 不成条仍判 ∞。这是规则的字面结论，不是缺省值兜底（改规则须改数据件 `association` 节并重跑门禁）。
 *
 * ## 纪律
 * 纯函数：不读盘／不读时钟／不用随机；入参不动、返回冻结新对象；桩 id 不在桩表里 ⇒ 抛（不猜面）。
 */

import type { ForgetDdlReading, ForgetDdlTable, ForgetRelation } from './forget-ddl.js';
import { forgetDdlOf } from './forget-ddl.js';
import type { TopicStoreCore } from './topic-store.js';
import type { TidyPegTable } from './topic-agent.js';

function fail(message: string): never {
  throw new Error(`[memory] association-rank: ${message}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 形状
// ─────────────────────────────────────────────────────────────────────────────

/** 规则 id（数据件 `app/data/forget-ddl.json:association.rule` 必须同值）。 */
export const ASSOCIATION_RULE = 'face-distance';

/** 四档跳数（`'infinity'`＝不成条／太泛，没有桩）。 */
export const ASSOCIATION_RANKS = Object.freeze([0, 1, 2, 'infinity'] as const);

/** 跳数。 */
export type AssociationRank = (typeof ASSOCIATION_RANKS)[number];

/** 判定依据（四个值，逐条对应四行映射）。 */
export const ASSOCIATION_BASES = Object.freeze(['同桩', '同面', '异面', '无桩'] as const);

/** 判定依据。 */
export type AssociationBasis = (typeof ASSOCIATION_BASES)[number];

/** 规则一句话（数据件 `association.basis` 同义；报告与表共用这一句）。 */
export const ASSOCIATION_BASIS_SENTENCE = '面是「处境类别」（12 个生活面）：同面＝同一类终身的问 ⇒ 更相关；不同面 ⇒ 更远；无桩 ⇒ 不承载（不成条／太泛）。';

/** 四行映射的一行（`ttlTier` 引用 `forget-ddl.json:ladder` 的档位 id，不另造档位）。 */
export interface AssociationRow {
  readonly rank: AssociationRank;
  readonly basis: AssociationBasis;
  readonly ttlTier: string;
  readonly label: string;
  readonly when: string;
  readonly basisText: string;
}

/**
 * 四行映射的**代码快照**（数据件的镜像；`h314-association-check.mjs` 逐项比对
 * `app/data/forget-ddl.json:association.rows`，一处走样就红）。
 */
export const ASSOCIATION_ROWS: readonly AssociationRow[] = Object.freeze([
  Object.freeze({
    rank: 0 as const,
    basis: '同桩' as const,
    ttlTier: 'thirty-days',
    label: '30 天',
    when: '该条目的桩 ∈ 核心线集合（核心线 ＝ 含核心记忆条目的桩）',
    basisText: '核心线上 ⇒ 30 天（spec-forgetting-ddl.md §二「核心线上」；同桩＝这一条就在核心那条线上）。',
  }),
  Object.freeze({
    rank: 1 as const,
    basis: '同面' as const,
    ttlTier: 'five-days',
    label: '5 天',
    when: '该条目的桩与某条核心线桩同面（face 相同、peg 不同）',
    basisText: '同面＝同一类终身的问 ⇒ 更相关 ⇒ 5 天（对应 spec §二「直接相连」，团队构造·可调）。',
  }),
  Object.freeze({
    rank: 2 as const,
    basis: '异面' as const,
    ttlTier: 'one-daypart',
    label: '1 个时段',
    when: '该条目的桩与所有核心线桩都不同面',
    basisText: '不同面 ⇒ 更远 ⇒ 1 个时段（对应 spec §二「间接相连」，团队构造·可调）。',
  }),
  Object.freeze({
    rank: 'infinity' as const,
    basis: '无桩' as const,
    ttlTier: 'one-hour',
    label: '1 小时',
    when: '不成条／太泛（没有桩）',
    basisText: '无桩 ⇒ 不承载：连桩都挂不上 ⇒ 判太泛 ⇒ 最短档 1 小时（所有者 H312 裁定「接不上就是太泛」）。',
  }),
]);

/** rank ⇒ 关联级（交给 `forgetDdlOf`；∞ 不用 'none'，见文件头「与 H312 定档表的关系」）。 */
const RELATION_OF_RANK: Readonly<Record<0 | 1 | 2, ForgetRelation>> = Object.freeze({
  0: 'core',
  1: 'direct',
  2: 'indirect',
});

/** 关联级读数的入参：`peg` 空／未给 ＝ 无桩；`core` 只用到它的 `pegIds`（核心线集合）。 */
export interface AssociationInput {
  readonly peg?: string | null;
  readonly core: Pick<TopicStoreCore, 'pegIds'>;
}

/** 一次关联级判定的读数。 */
export interface AssociationReading {
  readonly rank: AssociationRank;
  readonly basis: AssociationBasis;
  /** 该条目桩所属的面（无桩 ⇒ null；桩不在桩表 ⇒ 抛，不给 null 兜底）。 */
  readonly faceId: string | null;
  /** 核心线桩所属的面（去重、按核心线顺序；无桩判定时为空）。 */
  readonly coreFaceIds: readonly string[];
}

/** 定档入参：一条已整理条目（桩／泛化程度）＋ 核心集。 */
export interface EntryDdlInput {
  readonly peg?: string | null;
  readonly ties: number;
  readonly core: Pick<TopicStoreCore, 'pegIds'>;
}

/**
 * 一次「条目 ⇒ DDL」的读数。
 * `ddl` 是 `forget-ddl.ts:ForgetDdlReading`（带档位 id／ttl／行 id／依据，读数可回溯到表）。
 */
export interface EntryDdlReading {
  readonly ddl: ForgetDdlReading;
  readonly rank: AssociationRank;
  readonly basis: AssociationBasis;
  /** 泛化程度：0 具体／1 泛化+1／2 泛化+2／3 太泛（无桩）。 */
  readonly generalization: 0 | 1 | 2 | 3;
}

// ─────────────────────────────────────────────────────────────────────────────
// 判定（纯函数）
// ─────────────────────────────────────────────────────────────────────────────

function requirePegTable(pegTable: unknown): TidyPegTable {
  if (typeof pegTable !== 'object' || pegTable === null) {
    fail(`associationOf 需要桩表（topic-agent.ts:TidyPegTable），收到 ${JSON.stringify(pegTable)}`);
  }
  const table = pegTable as TidyPegTable;
  if (!(table.byId instanceof Map) || !Array.isArray(table.pegs)) {
    fail('associationOf 的桩表形状不对：需要 byId(Map) 与 pegs(数组)——请用 parseTidyPegTable／loadTidyPegTable 的产物');
  }
  return table;
}

function requireCoreLines(input: unknown): readonly string[] {
  if (typeof input !== 'object' || input === null) fail(`associationOf.core 须为核心集（含 pegIds）：${JSON.stringify(input)}`);
  const core = input as { pegIds?: unknown };
  if (!Array.isArray(core.pegIds)) fail(`associationOf.core.pegIds 须为数组：${JSON.stringify(core.pegIds)}`);
  const ids: string[] = [];
  core.pegIds.forEach((value, index) => {
    if (typeof value !== 'string' || value === '') {
      fail(`associationOf.core.pegIds[${String(index)}] 须为非空串：${JSON.stringify(value)}`);
    }
    ids.push(value);
  });
  return ids;
}

/** 桩 ⇒ 面 id（桩不在桩表 ⇒ 抛；不猜）。 */
function faceOfPeg(table: TidyPegTable, peg: string): string {
  const row = table.byId.get(peg);
  if (row === undefined) {
    fail(`桩 id 不在桩表里：${JSON.stringify(peg)}（桩表=${table.file}）——关联级不猜面；桩表与库不同源请先修数据`);
  }
  if (typeof row.faceId !== 'string' || row.faceId === '') fail(`桩表里 ${peg} 的 faceId 缺失`);
  return row.faceId;
}

/**
 * **关联级判定**（纯函数）：
 * ```
 * 无桩（peg 空／未给） ⇒ { rank:'infinity', basis:'无桩' }
 * 桩 ∈ 核心线       ⇒ { rank:0, basis:'同桩' }
 * 与某核心线同面     ⇒ { rank:1, basis:'同面' }
 * 与所有核心线不同面 ⇒ { rank:2, basis:'异面' }（核心集为空时对带桩条目恒成立）
 * ```
 * 桩 id 不在桩表、或 `core.pegIds` 里有不存在的桩 ⇒ 抛（不猜面、不静默当成异面）。
 */
export function associationOf(input: AssociationInput, pegTable: TidyPegTable): AssociationReading {
  const table = requirePegTable(pegTable);
  if (typeof input !== 'object' || input === null) fail(`associationOf 入参须为对象：${JSON.stringify(input)}`);
  const corePegIds = requireCoreLines(input.core);
  const coreFaceIds: string[] = [];
  for (const corePeg of corePegIds) {
    const faceId = faceOfPeg(table, corePeg);
    if (!coreFaceIds.includes(faceId)) coreFaceIds.push(faceId);
  }

  const rawPeg = input.peg;
  if (rawPeg === undefined || rawPeg === null || rawPeg === '') {
    return Object.freeze({
      rank: 'infinity' as const,
      basis: '无桩' as const,
      faceId: null,
      coreFaceIds: Object.freeze(coreFaceIds),
    });
  }
  if (typeof rawPeg !== 'string') fail(`associationOf.peg 须为字符串或空：${JSON.stringify(rawPeg)}`);
  const faceId = faceOfPeg(table, rawPeg);
  if (corePegIds.includes(rawPeg)) {
    return Object.freeze({ rank: 0 as const, basis: '同桩' as const, faceId, coreFaceIds: Object.freeze(coreFaceIds) });
  }
  if (coreFaceIds.includes(faceId)) {
    return Object.freeze({ rank: 1 as const, basis: '同面' as const, faceId, coreFaceIds: Object.freeze(coreFaceIds) });
  }
  return Object.freeze({ rank: 2 as const, basis: '异面' as const, faceId, coreFaceIds: Object.freeze(coreFaceIds) });
}

/**
 * **条目 ⇒ DDL**（纯函数）：关联级（面距离）＋ 泛化程度（ties）⇒ `forget-ddl.ts` 的定档读数。
 *
 * - `ties=0`（具体）⇒ 按 rank：0 ⇒ 30 天／1 ⇒ 5 天／2 ⇒ 1 个时段／∞ ⇒ 1 小时；
 * - `ties=1` ⇒ 1 个时段（泛化 +1 压过关联级）；`ties≥2` ⇒ 1 小时（泛化 +2）；
 * - 无桩 ⇒ 走 `tooGeneric:true`（太泛，`generalization=3`；ttl 与 `relation:'none'` 同为 1 小时）。
 */
export function forgetDdlOfEntry(
  input: EntryDdlInput,
  pegTable: TidyPegTable,
  ddlTable: ForgetDdlTable,
): EntryDdlReading {
  if (typeof input !== 'object' || input === null) fail(`forgetDdlOfEntry 入参须为对象：${JSON.stringify(input)}`);
  if (typeof ddlTable !== 'object' || ddlTable === null) {
    fail('forgetDdlOfEntry 需要定档表（forget-ddl.ts:loadForgetDdlTable() 的产物）');
  }
  const association = associationOf({ peg: input.peg, core: input.core }, pegTable);
  const ddl = association.rank === 'infinity'
    ? forgetDdlOf({ ties: input.ties, tooGeneric: true }, ddlTable)
    : forgetDdlOf({ ties: input.ties, relation: RELATION_OF_RANK[association.rank] }, ddlTable);
  return Object.freeze({
    ddl,
    rank: association.rank,
    basis: association.basis,
    generalization: ddl.generalization,
  });
}
