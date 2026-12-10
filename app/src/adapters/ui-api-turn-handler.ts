/**
 * `ui-api-turn-handler.ts` —— **`POST /turn`**（去重 → 抓取 → 统一装配 → 前台落盘）。
 */

import { readStateFile } from './file-inputs.js';
import { readFileSync } from 'node:fs';
import { runSnapshotTurn } from './snapshot-entry.js';
// `T3`（对话入口）：`user.said` 的 **`who`＋唯一 `messageId`＋防重发** 只有一份出处（`./user-said.ts`）。
//   本件只接线：领 id → 判重发 → 把 `who`／`messageId` 放进信号载荷与片区条目。
import { MESSAGE_LEDGER, USER_WHO, claimMessage, messageIdOf, userSaidPayload, type UserWho } from './user-said.js';
import { SNAPSHOT_FILE, writeSnapshot } from '../core/snapshot.js';
import { readPartition } from '../core/cache/partition.js';
import { MAIN_CACHE_ROOT, PRODUCT_VAULT_DIR, TIDY_BOUNDARY_FILE, TURN_PARTITION, createSignalBridge, defaultSignalLog, roundTripData, signalForEvent, startBackgroundPostTurn, type TidyBoundaryRecord } from './ui-api-wired.js';
import { initParamsOfSnapshot, writeInitParams } from '../core/init/init-params.js';
import { assertAxesUnchanged } from '../core/numeric/base-layer.js';
import { writeBaseBack } from './base-writeback.js';
// 〔R109〕**13 轴回写**：升核／换核算出的轴当前值落 `initParams.axisValues`（与底色同一套闸、同一轮写、不建第二份存储）。
import { axisValuesOfSnapshot, writeAxesBack } from './axis-writeback.js';
import { composeReplyFromReadings } from '../core/reply.js';
import { readPreferences } from './product-preferences.js';
// 〔R78〕**抓取接在写入侧**：`/turn` 开头那一步 refresh-if-stale（读 TTL／缺失／无 location ⇒ `syncOnce` ⇒ 写回
//   `wx-reality.json`）。取数口（`world-line-of-turn.ts`）仍**只读盘、不触网**；抓取只在本目录（core 零 import）。
import { refreshWxAtTurnStart, type WxRefreshReading } from './wx-refresh.js';
import { loadChatPacing } from './chat-pacing.js';
import { markTurnPhase } from './turn-progress.js';
import { appendChatLines } from './chat-log-wire.js';
// 〔DECISIONS #81〕她去请教的那位回话了没有／她正在等：一枚 pending 状态，只给页面看。
import { clearHandoffPending, handoffPendingExpiredOf, readHandoffPending } from './handoff-pending.js';
import { HANDOFF_REPLY_PREFIX } from '../core/handoff.js';
import { enqueueCharterSignal, residentCharterRuntime } from './charter-runtime.js';
import { appendFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { appendRecordLines } from './memory-record-file.js';
// 〔工具直通车〕她这一轮可以带工具块（先读后写）；执行器与便签 port 都在这里接。
import { parseToolCalls, stripToolBlocks, type ToolResult } from '../core/tools/model-tools.js';
import { PRODUCT_TOOL_REGISTRY } from '../core/tools/product-registry.js';
import { createProductToolContext } from './tool-context.js';
import { readMemoryEntriesForRetrieval } from './memory-store.js';
import { PRODUCT_MEMORY_FILE } from './ui-api-wired-constants.js';
// 〔B1〕章程式记忆写链（`charter.memory-write`：记录 → 块 → 索引链引用）。默认 legacy：
//   `MEMORY_RUNTIME` 不设／`legacy` ⇒ 下面那条 `appendRecordLines` 原路照跑，一个字不变。
import { memoryWriteCharterEnabled, runMemoryWriteCharter } from './charter-memory-write-wire.js';
import { analysisRecordLineOf, herRecordLineOf, RECORD_ANALYSIS_GAP_LINE, userRecordLineOf } from '../core/memory/record.js';

import { UiWriteApiConfig, } from './ui-api-config.js';
import { creedPostModuleSpec, creedTick } from './ui-api-creed-post.js';
import { turnPostModuleSpec } from './ui-api-post-turn.js';
import { readTidyBoundaryFile, withTidyBoundary } from './ui-api-tidy-boundary.js';
import { worldDialogueComposeOf } from './ui-api-turn-openai.js';
import { emitToolBlockAndRecord, replayMessagesOf } from './ui-api-turn-shared.js';
import type { TurnBodyInput, TurnBundleData } from './ui-api-turn-types.js';
import { runTurnRound } from './ui-api-turn-round.js';
import { turnResponseOf } from './ui-api-turn-report.js';

/**
 * 执行一轮台词里的 `[[tool]]` 文本块（**与 function calling 共用注册表执行器**）。
 * 抽成函数只为把 `turnHandler` 的函数长度留在棘轮线内；行为与内联时逐字相同。
 */
function executeTextBlockCalls(
  config: UiWriteApiConfig,
  at: number,
  calls: readonly { readonly tool: string; readonly args: Readonly<Record<string, unknown>> }[],
): readonly ToolResult[] {
  return PRODUCT_TOOL_REGISTRY.executeMany(calls, createProductToolContext({
    at,
    memories: () => readMemoryEntriesForRetrieval(PRODUCT_MEMORY_FILE).entries,
    memoryOptions: () => ({ now: at }),
  }));
}


/**
 * 〔2026-12-07 实机〕**不许拿上一轮的产物当本轮**：片区里"有产物"只代表最后一条存在；
 * 本轮模块没跑成（例如记忆校验崩了、信号被跳过）时，读回来的会是上一轮的 bundle——
 * 改前会把上一轮的台词原样回放（实机现象：连发几句不同的话，回复全是同一句）。
 * 判据只认 messageId：不是这一次 ⇒ 当场抛，不回放。
 *
 * 单独成函数：`turnHandler` 已在代码体检查的登记表里（258 行），就地加行会顶破棘轮。
 */
function bundleOfThisTurn(raw: unknown, messageId: string): TurnBundleData {
  const bundle = raw as TurnBundleData;
  if (bundle.messageId !== messageId) {
    throw new Error(`统一装配没产出本轮产物（片区里是 ${String(bundle.messageId)} 那一轮，不是这次的 ${messageId}）⇒ 不回放上一轮`);
  }
  return bundle;
}

/**
 * **`POST /turn`**（既定动作：**对话一轮**；状态从既有 `readStateFile(config.statePath)` 来）。
 *
 * `C1`：这一轮**只从统一装配里跑**——请求翻成 `user.said` ⇒ `createWiredMain` 的 `pump()` ⇒ 入口自己的模块 `turn`
 * 处理（跑 `runTurnRound`）⇒ 交 patch 落片区 `app/runtime/cache/turn.json` ⇒ 入口从片区读回本轮产物、**由入口写断面**。
 * **旧路已删**：改前「装配没产出 ⇒ 回退入口直连 `runSnapshotTurn`＋`composeReplyFromReadings`」的分支不在了；
 * 装配没产出就是**这一轮没跑成**（当场抛，带泵的原始错误），不再有一条并存的第二条路。
 */

/**
 * 〔2026-12-07〕日历档的**周起始**：改前只有 `/app/open` 从查询参数拿，而产品的页面从不调它
 * ⇒ `jobs.timer` 每拍都红「缺 weekStartDay」。这里按「宿主没给就读数据件」补上：
 * 数据件 `app/data/calendar-config.json`（团队构造·可调，当前周一=1）；读不到/不合法 ⇒ 不给，
 * 驱动照旧报缺（不发明）。
 */
function weekStartDayOf(): number | undefined {
  try {
    const raw: unknown = JSON.parse(readFileSync('app/data/calendar-config.json', 'utf8').replace(/^\uFEFF/u, ''));
    const value = (raw as { weekStartDay?: unknown } | null)?.weekStartDay;
    return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6 ? value : undefined;
  } catch {
    return undefined;
  }
}

/**
 * 〔工具直通车＋台词兜底〕她这一轮的 `[[tool]]…[[/tool]]`：解析 → 执行（只认便签那四个动作）→ 从话里剥掉。
 *
 * 〔2026-12-09 修〕**她说出口的话不能因为「整份 reply 是空串」而丢**：真机复现——她调了工具（成功），
 * 这一跳只产出工具块与分条台词，`bundle.reply.text` 是空串、`bundle.messages` 里有话 ⇒ 接口回空、
 * 下一轮才见到那句。现在以「分条台词」兜底（反之亦然）。抽成函数只为把 `turnHandler` 留在棘轮线内。
 */
function runTextToolBlocksOf(
  config: UiWriteApiConfig,
  log: (line: string) => void,
  bundle: TurnBundleData,
): { readonly messages: readonly string[]; readonly response: string; readonly reading: Record<string, unknown> } {
  const at = config.clock.now().epochSeconds;
  /* 只解析**完整回复**这一份：`bundle.messages` 是它拆出来的几条，两份都解会把同一次调用执行两遍 */
  const parsed = parseToolCalls(bundle.reply.text);
  const calls = [...parsed.calls];
  const rejected = [...parsed.rejected];
  const results = calls.length === 0 ? [] : executeTextBlockCalls(config, at, calls);
  const messages = bundle.messages.map((text) => stripToolBlocks(text)).filter((text) => text !== '');
  const joined = messages.join('\n');
  const stripped = stripToolBlocks(bundle.reply.text).trim();
  const response = stripped !== '' ? stripped : joined;
  const finalMessages = messages.length > 0 ? messages : (response === '' ? [] : [response]);
  if (calls.length > 0) {
    log(`[tools] 调用 ${String(calls.length)} 条；成功 ${String(results.filter((row) => row.ok).length)} 条；拒绝 ${String(results.filter((row) => !row.ok).length + rejected.length)} 条`);
    /* 〔块头取料〕成功的那几条在剧本里落一行（带 type，块头才能区分写便签/写日记）。 */
    results.forEach((row, index) => {
      if (!row.ok) return;
      const args = calls[index]?.args ?? {};
      const kind = typeof args['type'] === 'string' ? args['type'] : '';
      emitToolBlockAndRecord({ tool: kind === '' ? row.tool : `${row.tool}:${kind}`, status: 'started', atEpochSeconds: at, log });
    });
  }
  return {
    messages: finalMessages,
    response,
    reading: { calls: calls.length, rejected, results: results.map((row) => ({ tool: row.tool, ok: row.ok, reason: row.reason })) },
  };
}

export async function turnHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): Promise<unknown> {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const body = request.body as TurnBodyInput;
  const sentence = String(body?.sentence ?? '');
  if (sentence === '') throw new Error('body.sentence 必填');
  // 〔DECISIONS #81〕这句是谁说的：缺省 `user`（他）；`teacher`＝门铃把她请教的那位的话推回来了。
  // - 给页面：记成第三个角色（群聊），不是"用户说的"；
  // - 给她：句首加 `（我找的人回话了）`（`core/handoff.ts:HANDOFF_REPLY_PREFIX`），她知道这是谁说的；
  // - 顺手把「等待老师回应」那枚状态清掉。
  const fromTeacher = (body as { readonly from?: unknown } | undefined)?.from === 'teacher';
  // 〔DECISIONS #81〕超时保底（只这一条）：上一枚 pending 已经等满 180 秒 ⇒ 开新一轮时清掉，
  // 不留“气泡没了、状态还在盘上”的半截态（界面那行提示由 `/chat/log` 报一次 `handoffExpired`）。
  if (!fromTeacher && handoffPendingExpiredOf(readHandoffPending(), Math.round(Date.now() / 1000))) clearHandoffPending();
  // ★ 2026-10-16 所有者裁定「所有时间严格与现实同步」:原写法 `now.epochSeconds + 60` 是
  //   **凭空造一个 60 秒预算**(固定步长)——已删。超时秒数**文档未载 ⇒ 不发明默认值**
  //   (`core/turn.ts` L60–66 同口径:截止时刻＝**宿主给的绝对时刻**,core 由两时刻相减得预算)。
  const deadlineEpochSeconds = Number(body?.deadlineEpochSeconds);
  if (!Number.isFinite(deadlineEpochSeconds) || deadlineEpochSeconds <= 0) {
    throw new Error('body.deadlineEpochSeconds 必填(绝对截止时刻由宿主给;不发明默认值)');
  }
  const log = config.log ?? defaultSignalLog;
  // 〔量速〕整轮起跑时刻（下面各段各打一行 `[turn-timing]`，用来把 30 秒拆开看）
  const turnStartedAt = Date.now();
  // ── `T3`：先给这条用户消息定 `who` 与唯一 `messageId`，再判是不是**重发**（都没落下之前不跑任何一轮） ──
  //   `who`＝小抄里的用户那一条（唯一出处 `./user-said.ts:USER_WHO`）；`messageId`＝调用方带（重发时同一个）／入口造。
  const who: UserWho = USER_WHO;
  const message = messageIdOf(body);
  const messageId = message.messageId;
  // `C1`：片区根由调用方给（缺省＝`MAIN_CACHE_ROOT`）；去重凭据与装配读的是**同一个根**。
  const cacheRoot = config.cacheRoot ?? MAIN_CACHE_ROOT;
  const claim = claimMessage({ messageId, entries: readPartition(cacheRoot, TURN_PARTITION) });
  if (claim.duplicate) {
    // 同一 `messageId` 只处理一次：**不读断面、不跑 1→16 段、不调模型、不写断面**，直接回放上一轮的产物。
    log(`[user.said] 去重命中（${claim.where}）：messageId=${messageId} 已处理过 ⇒ 本轮不再跑；回放上一轮产物${claim.previous === null ? '（盘上无条目 ⇒ 只回 duplicate 标记）' : ''}`);
    const previous = claim.previous === null ? null : (claim.previous.data as unknown as TurnBundleData);
    return {
      note: '**对话一轮**（去重：同一 messageId 只处理一次）',
      duplicate: true,
      messageId,
      who: { ...who },
      messageIdSource: message.source,
      // 盘上有据 ⇒ 客户端重发拿回**同一句**回答（幂等）；进程内台账拦住但盘上还没落 ⇒ 这次没有产物，如实给 `null`。
      response: previous === null ? null : previous.reply.text,
      // 〔R99〕连发：重发回放同一批条数（旧缓存没有这一格 ⇒ 按同一规则从原文拆，绝不另造一条）。
      messages: previous === null ? [] : replayMessagesOf(previous),
      pacing: loadChatPacing(),
      pendingEvents: previous === null ? [] : previous.pendingEvents,
      pendingEventsNote: previous === null ? '本次是重复投递，上一轮产物尚未落盘 ⇒ 没有可回放的内容' : previous.pendingEventsNote,
      replySource: previous === null ? null : previous.replySource,
      readings: previous === null ? null : previous.readings,
      signal: { event: 'user.said', signal: null, seq: null, path: `dedupe:${claim.where}`, messageId, who: { ...who }, steps: [] },
    };
  }
  // ── 〔R78〕**写入侧的抓**：`/turn` 处理开头 refresh-if-stale（在跑任何一段之前，也在世界行取数之前） ──
  // 为什么在这里而不是在取数口里：R77 定死了「取数口只读盘、不触网」；抓归写入侧，且**只有这一处**。
  // 永不抛（网络／配置问题只进 `readings.wxRefresh` 与一行 gap）；
  // 〔R80〕**两个 TTL 分开**（天气 `weatherTtlSeconds`／定位 `locationTtlSeconds`，都只来自 `app/data/wx-refresh.json`）：
  //   一次 `/turn` 可能只刷天气（不动 IP），也可能两个都刷；城市变⇒发一条 `{kind:'location-changed',…}` 事件。
  // 事件走**既有事件入口**：这里传进去的 `log`（＝`config.log ?? defaultSignalLog`，与 `createSignalBridge` 同一条流）。
  // 重复投递（上面那一支）**不抓**：回放上一轮产物，不因重发打外网。
  const wxRefresh: WxRefreshReading = await refreshWxAtTurnStart({
    clock: config.clock,
    cacheRoot,
    statePath: config.statePath,
    ...(config.weatherSync === undefined ? {} : { weatherSync: config.weatherSync }),
    ...(config.wxRefresh === undefined ? {} : { wxRefresh: config.wxRefresh }),
    log,
  });
  log(`[turn-timing] wx=${String(Date.now() - turnStartedAt)}ms（fetches=${String(wxRefresh.fetches.total)}）`);
  // ── `C1`：**只走统一装配**（`user.said` 入队 → `pump()` → 模块 `turn` 处理 → 交 patch 落片区） ──
  // `T3`：领到的 id 是**在跑之前**占住的（占住才挡得住并发重发）；这一轮**没跑成**（抛）⇒ 把 id **退回**，
  //   否则客户端拿同一个 id 重试会被当成「已处理」而永远拿回 `response:null`——「防重发」不该吃掉「重试」。
  try {
    // 〔量速·可见〕这一轮开跑（页面据此显示「她在想」）
    markTurnPhase('thinking', config.clock.now().epochSeconds);
    // 〔量速〕一轮的耗时拆在哪里：起跑 / 桥跑完（含全部段落与模型调用）/ 落盘完，各打一行读数。
    const timingStart = Date.now();
    const weekStartDay = weekStartDayOf();
    const bridge = createSignalBridge({ clock: config.clock, ...(weekStartDay === undefined ? {} : { weekStartDay }),
      log,
      cacheRoot,
      // 〔H62〕保险库的钥来自**建档那一步**写的初始化件（`PRODUCT_VAULT_DIR/vault-init.log`）⇒
      // 这条桥**不再传状态文件路径**（改前把 `config.statePath` 透传给保险库当种子来源，H62 起整格已删）。
      // 世界消息的出话体：与这一轮**同一个实现**（`runTurnRound`），只是那句话由世界说。
      dialogue: worldDialogueComposeOf(config),
      // 入口自己的模块 `turn`：作为 `createWiredMain` 的 `triggers.extra` 登记（不再另起一份分派表）。
      module: {
        id: TURN_PARTITION,
        on: [signalForEvent('user.said')],
        // 〔量速〕只认「这一次请求」的那条信号：承载信号 `turn.open` 上还挂着心跳／自主行动，
        // 不筛就会一条消息算两三遍（实测一轮 25s 里约 18s 是重复计算）。
        matches: (signal) => signal.payload['messageId'] === messageId,
        run: async ({ now }) => {
          // 〔量速〕这一格只包「算这一轮」的那一段（1→16 段 ＋ 出话），不含泵的其它模块。
          const roundStart = Date.now();
          const round = await runTurnRound(config, { sentence, deadlineEpochSeconds, body, roundAt: now, fromTeacher });
          log(`[turn-timing] roundTrip=${String(Date.now() - roundStart)}ms`);
          return roundTripData({
            // `T3`：这条消息的**身份**（id＋谁说的）随产物一起落片区 ⇒ 换一个进程也认得出「这条已经处理过」。
            messageId,
            who: { ...who },
            messageIdSource: message.source,
            // 〔R110·B-37〕`now`＝main 的 `handle({now})`，即本轮 `roundAt`（#67）——原样转给沉淀腿当「现在」。
            ...round,
          });
        },
      },
      // 〔turn.post〕**整理那一拍**：同一条桥上再登记一个模块（不是第二张分派表）。
      // 〔creed.post〕**信念链那一拍**：同一个登记处再挂一个模块（整理只置标记，信念链自己跑——
      //   每拍最多 1 个桩，见 `creedTick`；不是第二张分派表、不是第二套调度）。
      modules: [turnPostModuleSpec(config), creedPostModuleSpec(config)],
    });
    // `T3`：信号载荷里**必须**带 `who` 与 `messageId`（`userSaidPayload` 是唯一写法）。
    const run = await bridge.run({ event: 'user.said', payload: userSaidPayload({ sentence, deadlineEpochSeconds, messageId, messageIdSource: message.source }) });
    log(`[turn-timing] bridge=${String(Date.now() - timingStart)}ms`);
    // 旧路已删：装配没产出＝这一轮没跑成（当场抛，带泵的原始错误；不静默回退第二条路）。
    if (run.data === null) throw new Error(`统一装配没产出本轮产物（${run.error ?? `片区 ${TURN_PARTITION} 无条目`}）`);
    const bundle = bundleOfThisTurn(run.data, messageId);
    // 〔turn.post · 双泵 v2〕**整理交给后台**：出话之后立刻把它入**后台队列**并 `setImmediate` 起后台泵
    // （`startBackgroundPostTurn`：**不 await**）⇒ 本轮的 `total` 里不再有整理。
    // v1 的「存进进程内待办、等下一次 `/turn` 开跑前 await 一拍」已删：那让用户第二轮替上一轮买单。
    if (bundle.postTurn !== null) {
      startBackgroundPostTurn({
        main: bridge.main,
        plan: bundle.postTurn as unknown as Record<string, unknown>,
        roundAt: config.clock.now().epochSeconds,
        log,
        skipCreed: memoryWriteCharterEnabled(),
      });
      log(`[turn.post] 已交后台：收尾时段=${bundle.postTurn.closingDaypartKey}（本轮在 ${bundle.postTurn.nowDaypartKey}；`
        + `${String(bundle.postTurn.daypartTurns)} 轮）⇒ 后台泵 setImmediate 起跑，本轮不等待（total 里不含整理）`);
    } else {
      log('[turn.post] 本轮不在时段边界上 ⇒ 没有整理任务（整理不跑）');
    }
    // 〔DECISIONS #81〕工作块已整体摘出：产品侧不再有「派活／进度单／工作日志」这条链。
    // 她要办的事走「三方交接」（她 → 档案指定的 DSH 会话 → 回话作为一条消息进她的对话），
    // 规格见 `team/spec-work-detach.md`。
    const io = bridge.main.io;
    const snapshotPath = config.snapshotPath ?? SNAPSHOT_FILE;
    // ── 〔双泵·单写者〕**前台读一次后台边界件，并进本轮唯一一次 snapshot 写** ───────────────────
    // 后台（整理那一拍）不写断面：它把 `character.lastTidyAt`／`lastTidyGap`／`affectionBase` 收进
    // `state/tidy-boundary.json` 的 `patch` 里；这里读一次并进**本轮这一份**断面对象，随下面那一次
    // `writeSnapshot` 一起落盘 ⇒ 任何时刻断面只有一个写者。
    const tidyBoundaryRead = ((): { readonly record: TidyBoundaryRecord | null; readonly error: string | null } => {
      try {
        return { record: readTidyBoundaryFile(TIDY_BOUNDARY_FILE), error: null };
      } catch (error) {
        // 边界件坏了**不阻断这一轮**（它不是本轮产物）：如实记一行，断面这一轮不并它（下次修好再并）。
        const message = error instanceof Error ? error.message : String(error);
        log(`[turn.post] 边界件读不了 ⇒ 本轮断面不并它（${message}）`);
        return { record: null, error: message };
      }
    })();
    const boundaryApplied = withTidyBoundary(bundle.snapshot, tidyBoundaryRead.record);
    // 持久层写盘（断面）：仍只在这一处、仍走同一个写口 `writeSnapshot`。
    // 〔H39·FC〕**但这一格不再自己落盘**（审计 `h39-C.md:33` 反例①：`ui-api.ts:758-759` → `core/snapshot.ts:126-127`
    // `writeFileSync/renameSync`）：断面文本交给这条桥的 `main.io.writeText('snapshot', …)`
    // ⇒ 与轮档／结算／潜意识同一套原子写（`.tmp`→`rename`→回读校验）与同一本落盘账（`io.entries()` 里看得到）。
    // 写口仍是既有的那一个函数（不新增写入口；`WRITE_ACTIONS` 仍恰 5 条）。
    markTurnPhase('saving', config.clock.now().epochSeconds);
    writeSnapshot(boundaryApplied.snapshot, snapshotPath, (path, text) => io.writeText('snapshot', path, text));
    if (tidyBoundaryRead.record !== null) {
      log(`[turn.post] 前台已并入后台边界：daypartKey=${tidyBoundaryRead.record.daypartKey === '' ? '（还没整理过）' : tidyBoundaryRead.record.daypartKey}`
        + ` 并入格=${boundaryApplied.applied.join(',') || '（无）'}（与断面同一次写）`);
    }
    // 〔双泵·单写者〕**后台边界件里的 `initParams` 补丁**（后台整理那一拍算出、但后台不自己写断面）：
    // 走它自己的写口 `writeInitParams`（与上面两条回写同一套原子写），只并边界件点到的那几格。
    const boundaryInitParams = ((): ReturnType<typeof writeInitParams> | null => {
      const initPatch = tidyBoundaryRead.record?.patch['initParams'];
      if (typeof initPatch !== 'object' || initPatch === null || Array.isArray(initPatch)) return null;
      const keys = Object.keys(initPatch);
      if (keys.length === 0) return null;
      const current = initParamsOfSnapshot(snapshotPath);
      if (current.params === null) {
        log(`[turn.post] 边界件有 initParams 补丁（${keys.join(',')}），但断面没有顶层 initParams 块 ⇒ 不落盘（不建第二份存储）：${current.reason ?? '原因未知'}`);
        return null;
      }
      // 只并边界件给的格（`affectionBase`／`axisValues`）；其余键原样抄回。
      const merged = { ...current.params, ...(initPatch as Record<string, unknown>) } as unknown as typeof current.params;
      const written = writeInitParams(snapshotPath, merged);
      log(`[turn.post] 前台已并入后台 initParams 补丁：${keys.join(',')}（verified=${String(written.verified)}）`);
      return written;
    })();
    // 〔R68〕**底色回写落盘**（紧接断面落盘之后、同一轮）：只在成长这一轮发生（`initParamsBase !== null`）。
    //   写的是**既有**顶层 `initParams.affectionBase`（`writeInitParams`：原子写＋写后逐位回读）；
    //   抖动轮 ⇒ 这一格是 `null` ⇒ 一个字不写（R62 的基线禁写原样保留）。
    const baseWriteback = bundle.initParamsBase === null
      ? null
      : writeBaseBack(snapshotPath, bundle.initParamsBase);
    // 〔R109〕**13 轴回写落盘**（同一条持久层、同一轮）：只在升核／换核那一轮发生（`initParamsAxes !== null`）。
    //   写 `initParams.axisValues`（当前值）；**初始值 `axes` 一个字不动**。
    //   抖动轮 ⇒ 这一格是 `null` ⇒ 一个字不写，并在下面按值核一遍「13 轴一格没动」（负控制会真红）。
    const axisBefore = axisValuesOfSnapshot(snapshotPath);
    const axesWriteback = bundle.initParamsAxes === null
      ? null
      : writeAxesBack(snapshotPath, bundle.initParamsAxes);
    if (bundle.initParamsAxes === null) {
      assertAxesUnchanged(
        axisBefore ?? {},
        axisValuesOfSnapshot(snapshotPath) ?? {},
        '回合末写盘后（抖动轮：13 轴当前值一格不许变）',
      );
    }
    const toolRun = runTextToolBlocksOf(config, log, bundle);

    return await turnResponseOf({ config, log, bundle, toolRun, turnStartedAt, messageId, who, message, run, fromTeacher, sentence, wxRefresh, baseWriteback, axesWriteback, boundaryApplied, tidyBoundaryRead, boundaryInitParams });
  } catch (error) {
    MESSAGE_LEDGER.release(messageId);
    log(`[user.said] 本轮没跑成（${error instanceof Error ? error.message : String(error)}）⇒ 退回 id ${messageId}（同一 id 可重试）`);
    throw error;
  } finally {
    // 〔量速·可见〕无论成没成，这一轮都结束了（页面据此把「她在想」那行收掉）
    markTurnPhase('idle', config.clock.now().epochSeconds);
  }
}
