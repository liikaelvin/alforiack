/**
 * core/model —— **模型接线**(阶段 6;纯编排)
 *
 * ⚠️ 与 `world/`／`perception/`／`memory/`／`diary/` 同理:**不进 `core/index.js` 那口桶**
 *    (接线属宿主侧入口,角色侧只经端口契约接触模型)。
 *
 * 出处:`team/spec-stage6.md` §1／§2／§5。
 */

export { percentile, runWiring } from './wiring.js';
export type { UsageReporter } from './wiring.js';
export { LOCAL_SOURCE_STATUS, LOCAL_THRESHOLDS, REMOTE_SOURCE_STATUS, REMOTE_THRESHOLDS, WIRING_LIMITATIONS, WIRING_PENDING_ITEMS } from './sources.js';
