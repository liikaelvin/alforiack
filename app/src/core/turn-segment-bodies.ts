/**
 * core/turn-segment-bodies.ts —— **一轮的 8 段，各是一段**（S1／`h26` P0-4）
 *
 * 〔H33·A2 搬迁〕原在 `core/modules/turn-segments.ts`。搬到 core 库层两条理由：
 * ① 模块层文件不许值 import 另一个模块层文件（A1 `check-layers.mjs` 的 L-R1）——本件是**段落体库**（纯函数），
 *    登记成模块的是 `modules/turn-chain.ts`（spec＋handle）；
 * ② 段体不吃任何依赖（无文件读、无默认值、无 new），故落在库层才与「模块只经 main 拿依赖」自洽。
 *
 * ## 为什么有这个文件
 * `h26` 审计：设计 8 段（壁→评价→情绪→感情→表达→说话→写回→记忆）**全在 `turn` 一个模块内**
 * （`adapters/ui-api.ts` 注册 `turn` → `runTurnRound` → 整条 pipeline），main 的分派表里
 * 只能看到 `turn` 一个 id ⇒ 任一段失败只表现为「turn 抛错」，顺序不可观测、段落不可单测。
 * 所有者裁定（本批）：**main 是调度器**，分派表里必须看得见每一段；每段独立、可观测、可失败、可单测。
 *
 * ## 本文件只做一件事：把 8 段各自的**段落体**声明成可取用的单段函数
 * - 每段一个 `step`：入参＝`{signal, now, upstream, provided, ports}`，出参＝`{status, out, gaps}`；
 * - 段与段**不互相调用**：上游只经 `upstream`（＝上游片区里本信号那条记录）交接；
 * - 段内的算式**不重写**：能调既有单段实现的就调（`crossDimensionWall`／`emotionDimStep`／
 *   `affectionOfEmotion`／`expressionProfileOf`／`writeMemory`）；需要模型口的（评价／说话）走注入端口；
 * - **缺依据一律 `status:'missing'` 并逐条点名缺什么**（不按 0 顶、不拿未接线过滤器冒充判定）。
 *
 * ## 缺省（产品路径）下会发生什么——如实说
 * `adapters/ui-api-wired.ts` 的 `createSignalBridge` 不注入 `TurnChainPorts`，信号载荷里也没有
 * `turnSegments` ⇒ 需要模型口／断面入参的段记 `missing`（点名缺哪一格），**不假装算过**。
 * 本文件**不自造**任何数值、默认类别、默认阈值。
 *
 * ## 〔H39·FE〕**段入参里没有 `anchor` 一格**（幂等判据的「锚点」这一半怎么落）
 * 审计 `h39-E.md` E7 判「无法判定」：判据原文是「同一 (**上次锚点**, now) 算两遍」，而本链的段入参只有
 * {@link SegmentStepInput} 那六格——`signal`（`seq`＋`payload`）、`now`、`upstream`、`provided`、`ports`，
 * **没有 `anchor`**（`core/event/anchor.ts:advanceAnchor` 只被时间线／权限件消费，本链零处）。
 * 因此本链上「同锚点」实际落成「**同一 `signal.trace.at` ＋ 同一 `now`**」，取证为
 * `app/scripts/run-chain-sample.mjs`（固定钟）＋`app/scripts/fingerprint.mjs`（`payload` 层指纹）。
 * 再往下走要真 anchor 参与，就得给 {@link SegmentStepInput} 加一格，**同时**要有消费它的判据件
 * （现在没有：`h39-E.md` E7 的待补项）——两件一起做才不是空接线，故本排**不加**这一格，
 * 在报告里把它登记为归属缺口（缺的是判据件，不是段体）。本段只写口径，段体算式一字未动。
 */
import { crossDimensionWall, type SemanticDimensionFilter, type WallCategory, type WallDecision } from './protection/dimension-wall.js';
import { affectionOfEmotion, emotionDimStep, expressionProfileOf } from './segments/steps.js';
import { writeMemory } from './memory/library.js';
import type { ExpressionProfile } from '../types/expression.js';
import type { MemoryConfig, MemoryEntry } from '../types/memory.js';

/** 8 段的 id（逐字＝所有者裁定的链序：壁→评价→情绪→感情→表达→说话→写回→记忆）。 */
export const TURN_SEGMENT_IDS = [
  'wall',
  'appraisal',
  'emotion',
  'affection',
  'expression',
  'speech',
  'turn-write',
  'memory-write',
] as const;
export type TurnSegmentId = (typeof TURN_SEGMENT_IDS)[number];

/** 段的读数状态：`produced`（这段真算了）／`missing`（缺依据，`gaps` 逐条写明缺什么）。 */
export type SegmentStatus = 'produced' | 'missing';

/** 一段跑完的读数（落该段自己的片区；下游只读这份，不直接调上游）。 */
export interface SegmentRunResult {
  readonly status: SegmentStatus;
  readonly out: Readonly<Record<string, unknown>> | null;
  readonly gaps: readonly string[];
}

/** 上游交接的一份（＝上游片区里**本信号 seq** 那条记录）。 */
export interface SegmentUpstream {
  readonly status: SegmentStatus;
  readonly out: Readonly<Record<string, unknown>> | null;
}

/** 段的显式入参（信号载荷 `turnSegments[<段 id>]`；没有就 `null`，不造空对象冒充「给了」）。 */
export type SegmentProvided = Readonly<Record<string, unknown>> | null;

/** 端口：需要模型口的两段（评价／说话）与壁的语义过滤在此注入；**不给就是没接线**，不发明实现。 */
export interface TurnChainPorts {
  /** 壁（段 1）的语义过滤（`DimensionWallDeps.semantic`）。不给 ⇒ 壁段记 `missing`，
   *  **不拿 `createUnwiredSemanticFilter()`（恒拒）冒充判定**。 */
  readonly wallSemantic?: SemanticDimensionFilter;
  /** 评价（段 2）：〔H179 v4〕**旧六维端口已退役** —— 评价改「七个数」（`core/appraisal-delta.ts`），
   *  情绪改九维；本链的段 2 因此不再有模型端口，落 `missing` 并点名（不发明实现、不给旧六维）。 */
  readonly appraiseRetired?: never;
  /** 说话（段 6）：产品实现是 `core/reply.ts:composeReplyFromReadings`（要 `Llm`）。不给 ⇒ 记 `missing`。 */
  readonly compose?: (input: { readonly sentence: string; readonly atEpochSeconds: number }) => Promise<{ readonly text: string }> | { readonly text: string };
}

/** 一段的入参（`step` 的唯一入参）。 */
export interface SegmentStepInput {
  readonly id: TurnSegmentId;
  /** 本条信号的序号与载荷（只读；段不许改信号）。 */
  readonly signal: { readonly seq: number; readonly payload: Readonly<Record<string, unknown>> };
  readonly now: number;
  /** 上游各段在本信号上的产出（按段 id 索引；只有**排在前面且跑过**的段在这里）。 */
  readonly upstream: Readonly<Record<string, SegmentUpstream>>;
  readonly provided: SegmentProvided;
  readonly ports: TurnChainPorts;
}

/** 一段的声明＋段落体。 */
export interface TurnSegmentSpec {
  readonly id: TurnSegmentId;
  /** 中文段名（只作读数，不参与判定）。 */
  readonly label: string;
  /** 本段读什么（**下游只读上游片区**）。 */
  readonly requires: readonly string[];
  /** 本段写什么（片区名＝段 id）。 */
  readonly provides: readonly string[];
  readonly step: (input: SegmentStepInput) => Promise<SegmentRunResult> | SegmentRunResult;
}

/* ── 取值小工具（不猜、不顶：类型不对就报缺哪一格）────────────────────────────── */

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> => typeof value === 'object' && value !== null && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const text = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';

/** 把「缺项清单」折成段读数：有空 ⇒ `missing`（不产 `out`，不拿 `{}` 冒充有产出）。 */
const missingOf = (gaps: readonly string[]): SegmentRunResult => ({ status: 'missing', out: null, gaps });

/** 段入参合并规则：显式给的（`turnSegments[id]`）在前，上游产出**只补缺**（显式给的优先，不静默被覆盖）。 */
function mergeProvided(provided: SegmentProvided, upstream: Readonly<Record<string, SegmentUpstream>>, order: readonly TurnSegmentId[]): Readonly<Record<string, unknown>> {
  const merged: Record<string, unknown> = {};
  for (const id of order) {
    const row = upstream[id];
    if (row === undefined || row.out === null) continue;
    for (const [key, value] of Object.entries(row.out)) if (!(key in merged)) merged[key] = value;
  }
  if (provided !== null) for (const [key, value] of Object.entries(provided)) merged[key] = value;
  return merged;
}

/** 段 1 · 壁：`crossDimensionWall`（唯一通道）——缺类别／原句／语义过滤端口都记 `missing`。 */
const wallStep: TurnSegmentSpec['step'] = async ({ signal, now, provided, ports }) => {
  const gaps: string[] = [];
  const sentence = signal.payload['sentence'];
  if (!text(sentence)) gaps.push('壁判据的输入原句（信号载荷 payload.sentence）');
  const merged = provided ?? {};
  const category = merged['category'];
  if (category !== '世界法则级' && category !== '其它') {
    gaps.push('壁判据类别（turnSegments.wall.category，取值＝世界法则级／其它；调用方未给，本层不自选一类）');
  }
  if (ports.wallSemantic === undefined) {
    gaps.push('壁的语义过滤端口（DimensionsWallDeps.semantic；main 层无 Llm ⇒ 未注入；不拿 createUnwiredSemanticFilter 恒拒冒充判定）');
  }
  if (gaps.length > 0) return missingOf(gaps);
  const passphrase = merged['passphrase'];
  const decision: WallDecision = await crossDimensionWall(
    {
      category: category as WallCategory,
      payload: sentence as string,
      ...(text(passphrase) ? { passphrase } : {}),
      atEpochSeconds: now,
    },
    { semantic: ports.wallSemantic! },
  );
  return { status: 'produced', out: { decision }, gaps: [] };
};

/** 段 2 · 评价：〔H179 v4〕**旧六维路径已退役** —— 不再有模型端口可调，本段如实 `missing` 并点名
 *  （产品路径＝`core/pipeline.ts` 的七数＋九维；本链不另造一套六维评价）。 */
const appraisalStep: TurnSegmentSpec['step'] = ({ signal }) => {
  const gaps: string[] = [];
  const sentence = signal.payload['sentence'];
  if (!text(sentence)) gaps.push('评价的输入原句（信号载荷 payload.sentence）');
  gaps.push('评价六维端口已退役（H179 v4：评价改七个数＋情绪九维，旧「六维→情绪」映射作废，见 team/spec-emotion-v4.md §6；本链不重建六维端口）');
  return missingOf(gaps);
};

/** 段 3 · 情绪：逐维 `emotionDimStep`（`segments/steps.ts` 的同一份算式）——缺维的系数／区间即点名。 */
const emotionStep: TurnSegmentSpec['step'] = ({ provided, upstream }) => {
  const merged = mergeProvided(provided, upstream, ['appraisal']);
  const rows = merged['emotionDims'];
  if (!isRecord(rows)) {
    return missingOf(['情绪逐维入参（turnSegments.emotion.emotionDims：每维 {s,current,resting,bounds,beta,gain,rate}；调用方未给）']);
  }
  const values: Record<string, number> = {};
  const gaps: string[] = [];
  for (const [dim, row] of Object.entries(rows)) {
    if (!isRecord(row)) { gaps.push(`情绪维「${dim}」的入参不是对象`); continue; }
    const { s, current, resting, bounds, beta, gain, rate } = row as Readonly<Record<string, unknown>>;
    if (!finite(s) || !finite(current) || !finite(resting) || !finite(beta) || !finite(gain) || !finite(rate)) {
      gaps.push(`情绪维「${dim}」缺数值（s／current／resting／beta／gain／rate 必须都是有限数）`);
      continue;
    }
    if (!Array.isArray(bounds) || bounds.length !== 2 || !finite(bounds[0]) || !finite(bounds[1])) {
      gaps.push(`情绪维「${dim}」缺区间（bounds 必须是 [下界, 上界] 两个有限数）`);
      continue;
    }
    const stepped = emotionDimStep({ s, current, resting, bounds: [bounds[0], bounds[1]] as const, beta, gain, rate });
    if (stepped.status !== 'resolved') { gaps.push(`情绪维「${dim}」未定：${stepped.reason}`); continue; }
    values[dim] = stepped.value;
  }
  if (gaps.length > 0) return missingOf(gaps);
  return { status: 'produced', out: { values }, gaps: [] };
};

/** 段 4 · 感情：`affectionOfEmotion`（六维一步；情绪取**上游情绪段的产出**，不重算）。 */
const affectionStep: TurnSegmentSpec['step'] = ({ provided, upstream }) => {
  const merged = mergeProvided(provided, upstream, ['appraisal', 'emotion']);
  const emotion = merged['emotion'] !== undefined ? merged['emotion'] : (upstream['emotion']?.out?.['values'] ?? undefined);
  const resting = merged['resting'];
  const gaps: string[] = [];
  if (!isRecord(emotion)) gaps.push('感情的上游情绪取值（上游段 emotion 的 values；该段未产出且调用方没给 turnSegments.affection.emotion）');
  if (!isRecord(resting)) gaps.push('情绪静息值（turnSegments.affection.resting：定类与 θ／C／β／k 要用；调用方未给）');
  if (gaps.length > 0) return missingOf(gaps);
  const numericEmotion: Record<string, number> = {};
  for (const [key, value] of Object.entries(emotion as Readonly<Record<string, unknown>>)) if (finite(value)) numericEmotion[key] = value;
  const numericResting: Record<string, number> = {};
  for (const [key, value] of Object.entries(resting as Readonly<Record<string, unknown>>)) if (finite(value)) numericResting[key] = value;
  const result = affectionOfEmotion(numericEmotion, numericResting, {
    ...(text(merged['s4']) ? { s4: merged['s4'] as string } : {}),
    ...(text(merged['approved']) ? { approved: merged['approved'] as string } : {}),
  });
  return {
    status: 'produced',
    out: { classId: result.classId, current: result.current, impact: result.impact, after: result.step.after, changed: result.step.changed, consolidation: result.step.consolidation, gaps: result.step.gaps },
    gaps: [],
  };
};

/** 段 5 · 表达：`expressionProfileOf`（六维派生；基线必须由调用方给——本层不自造基线）。 */
const expressionStep: TurnSegmentSpec['step'] = ({ provided, upstream }) => {
  const merged = mergeProvided(provided, upstream, ['appraisal', 'emotion', 'affection']);
  const gaps: string[] = [];
  const baseline = merged['baseline'];
  if (!isRecord(baseline)) gaps.push('表达基线六维（turnSegments.expression.baseline：ExpressionProfile；调用方未给）');
  const upstreamValues: Record<string, number> = {};
  const emotionOut = upstream['emotion']?.out?.['values'];
  const affectionOut = upstream['affection']?.out?.['after'];
  const appraisalOut = upstream['appraisal']?.out?.['dims'];
  for (const block of [appraisalOut, emotionOut, affectionOut]) {
    if (!isRecord(block)) continue;
    for (const [key, value] of Object.entries(block)) if (finite(value)) upstreamValues[key] = value;
  }
  const extra = merged['upstream'];
  if (isRecord(extra)) for (const [key, value] of Object.entries(extra)) if (finite(value)) upstreamValues[key] = value;
  if (Object.keys(upstreamValues).length === 0) {
    gaps.push('表达的上游取值（评价／情绪／感情的产出；三段都未产出且调用方没给 turnSegments.expression.upstream）');
  }
  if (gaps.length > 0) return missingOf(gaps);
  const result = expressionProfileOf({
    baseline: baseline as unknown as ExpressionProfile,
    upstream: upstreamValues,
    ...(isRecord(merged['weights']) ? { weights: merged['weights'] as unknown as Readonly<Record<string, Readonly<Record<string, number>>>> } : {}),
    ...(finite(merged['apprImportance']) ? { apprImportance: merged['apprImportance'] } : {}),
    ...(typeof merged['perceptionLandingE'] === 'boolean' ? { perceptionLandingE: merged['perceptionLandingE'] } : {}),
    ...(isRecord(merged['addressThresholds']) ? { addressThresholds: merged['addressThresholds'] as never } : {}),
  });
  return { status: 'produced', out: { profile: result.profile, addressRoute: result.addressRoute, gaps: result.gaps }, gaps: [] };
};

/** 段 6 · 说话：出话体由入口注入（与 `dialogue` 模块同口径：main 不产话、不调模型）。 */
const speechStep: TurnSegmentSpec['step'] = async ({ signal, now, ports }) => {
  const sentence = signal.payload['sentence'];
  const gaps: string[] = [];
  if (!text(sentence)) gaps.push('说话段的输入原句（信号载荷 payload.sentence）');
  if (ports.compose === undefined) gaps.push('出话体（段 6 的产品实现 core/reply.ts:composeReplyFromReadings 需 Llm；main 层未注入）');
  if (gaps.length > 0) return missingOf(gaps);
  const reply = await ports.compose!({ sentence: sentence as string, atEpochSeconds: now });
  if (!text(reply.text)) return missingOf(['出话体的返回文本（compose 返回空串 ⇒ 本段无产出）']);
  return { status: 'produced', out: { text: reply.text }, gaps: [] };
};

/** 段 7 · 写回（断面）：只**装配**写回载荷，不自己写盘（写盘仍归入口／写队列）。 */
const turnWriteStep: TurnSegmentSpec['step'] = ({ signal, now, upstream }) => {
  const collected: Record<string, unknown> = {};
  const produced: string[] = [];
  for (const id of ['appraisal', 'emotion', 'affection', 'expression', 'speech'] as const) {
    const row = upstream[id];
    if (row === undefined || row.status !== 'produced' || row.out === null) continue;
    produced.push(id);
    collected[id] = row.out;
  }
  if (produced.length === 0) {
    return missingOf(['写回载荷的上游产出（评价／情绪／感情／表达／说话 五段都没产出 ⇒ 本轮没有可写回断面的东西）']);
  }
  return {
    status: 'produced',
    out: {
      /** 本信号的信息（哪一轮、什么时刻、哪几段有产出）。 */
      seq: signal.seq,
      at: now,
      sections: produced,
      /** 写回载荷：逐段原样搬（不改值、不合并口径）。 */
      writeback: collected,
    },
    gaps: [],
  };
};

/** 段 8 · 记忆：`writeMemory`（纯函数，返回新库；落盘仍归入口的记忆库写口）。 */
const memoryWriteStep: TurnSegmentSpec['step'] = ({ signal, now, provided, upstream }) => {
  const merged = mergeProvided(provided, upstream, ['speech']);
  const gaps: string[] = [];
  const library = merged['library'];
  if (!Array.isArray(library)) gaps.push('记忆库现状（turnSegments["memory-write"].library：MemoryEntry[]；调用方未给）');
  const speechOut = upstream['speech']?.out ?? null;
  const sentence = signal.payload['sentence'];
  const memoryText = speechOut === null ? undefined : speechOut['text'];
  if (!text(memoryText)) gaps.push('要写入的记忆正文（上游段 speech 的 text；该段未产出且调用方没给 turnSegments["memory-write"].text）');
  const id = merged['id'];
  if (!text(id)) gaps.push('记忆 id（turnSegments["memory-write"].id；调用方未给，本层不造 id）');
  const initialActivation = merged['initialActivation'];
  if (!finite(initialActivation)) gaps.push('统一初始激活值（turnSegments["memory-write"].initialActivation；缺它就算不出 B_i，本层不发明）');
  if (gaps.length > 0) return missingOf(gaps);
  const config = { initialActivation: initialActivation as number } as Pick<MemoryConfig, 'initialActivation'>;
  const next = writeMemory(
    library as readonly MemoryEntry[],
    {
      id: id as string,
      text: (text(memoryText) ? memoryText : sentence) as string,
      atEpochSeconds: finite(merged['atEpochSeconds']) ? (merged['atEpochSeconds'] as number) : now,
      ...(text(merged['memoryType']) ? { memoryType: merged['memoryType'] as string } : {}),
      ...(finite(merged['importance']) ? { importance: merged['importance'] } : {}),
      ...(Array.isArray(merged['associationTags']) ? { associationTags: merged['associationTags'] as readonly string[] } : {}),
    },
    config,
  );
  return { status: 'produced', out: { id: id as string, text: memoryText, count: next.length }, gaps: [] };
};

/** 8 段声明（顺序＝链序；`requires`／`provides` 是**片区级**的交接契约，不写实现细节）。 */
export const TURN_SEGMENTS: readonly TurnSegmentSpec[] = [
  { id: 'wall', label: '壁', requires: ['signal:payload.sentence', 'turnSegments.wall.category', 'port:wallSemantic'], provides: ['cache:wall.decision'], step: wallStep },
  { id: 'appraisal', label: '评价', requires: ['signal:payload.sentence', 'port:appraise'], provides: ['cache:appraisal.dims'], step: appraisalStep },
  { id: 'emotion', label: '情绪', requires: ['cache:appraisal.dims', 'turnSegments.emotion.emotionDims'], provides: ['cache:emotion.values'], step: emotionStep },
  { id: 'affection', label: '感情', requires: ['cache:emotion.values', 'turnSegments.affection.resting'], provides: ['cache:affection.after'], step: affectionStep },
  { id: 'expression', label: '表达', requires: ['cache:emotion.values', 'cache:affection.after', 'turnSegments.expression.baseline'], provides: ['cache:expression.profile'], step: expressionStep },
  { id: 'speech', label: '说话', requires: ['signal:payload.sentence', 'port:compose'], provides: ['cache:speech.text'], step: speechStep },
  { id: 'turn-write', label: '写回', requires: ['cache:appraisal.dims', 'cache:emotion.values', 'cache:affection.after', 'cache:expression.profile', 'cache:speech.text'], provides: ['cache:turn-write.writeback'], step: turnWriteStep },
  { id: 'memory-write', label: '记忆', requires: ['cache:speech.text', 'turnSegments.memory-write.library'], provides: ['cache:memory-write.id'], step: memoryWriteStep },
];

/** 按 id 取一段（未知 id ⇒ 抛，不返回 `undefined`）。 */
export function turnSegmentOf(id: string): TurnSegmentSpec {
  const found = TURN_SEGMENTS.find((segment) => segment.id === id);
  if (found === undefined) throw new Error(`未知的回合段 id：「${id}」（可用：${TURN_SEGMENT_IDS.join('／')}）`);
  return found;
}

/** 单段调用口（判据／单测用）：不经过 main，直接跑该段的段落体，返回该段读数。 */
export function runTurnSegment(id: string, input: Omit<SegmentStepInput, 'id'>): Promise<SegmentRunResult> | SegmentRunResult {
  return turnSegmentOf(id).step({ ...input, id: id as TurnSegmentId });
}
