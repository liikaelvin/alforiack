/**
 * adapters/creed-induction-wire-state.ts —— 一次信念链运行的累计状态（阶段之间只通过它交接）。
 */

import type { CreedPool } from '../core/memory/creed-store.js';
import type { FaceTable } from '../core/memory/creed-face.js';
import type { OmenConfig } from '../core/memory/omen.js';
import type { TidyPegTable, TidyStore } from '../core/memory/topic-agent.js';
import type { CreedConfig, CreedPromptReading } from './creed-config.js';
import type { CreedInductionInput, CreedInductionReading, CreedStepReading } from './creed-induction-wire-types.js';

/** 五个阶段共用的一份状态：读到的库／参数、累计读数数组，以及可变的池与库。 */
export interface CreedRunState {
  readonly input: CreedInductionInput;
  readonly readingsFile: string;
  readonly storeFile: string;
  readonly config: CreedConfig;
  readonly omenConfig: OmenConfig;
  readonly recommendPrompt: CreedPromptReading;
  readonly electPrompt: CreedPromptReading;
  readonly pegTable: TidyPegTable;
  readonly faceTable: FaceTable;
  store: TidyStore;
  pool: CreedPool;
  poolChanged: boolean;
  readonly steps: CreedStepReading[];
  readonly standing: CreedInductionReading['standing'][number][];
  readonly guesses: CreedInductionReading['guesses'][number][];
  readonly candidates: readonly string[];
  readonly growth: CreedInductionReading['growth'][number][];
  readonly now: number;
  readonly push: (step: CreedStepReading['step'], peg: string | null, result: string, numbers?: Record<string, unknown>) => void;
}
