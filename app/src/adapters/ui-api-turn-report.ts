/**
 * `ui-api-turn-report.ts` —— **`POST /turn` 落盘之后的效应与响应组装**（聊天记录／行式剧本／采集样本／读数块）。
 *
 * 从 `turnHandler` 里整段搬出（顺序、判据、字段形状一字未改；每个失败都只记读数、不把这一轮判 500）。
 */

import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { appendChatLines } from './chat-log-wire.js';
import { analysisRecordLineOf, herRecordLineOf, RECORD_ANALYSIS_GAP_LINE, userRecordLineOf } from '../core/memory/record.js';
import { appendRecordLines } from './memory-record-file.js';
import { memoryWriteCharterEnabled, runMemoryWriteCharter } from './charter-memory-write-wire.js';
import { enqueueCharterSignal, residentCharterRuntime } from './charter-runtime.js';
import { loadChatPacing } from './chat-pacing.js';
import { readPreferences } from './product-preferences.js';
import { stripToolBlocks } from '../core/tools/model-tools.js';
import { TIDY_BOUNDARY_FILE } from './ui-api-wired.js';
import type { BridgeRun } from './ui-api-wired.js';
import type { TurnBundleData, TurnBodyInput } from './ui-api-turn-types.js';
import type { UiWriteApiConfig } from './ui-api-config.js';
import type { WxRefreshReading } from './wx-refresh.js';
import type { TidyBoundaryRecord } from './ui-api-wired.js';
import type { writeInitParams } from '../core/init/init-params.js';
import type { writeBaseBack } from './base-writeback.js';
import type { writeAxesBack } from './axis-writeback.js';
import type { withTidyBoundary } from './ui-api-tidy-boundary.js';
import type { UserWho, MessageIdSource } from './user-said.js';

/** 这一轮在入口里已经算好的东西（整段搬出只为单文件 ≤400 行，值不重算）。 */
interface TurnResponseInput {
  readonly config: UiWriteApiConfig;
  readonly log: (line: string) => void;
  readonly bundle: TurnBundleData;
  readonly toolRun: { readonly messages: readonly string[]; readonly response: string; readonly reading: Record<string, unknown> };
  readonly turnStartedAt: number;
  readonly messageId: string;
  readonly who: UserWho;
  readonly message: { readonly messageId: string; readonly source: MessageIdSource };
  readonly run: BridgeRun;
  readonly fromTeacher: boolean;
  readonly sentence: string;
  readonly wxRefresh: WxRefreshReading;
  readonly baseWriteback: ReturnType<typeof writeBaseBack> | null;
  readonly axesWriteback: ReturnType<typeof writeAxesBack> | null;
  readonly boundaryApplied: ReturnType<typeof withTidyBoundary>;
  readonly tidyBoundaryRead: { readonly record: TidyBoundaryRecord | null; readonly error: string | null };
  readonly boundaryInitParams: ReturnType<typeof writeInitParams> | null;
}

export async function turnResponseOf(input: TurnResponseInput): Promise<unknown> {
  const { config, log, bundle, toolRun, turnStartedAt, messageId, who, message, run, fromTeacher, sentence, wxRefresh, baseWriteback, axesWriteback, boundaryApplied, tidyBoundaryRead, boundaryInitParams } = input;
  const chatLog = chatLogOf(input);
  const memoryRecord = await memoryRecordOf(input);
  log(`[turn-timing] total=${String(Date.now() - turnStartedAt)}ms（含模型、落盘、聊天记录）`);
  return turnResponseFieldsOf(input, chatLog, memoryRecord);
}

/** 〔UI-逻辑〕聊天记录：把这一轮「他说的＋她说出来的几条」追加进档案（写不成只记读数）。 */
function chatLogOf(input: TurnResponseInput) {
  const { config, log, fromTeacher, sentence, toolRun } = input;
  // 〔UI-逻辑〕**聊天记录**：把这一轮的「他说的」＋「她说出来的几条」追加进本档案的聊天记录。
  //   - 为什么在这里：断面／轮档都落完之后、返回之前，**同一轮同一刻**；不另开写入口（`WRITE_ACTIONS` 未动）。
  //   - 写不成**不让整轮 500**：话已经说出口了，丢一行记录不该把这一轮判成失败；如实进读数与日志。
  return ((): { readonly written: number; readonly total: number; readonly file: string } | { readonly gap: string } => {
    try {
      const written = appendChatLines({
        at: config.clock.now().epochSeconds,
        // 〔DECISIONS #81〕群聊三个角色：他说的／她说的／她请教的那位说的（后者不记成"用户说的"）。
        ...(fromTeacher ? { teacher: sentence } : { user: sentence }),
        her: toolRun.messages,
      });
      return { written: written.written, total: written.total, file: written.file };
    } catch (error) {
      const gap = `聊天记录没落上：${error instanceof Error ? error.message : String(error)}`;
      log(`[user.said] ${gap}（这一轮照旧返回；页面这一屏不受影响）`);
      return { gap };
    }
  })();
}

/** 〔memory-v2·N2〕行式剧本：按 §9.1 的行序把这一轮写进剧本（charter／legacy 两条路）。 */
async function memoryRecordOf(input: TurnResponseInput) {
  const { config, log, bundle, fromTeacher, sentence } = input;
  // 〔memory-v2·N2〕**行式剧本**：同一刻把这一轮写成行（§9.1 的记录语法）。
  //   - 行序照 §9.1 的样子：`用户：` → `角色[分析]：` → `角色：…`（工作行在工具真被调的那一瞬自己写）；
  //   - 〔R6〕思维链一点都没收到 ⇒ 写 `角色[分析]（缺）`（§9.3：不编、要点名）；
  //   - 与聊天记录同一次、同一刻落，写不成同样不让整轮 500（不编、不补空行）。
  // 〔B1〕`MEMORY_RUNTIME=charter`（＝B0 的 `v2` 同一个开关，见 `charter-memory-write-wire.ts`）时，
  //   记录写入**改走章程**（`charter.memory-write`：记录 → 块 → 索引链引用，每步先原子写再回信号）；
  //   默认（不设／`legacy`）仍走下面这段 `appendRecordLines`，**逐字不变**。
  //   已知边界：本点每轮触发 ⇒ 同段第一轮就落块（`packIntoChain` 同段只打一次包），同段后续轮次的行
  //   只进剧本、不再进块。正确的打包投递点是时段收尾（B2／B4 的 tidy 链）——那里用同一本章程，
  //   靠调度器 `run(runId)` 从台账续跑第 2／3 步；B1 只落写链，不改触发位置。
  const analysisLine = (typeof bundle.reasoningText === 'string' ? bundle.reasoningText : '').trim() === ''
    ? RECORD_ANALYSIS_GAP_LINE
    : analysisRecordLineOf(bundle.reasoningText ?? '');
  // 〔B1／B4〕这一轮要落的行（两个分支同一份来源；legacy 那支也用它，行序逐字不变）。
  const memoryRecordLines = [
    // 群聊里「她请教的那位说的」不是用户说的 ⇒ 不记成 `用户：`（与聊天记录同一口径）。
    ...(fromTeacher ? [] : [userRecordLineOf(sentence)]),
    analysisLine,
    /* 〔工具块不落记忆〕`bundle.messages` 是模型原文（可能带 `[[tool]]…[[/tool]]`）；
     * 记忆记录只收台词——不剥就会被 `[memory-record]` 判成「行类型不认识」而整笔失败。 */
    ...bundle.messages.map((line) => stripToolBlocks(line)).filter((line) => line.trim() !== '').map((line) => herRecordLineOf(line)),
  ];
  const memoryRecord = memoryWriteCharterEnabled()
    ? await memoryRecordCharterOf({ config, log, bundle, lines: memoryRecordLines })
    : memoryRecordLegacyOf({ config, log, bundle, lines: memoryRecordLines });
  return memoryRecord;
}

/** 响应体组装（字段与形状＝改前那份；只把「读数块」留在原处）。 */
function turnResponseFieldsOf(input: TurnResponseInput, chatLog: ReturnType<typeof chatLogOf>, memoryRecord: Awaited<ReturnType<typeof memoryRecordOf>>): unknown {
  const { config, log, bundle, toolRun, messageId, who, message, run, sentence, wxRefresh, baseWriteback, axesWriteback, boundaryApplied, tidyBoundaryRead, boundaryInitParams } = input;
  return {
    note: '**对话一轮**（既定动作）',
    // `T3`：这两个字段是本批硬口径要的那两样（`who={speaker:'user',kind:'user'}`、唯一 `messageId`）。
    duplicate: false,
    messageId,
    who: { ...who },
    messageIdSource: message.source,
    response: toolRun.response,
    // 〔R99〕连发：`messages`＝这一轮逐条呈现的几条（模型分的条数）；`pacing`＝数据件里的节奏参数
    //   （`app/data/chat-pacing.json`，团队构造·待确认）。前端逐条弹＋按字数加延迟，全发完才解锁输入。
    messages: toolRun.messages,
    // 〔⑤〕供应商拦截（归入次元壁）：她的台词为空，这里带一句系统提示；页面画提示条，不当她的话。
    ...(bundle.refusalNotice === null || bundle.refusalNotice === undefined ? {} : { refusalNotice: bundle.refusalNotice }),
    pacing: loadChatPacing(),
    pendingEvents: bundle.pendingEvents,
    pendingEventsNote: bundle.pendingEventsNote,
    replySource: bundle.replySource,
    // 〔R68〕写盘回执并进读数（`written`／`reason`／`key`／`chars`／`verified`）——读数里看得到「到底写没写、写哪儿」。
    // 〔R78〕**这一轮的世界侧抓取读数**（`refreshed`／`fetches{geo,weather}`／`observedAt` 前后／`gap`）：
    //   「按 TTL 抓／不抓」「IP 只抓一次」「断网回退」三件事都靠这一格逐轮可核。
    // 〔UI-逻辑〕聊天记录回执（`written`／`total`／`file`；写不成 ⇒ `gap` 一句话，这一轮照旧成功）。
    readings: {
      ...bundle.readings,
      wxRefresh,
      baseWriteback,
      axesWriteback,
      chatLog,
      // 〔工具直通车〕这一轮她调了什么、成没成（失败只留痕，不改这一轮成败）
      tools: toolRun.reading,
      // 〔memory-v2·N2〕**行式剧本回执**（`file`／`lines`／`chars`；写不成 ⇒ `gap` 一句话）。
      memoryRecord,
      // 〔双泵·单写者〕**后台边界件的本轮读数**（读了什么、并了哪几格、initParams 补丁写没写）——
      // 「后台不写断面、前台并进那一次写」这条口径在读数里可核，不用猜。
      tidyBoundary: {
        file: TIDY_BOUNDARY_FILE,
        read: tidyBoundaryRead.record === null
          ? null
          : {
            at: tidyBoundaryRead.record.at,
            atEpochSeconds: tidyBoundaryRead.record.atEpochSeconds,
            daypartKey: tidyBoundaryRead.record.daypartKey,
            gap: tidyBoundaryRead.record.gap,
            patchKeys: Object.keys(tidyBoundaryRead.record.patch),
          },
        error: tidyBoundaryRead.error,
        mergedSnapshotKeys: boundaryApplied.applied,
        initParamsWrite: boundaryInitParams,
      },
    },
    // `C1`：这一轮**走了哪条路**——现在只有一条：统一装配的 `main:pump`（旧路已删，不再有 `fallback:` 分支）。
    // 〔用户体验改进计划·所有者 2026-12-05〕加入后**自动**留样本：原话 ＋ 系统判断 ＋ 她的回复。
    // 「跟用户没关系」：不采身份、不上传、不进提示词、不改任何状态，只写本机 `app/runtime/experience.jsonl`。
    // 未加入（默认）⇒ 一个字不写。
    ...(() => {
      try {
        if (readPreferences().experienceProgram !== true) return {};
        appendFileSync(join('app/runtime', 'experience.jsonl'), `${JSON.stringify({
          at: config.clock.now().epochSeconds,
          sentence,
          response: bundle.reply.text,
          /* 〔当时〕的判行：七行为／力度／确定性／表达情绪 ＋ 谁判的（本地／模型）。
           * 由 `runTurnRound` 从 pipeline 的 s5 读数搬出来（`bundle.judged`），**不是训练时重判**。 */
          judged: bundle.judged ?? null,
        })}\n`, 'utf8');
        return {};
      } catch (error) {
        log(`[experience] 样本没落下：${error instanceof Error ? error.message : String(error)}`);
        return {};
      }
    })(),
    // 〔turn.post〕`postSteps` 是**另一次 pump** 里处理的整理信号（与 `steps` 里那条 `user.said` 不同拍）；
    //   `postError` 是整理那一拍自己的失败原文（`null`＝没跑／没出错；不影响本轮出话）。
    signal: { event: 'user.said', signal: run.signal, seq: run.seq, path: 'wired-main:pump', messageId, who: { ...who }, steps: run.steps, postSteps: run.postSteps ?? [], postError: run.postError ?? null },
  };

}

type MemoryRecordReadout = {
  readonly file: string;
  readonly lines: number;
  readonly chars: number;
  readonly analysisChars: number;
  /** 〔B1〕flag 开时的章程读数（runId／三步是否全过／三步产出封套的 body）；legacy ⇒ 没有这一格。 */
  readonly charter?: {
    readonly runId: string;
    readonly status: string;
    readonly executed: readonly string[];
    readonly record: unknown;
    readonly block: unknown;
    readonly index: unknown;
  };
} | { readonly gap: string };

/** 章程写链那一支（常驻 runtime ⇒ 入队；否则直跑），读数形状不变。 */
async function memoryRecordCharterOf(args: { readonly config: UiWriteApiConfig; readonly log: (line: string) => void; readonly bundle: TurnBundleData; readonly lines: readonly string[] }): Promise<MemoryRecordReadout> {
  const { config, log, bundle, lines } = args;

  // 〔B4〕**常驻 runtime 在（`serve.ts` 在 charter 模式装过）⇒ 这一处只做信号翻译**：
  //   把这一轮翻成一条 `memory-write` 信号交给调度器**排队**，立刻返回——不 await 跑完、不直接写盘。
  //   落盘在章程能力里，由常驻泵按入队顺序跑；断电后按台账 `params.job` 续跑（`charter-runtime.ts`）。
  //   runtime 不在（脚本／自检直接调本入口）⇒ 走下面 B1 的同一条直跑路径，一个字不变。
  const resident = residentCharterRuntime();
  if (resident !== null) {
    try {
      const queued = enqueueCharterSignal({
        kind: 'memory-write',
        atEpochSeconds: config.clock.now().epochSeconds,
        recordLines: lines,
      }, resident);
      return {
        file: '',
        lines: 0,
        chars: 0,
        analysisChars: (bundle.reasoningText ?? '').trim().length,
        charter: {
          runId: queued.runId,
          status: 'queued',
          executed: [],
          record: null,
          block: null,
          index: null,
        },
      };
    } catch (error) {
      const gap = `章程写链没排上队：${error instanceof Error ? error.message : String(error)}`;
      log(`[memory-record] ${gap}（这一轮照旧返回）`);
      return { gap };
    }
  }
  try {
    const run = await runMemoryWriteCharter({
      atEpochSeconds: config.clock.now().epochSeconds,
      recordLines: lines,
    });
    const body = (run.record ?? {}) as { readonly recordsFile?: unknown; readonly appended?: unknown; readonly chars?: unknown };
    return {
      file: typeof body.recordsFile === 'string' ? body.recordsFile : '',
      lines: typeof body.appended === 'number' ? body.appended : 0,
      chars: typeof body.chars === 'number' ? body.chars : 0,
      analysisChars: (bundle.reasoningText ?? '').trim().length,
      charter: {
        runId: run.runId,
        status: run.outcome.status,
        executed: run.outcome.executed,
        record: run.record,
        block: run.block,
        index: run.index,
      },
    };
  } catch (error) {
    const gap = `章程写链没跑成：${error instanceof Error ? error.message : String(error)}`;
    log(`[memory-record] ${gap}（这一轮照旧返回）`);
    return { gap };
  }
}

/** legacy 写链那一支（`appendRecordLines`，与改前逐字相同）。 */
function memoryRecordLegacyOf(args: { readonly config: UiWriteApiConfig; readonly log: (line: string) => void; readonly bundle: TurnBundleData; readonly lines: readonly string[] }): MemoryRecordReadout {
  const { config, log, bundle, lines } = args;

  try {
    const written = appendRecordLines({
      atEpochSeconds: config.clock.now().epochSeconds,
      lines: lines,
    });
    return { ...written, analysisChars: (bundle.reasoningText ?? '').trim().length };
  } catch (error) {
    const gap = `剧本没落上：${error instanceof Error ? error.message : String(error)}`;
    log(`[memory-record] ${gap}（这一轮照旧返回）`);
    return { gap };
  }
}
