/**
 * core/pipeline-run.ts —— **公共编排 `runPipeline`**：只串各段（1→16），不取数、不写公式。
 *
 * 拆前本函数 989 行（`runPipeline` 一段到底）；现在它只按**原顺序**调用各段具名函数，
 * 段的内部实现／分支／文案／读数形状一字未改（见各 `pipeline-run-*.ts` 文件头）。
 */

import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot, PipelineResult } from './pipeline-types-result.js';
import { createRunState } from './pipeline-run-state.js';
import { openStep, modulationStep } from './pipeline-run-input.js';
import { resolveAppraisalDelta } from './pipeline-run-appraisal.js';
import { emotionStep, relationStep, emotionRecordStep, affectionInputsStep, affectionStep } from './pipeline-run-emotion.js';
import { derivedStep } from './pipeline-run-derived.js';
import { retrievalStep } from './pipeline-run-retrieval.js';
import { s5Step } from './pipeline-run-s5.js';
import { memoryStep } from './pipeline-run-memory.js';
import { expressionStep } from './pipeline-run-expression.js';
import { worldStep, writebackStep, finishStep } from './pipeline-run-tail.js';

export async function runPipeline(deps: PipelineDeps, snap: PipelineSnapshot): Promise<PipelineResult> {
  const S = createRunState();
  openStep(S, deps, snap);
  modulationStep(S, deps, snap);
  await resolveAppraisalDelta(S, deps, snap);
  emotionStep(S, deps, snap);
  relationStep(S, deps, snap);
  derivedStep(S, deps, snap);
  retrievalStep(S, deps, snap);
  s5Step(S, deps, snap);
  emotionRecordStep(S, deps, snap);
  affectionInputsStep(S, deps, snap);
  affectionStep(S, deps, snap);
  memoryStep(S, deps, snap);
  expressionStep(S, deps, snap);
  await worldStep(S, deps, snap);
  writebackStep(S, deps, snap);
  return finishStep(S, deps, snap);
}
