/**
 * core/subconscious/sense-importance.ts —— **意群重要度的「序」**（F-14／S-03 的「谁先死有依据」）
 *
 * ## 出处（逐条照规格与既有登记；不新造口径）
 * - `team/spec-forgetting.md:54`「**按比例、整体作用**：意群按**重要程度**排序，**从最不重要的开始**，丢 `m` 那一份」；
 * - `team/spec-memory-stacking.md:9`「**意群只看重要程度决定谁先死**」；
 * - `team/spec-forgetting.md:57` 例：「我想吃冰激凌」→ 十分钟后剩下「冰激凌」，而**不是**「我」；
 * - **重要程度的两个自变量**（全仓唯一登记，`core/numeric/overlay-v2.ts`）：
 *   `:5`「**重要程度**绑**当次注意力焦点**是否落在此意群，并按**该意群被点亮次数**升权」；
 *   `:77-83` `ImportanceInput = { focusHit, activationCount }`，并点名 `activationCount` 的真来源＝
 *   `ReadabilityLedger.records[].activationCount`（`./readability.ts:76-81` 确有该字段）；
 *   `:102-103` 方向已给死：对该意群被点亮次数、对焦点**都单调非降**（＝越大越重要）。
 *
 * ## 本件只给「序」，不给「分」（红线）
 * - `L = f(焦点, 点亮次数)` 的**形状与点值未载**（`FLOOR_OF_IMPORTANCE_PENDING`，`overlay-v2.ts:68-75`）
 *   ⇒ 本件**一个数都不新增**：序只用「两个键按已给方向排序」，不是评分、更不是 `L` 的映射。
 * - **不用** `./erode.ts:96-104` 的 `EROSION_ORDER` 档序当选重要度：那把「人称与专名」排在**最后烂**
 *   （＝最抗烂），与 `spec-forgetting.md:57` 的例子（剩「冰激凌」而不是「我」）**方向相反** ⇒ 明令不得引用。
 * - **不改** `./model.ts` 的 `SenseGroup`（不加 `importance` 字段）：意群的身份仍是 `sentenceId@start`（`./readability.ts:101`）。
 *
 * ## 序的定义（升序＝最不重要在前，正好是 `recall.ts:167` 的 `orderOf` 要的形状）
 * 〔H142·tg〕**主判据换成 token 显著性四档**（`team/spec-token-groups.md` §5「每个 token 有一个『多容易被注意到』
 * 的权重…含高显著 token 的意群更不容易烂」＋ §8.2 四档 `none<low<keyframe<assigned`；档位枚举的唯一真源＝
 * `core/memory/token-significance.ts`，本件只用 `tierRank` 取序，**不换算数值**）：
 * 1. **显著性档 `tier` 升序**（`none` 先死，`assigned` 最后死）；入参没给档表（`salience` 缺省）时全档为 `null`，
 *    本键恒并列 ⇒ 行为退回 H142 之前的两键序（旧调用方逐字兼容）；
 * 2. `activationCount` **升序**（点得少的先死）——H142 起降为**次判据**；
 * 3. 同点亮次数时，`focusHit = false` 在前（当次注意力没落上的先死）；
 * 4. 以上都并列 ⇒ **稳定序**（保持入参顺序＝位置序，最后兜底）。
 *    —— 「全并列时的兜底序」规格未载（`PLAN-run-mw1x4pb8-f48a.md` §5 `U3`）⇒ 本件取稳定序并在此显式标注
 *    「团队构造·可调」，要改只改这一处。
 *
 * ## 档位的来源与「未登记」的处置（如实申报）
 * - 档表由**调用方给**（`salience`，形状＝`token-significance.ts` 的 `SalienceTable`，`form → tier`）；
 *   本件**不自己判档**（虚词／实词／关键帧／赋义四档的判定归 `core/memory/token-two-tier.ts` 的 `salienceTableOf`）。
 * - 意群文本在档表里查不到（未登记）⇒ 取 `SENSE_IMPORTANCE_DEFAULT_TIER`（`low`＝实词默认档）。
 *   **依据**：`token-significance.ts` 只把**有虚词证据**的词判 `none`（「未登记 ≠ 虚词」），
 *   故未登记项**不得**落到最易烂的 `none`。默认档位本身**规格未载** ⇒ 登记 `sense-importance.default-tier`
 *   （团队构造·可调），要改只改这一个常量。
 * - 本件**不验**「档表是否覆盖全部意群」：覆盖不足是词表缺口（词元库职责），不是排序件的判据。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；入参不动；返回冻结新对象；同输入逐字同输出。
 * - **不静默**：非串／意群非法／意群键重复／同句意群重叠／台账缺该意群的记录／`focusHits` 里有不存在的键
 *   或重复项 ⇒ **抛并点名**，不兜底、不补一个 `activationCount = 0` 顶上去。
 * - **不读可读度 `f`**：本件只用点亮次数与焦点两个自变量；`f` 不进序（`spec-forgetting.md:36-37`
 *   「实时：只看 `m`；可读度只在睡眠结算时算」）。
 *
 * ## 追加 〔H150·mw〕合并词按中心名词定档接进主判据〔以上各段一字未删，以本段为准〕
 *
 * 缺口：档表查不到意群文本时本件直接落默认档 `low`（`SENSE_IMPORTANCE_DEFAULT_TIER`），于是
 * 「修饰语＋名词」这类常一起出现的词组（`蓝色大肥鱼` 一类）在丢序里**拿不到主体名词的档**。
 * 本段加一格可选入参（缺省逐字等于改前）：
 * - `compoundTierOf?: (form: string) => { readonly tier: SalienceTier | null }`——**结构化函数类型**，
 *   本件不 import `core/memory/**`（避免跨层耦合；解析器本体是 `core/memory/compound-tier.ts:resolveCompoundTier`，
 *   装配点给的是它的偏应用）。判定序：**档表命中 → `compoundTierOf`（`tier !== null` 才取）→ 默认档**。
 * - 解析器说「解不出」（`tier === null`）⇒ 仍落默认档 `low`，**不猜档**（`unresolved` ≠ 虚词）。
 * - 给了 `compoundTierOf` 却没给 `salience` ⇒ **抛**：没有档表时档位键恒并列（旧两键序），再接解析器
 *   只会得到一半生效的序，属静默歧义。
 * - 本件**不新增档、不改四档定义、不改排序键**：解析出来的档位就是四档之一，本键仍是 `tierRank` 升序。
 */

import { assertSenseGroup, type SenseGroup } from './model.js';
import { assertReadabilityLedger, findRecord, senseKey, type ReadabilityLedger } from './readability.js';
import {
  assertSalienceTable,
  tierOf,
  tierRank,
  type SalienceTable,
  type SalienceTier,
} from '../memory/token-significance.js';

/** 统一抛法（同仓 subconscious 风格）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 本件入参的键集：两个必填、三个可选（多一键即抛）。 */
const REQUIRED_INPUT_KEYS: readonly string[] = ['senseGroups', 'ledger'];
const OPTIONAL_INPUT_KEYS: readonly string[] = ['focusHits', 'salience', 'compoundTierOf'];

/**
 * 未登记 token 的默认档（**团队构造·可调**，规格未载；登记 id `sense-importance.default-tier`）。
 * 依据：`token-significance.ts` 的 `tierOf` 明确「未登记 ≠ 虚词」⇒ 未登记项不得落到 `none`（最易烂档）。
 */
export const SENSE_IMPORTANCE_DEFAULT_TIER: SalienceTier = 'low';
/**
 * 本件用的**元数据**（供核验方对账；不含任何数值口径）：
 * 序的四个键与方向、全并列兜底、`L` 映射的登记 id、以及本件**不**做的事。
 */
export const SENSE_IMPORTANCE_RULE = Object.freeze({
  id: 'mem.sense_importance_order',
  /** 排序键（前一个为主键）：升序＝最不重要在前。〔H142〕主键＝token 显著性档。 */
  orderBy: Object.freeze([
    'salience-tier:none<low<keyframe<assigned:asc',
    'activationCount:asc',
    'focusHit:false-first',
    'stable-input-order',
  ] as const),
  /** 档位的唯一真源（本件只取序，不换算数值）。 */
  tierSource: 'core/memory/token-significance.ts',
  /** 〔H150·mw〕档表查不到时的第二查口（合并词＝修饰语＋名词 ⇒ 按主体名词定档）；缺省不启。 */
  compoundTierSource: 'core/memory/compound-tier.ts:resolveCompoundTier（装配点注入其偏应用；本件只取 tier，null＝不猜）',
  /** 未登记 token 的默认档（团队构造·可调，见常量注释）。 */
  defaultTier: SENSE_IMPORTANCE_DEFAULT_TIER,
  /** 全并列时的兜底序（规格未载 ⇒ 团队构造·可调）。 */
  tiebreak: 'stable-input-order',
  /** `L = f(焦点, 点亮次数)` 的点值登记项（本件**不**产出它的值）。 */
  lMappingPendingId: 'mem.overlay_floor_by_importance',
  /**
   * 未载项（如实登记，不由本件代填）：
   * - `L` 的映射形状与点值（`overlay-v2.ts:68-75` 的 `FLOOR_OF_IMPORTANCE_PENDING`）；
   * - 全并列时的兜底序（`PLAN-run-mw1x4pb8-f48a.md` §5 `U3`）；
   * - 焦点的**产品来源**（`overlay-v2.ts:79` 自述 `cache_attention` 在产品链上无来源 ⇒ 只能注入，`U4`）；
   * - 未登记 token 的默认档（`sense-importance.default-tier`，本件取 `low` 并在此登记）。
   */
  pending: Object.freeze([
    'mem.overlay_floor_by_importance',
    'sense-importance.tiebreak',
    'sense-importance.focus-source',
    'sense-importance.default-tier',
  ] as const),
});

/**
 * 一条意群在**丢序**里的位置（额外交出排序键原值，供核验方独立复算）。
 */
export interface SenseImportanceEntry {
  /** 意群键：`sentenceId@start`（`./readability.ts:101` 的 `senseKey`，与 `model.ts:506` 同口径）。 */
  readonly key: string;
  /** 该意群的**显著性档**（档表原值；未给档表 ⇒ `null`；档表未登记该文本 ⇒ 默认档 `low`）。 */
  readonly tier: SalienceTier | null;
  /** 该意群的**被点亮次数**（台账原值，不改写）。 */
  readonly activationCount: number;
  /** 当次注意力焦点是否落在此意群（缺省＝未中，见入参说明）。 */
  readonly focusHit: boolean;
}

/**
 * 本件入参（四个字段；`focusHits` 缺省＝空集＝焦点全未中，不是「默认很重要」也不是「默认最不重要」）。
 * - `senseGroups`：**同一条细节**（或若干条）的意群；本件不切分、不改写、不补齐；
 * - `ledger`：可读度台账（唯一来源＝`./readability.ts`；本件只读 `activationCount`，**不读 `f`**）；
 * - `focusHits`：焦点命中的意群键（`sentenceId@start`，由调用方注入；产品链无来源，见 `U4`）；
 * - `salience`：**token 显著性档表**（`./memory/token-significance.ts` 的 `SalienceTable`，由调用方给；
 *   缺省 ⇒ 全档 `null`、本键并列，序退回 H142 之前的两键序——旧调用方逐字兼容）。
 */
/**
 * 〔H150·mw〕合并词定档查口（**结构化函数类型**，本件不 import `core/memory/**`）。
 * 本体＝`core/memory/compound-tier.ts:resolveCompoundTier`（判定序在那边），本件只取 `tier`：
 * `null` ＝解析器没证据（`unresolved`）⇒ 本件落默认档，不猜。
 */
export type CompoundTierLookup = (form: string) => { readonly tier: SalienceTier | null };

export interface SenseImportanceInput {
  readonly senseGroups: readonly SenseGroup[];
  readonly ledger: ReadabilityLedger;
  readonly focusHits?: readonly string[];
  readonly salience?: SalienceTable;
  /** 〔H150·mw〕合并词（修饰语＋名词）的中心名词定档查口；给了 `salience` 才可与本格同时给（见文件头）。 */
  readonly compoundTierOf?: CompoundTierLookup;
}

/** 校验入参键集（必填两格都在、可选一格不多给）。 */
function assertInputKeys(value: Record<string, unknown>): void {
  const keys = Object.keys(value);
  for (const key of keys) {
    if (!REQUIRED_INPUT_KEYS.includes(key) && !OPTIONAL_INPUT_KEYS.includes(key)) {
      fail(`意群重要度入参有多余的键：${JSON.stringify(key)}（只认 ${[...REQUIRED_INPUT_KEYS, ...OPTIONAL_INPUT_KEYS].join('/')}）`);
    }
  }
  for (const key of REQUIRED_INPUT_KEYS) {
    if (!keys.includes(key)) fail(`意群重要度入参缺键：${JSON.stringify(key)}（必填 ${REQUIRED_INPUT_KEYS.join('/')}）`);
  }
}

/** 校验焦点集：非空串、不重复、且每个键都必须是本批意群的键（不认识就抛，不静默忽略）。 */
function focusKeysOf(raw: unknown, knownKeys: ReadonlySet<string>): ReadonlySet<string> {
  if (!Array.isArray(raw)) fail(`意群重要度入参.focusHits 须为意群键数组：${JSON.stringify(raw)}`);
  const seen = new Set<string>();
  for (const key of raw as readonly unknown[]) {
    if (typeof key !== 'string' || key === '') {
      fail(`意群重要度入参.focusHits[] 须为非空意群键：${JSON.stringify(key)}`);
    }
    if (seen.has(key)) fail(`意群重要度入参.focusHits 含重复意群键：${JSON.stringify(key)}`);
    if (!knownKeys.has(key)) {
      fail(`意群重要度入参.focusHits 里的 ${JSON.stringify(key)} 不在本批意群里（须是全部意群键的一个子集）`);
    }
    seen.add(key);
  }
  return seen;
}

/**
 * **意群重要度的序**（升序＝最不重要在前；`erode-by-m.ts` 按此序从前往后丢）。
 *
 * 同输入逐字同输出（纯函数）；返回的是**全部意群键的一个排列**（长度相等、无重复、无缺）。
 */
export function senseImportanceEntriesOf(input: SenseImportanceInput): readonly SenseImportanceEntry[] {
  if (!isRecord(input)) fail(`意群重要度入参须为对象：${JSON.stringify(input)}`);
  assertInputKeys(input);
  const groupsRaw = input['senseGroups'];
  if (!Array.isArray(groupsRaw) || groupsRaw.length === 0) {
    fail(`意群重要度入参.senseGroups 须为非空数组（没有意群就没有「谁先死」的单位）：${JSON.stringify(groupsRaw)}`);
  }
  const groups = groupsRaw as readonly SenseGroup[];
  const knownKeys = new Set<string>();
  const bySentence = new Map<string, { start: number; end: number }[]>();
  for (const group of groups) {
    assertSenseGroup(group);
    const key = senseKey(group.sentenceId, group.start);
    if (knownKeys.has(key)) fail(`意群重复（同一句同一 start 出现两次）：${JSON.stringify(key)}`);
    knownKeys.add(key);
    const spans = bySentence.get(group.sentenceId) ?? [];
    spans.push({ start: group.start, end: group.end });
    bySentence.set(group.sentenceId, spans);
  }
  // 同一句内不许重叠（不同句的偏移各算各的，互不相干）
  for (const [sentenceId, spans] of bySentence) {
    const sorted = [...spans].sort((a, b) => a.start - b.start || a.end - b.end);
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1] as { start: number; end: number };
      const current = sorted[index] as { start: number; end: number };
      if (current.start < previous.end) {
        fail(
          `同一句里的意群相互重叠：${JSON.stringify(sentenceId)} `
            + `[${previous.start},${previous.end}) 与 [${current.start},${current.end})`,
        );
      }
    }
  }

  const ledgerRaw = input['ledger'];
  assertReadabilityLedger(ledgerRaw);
  const ledger = ledgerRaw;

  const focusHitsRaw = input['focusHits'];
  const focusHits = focusHitsRaw === undefined ? new Set<string>() : focusKeysOf(focusHitsRaw, knownKeys);

  // 〔H142〕显著性档表（可选）：缺省 ⇒ 全档 `null`（本键恒并列，序退回旧两键序）。
  const salienceRaw = input['salience'];
  let salience: SalienceTable | undefined;
  if (salienceRaw !== undefined) {
    assertSalienceTable(salienceRaw);
    salience = salienceRaw;
  }
  // 〔H150·mw〕合并词定档查口（可选）：形状不合即抛；没有档表却给了解析器 ⇒ 抛（不静默地只让一半生效）。
  const compoundRaw = input['compoundTierOf'];
  if (compoundRaw !== undefined && typeof compoundRaw !== 'function') {
    fail(`意群重要度入参.compoundTierOf 须为函数（词形 → {tier}）：${JSON.stringify(compoundRaw)}`);
  }
  const compoundTierOf = compoundRaw === undefined ? undefined : (compoundRaw as CompoundTierLookup);
  if (compoundTierOf !== undefined && salience === undefined) {
    fail('意群重要度入参给了 compoundTierOf 却没给 salience：没有档表时档位键恒并列（旧两键序），'
      + '只接解析器＝一半生效的序（不静默择一）');
  }
  /**
   * 一条意群的显著性档：无档表 ⇒ `null`；〔H150〕档表未登记 ⇒ 先问合并词中心名词解析器
   * （`tier !== null` 才取），仍解不出 ⇒ 默认档（见 `SENSE_IMPORTANCE_DEFAULT_TIER`）。
   */
  const tierOfGroup = (text: string): SalienceTier | null => {
    if (salience === undefined) return null;
    const hit = tierOf(salience, text);
    if (hit !== undefined) return hit;
    const resolved = compoundTierOf?.(text).tier ?? null;
    return resolved ?? SENSE_IMPORTANCE_DEFAULT_TIER;
  };
  /** 档的**序**（只比较高低，不换算数值）；`null`（没给档表）恒等于自身、排在数值档之前无意义 ⇒ 用 -1 只做占位。 */
  const rankOf = (tier: SalienceTier | null): number => (tier === null ? -1 : tierRank(tier));

  const entries: { entry: SenseImportanceEntry; index: number }[] = [];
  let index = 0;
  for (const group of groups) {
    const key = senseKey(group.sentenceId, group.start);
    const record = findRecord(ledger, { sentenceId: group.sentenceId, start: group.start });
    if (record === undefined) {
      fail(
        `台账里没有意群 ${JSON.stringify(key)} 的记录 ⇒ 它的点亮次数无来源（本件不补 0 顶上去）：`
          + '先由写入侧 registerSenseGroup 登记，再谈「谁先死」',
      );
    }
    entries.push({
      entry: Object.freeze({
        key,
        tier: tierOfGroup(group.text),
        activationCount: record.activationCount,
        focusHit: focusHits.has(key),
      }),
      index,
    });
    index += 1;
  }

  entries.sort((a, b) => {
    // 〔H142〕① 显著性档（none < low < keyframe < assigned；未给档表时全为 null ⇒ 本键恒并列）
    const byTier = rankOf(a.entry.tier) - rankOf(b.entry.tier);
    if (byTier !== 0) return byTier;
    // ② 点亮次数升序（点得少的先死）——H142 起为次判据
    const byActivation = a.entry.activationCount - b.entry.activationCount;
    if (byActivation !== 0) return byActivation;
    // ③ 焦点未中在前（false < true）
    const byFocus = Number(a.entry.focusHit) - Number(b.entry.focusHit);
    if (byFocus !== 0) return byFocus;
    // ④ 位置序兜底（入参顺序）
    return a.index - b.index;
  });

  return Object.freeze(entries.map((item) => item.entry));
}

/**
 * **只要序**（意群键数组，升序＝最不重要在前）——`recall.ts` 的 `RecallMErosion.orderOf` 与
 * `detail-m-erosion.ts:141-167` 的 `order` 要的就是这个形状。
 */
export function senseImportanceOrder(input: SenseImportanceInput): readonly string[] {
  return Object.freeze(senseImportanceEntriesOf(input).map((entry) => entry.key));
}
