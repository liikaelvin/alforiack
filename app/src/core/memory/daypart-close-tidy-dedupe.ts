/**
 * core/memory/daypart-close-tidy-dedupe.ts —— **去重**：一次落库的去重读数「空读数」与「两次读数相加」（纯函数）。
 *
 * 口径与拆前一致：追加即定稿（只追加或跳过），漂移只计数；`events` 按发生顺序拼。
 */

import type { TidyDedupeReadingV19 } from './daypart-close-tidy-segments-types.js';

/** 〔H325〕空读数（本段没落桩／没进池时用它，形状与落库读数一致）。 */
export function emptyDedupeReading(): TidyDedupeReadingV19 {
  return Object.freeze({
    appended: 0,
    skippedExisting: 0,
    skippedIdentical: 0,
    drift: Object.freeze({ summaryDrift: 0, pegDrift: 0, tiesDrift: 0 }),
    events: Object.freeze([]),
  });
}

/** 〔H325〕两次落库读数相加（整段／整批的合计；`events` 按发生顺序拼）。 */
export function addDedupe(
  left: TidyDedupeReadingV19,
  right: TidyDedupeReadingV19,
): TidyDedupeReadingV19 {
  return Object.freeze({
    appended: left.appended + right.appended,
    skippedExisting: left.skippedExisting + right.skippedExisting,
    skippedIdentical: left.skippedIdentical + right.skippedIdentical,
    drift: Object.freeze({
      summaryDrift: left.drift.summaryDrift + right.drift.summaryDrift,
      pegDrift: left.drift.pegDrift + right.drift.pegDrift,
      tiesDrift: left.drift.tiesDrift + right.drift.tiesDrift,
    }),
    events: Object.freeze([...left.events, ...right.events]),
  });
}
