/**
 * core/subconscious/sleep-params.ts —— H96·sd「睡眠参数」数据件的**唯一读数处**
 *
 * ## 它补的是什么
 * 睡眠结算（`sleep-settle.ts`）与节律判定（`sleep-rhythm.ts`）与第三层（`sleep-third-layer.ts`）都
 * **只认注入**、缺一格即抛；而产品侧此前**从来没有**这份注入（`product-wire.ts:PRODUCT_WIRE_SLEEP` 恒 `null` 的
 * 直接后果：产品链上睡眠结算一次都不会发生，见 `app/reports/h95-verify.md` §1-E1）。
 * 本件把 `app/data/sleep-params.json` 读成那三处要的对象，**一个数值都不落在代码里**。
 *
 * ## 口径（不新造）
 * - 数据件形状：每键 `{value, source|gap}`（同 `app/data/lifecycle-params.json`）；本件只认 `value`，
 *   `source`／`gap` 是给人看的出处，代码不解释（解释权在数据件本身）。
 * - 缺键／非有限数／非正秒数／`minMembers < 2` ⇒ **抛并点名键**：判据一律复用
 *   `sleep-rhythm.ts:assertSleepRhythmParams` 与 `sleep-third-layer.ts:assertThirdLayerParams`
 *   （本件不重写第二份阈值校验）。
 * - 读法照 `core/memory/growth.ts:38` 的既有 loader（`readFileSync` ＋ 逐键取 `.value` ＋ 不符即抛）。
 *
 * ## 未做（如实申报）
 * - 不做 `gap` 的自动发现／告警：带 `gap` 的键在本件看来与带 `source` 的键没有区别（都是数）。
 *   哪些键是占位值，写在数据件与本批报告 `app/reports/h96-sleep-drives.md` 里。
 * - 不缓存、不热更新：一次装配读一次（与 `loadLifecycleParams` 同）。
 */

import { readFileSync } from 'node:fs';
import { assertSleepRhythmParams, type SleepRhythmParams } from './sleep-rhythm.js';
import { assertThirdLayerParams, type ThirdLayerParams } from './sleep-third-layer.js';

/** 数据件默认落点（相对进程 cwd；同 `loadLifecycleParams` 的取法）。 */
export const SLEEP_PARAMS_FILE = 'app/data/sleep-params.json';

/** 一份睡眠参数：节律（段表＋长睡眠判据）＋第三层（老资历／多个）。 */
export interface SleepParams {
  readonly rhythm: SleepRhythmParams;
  readonly thirdLayer: ThirdLayerParams;
}

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 取 `键.value`（缺键／缺 `value`／非有限数 ⇒ 抛并点名键；不补默认值）。 */
function valueOf(root: Readonly<Record<string, unknown>>, key: string): unknown {
  const node = root[key];
  if (!isRecord(node)) fail(`睡眠参数件缺键或形状不符（应为 {value, source|gap}）：${key}`);
  if (!('value' in node)) fail(`睡眠参数件 ${key} 缺 value（不补默认值）`);
  return node['value'];
}

function numberAt(root: Readonly<Record<string, unknown>>, key: string): number {
  const raw = valueOf(root, key);
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    fail(`睡眠参数件 ${key}.value 须为有限数：${JSON.stringify(raw)}`);
  }
  return raw;
}

/** 段表三格（浅→深→浅）：`segments.value` 本身是 `{三格: 秒数}`，不是每格再套一层 `{value}`。 */
function segmentsOf(root: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const raw = valueOf(root, 'segments');
  if (!isRecord(raw)) fail(`睡眠参数件 segments.value 须为对象（三格秒数）：${JSON.stringify(raw)}`);
  return raw;
}

/** 段表里的一格（缺键／非有限数 ⇒ 抛并点名那一格）。 */
function segmentSecondAt(node: Readonly<Record<string, unknown>>, key: string): number {
  if (!(key in node)) fail(`睡眠参数件 segments.value 缺键：${key}`);
  const raw = node[key];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    fail(`睡眠参数件 segments.value.${key} 须为有限数（秒）：${JSON.stringify(raw)}`);
  }
  return raw;
}

/**
 * **读睡眠参数件**（`file` 缺省＝{@link SLEEP_PARAMS_FILE}）。
 *
 * 形状／取值校验全部交给既有断言（缺项／非法 ⇒ 抛并点名那一格），本件只做「`{value}` 拆包」。
 */
export function loadSleepParams(file: string = SLEEP_PARAMS_FILE): SleepParams {
  if (typeof file !== 'string' || file === '') fail(`睡眠参数件路径须为非空串：${JSON.stringify(file)}`);
  const parsed: unknown = JSON.parse(readFileSync(file, 'utf8'));
  if (!isRecord(parsed)) fail(`睡眠参数件不是 JSON 对象（${file}）`);
  const segmentsNode = segmentsOf(parsed);
  const rhythm = {
    segments: {
      lightBeforeDeepSeconds: segmentSecondAt(segmentsNode, 'lightBeforeDeepSeconds'),
      deepSeconds: segmentSecondAt(segmentsNode, 'deepSeconds'),
      lightAfterDeepSeconds: segmentSecondAt(segmentsNode, 'lightAfterDeepSeconds'),
    },
    longSleepSeconds: numberAt(parsed, 'longSleepSeconds'),
  };
  const thirdLayer = {
    minSeenCount: numberAt(parsed, 'minSeenCount'),
    minMembers: numberAt(parsed, 'minMembers'),
  };
  // 判据唯一份在两个既有件里：形状／正数／`minMembers ≥ 2` 都走它们（本件不重写第二份校验）
  assertSleepRhythmParams(rhythm);
  assertThirdLayerParams(thirdLayer);
  return Object.freeze({ rhythm: Object.freeze(rhythm), thirdLayer: Object.freeze(thirdLayer) });
}
