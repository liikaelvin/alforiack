/**
 * core/subconscious/readability.ts —— E1「可读度计算」（两个计数之比；纯函数·零模型·零魔数·只读·不落盘）
 *
 * ## 口径出处（不新造）
 * - `team/memory-v2-structure.md` **§七.1「可读度＝两个计数之比（不用拍的常数）」**：
 *   ```
 *   可读度 = 激活次数 ÷ (激活次数 ＋ 未激活过的日界数)
 *   ```
 *   - 「**日界数是唯一的时间刻度**（跨了几个晚上），不引入小时／天数常数」；
 *   - 「**激活没有冷却**：同一个情景里被反复提起，每次都计数 ⇒ 分母被摊薄 ⇒ 曲线变平」；
 *   - 「久不激活 ⇒ 日界数一直涨 ⇒ 越来越模糊」。
 * - 批任务 E1 简报：每个意群维护 `activationCount`（被点亮／被打进材料的次数，**无冷却**）与
 *   `idleDayBoundaries`（自上次激活以来跨过的日界数）；`act = 0 ⇒ readable = 0`（明确处理除零）；
 *   跨日界（**调用方给「跨了几个日界」**）⇒ 对所有**当日未被激活**的意群 `idle += 1`；
 *   被激活 ⇒ `act += 1`、`idle` **清零**；「纯函数，输入输出都显式」。
 *
 * ## 纪律
 * - **零模型**：不 import 任何 model／adapter／网络件；本件不调模型。
 * - **零魔数**：本件出现的数只有 `0`／`1`（＝计数起点与单次增量）与**调用方给的日界数**；
 *   **没有**阈值、没有小时／天数常数、没有半衰期、没有冷却时长。公式即 §七.1 原文。
 * - **纯函数**：不读时钟／环境／随机；同输入**逐字**同输出；**返回新对象**，入参一个字段都不改（冻结）。
 *   时间只以**日界数**形式进入（调用方数好跨了几个晚上再给），本件不取 `Date.now()`、不判昼夜。
 * - **不静默**：非法计数（负数／非整数）、重复键、日界数为负／非整数一律**抛**（`[subconscious] …`），
 *   不兜底、不补默认值、不静默去重。
 *
 * ## 本批**未接**（如实申报，不假装有依据）
 * - **意群身份**沿用 `model.ts` 的既有口径 `sentenceId + '@' + start`（意群没有独立 id；同句内以 `start` 为身份），
 *   本件**不新增**意群字段、不改 `SenseGroup` 一行（两个计数**不塞进** `SenseGroup.f`，也不改 `f`）。
 * - **`▓` 侵蚀与三态**不在本单（E2 `erode.ts`）；本件只给比例，不给字。
 * - **删除／淘汰**不在本单（E3 `prune.ts`）；**读出过滤**不在本单（E4 `recall.ts`）。
 * - **「日界」怎么数**不在本单：跨了几个晚上由调用方给（本件既不读时钟也不知昼夜）。
 */

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 〔H151〕校验通过后**原地深度冻结**一个值（数组／对象逐层）。
 *
 * 为什么在这里冻：本模块的口径是「只读 ＋ 返回新对象」，但读盘得到的台账是普通 JSON 对象——
 * 只要它们没冻结，WeakSet 就不能记「已校验」（对象随时可能被改写，跳过校验会降安全性）。
 * 先冻再记 ⇒ 热路径 O(1) 返回，而**判据不降**：冻结是逐字段校验**通过之后**才做的。
 */
function deepFreeze<T>(value: T, seen: Set<object> = new Set<object>()): T {
  if (value === null || typeof value !== 'object') return value;
  const object = value as unknown as object;
  if (seen.has(object)) return value;
  seen.add(object);
  for (const key of Object.keys(value as Record<string, unknown>)) {
    deepFreeze((value as Record<string, unknown>)[key], seen);
  }
  if (!Object.isFrozen(object)) Object.freeze(object);
  return value;
}

function assertCount(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数：${JSON.stringify(value)}`);
  if (value < 0) fail(`${where} 须为非负整数（计数）：${value}`);
  return value;
}

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

/** 非负整数（日界可跨 0 个＝同一天，故下界 0；上界不设——日界数只由调用方数）。 */
function assertDayBoundaries(value: unknown, where: string): number {
  return assertCount(value, where);
}

// ─────────────────────────────────────────────────────────────────────────────
// 形状
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 意群的**身份**（与 `model.ts` 的 `senseGroupKey` 同一口径：意群无独立 id，同句内以 `start` 为身份）。
 * 本件用它把「两个计数」挂到某个意群上，**不动 `SenseGroup` 结构**。
 */
export interface SenseRef {
  readonly sentenceId: string;
  readonly start: number;
}

/**
 * 一个意群的可读度**计数记录**——本件只认这两个计数（§七.1 的分子与分母右半）。
 * - `activationCount`：被点亮／被打进材料的次数（**无冷却**：同一情景里反复提起，每次都算）；
 * - `idleDayBoundaries`：自上次激活以来跨过的**日界数**（唯一时间刻度；不含小时／天数）。
 */
export interface ReadabilityRecord {
  readonly sentenceId: string;
  readonly start: number;
  readonly activationCount: number;
  readonly idleDayBoundaries: number;
}

const RECORD_KEYS: readonly string[] = ['sentenceId', 'start', 'activationCount', 'idleDayBoundaries'];

/** 〔H151〕键串**预计算常量**（原来每次调用都 `Object.keys().sort().join()` 现算一遍）。 */
const RECORD_KEYS_WANT = [...RECORD_KEYS].sort().join(',');

/**
 * 可读度台账（内存态，**不落盘**）。
 * - `records`：逐意群的计数记录（顺序＝登记序，只影响读数排列，不参与判断）；
 * - `activatedThisDay`：**当日**已被激活的意群键（§七.1「对所有**当日未被激活**的意群 `idle += 1`」）——
 *   它是**日内的布尔事实集合**，不是第三个计数；跨过一个日界后由 `crossDayBoundaries` 清空。
 *
 * **接口口径：只读 ＋ 返回新对象**（无 mutation、无副作用）。
 */
export interface ReadabilityLedger {
  readonly records: readonly ReadabilityRecord[];
  readonly activatedThisDay: readonly string[];
}

const LEDGER_KEYS: readonly string[] = ['records', 'activatedThisDay'];

/** 〔H151〕键串**预计算常量**（同上；这两条校验在热路径上每轮被调上千次）。 */
const LEDGER_KEYS_WANT = [...LEDGER_KEYS].sort().join(',');

/**
 * 〔H151〕**已校验对象**的三个 WeakSet。
 *
 * 口径（不改判据）：只有**冻结**对象才记标记——冻结后键集与值都不可能再变，故「校验过一次」
 * 对同一个对象恒成立；**未冻结对象不进集合**，每次都走完整校验（安全不降）。
 * 键校验本身仍是逐字相同的那一套（键集相等 + 逐字段值校验），只是不再重复做。
 */
const validatedRecords = new WeakSet<object>();
const validatedLedgers = new WeakSet<object>();

/** 意群身份键：`sentenceId@start`（逐字沿用 `model.ts` 的 `senseGroupKey`）。 */
export function senseKey(sentenceId: string, start: number): string {
  assertText(sentenceId, 'senseKey.sentenceId');
  if (typeof start !== 'number' || !Number.isInteger(start) || start < 0) {
    fail(`senseKey.start 须为非负整数：${JSON.stringify(start)}`);
  }
  return `${sentenceId}@${start}`;
}

function keyOf(record: ReadabilityRecord): string {
  return `${record.sentenceId}@${record.start}`;
}

/** 冻结一条记录（校验通过后）。已冻结的记录**原样返回**（不可变对象，重包一层只是白造对象）。 */
function frozenRecord(record: ReadabilityRecord): ReadabilityRecord {
  if (Object.isFrozen(record)) return record;
  return Object.freeze({
    sentenceId: record.sentenceId,
    start: record.start,
    activationCount: record.activationCount,
    idleDayBoundaries: record.idleDayBoundaries,
  });
}

/** 断言一条记录：键齐（不多不少）、两个计数为非负整数。 */
export function assertReadabilityRecord(value: unknown): asserts value is ReadabilityRecord {
  if (!isRecord(value)) fail(`可读度记录不是对象：${JSON.stringify(value)}`);
  if (validatedRecords.has(value)) return;
  const actual = Object.keys(value).sort().join(',');
  const want = RECORD_KEYS_WANT;
  if (actual !== want) fail(`可读度记录键不符（应为 ${want}）：${actual}`);
  assertText(value.sentenceId, '可读度记录.sentenceId');
  assertCount(value.start, '可读度记录.start');
  assertCount(value.activationCount, '可读度记录.activationCount');
  assertCount(value.idleDayBoundaries, '可读度记录.idleDayBoundaries');
  deepFreeze(value);
  validatedRecords.add(value);
}

/** 构造一条记录：校验后**冻结**；不补默认值、不夹取、不改口径。 */
export function makeReadabilityRecord(input: ReadabilityRecord): ReadabilityRecord {
  assertReadabilityRecord(input);
  return frozenRecord(input);
}

/** 断言台账：键齐、记录逐条合法、记录键不重复、`activatedThisDay` 里的键都指向已登记的意群。 */
export function assertReadabilityLedger(value: unknown): asserts value is ReadabilityLedger {
  if (!isRecord(value)) fail(`可读度台账不是对象：${JSON.stringify(value)}`);
  if (validatedLedgers.has(value)) return;
  const actual = Object.keys(value).sort().join(',');
  const want = LEDGER_KEYS_WANT;
  if (actual !== want) fail(`可读度台账键不符（应为 ${want}）：${actual}`);
  if (!Array.isArray(value.records)) fail(`可读度台账.records 须为数组：${JSON.stringify(value.records)}`);
  if (!Array.isArray(value.activatedThisDay)) {
    fail(`可读度台账.activatedThisDay 须为数组：${JSON.stringify(value.activatedThisDay)}`);
  }
  let allFrozen = Object.isFrozen(value) && Object.isFrozen(value.records) && Object.isFrozen(value.activatedThisDay);
  const keys = new Set<string>();
  for (const record of value.records as readonly unknown[]) {
    assertReadabilityRecord(record);
    if (!Object.isFrozen(record)) allFrozen = false;
    const key = keyOf(record);
    if (keys.has(key)) fail(`可读度台账含重复记录：${JSON.stringify(key)}`);
    keys.add(key);
  }
  const dayKeys = new Set<string>();
  for (const key of value.activatedThisDay as readonly unknown[]) {
    assertText(key, '可读度台账.activatedThisDay[]');
    if (dayKeys.has(key as string)) fail(`可读度台账.activatedThisDay 含重复项：${JSON.stringify(key)}`);
    dayKeys.add(key as string);
    if (!keys.has(key as string)) fail(`可读度台账.activatedThisDay 指向未登记的意群：${JSON.stringify(key)}`);
  }
  // 〔H151〕全量校验已过 ⇒ 冻结整张台账（含记录与两个数组），随后记「已校验」。
  if (!allFrozen) deepFreeze(value);
  for (const record of value.records as readonly unknown[]) {
    if (isRecord(record)) validatedRecords.add(record);
  }
  validatedLedgers.add(value);
}

/**
 * 〔H151〕台账键索引：`sentenceId@start` → 记录**及其在 `records` 里的下标**。
 *
 * 修前 `findRecord`／`readabilityOfSense`／`registerSenseGroup`／`activateSenseGroup` 每取一条记录都
 * 线性扫全表（真库 2043 条 × 每轮 2000+ 次 ⇒ 千万级字符串比较）。索引只**加速定位**：
 * 返回的记录与下标与线性查找逐字相同（台账已过 `assertReadabilityLedger`，键唯一）。
 * 只缓存**冻结**台账（不可变 ⇒ 索引不会失真）。
 */
interface LedgerKeyEntry {
  readonly record: ReadabilityRecord;
  readonly index: number;
}
const ledgerKeyIndexes = new WeakMap<object, ReadonlyMap<string, LedgerKeyEntry>>();

function keyIndexIn(ledger: ReadabilityLedger): ReadonlyMap<string, LedgerKeyEntry> {
  const cached = ledgerKeyIndexes.get(ledger);
  if (cached !== undefined) return cached;
  const map = new Map<string, LedgerKeyEntry>();
  ledger.records.forEach((record, index) => {
    const key = keyOf(record);
    if (!map.has(key)) map.set(key, { record, index });
  });
  if (Object.isFrozen(ledger) && Object.isFrozen(ledger.records)) ledgerKeyIndexes.set(ledger, map);
  return map;
}

function frozenLedger(ledger: ReadabilityLedger): ReadabilityLedger {
  const frozen = Object.freeze({
    records: Object.freeze(ledger.records.map(frozenRecord)),
    activatedThisDay: Object.freeze([...ledger.activatedThisDay]),
  });
  // 〔H151〕本函数是模块内**唯一**的台账造法：入参台账已过断言，记录逐条是冻结记录或由 `activate`
  // 从冻结记录按 §七.1 造出的记录，`activatedThisDay` 的指向在调用方已经判过 ⇒ 产物按构造即合法，
  // 直接记「已校验」（省掉每次派生台账再扫一遍 2043 条）。**外部**构造的台账不在集合里，照旧全量校验。
  validatedLedgers.add(frozen);
  return frozen;
}

/** 空台账（唯一合法起点；不内建任何默认条目、不预登记任何意群）。 */
export function createLedger(): ReadabilityLedger {
  return Object.freeze({ records: Object.freeze([]), activatedThisDay: Object.freeze([]) });
}

// ─────────────────────────────────────────────────────────────────────────────
// 公式（§七.1 原文；只有这一处算比例）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **可读度**＝`act ÷ (act + idle)`（§七.1 原文；比例，天然 0–1）。
 *
 * 除零的明确处理（简报要求「明确处理」）：`act === 0` ⇒ **`0`**。
 * 理由（不新造口径）：act＝0 时分子为 0，且「一次都没点亮过」在 §七 里就是最模糊的一端——
 * 但 `idle === 0` 时 `0 ÷ 0` 无定义，故**一律取 `0`**（不看 idle），这是本件对除零的**唯一**规定。
 * 本件**不设**任何「低于 X 就算读不出」的阈值——那是 E2／E3 的事，本件只给比例。
 */
export function readabilityOf(activationCount: number, idleDayBoundaries: number): number {
  const act = assertCount(activationCount, 'readabilityOf.activationCount');
  const idle = assertDayBoundaries(idleDayBoundaries, 'readabilityOf.idleDayBoundaries');
  if (act === 0) return 0;
  return act / (act + idle);
}

/** 一条记录的可读度（＝`readabilityOf(record.activationCount, record.idleDayBoundaries)`）。 */
export function readabilityOfRecord(record: ReadabilityRecord): number {
  assertReadabilityRecord(record);
  return readabilityOf(record.activationCount, record.idleDayBoundaries);
}

// ─────────────────────────────────────────────────────────────────────────────
// 单条记录的两种事件（§七.1 的两句话逐条落成两个纯函数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **被激活**（§七.1「激活没有冷却」）：`act += 1`、**`idle` 清零**。
 *
 * 「无冷却」的实际含义：同一情景里被反复提起 ⇒ **每次都算**（同一日连点 5 次 ⇒ `act = 5`），
 * `idle` 每次都被清回 0，因此分母不会因为「短时间内重复」而增厚——曲线变平靠的是分子变大。
 * 返回**新冻结记录**；入参不动。
 */
export function activate(record: ReadabilityRecord): ReadabilityRecord {
  assertReadabilityRecord(record);
  return frozenRecord({
    sentenceId: record.sentenceId,
    start: record.start,
    activationCount: record.activationCount + 1,
    idleDayBoundaries: 0,
  });
}

/**
 * **跨过日界**（§七.1「久不激活 ⇒ 日界数一直涨」）：`idle += 1`。
 *
 * 只由 `crossDayBoundaries` 在「该意群**当日未被激活**」时调用；本函数本身不做「当日有没有被激活」的判断
 * （那是台账层的事），因此可单独用来复算（外部仪器可直接调它对账）。
 */
export function crossOneDayBoundary(record: ReadabilityRecord): ReadabilityRecord {
  assertReadabilityRecord(record);
  return frozenRecord({
    sentenceId: record.sentenceId,
    start: record.start,
    activationCount: record.activationCount,
    idleDayBoundaries: record.idleDayBoundaries + 1,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 台账层（输入输出都显式；每次都返回新台账）
// ─────────────────────────────────────────────────────────────────────────────

/** 登记一个意群（计数从 `0`／`0` 起算；已登记 ⇒ 原样返回**新台账**，幂等、不报错、不清零）。 */
export function registerSenseGroup(ledger: ReadabilityLedger, ref: SenseRef): ReadabilityLedger {
  assertReadabilityLedger(ledger);
  const key = senseKey(ref.sentenceId, ref.start);
  if (keyIndexIn(ledger).has(key)) return frozenLedger(ledger);
  return frozenLedger({
    records: [
      ...ledger.records,
      {
        sentenceId: ref.sentenceId,
        start: ref.start,
        activationCount: 0,
        idleDayBoundaries: 0,
      },
    ],
    activatedThisDay: [...ledger.activatedThisDay],
  });
}

/**
 * 台账里**激活**一个意群：`act += 1`、`idle` 清零，并把它记进 `activatedThisDay`
 * （供此后 `crossDayBoundaries` 判「当日未被激活」）。未登记的意群**就地登记**（首点亮从 `0`／`0` 起算）。
 */
export function activateSenseGroup(ledger: ReadabilityLedger, ref: SenseRef): ReadabilityLedger {
  assertReadabilityLedger(ledger);
  const key = senseKey(ref.sentenceId, ref.start);
  const hit = keyIndexIn(ledger).get(key);
  const index = hit === undefined ? -1 : hit.index;
  const base: ReadabilityRecord =
    hit === undefined
      ? { sentenceId: ref.sentenceId, start: ref.start, activationCount: 0, idleDayBoundaries: 0 }
      : hit.record;
  const next = activate(base);
  const records = [...ledger.records];
  if (index < 0) records.push(next);
  else records[index] = next;
  return frozenLedger({
    records,
    activatedThisDay: ledger.activatedThisDay.includes(key)
      ? [...ledger.activatedThisDay]
      : [...ledger.activatedThisDay, key],
  });
}

/**
 * 一次激活多个意群（顺序无关）。
 * 〔H151〕逐条激活的**结果逐字相同**（同序、同幂等、同 `activatedThisDay` 去重），但只造 **一份**新台账、
 * 只做一遍键索引：修前每次 `activateSenseGroup` 都复制／重校验整张 2043 条台账 ⇒ 激活 N 个＝O(N²)。
 */
export function activateSenseGroups(
  ledger: ReadabilityLedger,
  refs: readonly SenseRef[],
): ReadabilityLedger {
  assertReadabilityLedger(ledger);
  if (refs.length === 0) return ledger;
  const records = [...ledger.records];
  const byKey = new Map<string, number>();
  records.forEach((record, index) => {
    const key = keyOf(record);
    if (!byKey.has(key)) byKey.set(key, index);
  });
  const dayKeys = [...ledger.activatedThisDay];
  const daySet = new Set(dayKeys);
  for (const ref of refs) {
    const key = senseKey(ref.sentenceId, ref.start);
    const at = byKey.get(key);
    const base: ReadabilityRecord = at === undefined
      ? { sentenceId: ref.sentenceId, start: ref.start, activationCount: 0, idleDayBoundaries: 0 }
      : (records[at] as ReadabilityRecord);
    const next = activate(base);
    if (at === undefined) {
      byKey.set(key, records.length);
      records.push(next);
    } else {
      records[at] = next;
    }
    if (!daySet.has(key)) {
      daySet.add(key);
      dayKeys.push(key);
    }
  }
  return frozenLedger({ records, activatedThisDay: dayKeys });
}

/**
 * **跨过 `dayBoundariesCrossed` 个日界**（§七.1「日界数是唯一的时间刻度」）：
 * 对所有**当日未被激活**的意群 `idle += dayBoundariesCrossed`（跨 1 个日界即 `+1`，与简报逐字同向）；
 * `activatedThisDay` 里那些意群**不动**（当日激活过的，本日不清算），随后**清空**该集合（新的一天从空集起）。
 *
 * - `dayBoundariesCrossed === 0` ⇒ **不做任何事，原样返回同一台账**（没跨日界＝还在同一天，不清当日集合）；
 * - 负数／非整数 ⇒ 抛（日界数只由调用方数，本件不猜）。
 */
export function crossDayBoundaries(ledger: ReadabilityLedger, dayBoundariesCrossed: number): ReadabilityLedger {
  assertReadabilityLedger(ledger);
  const crossed = assertDayBoundaries(dayBoundariesCrossed, 'crossDayBoundaries.dayBoundariesCrossed');
  if (crossed === 0) return ledger;
  const activated = new Set(ledger.activatedThisDay);
  const records = ledger.records.map((record) =>
    activated.has(keyOf(record))
      ? frozenRecord(record)
      : frozenRecord({
          sentenceId: record.sentenceId,
          start: record.start,
          activationCount: record.activationCount,
          idleDayBoundaries: record.idleDayBoundaries + crossed,
        }),
  );
  return frozenLedger({ records, activatedThisDay: [] });
}

/** 取一条记录（不存在 ⇒ `undefined`，不抛：未登记＝还没进计量）。 */
export function findRecord(
  ledger: ReadabilityLedger,
  ref: SenseRef,
): ReadabilityRecord | undefined {
  assertReadabilityLedger(ledger);
  const key = senseKey(ref.sentenceId, ref.start);
  return keyIndexIn(ledger).get(key)?.record;
}

/**
 * 取一个意群的**可读度**（未登记 ⇒ `readabilityOf(0, 0)` ＝ `0`，**不发明默认值**：
 * 「还没被点亮过」与「act=0」是同一件事，公式已定义）。
 */
export function readabilityOfSense(ledger: ReadabilityLedger, ref: SenseRef): number {
  assertReadabilityLedger(ledger);
  const key = senseKey(ref.sentenceId, ref.start);
  const record = keyIndexIn(ledger).get(key)?.record;
  if (record === undefined) return readabilityOf(0, 0);
  return readabilityOfRecord(record);
}

/** 台账的逐条读数（外部仪器可据此对账；顺序＝登记序，**不排序、不截断**）。 */
export interface ReadabilityReading {
  readonly key: string;
  readonly sentenceId: string;
  readonly start: number;
  readonly activationCount: number;
  readonly idleDayBoundaries: number;
  readonly readable: number;
}

/** 一次取全量读数（返回新冻结数组；不改台账）。 */
export function readingsOf(ledger: ReadabilityLedger): readonly ReadabilityReading[] {
  assertReadabilityLedger(ledger);
  return Object.freeze(
    ledger.records.map((record) =>
      Object.freeze({
        key: keyOf(record),
        sentenceId: record.sentenceId,
        start: record.start,
        activationCount: record.activationCount,
        idleDayBoundaries: record.idleDayBoundaries,
        readable: readabilityOfRecord(record),
      }),
    ),
  );
}
