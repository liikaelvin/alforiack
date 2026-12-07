/**
 * adapters/absence-day-wire.ts —— **零事件日扫描**（〔TASK-ABSENCE-DAY-COLLAPSE〕装配侧）
 *
 * ## 分工
 * - 判定与合并是纯函数（`core/absence/day.ts`、`core/absence/gap.ts`）；
 * - 本件只做三件事：**读事件时刻**、**读已覆盖的缺勤区间**、**走既有写口追加合并记录**。
 *
 * ## 事件集合（D1，钉死）
 * 一个时刻算「事件」当且仅当它来自下面任一处：
 * 1. `/turn`：`app/runtime/turns/<n>.json` 的 `input.atEpochSeconds`（每轮一条）；
 * 2. 聊天记录：`app/runtime/chat-log.json` 每行的 `at`（他说的／她说的／交接回话）；
 * 3. 记忆写：`app/runtime/memory.json:entries[]` 的 `when`（日记写入算事件；**缺勤记录本身不算**）。
 * **不算事件**：心跳、定时器、后台整理、自主说话（后者已于 2026-12-07 停用；若将来恢复，它的
 * 那一轮同样会落 `turns/` ⇒ 自动算事件）。
 *
 * ## 日边界
 * 复用既有 `core/refresh.ts:dayKeyAt/dayStartOf` ＋ 数据件 `refresh-config.json:dayCut`
 * （offsetHours 8／splitHour 4）——不另发明日切点。今天（`now` 所在日）**不判**（还没过完）。
 *
 * ## 写口
 * 走既有动作留痕写口：`memory.json:entries[]`（`kind:'action'`，与「写了日记。」同一支 `writeMemoryEntries`）。
 * 该存储**不在** `topic-store` 的哈希链上 ⇒ 只追加、不改旧块；`check-memory-chain` 不受影响（B1/B2 选型见报告）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { dayKeyAt, dayStartOf } from '../core/refresh.js';
import type { DayCut } from '../core/scheduler.js';
import { collapseAbsentDays, type AbsentDay, type AbsenceSpan } from '../core/absence/day.js';
import { absenceSpanIdOf } from '../core/absence/day.js';
import { ABSENCE_DAY_TEXT } from '../core/absence/gap.js';
import { listTurnFiles } from '../core/trace-store.js';
import { CHAT_LOG_FILE, readChatLines } from './chat-log-wire.js';
import { readMemoryLibrary, writeMemoryEntries } from './memory-store.js';
import { ABSENCE_MEMORY_FILE, ABSENCE_TURNS_DIR } from './absence-wire.js';

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 扫描配置（全部有产品缺省；测试可换落点）。 */
export interface AbsenceScanConfig {
  readonly turnsDir?: string;
  readonly chatLogFile?: string;
  readonly memoryFile?: string;
  /** 日切点（数据件 `refresh-config.json:dayCut`；缺省读它）。 */
  readonly cut?: DayCut;
}

/** 一次扫描的读数（机读；写不进去只进 gaps，不抛穿这一拍）。 */
export interface AbsenceScanReading {
  readonly from: string;
  readonly to: string;
  /** 判过的整天数（不含今天）。 */
  readonly judged: number;
  /** 其中零事件的天数。 */
  readonly absentDays: number;
  /** 合并后写出的记录（含已存在 ⇒ `landed:'exists'`）。 */
  readonly spans: readonly { readonly id: string; readonly from: string; readonly to: string; readonly days: number; readonly landed: 'added' | 'exists' }[];
  readonly gaps: readonly string[];
}

/** 读事件时刻（三处来源；读不到只记 gap，不猜）。 */
export function readActivityTimes(config: AbsenceScanConfig = {}): { readonly times: readonly number[]; readonly gaps: readonly string[] } {
  const times: number[] = [];
  const gaps: string[] = [];
  /* ① 轮档 */
  for (const file of listTurnFiles(config.turnsDir ?? ABSENCE_TURNS_DIR)) {
    try {
      const raw = JSON.parse(readFileSync(file.path, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
      const at = isObj(raw) && isObj(raw['input']) ? raw['input']['atEpochSeconds'] : undefined;
      if (typeof at === 'number' && Number.isFinite(at)) times.push(at);
      else gaps.push(`${file.path}：input.atEpochSeconds 不是有限数 ⇒ 这一轮不算事件`);
    } catch (error) {
      gaps.push(`${file.path}：读不出来（${error instanceof Error ? error.message : String(error)}）⇒ 这一轮不算事件`);
    }
  }
  /* ② 聊天记录 */
  const chat = readChatLines({ file: config.chatLogFile ?? CHAT_LOG_FILE });
  for (const line of chat.lines) times.push(line.at);
  for (const gap of chat.gaps) gaps.push(`chat-log：${gap}`);
  /* ③ 记忆写（日记／动作；缺勤记录本身不算） */
  const library = readMemoryLibrary(config.memoryFile ?? ABSENCE_MEMORY_FILE);
  if (library === null) gaps.push('缺记忆库文件（本轮只按轮档与聊天记录判事件）');
  else {
    for (const entry of library.entries) {
      const bag = entry as unknown as Record<string, unknown>;
      /* 缺勤标记不算事件：① 本件的合并记录（kind:action）；② 日记链的「空白日」条目
       * （`state:'空白日'`／`what` 以「（空白日」开头——那是系统自己记的「这天没材料」，不是活动）。 */
      if (bag['kind'] === 'action' && bag['text'] === ABSENCE_DAY_TEXT) continue;
      if (bag['state'] === '空白日' || String(bag['what'] ?? '').startsWith('（空白日')) continue;
      const when = bag['when'];
      if (typeof when === 'number' && Number.isFinite(when)) times.push(when);
    }
  }
  return { times, gaps };
}

/** 已覆盖的缺勤区间（`[start, end)`，epoch 秒）：来自既有缺勤记录（含旧逐天形）。 */
export function readAbsenceCoverage(config: AbsenceScanConfig = {}): readonly { readonly start: number; readonly end: number }[] {
  const library = readMemoryLibrary(config.memoryFile ?? ABSENCE_MEMORY_FILE);
  if (library === null) return [];
  const ranges: { start: number; end: number }[] = [];
  for (const entry of library.entries) {
    const bag = entry as unknown as Record<string, unknown>;
    if (bag['kind'] !== 'action' || bag['text'] !== ABSENCE_DAY_TEXT) continue;
    const when = bag['when'];
    if (typeof when !== 'number' || !Number.isFinite(when)) continue;
    const span = isObj(bag['span']) ? bag['span'] : null;
    const days = span !== null && typeof span['days'] === 'number' && Number.isInteger(span['days']) && span['days'] > 0 ? span['days'] : 1;
    ranges.push({ start: when, end: when + days * 86_400 });
  }
  return ranges;
}

/** 写一条合并记录（走既有 `writeMemoryEntries`；幂等：同 id 已在 ⇒ `exists`，不改盘）。 */
export function appendAbsenceSpan(span: AbsenceSpan, memoryFile?: string): { readonly id: string; readonly landed: 'added' | 'exists' } {
  const path = memoryFile ?? ABSENCE_MEMORY_FILE;
  const before = readMemoryLibrary(path);
  const exists = before?.entries.some((entry) => (entry as unknown as Record<string, unknown>)['id'] === span.id) ?? false;
  if (exists) return { id: span.id, landed: 'exists' };
  const record = {
    id: span.id, kind: 'action', text: span.text, when: span.fromAt, origin: 'world',
    span: { from: span.from, to: span.to, days: span.days },
  };
  writeMemoryEntries(path, [record as unknown as Parameters<typeof writeMemoryEntries>[1][number]], span.fromAt);
  const landed = readMemoryLibrary(path)?.entries.some((entry) => (entry as unknown as Record<string, unknown>)['id'] === span.id) ?? false;
  if (!landed) throw new Error(`[absence-day] 合并记录写后回读不到（${path}｜${span.id}）：不静默当写成了`);
  return { id: span.id, landed: 'added' };
}

/** 缺省日切点（数据件 `app/data/refresh-config.json:dayCut`；缺／坏 ⇒ 抛，不猜）。 */
export function dayCutFromFile(file = 'app/data/refresh-config.json'): DayCut {
  if (!existsSync(file)) throw new Error(`[absence-day] 缺日切点数据件：${file}`);
  const raw = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')) as unknown;
  const cut = isObj(raw) ? raw['dayCut'] : undefined;
  if (!isObj(cut)) throw new Error(`[absence-day] ${file} 缺 dayCut（不猜日切点）`);
  const offsetHours = cut['offsetHours'];
  const splitHour = cut['splitHour'];
  if (typeof offsetHours !== 'number' || !Number.isFinite(offsetHours)) throw new Error('[absence-day] dayCut.offsetHours 不是有限数');
  if (typeof splitHour !== 'number' || !Number.isFinite(splitHour)) throw new Error('[absence-day] dayCut.splitHour 不是有限数');
  return { offsetHours, splitHour };
}

/**
 * **扫描并补齐缺勤记录**（幂等：已覆盖的日跳过；同一段重算同 id）。
 * 判定窗口＝[最早事件日 + 1, 昨天]（首日不判：角色/软件可能尚未开始；今天不判：还没过完）。
 */
export function scanAbsenceDays(input: { readonly now: number; readonly config?: AbsenceScanConfig } = { now: Math.floor(Date.now() / 1000) }): AbsenceScanReading {
  const config = input.config ?? {};
  const cut = config.cut ?? dayCutFromFile();
  const activity = readActivityTimes(config);
  const times = activity.times;
  const gaps: string[] = [...activity.gaps];
  const now = input.now;
  if (!Number.isFinite(now)) throw new Error(`[absence-day] now 必须是有限数（收到 ${String(now)}）`);
  const todayKey = dayKeyAt(now, cut);
  const todayStart = dayStartOf(todayKey, cut);
  const fromAt = todayStart;
  const empty = (to: string): AbsenceScanReading => ({ from: dayKeyAt(fromAt, cut), to, judged: 0, absentDays: 0, spans: [], gaps });

  if (times.length === 0) return empty(todayKey);
  const eventDays = new Set(times.map((at) => dayKeyAt(at, cut)));
  const earliest = Math.min(...times.map((at) => dayStartOf(dayKeyAt(at, cut), cut)));
  const daySeconds = 86_400;
  const coverage = readAbsenceCoverage(config);
  const isCovered = (start: number): boolean => coverage.some((range) => start >= range.start && start < range.end);

  const absent: AbsentDay[] = [];
  let judged = 0;
  for (let start = earliest + daySeconds; start < todayStart; start += daySeconds) {
    const key = dayKeyAt(start, cut);
    judged += 1;
    if (eventDays.has(key)) continue;
    if (isCovered(start)) continue;
    absent.push({ dayKey: key, start });
  }
  const spans = collapseAbsentDays({ days: absent, daySeconds });
  const written: { id: string; from: string; to: string; days: number; landed: 'added' | 'exists' }[] = [];
  for (const span of spans) {
    try {
      const receipt = appendAbsenceSpan(span, config.memoryFile);
      written.push({ id: receipt.id, from: span.from, to: span.to, days: span.days, landed: receipt.landed });
    } catch (error) {
      gaps.push(`合并记录 ${absenceSpanIdOf(span.fromAt, span.days)} 没写成：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  return {
    from: dayKeyAt(earliest + daySeconds, cut),
    to: dayKeyAt(todayStart - daySeconds, cut),
    judged,
    absentDays: absent.length,
    spans: written,
    gaps,
  };
}
