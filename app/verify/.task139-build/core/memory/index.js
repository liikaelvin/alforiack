/**
 * core/memory —— **记忆系统**(阶段 5;纯代码)
 *
 * ⚠️ 与 `world/`／`perception/` 同理:**刻意不进入 `core/index.js` 那口桶**
 *    (阶段 5 §4 要求「日记不得成为记忆的一条写入边」;把两者关在同一口桶里会让这条边不可查)。
 *
 * 出处:`team/spec-stage5.md` §1／§4。
 */
export { activationAfterUse, activationAt } from './activation.js';
export { THRESHOLD_KIND, activationOf, markUsed, memoryCount, retrieve, writeMemory } from './library.js';
