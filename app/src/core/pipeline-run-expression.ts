/**
 * core/pipeline-run-expression.ts —— **表达段与环境染色**：s11 表达六维（档×幅度、落点 E 只余时段），
 * 以及落点全算完后装配 `modulation` 段并回写 s5（同一引用，写第二次）。
 */

import { modulationSegmentOf } from './numeric/modulation.js';
import { expressionProfileOf } from './segments/steps.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing, recordSegment } from './pipeline-readings.js';
import { withExpressionTuning } from './pipeline-helpers.js';
import type { PipelineRunState } from './pipeline-run-state.js';

export function expressionStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  const ex = snap.expression; const upstream = { ...(S.levels10withSurprise ?? {}), ...(S.affection?.step.after ?? {}), ...(ex?.upstream ?? {}) };
  // 落点 E（**只余时段**：凌晨／深夜，§2.4 乙）：只由本轮注意到的世界定；未注意 ⇒ 不命中（调用方显式给的优先）。
  // 〔B-06〕**「雪」这一项已删**（`DECISIONS-xinyun.md` #54 ①②）：雪不碰她的表达 —— 她不在雪里，
  // 「雪 ⇒ 句长缩短／动作密度降低」正是拿天气改她自己（原 §2.4 甲 雪那一行，已整表废止，
  // 见 `core/numeric/modulation.ts:ABOLISHED_WEATHER_ROWS` 与 `app/data/modulation-table.json`）。
  const landingE = S.signal === null ? undefined : S.signal.daypart === '凌晨' || S.signal.daypart === '深夜';
  // 表达**基线**的来路（不是断面派生块）：`snap.state.expression` ＝ `StateInput['expression']`（`types/injection.ts` 必填字段，
  // 由 `adapters/file-inputs.ts:readStateFile` 从**状态文件**读出，`核心/derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS` 摘的是快照的
  // `character.expression`，与本键不是同一个字段）。缺 ⇒ **此刻就抛并点名**（不让它掉进合成式里的 `undefined.min`）。
  // 不拿快照视图 `deriveSnapshotView(...).character.expression` 顶：那个块只有 5 键、**没有句长区间**（`derive/snapshot-view.ts`），
  // 而合成式要 `baseline.sentenceLength.min/max`（`expression-derivation.ts`）⇒ 顶上去等于自造区间数值（本单不改数值）。
  const baselineProfile = snap.state.expression;
  if (baselineProfile === undefined || baselineProfile === null) {
    throw new Error('[pipeline] s11 表达基线缺依据：state.expression（StateInput 的必填输入；不是快照派生块 character.expression）⇒ 不按 0 顶、不自造基线');
  }
  const expr = Object.keys(upstream).length === 0 ? undefined : expressionProfileOf({ baseline: baselineProfile, weights: ex?.weights ?? null, upstream, apprImportance: ex?.apprImportance ?? S.apprImportance, perceptionLandingE: ex?.perceptionLandingE ?? landingE, addressThresholds: ex?.addressThresholds, emotionStrength: ex?.emotionStrength });
  // ③ 表达六维：档×幅度落到句长／动作密度／自我暴露／主动（钳到 `[0,1]`）；未调制 ⇒ 原样。`landed` 取实际落点。
  const exprTuned = expr === undefined || S.tuned === undefined ? undefined : withExpressionTuning(expr, S.tuned.expression);
  const tunedExpr = exprTuned === undefined ? expr : exprTuned.result;
  if (exprTuned !== undefined) S.landing.expression = exprTuned.landed;
  // 说话的入参（同一份材料）：`s11` 只带一份**摘要**（三条数与字数）进读数／缓存——材料正文不复制进段值；
  // 正文经 `PipelineResult.memoryMaterial` 原样交给 `core/reply.ts` 的第 4 参（同一个对象，不重检索、不重拼）。
  const materialSummary = S.memoryMaterial === null ? null : {
    chars: S.memoryMaterial.chars, maxChars: S.memoryMaterial.maxChars, emptyNote: S.memoryMaterial.emptyNote,
    recent: S.memoryMaterial.recentIds.length, hits: S.memoryMaterial.hitIds.length, background: S.memoryMaterial.backgroundIds.length,
    creeds: S.memoryMaterial.creedIds.length, dropped: S.memoryMaterial.droppedIds.length, zeroHit: S.memoryMaterial.zeroHit,
  };
  S.r['s11'] = tunedExpr === undefined ? missing('上游取值：expression.upstream（s6／s7 产出为空）') : produced({ ...tunedExpr, memoryMaterial: materialSummary });
  recordSegment(S.ctx, 's11', S.r['s11']);
  S.markSeg('s11');
  // B2：环境染色**必写**进缓存（段 11＝本件装配的 `modulation` 段；null 条目随段带出，落盘方并入 `nulls`）。
  // 段在**落点全算完之后**才装配（`landing` 必须是实际落点，不是「入了参」）；s5 的 `tuning` 就是这一份对象（同一引用，非复制）。
  S.mod = modulationSegmentOf({ signal: S.signal, section: S.sectionIn, amplitude: snap.modulationAmplitude ?? null, targets: S.tuned ?? null, landing: S.landing, why: S.tuningWhy });
  if (S.s5Value !== undefined) S.r['s5'] = produced({ ...S.s5Value, tuning: S.mod.segment });
  // s5 只写一次：写的是**装配完 `tuning` 之后**的这一份（同上，`mod.segment` 同一引用，非复制）。
  recordSegment(S.ctx, 's5', S.r['s5']);
  S.markSeg('s5');
}
