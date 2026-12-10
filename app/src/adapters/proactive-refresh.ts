/**
 * adapters/proactive-refresh.ts —— **事件驱动的刷新接线**（读盘 → 算率 → 写回断面；**不调模型**）
 *
 * 口径：所有者 2026-10-16「我们改成动态刷新。刷新次数跟时间流逝没关系，非用户触发应该不用调用模型吧？」
 * ⇒ 本文件**没有任何定时器、没有循环扫描**：只在**三个事件**到达时被调用一次，读一次钟，算一次，写回一次。
 *   事件＝`app-open`（打开软件）／`before-turn`（用户发言前）／`refocus`（页面重新聚焦），
 *   三个常量在 `core/proactive-refresh.ts` 的 `PROACTIVE_EVENTS`。
 * ⇒ **不 import 任何 Llm 端口**（`ports/llm`／`model-*`）：刷新这一层**只算数**，模型只在真开口时调。
 *
 * 落盘仍走**既有的** `core/snapshot.ts` `writeSnapshot`（原子写＋写后回读校验）：
 * `character.proactive` 是断面里的一段读数，**不新增写入口**（服务端写入口仍恰 5 条）。
 *
 * 数值纪律（R9）：配置读 `app/data/proactive-config.json`，记忆读 `app/runtime/memory.json`；
 * 本文件**不含任何数值、不补默认值**（缺文件／坏 JSON ⇒ 抛，不静默当空）。
 */
import { existsSync, readFileSync } from 'node:fs';

import { proactiveStamp, withProactive, type ProactiveEvent, type ProactiveStamp } from '../core/proactive-refresh.js';
import { SNAPSHOT_FILE, writeSnapshot, type Snapshot, type SnapshotWrite } from '../core/snapshot.js';
// `M1`：读侧一律经**派生读口**（盘上只有输入／状态 ⇒ 派生块现算补回内存；不写盘）。
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
import { requireProactiveAxes, type ProactiveAxes, type ProactiveRateConfig, type RateMemory } from '../core/proactive-rate.js';
import { CONSOLIDATION_LEVELS } from '../core/memory/consolidation-level.js';
import { INIT_PARAMS_KEY } from '../core/init/init-params.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import type { ClockSource } from '../ports/clock.js';

/** 记忆库（产品读口；条目形状见 `readMemoryRows`）。 */
export const PROACTIVE_MEMORY_FILE = 'app/runtime/memory.json';

/**
 * `R3`：记忆库里的**条目数组键**——产品口（`memory-library/v1`，`app/data/memory-schema.json` 的 `file` 指向本件）
 * 用 `entries`；原型期旧形状（`app/scripts/proactive.mjs`、`app/data/refresh-config.json` 的注记）用 `memories`。
 * **两种都认，`entries` 优先**。改前只读 `memories` ⇒ 真盘（键是 `entries`）恒判「记忆库为空」，
 * 于是主动判断/率的时间腿恒 0、「无料可提」是**读错键**造成的假象。
 */
export const MEMORY_ROWS_KEYS = ['entries', 'memories'] as const;

/**
 * 记忆库里一条**长期记忆**（只取本层要用的四格；其余格原样不进内存）。
 *
 * 字段来源（`app/data/memory-schema.json` 的 `file`＝`app/runtime/memory.json`；`team/spec-memory.md` L35
 * 「演化占位：`forgetting`／`activation`／`recallCount`／`firstAt`／`lastAt`／`occurrences`」）：
 * - `id`：原样（去重键）；
 * - `text`：正文（缺则退回 `quote`，再缺给空串——本层只把它当「料」的标签，不造字）；
 * - `activation`：演化占位「当前激活值」，率的指数以它作**基点**（旧形状叫 `initialActivation`，同格同义）；
 * - `lastAt`：演化占位「上次提及的真实时刻」（旧形状叫 `lastMentionedAt`，同格同义；再缺退 `at`＝写入时刻）。
 * ⚠️ 这四处是**字段名映射**，不是新数值：本层不补 0、不补默认值。
 * ⚠️ 演化占位**还没标定的记忆**（建档链产出的条目就只有 `id`／`text`／`quote`）⇒ 两格如实记 `null`：
 *   - 它们**仍是料**（`id`＋正文可指认，`self-act` 可以拿它当话题）；
 *   - 但它们**进不了时间腿**（率需要两个数）——`readRateMemory` 只搬两格都是有限数的行。
 *   改前把「缺这两格」当读错库**抛错** ⇒ 建档链刚产出的断面跑一轮就 500（门禁 `S4b` 红在该抛错上），
 *   而「读错库」本来由「条目数组键都不在」单独判（那条仍抛）。
 */
export interface MemoryRow {
  readonly id: string;
  readonly text: string;
  /** 演化占位「当前激活值」；没标定 ⇒ `null`（不补 0）。 */
  readonly activation: number | null;
  /** 演化占位「上次提及时刻」（epoch 秒）；没标定 ⇒ `null`（不补 0）。 */
  readonly lastAt: number | null;
  /**
   * 〔B-39〕**这条记忆自己的巩固级别**（`普通`／`重要`／`核心`）；记录上没有该键（`core/memory/field-hosts.ts:70-72`
   * 已登记缺宿主）⇒ `null`，读口把它按「普通」计（方案 §0.2：今天所有记忆都还没分级）。
   */
  readonly level: '普通' | '重要' | '核心' | null;
  /** 〔B-39〕**这条记忆自己的情感强度** `s_i∈[0,1]`（`memory-schema.json` 的 `blocks.recall.arousal`）；缺 ⇒ `null`（不进时间腿，不补 0）。 */
  readonly intensity: number | null;
}
/** 率的判据与归一化上下界（`rate-core` 的单一事实源；代码内无默认值）。 */
export const PROACTIVE_CONFIG_FILE = 'app/data/proactive-config.json';

/** 一次刷新要的依赖：钟（**每事件读一次**）＋三个文件的路径（只给自跑／测试换路径）。 */
export interface ProactiveRefreshDeps {
  readonly clock: ClockSource;
  readonly snapshotFile?: string;
  readonly memoryFile?: string;
  readonly configFile?: string;
}

/** 一次刷新的证据：算出的读数 ＋ 写回的断面 ＋ 落盘回执。 */
export interface ProactiveRefreshRun {
  readonly event: ProactiveEvent;
  readonly stamp: ProactiveStamp;
  readonly snapshot: Snapshot;
  readonly write: SnapshotWrite;
}

const readJson = (file: string): Record<string, unknown> => {
  if (!existsSync(file)) throw new Error(`刷新主动表达率缺文件（不补默认值）：${file}`);
  try {
    return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>;
  } catch (error) {
    throw new Error(`刷新主动表达率读到坏 JSON（${file}）：${(error as Error).message}`);
  }
};

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * 记忆库 → 条目行（`readRateMemory` 与「自主行动的料」共用**这一个**读口）。
 * - 空库（条目数组存在但 0 条）⇒ `[]`（如实「没有料」，不编）；
 * - 文件里两个条目键都没有 ⇒ **抛**（不静默当空库——这正是 `R3` 的病因）；
 * - 演化占位还没标定的条目（缺 `activation`／`lastAt`）⇒ **收下但两格记 `null`**：是料、不进时间腿（见 `MemoryRow`）；
 * - 有条目但一条都**没有 `id`** ⇒ **抛**（那是形状坏了，不当空库）。
 */
export function readMemoryRows(file: string = PROACTIVE_MEMORY_FILE): readonly MemoryRow[] {
  const raw = readJson(file);
  const key = MEMORY_ROWS_KEYS.find((name) => Array.isArray(raw[name]));
  if (key === undefined) {
    throw new Error(`读记忆库缺条目数组（${file} 的键＝${Object.keys(raw).join('／')}；认 ${MEMORY_ROWS_KEYS.join('／')}）：不静默当空库`);
  }
  const rows = raw[key] as readonly unknown[];
  const out: MemoryRow[] = [];
  for (const row of rows) {
    if (typeof row !== 'object' || row === null) continue;
    const bag = row as Record<string, unknown>;
    const id = bag['id'];
    const activation = isFiniteNumber(bag['activation'])
      ? bag['activation']
      : isFiniteNumber(bag['initialActivation']) ? bag['initialActivation'] : null;
    const lastAt = isFiniteNumber(bag['lastAt'])
      ? bag['lastAt']
      : isFiniteNumber(bag['lastMentionedAt']) ? bag['lastMentionedAt'] : (isFiniteNumber(bag['at']) ? bag['at'] : null);
    const text = typeof bag['text'] === 'string' && bag['text'].trim() !== ''
      ? bag['text']
      : typeof bag['quote'] === 'string' ? bag['quote'] : '';
    if (typeof id !== 'string' || id === '') continue;
    // 〔B-39〕两格记忆分量：级别（三值之一才算数，其余如实 null）与情感强度（`arousal`，0–1 之外如实 null）。
    const levelRaw = bag['consolidationLevel'];
    const level = typeof levelRaw === 'string' && (CONSOLIDATION_LEVELS as readonly string[]).includes(levelRaw)
      ? levelRaw as '普通' | '重要' | '核心' : null;
    const arousal = bag['arousal'];
    const intensity = isFiniteNumber(arousal) && arousal >= 0 && arousal <= 1 ? arousal : null;
    out.push({ id, text, activation, lastAt, level, intensity });
  }
  if (rows.length > 0 && out.length === 0) {
    throw new Error(`记忆库有 ${String(rows.length)} 条但一条都没有 id（形如 {id,text} 才是条目）：${file}；不当空库`);
  }
  return out;
}

/**
 * 记忆库 → `RateMemory[]`（只搬源里已有的数；`activation`／`lastAt`／`arousal` 缺任一 ⇒ 该条**不进时间腿**，
 * 不补 0、不改判据）。
 *
 * 〔B-39〕两格记忆分量的读法（**唯一一处**，读口是它们的宿主）：
 * - `level`：记录上有 `consolidationLevel` 且是三值之一 ⇒ 原样；**没有该键 ⇒ 按「普通」**。
 *   依据＝方案 §0.2「今天取 0 ⇒ 普通记忆＝24h 不动」（今天所有记忆都还没分级）
 *   ＋ `core/memory/field-hosts.ts:70-72` 已登记「存储记录上没有「巩固级别」键」。
 *   ⚠️ 这**不是**给人格轴顶 0.5：级别是记忆自己的事实，「未分级」在库里就等于普通级；分级键落宿主后本读口自动跟随。
 * - `intensity`：`arousal ∈[0,1]` 有 ⇒ 原样；缺 ⇒ 该条**不进时间腿**（没有情感强度这一事实 ⇒ 不拿 0 顶）。
 */
export function readRateMemory(file: string = PROACTIVE_MEMORY_FILE): readonly RateMemory[] {
  return readMemoryRows(file)
    .filter((row): row is MemoryRow & { readonly activation: number; readonly lastAt: number; readonly intensity: number } =>
      row.activation !== null && row.lastAt !== null && row.intensity !== null)
    .map((row): RateMemory => ({
      id: row.id, initialActivation: row.activation, lastMentionedAt: row.lastAt,
      level: row.level ?? '普通', intensity: row.intensity,
    }));
}

/**
 * 〔B-39〕**从断面原文读四根人格轴**（主动行动五个派生量的自变量）。
 *
 * ```
 * 依恋焦虑／依恋回避   ← 断面 character.affection.{aff_attach_anx, aff_attach_avo}
 * 易感度 P1            ← 断面 initParams.personaAxes.P1（＝per_volatility）
 * 表达性 E1            ← 断面 initParams.expressionAxes.E1（＝exp_expressivity）
 * ```
 * **缺任何一根 ⇒ 抛并点名**（不按 0.5 顶、不退回「中位人」）。四根轴的量程与宿主在
 * `core/proactive-rate.ts:PROACTIVE_AXIS_SPECS`（唯一一份）。
 *
 * @param snapshotRaw 原始断面（`readSnapshotRaw` 的产出；`null` ＝没有断面文件）
 */
export function proactiveAxesOfSnapshot(snapshotRaw: Record<string, unknown> | null): ProactiveAxes {
  if (snapshotRaw === null) {
    throw new Error('没有断面文件 ⇒ 读不到主动行动的四根人格轴（依恋焦虑／回避＋易感度 P1＋表达性 E1）⇒ 五个派生量一个都算不出来（不按 0.5 顶）');
  }
  const characterRaw = snapshotRaw['character'];
  const character = typeof characterRaw === 'object' && characterRaw !== null && !Array.isArray(characterRaw)
    ? characterRaw as Record<string, unknown> : undefined;
  const affectionRaw = character === undefined ? undefined : character['affection'];
  const affection = typeof affectionRaw === 'object' && affectionRaw !== null && !Array.isArray(affectionRaw)
    ? affectionRaw as Record<string, unknown> : undefined;
  const initRaw = snapshotRaw[INIT_PARAMS_KEY];
  const init = typeof initRaw === 'object' && initRaw !== null && !Array.isArray(initRaw) ? initRaw as Record<string, unknown> : undefined;
  const personaRaw = init === undefined ? undefined : init['personaAxes'];
  const persona = typeof personaRaw === 'object' && personaRaw !== null && !Array.isArray(personaRaw) ? personaRaw as Record<string, unknown> : undefined;
  const expressionRaw = init === undefined ? undefined : init['expressionAxes'];
  const expression = typeof expressionRaw === 'object' && expressionRaw !== null && !Array.isArray(expressionRaw) ? expressionRaw as Record<string, unknown> : undefined;

  const candidate: Record<string, unknown> = {};
  const missing: string[] = [];
  const take = (key: string, value: unknown, where: string): void => {
    if (typeof value !== 'number' || !Number.isFinite(value)) { missing.push(`${key}（${where}）`); return; }
    candidate[key] = value;
  };
  take('attachmentAnxiety', affection === undefined ? undefined : affection['aff_attach_anx'], '断面 character.affection.aff_attach_anx');
  take('attachmentAvoidance', affection === undefined ? undefined : affection['aff_attach_avo'], '断面 character.affection.aff_attach_avo');
  take('volatility', persona === undefined ? undefined : persona['P1'], '断面 initParams.personaAxes.P1');
  take('expressivity', expression === undefined ? undefined : expression['E1'],
    '断面 initParams.expressionAxes.E1（⚠️ 本仓尚未有该块的写入方：见 app/data/proactive-config.json 的 _meta.gaps）');
  if (missing.length > 0) {
    throw new Error(`主动行动的人格轴缺 ${String(missing.length)} 项：${missing.join('；')} ⇒ 五个派生量算不出来（缺轴抛、不按 0.5 顶）`);
  }
  return requireProactiveAxes(candidate as never);
}

/** 读轴的**两态**结果：`axes` 读全了；否则 `gap` 是那句点名缺谁的原文（**不抛**，供产品路径降级并如实记）。 */
export interface ProactiveAxesRead { readonly axes: ProactiveAxes | null; readonly gap: string | null }

/**
 * 〔B-39〕**不抛**版的读轴（只给「整轮不该因缺轴 500」的产品路径用：`/turn` 的 before-turn 打点、`GET /proactive`）。
 *
 * 它**不是**「按 0.5 顶」：读不全就交回 `axes: null` ＋ 原因，调用方**如实记一条缺口**、**不算率**（宁可不给，
 * 不给一个编出来的中位人）。纯函数口与断面口（`proactiveAxesOfSnapshot`）仍然**抛**——那是负/正控制的判据口。
 */
export function proactiveAxesOrGap(snapshotRaw: Record<string, unknown> | null): ProactiveAxesRead {
  try {
    return { axes: proactiveAxesOfSnapshot(snapshotRaw), gap: null };
  } catch (error) {
    return { axes: null, gap: error instanceof Error ? error.message : String(error) };
  }
}

/** 刷新**一次**（**调用方就是事件本身**：每事件一行调用，没有自走路径）。 */
export function refreshProactive(event: ProactiveEvent, deps: ProactiveRefreshDeps): ProactiveRefreshRun {
  const snapshotFile = deps.snapshotFile ?? SNAPSHOT_FILE;
  const config = readJson(deps.configFile ?? PROACTIVE_CONFIG_FILE) as unknown as ProactiveRateConfig;
  const memory = readRateMemory(deps.memoryFile ?? PROACTIVE_MEMORY_FILE);
  // `M1`（P0-1）：**经现算入口读**——盘上断面瘦身、没有派生块（`character.emotionResting` 等 11 块），
  // 直取即抛（`GET /proactive` 恒 500）。`readDerivedSnapshot` 交回两面：
  // `snapshot`＝输入态＋现算派生块（算率用它）、`disk`＝盘上原样（写回用它，派生块仍不落盘）。
  const read = readDerivedSnapshot(snapshotFile);
  const axes = proactiveAxesOfSnapshot(readSnapshotRaw(snapshotFile));
  const stamp = proactiveStamp({ snapshot: read.snapshot, memory, now: deps.clock.now().epochSeconds, config, event, axes });
  const snapshot = withProactive(read.disk, stamp);
  return { event, stamp, snapshot, write: writeSnapshot(snapshot, snapshotFile) };
}
