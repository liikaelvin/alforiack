/**
 * adapters/state-bootstrap.ts —— **冷启时由 `/init/confirm` 造出状态文件**（〔H53〕）
 *
 * ## 为什么需要它（H53 从零跑通的硬缺口，不是推演）
 * - `/turn` 的注入状态**只从状态文件读**：`adapters/ui-api.ts` 的
 *   `const state = readStateFile(config.statePath);` ⇒ 文件不在盘即 `读不到文件:<path>(ENOENT)`。
 * - 而 `POST /init/confirm` 那一侧原本只有**就地改既有文件**的写者（`adapters/world-persist.ts`），
 *   读不到既有文件时它**当场抛**「**不新建状态文件**」。
 * - 两侧合起来：`statePath` 指向一个**从零不存在**的路径时，`/init/confirm` 与 `/turn` 恒失败。
 *   实测原文（`_tmp/h53/run/probe-before-fix.json`）：
 *   `写世界两维失败：读不到既有状态文件 _tmp/h53/state/state.json（ENOENT …）——**不新建状态文件**`。
 *
 * ## 本件做什么（**补缺失的创建路径**，不是放宽检查）
 * **只在那份文件不存在时**，用**本次初始化链路自己已经产出的**东西造出它：
 * - 表达六维：`core/derive/expression-baseline.ts:expressionBaselineFrom`（初始化那一路与派生视图
 *   `core/derive/snapshot-view.ts:178` 用的是**同一个出口**）——句长区间＋四个标量＋称呼；
 * - 情绪：断面 `character.emotion`（`/init/confirm` 刚由 `core/init/init-snapshot-complete.ts:193`
 *   写进去的**当前值**）；断面里没有这一格时退回 `emotionInitOfBits(bits).base`（静息值拷贝一次，
 *   同一出口）——读数里如实标用了哪一支。
 * 落盘格式＝`readStateFile` 认的形状（`{expression:{正式键名…}, emotion:{…}}`），2 空格缩进、末尾换行。
 *
 * ## 边界（如实申报）
 * - **不改既有行为**：文件存在 ⇒ 本函数**一个字不写**（返回 `created:false`），
 *   `world-persist.ts` 的就地替换／插入分支一条不动。
 * - **不放宽守卫**：世界两维仍走 `core/compile/world.ts:validateWorld`（由 `world-persist.ts` 调）；
 *   本件**不碰**世界那块，也不复制它。
 * - **不新增写入口**：本件是**函数**，被既有的 `POST /init/confirm` 调用（`WRITE_ACTIONS` 仍恰 5 条）。
 * - **不造值**：六维与情绪全部来自上面那两处既有出口；本件不写 `0`／`0.5` 冒充缺项。
 */
import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
// 本仓无 `@types/node`（`app/tsconfig.json` 的 `"types": []`）：只补本件实际用到的形状（与 `draft-store.ts` 同一写法）。
declare module 'node:fs' { export function renameSync(from: string, to: string): void }
declare module 'node:path' { export function dirname(path: string): string }
import { dirname } from 'node:path';

import { readSnapshotRaw } from '../core/snapshot.js';
import { presetOf, type Pole } from '../core/init/preset-gen.js';
import { emotionInitOfBits } from '../core/init/snapshot-emotion.js';
import { expressionBaselineFrom } from '../core/derive/expression-baseline.js';

/** 状态文件里表达六维的**正式键名**（顺序即注入顺序；与 `adapters/file-inputs.ts:DIMENSION_NAMES` 同一组）。 */
export const STATE_EXPRESSION_KEYS = ['句长', '动作密度', '比喻温度', '自我暴露', '主动', '称呼'] as const;

/** 一次冷启补建的读数（给 `/init/confirm` 的回执与报告当证据）。 */
export interface StateBootstrapResult {
  /** 造了没有（`false`＝文件本来就在，本件一个字没写）。 */
  readonly created: boolean;
  /** 造／看的那份文件（＝既有 `statePath`）。 */
  readonly path: string;
  /** 表达六维的**来源**（恒为派生基线那一个出口）。 */
  readonly expressionSource: string;
  /** 情绪值的来源：`snapshot`＝断面 `character.emotion`（当前值）／`resting`＝`emotionInitOfBits(bits).base`。 */
  readonly emotionSource: 'snapshot' | 'resting' | null;
  /** 情绪写了几维（`created:false` 时为 `null`）。 */
  readonly emotionDims: number | null;
  /** 表达六维的键（写盘的那一组；`created:false` 时为 `null`）。 */
  readonly expressionKeys: readonly string[] | null;
}

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 从断面取 `character.emotion`（数字表）；不是数字表 ⇒ `undefined`（交由静息值那一支，不猜）。 */
function emotionOfSnapshot(raw: Record<string, unknown>): Readonly<Record<string, number>> | undefined {
  const character = raw['character'];
  const emotion = isObj(character) ? character['emotion'] : undefined;
  if (!isObj(emotion)) return undefined;
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(emotion)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return undefined;
    out[key] = value;
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

/**
 * **冷启补建状态文件**：`statePath` 不存在 ⇒ 用断面＋既有派生出口造出它；存在 ⇒ 什么都不做。
 *
 * @param input.statePath `/turn` 读的那份状态文件（＝`UiWriteApiConfig.statePath`）。
 * @param input.snapshotPath 刚被 `/init/confirm` 补全过的断面（`classId`／`character.emotion` 从这里取）。
 */
export function bootstrapStateAtConfirm(input: { readonly statePath: string; readonly snapshotPath: string }): StateBootstrapResult {
  if (existsSync(input.statePath)) {
    return { created: false, path: input.statePath, expressionSource: 'existing-file（未写：文件本来就在）', emotionSource: null, emotionDims: null, expressionKeys: null };
  }
  const raw = readSnapshotRaw(input.snapshotPath);
  if (raw === null) throw new Error(`[state-bootstrap] 断面不存在（${input.snapshotPath}）：冷启造状态文件的 classId／情绪都要从断面取（本件不猜）`);
  const classId = raw['classId'];
  if (typeof classId !== 'string' || !/^[LR]+$/u.test(classId)) {
    throw new Error(`[state-bootstrap] 断面缺 classId（或非 L／R 极性串）：表达基线无从现算（不默认某一类），收到 ${String(classId)}`);
  }
  const bits = [...classId] as Pole[];
  const preset = presetOf(bits);
  const init = emotionInitOfBits(bits);
  // 表达六维：与派生视图同一个出口（`core/derive/snapshot-view.ts:178` 的 expressionBaselineFrom）。
  const baseline = expressionBaselineFrom(preset.values, init.base);
  const profile = baseline.profile;
  const snapshotEmotion = emotionOfSnapshot(raw);
  const emotion = snapshotEmotion ?? init.base;
  const emotionSource: 'snapshot' | 'resting' = snapshotEmotion === undefined ? 'resting' : 'snapshot';
  const document = {
    _note: '〔H53〕由 POST /init/confirm 在 statePath 不存在时**按本次初始化已产出的输入与状态**造出：表达六维＝core/derive/expression-baseline.ts:expressionBaselineFrom（与派生视图同一出口）；情绪＝断面 character.emotion（缺则 emotionInitOfBits 的静息值拷贝）。不手写数值。',
    expression: {
      句长: { min: profile.sentenceLength.min, max: profile.sentenceLength.max },
      动作密度: profile.actionDensity,
      比喻温度: profile.metaphorTemperature,
      自我暴露: profile.selfDisclosure,
      主动: profile.initiative,
      称呼: profile.addressForm,
    },
    emotion: { ...emotion },
  };
  mkdirSync(dirname(input.statePath), { recursive: true });
  const text = `${JSON.stringify(document, null, 2)}\n`;
  // 原子写（`.tmp` → `rename`），与仓内其它落盘同一套：先写全再换名，不露半截文件。
  const temp = `${input.statePath}.tmp`;
  writeFileSync(temp, text, 'utf8');
  renameSync(temp, input.statePath);
  return {
    created: true, path: input.statePath,
    expressionSource: 'core/derive/expression-baseline.ts:expressionBaselineFrom(presetOf(bits).values, emotionInitOfBits(bits).base)',
    emotionSource, emotionDims: Object.keys(emotion).length, expressionKeys: [...STATE_EXPRESSION_KEYS],
  };
}
