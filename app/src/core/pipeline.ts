/**
 * core/pipeline.ts —— 公共编排 `runPipeline` 的**汇总出口**（外部仍从本文件取同名）。
 *
 * 拆前 2008 行；实现按职责搬进下面这些件，本文件只做转发：
 * - `pipeline-types-input.ts`：编排入参的类型面（依赖注入／觉醒度／认知层／潜意识接线）
 * - `pipeline-types-result.ts`：快照与结果的类型面（断面、16 段读数、出口读数）
 * - `pipeline-readings.ts`：段读数与推动量小工具（`Reading`／段写回／比较／合入／截断）
 * - `pipeline-helpers.ts`：段装配小算式（调制基线／表达六维／十维一步／记忆写／觉醒读数）
 * - `pipeline-readside.ts`：读侧材料总装（记忆库＋小抄＋信条＋涌现／认知）
 * - `pipeline-run-state.ts`：一轮管道的运行态（跨段中间值的唯一载体）
 * - `pipeline-run.ts`：`runPipeline` 编排（按原顺序串各段）
 * - `pipeline-run-input.ts`：输入归一／感知与调制（s1／s2／s4）
 * - `pipeline-run-appraisal.ts`：评价七数的三档来源＋三段覆盖
 * - `pipeline-run-emotion.ts`：情绪十维与感情（s6／s7）
 * - `pipeline-run-derived.ts`：派生量与冲击／舒缓读数（s3）
 * - `pipeline-run-retrieval.ts`：记忆读侧（段 9／影子读取／读侧材料）
 * - `pipeline-run-s5.ts`：评价段读数装配（s5）
 * - `pipeline-run-memory.ts`：记忆写／读／遗忘段（s8–s10）
 * - `pipeline-run-expression.ts`：表达段与环境染色（s11）
 * - `pipeline-run-tail.ts`：世界到飞升＋回合末写回＋出口读数（s12–s16）
 */
export { PIPE_SEGMENTS, writeSegmentsInto } from './pipeline-readings.js';
export type { Reading, SegmentTimingSink } from './pipeline-readings.js';
export type {
  SubconsciousWireDeps,
  PipelineAwarenessDeps,
  AwarenessWakeReading,
  AwarenessTurnReading,
  PipelineCognitionDeps,
  PipelineDeps,
} from './pipeline-types-input.js';
export type {
  PipelineSnapshot,
  RelationImpulseReading,
  MemoryOut,
  PipelineResult,
  ReliefReading,
} from './pipeline-types-result.js';
export { READ_SIDE_MEMORY_FILE, BACKGROUND_TRIGGERS_FILE } from './pipeline-readside.js';
export { withPleasantness, headroomOfDimension } from './pipeline-helpers.js';
export { runPipeline } from './pipeline-run.js';
