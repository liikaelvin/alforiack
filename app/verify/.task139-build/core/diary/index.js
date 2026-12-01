/**
 * core/diary —— **日记系统**(阶段 5;纯代码)
 *
 * ⚠️ **本目录不得导入 `../memory/**`**(阶段 5 §4:日记不得成为记忆的一条写入边;
 *    重读只刷新激活值,不产生新记忆条目)。这条边由 `app/selfcheck/import-graph.mjs` 机检。
 *
 * 出处:`team/spec-stage5.md` §1／§2.2／§2.3／§4。
 */
export { GAP_TRACE, TIMEZONE_SPLIT_STUB, backfill, dayKey, daysBetween, diarySummary, inferGaps, trigger24h, writePresentDay, } from './library.js';
