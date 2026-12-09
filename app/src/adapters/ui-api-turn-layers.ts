/**
 * `ui-api-turn-layers.ts` —— **提示词分层**（阶段 4：`PRODUCT_LAYERS_V1` 构建、旧链旁路、出话前材料）。
 *
 * 从 `runTurnRound` 按阶段搬出（判据与调用顺序一字未改）。
 */

import { openSteerWindow } from './steer-bus.js';
import { SNAPSHOT_FILE, writeSnapshot } from '../core/snapshot.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import { createHash } from 'node:crypto';
import { DEFAULT_CONSTRAINT } from '../core/injection.js';
import { runTurn } from '../core/turn.js';
// 〔T2 收口〕工具路的记忆切片：从产品记忆库映射（`tokens` 缺则按既有分词器现抽）。
//   只有 `memory.recall` 工具会用它（旁路已退役）——不再有「轮档／两段编排」那几格。
import { PRODUCT_MEMORY_FILE } from './ui-api-wired.js';
import { readMemoryEntriesForRetrieval } from './memory-store.js';
// 〔DECISIONS #81〕**找人**：装配门铃端口（读档案索引取会话 id；每轮现读、缺口只记读数不阻断）。
import { handoffPortOf } from './handoff-wire.js';
import { argv, cwd, env, stderr } from 'node:process';
import { buildTurnBase } from '../core/prompt/layers.js';
import { buildPromptBlocksFromRuntime } from './prompt-layers-wire.js';
import { expressionSectionsOf } from '../core/expression/prompt-sections.js';
// 〔B3〕**同步回忆／遗忘支持库**（只读：投影／按块开窗／涌现三定位＋再记忆纯读数）。
//   flag（`MEMORY_RUNTIME=v2|charter`）开时，`/turn` 的「涌现」与「按块回忆」的**读侧**全走这一层；
//   不设／`legacy` ⇒ 下面 `memoryV2EmergenceWireOf` 与 `projectChainForRead`／`recallWindowOf` 原路照跑。
import { emergenceRecallOf } from '../core/memory/read-support.js';
import { charterRuntimeEnabledNow } from './charter-runtime.js';
import { join } from 'node:path';
import { stampTurnFileNowText, RUNTIME_TURNS_DIR } from './turn-assembly.js';
import { turnRoundPipeline } from './ui-api-turn-core.js';
import type { TurnRoundState3 } from './ui-api-turn-core.js';
import { UI_API_INSTANCE } from './ui-api-turn-shared.js';
import { LEGACY_TURN_BYPASS } from './ui-api-config.js';
import { MemoryV2EmergenceWireReading, applyCharterEmergenceRecallOf, memoryV2EmergenceWireOf } from './ui-api-memory-v2-emergence.js';
import { readFileSync } from 'node:fs';
import { buildPromptLogBlock } from './ui-api-prompt-log.js';
import type { PromptLayersReading } from './ui-api-turn-types.js';

/** 阶段 4／8：提示词分层（`PRODUCT_LAYERS_V1`）＋ 旧链旁路 + 出话前的材料（检索／日志块／找人／插队窗口）。 */
/**
 * 〔2026-12-09 修〕末尾那行「（当前对话者：X）」：改前读 `config.session.archive`（启动时缓存的六字段断面），
 * 建档后才开聊时它是空的 ⇒ 出现「【对方档案】名字：Kaelvin」＋「（当前对话者尚未告知姓名）」自相矛盾。
 * 现在与【对方档案】同源：先读草稿 `archive.user_name`，再退断面 `character.archive.user_name`。
 */
function callerNameLineOf(config: { readonly snapshotPath?: string }): string {
  const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
  const draft = (() => {
    try { return JSON.parse(readFileSync('app/runtime/draft.json', 'utf8').replace(/^\uFEFF/u, '')) as unknown; } catch { return null; }
  })();
  const draftName = textOf((draft as { archive?: { user_name?: unknown } } | null)?.archive?.user_name);
  const snapshot = readSnapshotRaw(config.snapshotPath ?? SNAPSHOT_FILE);
  const snapName = textOf((snapshot as { character?: { archive?: { user_name?: unknown } } } | null)?.character?.archive?.user_name);
  const name = draftName !== '' ? draftName : snapName;
  return name === '' ? '（当前对话者尚未告知姓名）' : `（当前对话者：${name}）`;
}

export async function turnRoundPromptLayers(args: { readonly state: TurnRoundState3 }) {
  let { config, sentence, body, turnReminder, markPhase, turnLlm, feed, turnInput, expressionState, addressFrameReading, nowSeconds, pipeline } = args.state;
  // 〔① 时间快照〕按轮存档：把这一行写进本轮回合文件（回放历史时用它，而不是"现在"）。
  {
    const turnNo = typeof pipeline.after.turn === 'number' ? pipeline.after.turn : null;
    if (turnNo !== null) {
      const stamped = stampTurnFileNowText(RUNTIME_TURNS_DIR, turnNo, turnReminder);
      stderr.write(`[turn-reminder] 轮档 ${stamped.path}：${stamped.written ? '已写' : stamped.gap ?? '未写'}\n`);
    }
  }
  // 旧链：**只在 `body.legacyTurn === true` 下运行**（保留作切换前后对照；不再决定默认输出）。
  // 〔H39·FA〕**旁路登记**（`h39-A.md:21` 要求登记）：这是 `/turn` **同一条 main 派发之内**的旧实现分支
  // （`triggers.extra` 的 `turn` 模块 → `runTurnRound`），**不是**第三条不经过 main 的入口；它不另建 main、
  // 不另写盘（落盘仍由本入口的 `writeSnapshot` 与 `main.io` 收口），但它**绕开了**新链的读数（`runPipeline`）。
  // 保留理由：切换前后的对照（`replySource` 回交 `legacy:runTurn`）——`LEGACY_TURN_BYPASS` 把这一条写成机读。
  const legacy = body?.legacyTurn === true ? await runTurn({ llm: turnLlm, clock: config.clock }, turnInput) : undefined;
  // 读侧材料：**跑管道时组好的那同一份**（`PipelineResult.memoryMaterial`）——评价（s5）与说话吃同一个对象。
  // **无材料时显式传 `null`**（不静默走旧路；旧路只在 `body.legacyTurn` 对照里出现）。
  const memoryMaterial = pipeline.result.memoryMaterial;
  // 〔H93·cw〕**六档静默闸的接线点**（改前这一格不传 ⇒ `core/reply.ts` 恒按 `not-injected` 处理 ⇒ 闸从未生效）：
  // 把本轮 **`PipelineResult.awareness`**（带外读数，`runPipeline` 每轮都给）原样交给出话层；
  // 未注入时它是 `status:'not-injected'` ⇒ 判定 `responds:true` ⇒ 行为与改前逐字相同。
  // 睡着（档 4–6）时出话层**早退**：`text:''`、`request:null`、不调模型，`gaps` 里带 `silent:<reason>`（机读）。
  const awarenessReply = pipeline.result.awareness ?? null;
  // 〔R64〕`constraint` 用**产品默认那一串**（`core/injection.ts:DEFAULT_CONSTRAINT`＝「只输出台词（她说了什么），
  // 不要解释、不要旁白。」＋推演原则），与本轮 `turnInput.constraint`（`:731`）同一个来源。改前这里写的是
  // 截断的 `'只输出台词'`（无「不要解释、不要旁白」）⇒ 即便第 ④ 块真用上调用方文本，禁令也不在。
  // 〔T2 收口〕**检索只剩工具一条路**（旁路已退役）⇒ 这里只备一份记忆切片给 `memory.recall` 用：
  // - 读口：`app/runtime/memory.json` → `memory-store.ts:readMemoryEntriesForRetrieval`
  //   （`tokens` 缺则按既有分词器现抽，与 `retrieval-tool.ts` 同一支口径；**不造条目、不补位**）；
  // - 读不到文件 ⇒ 空切片＋缺口（工具如实返「库是空的」，不编）；
  // - 没有「轮档」也没有「两段编排」：只有 `memory.recall` 被真调了才会去查。
  const toolMemory = readMemoryEntriesForRetrieval(PRODUCT_MEMORY_FILE);
  // 〔memory-v2·R6〕**思维链收料**：出话层每来一段 `reasoning` 就交到这里（不拼进台词、不进页面）。
  //   本轮末了写一行 `角色[分析]：…`；一点都没收到 ⇒ 写 `角色[分析]（缺）`（§9.3「收不到就写缺并记 gap，不编」）。
  let reasoningText = '';
  const onReasoning = (text: string): void => { reasoningText += text; };
  // 〔日志块〕提示词里的对话日志（取料＋组装都在 `buildPromptLogBlock`：聊天记录 ＋ 话题库摘要；
  //   排版／断裂行算术／窗口折叠归 `core/prompt/log-block.ts`）。读不到 ⇒ `null` ⇒ 这一块不出现。
  /* 当前轮次：断面上是「上一轮」，所以这一轮＝turn+1（不另读钟、不另计数） */
  const logTurn = (() => {
    const raw = readSnapshotRaw(config.snapshotPath ?? SNAPSHOT_FILE);
    const prev = raw === null ? undefined : raw['turn'];
    return typeof prev === 'number' ? prev + 1 : undefined;
  })();
  /* 最后一条消息的「当前用户信息」：名字从会话档案取（没有就如实说没告诉名字）。 */
  const logUserLine = callerNameLineOf(config);
  const logBlock = buildPromptLogBlock({
    nowSeconds: feed.readings.atEpochSeconds,
    ...(logTurn === undefined ? {} : { turn: logTurn }),
    userLine: logUserLine,
    log: (message) => { stderr.write(`${message}\n`); },
  });
  const sayLog = (config as { readonly log?: (message: string) => void }).log;
  sayLog?.(`[prompt-log] ${logBlock === null ? 'none' : `${String(logBlock.split('\n').length)} 行／${String(logBlock.length)} 字`}`);
  // 兜底读数：config.log 没配时，至少让 stderr 留一行（不然这条整块在盘上无从核对）。
  stderr.write(`[prompt-log] ${logBlock === null ? 'none' : `${String(logBlock.split('\n').length)} 行／${String(logBlock.length)} 字`}\n`);
  // 〔每轮时间快照〕「此刻」一行在函数入口处算好（`turnReminder`），这里只引用，不重算。
  markPhase('pipeline');
  // 〔DECISIONS #81〕**找人端口**：每轮现读档案索引（共享数据文件，不留内存版本）。
  // 没配／索引不在 ⇒ `null` ⇒ 出话层不认 `〔找人〕` 那几行（诚实：她那行留在对话里，不静默丢）；
  // 缺口（读不到／坏 JSON／没配会话）由 `handoffPortOf` 写一行 `[handoff] …` 读数，不阻断这一轮。
  const handoffPort = config.handoff?.disabled === true
    ? null
    : handoffPortOf({
      ...(config.handoff?.baseUrl === undefined ? {} : { baseUrl: config.handoff.baseUrl }),
      ...(config.handoff?.archivesIndexFile === undefined ? {} : { archivesIndexFile: config.handoff.archivesIndexFile }),
      ...(config.handoff?.token === undefined ? {} : { token: config.handoff.token }),
    }, (line) => { stderr.write(`${line}\n`); });
  // 〔memory-v2·R10〕**开一个插队窗口**：这一轮进行中，页面可以把用户的话塞进来（`POST /turn/steer`）。
  // 窗口只活到这一轮结束（`close()` 在下面）；上一轮若异常没关，`open()` 会先把它关掉。
  const steerWindow = openSteerWindow();
  // 〔memory-v2 覆盖版·R14／R15／R13〕**出话之前的记忆装配：涌现 ⇒ 再记忆**（本件是唯一接线点）。
  //   三定位（内容／当前信念／活跃期待）⇒ 命中就把那段原文**原样追加**成新区块（带 `originRef` 账），
  //   命中**只记次数**（旧「被想起加分」已作废）。展示层（提示词里怎么摆）不归本单 ⇒ 这里不改进提示词。
  //   失败**不打死这一轮**：原话进读数（`memoryV2Emergence.gap`），出话照旧。
  let memoryV2Emergence: MemoryV2EmergenceWireReading | null = null;
  let memoryV2EmergenceGap: string | null = null;
  // 〔B3〕同一个 flag（`MEMORY_RUNTIME=v2|charter`）：「涌现」在 flag 开时走**同步支持库**
  //   （`core/memory/read-support.ts:emergenceRecallOf`：投影＋三定位＋再记忆纯读数；只读），
  //   写侧（R15 再记忆落块／R13 记次数）仍是同一套 adapter 写口——见 `applyCharterEmergenceRecallOf`。
  //   不设／`legacy` ⇒ 下面 `memoryV2EmergenceWireOf` 原路照跑，一个字不变。
  const memoryRecallCharter = charterRuntimeEnabledNow();
  try {
    if (memoryRecallCharter) {
      memoryV2Emergence = applyCharterEmergenceRecallOf({
        queryText: sentence,
        at: feed.readings.atEpochSeconds,
        log: (line: string) => { stderr.write(`${line}\n`); },
      });
    } else {
      memoryV2Emergence = memoryV2EmergenceWireOf({
        queryText: sentence,
        at: feed.readings.atEpochSeconds,
        log: (line: string) => { stderr.write(`${line}\n`); },
      });
    }
  } catch (error) {
    memoryV2EmergenceGap = `记忆 V2（涌现／再记忆）失败：${error instanceof Error ? error.message : String(error)}`;
    stderr.write(`[memory-v2] ${memoryV2EmergenceGap}\n`);
  }
  // 〔TASK-PROMPT-LEGACY-RETIRE·R2/R5〕**分层 system 是产品说话提示词的唯一正文**（不再挂 `PRODUCT_LAYERS_V1` 开关）：
  //   旧四块 `assembleInferencePrompt` 与 `l0` 已退役 ⇒ 这里必须每轮都建，否则 reply 没有正文可用
  //   （reply 会拿它包上开头几行与第 ④ 块；契约唯一出处 `core/prompt/render.ts:speechSystemOf`）。
  //   只换 system，messages 仍由 reply 原路生成。
  //   读数：同一个对象随本轮 `readings.promptLayers` 回给入口（可核对「到底送没送」）。
  let layeredSystem: string | undefined;
  let layeredContext: string | undefined;
  let promptLayersReading: PromptLayersReading | null = null;
  if (legacy === undefined) {
    // 〔可观测〕先落一条「入口已到」的读数：哪怕后面构建/出话失败，也能在响应或缓存里看到走到了哪一步，
    // 而不是只有 stderr。默认关（未设 flag）⇒ 这一格完全不出现，响应形状与改前相同。
    promptLayersReading = {
      flag: '1',
      applied: false,
      blocks: 0,
      stableHash: '',
      gaps: [],
      systemChars: 0,
      systemSha256: '',
      instance: UI_API_INSTANCE,
      cwd: cwd(),
      entry: argv[1] ?? null,
      flagRaw: String(env['PRODUCT_LAYERS_V1'] ?? ''),
      marks: ['entry'],
    };
    try {
      /* 〔表达层〕把「她此刻」「她和他之间」两段人话算出来交给分层（数字在状态层，人话在最前面）。
       * 缺料（静息/断面/读不到）⇒ 空串，不拿 0.5 顶、不阻断这一轮。 */
      const expressionParts = ((): { readonly mood: string; readonly advice: string } => {
        try {
          /* 读数在 pipeline 里是 `{status, value}` 包装（同 `reply.ts:valueOf`）：先解包再取 levels。 */
          const raw = pipeline.result.readings['s6'];
          const s6 = (raw !== undefined && typeof raw === 'object' && 'value' in raw ? (raw as { value?: unknown }).value : raw) as { levels?: Record<string, number>; values?: Record<string, number>; status?: string } | undefined;
          if (s6 !== undefined && s6.status !== undefined && s6.status !== 'produced') return { mood: '', advice: '' };
          const levels = s6?.levels ?? s6?.values;
          if (levels === undefined || Object.keys(levels).length === 0) return { mood: '', advice: '' };
          const sections = expressionSectionsOf({
            levels: levels as never,
            restingLevels: (expressionState.restingLevels ?? {}) as never,
            ...(expressionState.prevLevels === undefined ? {} : { prevLevels: expressionState.prevLevels as never }),
            ...(expressionState.truthDims === undefined ? {} : { truthDims: expressionState.truthDims }),
            addressFrame: {
              taIsWho: addressFrameReading.taIsWho,
              ...(addressFrameReading.iAmWho === undefined ? {} : { iAmWho: addressFrameReading.iAmWho }),
              ...(addressFrameReading.userName === undefined ? {} : { userName: addressFrameReading.userName }),
              ...(addressFrameReading.desiredAddresses === undefined ? {} : { desiredAddresses: addressFrameReading.desiredAddresses }),
            },
          });
          /* 〔对事／对人分节〕情绪对事、关系状态对人：两节各带标题，不混成一段。 */
          const moodParts = [
            sections.first.trim() === '' ? '' : `当前感受\n${sections.first.trim()}`,
            sections.second.trim() === '' ? '' : `关系状态\n${sections.second.trim()}`,
          ].filter((part) => part !== '');
          return { mood: moodParts.join('\n\n'), advice: sections.advice.trim() };
        } catch (error) {
          stderr.write(`[expression] 表达层没渲染：${error instanceof Error ? error.message : String(error)}\n`);
          return { mood: '', advice: '' };
        }
      })();
      /* 〔表达建议放最后〕「当前感受」是状态 ⇒ 进状态层（`expressionText`）；
       * 「你和他之间」是**该怎么说话的建议** ⇒ 挪到最后、贴在用户这句旁边（`logBlock` 末尾）。 */
      const layered = buildPromptBlocksFromRuntime({
        nowSeconds: feed.readings.atEpochSeconds,
        queryText: sentence,
        ...(logBlock === null ? {} : { logBlock }),
        ...(expressionParts.mood === '' ? {} : { expressionText: expressionParts.mood }),
        ...(expressionParts.advice === '' ? {} : { adviceText: expressionParts.advice }),
      });
      const stableBase = buildTurnBase(layered.blocks.filter((block) => block.layer === 'stable'));
      const contextBase = buildTurnBase(layered.blocks.filter((block) => block.layer !== 'stable'));
      layeredSystem = stableBase.system === '' ? undefined : stableBase.system;
      layeredContext = contextBase.system === '' ? undefined : contextBase.system;
      promptLayersReading = {
        flag: '1',
        applied: false,
        blocks: layered.blocks.length,
        stableHash: stableBase.stableHash,
        gaps: layered.gaps,
        // 这里是「覆盖前」的稳定层；真的送出去那一刻由 reply 的 onPrompt 回填。
        systemChars: stableBase.system.length,
        systemSha256: createHash('sha256').update(stableBase.system, 'utf8').digest('hex'),
        contextChars: contextBase.system.length,
        instance: UI_API_INSTANCE,
        cwd: cwd(),
        entry: argv[1] ?? null,
        flagRaw: String(env['PRODUCT_LAYERS_V1'] ?? ''),
        marks: ['entry', 'layer-built'],
      };
      stderr.write(`[prompt-layers] blocks=${String(layered.blocks.length)} chars=${String(stableBase.system.length)} stable=${stableBase.stableHash.slice(0, 12)} gaps=${String(layered.gaps.length)}\n`);
      for (const gap of layered.gaps) stderr.write(`[prompt-layers-gap] ${gap}\n`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      promptLayersReading = { ...promptLayersReading, marks: ['entry', 'layer-failed'], error: message };
      stderr.write(`[prompt-layers] 未生成：${message}\n`);
    }
  }
  return { ...args.state, legacy, memoryMaterial, awarenessReply, toolMemory, reasoningText, onReasoning, logBlock, handoffPort, steerWindow, memoryV2Emergence, memoryV2EmergenceGap, memoryRecallCharter, layeredSystem, layeredContext, promptLayersReading };
}

export type TurnRoundState4 = Awaited<ReturnType<typeof turnRoundPromptLayers>>;
