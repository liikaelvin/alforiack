/**
 * core/scheduler.ts —— **心跳档（`beat`）与日历档（`timer`）：只产出作业调用，不产出信号**
 *
 * ## 命名口径（〔H39·FA〕两类触发器分名，`tick` 不再当时间用）
 * | 档 | 本件导出 | 语义 | 谁在驱动 |
 * |---|---|---|---|
 * | **心跳档** | `beat(input: BeatInput)` | 按心跳间隔回填 `(lastBeatAt, now]` 内到点的拍子（时间步，**不是**定时器） | `main.jobs.beat`（唯一调用方：`core/modules/due-settlement.ts:runDriver('beat')`） |
 * | **日历档** | `timer(input: TimerInput)` | 日切／周／月／生日／年节／欠账到期（**定时器语义**） | `main.jobs.timer`（同上，`runDriver('timer')`） |
 *
 * 改前（`h39-A.md` A② ②类）两个名字都叫 `tick`：函数 `tick()`／作业 `jobs.tick`／状态锚点 `lastTickAt`
 * ——「一拍」与「一次时间推进」混成一个词。改后：**`beat` 只表示心跳节拍**，`timer` 只表示日历定时；
 * `tick` 在本件零出现（残留的持久化键与外部路由名见各件注记，改它们要动写域外的跑批器／判据）。
 *
 * ## 口径（本批）
 * - **信号 vs 作业**：信号＝消息类／主动意识的入口（`core/events.ts` 的清单）；**后台作业不是信号**
 *   ——结算／压缩／日记／信条重排由 `main` 自己跑。本件**只交「该跑哪个作业」，不排任何信号**
 *   （全文没有 `signalOf`／`enqueue`／`SIGNAL_IDS`，判据脚本另有静态检查）。
 * - **钟不在此读**：`now`／`lastBeatAt` 由调用方给（同 `core/time.ts`、`core/refresh.ts` 的口径：
 *   一次事件读一次钟，本件不引 `Date.now`、不引定时器）。
 * - **值不在此定**：日历切点 `cut`（`offsetHours`／`splitHour`）、周起始 `weekStartDay`、
 *   生日／年节表、欠账表**全部由调用方注入**；本件不设默认值（缺字段／非数 ⇒ 抛，不按 0 顶，RULES §0.4）。
 * - **幂等**：每条作业带 `idempotencyKey`；`timer` 另收／另交 `SchedulerState.fired`（键 → 首次触发时刻），
 *   同一 `now` 再跑一次 ⇒ 第二次为空（自测见 `_tmp/t4/selftest-scheduler.mjs`）。
 *   **跨天的幂等键＝日期**（`diary:YYYY-MM-DD`），跨周＝周首日期、跨月＝`YYYY-MM`。
 *
 * ## 触发 → 作业 的映射（团队构造；接线时由 `main` 按此跑）
 * | 触发 | `cause` | 作业 | 幂等键 |
 * |---|---|---|---|
 * | 心跳档到点 | `heartbeat` | `settle`（结算：区间回放） | `beat:<边界 epoch 秒>` |
 * | 跨天 | `day-rollover` | `diary`（写当日日记） | `diary:<YYYY-MM-DD>` |
 * | 跨周 | `week-rollover` | `compress`（压缩） | `compress:<周首 YYYY-MM-DD>` |
 * | 跨月 | `month-rollover` | `creed-rearrange`（信条重排） | `creed-rearrange:<YYYY-MM>` |
 * | 生日 | `birthday` | `settle`（区间回放里认这条时点） | `birthday:<名>:<YYYY>` |
 * | 年节 | `festival` | `settle` | `festival:<名>:<YYYY>` |
 * | 欠账到期 | `debt-due` | `settle` | `debt:<id>` |
 *
 * ⚠️ 生日／年节／欠账到期**没有单独造第五个作业**：它们是「区间内本应发生的事件」，恰好是
 * `core/refresh.ts:settle` 的回放对象（`team/spec-refresh.md` §2）；`cause` 字段把「是哪一类时点」
 * 如实带给 `main`，不在这里展开业务。**待接线确认**：`day-rollover` 的 `diary` 作业与结算回放出的
 * `day_rollover` 事件都会碰日记——写侧必须按日期幂等（`diary:<日期>` 为准），不得写两次。
 *
 * ## 数量上限
 * 简报未给「一次补多少天」的依据 ⇒ 本件**不设上限**（跨 400 天就出 400 条跨天作业，逐日一条）；
 * 需要上限时请由数据件给值、由调用方传入，本件不发明阈值。
 */
import { ONE_DAY_SECONDS } from './memory/cross-day.js';
import { dayKeyAt, dayStartOf, type RefreshConfig } from './refresh.js';
import { stepHeartbeat, type HeartbeatConfig, type HeartbeatResult, type HeartbeatState } from './heartbeat.js';

/** 日历切点：与 `core/refresh.ts` 的 `RefreshConfig['dayCut']` **同一形状**（不另立一份口径）。 */
export type DayCut = RefreshConfig['dayCut'];

/** 后台作业清单（`main` 自己跑的四件；见文件头映射表）。 */
export const JOB_IDS = ['settle', 'compress', 'diary', 'creed-rearrange'] as const;
export type JobId = (typeof JOB_IDS)[number];

/** 触发原因（留档＋决定 `main` 把它当哪一类时点看；不改作业本身）。 */
export const JOB_CAUSES = ['heartbeat', 'day-rollover', 'week-rollover', 'month-rollover', 'birthday', 'festival', 'debt-due'] as const;
export type JobCause = (typeof JOB_CAUSES)[number];

/** 触发 → 作业 的唯一映射（表在文件头；这里落成常量，`main` 不用再手抄一份）。 */
export const JOB_OF_CAUSE: Readonly<Record<JobCause, JobId>> = {
  heartbeat: 'settle',
  'day-rollover': 'diary',
  'week-rollover': 'compress',
  'month-rollover': 'creed-rearrange',
  birthday: 'settle',
  festival: 'settle',
  'debt-due': 'settle',
};

/** 一条**作业调用**（不是信号）：跑哪个作业、拿什么去重、本该在何时发生、因何而来。 */
export interface JobCall {
  readonly job: JobId;
  /** 幂等键：同一事件再算一次必得同一键（跨天＝日期），写入 `SchedulerState.fired` 后不再重复出。 */
  readonly idempotencyKey: string;
  /** 该事件的**真实时刻**（epoch 秒；不是「现在」——补出来的作业保留原时点，同 spec-refresh §2）。 */
  readonly dueAt: number;
  readonly cause: JobCause;
  /** 人读留档（带键与时刻，便于对账；不参与判定）。 */
  readonly detail: string;
}

/** 定时器的持久状态：已触发的幂等键 → 首次触发时刻（epoch 秒）。由调用方落盘／回灌。 */
export interface SchedulerState {
  readonly fired: Readonly<Record<string, number>>;
}

/** 空状态（没跑过任何定时）。 */
export const EMPTY_SCHEDULER_STATE: SchedulerState = { fired: {} };

/** 每年固定日期（生日／年节）：`month` 1–12、`day` 1–31（日历事实，不是可调参数）。 */
export interface AnnualDate {
  readonly name: string;
  readonly month: number;
  readonly day: number;
}

/** 生日表＋年节表（**必须由调用方给**，本件没有内置节日；空数组＝确实没有）。 */
export interface CalendarDates {
  readonly birthdays: readonly AnnualDate[];
  readonly festivals: readonly AnnualDate[];
}

/** 一笔欠账：到期时刻（epoch 秒）。`id` 是幂等键的一部分（同一笔只触发一次）。 */
export interface Debt {
  readonly id: string;
  readonly dueAt: number;
}

/** 抛错出口：用 `function` 声明（TS 才会把它当 never-returning 参与收窄，箭头常量不会）。 */
function fail(message: string): never { throw new Error(message); }

/** 有限数校验（缺键／非数 ⇒ 抛，消息带字段路径；不补默认值）。 */
function finite(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`scheduler 字段缺失或非有限数：${path}=${JSON.stringify(value) ?? 'undefined'}（不补默认值）`);
  return value;
}

/** 日历切点校验：两字段都必须显式给；`splitHour` 为 0–23 的整数（小时的定义域）。 */
export function assertDayCut(cut: DayCut): void {
  if (cut === null || typeof cut !== 'object') fail('scheduler 缺日历切点 cut（offsetHours／splitHour 必须由调用方声明）');
  finite(cut.offsetHours, 'cut.offsetHours');
  const split = finite(cut.splitHour, 'cut.splitHour');
  if (!Number.isInteger(split) || split < 0 || split > 23) fail(`cut.splitHour 必须是 0–23 的整数：${String(split)}`);
}

/** 周起始校验：`0`＝周日 … `6`＝周六（`Date.getUTCDay` 口径；不是可调数值）。 */
export function assertWeekStartDay(weekStartDay: number): void {
  if (!Number.isInteger(weekStartDay) || weekStartDay < 0 || weekStartDay > 6) fail(`weekStartDay 必须是 0–6 的整数（0＝周日）：${String(weekStartDay)}`);
}

/** 日期表校验：名非空、月 1–12、日 1–31、同名不许重复（重复会让幂等键撞车，故拒收）。 */
export function assertCalendar(calendar: CalendarDates): void {
  const check = (list: readonly AnnualDate[], path: string): void => {
    const seen = new Set<string>();
    list.forEach((item, index) => {
      if (typeof item.name !== 'string' || item.name.trim() === '') fail(`${path}[${String(index)}].name 必须是非空串`);
      if (seen.has(item.name)) fail(`${path} 里名字重复：「${item.name}」（幂等键会撞车，不静默去重）`);
      seen.add(item.name);
      if (!Number.isInteger(item.month) || item.month < 1 || item.month > 12) fail(`${path}[${String(index)}].month 必须是 1–12 的整数：${String(item.month)}`);
      if (!Number.isInteger(item.day) || item.day < 1 || item.day > 31) fail(`${path}[${String(index)}].day 必须是 1–31 的整数：${String(item.day)}`);
    });
  };
  check(calendar.birthdays, 'calendar.birthdays');
  check(calendar.festivals, 'calendar.festivals');
}

/** 日键（墙切点由 `cut` 声明）：**直接复用** `core/refresh.ts` 的同一份口径，不另写一套。 */
export function dayKeyOf(now: number, cut: DayCut): string {
  assertDayCut(cut);
  return dayKeyAt(finite(now, 'now'), cut);
}

/** 周键＝**该周起始日**的日键（`weekStartDay` 声明的星期几；同日历周内所有日子同键）。 */
export function weekKeyOf(dayKey: string, weekStartDay: number): string {
  assertWeekStartDay(weekStartDay);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/u.exec(dayKey);
  if (match === null) fail(`周键只认日键 'YYYY-MM-DD'，实得 ${JSON.stringify(dayKey)}`);
  const utcMidnight = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / 1000;
  const weekday = new Date(utcMidnight * 1000).getUTCDay();
  const back = (weekday - weekStartDay + 7) % 7;
  return dayKeyAt(utcMidnight - back * ONE_DAY_SECONDS, { offsetHours: 0, splitHour: 0 });
}

/** 月键＝日键前 7 位（`YYYY-MM`）。 */
export function monthKeyOf(dayKey: string): string {
  const match = /^(\d{4})-(\d{2})-\d{2}$/u.exec(dayKey);
  if (match === null) fail(`月键只认日键 'YYYY-MM-DD'，实得 ${JSON.stringify(dayKey)}`);
  return `${match[1]}-${match[2]}`;
}

/**
 * 日键区间 `(from, to]` 的逐日清单（**不含 from、含 to**；`from` 与 `to` 同一天 ⇒ 空）。
 * `from === null`（没有上一拍）⇒ 空：不把「开天辟地以来」全补一遍。
 */
export function dayKeysBetween(from: string | null, to: string, cut: DayCut): readonly string[] {
  assertDayCut(cut);
  if (from === null) return [];
  if (from === to) return [];
  const start = dayStartOf(from, cut);
  const end = dayStartOf(to, cut);
  if (!(end > start)) fail(`日键区间方向不对（from=${from} > to=${to}）`);
  const out: string[] = [];
  for (let at = start + ONE_DAY_SECONDS; at <= end; at += ONE_DAY_SECONDS) out.push(dayKeyAt(at, cut));
  return out;
}

/** 造一条作业调用（`job` **由 `cause` 查表定**，调用方不能改道）。 */
export function jobCallOf(input: { readonly cause: JobCause; readonly idempotencyKey: string; readonly dueAt: number; readonly detail: string }): JobCall {
  if (!(JOB_CAUSES as readonly string[]).includes(input.cause)) fail(`未知作业原因：${JSON.stringify(input.cause)}`);
  if (typeof input.idempotencyKey !== 'string' || input.idempotencyKey.trim() === '') fail(`作业必须带非空幂等键（cause=${input.cause}）`);
  finite(input.dueAt, 'jobCall.dueAt');
  return { job: JOB_OF_CAUSE[input.cause], idempotencyKey: input.idempotencyKey, dueAt: input.dueAt, cause: input.cause, detail: input.detail };
}

/** `beat` 的入参：心跳节律的全部依据 ＋ 上一拍时刻。 */
export interface BeatInput {
  readonly now: number;
  /** 上一拍（`null`＝首拍：只定节律，不补历史拍）。 */
  readonly lastBeatAt: number | null;
  readonly arousal: number;
  readonly rate: number;
  readonly heartbeatConfig: HeartbeatConfig;
  readonly heartbeatState: HeartbeatState | null;
}

/** `beat` 的结果：该跑的作业 ＋ 本拍定下的节律（节律由 `core/heartbeat.ts` 判，本件不重算）。 */
export interface BeatResult {
  readonly calls: readonly JobCall[];
  readonly heartbeat: HeartbeatResult;
  readonly reason: string;
}

/**
 * **心跳档**（一拍）：`stepHeartbeat` 定间隔（升档立即／降档须冷却的口径不在本件），再按该间隔回填
 * `(lastBeatAt, now]` 内每个到点的拍子——每拍一条 `settle`，键＝`beat:<边界秒>`（同一 `now` 重算得同一组键）。
 *
 * - 首拍（`lastBeatAt === null`）⇒ 不出作业（没有区间）；
 * - `now <= lastBeatAt`（钟没走／回拨）⇒ 不出作业；
 * - 间隔变档时以**本拍定下的间隔**回填整个区间（不重算历史档位；如实写进 `reason`）。
 */
export function beat(input: BeatInput): BeatResult {
  const now = finite(input.now, 'beat.now');
  const heartbeat = stepHeartbeat(input.heartbeatState, { arousal: finite(input.arousal, 'beat.arousal'), rate: finite(input.rate, 'beat.rate'), now }, input.heartbeatConfig);
  if (input.lastBeatAt === null) return { calls: [], heartbeat, reason: '首拍无区间 ⇒ 只定节律，不补历史拍' };
  const last = finite(input.lastBeatAt, 'beat.lastBeatAt');
  if (!(now > last)) return { calls: [], heartbeat, reason: `now ≤ 上一拍（${String(now)} ≤ ${String(last)}）⇒ 无区间` };
  const intervalSeconds = heartbeat.intervalMs / 1000;
  if (!(intervalSeconds > 0) || !Number.isFinite(intervalSeconds)) fail(`心跳间隔必须为正有限毫秒：${String(heartbeat.intervalMs)}`);
  const calls: JobCall[] = [];
  for (let at = last + intervalSeconds; at <= now; at += intervalSeconds) {
    const boundary = Math.floor(at);
    calls.push(jobCallOf({
      cause: 'heartbeat',
      idempotencyKey: `beat:${String(boundary)}`,
      dueAt: boundary,
      detail: `心跳到点（间隔 ${String(heartbeat.intervalMs)}ms，${heartbeat.reason}）⇒ 结算作业`,
    }));
  }
  return { calls, heartbeat, reason: `区间 (${String(last)}, ${String(now)}] 内到点 ${String(calls.length)} 拍（间隔 ${String(heartbeat.intervalMs)}ms）` };
}

/** `timer` 的入参：全部依据由调用方注入（本件不读钟、不读文件）。 */
export interface TimerInput {
  readonly now: number;
  /** 上一次定时跑过的时刻（`null`＝首次：只认「今天」的生日／年节与已到期欠账，不补历史日切）。
   *  〔H39·FA〕字段名由 `lastTickAt` 改 `lastTimerAt`：这是**日历档**的上次跑点，与心跳档的 `lastBeatAt` 是两回事。 */
  readonly lastTimerAt: number | null;
  readonly cut: DayCut;
  /** 周起始（0＝周日 … 6＝周六；必须由调用方声明）。 */
  readonly weekStartDay: number;
  readonly calendar: CalendarDates;
  readonly debts: readonly Debt[];
  readonly state: SchedulerState;
}

/** `timer` 的结果：本次该跑的作业（已按 `dueAt` 升序）＋ 回灌用的新状态。 */
export interface TimerResult {
  readonly calls: readonly JobCall[];
  readonly state: SchedulerState;
  readonly reason: string;
}

/**
 * **日历定时**：日切／周／月／生日／年节／欠账到期。逐项判：
 * 1. 日切：`(lastDayKey, nowDayKey]` 逐日一条 `diary`（键＝日期，**跨天恰好一次**）；
 * 2. 周／月：区间内**首次跨过**的每个周／月各一条（键＝周首日／`YYYY-MM`）；
 * 3. 生日／年节：落在 `now` 当日（或区间内任一新日）的条目，一年一条（键含年份）；
 * 4. 欠账：`dueAt <= now` 且未触发过 ⇒ 一条（键＝`debt:<id>`）。
 * 任何一条若已在 `state.fired` 里 ⇒ **不再出**（同一 `now` 跑两遍，第二遍为空）。
 * 返回的新状态只**追加**触发记录（保持既有键，不清理——保留多久由调用方决定，本件不设期限）。
 */
export function timer(input: TimerInput): TimerResult {
  const now = finite(input.now, 'timer.now');
  assertDayCut(input.cut);
  assertWeekStartDay(input.weekStartDay);
  assertCalendar(input.calendar);
  const state = input.state;
  if (state === null || typeof state !== 'object' || state.fired === null || typeof state.fired !== 'object') fail('timer.state.fired 必须是由调用方回灌的对象（空状态用 EMPTY_SCHEDULER_STATE）');
  const dayKey = dayKeyAt(now, input.cut);
  const lastDayKey = input.lastTimerAt === null ? null : dayKeyAt(finite(input.lastTimerAt, 'timer.lastTimerAt'), input.cut);
  const newDays = dayKeysBetween(lastDayKey, dayKey, input.cut);
  const fired = new Set(Object.keys(state.fired));
  const calls: JobCall[] = [];
  const added: Record<string, number> = {};
  const push = (call: JobCall): void => {
    if (fired.has(call.idempotencyKey) || added[call.idempotencyKey] !== undefined) return;
    added[call.idempotencyKey] = now;
    calls.push(call);
  };

  // 1 · 跨天（幂等键＝日期）
  for (const day of newDays) {
    push(jobCallOf({
      cause: 'day-rollover',
      idempotencyKey: `diary:${day}`,
      dueAt: dayStartOf(day, input.cut),
      detail: `跨天（${lastDayKey ?? '∅'} → ${day}）⇒ 写当日日记作业`,
    }));
  }

  // 2 · 跨周／跨月：区间内首次跨过的每个周／月各一条
  const weekSeen = new Set<string>();
  const monthSeen = new Set<string>();
  const baselineWeek = lastDayKey === null ? null : weekKeyOf(lastDayKey, input.weekStartDay);
  const baselineMonth = lastDayKey === null ? null : monthKeyOf(lastDayKey);
  for (const day of newDays) {
    const week = weekKeyOf(day, input.weekStartDay);
    if (week !== baselineWeek && !weekSeen.has(week)) {
      weekSeen.add(week);
      push(jobCallOf({
        cause: 'week-rollover',
        idempotencyKey: `compress:${week}`,
        dueAt: dayStartOf(week, input.cut),
        detail: `跨周（进入周首 ${week}）⇒ 压缩作业`,
      }));
    }
    const month = monthKeyOf(day);
    if (month !== baselineMonth && !monthSeen.has(month)) {
      monthSeen.add(month);
      push(jobCallOf({
        cause: 'month-rollover',
        idempotencyKey: `creed-rearrange:${month}`,
        dueAt: dayStartOf(`${month}-01`, input.cut),
        detail: `跨月（进入 ${month}）⇒ 信条重排作业`,
      }));
    }
  }

  // 3 · 生日／年节：检查 `now` 当日与区间内每个新日（首次跑＝只查当日）
  const daysToCheck = newDays.length > 0 ? newDays : [dayKey];
  for (const day of daysToCheck) {
    const year = day.slice(0, 4);
    const month = Number(day.slice(5, 7));
    const dayOfMonth = Number(day.slice(8, 10));
    for (const item of input.calendar.birthdays) {
      if (item.month !== month || item.day !== dayOfMonth) continue;
      push(jobCallOf({
        cause: 'birthday',
        idempotencyKey: `birthday:${item.name}:${year}`,
        dueAt: dayStartOf(day, input.cut),
        detail: `生日「${item.name}」落在 ${day} ⇒ 结算作业（区间回放认这条时点）`,
      }));
    }
    for (const item of input.calendar.festivals) {
      if (item.month !== month || item.day !== dayOfMonth) continue;
      push(jobCallOf({
        cause: 'festival',
        idempotencyKey: `festival:${item.name}:${year}`,
        dueAt: dayStartOf(day, input.cut),
        detail: `年节「${item.name}」落在 ${day} ⇒ 结算作业（区间回放认这条时点）`,
      }));
    }
  }

  // 4 · 欠账到期（键＝debt:<id>；同一笔只触发一次）
  for (const debt of input.debts) {
    if (typeof debt.id !== 'string' || debt.id.trim() === '') fail('欠账必须带非空 id（幂等键用它）');
    const dueAt = finite(debt.dueAt, `debts[${debt.id}].dueAt`);
    if (dueAt > now) continue;
    push(jobCallOf({
      cause: 'debt-due',
      idempotencyKey: `debt:${debt.id}`,
      dueAt,
      detail: `欠账「${debt.id}」到期（${String(dueAt)} ≤ now）⇒ 结算作业`,
    }));
  }

  calls.sort((a, b) => (a.dueAt === b.dueAt ? (a.idempotencyKey < b.idempotencyKey ? -1 : 1) : a.dueAt - b.dueAt));
  const nextState: SchedulerState = { fired: { ...state.fired, ...added } };
  const reason = newDays.length === 0
    ? `无跨天（日键 ${dayKey}${lastDayKey === null ? '，首次无上一拍' : `，与上一拍同日`}）⇒ 日/周/月不触发，仅查生日／年节／欠账`
    : `跨 ${String(newDays.length)} 天（${newDays[0]!} → ${newDays[newDays.length - 1]!}）`;
  return { calls, state: nextState, reason };
}

/** 只读查询：某键是否已触发过（供调用方对账；不改状态）。 */
export function hasFired(state: SchedulerState, idempotencyKey: string): boolean {
  return state.fired[idempotencyKey] !== undefined;
}
