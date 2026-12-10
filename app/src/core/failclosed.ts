/**
 * core/failclosed.ts —— **缺依据 fail-closed**（U6）：把 `runPipeline` 登记的 `missing` 变成
 * 「缺什么 · 该谁给 · 缺了怎么办」的可见失败（`team/PIPE-CHECK.md` §一：出口为空／占位＝不通）。
 * 口径（`team/dsh/RULES.md` §0.4、`pipeline.ts` 文件头）：**不静默跳过、不按 0 顶、不用默认值补**；
 * 缺项原文一律照 `readings[sN].missing` 引，本件**不另写一套措辞、不自己定数值**。
 */
import { runPipeline } from './pipeline.js';
import type { PipelineDeps, PipelineResult, PipelineSnapshot } from './pipeline.js';

/** 一行策略：哪段 · 该谁给 · 缺了怎么办（缺什么由 `readings` 原文给，不在此重复）。 */
export interface MissingRow { readonly segment: string; readonly provider: string; readonly behavior: string }
/** 缺依据的统一行为（表里各行即此口径；安全段另有既有「一律拒」口径，见 s15 行）。 */
export const FAIL_CLOSED_BEHAVIOR = 'fail-closed：抛错并列出缺项，本轮停（不静默跳过、不按 0 顶）';
/** 策略表：**缺什么→该谁给→行为**（16 段逐行；段号同 `PIPE_SEGMENTS`）。 */
export const MISSING_POLICY: readonly MissingRow[] = [
  { segment: 's1', provider: '入口：档位项＋滑块位置（档位项＝`app/data/s4-defaults.json` 的行，由调用方取）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's2', provider: '入口：七步档案输入（`app/data/archive-*.json` 经 adapters 读取）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's3', provider: '入口：档案编译三件（档案／抽取／参数表）＋独立集数', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's4', provider: '入口：世界观察（两维＋种子＝`app/data/world-anchor*.json`；观察时刻＝系统钟）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's5', provider: '**模型**（八步第 1 步＝[模型]；由 `Llm` 端口的调用方喂六维）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's6', provider: '入口：情绪静息＝`core/init/preset-gen.ts:restingOf`（权重＝`app/data/resting-weights.json`，口径 `team/spec-resting-weights.md` §8）；区间＝`core/compile/param-ranges.ts`（依据 `team/spec-param-basis.md`）；β／k／十维衰减速率＝`app/data/approved-values-stage3.json`', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's7', provider: '入口：感情静息值（建档产出；类号与 θ／C／β／k 由 `loadAffectionState` 取）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's8', provider: '入口：本轮编码三输入；A_min／span＝`app/data/approved-values-memory.json`', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's9', provider: '入口：上一轮的库＋检索时刻（跨轮串接）；检索配置＝夹具／数据件', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's10', provider: '入口：库＋模糊阈值（曲线缺省自数据件）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's11', provider: '本编排上游（s6／s7）＋表达基线／权重（`app/data/connect-state-initial.json`）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's12', provider: '入口：世界两维＋种子＋天气权重', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's13', provider: '入口：日记库＋日切键＋正文', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's14', provider: '系统钟端口（`ClockSource`；缺＝时钟未接）', behavior: FAIL_CLOSED_BEHAVIOR },
  { segment: 's15', provider: '**确定性输入筛**（`core/protection/input-screen.ts`；零模型调用、零 I/O）', behavior: '只检测/留痕：命中只进读数（`screen.hit/patterns`），**不硬拒**、不改写用户的话；出话仍由提示词硬规矩约束' },
  { segment: 's16', provider: '入口：三闸门产物（字段名由调用方给）', behavior: FAIL_CLOSED_BEHAVIOR },
];
/** 取某段的策略行（表外段号 ⇒ `undefined`，调用方按缺项原文照报，不猜）。 */
export const policyOf = (segment: string): MissingRow | undefined => MISSING_POLICY.find((row) => row.segment === segment);
/** 缺依据的**可见失败**：消息逐行＝「段号｜缺什么｜该谁给｜行为」。 */
export class MissingInputError extends Error {
  readonly lines: readonly string[];
  constructor(lines: readonly string[]) { super(`管道缺依据（fail-closed）：\n${lines.join('\n')}`); this.name = 'MissingInputError'; this.lines = lines; }
}
/** 把 `missing` 折成逐行说明（缺项原文来自读数；表外段号只报缺项，不编归属）。 */
export function missingLines(result: PipelineResult): readonly string[] {
  return result.missing.map((segment) => {
    const reading = result.readings[segment];
    const what = reading?.status === 'missing' ? reading.missing.join('；') : '（读数缺失）';
    const row = policyOf(segment);
    return row === undefined ? `${segment}｜缺：${what}｜该谁给：（策略表未列，需补表）｜行为：${FAIL_CLOSED_BEHAVIOR}` : `${segment}｜缺：${what}｜该谁给：${row.provider}｜行为：${row.behavior}`;
  });
}
/** 严格的入口出口：有任一段缺依据 ⇒ 抛（失败可见，不把半成品当结果）。 */
export function requireFed(result: PipelineResult): PipelineResult {
  if (result.missing.length > 0) throw new MissingInputError(missingLines(result));
  return result;
}
/** 跑一遍 1→16 并**要求喂满**：缺依据即抛（入口用这个，而不是只看 `missing` 数组）。 */
export async function runFedPipeline(deps: PipelineDeps, snap: PipelineSnapshot): Promise<PipelineResult> { return requireFed(await runPipeline(deps, snap)); }
