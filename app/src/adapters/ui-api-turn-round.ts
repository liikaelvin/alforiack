/**
 * 一轮的**算**：读断面 → 1→16 段 → 出话 → 组装。**不写盘**（断面落盘归入口的持久层）。
 *
 * `C1`：本函数**只被两处**调用，且两处都在**同一套装配**（`createWiredMain`）里：
 * 1. `POST /turn` 的 `turn` 模块（作为 `triggers.extra` 登记）；
 * 2. 世界消息的出话体 `worldDialogueComposeOf`（`world.said` 的 `dialogue` 模块）。
 * ⇒ 「用户说的」与「世界说的」走的是**同一个实现**，不是两份各写一遍。
 *
 * 〔R110·B-37〕`roundAt`（epoch 秒）**必填**：两处调用点都从 main 的 `handle({now})`／`DialogueCompose`
 * 的 `now` 原样转进来（#67：时间只从触发器来，本函数不另读钟）。目前**只有沉淀腿**用它
 * （`sedimentWireOf(..., roundAt*1000)`）；`feed` 的窗口／世界时间戳仍是入口钟——两源**尚未收敛**，
 * 见上面 `H39·FA·A③` 那段交代（本单不顺手改那一路）。
 */

import { UiWriteApiConfig } from './ui-api-config.js';
import type { TurnRound, TurnRoundInput } from './ui-api-turn-types.js';
import { turnRoundPrelude, turnRoundSnapshotInputs } from './ui-api-turn-prep.js';
import { turnRoundPipeline } from './ui-api-turn-core.js';
import { turnRoundPromptLayers } from './ui-api-turn-layers.js';
import { turnRoundReply } from './ui-api-turn-reply.js';
import { turnRoundFinishTurn, turnRoundSnapshotAfter, turnRoundRoundOut } from './ui-api-turn-finish.js';

/**
 * 一轮的**算**（按阶段拆在 `ui-api-turn-prep/core/layers/reply/finish/readings.ts`）：
 * 本件只做编排——**顺序即判据**，一段接一段，不跳、不并行、不改入参。
 */
export async function runTurnRound(config: UiWriteApiConfig, input: TurnRoundInput): Promise<TurnRound> {
  const stage1 = await turnRoundPrelude({ config, input });
  const stage2 = await turnRoundSnapshotInputs({ state: stage1 });
  const stage3 = await turnRoundPipeline({ state: stage2 });
  const stage4 = await turnRoundPromptLayers({ state: stage3 });
  const stage5 = await turnRoundReply({ state: stage4 });
  const stage6 = await turnRoundFinishTurn({ state: stage5 });
  const stage7 = await turnRoundSnapshotAfter({ state: stage6 });
  return await turnRoundRoundOut({ state: stage7 });
}
