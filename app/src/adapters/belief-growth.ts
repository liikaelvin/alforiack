/**
 * adapters/belief-growth.ts —— 〔成长〕信念变动 ⇒ **对这个人的人格轴微调** ⇒ 走初始化链路重算基线
 *
 * ## 所有者口径（2026-12-08）
 * > 「产生新的信念，模型要做的是：这句话，对于这个人（把哪些轴给他看）产生的影响。返回后走初始化链路（后台）
 * >  把牵扯面算好，当前轮次结束后替换好相关文件。」
 * > 「只是用初始化链路里面的算式把初始值加偏移值之后的新值算一遍，应该会得到新的基线和权重，
 * >  但是不改变当前状态，改变的是下一轮的推动量。」
 *
 * ## 形状（一条变动的信念一次模型调用，逐条；一轮上限 {@link MAX_GROWTHS_PER_ROUND}）
 * ```
 * 信念文本 ＋ 13 根轴的清单（id／问句／两端）  ──模型──▶  push{轴 id → 增量}
 * push 落到该条信念的 `push` 格（信念库）
 * 新轴值 = recomputeAxes(初始值 axes, 当前核, 带 push 的核, 13 轴 id)      ← 既有算式，不新造
 * 走初始化链路：新轴值 → bits → restingOf／affectionBaseOf → personaPositionsOf → applyPersonaEndpoints
 *   ⇒ 新的基线（resting 十维／affectionBase 六维／personaAxes）
 * **只写 `initParams`（基线）**：`character` 块（当前情绪／感情当前值／派生量）一个字不动。
 * ```
 *
 * ## 档案隔离
 * 写盘前比对「任务启动时的档案 id」与「现在 `state/archive-layout.json` 的 current」：
 * 任一未知或不同 ⇒ **不写**，记读数（`archive-switched`／`archive-unknown`）。两处写盘都过这道闸。
 *
 * ## 不做的事
 * 不新造阈值、不碰 `character` 块、不改 `axes`（初始值）、不重试模型调用（一次一条）。
 */

import { existsSync, readFileSync } from 'node:fs';

import { affectionBaseOf, restingOf } from '../core/init/preset-gen.js';
import { AFFECTION_PERSONA, RESTING_PERSONA, applyPersonaEndpoints } from '../core/init/persona-endpoints.js';
import { initParamsOfSnapshot, writeInitParams, type InitParams } from '../core/init/init-params.js';
import { recomputeAxes } from '../core/memory/creed-growth.js';
import { beliefStoreOf, type Belief, type BeliefStore } from '../core/memory/belief.js';
import { readBeliefStore, writeBeliefStore } from './belief-wire.js';
import { bitsOfProfileAxes, personaPositionsOf } from './init-profile.js';
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';

/** 一轮最多做几条成长（防信念大洗牌时把模型打爆）。 */
export const MAX_GROWTHS_PER_ROUND = 3;
/** 单条信念任一轴的增量上限（**归一化**，绝对值）：模型给的是「轴位 t∈[0,1]」的偏移。 */
export const MAX_PUSH_ABS = 0.5;
/** 轴滑条的量程（`initParams.axes` 的刻度：−100…+100）。 */
export const AXIS_SLIDER_SPAN = 200;

const SNAPSHOT_FILE = 'app/runtime/snapshot.json';
const ARCHIVE_LAYOUT_FILE = 'state/archive-layout.json';
const AXIS_FILE = 'app/data/preset-axis.json';

/** 数据件里的一行（宽松读：字段可能缺）。 */
type RawAxisRow = {
  readonly id?: unknown;
  readonly question?: unknown;
  readonly poles?: { readonly left?: { readonly semantics?: unknown }; readonly right?: { readonly semantics?: unknown } };
};

/** 轴表的一行（给模型看的形状）。 */
export interface AxisCatalogRow {
  readonly id: string;
  readonly question: string;
  readonly left: string;
  readonly right: string;
}

/** 一次成长的入参。 */
export interface BeliefGrowthInput {
  readonly llm: Llm;
  readonly at: number;
  readonly deadline: Timestamp;
  readonly store: BeliefStore;
  /** 本轮**有变动**的信念 id（created／replaced；由调用方给，不猜）。 */
  readonly changedIds: readonly string[];
  readonly snapshotFile?: string;
  readonly storeFile?: string;
  readonly archiveLayoutFile?: string;
}

/** 一次成长的结果（没落盘的原因也照实报）。 */
export interface BeliefGrowthReading {
  readonly at: number;
  readonly tried: number;
  readonly pushed: readonly { readonly beliefId: string; readonly axes: readonly string[] }[];
  readonly errors: readonly string[];
  readonly written: 'ok' | 'archive-switched' | 'archive-unknown' | 'no-change' | 'no-init-params';
  readonly axisBefore: Readonly<Record<string, number>> | null;
  readonly axisAfter: Readonly<Record<string, number>> | null;
  readonly restingBefore: Readonly<Record<string, number>> | null;
  readonly restingAfter: Readonly<Record<string, number>> | null;
}

const readJson = (file: string): unknown => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));

/** 当前档案 id（`state/archive-layout.json` 的 `current`；读不到 ⇒ `null`）。 */
export function currentArchiveIdOf(layoutFile: string = ARCHIVE_LAYOUT_FILE): string | null {
  try {
    if (!existsSync(layoutFile)) return null;
    const raw = readJson(layoutFile) as { readonly current?: unknown };
    return typeof raw.current === 'string' && raw.current.trim() !== '' ? raw.current : null;
  } catch {
    return null;
  }
}

/** 13 轴 id（`preset-axis.json` 的 axes ＋ personalityAxes）。 */
export function axisIdsOf(file: string = AXIS_FILE): readonly string[] {
  const raw = readJson(file) as { readonly axes?: readonly { readonly id?: unknown }[]; readonly personalityAxes?: readonly { readonly id?: unknown }[] };
  const ids: string[] = [];
  for (const row of [...(raw.axes ?? []), ...(raw.personalityAxes ?? [])]) {
    if (typeof row.id === 'string' && row.id !== '') ids.push(row.id);
  }
  return Object.freeze(ids);
}

/** 轴表（给模型看：id／问句／两端语义）。 */
export function axisCatalogOf(file: string = AXIS_FILE): readonly AxisCatalogRow[] {

  const raw = readJson(file) as { readonly axes?: readonly RawAxisRow[]; readonly personalityAxes?: readonly RawAxisRow[] };
  const rows: AxisCatalogRow[] = [];
  for (const row of [...(raw.axes ?? []), ...(raw.personalityAxes ?? [])]) {
    if (typeof row.id !== 'string' || row.id === '') continue;
    rows.push(Object.freeze({
      id: row.id,
      question: typeof row.question === 'string' ? row.question : '',
      left: typeof row.poles?.left?.semantics === 'string' ? row.poles.left.semantics : '',
      right: typeof row.poles?.right?.semantics === 'string' ? row.poles.right.semantics : '',
    }));
  }
  return Object.freeze(rows);
}

/**
 * **重算基线与轴值**（纯编排，不写盘）：轴值＝初始值＋Σ（当前核的 push）；
 * 再走初始化链路（bits → restingOf／affectionBaseOf → personaAxes → applyPersonaEndpoints）得到新基线。
 */
export function rebaseBeliefBaseline(input: {
  readonly params: InitParams;
  readonly creeds: readonly { readonly id: string; readonly status?: string; readonly affectionPush?: Readonly<Record<string, number>> }[];
  readonly coreIds: readonly string[];
  readonly axisIds: readonly string[];
}): { readonly axisValues: Readonly<Record<string, number>>; readonly personaAxes: Record<string, number>; readonly resting: Record<string, number>; readonly affectionBase: Record<string, number> } {
  const axis = recomputeAxes(input.params.axes, { creedIds: input.coreIds }, input.creeds, { axisIds: input.axisIds });
  const nextAxes = axis.axes;
  const bits = bitsOfProfileAxes(nextAxes);
  const personaAxes = personaPositionsOf(nextAxes);
  const resting = applyPersonaEndpoints(RESTING_PERSONA, restingOf(bits).resting, personaAxes, '静息').values;
  const affectionBase = applyPersonaEndpoints(AFFECTION_PERSONA, affectionBaseOf(bits).base, personaAxes, '感情基础').values;
  return Object.freeze({ axisValues: nextAxes, personaAxes, resting, affectionBase });
}

/** 解析模型回的 `push`（只收对象；轴 id 与上限由调用方校验；空对象＝这条信念不推）。 */
export function parsePushOf(raw: string): Record<string, number> {
  const text = raw.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error(`模型回复里找不到 JSON 对象（前 200 字）：${raw.slice(0, 200)}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1)) as unknown;
  } catch (error) {
    throw new Error(`模型回复的 JSON 解析失败：${error instanceof Error ? error.message : String(error)}`);
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('模型回复的 JSON 须为对象');
  const pushRaw = (parsed as { readonly push?: unknown }).push;
  if (pushRaw === undefined) return {};
  if (typeof pushRaw !== 'object' || pushRaw === null || Array.isArray(pushRaw)) throw new Error(`push 须为对象：${JSON.stringify(pushRaw)}`);
  const out: Record<string, number> = {};
  for (const [axis, value] of Object.entries(pushRaw)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`push.${axis} 须为有限数：${JSON.stringify(value)}`);
    out[axis] = value;
  }
  return out;
}

/** 轴表 → 提示词里的几行（id：问句（左 ⇄ 右））。 */
function catalogLinesOf(catalog: readonly AxisCatalogRow[]): string {
  return catalog.map((row) => `- ${row.id}：${row.question}（${row.left} ⇄ ${row.right}）`).join('\n');
}

/** 一次模型调用：这条信念对这个人在这些轴上产生什么影响。 */
async function pushOfBelief(llm: Llm, belief: Belief, catalog: readonly AxisCatalogRow[], deadline: Timestamp): Promise<Record<string, number>> {
  const system = [
    '你在做一件事：读一句「她刚刚立住的信念」，判断这句话**对这个人（她）**在**人格轴**上产生什么影响。',
    '给她看的是 13 根轴（每根一行：轴 id、问句、两端的意思）。',
    '只回一个 JSON 对象：{"push":{"<轴 id>":<增量>, …},"why":"<一句话，依据这句信念的哪个词>"}',
    '- 增量是**微调**，用**归一化偏移**：0 = 不动、±1 = 从轴的一头挪到另一头；绝对值 ≤ 0.5（超过会被拒）；',
    '- 只给真正被这句话推动的那几根轴，其余不给；',
    '- 拿不准就不给（空对象 `"push":{}` 是合法答案），**不许凑数**；',
    '- 轴 id 必须逐字来自上面那张表，不许自造。',
  ].join('\n');
  const user = [
    '【13 根人格轴】',
    catalogLinesOf(catalog),
    '',
    '【她刚立住的信念】',
    belief.text,
    '',
    '这句话对这个人的人格轴产生什么影响？',
  ].join('\n');
  const raw = await llm.complete({ system, messages: [{ role: 'user', content: user }], deadline });
  return parsePushOf(raw);
}

/** 校验 push：轴 id 必须在表里、值必须有限且 ≤ `MAX_PUSH_ABS`（超了拒，不截断）。 */
function checkedPushOf(push: Record<string, number>, axisIds: readonly string[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [axis, value] of Object.entries(push)) {
    if (!axisIds.includes(axis)) throw new Error(`push 里有自造轴 id：${JSON.stringify(axis)}（须来自 preset-axis.json）`);
    if (Math.abs(value) > MAX_PUSH_ABS) throw new Error(`push.${axis} 超出微调上限 ${String(MAX_PUSH_ABS)}：${JSON.stringify(value)}`);
    /* 〔刻度对齐〕模型给的是归一化偏移，轴值是滑条刻度 ⇒ 乘量程折回滑条点（0.3 ⇒ 60 点）。 */
    const scaled = value * AXIS_SLIDER_SPAN;
    if (scaled !== 0) out[axis] = scaled;
  }
  return out;
}

/**
 * **跑一轮成长**（后台；调用方不要 await 在对话路径上）。
 *
 * 顺序：读库与断面 → 逐条变动信念调模型得 push → 落信念库（`push` 格）→ 重算基线与轴值 → 写回断面。
 * 档案 id 在**启动时**与**写盘前**各读一次，不同就不写。
 */
export async function runBeliefGrowth(input: BeliefGrowthInput): Promise<BeliefGrowthReading> {
  const snapshotFile = input.snapshotFile ?? SNAPSHOT_FILE;
  const storeFile = input.storeFile ?? 'app/runtime/beliefs.json';
  const startedArchive = currentArchiveIdOf(input.archiveLayoutFile ?? ARCHIVE_LAYOUT_FILE);
  const axisIds = axisIdsOf();
  const catalog = axisCatalogOf();
  const before = initParamsOfSnapshot(snapshotFile);
  const base = Object.freeze({
    at: input.at, tried: 0, errors: [] as string[],
    pushed: [] as { readonly beliefId: string; readonly axes: readonly string[] }[],
    axisBefore: before.params === null ? null : before.params.axisValues ?? null,
    axisAfter: null as Readonly<Record<string, number>> | null,
    restingBefore: before.params === null ? null : before.params.resting,
    restingAfter: null as Readonly<Record<string, number>> | null,
  });
  if (before.params === null) return Object.freeze({ ...base, written: 'no-init-params' as const });
  if (input.changedIds.length === 0) return Object.freeze({ ...base, written: 'no-change' as const });

  let store = beliefStoreOf(input.store);
  let tried = 0;
  const errors: string[] = [];
  const pushed: { readonly beliefId: string; readonly axes: readonly string[] }[] = [];
  for (const beliefId of input.changedIds.slice(0, MAX_GROWTHS_PER_ROUND)) {
    const belief = store.beliefs.find((row) => row.id === beliefId);
    if (belief === undefined) { errors.push(`${beliefId}：信念库里找不到（不给它算成长）`); continue; }
    tried += 1;
    try {
      const push = checkedPushOf(await pushOfBelief(input.llm, belief, catalog, input.deadline), axisIds);
      store = beliefStoreOf({
        ...store,
        beliefs: store.beliefs.map((row) => (row.id === beliefId ? { ...row, push } : row)),
      });
      pushed.push(Object.freeze({ beliefId, axes: Object.freeze(Object.keys(push)) }));
    } catch (error) {
      errors.push(`${beliefId}：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (errors.length > 0 && pushed.length === 0) return Object.freeze({ ...base, tried, errors: Object.freeze(errors), written: 'no-change' as const });

  const coreIds = store.beliefs.filter((row) => row.status === 'standing' && row.replacedBy === null).map((row) => row.id);
  const next = rebaseBeliefBaseline({
    params: before.params,
    /* 〔格名对齐〕`recomputeAxes` 读的是 `affectionPush` 这一格（键＝轴 id）；本库存的是 `push`（同义），按格名映射一次、值原样。 */
    creeds: store.beliefs.map((row) => ({ id: row.id, status: row.status, ...(row.push === undefined ? {} : { affectionPush: row.push }) })),
    coreIds,
    axisIds,
  });

  /* 档案闸：写盘前再读一次「现在是谁」。 */
  const nowArchive = currentArchiveIdOf(input.archiveLayoutFile ?? ARCHIVE_LAYOUT_FILE);
  if (startedArchive === null || nowArchive === null) {
    return Object.freeze({ ...base, tried, errors: Object.freeze(errors), written: 'archive-unknown' as const });
  }
  if (startedArchive !== nowArchive) {
    return Object.freeze({ ...base, tried, errors: Object.freeze(errors), written: 'archive-switched' as const });
  }

  if (pushed.length > 0) writeBeliefStore(storeFile, store, input.at);
  const nextParams: InitParams = Object.freeze({
    ...before.params,
    axisValues: next.axisValues,
    personaAxes: next.personaAxes,
    resting: next.resting,
    affectionBase: next.affectionBase,
    at: input.at,
    source: 'belief-adjust',
  });
  writeInitParams(snapshotFile, nextParams);

  return Object.freeze({
    ...base, tried, errors: Object.freeze(errors), pushed: Object.freeze(pushed), written: 'ok' as const,
    axisAfter: next.axisValues, restingAfter: next.resting,
  });
}

/** 判一条信念是否算「有变动」（给调用方用：created／replaced 的 id 清单）。 */
export function changedBeliefIdsOf(before: BeliefStore, after: BeliefStore): readonly string[] {
  const ids = new Set<string>();
  const beforeById = new Map(before.beliefs.map((row) => [row.id, row]));
  for (const row of after.beliefs) {
    const old = beforeById.get(row.id);
    if (old === undefined) { ids.add(row.id); continue; }
    if (old.text !== row.text || old.replacedBy !== row.replacedBy || old.status !== row.status) ids.add(row.id);
  }
  return Object.freeze([...ids]);
}

/** `readBeliefStore` 的转出（调用方要读库时用这个，别自己拼形状）。 */
export function beliefStoreOfFile(file: string): BeliefStore {
  return readBeliefStore(file);
}
