/**
 * core/pipeline-run-derived.ts —— **派生量与冲击／舒缓读数**：激活推动量（舒缓不进）、逐维余量、冲击信号（全系统一次）、
 * 舒缓来路、十维原样（含当轮惊讶），以及段 3 派生量现算（`emo_arousal` 改由 `max(九维)` 供给）。
 */

import { derivedRowsLive } from './derive/live-derived.js';
import { judgeAppraisalShock } from './numeric/shock.js';
import { INSTANT_DIM, RELIEF_KEY, headroomsOf, pushesOf } from './emotion10.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing, recordSegment } from './pipeline-readings.js';
import { currentValuesOf } from './pipeline-helpers.js';
import type { PipelineRunState } from './pipeline-run-state.js';

export function derivedStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  // 〔H207〕`pushes` 是**激活推动量**（与 `arousal` 同口径）：`emo_relief` **不进**（判据②：把 `d_relief` 推到最大，
  // `arousal` 与 `pushes` 都不得变化——舒缓不是激活）。舒缓自己的推动量在 `relief.pushed` 单项报出，不隐瞒。
  const pushes10Raw = S.delta6 === undefined || S.emo10In === undefined ? undefined : pushesOf(S.delta6, S.emo10In.coeffs);
  S.pushes10 = pushes10Raw === undefined ? undefined : Object.freeze(Object.fromEntries(
    Object.entries(pushes10Raw).filter(([dim]) => dim !== 'emo_relief'),
  ));
  S.headrooms10 = S.emo10 === undefined || S.emo10In === undefined ? undefined : headroomsOf(S.emo10, S.emo10In.state.levels);
  /* 〔所有者 2026-12-05〕**冲击＝一次全系统信号**（从评价层发出，只影响当前轮次）：
   * 唯一出口 `core/numeric/shock.ts:judgeAppraisalShock`（`r_d = push_d ÷ headroom_d`）。
   * 本轮消费者（记忆原子／情感冲击位移／信念门）都读这一份，不各自再判一次。 */
  S.shock10 = S.pushes10 === undefined || S.headrooms10 === undefined
    ? undefined
    : judgeAppraisalShock({ pushes: S.pushes10, headrooms: S.headrooms10 });
  // ── 〔H207〕**舒缓的来路**：`d_relief` 在评价层里是可选键；缺 ⇒ **未判**（该维保持原值），不补 0、不当「没有舒缓」──
  
  if (S.emo10 !== undefined && S.delta6 !== undefined) {
    const d = S.delta6[RELIEF_KEY];
    const level = S.emo10.levels.emo_relief;
    const value = typeof level === 'number' && Number.isFinite(level) ? level : null;
    if (typeof d === 'number' && Number.isFinite(d)) {
      const coeff = S.emo10In?.coeffs.emo_relief;
      S.relief = Object.freeze({
        value, source: 'judged' as const,
        ...(typeof coeff === 'number' && Number.isFinite(coeff) ? { pushed: d * coeff } : {}),
      });
    } else {
      S.relief = Object.freeze({
        value, source: 'missing' as const,
        why: '评价层未给 d_relief（本机编码器 `_models/emotion-delta-v2` 只出 6 个数：五个 Δ ＋ surprise，没有舒缓头）'
          + ' ⇒ 该维**未判**：不推进、保持原值；不补 0（补 0 ＝ 把「没判」说成「没有舒缓」，这一维就永远是 0，等于假上线）',
      });
    }
  }
  // 十维原样（含当轮惊讶，瞬时维只出现在本轮这一份取值里）。
  S.levels10withSurprise = S.emo10 === undefined
    ? undefined
    : { ...S.emo10.levels, ...(S.emo10.instantSurprise === null ? {} : { [INSTANT_DIM]: S.emo10.instantSurprise }) };
  // 段 3：**派生量现算**（读侧不再从断面读派生表）。改前只吃 `derived.slots`（入口从不给 ⇒ 恒 missing ⇒ 组话抛
  // 「组话缺派生量」⇒ `/turn` 500）；改后三量走 `core/derive/` 的现算入口 `derivedRowsLive`——驱动＝**本轮当前值全量**
  // （`currentValuesOf`：`emotion.current` 的维优先，缺维由 `affection.emotion`（本轮情绪十维取值）补），
  // 唤醒的负载／静息基线取单一事实源 `app/data/vad-loads.json`。**缺一即抛**（点名哪条派生量、由哪个输入算不出）；
  // 当前值整份缺 ⇒ 该段记 missing（上游没有，不按 0 顶）。**数值口径一字未改**：算式仍在
  // `compile/derived-current.ts`。直通 `derived.slots`（`body.pipeline.derived`）在时仍走原路，一个数不改（对照口保留）。
  S.s3Now = derivedRowsLive({
    values: currentValuesOf(snap),
    ...(S.baseline.derived === undefined ? {} : { slots: S.baseline.derived.slots, ...(S.baseline.derived.inputs === undefined ? {} : { inputs: S.baseline.derived.inputs }) }),
  });
  // 〔H179 v4〕**`emo_arousal` 一行改由 `max(九维)` 供给**（不给九维 ⇒ 原行照旧、不覆盖：旧口径可对照，不静默换数）。
  const s3Rows = S.s3Now.status === 'missing'
    ? undefined
    : S.arousal10 === undefined
      ? S.s3Now.rows
      : S.s3Now.rows.map((row) => row.id !== 'emo_arousal'
        ? row
        : { ...row, status: 'computed' as const, value: S.arousal10, reason: 'emo_arousal = max(恐惧,怒,惊讶)（H207 十维：舒缓不进唤醒；不再走唤醒负载表）', blocker: null });
  S.r['s3'] = s3Rows === undefined ? missing(...(S.s3Now.status === 'missing' ? S.s3Now.missing : [])) : produced(s3Rows);
  recordSegment(S.ctx, 's3', S.r['s3']);
  S.markSeg('s3');
}
