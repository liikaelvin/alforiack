/**
 * core/memory/creed-conflict.ts —— B8 矛盾信条（`team/spec-creed.md` §8：取代／解除／张力／滤镜偏移）。
 * 数值纪律：本文件**不含数值常量**，阈值与系数全部读 `app/data/creed-params.json`（每键 `value`＋`source`／`gap`）。
 * 纯函数：不写盘、不改入参、无全局状态；缺数即抛错点名，不补默认值。
 * 边界（§8.4 三层）：本件只**算**张力与**偏移量**——基础值／实际底色一律不写；有效基线＝实际底色 ⊕ 偏移，由消费方派生。
 */
import { readFileSync } from 'node:fs';
// U2（§3.6）：信条判定这一处也走统一调用层——`renderPrompt('creed')`＋`callModel`（记录落 `prompts` 片区，kind='creed'）。
// 回「既有信条 id」或 `unchanged`；输出校验（单行、id 必须属既有九条）由统一层做，不合规抛错点名、不静默重试。
import { callModel, fixedMaterials, renderPrompt } from '../prompt/index.js';
import type { MaterialItem, ModelTier, PromptMaterialsSource, PromptRecordWriter } from '../prompt/index.js';
import type { Llm } from '../../ports/llm.js';
import type { Timestamp } from '../../types/time.js';
import type { MillisecondSource } from '../../types/model-wiring.js';
export const CREED_PARAMS_FILE = 'app/data/creed-params.json';
export type CreedTier = 'long' | 'creed';
/** 矛盾的一边（一条信条／记忆）：`text` 是命题原文，反义判定读它。 */
export interface CreedSide { readonly id: string; readonly text: string; readonly tier: CreedTier }
/** 留痕一条：`init` 建状态／`takeover` 取代／`resolve` 解除（§8.2「必须留痕：何时、因何」）。 */
export interface ConflictTrace { readonly at: number; readonly kind: 'init' | 'takeover' | 'resolve'; readonly why: string }
/** §8.2 结构；`tension` 不存（派生量，由 `tensionAt` 现算，避免两份事实）。 */
export interface CreedConflict {
  readonly topic: string; readonly active: CreedSide; readonly standby: CreedSide;
  readonly score: { readonly active: number; readonly standby: number };
  readonly since: number; readonly history: readonly ConflictTrace[];
  readonly heldSince: number | null; readonly resolved: boolean; readonly loserId?: string;
}
/** 参数件形状（出处写在 JSON 里，代码只读不解释）。 */
export interface CreedParams {
  readonly daySeconds: number;
  readonly conflict: { readonly takeoverLead: number; readonly resolveLead: number; readonly resolveHoldDays: number; readonly hitScoreGain: number; readonly initialScore: number; readonly tierOnResolve: CreedTier };
  readonly tension: { readonly tauBaseDays: number; readonly onResolveTension: number };
  readonly stateFilter: { readonly emo_fear: number; readonly aff_trust: number; readonly emo_ambivalence_baseline: number; readonly emo_distance: number };
  readonly antonym: { readonly pairs: ReadonlyArray<readonly [string, string]> };
}
function nodeOf(root: Record<string, unknown>, path: string): Record<string, unknown> {
  let cur: unknown = root;
  for (const key of path.split('.')) {
    if (typeof cur !== 'object' || cur === null || Array.isArray(cur)) throw new Error(`矛盾参数件缺节点:${path}`);
    cur = (cur as Record<string, unknown>)[key];
    if (cur === undefined) throw new Error(`矛盾参数件缺键:${path}`);
  }
  if (typeof cur !== 'object' || cur === null || Array.isArray(cur)) throw new Error(`矛盾参数件节点不是对象:${path}`);
  return cur as Record<string, unknown>;
}
function numOf(root: Record<string, unknown>, path: string): number {
  const raw = nodeOf(root, path)['value'];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) throw new Error(`矛盾参数件 ${path}.value 必须是有限数`);
  return raw;
}
/** 读参数件（形状不符即抛；不补键、不补默认）。 */
export function loadCreedParams(file: string = CREED_PARAMS_FILE): CreedParams {
  const root = JSON.parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
  const n = (path: string): number => numOf(root, path);
  const rawTier = nodeOf(root, 'conflict.tierOnResolve')['value'];
  if (rawTier !== 'long' && rawTier !== 'creed') throw new Error(`矛盾参数件 conflict.tierOnResolve 不支持:${String(rawTier)}`);
  const rawPairs = nodeOf(root, 'antonym.pairs')['value'];
  if (!Array.isArray(rawPairs) || rawPairs.length === 0) throw new Error('矛盾参数件 antonym.pairs 必须是非空数组');
  const pairs = rawPairs.map((pair) => {
    if (!Array.isArray(pair) || pair.length !== 2 || pair.some((word) => typeof word !== 'string' || word.length === 0)) throw new Error('矛盾参数件 antonym.pairs 每项必须是两个非空字符串');
    return [pair[0] as string, pair[1] as string] as const;
  });
  return {
    daySeconds: n('daySeconds'),
    conflict: { takeoverLead: n('conflict.takeoverLead'), resolveLead: n('conflict.resolveLead'), resolveHoldDays: n('conflict.resolveHoldDays'), hitScoreGain: n('conflict.hitScoreGain'), initialScore: n('conflict.initialScore'), tierOnResolve: rawTier },
    tension: { tauBaseDays: n('tension.tauBaseDays'), onResolveTension: n('tension.onResolveTension') },
    stateFilter: { emo_fear: n('stateFilter.emo_fear'), aff_trust: n('stateFilter.aff_trust'), emo_ambivalence_baseline: n('stateFilter.emo_ambivalence_baseline'), emo_distance: n('stateFilter.emo_distance') },
    antonym: { pairs },
  };
}
function requireNow(now: number, fn: string): number {
  if (!Number.isFinite(now) || now < 0) throw new Error(`${fn}: now 必须是非负有限时刻，实得 ${String(now)}`);
  return now;
}
/** 判两条是否**相反**：存在一对反义词，各落一边（§8.1「同主题＋反义词表」）。判不出 ⇒ 不相反（自然共存）。 */
function oppositeWhy(a: CreedSide, b: CreedSide, pairs: CreedParams['antonym']['pairs']): string | null {
  for (const [left, right] of pairs) {
    if (a.text.includes(left) && b.text.includes(right)) return `「${left}」vs「${right}」`;
    if (a.text.includes(right) && b.text.includes(left)) return `「${right}」vs「${left}」`;
  }
  return null;
}
/** ① 建矛盾状态：反之 ⇒ 状态（active＝a、standby＝b，分数取计数零元）；不反 ⇒ `null`（自然共存，§8.1）。 */
export function newConflict(topic: string, a: CreedSide, b: CreedSide, now: number, params: CreedParams = loadCreedParams()): CreedConflict | null {
  requireNow(now, 'newConflict');
  if (typeof topic !== 'string' || topic.trim() === '') throw new Error('newConflict: topic 不得为空（§8.1 同主题是判反的前提）');
  if (a.id === b.id) throw new Error(`newConflict: 两条不得是同一条（${a.id}）`);
  const why = oppositeWhy(a, b, params.antonym.pairs);
  if (why === null) return null;
  const score = { active: params.conflict.initialScore, standby: params.conflict.initialScore };
  return { topic, active: a, standby: b, score, since: now, heldSince: null, resolved: false, history: [{ at: now, kind: 'init', why: `建矛盾状态：${why}` }] };
}
/** ② 一次命中：命中的那条 +1；反超 ≥3 取代（互换＋留痕）；分差 ≥5 且持续 14 天 ⇒ 解除（输家降 long、张力归零）。 */
export function conflictTick(state: CreedConflict, hitEntryId: string, now: number, params: CreedParams = loadCreedParams()): CreedConflict {
  requireNow(now, 'conflictTick');
  if (now < state.since) throw new Error(`conflictTick: now(${now}) 早于状态建立时刻(${state.since})`);
  if (state.resolved) return state;
  const hitActive = state.active.id === hitEntryId, hitStandby = state.standby.id === hitEntryId;
  if (!hitActive && !hitStandby) throw new Error(`conflictTick: 命中 id 不属于本矛盾的两条（${hitEntryId}）`);
  const gain = params.conflict.hitScoreGain;
  const score = { active: state.score.active + (hitActive ? gain : 0), standby: state.score.standby + (hitStandby ? gain : 0) };
  const p = params.conflict, history: ConflictTrace[] = [...state.history];
  // 取代：standby 反超 active ≥ 门槛 ⇒ 互换（张力不归零：矛盾仍在，§8.2）
  if (score.standby - score.active >= p.takeoverLead) {
    history.push({ at: now, kind: 'takeover', why: `standby 反超 ${score.standby - score.active}（≥${p.takeoverLead}）：${state.standby.id} 取代 ${state.active.id}` });
    return { ...state, active: state.standby, standby: state.active, score: { active: score.standby, standby: score.active }, history, heldSince: null };
  }
  const lead = Math.abs(score.active - score.standby);
  const heldSince = lead >= p.resolveLead ? state.heldSince ?? now : null;
  const heldDays = heldSince === null ? 0 : (now - heldSince) / params.daySeconds;
  // 解除：分差 ≥ 门槛且持续满 14 天 ⇒ 输家降级、矛盾解除、张力归零
  if (heldSince !== null && heldDays >= p.resolveHoldDays) {
    const activeWins = score.active >= score.standby;
    const loserId = activeWins ? state.standby.id : state.active.id;
    const demote = (side: CreedSide): CreedSide => (side.id === loserId ? { ...side, tier: p.tierOnResolve } : side);
    history.push({ at: now, kind: 'resolve', why: `分差 ${lead}（≥${p.resolveLead}）持续 ${heldDays} 天（≥${p.resolveHoldDays}）：${loserId} 降级为 ${p.tierOnResolve}，矛盾解除、张力归零` });
    return { ...state, active: demote(state.active), standby: demote(state.standby), score, history, heldSince, resolved: true, loserId };
  }
  return { ...state, score, history, heldSince };
}
/** ③ 张力：`τ = 21天×stability`，`t = 1 − exp(−距今/τ)`；无阈值、无软门（§8.3）。已解除 ⇒ 张力归零。 */
export function tensionAt(state: CreedConflict, now: number, stability: number, params: CreedParams = loadCreedParams()): number {
  requireNow(now, 'tensionAt');
  if (!Number.isFinite(stability) || !(stability > 0)) throw new Error(`tensionAt: stability 必须是有限正数，实得 ${String(stability)}`);
  if (state.resolved) return params.tension.onResolveTension;
  const elapsed = now - state.since;
  if (elapsed < 0) throw new Error(`tensionAt: now(${now}) 早于状态建立时刻(${state.since})`);
  const tau = params.tension.tauBaseDays * params.daySeconds * stability;
  return 1 - Math.exp(-elapsed / tau);
}
/** ④ 状态滤镜：返回**偏移量**（四个系数 × 张力）。纯函数、不改任何基线；有效基线＝实际底色 ⊕ 本偏移（§8.4）。 */
export function creedFilter(tension: number, params: CreedParams = loadCreedParams()): Record<keyof CreedParams['stateFilter'], number> {
  if (!Number.isFinite(tension) || tension < 0 || tension > 1) throw new Error(`creedFilter: 张力必须在 [0,1]，实得 ${String(tension)}`);
  const c = params.stateFilter;
  return { emo_fear: c.emo_fear * tension, aff_trust: c.aff_trust * tension, emo_ambivalence_baseline: c.emo_ambivalence_baseline * tension, emo_distance: c.emo_distance * tension };
}

/* ── U2：信条判定（模型只回 id 或 unchanged）─────────────────────────────── */

/** 统一调用层接线（六处迁移点各写一份等价形状）：`model` 判档、`clock` 计时、`writer` 落记录。 */
export interface CreedPromptEnv {
  readonly llm: Llm; readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter; readonly deadline: Timestamp;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`）；
   *  不给 ⇒ 用本件的 `creedJudgeMaterials` 兜（装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}
/** 一条既有信条（顺序＝入参顺序，本件不重排）。 */
export interface CreedJudgeSide { readonly id: string; readonly text: string }
/** 一次判定的输入：候选信条的一句话 ＋ 既有九条（两条都空 ⇒ 抛，不猜）。 */
export interface CreedJudgeInput { readonly candidate: string; readonly existing: readonly CreedJudgeSide[] }
/** 一次判定的产出：`id` 非空＝与那条是同一条；`id=null` ＝ `unchanged`（不是同一条）。 */
export interface CreedJudgeResult { readonly verdict: string; readonly id: string | null; readonly system: string }

/**
 * 材料 → 八段骨架的结构化输入：既有信条＝信条段（逐条，永不裁）；候选那条＝「用户刚说的话」那一段
 * （`kinds.ts` 的 `creed` 任务行就是「读材料与一条候选」——骨架没有「候选」专用段，**不私自加段**）。
 */
export function creedJudgeMaterials(input: CreedJudgeInput): { readonly memory: { readonly long: readonly MaterialItem[]; readonly short: readonly MaterialItem[]; readonly creed: readonly MaterialItem[] }; readonly sentence: string } {
  const creed = input.existing.map((row) => ({ id: row.id, text: row.text }));
  return { memory: { long: [], short: [], creed }, sentence: input.candidate };
}

/**
 * 判「候选信条是否与既有九条中的某一条是同一条」（U2 统一层入口）。
 * 合规 ⇒ `{ verdict: id|'unchanged', id, system }`；不合规／模型不可达 ⇒ `callModel` 抛错（点名 `creed`），不重试。
 */
export async function judgeCreedDuplicate(env: CreedPromptEnv, input: CreedJudgeInput): Promise<CreedJudgeResult> {
  if (input.candidate.trim() === '') throw new Error('信条判定缺候选：candidate 为空（不猜）');
  const ids = input.existing.map((row) => row.id);
  const rendered = renderPrompt(env.cache ?? fixedMaterials(creedJudgeMaterials(input)), 'creed', {
    model: env.model,
    ...(env.tier === undefined ? {} : { tier: env.tier }),
    ...(env.replyCapChars === undefined ? {} : { replyCapChars: env.replyCapChars }),
    userMessage: input.candidate,
  });
  const call = await callModel('creed', rendered, {
    llm: env.llm, clock: env.clock, writer: env.writer, deadline: env.deadline, creedIds: ids,
  });
  return { verdict: call.text, id: call.text === 'unchanged' ? null : call.text, system: rendered.system };
}
