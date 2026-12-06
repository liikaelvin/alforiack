/**
 * `ui-api-turn-reply.ts` —— **出话**（阶段 5：`composeReplyFromReadings`／旧链回放、分层读数回填、关窗）。
 *
 * 从 `runTurnRound` 按阶段搬出（判据与调用顺序一字未改）。
 */

// 〔memory-v2·R13〕「被想起」只剩下**次数**（旧「加分」作废）：次数记在计数器文件里，
//   `loadRecallBonusParams`（旧加分口径）已随 R13 停用——不再 import（数据件 `recall-bonus.json` 留着不删）。
import { recordRecallHits } from './recall-hits-file.js';
import { createHash } from 'node:crypto';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
import { composeReplyFromReadings } from '../core/reply.js';
import { runTurn } from '../core/turn.js';
import { stderr } from 'node:process';
// 〔量速·可见〕这一轮她现在做到哪一步（进程内只读；页面轮询 GET /turn/state 显示）。
import { emitTextDelta, markTurnPhase } from './turn-progress.js';
import { clearHandoffPending, writeHandoffPending } from './handoff-pending.js';
import { readTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';
// 〔memory-v2·R9-part2〕按块开窗（纯函数；块键→该段原句，见 `core/memory/recall-window.ts`）。
import { recallWindowOf } from '../core/memory/recall-window.js';
import { loadBeliefParams } from './belief-wire.js';
import { EXPECTATION_CHAIN_STORE_FILE, readExpectationChainStore } from './expectation-chain-wire.js';
import { readMemoryIndex } from './memory-index-file.js';
import { projectChainForRead } from './forget-wire.js';
import type { ForgetProjectionReading } from './forget-wire.js';
import { recallBlockOf } from '../core/memory/read-support.js';
import type { RecallWindowReading } from '../core/memory/recall-window.js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { executeTools } from '../core/tools/model-tools.js';
import { createNoteToolPort } from './note-tool-port.js';
import { createCognitionSlotPort } from './cognition-slot-port.js';
import { createDiaryPort } from './diary-port.js';
import { NOTE_TOOL_SPECS } from './tool-turn.js';
import { runToolAction } from './tool-action.js';
import { turnRoundPromptLayers } from './ui-api-turn-layers.js';
import type { TurnRoundState4 } from './ui-api-turn-layers.js';

/** 阶段 5／8：出话：`composeReplyFromReadings`（或旧链回放）＋ 分层读数回填 ＋ 关窗／找人状态。 */
export async function turnRoundReply(args: { readonly state: TurnRoundState4 }) {
  let { config, sentence, roundAt, fromTeacher, sentenceForModel, turnReminder, markPhase, turnLlm, feed, promptEnv, expressionStateWithAddress, selfViewLine, selfViewGap, pipeline, legacy, memoryMaterial, awarenessReply, retrievalLibrary, retrievalArchive, onReasoning, logBlock, handoffPort, steerWindow, memoryRecallCharter, layeredSystem, layeredContext, promptLayersReading } = args.state;
  /**
   * 〔多步·工具直通车〕她能用的工具交给**出话层**：说话那次调用就带 tools，
   * 模型可以在出话的同时调工具（core/tool-steps 收口：调用 → 结果 → 再调）。
   * 参考 `@deepseek-ai/dsh-agent-loop`：调用与结果都是这一轮里的事实，不再另起「事后工具回合」。
   */
  /* 〔行动步骤〕出话之前先跑一次「要不要动工具」（照 DSH：行动与说话分开）。
   * 她的说话提示词是「只输出台词」，模型因此不敢在台词里写工具块 ⇒ 嘴上说记了、系统里没有。
   * 行动步骤带 tools、短提示词、**不说话**，执行完再走到出话。 */
  const toolAt0 = config.clock.now().epochSeconds;
  const toolAction = await runToolAction({
    at: toolAt0,
    sentence,
    llm: config.llm,
    note: createNoteToolPort(toolAt0),
    cognition: createCognitionSlotPort(toolAt0, 'app/runtime/cognition.json'),
    diary: createDiaryPort(toolAt0),
  });
  if (toolAction.calls > 0 || toolAction.gap !== null) {
    stderr.write(`[tool-action] 调用 ${String(toolAction.calls)} 条；成功 ${String(toolAction.results.filter((row) => row.ok).length)} 条${toolAction.gap === null ? '' : `；缺口：${toolAction.gap}`}\n`);
  }

  const toolExecutor = (() => {
    const toolAt = config.clock.now().epochSeconds;
    const note = createNoteToolPort(toolAt);
    const self = createCognitionSlotPort(toolAt, 'app/runtime/cognition.json');
    return {
      specs: NOTE_TOOL_SPECS,
      execute: (calls: readonly { readonly id: string; readonly name: string; readonly arguments: string }[]) =>
        calls.map((call) => {
          let args: Readonly<Record<string, unknown>> = {};
          try {
            const parsed: unknown = JSON.parse(call.arguments === '' ? '{}' : call.arguments);
            if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) args = parsed as Record<string, unknown>;
          } catch {
            return { id: call.id, name: call.name, ok: false, content: '参数不是合法 JSON，没有执行。' };
          }
          const [one] = executeTools([{ tool: call.name, args }], { at: toolAt, note, cognition: self, diary: createDiaryPort(toolAt) });
          if (one === undefined) return { id: call.id, name: call.name, ok: false, content: '执行器没给结果。' };
          return {
            id: call.id,
            name: call.name,
            ok: one.ok,
            content: one.ok ? `已执行 ${call.name}：${JSON.stringify(one.result)}` : `没做成：${one.reason ?? '未知原因'}`,
          };
        }),
    };
  })();

  const replyBase = legacy === undefined
    ? await composeReplyFromReadings(pipeline.result.readings, turnLlm, { archive: config.session.archive as never, sentence: sentenceForModel, constraint: DEFAULT_CONSTRAINT }, {      memoryMaterial, awareness: awarenessReply, expression: expressionStateWithAddress,
      ...(layeredSystem === undefined ? {} : { systemPrompt: layeredSystem }),
      /* 〔行动步骤回灌〕她刚用工具做过的事要回到她眼前，否则这一轮可能「只调了工具、不说话」。
       * 照 DSH 的口径：工具结果属于会话事实，下一步（这里＝说话）看得见。 */
      ...((): { readonly contextPrompt?: string } => {
        const actionLine = toolAction.results.filter((row) => row.ok).map((row) => {
          const payload = row.result;
          if (payload !== null && payload !== undefined && typeof payload === 'object') {
            const record = payload as Record<string, unknown>;
            if (typeof record['name'] === 'string') return `你把对自己的称呼改成了「${record['name']}」`;
            if (typeof record['id'] === 'string') return `你写或改了一条便签（id=${record['id']}）`;
          }
          return `你用工具做了一件事（${row.tool}）`;
        }).join('；');
        const merged = [layeredContext ?? '', actionLine === '' ? '' : `（你刚用工具做过：${actionLine}）`]
          .filter((part) => part.trim() !== '').join('\n\n');
        return merged === '' ? {} : { contextPrompt: merged };
      })(),
      ...(selfViewLine === null ? {} : { selfView: selfViewLine }),
      ...(promptEnv === null ? {} : { prompts: promptEnv }),
      now: turnReminder,
      // 〔流式〕增量直接进块通道（页面逐字显示）；没有 `stream` 实现时 reply 会自动退回整段。
      /* 〔多步〕工具随这一轮说话一起开放 */
      tools: toolExecutor,
      onDelta: (delta: string) => { emitTextDelta(delta, roundAt); },
      // 〔memory-v2·R6〕思维链：只收料、不显示（§10.6）；本轮末落 `角色[分析]` 行。
      onReasoning,
      // 〔DECISIONS #81〕**找人**：只送不等；回话由门铃推回产品入口（用户消息同一条路径）。
      // ⚠️ 它**不挂在检索循环上**：产品现状没开循环，挂在里面等于永不生效（这一格就是被"没接上"钉住的那一处）。
      // 台词里 `〔找人〕…` 那几行 → 送出去 → 从台词里剔掉（三条出话路都生效）。
      ...(handoffPort === null ? {} : { handoff: handoffPort }),
      ...(config.retrievalLoop === undefined || retrievalLibrary === null || retrievalArchive === null
        ? {}
        : {
          retrievalLoop: {
            turn: typeof pipeline.after.turn === 'number' ? pipeline.after.turn : 0,
            ...(config.retrievalLoop.decision === undefined ? {} : { decision: config.retrievalLoop.decision }),
            memories: retrievalLibrary.entries,
            // 检索的「现在」＝本轮起点（与清晰／时间两路同一个钟；不另取钟、不造值）。
            memoryOptions: { now: feed.readings.atEpochSeconds },
            archive: retrievalArchive,
            // 〔memory-v2·R9-part2〕**按块开窗**：她按块键翻（`2026-11-29#睡前`）时直接交出那一段的原句。
            //   取料＝话题库（同一口径的 `recallWindowOf`，纯函数）；读不到 ⇒ `null`，由循环给诚实回执。
            // 〔memory-v2 覆盖版·R9／R13〕**按块开窗走索引**：块给原文（`topic-store.json` 的 v8 块链），
            //   挂桩／情绪／标记／被想起次数从 `memory-index.json` 读（可变数据只在索引，块里没有）。
            //   命中**只记次数**：旧「被想起加分」（`bonus`／`hitCounts`）已按 R13 作废，传了也不影响任何分数。
            blockRecall: (seg: string) => {
              try {
                const store = readTopicStore(TOPIC_STORE_FILE).store;
                const index = readMemoryIndex().index;
                // 〔memory-v2 覆盖版·R9–R11〕**读之前先投影**：5/30 天、挂桩、Like、闭合期待链
                //   决定这一条还剩什么；块一个字节不改（投影只产出新块）。
                const chainParams = loadBeliefParams('app/data/belief-params.json');
                const chains = readExpectationChainStore(chainParams, EXPECTATION_CHAIN_STORE_FILE).chains;
                // 〔B3〕flag 开 ⇒ 读侧全走同步支持库（`read-support.ts:recallBlockOf`＝投影 ＋ 按块开窗，
                //   同一份纯函数、只读）；默认／`legacy` ⇒ 下面那个 else 臂里 `projectChainForRead` ＋
                //   `recallWindowOf` 两行逐字照跑。
                let projected: ForgetProjectionReading;
                let reading: RecallWindowReading;
                if (memoryRecallCharter) {
                  const support = recallBlockOf({
                    chain: store.blocks ?? [],
                    index,
                    chains,
                    now: config.clock.now().epochSeconds,
                    seg,
                  });
                  projected = support.projection;
                  reading = support.recall;
                } else {
                  projected = projectChainForRead({
                    chain: store.blocks ?? [],
                    index,
                    chains,
                    now: config.clock.now().epochSeconds,
                  });
                  reading = recallWindowOf({ chain: projected.chain, index, seg });
                }
                if (projected.forgotten > 0 || projected.tokensOnly > 0) {
                  stderr.write(`[memory-recall] 遗忘投影：kept=${String(projected.kept)} tokensOnly=${String(projected.tokensOnly)} forgotten=${String(projected.forgotten)}（${JSON.stringify(projected.bases)}）\n`);
                }
                if (reading.entries.length > 0) {
                  try {
                    const written = recordRecallHits(reading.entries.map((entry) => entry.ref), undefined, config.clock.now().epochSeconds * 1000);
                    stderr.write(`[memory-recall] 命中记账 ${String(written.refs.length)} 条（键数 ${String(written.before)}→${String(written.after)}）\n`);
                  } catch (error) {
                    stderr.write(`[memory-recall] 命中记账失败（不影响这次回忆）：${error instanceof Error ? error.message : String(error)}\n`);
                  }
                }
                return {
                  entries: reading.entries.map((entry) => ({ ref: entry.ref, text: entry.text })),
                  chars: reading.chars,
                  orderedBy: reading.orderedBy,
                  gaps: reading.gaps,
                };
              } catch (error) {
                stderr.write(`[memory-recall] 按块开窗失败（${seg}）：${error instanceof Error ? error.message : String(error)}\n`);
                return null;
              }
            },
            // 〔memory-v2·R10〕**插队一句话**：每次模型调用前取一次（DSH 语义：不打断在飞的那次，
            //   原话作为一条 user 消息进下一跳）。窗口没开／没插 ⇒ 空数组 ⇒ 与改前逐字相同。
            steer: (max?: number) => steerWindow.drain(max),
          },
        }),
      // 〔动作反馈〕她真的去查记忆了才报 `recalling`（查完回 `thinking`）——事实级，不按时间猜。
      onPhase: (phase) => { markTurnPhase(phase, config.clock.now().epochSeconds); },
      // 〔日志块〕对话日志：首行＋当前时段正文（摘要行/断裂行等整理产物可读时再接）。
      ...(logBlock === null ? {} : { log: logBlock }),
      // 〔留档〕最终 system 的字数与是否含日志块首行（只读读数；不打印内容、不写盘）。
      onPrompt: (system) => {
        // 〔提示词分层·可验证〕真正送进模型的那一份 system 回填读数（含 now／找人段）；
        // 没开分层（`promptLayersReading === null`）⇒ 一格都不记，响应与改前逐字相同。
        if (promptLayersReading !== null) {
          promptLayersReading = {
            ...promptLayersReading,
            applied: true,
            systemChars: system.length,
            systemSha256: createHash('sha256').update(system, 'utf8').digest('hex'),
            marks: promptLayersReading.marks.includes('reply-sent')
              ? promptLayersReading.marks
              : [...promptLayersReading.marks, 'reply-sent'],
          };
        }
        stderr.write(`[prompt-dump] chars=${String(system.length)} hasLog=${String(system.includes('对话开始于'))} hasRecall=${String(system.includes('memory.recall'))} hasHandoff=${String(system.includes('〔找人〕'))}\n`);
        // 〔每轮时间快照〕读数（装配层打、不写盘）：**这一行原文**＋它是否真在 system 末尾。
        stderr.write(`[turn-reminder] ${turnReminder}${system.endsWith(turnReminder) ? '' : '（未进 system 末尾）'}\n`);
      },
    })
    : { text: legacy.response, request: legacy.request, refusal: legacy.refusal !== null, used: ['旧链 runTurn'], gaps: [] as readonly string[] };
  // 〔提示词分层·可观测〕出话回来了：把最后一段标记补上（没 happened 到 reply-sent ⇒ 这一轮根本没送话，
  // 例如世界拒绝／睡眠闸；有 reply-sent 才是「分层 system 真进了模型」）。
  if (promptLayersReading !== null && !promptLayersReading.marks.includes('reply-done')) {
    promptLayersReading = { ...promptLayersReading, marks: [...promptLayersReading.marks, 'reply-done'] };
  }
  // 〔提示词分层·量测〕把最后一次模型调用的 usage 并进本轮分层读数（没有 takeUsage 就不记）。
  if (promptLayersReading !== null) {
    const usage = turnLlm.takeUsage?.() ?? null;
    if (usage !== null) {
      promptLayersReading = {
        ...promptLayersReading,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        ...(usage.cacheReadInputTokens === undefined ? {} : { cacheReadInputTokens: usage.cacheReadInputTokens }),
      };
    }
  }
  // 〔提示词分层·可观测〕落一份盘上读数：响应与文件两处可对照。
  // 若响应里看不到 `promptLayers` 而文件在 ⇒ 是响应/外层/另一个进程的问题；文件也不在 ⇒ 这轮代码没走到这里。
  if (promptLayersReading !== null) {
    try {
      const file = 'app/runtime/prompt-layers.json';
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, JSON.stringify({ schema: 'prompt-layers/1', atEpochSeconds: roundAt, reading: promptLayersReading }, null, 2), 'utf8');
    } catch (error) {
      stderr.write(`[prompt-layers] 读数落盘失败：${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
  // 〔memory-v2·R10〕这一轮说完 ⇒ 关窗（此后 `/turn/steer` 一律 409，不再收话）。
  steerWindow.close();
  // 〔DECISIONS #81〕找人：这一轮真送出去了 ⇒ 写一枚「等待老师回应」；对面回推（`from:'teacher'`）⇒ 清掉。
  // 写不成**不影响这一轮**（页面顶多少一个等待提示）。
  if (fromTeacher) {
    clearHandoffPending();
  } else if (handoffPort !== null && replyBase.used.includes('handoff')) {
    try {
      writeHandoffPending({ sessionId: handoffPort.sessionId, atEpochSeconds: roundAt });
    } catch (error) {
      stderr.write(`[handoff] 等待状态没写上：${error instanceof Error ? error.message : String(error)}\n`);
    }
  }
  // 〔R69〕自我认知读不出 ⇒ 缺口进本轮读数（`gaps` 与其它缺口同一个出口；说话不被它阻断）。
  markPhase('reply');
  // 〔DECISIONS #81〕找人读数（一行、只报事实）：端口在不在、这一轮真送出去没有、缺口是什么。
  stderr.write(`[handoff] port=${handoffPort === null ? 'none' : handoffPort.sessionId} used=${replyBase.used.includes('handoff') ? 'yes' : 'no'} gaps=${replyBase.gaps.filter((line) => line.startsWith('handoff')).join('｜') || '-'}\n`);
  const replyWithSelfView = selfViewGap === null ? replyBase : { ...replyBase, gaps: [...replyBase.gaps, selfViewGap] };
  return { ...args.state, promptLayersReading, replyWithSelfView };
}

export type TurnRoundState5 = Awaited<ReturnType<typeof turnRoundReply>>;
