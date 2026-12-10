/**
 * core/pipeline-run-memory.ts —— **记忆写／读／遗忘段**：s8 编码写入（没听见 ⇒ 不写）、s9 检索读数、s10 遗忘读数。
 *
 * 写入口仍是库里那一处（`memory/library.ts:writeMemory`）；本件只装配入参与读数。
 */

import { forgettingOfLibrary } from './memory/forgetting-state.js';
import { isBackgroundMemory, markUsed } from './memory/library.js';
import type { PipelineDeps } from './pipeline-types-input.js';
import type { PipelineSnapshot } from './pipeline-types-result.js';
import { produced, missing, recordSegment, lack } from './pipeline-readings.js';
import { writeEntry } from './pipeline-helpers.js';
import type { PipelineRunState } from './pipeline-run-state.js';


  // 〔H104·A-25〕**没听见 ⇒ 不写**：没醒时这一轮的话不进记忆库（s8 记 missing 并点名「没听见」，
  // 不说成「缺依据」）。没有补写队列 ⇒ 后续轮次不会回填这一轮（spec-clarity L159–L162）。
  // 〔H179 v4〕记忆编码的「重要性」不再来自评价六维（七数里没有这一项）⇒ 只认**断面显式给的** `appraisal.importance`；
  // 缺 ⇒ s8 记 missing 并点名（**不自定替代值**：量化层的重要性口径未随 v4 定稿）。
export function memoryStep(S: PipelineRunState, deps: PipelineDeps, snap: PipelineSnapshot): void {
  const memIn = snap.memory; S.apprImportance = S.appraisal?.importance;
  const written = S.heard.unheard ? undefined
    : S.perception === undefined || S.apprImportance === undefined || memIn === undefined ? undefined
      : writeEntry(S.perception.environment, S.apprImportance, memIn, snap.sentence);
  S.r['s8'] = written !== undefined ? produced(written)
    : S.heard.unheard
      ? missing(`本轮没听见（${S.heard.reason}：${S.heard.detail}）⇒ 不写记忆条目、不打情绪标签；之前的仍当没听见（不回填）`)
      : missing(...lack([[S.perception !== undefined, '环境描述：s4'], [S.apprImportance !== undefined, '重要性：断面 appraisal.importance（v4 七数里没有这一项，不代定值）'], [memIn !== undefined, '编码三输入／A_min／span：memory']]));
  recordSegment(S.ctx, 's8', S.r['s8']);
  S.markSeg('s8');
  S.r['s9'] = S.found === undefined ? missing(...lack([[S.rc !== undefined, '检索输入：recall（库＋检索时刻；库＝s8 的产出，下一轮用它）'], [S.retr !== undefined, '检索配置：retrieval（τ／d／增益）']])) : produced({ recalled: S.found.retrieval.recalled, undeterminedIds: S.found.retrieval.undeterminedIds, backgroundHit: S.found.retrieval.backgroundHit, backgroundSkipped: S.found.retrieval.backgroundSkipped, library: markUsed(S.found.library, S.found.retrieval.recalled.map((row) => row.id), S.found.at, S.found.retr.usageBoost) });
  recordSegment(S.ctx, 's9', S.r['s9']);
  S.markSeg('s9');
  const forget = snap.forgetting; const forgetting = forget === undefined ? undefined : forgettingOfLibrary((S.found?.library ?? written?.library ?? forget.library).filter((entry) => !isBackgroundMemory(entry)), S.at, forget.curve, forget.threshold);
  S.r['s10'] = forgetting === undefined ? missing('遗忘输入：forgetting（库／模糊阈值；曲线缺省自数据件）') : produced(forgetting);
  recordSegment(S.ctx, 's10', S.r['s10']);
  S.markSeg('s10');
}
