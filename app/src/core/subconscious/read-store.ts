/**
 * core/subconscious/read-store.ts —— 读侧入口：**只从新结构 `store` 里取数**（纯读；不写、不改）
 *
 * ## 为什么要有这一件（H13·P1 的落点）
 * 库文件顶层形状是 `{ schema, store, readability, settledAt }`（`./state-file.ts` 头注定的形），
 * 细节／意群／记忆点／情景**全在 `store` 里**，顶层没有 `details`／`points` 这类字段。
 * 读侧原来各件（`shadow-read.ts`／`recall.ts`／`layers.ts`）都是直接吃 `state.store`，但**没有一处**
 * 把「库里现在到底有几条细节／几个点／三层各几个点」作为**一份可对账的读数**交出来 ⇒ 仪器只能自己拼，
 * 拼错了也没人对账（上一批「点亮 0/20」的读数就是这个缺口的后果）。
 *
 * 本件只做一件事：把 `store` 的**真实计数**（含**三层各几个点**）与台账计数摊平成一份读数。
 *
 * ## 口径（不新造）
 * - 三层的名字与顺序＝`./layers.ts:LAYER_LEVELS`（下→上：意群层／整句层／概念层；**唯一份**，本件不另立一份）；
 * - 状态形状与读盘＝`./state-file.ts`（`readSubconsciousState` 已断言 schema 与 `store` 的键集／每条形状）；
 * - 可读度台账＝`./readability.ts`（本件只数 `records` 长度与 `activationCount > 0` 的条数，不重算可读度）。
 *
 * ## 纪律
 * - **零模型／零时钟／零魔数**：本件没有阈值、没有默认值、不读时钟；出现的数全是计数。
 * - **只读**：不写状态、不改台账、不建文件（文件不在 ⇒ `readSubconsciousState` 的既有口径＝空库，计数全 0）。
 * - **不静默**：`store` 里出现三层之外的点 ⇒ `memoryPoint` 的断言已经拦；本件另断言
 *   「三层点数之和 ≡ 点数总数」（对不上即抛，防止某层被漏数）。
 * - **不自证**：本件只交读数；「点亮／涌现／遗忘是否达标」由核验方的仪器判，本件不下结论。
 *
 * ## 未接（如实申报）
 * - 本件**不含**「涌现文本」与「点亮个数」：那是 `recall.ts` 的产物（`ShadowReadReading` 直接透传）。
 * - 本件**不判**「点长在哪层才对」：整句层／概念层靠 `./layers.ts:growLayers` 长出，
 *   而 `growLayers` 要「观测序列」（`Store` 只存 `lastLitAt`，不存历史）⇒ 产品链上目前**只有意群层有点**
 *   （读数里 `sentence`／`concept` 为 0 是**事实**，不是本件把它们读漏了）。
 *
 * 〔G2 订正（H15，2026-10-27）〕上一段最后一行的**事实描述已过期**：产品写链在 P2 里接上了整句层
 * （`layers.ts:growSameSceneSentences`）、在 G2 里接上了概念层（`layers.ts:growCrossSceneConcepts`，
 * 由 `turn-write.ts` 同一笔原子写落盘）⇒ `sentence`／`concept` 现在可以**非 0**。本件一行逻辑未改，
 * 三层各自计数与「三层之和 ≡ 总数」的断言照旧；点数读数由核验方复算，本件不下结论。
 */

import { LAYER_LEVELS } from './layers.js';
import type { MemoryLevel } from './model.js';
import { readSubconsciousState, type SubconsciousState } from './state-file.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不静默）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 三层各自的点数（三层**都列出来**，某层 0 个也照写 0，不省略、不并成「其它」）。 */
export interface StoreLayerCounts {
  readonly sense: number;
  readonly sentence: number;
  readonly concept: number;
}

/** 从库里读出来的**事实计数**（一份读数；不含判断、不含阈值）。 */
export interface StoreReading {
  /** 读的那份状态文件（绝对路径或调用方给的相对路径，原样回交）。 */
  readonly file: string;
  /** 状态文件的 schema（`state-file.ts` 断言过，这里只透传）。 */
  readonly schema: string;
  /** `store.details` 条数＝入库的句子数（保存单位＝原文）。 */
  readonly details: number;
  /** `store.senseGroups` 条数＝计量单位数。 */
  readonly senseGroups: number;
  /** `store.points` 条数＝记忆点总数。 */
  readonly points: number;
  /** `store.scenes` 条数＝云（一次相处）数。 */
  readonly scenes: number;
  /** 三层各几个点（键来自 `LAYER_LEVELS`）。 */
  readonly pointsByLevel: StoreLayerCounts;
  /** 可读度台账的登记条数（每个意群一条）。 */
  readonly readabilityRecords: number;
  /** 台账里 `activationCount > 0` 的条数（＝被点亮／被打进材料过的意群数）。 */
  readonly activatedSenseGroups: number;
  /** 上次日界结算时刻（`null`＝还没结算过；原样透传，不拿 0 顶）。 */
  readonly settledAt: number | null;
}

/** 三层的点数（从 `store.points` 数；三层之外的值 ⇒ 抛）。 */
function pointsByLevelOf(state: SubconsciousState): StoreLayerCounts {
  const counts: Record<MemoryLevel, number> = { sense: 0, sentence: 0, concept: 0 };
  for (const point of state.store.points) {
    if (!(LAYER_LEVELS as readonly string[]).includes(point.level)) {
      fail(`记忆点层级不在三层之内：${JSON.stringify(point.level)}`);
    }
    counts[point.level] += 1;
  }
  const byLevel: StoreLayerCounts = Object.freeze({
    sense: counts.sense,
    sentence: counts.sentence,
    concept: counts.concept,
  });
  const sum = byLevel.sense + byLevel.sentence + byLevel.concept;
  if (sum !== state.store.points.length) {
    fail(`三层点数之和与点数总数不符：${sum} ≠ ${state.store.points.length}`);
  }
  return byLevel;
}

/**
 * 一份**已读进来的**状态的读数（纯函数；不读盘、不写盘）。
 *
 * 调用方已经拿 `SubconsciousState` 时用它（`shadow-read.ts` 就是这一支：状态只读一次）；
 * 手里只有路径时用 `readStoreReading`。
 */
export function storeReadingOf(state: SubconsciousState, file: string): StoreReading {
  if (typeof file !== 'string' || file === '') fail(`读数.file 须为非空串：${JSON.stringify(file)}`);
  return Object.freeze({
    file,
    schema: state.schema,
    details: state.store.details.length,
    senseGroups: state.store.senseGroups.length,
    points: state.store.points.length,
    scenes: state.store.scenes.length,
    pointsByLevel: pointsByLevelOf(state),
    readabilityRecords: state.readability.records.length,
    activatedSenseGroups: state.readability.records.filter((record) => record.activationCount > 0).length,
    settledAt: state.settledAt,
  });
}

/**
 * **直接读库**（仪器与产品读侧共用这一份）：路径 → 状态（`readSubconsciousState` 的既有口径：
 * 文件不在＝空库、坏 JSON 抛、形状不符抛）→ 读数。
 */
export function readStoreReading(file: string): StoreReading {
  return storeReadingOf(readSubconsciousState(file), file);
}
