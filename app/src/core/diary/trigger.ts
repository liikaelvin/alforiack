/**
 * core/diary/trigger.ts —— **日记的触发与登记**（F2 ＋ D1）
 *
 * ## 为什么要这一件（改前的事实，不是自证）
 * - 产品里 `writeDiary`（`core/memory/diary-write.ts`）**零调用方**；`core/main.ts` 的 `STUB_MODULES`
 *   给 `diary` 挂的是 `s13.diary` 的空桩，`app.open` 上**没有任何日记登记**
 *   ⇒ 开门这一轮既不会补写、也不会留下「今天到底写没写」的痕迹。
 * - 本件把两件事立起来，且**两件事分开**：
 *   1. **触发**：`日切欠账 + 空闲（idle ≥ 3 分钟）` 才补写；**没有欠账就不写**（不硬凑）；
 *   2. **登记**：**每次 `app.open` 都往台账落一条 `kind=diary`** —— 写了＝`outcome:'ok'`，
 *      没写＝`outcome:'skipped'` 并带 `reason`（无欠账／空闲未到／写入体未注入／补写失败都写进 `reason`）。
 *
 * ## 口径来源（逐条点明，均非我方自定）
 * - **空闲门槛 180 秒**：简报「空闲（`idle ≥ 3 分钟`）补写」⇒ `DIARY_IDLE_LIMIT_SECONDS`（`./trigger-ledger.ts`）；
 * - **日切**：`dayKey()` 既有实现（`./library.ts`，墙上切点由调用方声明）；本件从
 *   `app/data/refresh-config.json` 的 `dayCut`（`offsetHours`／`splitHour`，`parseRefreshConfig` 严格读）
 *   取口径，**不写默认值**；注入 `dayCut` 则用注入的；
 * - **「一次补一天」**：与既有 `trigger24h()`（`./library.ts`：一个 24h 边界写一天）**同形**，
 *   故一次补写只补**最近一个欠账日**，其余欠账逐条进 `gaps`；**本件不新设批量上限**。
 * - **不写盘**：正文文件的写出由**入口注入的写入体**（`writeDiary` 端口）做；本件只判、只登记
 *   （模块不许自己写盘，同 `core/main.ts` 的模块契约）。
 *
 * ## 台账（登记落点）
 * 缓存片区 `diary`（`app/runtime/cache/diary.json`），`data.records[]` 每条＝一条登记行，
 * `data.lastActivityAt`＝最后一次「有人在」的时刻。片区只由本件写（一个片区一个写手）。
 *
 * ## D1 追加（2026-10-25）：**空闲补写**与**记忆锚点**（旧段一字未删）
 * 改前的两个真缺口（读数见 `app/reports/d1-diary-trigger.md`）：
 * 1. **只有 `app.open` 一个触发点** ⇒ 「页面开着、一直不说话」这种情形**永远等不到判定**（没有第二次 `app.open`）；
 *    简报要求「页面开着＋连续 ≥3 分钟没说话 ⇒ 补写」。改后多听两路：
 *    - `s14.time`（产品入口 `GET /tick` 折到的承载信号，见 `app/src/adapters/ui-api-wired.ts:EVENT_SIGNALS`）——
 *      **每一拍按持久化的 `lastActivityAt` 重判一次**；
 *    - `user.said`（触发器名，`core/main.ts:TRIGGER_CARRIER` 折到 `turn.open`）——**只做一件事：把 `lastActivityAt` 刷成此刻**。
 * 2. **「欠账」只认本片区台账 ⇒ 台账为空时「昨天有记忆却没日记」判不出来**。改后默认从记忆库文件读
 *    `memoryDates`（有记忆的日子）与 `writtenDates`（已写过日记的日子）——读出与判据分居两件：
 *    `./trigger-memory.ts`（读出）＋ `./trigger-ledger.ts:diaryDecision`（判据）。
 *
 * ## D1 的记录口径（团队构造，逐条给理由，不含数值）
 * - **`app.open` 一拍照旧落一条记录**（写没写都落，`ok`／`skipped`＋`reason`）——「开门这一轮到底写没写」的台账；
 * - **`s14.time`（空闲复查）只在真有动作时落记录**：判出不欠账／空闲未到 ⇒ **不写台账**（每拍一行会让台账无界增长，
 *   而「无欠账只落 `skipped`」这条断言由 `app.open` 一拍承担）；真去补写（`ok` 或失败）才落一行；
 * - **同一结论不重复记**：空闲复查算出与上一条 `skipped` 同一原错／同一原因文本（同一天）⇒ 不再追加一行；
 * - **一次只补一天怎么保证**：每一拍都把 `lastActivityAt` 记成**此刻** ⇒ 补完一天后空闲归零，
 *   下一天要等新的 ≥3 分钟空闲窗（否则每拍一天，会把整段欠账在几秒内刷完）。
 *
 * ## 已载的短板（照实登记，不写成「已解决」）
 * - 缓存条目按龄过期（`core/cache/disk-port.ts` 的 `CACHE_MAX_AGE_SECONDS`＝7 天）：台账会被清掉。
 *   **D1 后**「有记忆／已写日记」改由记忆库文件提供，但 `lastActivityAt` **仍只活在台账里**
 *   （台账被清 ⇒ 空闲判不出，只能重新开门起算）。
 * - **正文写入体仍由入口注入**：产品入口 `app/src/adapters/ui-api-wired.ts` 目前传 `diary: {}`（未注入写入体）
 *   ⇒ 产品轮次里欠账只落 `skipped`＋reason「未注入日记写入体」。该文件不在 D1 写域内，**照实登记，不在此处改**。
 */
import { readFileSync } from 'node:fs';
import type { HandlerContext, HandlerOutput, TriggerModuleSpec } from '../main.js';
import { REFRESH_CONFIG_FILE, parseRefreshConfig } from '../refresh-config.js';
import {
  DIARY_IDLE_LIMIT_SECONDS,
  diaryDecision,
  diaryRecordOf,
  earlierGapsOf,
  readDiarySlice,
  type DiaryDayCut,
  type DiaryDecision,
  type DiaryLedger,
  type DiaryRecord,
  type DiarySlice,
} from './trigger-ledger.js';
import { DIARY_MEMORY_FILE, scanMemoryFile } from './trigger-memory.js';

/** 模块 id ＝ 它的缓存片区名（`patch.owner` 必须是它）。 */
export const DIARY_TRIGGER_MODULE_ID = 'diary';
/** 说话＝活动（`user.said` 是触发器名，`core/main.ts:TRIGGER_CARRIER` 折到 `turn.open`）。 */
export const DIARY_ACTIVITY_SIGNAL = 'user.said';
/** 空闲复查的承载信号：产品入口 `GET /tick` 折到这里（`adapters/ui-api-wired.ts:EVENT_SIGNALS`）。 */
export const DIARY_IDLE_SIGNAL = 's14.time';
/**
 * 本件监听的名字（触发器名或承载信号 id；登记时由 `core/main.ts` 折到承载信号）：
 * `app.open`（开门判一次）／`user.said`（说话刷新活动时刻）／`s14.time`（页面开着时每拍复查空闲）。
 */
export const DIARY_TRIGGER_SIGNALS: readonly string[] = ['app.open', DIARY_ACTIVITY_SIGNAL, DIARY_IDLE_SIGNAL];

/** 写入体：把某一日的日记真写出去（正文生成与落盘归它；本件不产正文、不写盘）。 */
export type DiaryWritePort = (input: {
  readonly date: string;
  readonly now: number;
}) => Promise<{ readonly path: string }> | { readonly path: string };

/** 注入项（都可缺省；缺省值都不发明数值，缺的按「判不出／写不了」如实登记）。 */
export interface DiaryTriggerOptions {
  /** 日切口径；省略 ⇒ 读 `app/data/refresh-config.json` 的 `dayCut`（`parseRefreshConfig` 严格读）。 */
  readonly dayCut?: DiaryDayCut | null;
  /** 正文写入体；省略 ⇒ 欠账也写不了（`skipped`＋reason 点名缺它，不假装写了）。 */
  readonly writeDiary?: DiaryWritePort | null;
  /** 空闲门槛（秒）；省略 ⇒ `DIARY_IDLE_LIMIT_SECONDS`（简报 180）。 */
  readonly idleLimitSeconds?: number;
  /** 已写日期的额外来源（持久记忆里 `kind='diary'` 的日期）；省略 ⇒ 读记忆库文件（`memoryFile`）。 */
  readonly writtenDates?: (() => readonly string[]) | null;
  /** **D1**：「有记忆」的日期来源；省略 ⇒ 读记忆库文件（`memoryFile`）。给 `null` ⇒ 不认记忆（只按台账判）。 */
  readonly memoryDates?: (() => readonly string[]) | null;
  /** 记忆库文件路径（省略 ⇒ `DIARY_MEMORY_FILE`；只在上面两个来源没注入时用）。 */
  readonly memoryFile?: string;
  /** 配置文件路径（只在没注入 `dayCut` 时用；省略 ⇒ `REFRESH_CONFIG_FILE`）。 */
  readonly configFile?: string;
}

/** 读配置文件里的 `dayCut`（严格读；读不了／缺字段 ⇒ 抛，不补默认值）。 */
export function loadDayCut(file: string = REFRESH_CONFIG_FILE): DiaryDayCut {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, ''));
  } catch (error) {
    throw new Error(`日切口径读不了（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  const { dayCut } = parseRefreshConfig(parsed).numbers;
  return { offsetHours: dayCut.offsetHours, splitHour: dayCut.splitHour };
}

/** 该条信号的触发名（`payload.event` 优先，其次 `trace.trigger`；都没有 ⇒ `null`）。 */
function triggerNameOf(context: HandlerContext): string | null {
  const event = context.signal.payload['event'];
  if (typeof event === 'string') return event;
  const trigger = context.signal.trace.trigger;
  return typeof trigger === 'string' ? trigger : null;
}

/** 这一拍是哪一类（`open`＝开门判一次／`activity`＝说话刷新活动时刻／`idle`＝页面开着的一拍复查）。 */
export type DiaryEventKind = 'open' | 'activity' | 'idle';

/**
 * 信号 → 本件的事件类别：
 * - `payload.event === 'app.open'`（或 `trace.trigger === 'app.open'` 且无 `payload.event`）⇒ `open`；
 * - `payload.event === 'user.said'` ⇒ `activity`（**只刷活动时刻，不判欠账**）；
 * - 承载信号是 `s14.time`（`GET /tick`）⇒ `idle`（页面开着 ⇒ 每拍复查空闲）；
 * - 其余（`agent.said` 等折到 `turn.open` 的名字）⇒ `null`（不归本件，静默返回空 patch）。
 */
export function diaryEventOf(context: HandlerContext): DiaryEventKind | null {
  const name = triggerNameOf(context);
  if (name === 'app.open') return 'open';
  if (name === DIARY_ACTIVITY_SIGNAL) return 'activity';
  if (context.signal.id === DIARY_IDLE_SIGNAL) return 'idle';
  return null;
}

/** 上次活动时刻：优先宿主给的 `prevLastSeenAt`／`lastSeenAt`，其次台账记的 `lastActivityAt`，最后台账上一行登记的钟；都没有 ⇒ `null`。 */
function lastActivityOf(payload: Readonly<Record<string, unknown>>, slice: DiarySlice): number | null {
  for (const key of ['prevLastSeenAt', 'lastSeenAt'] as const) {
    const value = payload[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  if (slice.lastActivityAt !== null) return slice.lastActivityAt;
  const previous = slice.ledger.records[slice.ledger.records.length - 1];
  return previous === undefined ? null : previous.atEpochSeconds;
}

/**
 * 同一条结论已经记过 ⇒ 不再追加（只对空闲复查用；结论一变照记）。
 * 判据＝上一条也是 `skipped`、同一天，且（原错相同 **或** 原因文本逐字相同）——不比 reason 全文，
 * 因为 reason 里带「空闲 N 秒」（每拍都在变），只比不变的那部分。
 */
function sameSkipAsLast(slice: DiarySlice, record: DiaryRecord): boolean {
  const last = slice.ledger.records[slice.ledger.records.length - 1];
  if (last === undefined || last.outcome !== 'skipped' || record.outcome !== 'skipped') return false;
  if (last.date !== record.date) return false;
  if (last.error !== undefined && record.error !== undefined && last.error === record.error) return true;
  return last.reason === record.reason;
}

/** 记忆锚点：注入的优先；否则读记忆库文件（台账过期不丢「有记忆／已写日记」两件事）。 */
function memoryAnchorOf(options: DiaryTriggerOptions, dayCut: DiaryDayCut): {
  readonly memoryDates: readonly string[];
  readonly writtenDates: readonly string[];
  readonly note: string;
} {
  if (options.memoryDates === null && options.writtenDates === null) {
    return { memoryDates: [], writtenDates: [], note: '；记忆锚点已显式关闭（memoryDates:null）⇒ 只按台账判' };
  }
  const needFile = options.memoryFile !== undefined || options.memoryDates === undefined || options.writtenDates === undefined;
  let memoryDates: readonly string[] = [];
  let writtenDates: readonly string[] = [];
  let note = '';
  if (needFile) {
    try {
      const scanned = scanMemoryFile(options.memoryFile ?? DIARY_MEMORY_FILE, dayCut);
      memoryDates = scanned.memoryDates;
      writtenDates = scanned.writtenDates;
    } catch (error) {
      note = `；记忆库读不了（本次只按台账判）：${error instanceof Error ? error.message : String(error)}`;
    }
  }
  if (options.memoryDates !== undefined && options.memoryDates !== null) memoryDates = options.memoryDates();
  if (options.writtenDates !== undefined && options.writtenDates !== null) writtenDates = options.writtenDates();
  return { memoryDates, writtenDates, note };
}

/**
 * 日记的触发＋登记模块：
 * - `app.open`：判欠账与空闲 → 补写 → **无论写没写都落一条 `kind=diary`**；
 * - `user.said`：**只把 `lastActivityAt` 刷成此刻**（说话＝不空闲），不落记录、不判欠账；
 * - `s14.time`（`GET /tick`，页面开着）：按持久化的 `lastActivityAt` 复查空闲；欠账＋空闲到点 ⇒ **补一天**并落一条记录，
 *   否则**静默**（不写台账）。
 */
export function createDiaryTriggerModule(options: DiaryTriggerOptions = {}): TriggerModuleSpec {
  return {
    id: DIARY_TRIGGER_MODULE_ID,
    on: [...DIARY_TRIGGER_SIGNALS],
    requires: [
      'app/data/refresh-config.json:dayCut（或注入 dayCut）',
      'payload.prevLastSeenAt（开门时的空闲判定；缺 ⇒ 用台账记的 lastActivityAt，再缺则如实说「判不出」）',
      `s14.time（GET /tick ⇒ 页面开着的空闲复查）＋ ${DIARY_ACTIVITY_SIGNAL}（说话刷新活动时刻）`,
      `${DIARY_MEMORY_FILE}（记忆锚点：哪些天有记忆／哪些天已写过日记；或注入 memoryDates／writtenDates）`,
      'writeDiary（入口注入的日记写入体；缺 ⇒ 只登记不写）',
    ],
    provides: [`cache:${DIARY_TRIGGER_MODULE_ID}.records`, 'diary/ok', 'diary/skipped'],
    async handle(context: HandlerContext): Promise<HandlerOutput> {
      const { cache, now } = context;
      const kind = diaryEventOf(context);
      if (kind === null) return { patch: [], emits: [] };

      const at = now;
      const slice = readDiarySlice(cache.read(DIARY_TRIGGER_MODULE_ID));
      const ledger = slice.ledger;
      const commit = (record: DiaryRecord | null): HandlerOutput => ({
        patch: [{
          owner: DIARY_TRIGGER_MODULE_ID,
          data: {
            records: record === null ? [...ledger.records] : [...ledger.records, record],
            lastReason: record === null ? (slice.lastReason ?? '') : record.reason,
            lastActivityAt: at,
          },
        }],
        emits: [],
      });

      // `user.said`：只刷活动时刻（页面开着、刚说过话 ⇒ 空闲从现在起算）。
      if (kind === 'activity') return commit(null);

      let dayCut: DiaryDayCut;
      try {
        dayCut = options.dayCut ?? loadDayCut(options.configFile);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const decision: DiaryDecision = {
          today: '', owedDates: [], dueDate: null, idleSeconds: null, due: false,
          reason: `日切口径读不了 ⇒ 本次判不出今天／昨天，不补写：${message}`,
        };
        return commit(diaryRecordOf({ decision, atEpochSeconds: at, writtenDates: [], files: [], error: message }));
      }

      const anchor = memoryAnchorOf(options, dayCut);
      const decision = diaryDecision({
        now: at,
        dayCut,
        ledger,
        ...(anchor.writtenDates.length === 0 ? {} : { alreadyWritten: anchor.writtenDates }),
        ...(anchor.memoryDates.length === 0 ? {} : { memoryDates: anchor.memoryDates }),
        lastActivityAt: kind === 'open' ? lastActivityOf(context.signal.payload, slice) : slice.lastActivityAt,
        ...(options.idleLimitSeconds === undefined ? {} : { idleLimitSeconds: options.idleLimitSeconds }),
      });
      const decided: DiaryDecision = anchor.note === '' ? decision : { ...decision, reason: `${decision.reason}${anchor.note}` };

      // 空闲复查（`s14.time`）：没到点／无欠账 ⇒ 静默（不写台账，免得每拍一行）。
      if (!decided.due) {
        if (kind === 'idle') return { patch: [], emits: [] };
        return commit(diaryRecordOf({ decision: decided, atEpochSeconds: at, writtenDates: [], files: [] }));
      }

      const dueDate = decided.dueDate as string;
      const gaps = earlierGapsOf(decided);
      const recordOrSilent = (record: DiaryRecord): HandlerOutput => {
        if (kind === 'idle' && sameSkipAsLast(slice, record)) return { patch: [], emits: [] };
        return commit(record);
      };

      if (options.writeDiary === undefined || options.writeDiary === null) {
        const reason = `${decided.reason}；但未注入日记写入体（writeDiary）⇒ 本次不写（不假装写了）`;
        return recordOrSilent(diaryRecordOf({
          decision: decided, atEpochSeconds: at, writtenDates: [], files: [], reason, gaps,
        }));
      }

      try {
        const result = await options.writeDiary({ date: dueDate, now: at });
        return commit(diaryRecordOf({
          decision: decided, atEpochSeconds: at, writtenDates: [dueDate], files: [result.path], gaps,
        }));
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        const reason = `${decided.reason}；补写 ${dueDate} 失败 ⇒ 本次没写成：${message}`;
        return recordOrSilent(diaryRecordOf({
          decision: decided, atEpochSeconds: at, writtenDates: [], files: [], reason, gaps, error: message,
        }));
      }
    },
  };
}

// ── 统一再导出（`diary/index.ts` 的导出面不变；判定与读出分居两件，见文件头「为什么拆」）────────────
export {
  DIARY_ENTRY_KIND,
  DIARY_IDLE_LIMIT_SECONDS,
  datesBetween,
  dayKeyMillis,
  diaryDecision,
  diaryRecordOf,
  earlierGapsOf,
  nextDay,
  previousDay,
  readDiaryLedger,
  readDiarySlice,
  writtenDatesOf,
} from './trigger-ledger.js';
export type {
  DiaryDayCut,
  DiaryDecision,
  DiaryLedger,
  DiaryRecord,
  DiarySlice,
} from './trigger-ledger.js';
export { DIARY_MEMORY_FILE, scanMemoryFile, scanMemoryRows } from './trigger-memory.js';
export type { DiaryMemoryDates } from './trigger-memory.js';
