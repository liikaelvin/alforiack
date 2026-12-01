/**
 * core/numeric/handlers/affection.ts —— **感情**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 包了什么
 * 与 `core/segments/steps.ts:affectionOfEmotion` **同序同参**：
 * ① `numeric/affection-state.ts:buildAffectionState`（六维初值/基线/区间＋θ／C／r／β／k）；
 * ② `numeric/affection-impact.ts:detectImpact`（`shift`／`rise`／`steps` 一律 null：口径未载 ⇒ 不调制，
 *    同 `affectionOfEmotion` 的调用式）；③ `affectionStep`（冲击→六维一步）。
 * 本件**不重写算式**，只装配 + 交 `patch`；`Undetermined` ⇒ 真抛（与 `affectionOfEmotion` 同口径）。
 *
 * ## 读盘
 * **0**。`resting`（断面六维）与**已批标量文件的对象**（`approved`）都由 main 注入；
 * 本件**不调** `loadAffectionState`（那是装载层，会读文件）。
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3）。
 */
import { buildAffectionState } from '../affection-state.js';
import { affectionStep, detectImpact, type AffectionStepResult, type ImpactFinding } from '../affection-impact.js';
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import type { SignalId } from '../../events.js';
import { asNumberRecord, optionalField, requireField } from './payload.js';

/** 模块 id＝它的缓存片区名。 */
export const AFFECTION_MODULE_ID = 'affection';
/** 只监听段 7（`PIPE_SEGMENTS` 的「感情」）。 */
export const AFFECTION_SIGNALS: readonly SignalId[] = ['s7.affection'];

/** 感情：情绪出口 → 冲击 → 六维一步。 */
export async function handleAffection(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!AFFECTION_SIGNALS.includes(signal.id)) {
    throw new Error(`${AFFECTION_MODULE_ID}：只处理 ${AFFECTION_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  const emotion = asNumberRecord(requireField(signal.payload, 'emotion', AFFECTION_MODULE_ID), AFFECTION_MODULE_ID, 'emotion');
  const resting = asNumberRecord(requireField(signal.payload, 'resting', AFFECTION_MODULE_ID), AFFECTION_MODULE_ID, 'resting');
  // 已批标量文件**原样**注入（对象或文件原文都由装配层解析；本件只判「给没给」）
  const approved = requireField(signal.payload, 'approved', AFFECTION_MODULE_ID);
  const state = buildAffectionState(resting, approved);

  const impact = detectImpact({
    emotion, theta: state.theta, capC: state.capC,
    anxiety: state.current['aff_attach_anx'] as number, avoidance: state.current['aff_attach_avo'] as number,
    shift: null, rise: null, steps: null, // #37／#38 调制形状与 #39 幅度表未载 ⇒ 不调制、不换算档数（同 affectionOfEmotion）
  });
  if (impact.status !== 'resolved') throw new Error(`冲击检测未定：${impact.reason}（不按 0 顶）`);
  const pushRaw = optionalField(signal.payload, 'push');
  const push = pushRaw === undefined || pushRaw === null ? null : asNumberRecord(pushRaw, AFFECTION_MODULE_ID, 'push');
  const step = affectionStep({
    current: state.current, base: state.base, bounds: state.bounds, regressionRate: state.regressionRate,
    beta: state.beta, gain: state.gain, impact: impact.value, push,
  });
  if (step.status !== 'resolved') throw new Error(`感情六维一步未定：${step.reason}（不按 0 顶）`);
  const finding: ImpactFinding = impact.value;
  const stepped: AffectionStepResult = step.value;
  return {
    patch: [{
      owner: AFFECTION_MODULE_ID,
      data: {
        'affection.current': { ...stepped.after },
        'affection.changed': stepped.changed.map((row) => ({ ...row })),
        'affection.impact': { ...finding },
        'affection.gaps': [...stepped.gaps],
      },
    }],
    emits: [],
  };
}

/** 契约（`requires`／`provides` 是结构标签；值域归 A1）。 */
export const affectionModule: RegisteredModule = {
  id: AFFECTION_MODULE_ID,
  on: AFFECTION_SIGNALS,
  requires: ['emotion.values', 'affection.resting', 'affection.approved'],
  provides: ['affection.current', 'affection.impact'],
  handle: handleAffection,
};
