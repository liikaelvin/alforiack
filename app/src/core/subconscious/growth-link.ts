/**
 * core/subconscious/growth-link.ts —— H19·W2「概念点 → 成长偏移」的**接线件**（新写，不改旧件）
 *
 * ## 它接的是什么（口径出处，逐条指出）
 * - `team/memory-v2-structure.md` §五末：「**信条 ≡ 概念级钩子**（等价，不是取消）：不设单独信条层；
 *   成长直接读其**强度与方向**。」⇒ 概念点（`level==='concept'`）就是信条来源。
 * - 既有的成长入口＝`core/memory/growth.ts:growthOffsetOf(creeds)`（B9，10 轴偏移）。
 *   本件**只把概念点翻成 `CreedGrowth[]` 再交给它**，不复制它的算法、不改它一行。
 * - 强度口径＝`point.ts:pointStrength`（`hitCount ÷ seenCount`，天然 0–1，见 §五「强度＝比例，不是拍出来的常数」）。
 *   本件不自算强度、不设衰减常数。
 *
 * ## 边界
 * - **不 import 任何旧记忆系统件、不读写 `app/runtime/memory.json`**；旧信条链路（`tier:'creed'` 的条目）只
 *   **并列展示**（`growthCompareOf`），本件不替它算偏移、不改它一个字。
 * - 纯函数：不写盘、不取时钟、不取随机、不调模型。
 * - **无信条 ⇒ 不调 `growthOffsetOf`**：`growthOffsetOf` 收到空表时本就返回全 0，但本件在 0 概念点时
 *   直接给全 0 并写明「无概念点」，避免把「没东西」说成「算出来是 0」。
 *
 * ## ⚠️ 接线口径（**仓内缺依据，本件显式申报，不是所有者口径**）
 * 下面三条是「把概念点翻成 `AxisMove`」时**必须拍**但**全库查无出处**的三格。本件一律取**确定性占位口径**，
 * 并逐条写进返回值 `calibers`（外部仪器可复算、可改判）：
 * 1. **轴（哪一条 S1…S10）**：仓内无「概念点／文本 → 轴」映射（`grep` `app/src`／`team/**` 零命中）⇒
 *    占位口径＝`sha256(point.id)` 的**前 4 字节**（无符号大端）对轴数取模。只用**点 id**（不取文本、不取时刻），
 *    故同一点永远同一轴；轴数与轴序取参数来源 `GROWTH_AXIS_IDS`（不自拟轴表）。
 * 2. **档位（strong／mid／weak）**：强度是 0–1 比例，档数是参数件的档数 `N`（`tierOffset` 的键数，本仓 N＝3）。
 *    取 `ceil(强度 × N)` 名次（1＝最弱档，N＝最强档）——只用到**参数件里的档数**，不引入任何阈值常数。
 * 3. **方向（±1）**：§五只说「强度与方向」，**方向在概念点上没有字段**（`MemoryPoint` 只有 id／text／level／
 *    touchpoints／bindings／hitCount／seenCount／lastLitAt）⇒ 申报缺省 **+1（正极）**，不假装判出了方向。
 *    真要判方向，得先给概念点加方向来源（属数据模型的事，本单不越界造字段）。
 *
 * ## 两条断言（本件自带、可复核；读数见 `app/reports/h19-growth.md`）
 * - 概念点 0 个 ⇒ 偏移 **10 维全 0** 且 `note` 写明「无概念点」；
 * - 概念点 ≥1 且强度>0 ⇒ 偏移**非全 0**，且每条移动都能追到**具体点 id**（`lines[]`）。
 * - 负控制：概念点强度全置 0（`hitCount=0`）⇒ 偏移**全 0**（`skipped` 逐点写明原因）。
 */

import { createHash } from 'node:crypto';

import {
  GROWTH_AXIS_IDS,
  growthOffsetOf,
  type CreedGrowth,
  type GrowthParams,
  type GrowthTier,
} from '../memory/growth.js';
import { type MemoryPoint, type Store } from './model.js';
import { pointStrength } from './point.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 概念点 → 信条的一条移动（可追溯：`pointId` → `axis`／`tier`／`sign`）。 */
export interface ConceptCreedLine {
  readonly pointId: string;
  readonly axis: string;
  readonly tier: GrowthTier;
  readonly sign: 1 | -1;
  /** ＝`pointStrength` 的原值（比例，不是本件算的）。 */
  readonly strength: number;
}

/** 没进偏移的概念点（逐点写明原因，不静默丢）。 */
export interface ConceptCreedSkip {
  readonly pointId: string;
  readonly reason: 'zero-strength' | 'unlit';
}

/** 某条轴上挂了哪些概念点（偏移 → 点 id 的反查表）。 */
export interface GrowthAxisTrace {
  readonly axis: string;
  readonly pointIds: readonly string[];
  readonly offset: number;
}

/** 一次「概念点 → 成长偏移」的读数（只报事实，不解释意义）。 */
export interface GrowthLinkReading {
  /** 库里 `level==='concept'` 的点数。 */
  readonly conceptPointCount: number;
  /** 真正计入偏移的信条条数（强度>0 的概念点数）。 */
  readonly creedCount: number;
  /** 10 维偏移（轴序＝`GROWTH_AXIS_IDS`）。 */
  readonly offset: readonly number[];
  /** 非 0 的轴（逐条带偏移量）。 */
  readonly nonZeroAxes: readonly { readonly axis: string; readonly offset: number }[];
  /** 每条移动（可追溯到点 id）。 */
  readonly lines: readonly ConceptCreedLine[];
  /** 没计入的概念点。 */
  readonly skipped: readonly ConceptCreedSkip[];
  /** 轴 → 点 id 反查（只列有偏移的轴）。 */
  readonly axisTrace: readonly GrowthAxisTrace[];
  /** 一句话结论（0 概念点时**必须**写明「无概念点」）。 */
  readonly note: string;
  /** 上面三条接线口径的申报（缺依据的显式留证）。 */
  readonly calibers: readonly string[];
}

/** 与"旧信条链路"的并列视图：旧侧只展示既有信条，不替它造轴偏移。 */
export interface GrowthCompareReading {
  readonly old: {
    readonly creedIds: readonly string[];
    readonly offset: null;
    readonly note: string;
  };
  readonly new: GrowthLinkReading;
}

const CALIBERS: readonly string[] = Object.freeze([
  '轴：仓内无「概念点/文本 → 轴」映射依据 ⇒ 占位口径＝sha256(point.id) 前 4 字节（无符号大端）对轴数取模；轴表取 GROWTH_AXIS_IDS（不自拟轴名/轴序）',
  '档位：强度（hitCount÷seenCount，0–1）按参数件档数 N（tierOffset 的键数）均分取名次 ceil(强度×N)（1＝最弱档）；只用档数，不引入阈值常数',
  '方向：概念点无方向字段（MemoryPoint 无此格）⇒ 申报缺省 +1（正极），不假装判出了方向',
  '强度 0 或 seenCount 0 ⇒ 该点不计入信条、不产生任何轴移动（负控制即此条）',
]);

/** 档位阶梯（**由参数件的值排序**得出：偏移小的弱、大的强；不写死 strong/mid/weak 顺序）。 */
export function tierLadderOf(params: GrowthParams): readonly GrowthTier[] {
  if (typeof params !== 'object' || params === null) fail('档位阶梯：缺成长参数件');
  const entries = Object.entries(params.tierOffset) as Array<[GrowthTier, number]>;
  if (entries.length === 0) fail('档位阶梯：参数件 tierOffset 为空');
  for (const [name, value] of entries) {
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(`档位阶梯：tierOffset.${name} 不是有限数`);
  }
  const sorted = [...entries].sort((a, b) => (a[1] === b[1] ? (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0) : a[1] - b[1]));
  return Object.freeze(sorted.map(([name]) => name));
}

/**
 * 强度 → 档位：名次＝`ceil(强度 × N)`（N＝档数），夹在 `[1, N]`；强度 0 ⇒ `null`（不产生移动）。
 * **只用档数**，不引入阈值常数（见文件头口径第 2 条）。
 */
export function tierOfStrength(strength: number, params: GrowthParams): GrowthTier | null {
  if (typeof strength !== 'number' || !Number.isFinite(strength)) fail(`强度须为有限数：${JSON.stringify(strength)}`);
  if (strength < 0 || strength > 1) fail(`强度须为 0–1 比例：${strength}`);
  const ladder = tierLadderOf(params);
  if (strength === 0) return null;
  const rank = Math.min(ladder.length, Math.max(1, Math.ceil(strength * ladder.length)));
  return ladder[rank - 1] ?? null;
}

/** 概念点 → 轴的占位口径（见文件头第 1 条）：`sha256(id)` 的**前 8 位十六进制**对轴数取模。 */
export function axisOfConceptPoint(pointId: string): string {
  if (typeof pointId !== 'string' || pointId === '') fail(`概念点 id 须为非空串：${JSON.stringify(pointId)}`);
  if (GROWTH_AXIS_IDS.length === 0) fail('轴表为空（app/data/preset-axis.json 的 axes[]）');
  // 本仓 `node:crypto` 的环境声明只给了 `digest('hex')`（`adapters/node-builtins.d.ts`），故按十六进制前缀取值：
  // 8 位十六进制＝32 位无符号，足够让 10 条轴的分布不偏。
  const digest = createHash('sha256').update(pointId, 'utf8').digest('hex');
  const index = parseInt(digest.slice(0, 8), 16) % GROWTH_AXIS_IDS.length;
  return GROWTH_AXIS_IDS[index] as string;
}

/** 库里全部概念点，按 **id 码位序**排（同输入同输出；顺序只影响 `lines` 的排列，不影响偏移）。 */
export function conceptPointsOf(store: Store): readonly MemoryPoint[] {
  if (typeof store !== 'object' || store === null || !Array.isArray(store.points)) fail('概念点来源：须给含 points 的 Store');
  return store.points
    .filter((point) => point.level === 'concept')
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * 概念点 → `CreedGrowth[]`（每条概念点最多一条移动；强度 0／未点亮 ⇒ 该点不出现在结果里）。
 * 纯函数：不调 `growthOffsetOf`、不读盘。
 */
export function conceptCreedsOf(
  points: readonly MemoryPoint[],
  params: GrowthParams,
): { readonly lines: readonly ConceptCreedLine[]; readonly skipped: readonly ConceptCreedSkip[]; readonly creeds: readonly CreedGrowth[] } {
  if (!Array.isArray(points)) fail('概念点→信条：points 须为数组');
  const lines: ConceptCreedLine[] = [];
  const skipped: ConceptCreedSkip[] = [];
  for (const point of points) {
    if (point.level !== 'concept') continue;
    const strength = pointStrength(point);
    if (strength === null) {
      skipped.push(Object.freeze({ pointId: point.id, reason: 'unlit' as const }));
      continue;
    }
    const tier = tierOfStrength(strength, params);
    if (tier === null) {
      skipped.push(Object.freeze({ pointId: point.id, reason: 'zero-strength' as const }));
      continue;
    }
    lines.push(Object.freeze({ pointId: point.id, axis: axisOfConceptPoint(point.id), tier, sign: 1 as const, strength }));
  }
  // 一条概念点＝一条信条：id 直接用点 id（`growthOffsetOf` 去重用），moves 只含那一条移动。
  const creeds: CreedGrowth[] = lines.map((line) =>
    Object.freeze({ id: line.pointId, moves: Object.freeze([Object.freeze({ axis: line.axis, tier: line.tier, sign: line.sign })]) }),
  );
  return { lines: Object.freeze(lines), skipped: Object.freeze(skipped), creeds: Object.freeze(creeds) };
}

/**
 * **W2 主入口**：概念点 ⇒ 10 轴偏移（调既有 `growthOffsetOf`）。
 * 0 概念点／强度全 0 ⇒ 偏移全 0，且 `note` 写明是「无概念点」还是「有概念点但强度全 0」。
 */
export function growthLinkOf(store: Store, params: GrowthParams): GrowthLinkReading {
  const concepts = conceptPointsOf(store);
  const { lines, skipped, creeds } = conceptCreedsOf(concepts, params);
  const offset = creeds.length === 0 ? GROWTH_AXIS_IDS.map(() => 0) : growthOffsetOf(creeds, params);
  const nonZeroAxes = GROWTH_AXIS_IDS.map((axis, index) => ({ axis, offset: offset[index] ?? 0 })).filter((row) => row.offset !== 0);
  const axisTrace = nonZeroAxes.map((row) => {
    const pointIds = lines.filter((line) => line.axis === row.axis).map((line) => line.pointId);
    return Object.freeze({ axis: row.axis, pointIds: Object.freeze(pointIds), offset: row.offset });
  });
  const note = concepts.length === 0
    ? '无概念点：偏移全 0（10 轴逐维 0）'
    : lines.length === 0
      ? `有 ${concepts.length} 个概念点但强度全 0（或未点亮）：偏移全 0`
      : `概念点 ${concepts.length} 个 ⇒ 计入 ${lines.length} 条信条，非 0 轴 ${nonZeroAxes.length} 条`;
  return Object.freeze({
    conceptPointCount: concepts.length,
    creedCount: lines.length,
    offset: Object.freeze(offset),
    nonZeroAxes: Object.freeze(nonZeroAxes.map((row) => Object.freeze({ axis: row.axis, offset: row.offset }))),
    lines,
    skipped,
    axisTrace: Object.freeze(axisTrace),
    note,
    calibers: CALIBERS,
  });
}

/**
 * **两边并列输出**（便于对照，不改旧链）：
 * - 新侧＝概念点 → 偏移（本件算的）；
 * - 旧侧＝既有 `tier:'creed'` 条目的 id 清单，`offset: null` —— **不替旧链造轴偏移**：
 *   `growth.ts:growthOffsetOf` 在改前**零调用方**（`grep -rn growthOffsetOf app/src` 只命中定义件），
 *   旧信条条目也没有「轴/方向」字段 ⇒ 旧侧没有可并列的偏移量，这里如实给 `null`，不拿占位口径冒充旧链产物。
 */
export function growthCompareOf(input: { readonly store: Store; readonly oldCreedIds: readonly string[]; readonly params: GrowthParams }): GrowthCompareReading {
  if (typeof input !== 'object' || input === null) fail('并列输出：须给 {store, oldCreedIds, params}');
  const oldCreedIds = input.oldCreedIds;
  if (!Array.isArray(oldCreedIds)) fail('并列输出：oldCreedIds 须为数组');
  for (const id of oldCreedIds) {
    if (typeof id !== 'string' || id === '') fail(`并列输出：旧信条 id 须为非空串：${JSON.stringify(id)}`);
  }
  return Object.freeze({
    old: Object.freeze({
      creedIds: Object.freeze([...oldCreedIds]),
      offset: null,
      note: '旧信条链路（tier=creed 条目）不产轴偏移：growthOffsetOf 改前零调用方、旧条目无轴/方向字段 ⇒ 本单不改旧件、不替它自拟映射',
    }),
    new: growthLinkOf(input.store, input.params),
  });
}
