/**
 * core/memory/token-significance.ts —— **显著性只分档、不给数值**（H102）
 *
 * ## 口径出处（逐条，不新造）
 * - `team/spec-token-groups.md:37-41`：每个 token 有一个「多容易被注意到」的权重，个性化在这里；
 * - **本轮所有者裁定**（派发简报逐字，`team/**` 未载 ⇒ 文档未载，见 `app/reports/h102-lexicon-two-tier.md`）：
 *   「显著性只分档不给数值：虚词无／实词低／关键帧中高／赋义最高」。
 *
 * ## 与 H100 的关系（不碰旧件、不破旧门）
 * H100 的词元条目里有 `salience: number | null`，且 `assertTokenLexicon` 见非 `null` 直接抛
 * （`token-lexicon.ts:114-121`，判据件 `h100-token-check.mjs:177-190` A4）。本轮裁定要求「只分档」，
 * 若把该字段改成档位就会把 H100 的 A4 打成假绿 ⇒ **本件另立并列表**（`form → tier`），
 * `token-lexicon.ts` 一字不改；「显著性数值来源」仍为 pending（`mem.token_salience_source`）。
 *
 * ## 数值纪律
 * - 档位是**四个字符串**，不是数。`assertTier` 见数（`0.5`／`3`）即抛并点名。
 * - `SALIENCE_TIER_ORDER` **只作序**（`tierRank` 返回下标 0–3），**不是分值**；
 *   本件**不建**「档→数值」换算，也不引用 `team/SPEC.md:45` 的 SP-18 五档（未决项，见报告）。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；不 import `node:fs`；不写盘；入参不动；返回冻结新对象。
 * - **不静默**：形状不合／档位不是那四个字符串／词形重复 ⇒ 抛并点名，不兜底、不猜档。
 */

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 四档（**枚举**；顺序即「从低到高」，见 `SALIENCE_TIER_ORDER`）。 */
export const SALIENCE_TIERS = ['none', 'low', 'keyframe', 'assigned'] as const;

/** 档位类型：只可能是这四个字符串（数字在类型层与运行层都不收）。 */
export type SalienceTier = (typeof SALIENCE_TIERS)[number];

/** 档位的中文名（用者观感；不参与任何计算）。 */
export const SALIENCE_TIER_LABELS: Readonly<Record<SalienceTier, string>> = Object.freeze({
  none: '虚词',
  low: '实词',
  keyframe: '关键帧',
  assigned: '赋义',
});

/** 档位语义（本轮裁定逐字；只描述顺序高低，不给数值）。 */
export const SALIENCE_TIER_SEMANTICS: Readonly<Record<SalienceTier, string>> = Object.freeze({
  none: '虚词：无',
  low: '实词：低',
  keyframe: '关键帧：中高',
  assigned: '赋义：最高',
});

/**
 * 档位序（**只作序**）：`none < low < keyframe < assigned`。
 * 不是分值表——本件不提供 `tier → 0–1` 的换算（那是配额，归所有者）。
 */
export const SALIENCE_TIER_ORDER: readonly SalienceTier[] = Object.freeze([...SALIENCE_TIERS]);

/** 本件的口径元数据（供核验方对账；不含任何自定数值）。 */
export const SIGNIFICANCE_RULE = Object.freeze({
  id: 'mem.token_significance_tier',
  /** 档位是枚举，不是数（本轮裁定）。 */
  kind: 'enum',
  tiers: SALIENCE_TIERS,
  /** 数值换算：本件**不给**（未决项见报告「未决」节）。 */
  numericMapping: null,
  /** 未载项（如实登记，不由本件代填）。 */
  pending: Object.freeze([
    'mem.token_salience_source', // 显著性数值来源（H100 起就 pending）
    'mem.token_tier_numeric_mapping', // 档→数值换算（是否永久排除 SP-18，待裁定）
  ] as const),
});

/** 断言一个值确实是**档位**：只认四个字符串，数一律抛并点名。 */
export function assertTier(value: unknown): asserts value is SalienceTier {
  if (typeof value !== 'string' || !(SALIENCE_TIERS as readonly string[]).includes(value)) {
    fail(
      `显著性档位只认四个字符串 ${SALIENCE_TIERS.join('/')}（本件不存数值）：`
        + `收到 ${JSON.stringify(value)}（类型 ${typeof value}）`,
    );
  }
}

/** 档位的**序**（0–3；只用于比较高低，不参与加权、不做换算）。 */
export function tierRank(tier: SalienceTier): number {
  assertTier(tier);
  return SALIENCE_TIER_ORDER.indexOf(tier);
}

/** 两档取较高者（序高者胜；同档原样返回）。 */
export function higherTier(a: SalienceTier, b: SalienceTier): SalienceTier {
  assertTier(a);
  assertTier(b);
  return tierRank(a) >= tierRank(b) ? a : b;
}

/** 一条档位登记（`form → tier`），两个键就是全部字段。 */
export interface SalienceRecord {
  readonly form: string;
  readonly tier: SalienceTier;
}

/** 档位表＝登记序列（顺序＝登记序；同词形只许一条）。 */
export interface SalienceTable {
  readonly records: readonly SalienceRecord[];
}

const SALIENCE_RECORD_KEYS: readonly string[] = ['form', 'tier'];

/** 断言一个值确实是**档位表**：键集齐、词形非空且不重复、档位 ∈ 四字符串。 */
export function assertSalienceTable(value: unknown): asserts value is SalienceTable {
  if (!isRecord(value)) fail(`档位表不是对象：${JSON.stringify(value)}`);
  const keys = Object.keys(value);
  if (keys.length !== 1 || keys[0] !== 'records') {
    fail(`档位表只认 {records} 一个键：${JSON.stringify(keys)}`);
  }
  const records = value['records'];
  if (!Array.isArray(records)) fail(`档位表.records 须为数组：${JSON.stringify(records)}`);
  const seen = new Set<string>();
  for (const raw of records as readonly unknown[]) {
    if (!isRecord(raw)) fail(`档位表记录不是对象：${JSON.stringify(raw)}`);
    const recordKeys = Object.keys(raw);
    for (const key of recordKeys) {
      if (!SALIENCE_RECORD_KEYS.includes(key)) {
        fail(`档位表记录有多余的键：${JSON.stringify(key)}（只认 ${SALIENCE_RECORD_KEYS.join('/')}）`);
      }
    }
    for (const key of SALIENCE_RECORD_KEYS) {
      if (!recordKeys.includes(key)) fail(`档位表记录缺键：${JSON.stringify(key)}`);
    }
    const form = raw['form'];
    if (typeof form !== 'string' || form === '') fail(`档位表记录.form 须为非空词形：${JSON.stringify(form)}`);
    // 档位：四个字符串之外（含数）一律抛，并点名词形
    try {
      assertTier(raw['tier']);
    } catch (error) {
      fail(`档位表记录 ${JSON.stringify(form)} 的 tier 非法：${(error as Error).message}`);
    }
    if (seen.has(form)) fail(`档位表含重复词形：${JSON.stringify(form)}`);
    seen.add(form);
  }
}

/** 冻结一条登记（不信任入参对象；档位非法 ⇒ 抛并点名词形）。 */
function frozenRecord(record: SalienceRecord): SalienceRecord {
  try {
    assertTier(record.tier);
  } catch (error) {
    fail(`档位表记录 ${JSON.stringify(record.form)} 的 tier 非法：${(error as Error).message}`);
  }
  return Object.freeze({ form: record.form, tier: record.tier });
}

/** 建档位表（词形重复／档位非法 ⇒ 抛并点名）。 */
export function makeSalienceTable(records: readonly SalienceRecord[]): SalienceTable {
  if (!Array.isArray(records)) fail(`档位表入参须为记录数组：${JSON.stringify(records)}`);
  const table: SalienceTable = Object.freeze({ records: Object.freeze(records.map(frozenRecord)) });
  assertSalienceTable(table);
  return table;
}

/**
 * 查一个词形的档位（不存在 ⇒ `undefined`，不抛：未登记 ≠ 虚词）。
 *
 * 〔性能〕**原实现每次查询都全表体检＋线性 `find`** ⇒ 一段话 n 个词形 × 表 m 条 ＝ O(n·m)，
 * 实测把「影子读取」一段拖到 36 秒（1884 个意群、199 条细节；cpuprofile：`assertSalienceTable` 占 87%）。
 * 现在：**同一张表只体检一次**（WeakMap 记住），并把 `form → tier` 索引建一次。
 * 判据不变：非法表在**首次使用**时照样抛、错误文案逐字相同；表是不可变对象（`makeSalienceTable` 冻结）⇒ 缓存安全。
 */
const SALIENCE_INDEX = new WeakMap<SalienceTable, ReadonlyMap<string, SalienceTier>>();

export function tierOf(table: SalienceTable, form: string): SalienceTier | undefined {
  const cached = SALIENCE_INDEX.get(table);
  if (cached !== undefined) return cached.get(form);
  assertSalienceTable(table);
  const index = new Map<string, SalienceTier>();
  for (const record of table.records) index.set(record.form, record.tier);
  SALIENCE_INDEX.set(table, index);
  return index.get(form);
}
