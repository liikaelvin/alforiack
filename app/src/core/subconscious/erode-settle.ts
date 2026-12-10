/**
 * core/subconscious/erode-settle.ts —— W1′「日界结算：可读度 → 侵蚀重算 → 写回状态」（H8·F2）
 *
 * ## 缺的是哪一环（本件补的就是它）
 * 修前：`dayboundary.ts` 只把 `idle` 推到台账里（`readability.records[]`），`erode.ts` 只在**读取那一刻**按台账
 * 现算 `▓`，而 `SenseGroup.f`（`model.ts`「`f`：烂度，0–1 比例」）自 `ingest.ts` 起恒为 `0`、**再没有任何人重算**。
 * ⇒ 「日界 → idle → 可读度 → 侵蚀文本」这条链在**落盘状态**上是断的：状态里既没有当日的侵蚀文本，
 *   也没有一份「按当前可读度算出来的 `f`」。本件把这一环接上：**结算一次日界 ⇒ 重算每个意群的可读度与侵蚀文本
 *   （`erode`／`erodeByReadable` 真跑）⇒ 把结果（`SenseGroup.f` ＋ 台账 ＋ `settledAt`）写进状态**。
 *
 * ## 口径出处（不新造；两条公式都只有一处实现）
 * - `team/memory-v2-structure.md` **§七.1**：可读度＝`act ÷ (act + idle)` ⇒ 实现在 `readability.ts:readabilityOf`
 *   （含「`act === 0` ⇒ `0`」的除零口径），本件**只调用**、不重算。
 * - §七.3：侵蚀比例＝`1 − 可读度` ⇒ 实现在 `erode.ts:erosionRatioOf`；置换与三态 ⇒ `erode.ts:erodeByReadable`
 *   ＋ `read-state.ts:readStateOfText`（「以字为准」的唯一判据）。本件**只调用**，一字不改。
 * - §七.1「日界数是唯一的时间刻度」：跨几个日界**由调用方给**（`dayboundary.ts` 的既有入参），本件**不数天数**、
 *   不读时钟、不判昼夜。
 *
 * ## 写回的三个字段（都在既有 schema 内，**不新增键、不升 schema**）
 * | 状态里的位置 | 重算后写什么 |
 * |---|---|
 * | `store.senseGroups[].f` | `1 − 可读度`（§七.3 的侵蚀比例本身） |
 * | `readability` | `driveDayBoundary` 的产物（`idle += crossed`、清空当日集合） |
 * | `settledAt` | 本次结算时刻（＝入参 `now`） |
 * ⇒ 形状仍是 `subconscious-state/v1`（`state-file.ts` 的四个键），**旧状态文件照读**、无需迁移。
 *
 * ## 纪律
 * - **零模型／零魔数**：本件出现的数只有 `0`／`1`（端点与单次增量）与调用方给的值；**没有**阈值、没有样本量、
 *   没有「低于 X 算读不出」（那由 `read-state.ts` 按字判）。
 * - **纯函数＋一处 IO 包装**：`erosionReadingsOf`／`settleDayBoundary`／`assertErosionMonotone` 全纯、
 *   入参一个字段都不改（返回新冻结对象）；只有 `settleDayBoundaryFile` 读一次盘、写一次盘。
 *   〔H36·T1 订正〕**写不经本件**：落盘交 `state-file.ts:writeSubconsciousStateAtomic`，
 *   那里再交**装配点注入的写口** `SubconsciousIo`（`core/main.ts:MainIo.writeText` 是唯一写手）；
 *   本件零 `node:fs` 写调用，缺注入 ⇒ 抛 `MissingSubconsciousIoError` 并点名。
 * - **不静默**：非对象／非有限数／日界数为负或非整数／台账与意群对不上 ⇒ 抛（`[subconscious] …`），
 *   不兜底、不夹取、不补默认值。
 *
 * ## 团队构造（设计件未给，本件显式标注；不是所有者口径）
 * 1. **重算范围＝全部意群**（不是只算 `advancedKeys`）：`f` 必须处处与台账一致，否则「本轮被激活过、`idle` 没涨」
 *    的意群会留着一个陈旧的 `f`。遍历顺序＝`store.senseGroups` 的存储序，**不排序**（读数要能逐条对账）。
 * 2. **首次结算的 `lastSettledAt`**：`state.settledAt === null`（还没结算过）⇒ 取本次 `now` 作为上次结算时刻
 *    （**不发明历史时刻**；跨几个日界仍由调用方给，本件不推算天数）。
 * 3. **`atFloor`（「已到底」）**：`state === 'unreadable'`（按 `read-state.ts` 的字判据，一个可读字都不剩）⇒ `true`。
 *    它是读数／标记，不是判据；「已到底就允许持平」的读法写在 `assertErosionMonotone` 的注释里。
 * 4. **`erodedChars`（`▓` 字数）**：直接数**产出文本**里 `▓` 的个数（不是 `replacedCount`——原文自带 `▓` 时两者不等）。
 *
 * ## 本批**未接**（如实申报，不假装有依据）
 * - **产品链上没有日界调用点**：`driveDayBoundary`／本件在 `app/src/**` 里仍无调用者；真正该调的地方是
 *   `adapters/**`（回合首日切／跨日结算）与 `core/pipeline.ts`，都**不在本单写域**（F1 在改 `pipeline.ts`）。
 *   本件只提供**可调用的唯一结算入口**，并在报告里标明未接线。
 * - **`act`（激活次数）在本仓没有任何写入口**：`readability.activateSenseGroup` 无产品调用者 ⇒ 真盘 33 个意群
 *   `act` 恒 `0` ⇒ 可读度恒 `0` ⇒ 首次结算后**全部意群就在底（`atFloor`）**，此后日界只能持平。
 *   本件**不代激活**（谁点亮谁激活是读取侧的事），此点已列报告未决项。
 * - 删除／淘汰（`prune.ts`）、读出过滤（`recall.ts`）、涌现（`shadow-read.ts`）本件都不碰。
 */

import { driveDayBoundary } from './dayboundary.js';
import { erodeByReadable, erosionRatioOf, replaceableCountOf } from './erode.js';
import { assertStore, makeSenseGroup, type SenseGroup, type Store } from './model.js';
import { ERODED_CHAR, type ReadState } from './read-state.js';
import { readabilityOfSense, senseKey, type ReadabilityLedger, type SenseRef } from './readability.js';
import {
  makeSubconsciousState,
  readSubconsciousState,
  writeSubconsciousStateAtomic,
  type SubconsciousState,
} from './state-file.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function assertFiniteTime(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数（绝对秒）：${JSON.stringify(value)}`);
  return value;
}

function assertDayBoundaries(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value)) fail(`${where} 须为整数：${JSON.stringify(value)}`);
  if (value < 0) fail(`${where} 须为非负整数（日界数）：${value}`);
  return value;
}

/** 一段文本里 `▓` 的个数（＝「▓ 字数」这个读数；空白不算，原文自带的 `▓` 也算）。 */
export function erodedCharCountOf(text: string): number {
  if (typeof text !== 'string' || text === '') fail(`erodedCharCountOf.text 须为非空串：${JSON.stringify(text)}`);
  let count = 0;
  for (const char of text) if (char === ERODED_CHAR) count += 1;
  return count;
}

// ─────────────────────────────────────────────────────────────────────────────
// 读数（每个意群一份；纯函数）
// ─────────────────────────────────────────────────────────────────────────────

/** 一个意群在**当前台账**下的侵蚀读数（全部由既有件算得，本件不复算任何比例）。 */
export interface ErosionReading {
  /** `sentenceId@start`（`readability.senseKey` 的既有口径）。 */
  readonly key: string;
  readonly sentenceId: string;
  readonly start: number;
  /** 可读度（`readability.ts:readabilityOfSense`）。 */
  readonly readable: number;
  /** 侵蚀比例（＝`1 − 可读度`，`erode.ts:erosionRatioOf`）——也就是要写回 `SenseGroup.f` 的值。 */
  readonly erosionRatio: number;
  /** 三态（`erode` 的产出，底在 `read-state.ts`）。 */
  readonly state: ReadState;
  /** 侵蚀文本（`erode` 的产出；本件不改写原文）。 */
  readonly text: string;
  /** 可替换字数（分母）。 */
  readonly replaceableCount: number;
  /** 被换成 `▓` 的字数（分子）。 */
  readonly replacedCount: number;
  /** 产出文本里 `▓` 的个数（「▓ 字数」读数）。 */
  readonly erodedChars: number;
  /** 「已到底」：三态＝`unreadable`（一个可读字都不剩）。见文件头团队构造第 3 条。 */
  readonly atFloor: boolean;
}

function frozenReading(reading: ErosionReading): ErosionReading {
  return Object.freeze({ ...reading });
}

/**
 * 一个意群在给定台账下的侵蚀读数：可读度问 E1（`readabilityOfSense`），三态与 `▓` 文本问 E2
 * （`erodeByReadable`），`▓` 字数直接数产出文本。
 *
 * 全空白意群（一个可替换字都没有）：`erode` 明文抛 ⇒ 此处按定义给出读数（无字可换、也无字可读 ⇒
 * `unreadable`／`atFloor`），**不把「无字可换」误当「可读」**（与 `erode.ts:erosionStateOf` 同一处理）。
 */
export function erosionReadingOf(group: SenseGroup, ledger: ReadabilityLedger): ErosionReading {
  const readable = readabilityOfSense(ledger, { sentenceId: group.sentenceId, start: group.start });
  const ratio = erosionRatioOf(readable);
  const base = {
    key: senseKey(group.sentenceId, group.start),
    sentenceId: group.sentenceId,
    start: group.start,
    readable,
    erosionRatio: ratio,
  };
  if (replaceableCountOf(group.text) === 0) {
    return frozenReading({
      ...base,
      state: 'unreadable',
      text: group.text,
      replaceableCount: 0,
      replacedCount: 0,
      erodedChars: 0,
      atFloor: true,
    });
  }
  const result = erodeByReadable(group.text, readable);
  return frozenReading({
    ...base,
    state: result.state,
    text: result.text,
    replaceableCount: result.replaceableCount,
    replacedCount: result.replacedCount,
    erodedChars: erodedCharCountOf(result.text),
    atFloor: result.state === 'unreadable',
  });
}

/** 一份状态里**全部意群**的侵蚀读数（重算，不读 `f`；顺序＝`store.senseGroups` 的存储序）。 */
export function erosionReadingsOf(state: SubconsciousState): readonly ErosionReading[] {
  return Object.freeze(state.store.senseGroups.map((group) => erosionReadingOf(group, state.readability)));
}

/** 一组读数的合计（交报告／判据用；只报事实，不判好坏）。 */
export interface ErosionTotals {
  readonly groupCount: number;
  readonly replaceableCount: number;
  readonly replacedCount: number;
  readonly erodedChars: number;
  readonly atFloorCount: number;
  readonly unreadableCount: number;
  readonly halfCount: number;
  readonly readableCount: number;
}

/** 合计一份读数（不排序、不截断。）。
 */
export function erosionTotalsOf(readings: readonly ErosionReading[]): ErosionTotals {
  let replaceableCount = 0;
  let replacedCount = 0;
  let erodedChars = 0;
  let atFloorCount = 0;
  let unreadableCount = 0;
  let halfCount = 0;
  let readableCount = 0;
  for (const reading of readings) {
    replaceableCount += reading.replaceableCount;
    replacedCount += reading.replacedCount;
    erodedChars += reading.erodedChars;
    if (reading.atFloor) atFloorCount += 1;
    if (reading.state === 'unreadable') unreadableCount += 1;
    else if (reading.state === 'half') halfCount += 1;
    else readableCount += 1;
  }
  return Object.freeze({
    groupCount: readings.length,
    replaceableCount,
    replacedCount,
    erodedChars,
    atFloorCount,
    unreadableCount,
    halfCount,
    readableCount,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 结算（日界 → 重算 → 写回状态）
// ─────────────────────────────────────────────────────────────────────────────

/** 一次结算的入参（**台账不在这里给**：一律取状态里那一份，免得两边不是同一份）。 */
export interface SettleDayBoundaryRequest {
  /** 本次结算时刻（绝对秒；调用方统一单位）。 */
  readonly now: number;
  /** 这段区间跨过的日界数（调用方按日历数好；`0`＝同一天）。 */
  readonly dayBoundariesCrossed: number;
  /** 本轮被激活的意群（`idle` 不清算；由读取侧激活后给，本件不代激活）。 */
  readonly activatedThisRound: readonly SenseRef[];
}

/** 一次结算的结果（全是新冻结对象；入参状态一字不改）。 */
export interface SettleDayBoundaryResult {
  /** 结算后**已装好重算结果**的新状态（`f`／台账／`settledAt` 都已经写进去，可直接原子落盘）。 */
  readonly state: SubconsciousState;
  /** 逐意群的侵蚀读数（顺序＝`store.senseGroups`）。 */
  readonly readings: readonly ErosionReading[];
  readonly totals: ErosionTotals;
  /** 本次 `idle += crossed` 的意群键（`driveDayBoundary` 的原样产物）。 */
  readonly advancedKeys: readonly string[];
  readonly dayBoundariesCrossed: number;
  readonly previousSettledAt: number;
  readonly settledAt: number;
}

function assertSettleRequest(value: unknown): asserts value is SettleDayBoundaryRequest {
  if (!isRecord(value)) fail(`日界结算入参不是对象：${JSON.stringify(value)}`);
  assertFiniteTime(value.now, '日界结算入参.now');
  assertDayBoundaries(value.dayBoundariesCrossed, '日界结算入参.dayBoundariesCrossed');
  if (!Array.isArray(value.activatedThisRound)) {
    fail(`日界结算入参.activatedThisRound 须为数组：${JSON.stringify(value.activatedThisRound)}`);
  }
}

/** 把重算出来的 `erosionRatio` 写回每个意群的 `f`（只改 `f` 一个字段；原文与偏移一字不动）。 */
function storeWithRefreshedF(store: Store, readings: readonly ErosionReading[]): Store {
  const byKey = new Map<string, ErosionReading>(readings.map((reading) => [reading.key, reading]));
  const senseGroups = store.senseGroups.map((group) => {
    const reading = byKey.get(senseKey(group.sentenceId, group.start));
    if (reading === undefined) {
      fail(`意群没有对应的侵蚀读数（读数量与 store 不一致）：${group.sentenceId}@${group.start}`);
    }
    if (reading.erosionRatio === group.f) return group;
    return makeSenseGroup({ ...group, f: reading.erosionRatio });
  });
  const next: Store = {
    details: store.details,
    senseGroups,
    points: store.points,
    scenes: store.scenes,
    // 〔H172·tp〕话题随 Store 走（非规范构造点漏一行＝每轮静默抹掉话题）。
    topics: store.topics,
  };
  assertStore(next);
  return Object.freeze({
    details: Object.freeze([...next.details]),
    senseGroups: Object.freeze([...senseGroups]),
    points: Object.freeze([...next.points]),
    scenes: Object.freeze([...next.scenes]),
    topics: Object.freeze([...next.topics]),
  });
}

/**
 * **一次日界结算＋侵蚀重算**（纯函数：不读盘、不写盘、不读时钟）。
 *
 * 步骤：`driveDayBoundary`（既有件，`idle += crossed`、清当日集合）→ 对**全部意群**重跑侵蚀
 * （`erodeReadingOf` → `erode`）→ 把 `1 − 可读度` 写回 `SenseGroup.f` → 组装新状态。
 * 返回的新状态可直接交给 `settleDayBoundaryFile`／`writeSubconsciousStateAtomic` 落盘。
 */
export function settleDayBoundary(
  state: SubconsciousState,
  request: SettleDayBoundaryRequest,
): SettleDayBoundaryResult {
  assertSettleRequest(request);
  const lastSettledAt = state.settledAt === null ? request.now : state.settledAt; // 团队构造第 2 条
  const day = driveDayBoundary({
    ledger: state.readability,
    now: request.now,
    lastSettledAt,
    dayBoundariesCrossed: request.dayBoundariesCrossed,
    activatedThisRound: request.activatedThisRound,
  });
  const readings = Object.freeze(
    state.store.senseGroups.map((group) => erosionReadingOf(group, day.ledger)),
  );
  const store = storeWithRefreshedF(state.store, readings);
  const next = makeSubconsciousState({
    schema: state.schema,
    store,
    readability: day.ledger,
    settledAt: day.settledAt,
  });
  return Object.freeze({
    state: next,
    readings,
    totals: erosionTotalsOf(readings),
    advancedKeys: day.advancedKeys,
    dayBoundariesCrossed: day.dayBoundariesCrossed,
    previousSettledAt: day.previousSettledAt,
    settledAt: day.settledAt,
  });
}

/**
 * **落盘版结算**：读状态（不在 ⇒ 空状态）→ `settleDayBoundary` → 原子写回同一个文件 → 回读断言。
 *
 * 写失败 ⇒ 抛（复用 `writeSubconsciousStateAtomic`，失败时目标文件不动）。这是本件唯一的 IO。
 * 〔H36·T1〕那一次写现在走**注入写口**（`SubconsciousIo.writeMemoryState` ⇒ `main.io.writeText('memory', …)`）；
 * 本件不 import `node:fs`，装配点没装写口 ⇒ 抛并点名（不兜底）。
 */
export function settleDayBoundaryFile(
  stateFile: string,
  request: SettleDayBoundaryRequest,
): SettleDayBoundaryResult & { readonly stateFile: string } {
  if (typeof stateFile !== 'string' || stateFile === '') {
    fail(`日界结算.stateFile 须为非空串：${JSON.stringify(stateFile)}`);
  }
  assertSettleRequest(request);
  const current = readSubconsciousState(stateFile);
  const result = settleDayBoundary(current, request);
  writeSubconsciousStateAtomic(stateFile, result.state);
  return Object.freeze({ ...result, stateFile });
}

// ─────────────────────────────────────────────────────────────────────────────
// 判据（本批硬要求：▓ 字数随日界单调；持平只许在「已到底」时）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * **判据：`state` 里落盘的 `f` 必须与台账算出的 `1 − 可读度` 逐一相等**（「重算接没接上」的判据）。
 *
 * 这一条是**一致性**判据，不是单调性判据：它直接问「状态里那个侵蚀比例，是不是按当前可读度算出来的」。
 * - 修前（`f` 自 `ingest.ts` 起恒 `0`、再没人重算）：`act=0` 的意群 `1 − 可读度 = 1 ≠ f = 0` ⇒ **必红**；
 * - 修后（结算时重算）：逐条相等 ⇒ 静默返回。
 *
 * 用 `===` 而不是容差比较：两边是**同一次减法**（`erosionRatioOf(readability)`）的结果，位级相同；
 * 设容差等于给「差一点没重算」开绿灯（本件不设阈值）。
 */
export function assertErosionConsistentWithLedger(state: SubconsciousState, where: string = '状态'): void {
  const readings = erosionReadingsOf(state);
  // 〔H151〕按 `sentenceId@start` 建一次索引（修前每条读数都在全表 `find` ⇒ O(n²)）。
  // 键形与 `readability.ts:senseKey` 同形；`assertStore` 已保证同键唯一，故取到的就是原来那条。
  const byKey = new Map<string, SenseGroup>();
  for (const item of state.store.senseGroups) {
    const key = `${item.sentenceId}@${item.start}`;
    if (!byKey.has(key)) byKey.set(key, item);
  }
  for (const reading of readings) {
    const group = byKey.get(`${reading.sentenceId}@${reading.start}`);
    if (group === undefined) fail(`${where}：读数 ${reading.key} 找不到对应意群`);
    if (group.f !== reading.erosionRatio) {
      fail(
        `${where}：意群 ${reading.key} 落盘的 f=${group.f} ≠ 1−可读度=${reading.erosionRatio}`
          + `（可读度 ${reading.readable}）——侵蚀没有按可读度重算（修前的旧行为）`,
      );
    }
  }
}

/**
 * **判据：`▓` 字数随日界单调不减**（§七.2「字不会真的回来」的方向判据）。
 *
 * - 逐键（两次读数的共同键）：`after.erodedChars >= before.erodedChars`；回退 ⇒ 抛（方向搞反／台账被改坏）。
 * - **持平是合法的**，本函数不把持平判红：持平有三种正经成因——① 该意群已到底（`atFloor`，报告要带这个标记）；
 *   ② 当日激活过 ⇒ 本次日界`不清算`（§七.1「对所有当日未被激活的意群 idle += 1」）；
 *   ③ 小意群按 `round` 取整饱和。**「重算有没有执行」不靠单调看，由 `assertErosionConsistentWithLedger` 判**
 *   （那个判据没有这三种豁免，修前的 `f ≡ 0` 必红）。
 */
export function assertErosionMonotone(
  before: readonly ErosionReading[],
  after: readonly ErosionReading[],
  where: string = '日界结算后',
): void {
  const beforeByKey = new Map<string, ErosionReading>(before.map((reading) => [reading.key, reading]));
  let compared = 0;
  for (const next of after) {
    const previous = beforeByKey.get(next.key);
    if (previous === undefined) continue;
    compared += 1;
    if (next.erodedChars < previous.erodedChars) {
      fail(
        `${where}：意群 ${next.key} 的 ▓ 字数回退（${previous.erodedChars} → ${next.erodedChars}）——`
          + '可逆性只能是补帧，字数不许减少（§七.2）',
      );
    }
  }
  if (compared === 0) fail(`${where}：没有可比对的意群（before／after 无共同键）`);
}

/** `assertErosionMonotone` 的顺序版：逐对比较一串结算读数（day0→day1→day2…）。 */
export function assertErosionSequenceMonotone(
  sequence: readonly (readonly ErosionReading[])[],
  where: string = '跨日序列',
): void {
  if (sequence.length < 2) fail(`${where}：至少要有两段读数才谈得上单调（实为 ${sequence.length} 段）`);
  for (let index = 1; index < sequence.length; index += 1) {
    const before = sequence[index - 1];
    const after = sequence[index];
    if (before === undefined || after === undefined) fail(`${where}：第 ${index} 段读数缺失`);
    assertErosionMonotone(before, after, `${where}[${index - 1}→${index}]`);
  }
}
