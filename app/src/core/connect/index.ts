/**
 * core/connect —— **接通**(编译产出 → 状态 → 注入)(阶段"接通";可先做部分)
 *
 * 出处:`team/spec-connect.md` §2／§4。
 * ⚠️ **数值合成规则＝`Q-004` 待批** ⇒ 本目录**无任何合成式与常数**;数值一律留空并报「待前置」。
 *
 * ⚠️ 与其他阶段目录同理:**不进 `core/index.js` 那口桶**。
 */

export {
  CONNECT_PENDING,
  composeStateFromProduction,
  diffProfiles,
  diffSections,
  fnv1a64Hex,
  injectionSection,
  sectionContinuity,
  stateProfile,
} from './flow.js';
export type { ProducedParameterRef } from './flow.js';
