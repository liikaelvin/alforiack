/**
 * `ui-api-turn-openai.ts` —— **世界消息出话体** 与 **OpenAI 兼容端点的内部入口**（都只包既有链）。
 */

import { runSnapshotTurn } from './snapshot-entry.js';
// `C1`：入口→**信号**→`createWiredMain(...).pump()`——装配本体与缓存端口搬去 `./ui-api-wired.ts`（本件只接线）。
import type { DialogueCompose } from '../core/main.js';
import { createSignalBridge } from './ui-api-wired.js';
import { composeReplyFromReadings } from '../core/reply.js';

import type { UiWriteApiConfig } from './ui-api-config.js';
import { turnHandler } from './ui-api-turn-handler.js';
import { runTurnRound } from './ui-api-turn-round.js';
import { withTurnSlot } from './turn-slot.js';

/**
 * `C1`／`R2`：**世界消息的出话体**——与 `POST /turn` 那条链**同一个实现**
 * （`runTurnRound`：`runSnapshotTurn` 跑 1→16 段 → `composeReplyFromReadings` 出话），只是这句话由**世界**说。
 *
 * - 入参已由装配归一（`dialogueRequestOf`：与 `user.said` 逐字段同形：`sentence`／`who`／`replyWho`／
 *   `deadlineEpochSeconds`／`worldKind`）；
 * - 截止时刻**必须**由宿主给（`/app/open?deadlineEpochSeconds=…`）——缺 ⇒ 当场抛（本层不自造预算）；
 * - 出话体返回空文本 ⇒ `dialogue` 模块当场抛（空文本不算回应，不替她编一句）；
 * - **不写盘**：断面落盘仍由管线／入口各自既有的那一处做（不新增写入口）。
 */
export function worldDialogueComposeOf(config: UiWriteApiConfig): DialogueCompose {
  return async ({ request, now }) => {
    if (config.session.archive === null) throw new Error('世界消息进对话链：尚未写档案（不替她编一句）');
    const deadline = request.deadlineEpochSeconds;
    if (deadline === null) throw new Error('世界消息进对话链：缺宿主给的截止时刻（/app/open?deadlineEpochSeconds=…；本层不自造预算）');
    // 〔R110·B-37〕`now`＝`DialogueCompose` 的 `now`（main 的 `handle({now})`，即本轮 `roundAt`）——转给沉淀腿当「现在」。
    const round = await runTurnRound(config, { sentence: request.sentence, deadlineEpochSeconds: deadline, body: null, roundAt: now });
    return { text: round.reply.text, used: [...round.reply.used], gaps: [...round.reply.gaps] };
  };
}

/* ───────────── 〔R24〕OpenAI 兼容端点的**唯一内部入口** ───────────── */

/** 〔R24〕一轮的读数（`/v1/chat/completions` 要回交的那几格；形状**取自** `turnHandler` 的既有返回）。 */
export interface OpenAiTurnReadout {
  /** 这一轮的消息 id（`/turn` 的 `messageId`：同一 id 只处理一次，防重发靠它）。 */
  readonly messageId: string;
  /** `true`＝这条消息此前已处理过，本轮回放上一轮产物（不重跑、不重复写档）。 */
  readonly duplicate: boolean;
  /** 她这一轮说的话（空串＝这一轮没出话；原因在 `readings.reply`）。 */
  readonly response: string;
  /** 这句话走的是哪条路（产品只有一条：`pipeline:composeReplyFromReadings`）。 */
  readonly replySource: string;
  readonly readings: {
    /** 出话层读数（含〔R24〕新增的 `expressionPrompt`／`expressionGap`：表达层两段原文与缺口）。 */
    readonly reply: {
      readonly refusal: boolean;
      readonly used: readonly string[];
      readonly gaps: readonly string[];
      readonly expressionPrompt: string;
      readonly expressionGap: readonly string[];
    };
  };
}

/**
 * 〔R24〕**把一轮对话包给 OpenAI 兼容端点**：内部**不新写说话逻辑**——就是 `POST /turn` 的同一个
 * `turnHandler`（同一条 `createSignalBridge` → `main.pump()` → `runTurnRound` 链：装状态 → 表达层两段 →
 * 调底层模型 → 写回轮档/断面）。本函数只把未定型的返回**收窄成读数**，一个字段都不另算。
 *
 * - 截止时刻**必须由调用方（宿主）给**（与 `/turn` 同口径：`core/turn.ts` 不发明预算）；
 * - 失败（装配没产出／写档失败等）**原样抛**（与 `/turn` 一样折成 500，不吞、不编一句）。
 */
export async function turnForOpenAi(
  config: UiWriteApiConfig,
  input: { readonly sentence: string; readonly deadlineEpochSeconds: number },
): Promise<OpenAiTurnReadout> {
  // 〔并发〕与 `POST /turn` 共用同一道前台串行闸（两条都新建 main、都读改写断面）。
  const raw = await withTurnSlot(config.log ?? (() => undefined), () =>
    turnHandler(config, { body: { sentence: input.sentence, deadlineEpochSeconds: input.deadlineEpochSeconds } }));
  const body = raw as {
    readonly messageId?: unknown;
    readonly duplicate?: unknown;
    readonly response?: unknown;
    readonly replySource?: unknown;
    readonly readings?: { readonly reply?: { readonly refusal?: unknown; readonly used?: unknown; readonly gaps?: unknown; readonly expressionPrompt?: unknown; readonly expressionGap?: unknown } } | null;
  };
  const reply = body.readings?.reply ?? {};
  const strings = (value: unknown): readonly string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []);
  return {
    messageId: typeof body.messageId === 'string' ? body.messageId : '',
    duplicate: body.duplicate === true,
    response: typeof body.response === 'string' ? body.response : '',
    replySource: typeof body.replySource === 'string' ? body.replySource : '',
    readings: {
      reply: {
        refusal: reply.refusal === true,
        used: strings(reply.used),
        gaps: strings(reply.gaps),
        expressionPrompt: typeof reply.expressionPrompt === 'string' ? reply.expressionPrompt : '',
        expressionGap: strings(reply.expressionGap),
      },
    },
  };
}
