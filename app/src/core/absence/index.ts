/**
 * core/absence/index.ts —— 「你不在的时候」痕迹（B-24）的对外面（**纯编排面**：无 fs、无钟、无阈值常量）
 *
 * - {@link ACTION_TRACES}／{@link actionRecordOf}：动作类留痕**只此三句**（`写了日记。`／`去睡觉了。`／`醒了。`）；
 * - {@link absenceTracesOf}：②动作 ＋ ①里 `origin='idle'` 的对话，按 `(from, to]` 滤、按时刻排；
 * - {@link absenceKindOf}：`normal`／`hibernate`（阈值由调用方从 `lifecycle-params.json` 传，本目录无默认值）。
 *
 * 读写盘全在 `adapters/absence-wire.ts`；HTTP 面在 `adapters/ui-api-absence.ts`。
 */

export * from './trace.js';
export * from './action.js';
export * from './gap.js';
export * from './blank-settle.js';
