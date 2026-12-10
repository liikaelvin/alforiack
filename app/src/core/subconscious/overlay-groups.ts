/**
 * core/subconscious/overlay-groups.ts —— **可读意群集（`Uᵢ` 与 `U全部`）**：叠加 v2 的集合侧
 *
 * ## 口径（H88 修正单；判据见 `app/reports/h88-stacking-v2.md`）
 * - 叠加用**集合运算**：一条痕迹的 `Uᵢ` ＝**该痕迹里「不是读不出」的意群**的键集；`U全部` ＝ 参与叠加的
 *   各条痕迹的**全部**意群键的并集。`R = |∪Uᵢ| / |U全部|` 由 `core/numeric/overlay-v2.ts` 的
 *   `unionCoverage` 算（本件只产键集，**不算 R**）。
 * - **势**：`Lᵢ` 由调用方按「当次注意力焦点 ＋ 该意群被点亮次数」定，本件**不收 L**、不发明映射；
 *   本件只把调用方给的 `readable ∈ [0,1]` 喂给既有侵蚀链。
 *
 * ## 不新造（逐条指向既有判据，本件不复制第二份）
 * - **意群身份**：`sentenceId@start`，逐字用 `readability.ts:101` 的 `senseKey`
 *   （与 `model.ts:451-453` 的 `senseGroupKey` 同口径）。意群**没有独立 id**，本件**不另造**。
 * - **可读判据**：`erode.ts:311` 的 `erosionStateByReadable(text, readable)`（底是 `read-state.ts:101`
 *   按字判三态）；`state !== 'unreadable'` ⇒ 在集里（**含 `half`**：半烂还有可读字）。**不设阈值、不设魔数**。
 * - **点亮次数**：真来源是 `ReadabilityLedger.records[].activationCount`（`readability.ts:76-81`，无冷却）；
 *   本件**不读台账**（台账归调用方查），免得把「读过什么」和「怎么叠加」缠在一起。
 *
 * ## 纪律
 * - **不合并内容**：只持键与读数，**不改** `SenseGroup`／`Detail` 一个字段，不写回任何对象；
 * - **不改入参**：返回新对象；意群原样读、`f` 一字不用（`f` 是登记烂度，本件按**调用方给的 `readable`** 复算）；
 * - **无随机**：不读时钟／环境／随机；同输入逐字同输出；
 * - **不静默**：`groups` 非数组／为空、`readableOf` 非函数、`readableOf` 抛错或返回非有限／越 `[0,1]`、
 *   同一痕迹里键重复，一律抛（`[subconscious] …`，点名到键），不兜底、不补默认值。
 */

import type { SenseGroup } from './model.js';
import { assertSenseGroup } from './model.js';
import { senseKey } from './readability.js';
import { erodeByReadable, erosionStateByReadable, replaceableCountOf } from './erode.js';
import type { ReadState } from './read-state.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * 注入的**可读度**：`(意群, 序号) → readable ∈ [0,1]`。
 *
 * 生产链上它是「该意群的 `L + (1−L)·e^(−t/τ)`」（`L` 由焦点／点亮次数定，逐条自己的）；
 * 本件**不发明**这个映射，只要求调用方给数——缺注入即抛。
 */
export type ReadableOfGroup = (group: SenseGroup, index: number) => number;

/** 一个意群的读数（三态与侵蚀计数都是既有判据的原样回显，供对账）。 */
export interface GroupReadout {
  /** `sentenceId@start`（唯一身份）。 */
  readonly key: string;
  /** 调用方注入的可读度（原样回显）。 */
  readonly readable: number;
  /** 按字判的三态（`readable`／`half`／`unreadable`）。 */
  readonly state: ReadState;
  /** 该意群可替换字数（`erode.ts:179` 的既有读数）。 */
  readonly replaceableCount: number;
  /** 实际被换成 `▓` 的字数。 */
  readonly replacedCount: number;
}

/** 一条痕迹的意群集读数。 */
export interface TraceGroupsReading {
  /** `Uᵢ`＝可读（`state !== 'unreadable'`）意群的键，顺序＝意群序（不排序、不截断）。 */
  readonly keys: readonly string[];
  /** 该痕迹的**全部**意群键（`U全部` 的原料），顺序同上。 */
  readonly allKeys: readonly string[];
  /** 逐意群读数（与 `allKeys` 一一对应）。 */
  readonly readouts: readonly GroupReadout[];
  /** 读不出的键（`Uᵢ` 的补集；判据②要点名用）。 */
  readonly unreadableKeys: readonly string[];
}

/**
 * 校验一个痕迹的意群数组：必须是**非空数组**、逐条过 `assertSenseGroup`、键在**同一条痕迹内不重复**。
 * 空痕迹 ⇒ 抛（「一条痕迹一个意群都没有」不是「覆盖 0」的信号，是缺注入）。
 */
function requireGroups(value: unknown, where: string): readonly SenseGroup[] {
  if (!Array.isArray(value)) fail(`${where} 须为意群数组：${JSON.stringify(value)}`);
  const list = value as readonly unknown[];
  if (list.length === 0) fail(`${where} 为空数组：一条痕迹至少要有一个意群（缺注入即抛，不当空集兜底）`);
  const seen = new Set<string>();
  for (let index = 0; index < list.length; index += 1) {
    const group = list[index];
    assertSenseGroup(group);
    const key = senseKey(group.sentenceId, group.start);
    if (seen.has(key)) fail(`${where} 含重复意群键：${JSON.stringify(key)}`);
    seen.add(key);
  }
  return list as readonly SenseGroup[];
}

/**
 * **一条痕迹的可读意群集** `Uᵢ`：对每个意群取调用方给的 `readable`，走既有侵蚀链
 * （`erosionStateByReadable`，底为按字判三态），`state !== 'unreadable'` ⇒ 进集。
 *
 * - `readable=1` ⇒ 原文不动 ⇒ `readable` ⇒ **必在集**；
 * - `readable=0` ⇒ 可替换字全换 ⇒ `unreadable` ⇒ **必不在集**；
 * - 中间值**只回读数**（`state`／`replacedCount`），本件**不设**「多少算可读」的阈值。
 */
export function readableKeysOfTrace(groups: unknown, readableOf: unknown): TraceGroupsReading {
  const list = requireGroups(groups, '可读意群集.groups');
  if (typeof readableOf !== 'function') {
    fail(`可读意群集.readableOf 须为注入的函数：${JSON.stringify(readableOf)}`);
  }
  const fn = readableOf as ReadableOfGroup;
  const keys: string[] = [];
  const allKeys: string[] = [];
  const unreadableKeys: string[] = [];
  const readouts: GroupReadout[] = [];

  for (let index = 0; index < list.length; index += 1) {
    const group = list[index] as SenseGroup;
    const key = senseKey(group.sentenceId, group.start);
    const raw = fn(group, index);
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      fail(`可读意群集.readableOf(${index}) 须返回有限数：${JSON.stringify(raw)}；键=${key}`);
    }
    if (!(raw >= 0) || !(raw <= 1)) {
      fail(`可读意群集.readableOf(${index}) 须落在 [0,1]：${raw}；键=${key}`);
    }
    const state = erosionStateByReadable(group.text, raw);
    const replaceableCount = replaceableCountOf(group.text);
    const replacedCount = replaceableCount === 0 ? 0 : erodeByReadable(group.text, raw).replacedCount;
    allKeys.push(key);
    if (state !== 'unreadable') keys.push(key);
    else unreadableKeys.push(key);
    readouts.push(Object.freeze({ key, readable: raw, state, replaceableCount, replacedCount }));
  }

  return Object.freeze({
    keys: Object.freeze(keys),
    allKeys: Object.freeze(allKeys),
    readouts: Object.freeze(readouts),
    unreadableKeys: Object.freeze(unreadableKeys),
  });
}

/**
 * **`U全部`**：参与叠加的各条痕迹的**全部**意群键的并集（同一 scope；顺序＝首次出现序）。
 *
 * - 跨痕迹重复的键**并成一个**（这正是「两条痕迹说同一件事」的情形；不合并内容，只并键）；
 * - 同一条痕迹内部重复 ⇒ 抛（身份歧义，由 `readableKeysOfTrace` 的同一支判定）；
 * - `traces` 非数组／为空、任一条不是数组／为空 ⇒ 抛。
 */
export function allKeysOfTraces(traces: unknown): readonly string[] {
  if (!Array.isArray(traces)) fail(`U全部.traces 须为痕迹数组：${JSON.stringify(traces)}`);
  const list = traces as readonly unknown[];
  if (list.length === 0) fail('U全部.traces 为空数组：至少要一条痕迹（空集合不是「覆盖 0」的信号）');
  const union: string[] = [];
  const seen = new Set<string>();
  for (let index = 0; index < list.length; index += 1) {
    const groups = requireGroups(list[index], `U全部.traces[${index}]`);
    for (const group of groups) {
      const key = senseKey(group.sentenceId, group.start);
      if (seen.has(key)) continue;
      seen.add(key);
      union.push(key);
    }
  }
  return Object.freeze(union);
}
