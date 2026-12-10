/**
 * adapters/affection-impulse-wire.ts —— **#39 感情推动幅度表的装载口**（R71；R83 起表是 7 行为 × 6 维）
 *
 * ## 为什么在这里
 * `core/pipeline.ts` 的纪律是「main 侧不读文件」（`actDataOf()` 同一先例）：
 * 数据件由装配侧读一次、校验一次，再经 `deps.impulseTable` 注入。**core 只吃对象**。
 *
 * ## 本件做三件事
 * 1. 读 `app/data/affection-impulse.json`（路径可由调用方给；缺省＝工作区根）；
 * 2. 用 `core/numeric/affection-impulse.ts:validateImpulseTable` 校形状（缺行／缺格／`basis` 为空／非有限数 ⇒ 抛并点名）；
 * 3. 返回 `ImpulseTable`（`stepWidth`／`capSteps`／`forceFactors`／`rows`）。**不写数、不算幅度**。
 *
 * ## 纪律
 * - **缺文件／读坏 ⇒ 抛**（不返回一张空表，也不返回 `null` 悄悄降级）：要不要这条腿由调用方显式决定
 *   （`ui-api` 在产品路径上装载它；某条自测路径不给 `deps.impulseTable` ⇒ s7 的 `impulse.why` 会写「幅度表未载」）。
 * - 文件里的 `_meta.status` 必须是「团队构造·待所有者确认」（构造值不许冒充定稿）。
 */
import { resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { requireImpulseAxes, validateImpulseTable, type ImpulseAxes, type ImpulseTable } from '../core/numeric/affection-impulse.js';
import { readInitParams } from '../core/init/init-params.js';

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 数据件路径（工作目录＝工作区根；与 `window-lines.json` 同一口径）。 */
export const AFFECTION_IMPULSE_FILE = 'app/data/affection-impulse.json';
/** 数据件 `_meta.status` 的原文（本件只认这一个；校准／改表都要先说清楚来路）。 */
export const AFFECTION_IMPULSE_STATUS = '团队构造·待所有者确认';

let cache: ImpulseTable | undefined;
let cacheFile: string | undefined;

/**
 * **装载幅度表**（懒加载一次；同一进程内复用）。
 * @param file 数据件路径（缺省 {@link AFFECTION_IMPULSE_FILE}；工作目录须为工作区根）
 *
 * 〔R83〕缓存键用 **resolve 后的绝对路径**：`file` 缺省是相对路径，而夹具会在同一进程里换工作目录
 * （每个沙盒一份 `app/data`）——只按相对路径做键会把前一个沙盒的表当成这一份（实测：反事实读数被旧表顶掉）。
 */
export function impulseTableOf(file: string = AFFECTION_IMPULSE_FILE): ImpulseTable {
  const key = resolve(file);
  if (cache !== undefined && cacheFile === key) return cache;
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(key, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`${file}：读不到／解析失败（工作目录须为工作区根；#39 幅度表缺失 ⇒ 行为推动腿不启用）：${error instanceof Error ? error.message : String(error)}`);
  }
  const meta = (raw as { _meta?: { status?: unknown } })?._meta;
  if (meta === undefined || meta.status !== AFFECTION_IMPULSE_STATUS) {
    throw new Error(`${file}：_meta.status＝${String(meta?.status)}，不是「${AFFECTION_IMPULSE_STATUS}」⇒ 幅度表必须标清来路（不冒充定稿）`);
  }
  const table = validateImpulseTable(raw, file);
  cache = table;
  cacheFile = key;
  return table;
}

/** 装载结果（〔R81〕产品路径的取用口用）。 */
export interface ImpulseTableLoad {
  /** 表；`null`＝**未载**（文件不在）⇒ 行为推动腿不启用。 */
  readonly table: ImpulseTable | null;
  /** 未载的原话（`table !== null` 时为 `null`）。 */
  readonly why: string | null;
}

/**
 * **〔R81·⑤〕产品路径的取用口：文件不在 ⇒ 这张表算「未载」（不抛），让 `/turn` 照常跑完。**
 *
 * 负控制的口径来自 `app/data/affection-impulse.json:_meta.discipline`：「整张表缺 ⇒ 整条腿不启用」——
 * 缺表是**合法状态**（这一条腿可有可无），不该让整轮 `/turn` 陪葬。
 * **文件在但形状坏**（`validateImpulseTable` 抛）⇒ **仍然抛**：坏表不许冒充「未载」（那是另一种事）。
 */
export function impulseTableOrNull(file: string = AFFECTION_IMPULSE_FILE): ImpulseTableLoad {
  if (!existsSync(file)) return { table: null, why: `${file}：文件不存在（#39 幅度表未载）⇒ 行为推动腿不启用（不按 0 顶）` };
  return { table: impulseTableOf(file), why: null };
}

/** 只读地报一次装载结果（自测／读数用；**抛错原样上抛**，不吞）。 */
export function impulseTableReading(file: string = AFFECTION_IMPULSE_FILE): {
  readonly ok: boolean;
  /** 〔B-40〕中位人那一档（＝`stepWidth.base`）；逐人档宽要两根轴，见 {@link impulseAxesOfSnapshot}。 */
  readonly stepWidthBase: number | null;
  readonly capSteps: number | null;
  readonly rows: readonly string[];
  readonly reason: string | null;
} {
  try {
    const table = impulseTableOf(file);
    return { ok: true, stepWidthBase: table.stepWidth.base, capSteps: table.capSteps, rows: Object.keys(table.rows), reason: null };
  } catch (error) {
    return { ok: false, stepWidthBase: null, capSteps: null, rows: [], reason: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * 〔B-40〕**从断面读档宽的两根自变量**（易感度＋承诺）。
 *
 * ```
 * 易感度 v  ← 断面 initParams.personaAxes.P1（＝per_volatility；/init/profile 那一次落盘）
 * 承诺      ← 断面 character.affection.aff_commitment（感情维，[-1,1]；c ＝ (承诺 + 1) / 2）
 * ```
 * **缺任何一根 ⇒ 抛并点名**（不按 0.5 顶、不拿中位人冒充她）：档宽是派生量，缺自变量就不许有一个"数"。
 *
 * @param snapshotRaw 原始断面（`readSnapshotRaw` 的产出；`null` ＝没有断面）
 */
export function impulseAxesOfSnapshot(snapshotRaw: Record<string, unknown> | null): ImpulseAxes {
  if (snapshotRaw === null) {
    throw new Error('[affection-impulse] 没有断面 ⇒ 读不到档宽的两根轴（易感度 P1／承诺 aff_commitment）⇒ 她的档宽算不出来（不按 0.5 顶、不拿中位人冒充她）');
  }
  const missing: string[] = [];
  const characterRaw = isRecord(snapshotRaw['character']) ? snapshotRaw['character'] as Record<string, unknown> : undefined;
  const affectionRaw = characterRaw !== undefined && isRecord(characterRaw['affection']) ? characterRaw['affection'] as Record<string, unknown> : undefined;
  const commitment = affectionRaw === undefined ? undefined : affectionRaw['aff_commitment'];
  if (typeof commitment !== 'number' || !Number.isFinite(commitment)) {
    missing.push('承诺（断面 character.affection.aff_commitment）');
  }
  const initParams = readInitParams(snapshotRaw).params;
  const volatility = initParams === null ? undefined : initParams.personaAxes['P1'];
  if (typeof volatility !== 'number' || !Number.isFinite(volatility)) {
    missing.push('易感度（断面 initParams.personaAxes.P1）');
  }
  if (missing.length > 0) {
    throw new Error(`[affection-impulse] 档宽的两根轴缺 ${String(missing.length)} 项：${missing.join('；')} ⇒ 她的档宽（＝Q_i ÷ capSteps）算不出来（缺轴抛、不按 0.5 顶）`);
  }
  return requireImpulseAxes({ volatility, commitment });
}

/** 〔B-40〕两态取用口：**缺轴不抛**，只回「算不出来＋原话」（产品路径不许因缺轴 500）。 */
export interface ImpulseAxesLoad {
  /** 轴；`null`＝算不出来（见 `why`）。 */
  readonly axes: ImpulseAxes | null;
  readonly why: string | null;
}

/**
 * 〔B-40〕**两态版**：缺轴／越界 ⇒ 回 `{axes:null, why:原话}`（不抛）——
 * `/turn` 照常跑完，s7 的 `impulse.stepWidthWhy` 如实点名「她的档宽未算」，**不编中位人**。
 */
export function impulseAxesOrGap(snapshotRaw: Record<string, unknown> | null): ImpulseAxesLoad {
  try {
    return { axes: impulseAxesOfSnapshot(snapshotRaw), why: null };
  } catch (error) {
    return { axes: null, why: error instanceof Error ? error.message : String(error) };
  }
}
