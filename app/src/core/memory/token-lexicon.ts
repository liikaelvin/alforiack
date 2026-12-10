/**
 * core/memory/token-lexicon.ts —— **词元库**：通用词表起步 ＋ 共现自增长 ＋ 显著性位（H100）
 *
 * ## 口径出处（逐条照 `team/spec-token-groups.md`，不新造）
 * - `:8` 意群＝**词元库切出的 token**（切分件在 `core/subconscious/sense-group.ts`；本件只给词表与增长）；
 * - `:14-18` 初始＝**通用词表**，不是个人词库；职责＝**只管注意不管表达** ⇒ 本件**不含**任何说话风格／口癖字段；
 * - `:20-29` 词表会自己长：总是一起出现的两段合并成**新词条**；**合并＝覆盖**原两词元；
 *   判据是**共现占比**不是次数：`共现比 = (A 与 B 一同出现) ÷ (A 出现)`，「接近 1 ⇒ 合并」；
 * - `:31-35` **不重切**：新词表只影响新内容（本件不管历史，历史由调用方保存；见 `app/reports/h100-token-grow.md`）；
 * - `:37-41` token **显著性**＝「多容易被注意到」的权重（个性化在显著性，不在词表本身）。
 *
 * ## 数值纪律（如实申报缺依据，不编数）
 * - **共现比阈值「接近 1」的量化口径规格未给** ⇒ `mergeRatio` 是**必填参数**，本件**不设默认值**、
 *   不藏常量；缺了就抛并点名「此处缺依据」。要定死数值，归所有者裁定（登记 `TOKEN_LEXICON_RULE.pending`）。
 * - **显著性数值来源未定** ⇒ 条目字段 `salience` 只许 `null`；`assertTokenLexicon` 见到非 `null` **直接抛**
 *   （防占位数混入；登记 `mem.token_salience_source`）。授权后放开的是那一道断言，不是本件自己填。
 * - 其余判定一律用**比例／序／计数**：合并取「比值降序 → 共现次数降序 → 词形字典序」定序（可复现，无阈值）。
 *
 * ## 纪律
 * - **纯函数**：不读时钟／环境／随机；不 import `node:fs`；不写盘；入参不动；返回冻结新对象；同输入同输出。
 * - **不静默**：形状不合／阈值缺失／显著性非 null／序列里有词表外的词元 ⇒ 抛并点名，不兜底、不悄悄跳过。
 * - **不自造词表**：种子词表由**调用方**给（仓内既有词表件或切分件的通用表）；本件只做并集、去重、增长。
 * - **不重切**：本件**没有**「重算历史」的入口——历史切法是已入库的数据，词表增长只改变**之后**的切分。
 */

/** 统一抛法（同仓 `core/memory` 风格：`[memory] ` 前缀）。 */
function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 显著性数值来源的登记 id（未定 ⇒ 本件不填值，只留位）。 */
export const SALIENCE_PENDING_ID = 'mem.token_salience_source';

/**
 * 本件的**口径元数据**（供核验方对账；不含任何自定数值）：
 * 合并判据名、阈值参数名与「无默认值」的事实、显著性登记 id、不重切声明。
 */
export const TOKEN_LEXICON_RULE = Object.freeze({
  id: 'mem.token_lexicon',
  /** 出处：`team/spec-token-groups.md:20-29`。 */
  growCriterion: 'P(B|A) = count(A,B) / count(A)，接近 1 ⇒ 合并（合并＝覆盖原两词元）',
  /** 阈值参数名（**必填**；本件不设默认值）。 */
  mergeRatioParam: 'mergeRatio',
  /** 未载项（如实登记，不由本件代填）。 */
  pending: Object.freeze([
    'mem.token_salience_source',
    'mem.token_merge_ratio_default',
  ] as const),
  /** 不重切：本件不提供任何「按新词表重算已入库意群」的入口（`team/spec-token-groups.md:31-35`）。 */
  recutHistorical: false,
});

/**
 * 取词序列里的一段（结构同 `sense-group.ts` 的 `WordSpan`，此处只用到两个字段）。
 * 本件**不 import** 切分件：形状对得上就能传（避免 memory→subconscious 的反向依赖）。
 */
export interface TokenSpan {
  readonly text: string;
  readonly known: boolean;
}

/**
 * 词元库的一个条目。
 * - `form`：词形（原样，不做 `fold`／归一）；
 * - `size`：字数（＝`[...form].length`，供切分件按长度最长匹配；冗余字段，便于对账）；
 * - `salience`：**显著性 0–1**（`team/spec-token-groups.md:37-41`）。**来源未定 ⇒ 只许 `null`**；
 * - `mergedFrom`：合并来源的两个词形（**覆盖**留痕，供复核与回滚）；非合并条目为 `null`。
 */
export interface TokenLexiconEntry {
  readonly form: string;
  readonly size: number;
  readonly salience: number | null;
  readonly mergedFrom: readonly string[] | null;
}

/** 词元库＝条目序列（顺序＝登记序；合并不改已有条目的相对序，新条目追加在后）。 */
export interface TokenLexicon {
  readonly entries: readonly TokenLexiconEntry[];
}

const ENTRY_KEYS: readonly string[] = ['form', 'size', 'salience', 'mergedFrom'];

const charLen = (form: string): number => [...form].length;

/** 断言一个值确实是**词元库**：条目形状齐、显著性只许 `null`、词形不重复。 */
export function assertTokenLexicon(value: unknown): asserts value is TokenLexicon {
  if (!isRecord(value)) fail(`词元库不是对象：${JSON.stringify(value)}`);
  const keys = Object.keys(value);
  if (keys.length !== 1 || keys[0] !== 'entries') {
    fail(`词元库只认 {entries} 一个键：${JSON.stringify(keys)}`);
  }
  const entries = value['entries'];
  if (!Array.isArray(entries)) fail(`词元库.entries 须为数组：${JSON.stringify(entries)}`);
  const seen = new Set<string>();
  for (const raw of entries as readonly unknown[]) {
    if (!isRecord(raw)) fail(`词元库条目不是对象：${JSON.stringify(raw)}`);
    const entryKeys = Object.keys(raw);
    for (const key of entryKeys) {
      if (!ENTRY_KEYS.includes(key)) fail(`词元库条目有多余的键：${JSON.stringify(key)}（只认 ${ENTRY_KEYS.join('/')}）`);
    }
    for (const key of ENTRY_KEYS) {
      if (!entryKeys.includes(key)) fail(`词元库条目缺键：${JSON.stringify(key)}（须齐 ${ENTRY_KEYS.join('/')}）`);
    }
    const form = raw['form'];
    if (typeof form !== 'string' || form === '') fail(`词元库条目.form 须为非空字符串：${JSON.stringify(form)}`);
    const size = raw['size'];
    if (typeof size !== 'number' || !Number.isInteger(size) || size <= 0) {
      fail(`词元库条目.size 须为正整数：${JSON.stringify(size)}`);
    }
    if (size !== charLen(form)) fail(`词元库条目.size 与词形不符（size=${size} 实际=${charLen(form)}）：${JSON.stringify(form)}`);
    // 显著性：来源未定 ⇒ 只许 null（本件不填占位数；`team/spec-token-groups.md:37-41` 只给了语义，没给数值来源）
    const salience = raw['salience'];
    if (salience !== null) {
      fail(
        `词元库条目.salience 只许 null（显著性数值来源未定，登记 ${SALIENCE_PENDING_ID}）：`
          + `条目 ${JSON.stringify(form)} 的 salience=${JSON.stringify(salience)}`,
      );
    }
    const mergedFrom = raw['mergedFrom'];
    if (mergedFrom !== null) {
      if (!Array.isArray(mergedFrom) || mergedFrom.length !== 2) {
        fail(`词元库条目.mergedFrom 须为 null 或两个词形：${JSON.stringify(mergedFrom)}`);
      }
      for (const source of mergedFrom as readonly unknown[]) {
        if (typeof source !== 'string' || source === '') {
          fail(`词元库条目.mergedFrom[] 须为非空词形：${JSON.stringify(source)}`);
        }
      }
      const parts = mergedFrom as readonly string[];
      if (parts[0] + parts[1] !== form) {
        fail(`词元库条目.mergedFrom 与词形不符（${parts.join('+')} ≠ ${JSON.stringify(form)}）`);
      }
    }
    if (seen.has(form)) fail(`词元库含重复词形：${JSON.stringify(form)}`);
    seen.add(form);
  }
}

/** 冻结一个条目（不信任入参对象）。 */
function frozenEntry(entry: TokenLexiconEntry): TokenLexiconEntry {
  return Object.freeze({
    form: entry.form,
    size: charLen(entry.form),
    salience: null,
    mergedFrom: entry.mergedFrom === null ? null : Object.freeze([entry.mergedFrom[0] as string, entry.mergedFrom[1] as string]),
  });
}

function frozenLexicon(entries: readonly TokenLexiconEntry[]): TokenLexicon {
  const lexicon: TokenLexicon = Object.freeze({ entries: Object.freeze(entries.map(frozenEntry)) });
  assertTokenLexicon(lexicon);
  return lexicon;
}

/**
 * **通用词表起步**：`forms` 由调用方给（仓内既有词表件／切分件的通用表，逐字照抄）。
 * 本件**不自造词**：只去重、算 `size`、`salience = null`、`mergedFrom = null`。
 * 空 `forms` 合法（＝空词表）。
 */
export function makeTokenLexicon(forms: readonly string[]): TokenLexicon {
  if (!Array.isArray(forms)) fail(`词元库种子词表须为字符串数组：${JSON.stringify(forms)}`);
  const out: TokenLexiconEntry[] = [];
  const seen = new Set<string>();
  for (const form of forms as readonly unknown[]) {
    if (typeof form !== 'string' || form === '') fail(`词元库种子词表[] 须为非空词形：${JSON.stringify(form)}`);
    if (seen.has(form)) continue;
    seen.add(form);
    out.push(Object.freeze({ form, size: charLen(form), salience: null, mergedFrom: null }));
  }
  return frozenLexicon(out);
}

/** 词形序列（供切分件的 `lexicon` 入口用；顺序＝登记序，最长匹配由切分件自己排）。 */
export function lexiconForms(lexicon: TokenLexicon): readonly string[] {
  assertTokenLexicon(lexicon);
  return Object.freeze(lexicon.entries.map((entry) => entry.form));
}

/** 查一个条目的冻结副本（不存在 ⇒ `undefined`，不抛）。 */
export function tokenEntryOf(lexicon: TokenLexicon, form: string): TokenLexiconEntry | undefined {
  assertTokenLexicon(lexicon);
  return lexicon.entries.find((entry) => entry.form === form);
}

/**
 * 把**一次取词的结果**变成词元序列（只留 `known=true` 的词形；未命中的残段**不是词元**，不进序列）。
 * 切法由切分件给（本件不切分：`sense-group.ts` 的 `segmentWords` 是唯一取词口）。
 */
export function tokenFormsOf(spans: readonly TokenSpan[]): readonly string[] {
  const out: string[] = [];
  for (const span of spans) {
    if (typeof span.text !== 'string' || typeof span.known !== 'boolean') {
      fail(`词元序列入参须为 {text, known}：${JSON.stringify(span)}`);
    }
    if (span.known) out.push(span.text);
  }
  return Object.freeze(out);
}

/**
 * 一组词元序列的**相邻共现读数**（`team/spec-token-groups.md:25-29` 的公式，一处不改）：
 * 对每个相邻对 `(A,B)`：`together`＝A 紧接 B 出现的次数；`fromCount`＝A 出现的次数；
 * `ratio = together / fromCount`（A 出现 0 次的对不存在 ⇒ 不会除零）。
 *
 * 逐条只累加**同一序列内的相邻位置**（跨句不算「一同出现」：两句之间没有「跟」的关系）。
 */
export interface TokenPairStat {
  readonly from: string;
  readonly to: string;
  readonly together: number;
  readonly fromCount: number;
  readonly ratio: number;
}

/** 统计共现比（顺序＝`ratio` 降序 → `together` 降序 → `from` 字典序 → `to` 字典序，保证可复现）。 */
export function tallyCooccurrence(sequences: readonly (readonly string[])[]): readonly TokenPairStat[] {
  if (!Array.isArray(sequences)) fail(`共现统计入参须为序列数组：${JSON.stringify(sequences)}`);
  const occurrences = new Map<string, number>();
  const pairs = new Map<string, number>();
  const pairKey = (from: string, to: string): string => `${from}\u0000${to}`;
  for (const sequence of sequences) {
    if (!Array.isArray(sequence)) fail(`共现统计入参[] 须为词元序列：${JSON.stringify(sequence)}`);
    for (const form of sequence as readonly unknown[]) {
      if (typeof form !== 'string' || form === '') fail(`共现统计入参里的词元须为非空词形：${JSON.stringify(form)}`);
      occurrences.set(form, (occurrences.get(form) ?? 0) + 1);
    }
    for (let index = 0; index + 1 < sequence.length; index += 1) {
      const key = pairKey(sequence[index] as string, sequence[index + 1] as string);
      pairs.set(key, (pairs.get(key) ?? 0) + 1);
    }
  }
  const stats: TokenPairStat[] = [];
  for (const [key, together] of pairs) {
    const [from, to] = key.split('\u0000') as [string, string];
    const fromCount = occurrences.get(from) ?? 0;
    stats.push(
      Object.freeze({
        from,
        to,
        together,
        fromCount,
        ratio: fromCount === 0 ? 0 : together / fromCount,
      }),
    );
  }
  stats.sort(
    (a, b) =>
      b.ratio - a.ratio
      || b.together - a.together
      || (a.from < b.from ? -1 : a.from > b.from ? 1 : 0)
      || (a.to < b.to ? -1 : a.to > b.to ? 1 : 0),
  );
  return Object.freeze(stats);
}

/** 本次增长真的合并出的一条新词条（留痕：`mergedFrom` ＋ 依据比值）。 */
export interface TokenMergeRecord {
  readonly form: string;
  readonly mergedFrom: readonly [string, string];
  readonly ratio: number;
  readonly together: number;
  readonly fromCount: number;
}

/** 被合并且**从词表里退场**的原词元（覆盖的代价，如实列出，便于回滚）。 */
export interface TokenRetiredRecord {
  readonly form: string;
  readonly mergedInto: string;
}

/** 增长入参：`mergeRatio` **必填**（「接近 1」的量化口径规格未给，本件不设默认值）。 */
export interface TokenGrowRequest {
  readonly lexicon: TokenLexicon;
  /** 每个文本的已取词序列（只含 `known=true` 的词形，按出现序）——切法由切分件给。 */
  readonly sequences: readonly (readonly string[])[];
  /** 合并阈值（0 < mergeRatio ≤ 1）：`ratio ≥ mergeRatio` ⇒ 合并。**无默认值**。 */
  readonly mergeRatio: number;
}

/** 增长结果：新词元库 ＋ 本次合并留痕 ＋ 全量共现读数（供报告／复核）。 */
export interface TokenGrowResult {
  readonly lexicon: TokenLexicon;
  readonly merged: readonly TokenMergeRecord[];
  readonly retired: readonly TokenRetiredRecord[];
  readonly stats: readonly TokenPairStat[];
}

/**
 * **词表自增长**：统计相邻共现比，`ratio ≥ mergeRatio` 的两段**合并成一条新词条并覆盖原两词元**。
 *
 * 一次调用只做**一轮**合并（不迭代到不动点）：候选对基于**本轮统计**，合并结果不回灌重算。
 * 理由：规格只说「总是一起出现就合」，没给「一轮还是到不动点」，本件取最小可复核的一步，
 * 迭代由调用方按新内容多次调用自然累积（登记为团队构造·可调，未编数值）。
 *
 * 合并的**覆盖**语义（`:20-29`）：新词条进、原两个词条**退场**（列进 `retired`）。代价如实登记：
 * 原两段若单独出现，将不再是有证据的词元（会被取词口按残段对待）——这是「覆盖」的字面后果，
 * 不另立「保留单字词条」的补丁（那会与原口径冲突，交所有者裁定）。
 */
export function growTokenLexicon(request: TokenGrowRequest): TokenGrowResult {
  if (!isRecord(request)) fail(`词表增长入参须为对象：${JSON.stringify(request)}`);
  const keys = Object.keys(request);
  for (const key of keys) {
    if (!['lexicon', 'sequences', 'mergeRatio'].includes(key)) fail(`词表增长入参有多余的键：${JSON.stringify(key)}`);
  }
  for (const key of ['lexicon', 'sequences', 'mergeRatio']) {
    if (!keys.includes(key)) fail(`词表增长入参缺键：${JSON.stringify(key)}`);
  }
  assertTokenLexicon(request.lexicon);
  const mergeRatio = request.mergeRatio;
  if (typeof mergeRatio !== 'number' || !Number.isFinite(mergeRatio) || mergeRatio <= 0 || mergeRatio > 1) {
    fail(
      `词表增长.mergeRatio 须为 (0,1] 的比例（「共现比接近 1」的量化口径规格未给 ⇒ 本件不设默认值，`
        + `缺依据，见 ${TOKEN_LEXICON_RULE.id}.pending）：${JSON.stringify(mergeRatio)}`,
    );
  }
  const stats = tallyCooccurrence(request.sequences);
  const known = new Set(request.lexicon.entries.map((entry) => entry.form));

  // 序列里出现词表外的词元 ⇒ 抛（不静默：那说明统计口径与词表不一致，读数不可信）
  for (const sequence of request.sequences) {
    for (const form of sequence) {
      if (!known.has(form)) fail(`共现统计的序列里出现词表外的词元：${JSON.stringify(form)}（先用本库取词再统计）`);
    }
  }

  const retiredSet = new Set<string>();
  const merged: TokenMergeRecord[] = [];
  const newEntries: TokenLexiconEntry[] = [];
  for (const stat of stats) {
    if (stat.ratio < mergeRatio) continue;
    if (retiredSet.has(stat.from) || retiredSet.has(stat.to)) continue; // 本轮已被吃掉 ⇒ 不再参与
    const form = stat.from + stat.to;
    if (known.has(form)) continue; // 词表里已有该词形 ⇒ 不重复登记（不静默：它已在库）
    // 反向也接近 1 才算「总是一起出现」？
    // 规格只给 `P(B|A)`（`:25-29`）⇒ 本件**只按该式判**，对反向另列读数（见 `stats`），不另立判据。
    known.add(form);
    retiredSet.add(stat.from);
    retiredSet.add(stat.to);
    merged.push(
      Object.freeze({
        form,
        mergedFrom: Object.freeze([stat.from, stat.to] as const),
        ratio: stat.ratio,
        together: stat.together,
        fromCount: stat.fromCount,
      }),
    );
    newEntries.push(
      Object.freeze({
        form,
        size: charLen(form),
        salience: null,
        mergedFrom: Object.freeze([stat.from, stat.to] as const),
      }),
    );
  }

  const retired: TokenRetiredRecord[] = [];
  const kept: TokenLexiconEntry[] = [];
  for (const entry of request.lexicon.entries) {
    if (retiredSet.has(entry.form)) {
      const source = merged.find((record) => record.mergedFrom[0] === entry.form || record.mergedFrom[1] === entry.form);
      retired.push(Object.freeze({ form: entry.form, mergedInto: source === undefined ? '' : source.form }));
      continue;
    }
    kept.push(entry);
  }

  return Object.freeze({
    lexicon: frozenLexicon([...kept, ...newEntries]),
    merged: Object.freeze(merged),
    retired: Object.freeze(retired),
    stats,
  });
}
