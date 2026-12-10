/**
 * adapters/world-persist.ts —— **世界两维的落盘承载（写入侧）**（`task-177`）
 *
 * ## 谁调它（**只有一个调用点**）
 * **`POST /init/confirm`**（既有写入口之一）——**不新增写入口**：
 * `WRITE_ACTIONS` 仍恰 5 条（初始化 ×4 ＋ 一轮对话）；**本文件只是被既有路由调用的适配层函数**，
 * 不是路由、不是端点。
 *
 * ## 怎么落（**只加一个键，其余字节不动**）
 * 在**既有** `statePath` 的 JSON **文本**里**就地插入／就地替换**那个顶层键 `world`：
 * - **不新建状态文件**（同一个文件）；
 * - **其余字节逐字不动**——**不是**"读进来重新序列化"：那会把单行的
 *   `{ "min": 0.2, "max": 0.4 }` 展开成多行，等于顺手重排了别人的文件；
 * - BOM 与末尾换行**照原样**（有则有、无则无）；
 * - **重复确认**时**就地替换**旧的那一块（2 空格行锚点 `^  "world": `）⇒ 不改键序、不叠加。
 * - ⚠️ **如实申报的边界**：就地插入要求状态文件是**2 空格缩进的 JSON 对象**（本仓
 *   `app/selfcheck/fixtures/state-a.json` 等就是这形状）。形状不吻合（找不到结尾 `}`、
 *   或该键不是 2 空格锚点）⇒ **退回**"重新序列化"（2 空格 ＋ 末尾换行）：
 *   **不丢数据**（键值仍全在），代价只是那一份文件被按标准缩进重排（读数里如实标 `reformatted`）。
 *
 * ## 什么算"合法"（**与写档案同一条门**）
 * 复用 `core/compile/world.ts` 的 `validateWorld`：两维**必须逐字**落在各维 4 类里；
 * 缺一维／取值不在枚举内 ⇒ **抛错（可见拒绝）**，调用方（`/init/confirm`）照原样透出 500 ＋ 原因。
 *
 * ## 边界（**不自我免罪**）
 * - **不参与任何计算**：状态文件不进 `compileChain` 的输入 ⇒ 多这个键**不改产物指纹**
 *   （由 `app/selfcheck/check-init-world.mjs` 判据 (i) 实跑核：三次编译指纹逐字相同）。
 * - 本文件**只被确认那一刻调用**（`/init/restart`／`/init/archive` 都不写盘）。
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { validateWorld, type WorldSelection } from '../core/compile/world.js';
import { shapeOf } from '../core/perception/world-shape.js';
import type { WorldShape } from '../core/perception/world-shape.js';
import { WORLD_STATE_KEY } from './world-store.js';
// 〔H52〕种子只解析一次：本件接收**已解析**的种子（`ResolvedWorldSeed`），自己不再带 `?? ''` 兜底。
import type { ResolvedWorldSeed } from '../core/init/world-seed.js';
// `task-182`／A3：世界门拒绝的**细分码**（走既有错误信封的 `code` 字段）。
import { worldRefusalError } from './world-refusal-code.js';

/** 落进状态文件 `world` 块的**世界形状**：两维＋种子＋seedSource＋描述＋权重（`shapeOf` 逐字给）。 */
export interface PersistedWorldShapeBlock {
  readonly nature: string; readonly civ: string;
  readonly seed: string; readonly seedSource: 'user' | 'random';
  readonly description: string; readonly weatherWeights: WorldShape['weatherWeights'];
  /** 〔R77〕建档页那个「与现实同步 是／否」的落点（`team/DECISIONS-xinyun.md` §41 的两种模式）。 */
  readonly sync: boolean;
}

/** 一次落盘的结论（**给调用者当证据**：落没落、落到哪个文件的哪个键、回读是否逐字相等）。 */
export interface PersistedWorldWrite {
  /** 落盘目标（＝既有 `statePath`；**不是新文件**）。 */
  readonly path: string;
  /** 落进去的那个顶层键（恒为 `world`）。 */
  readonly key: string;
  /** 落进去的值（照写；两维＋种子＋seedSource＋描述＋权重）。 */
  readonly world: PersistedWorldShapeBlock;
  /** 回读校验：从**写完的文件**里再读一次，两维是否与落进去的**逐字相等**。 */
  readonly readBackVerifies: boolean;
  /** 这次是**就地替换**（文件里本来就有这个键）／**就地插入**（新加一个键）／**退回重排**。 */
  readonly spliceKind: 'replaced' | 'inserted' | 'reformatted';
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 那个键的**行锚点**（2 空格缩进 ＋ `"world": `）——用于"就地替换旧值"。 */
const WORLD_LINE_ANCHOR = `\n  "${WORLD_STATE_KEY}": `;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** 从 `open` 处的 JSON 值扫到它的结束位置（只认括号／字符串／转义；这种小文件够用）。 */
function scanValueEnd(text: string, open: number): number {
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let index = open; index < text.length; index += 1) {
    const char = text[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === '\\') escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === '{' || char === '[') depth += 1;
    else if (char === '}' || char === ']') {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }
  return -1;
}

/** **就地替换**旧的那一块；文本里没有该键或形状不吻合 ⇒ `null`（交给插入／退回）。 */
function spliceExistingWorld(text: string, valueJson: string): string | null {
  const span = worldValueSpan(text);
  if (span === null) return null;
  return `${text.slice(0, span.open)}${valueJson}${text.slice(span.end)}`;
}

/** 已有 `world` 值的**字符跨度**（找不到 ⇒ `null`）——替换与"格式对照"两边共用同一处定位。 */
export function worldValueSpan(text: string): { readonly open: number; readonly end: number } | null {
  const anchor = text.lastIndexOf(WORLD_LINE_ANCHOR);
  if (anchor < 0) return null;
  const open = anchor + WORLD_LINE_ANCHOR.length;
  const end = scanValueEnd(text, open);
  return end < 0 ? null : { open, end };
}

/**
 * **就地插入**新键（插在最后一个顶层键之后）。
 * 前提：**多行、2 空格缩进**的 JSON 对象文本（末字符 `}`）。形状不吻合 ⇒ `null`（交给"退回重排"）。
 * ⚠️ 必须自己给上一个键**补分隔逗号**（缩进文本里上一个键可能**没有**尾逗号，比如
 * `"emotion": {…}\n}`）——不补就会写出非法 JSON。
 */
function insertWorldKey(text: string, valueJson: string): string | null {
  const trimmed = text.replace(/[ \t\r\n]+$/u, '');
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  if (trimmed.slice(1, -1).lastIndexOf('\n') < 0) return null; // 单行紧凑 ⇒ 交给退回路径
  const closeBrace = trimmed.length - 1;
  let index = closeBrace - 1;
  while (index > 0 && /\s/u.test(trimmed[index] ?? '')) index -= 1;
  const comma = trimmed[index] === ',' ? '' : ',';
  return `${trimmed.slice(0, index + 1)}${comma}\n  "${WORLD_STATE_KEY}": ${valueJson}\n}`;
}

/**
 * 把**世界形状**并进既有状态文件（**新增／替换一个顶层键 `world`**）。
 * - 取值非法 ⇒ **抛**（可见拒绝；调用方不会把非法值写进盘）。
 * - 文件读不到／不是 JSON 对象 ⇒ **抛**（**不新建**一个只有 `world` 的文件——那会截断既有状态）。
 * - 成功 ⇒ 返回落盘结论（含**回读校验**：写完立刻从盘上读回比对）。
 * - 〔H52〕`seed` **必填，且必须是已解析的种子**（`ResolvedWorldSeed`）。本件原来的 `seed ?? ''` 兜底**已删**：
 *   空串曾让写侧落 `seed:''`、读侧（`diary-vault.ts:129`）判「缺种子」当场抛，同一次初始化里出现两个种子
 *   （断面是随机非空值、状态文件是空串）⇒ `/turn` 500。现在「空 ⇒ 或随机」只由
 *   `core/init/world-seed.ts:resolveWorldSeedFromText` 判一次，本件只**消费**结果、不再自带兜底。
 */
export function persistWorldToStateFile(statePath: string, world: WorldSelection, seed: ResolvedWorldSeed): PersistedWorldWrite {
  const verdict = validateWorld(world);
  // `task-182`／A3：同一条世界门上**再一处**抛出点，同样带细分码（文案一字未改）。
  if (!verdict.ok) throw worldRefusalError(verdict.code, `世界两维不合法（${String(verdict.code)}）：${String(verdict.message)}`);
  if (typeof seed?.value !== 'string' || seed.value.trim() === '') {
    throw new Error('写世界两维失败：种子必须是**已解析**的非空值（初始化清单.md L78「同一个种子必须得到同一个世界」）——先经 core/init/world-seed.ts:resolveWorldSeedFromText；本件不自带兜底');
  }
  // **形状**由 `shapeOf(两维)` 给（描述／权重／事件池／潮汐规则），不是调用方手写的那一份。
  const shape = shapeOf(String(world.nature), String(world.civ));
  const block: PersistedWorldShapeBlock = {
    nature: shape.nature, civ: shape.civ, seed: seed.value, seedSource: seed.source === 'random' ? 'random' : 'user',
    description: shape.description, weatherWeights: shape.weatherWeights,
    // 〔R77〕开关缺省＝开（`team/DECISIONS-xinyun.md` §41「同一天气之下」的默认取向）；**不是**两维的默认值。
    sync: world.sync ?? true,
  };
  let text: string;
  try {
    text = readFileSync(statePath, 'utf8');
  } catch (error) {
    throw new Error(`写世界两维失败：读不到既有状态文件 ${statePath}（${describe(error)}）——**不新建状态文件**`);
  }
  const hasBom = text.startsWith('\uFEFF');
  const body = hasBom ? text.slice(1) : text;
  const endsWithNewline = /\r?\n$/u.test(body);
  let parsed: unknown;
  try {
    parsed = JSON.parse(body) as unknown;
  } catch (error) {
    throw new Error(`写世界两维失败：既有状态文件不是合法 JSON ${statePath}（${describe(error)}）`);
  }
  if (!isRecord(parsed)) throw new Error(`写世界两维失败：既有状态文件不是 JSON 对象 ${statePath}`);
  const valueJson = JSON.stringify(block);
  const replaced = spliceExistingWorld(body, valueJson);
  const inserted = replaced === null ? insertWorldKey(body, valueJson) : null;
  const kind: PersistedWorldWrite['spliceKind'] = replaced !== null ? 'replaced' : inserted !== null ? 'inserted' : 'reformatted';
  const edited = replaced ?? inserted ?? `${JSON.stringify({ ...parsed, [WORLD_STATE_KEY]: block }, null, 2)}${endsWithNewline ? '\n' : ''}`;
  const next = kind === 'reformatted' || !endsWithNewline ? edited : `${edited.replace(/\n$/u, '')}\n`;
  writeFileSync(statePath, hasBom ? `\uFEFF${next}` : next, 'utf8');
  // 回读（**同一份盘上文件**，不是内存里的副本）：两维必须与落进去的逐字相等。
  const readBack = JSON.parse(readFileSync(statePath, 'utf8').replace(/^\uFEFF/u, '')) as Record<string, unknown>;
  const readBackBlock = isRecord(readBack[WORLD_STATE_KEY]) ? readBack[WORLD_STATE_KEY] : {};
  const readBackVerifies = readBackBlock['nature'] === block.nature && readBackBlock['civ'] === block.civ;
  return { path: statePath, key: WORLD_STATE_KEY, world: block, readBackVerifies, spliceKind: kind };
}
