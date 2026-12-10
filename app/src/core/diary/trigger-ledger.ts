/**
 * core/diary/trigger-ledger.ts —— 日记台账的**形状、读法与判定**（`trigger.ts` 的判定层）
 *
 * ⚠️ **为什么拆出来**：`app/selfcheck/check-code-health.mjs` 的红线「单文件 ≤ 400 行」（读数为准）。
 * D1 给触发件加了「空闲复查」与「记忆锚点」后 `trigger.ts` 越过 400 行 ⇒ 按形状拆成三件：
 * 本件＝**纯函数与形状**（不读钟、不读盘、不碰信号）；`trigger-memory.ts`＝记忆库文件读出；
 * `trigger.ts`＝模块本体（信号分类、接线、登记）＋对外的统一再导出（`diary/index.ts` 的导出面不变）。
 *
 * ## 口径来源（逐条点明，均非本件自定）
 * - **空闲门槛 180 秒**：简报「空闲（`idle ≥ 3 分钟`）补写」⇒ `DIARY_IDLE_LIMIT_SECONDS = 180`；
 * - **日切**：`dayKey()` 既有实现（`./library.ts`，墙切点由调用方声明），本件不另立一套；
 * - **「一次补一天」**：与既有 `trigger24h()`（`./library.ts`：一个 24h 边界写一天）**同形**，`dueDate` 取欠账里最近一天，
 *   **本件不新设批量上限**；更早的欠账逐条进 `gaps`（`earlierGapsOf`）。
 */
import { dayKey } from './library.js';

/** 登记行的类型标记（简报原文 `kind=diary`）。 */
export const DIARY_ENTRY_KIND = 'diary' as const;

/**
 * **补写前要求的最小空闲时长（秒）＝180＝3 分钟**。
 * 数值出处：简报「日切欠账 + 空闲（`idle ≥ 3 分钟`）补写」——**不是我方自定**。
 */
export const DIARY_IDLE_LIMIT_SECONDS = 180;

/** 毫秒／天（单位换算，不是业务参数）。 */
const MS_PER_DAY = 86_400_000;
const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/u;

/** 日切口径（偏移小时＋墙切点小时）；**必须由调用方声明**，本件不设默认值。 */
export interface DiaryDayCut {
  readonly offsetHours: number;
  readonly splitHour: number;
}

/** 一条登记行：写没写、为什么、欠了几天、写了哪些文件。 */
export interface DiaryRecord {
  readonly kind: typeof DIARY_ENTRY_KIND;
  /** 这条登记的钟（epoch 秒）。 */
  readonly atEpochSeconds: number;
  /** 这一条所属的**今天**（日键）。 */
  readonly date: string;
  /** `ok`＝本次真写了；`skipped`＝本次没写（原因在 `reason`）。 */
  readonly outcome: 'ok' | 'skipped';
  /** `outcome === 'ok'` 的布尔镜像（简报「`ok=true`（本次写了）」）。 */
  readonly ok: boolean;
  readonly reason: string;
  /** 本次判出的欠账日（日键，升序）；无欠账 ⇒ `[]`。 */
  readonly owedDates: readonly string[];
  /** 本次实写的日（一次补一天，故 ≤1 项；无欠账／未写 ⇒ `[]`）。 */
  readonly writtenDates: readonly string[];
  /** 空闲读数（秒）；判不出 ⇒ `null`（不按 0 顶）。 */
  readonly idleSeconds: number | null;
  /** 写入体交回的日记文件路径（无则 `[]`）。 */
  readonly files: readonly string[];
  /** **D1**：本次没补的**更早欠账日**（一次只补一天 ⇒ 其余在这里逐日记 gap；无则不出现这个键）。 */
  readonly gaps?: readonly string[];
  /** 补写失败时的原错（没失败就不出现这个键）。 */
  readonly error?: string;
}

/** 台账：片区数据 `{ records, lastReason }`。 */
export interface DiaryLedger {
  readonly records: readonly DiaryRecord[];
}

/** 片区数据读成形状（`records` 判据同旧；`lastActivityAt` 缺／非数 ⇒ `null`＝判不出，不按 0 顶）。 */
export interface DiarySlice {
  readonly ledger: DiaryLedger;
  /** 最后一次「有人在」的时刻（`app.open` 或 `user.said` 落进来）；判不出 ⇒ `null`。 */
  readonly lastActivityAt: number | null;
  /** 上一条记录的理由（人读；缺 ⇒ `null`）。 */
  readonly lastReason: string | null;
}

/** 一次判定的读数（纯函数产出；模块照它写登记行）。 */
export interface DiaryDecision {
  readonly today: string;
  readonly owedDates: readonly string[];
  /** 本次要补的那一天（`null`＝不补）。 */
  readonly dueDate: string | null;
  readonly idleSeconds: number | null;
  readonly due: boolean;
  readonly reason: string;
}

/** 日键 → UTC 零点的毫秒（日键必须形如 `YYYY-MM-DD`，不猜）。 */
export function dayKeyMillis(date: string): number {
  if (!DAY_KEY.test(date)) throw new Error(`日键只认 'YYYY-MM-DD'，收到 ${JSON.stringify(date)}`);
  return Date.UTC(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10)));
}

/** 后一天（纯日键算术，不碰时区／墙钟）。 */
export function nextDay(date: string): string {
  return new Date(dayKeyMillis(date) + MS_PER_DAY).toISOString().slice(0, 10);
}

/** 前一天。 */
export function previousDay(date: string): string {
  return new Date(dayKeyMillis(date) - MS_PER_DAY).toISOString().slice(0, 10);
}

/** `from..to` 的闭区间日键（`from > to` ⇒ 空）。 */
export function datesBetween(from: string, to: string): readonly string[] {
  const dates: string[] = [];
  const end = dayKeyMillis(to);
  for (let at = dayKeyMillis(from); at <= end; at += MS_PER_DAY) {
    dates.push(new Date(at).toISOString().slice(0, 10));
  }
  return dates;
}

/** 台账数据 → 台账（坏形状 ⇒ 抛，不静默当空台账把别人的片区覆掉）。 */
export function readDiaryLedger(data: Readonly<Record<string, unknown>> | null): DiaryLedger {
  if (data === null) return { records: [] };
  const rows = data['records'];
  if (!Array.isArray(rows)) {
    throw new Error(`diary 片区里没有 records 数组（${JSON.stringify(data)}）——不静默当空台账、不覆写别人的片区`);
  }
  const records: DiaryRecord[] = rows.map((row: unknown, index: number) => {
    if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new Error(`diary 片区 records[${String(index)}] 不是对象`);
    const bag = row as Readonly<Record<string, unknown>>;
    if (bag['kind'] !== DIARY_ENTRY_KIND) throw new Error(`diary 片区 records[${String(index)}].kind 不是 'diary'：${JSON.stringify(bag['kind'])}`);
    if (bag['outcome'] !== 'ok' && bag['outcome'] !== 'skipped') throw new Error(`diary 片区 records[${String(index)}].outcome 只认 ok／skipped：${JSON.stringify(bag['outcome'])}`);
    if (typeof bag['date'] !== 'string' || typeof bag['atEpochSeconds'] !== 'number' || typeof bag['reason'] !== 'string') {
      throw new Error(`diary 片区 records[${String(index)}] 缺 date／atEpochSeconds／reason`);
    }
    const listOf = (key: string): readonly string[] => {
      const value = bag[key];
      if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error(`diary 片区 records[${String(index)}].${key} 必须是字符串数组`);
      return value as readonly string[];
    };
    return {
      kind: DIARY_ENTRY_KIND,
      atEpochSeconds: bag['atEpochSeconds'] as number,
      date: bag['date'] as string,
      outcome: bag['outcome'] as 'ok' | 'skipped',
      ok: bag['ok'] === true,
      reason: bag['reason'] as string,
      owedDates: listOf('owedDates'),
      writtenDates: listOf('writtenDates'),
      idleSeconds: typeof bag['idleSeconds'] === 'number' ? bag['idleSeconds'] : null,
      files: listOf('files'),
      ...(Array.isArray(bag['gaps']) ? { gaps: listOf('gaps') } : {}),
      ...(typeof bag['error'] === 'string' ? { error: bag['error'] } : {}),
    };
  });
  return { records };
}

/**
 * 片区数据 → `{records, lastActivityAt, lastReason}`（`records` 面的判据与 `readDiaryLedger` 逐字相同，
 * 坏形状照样抛；`lastActivityAt` 只认有限数，其余一律 `null`＝判不出）。
 */
export function readDiarySlice(data: Readonly<Record<string, unknown>> | null): DiarySlice {
  const ledger = readDiaryLedger(data);
  if (data === null) return { ledger, lastActivityAt: null, lastReason: null };
  const rawActivity = data['lastActivityAt'];
  const rawReason = data['lastReason'];
  return {
    ledger,
    lastActivityAt: typeof rawActivity === 'number' && Number.isFinite(rawActivity) ? rawActivity : null,
    lastReason: typeof rawReason === 'string' ? rawReason : null,
  };
}

/** 台账里已经写过的日子（`outcome='ok'` 时登记的那一天）。 */
export function writtenDatesOf(ledger: DiaryLedger): readonly string[] {
  const dates = new Set<string>();
  for (const record of ledger.records) for (const date of record.writtenDates) dates.add(date);
  return [...dates].sort((left, right) => left.localeCompare(right));
}

/**
 * **该不该补写**（纯函数；读数与理由一起交回，不替调用方下结论）。
 *
 * 欠账日＝**并集**：
 * - **台账区间**：从「台账首个观测日」到**昨天**之间、**没有 ok 登记**的日子（改前口径，原样保留）；
 * - **有记忆的日子**（`memoryDates`）：`≤ 昨天`且**没有 ok 日记**的日子 —— 这是简报「昨天有记忆但没有 ok 日记 ⇒ 记一笔欠账」
 *   的落法。**只按「有记忆的那几天」算**，不折成区间：记忆里的时刻是**分散的事实**（真盘记忆库的时间戳横跨一年），
 *   折成区间会把「根本没有记忆的日子」也算成欠账（D1 自验时实测到 381 天，见 `app/reports/d1-diary-trigger.md`）。
 *   台账为空时，这条就是把「昨天有记忆、没日记」判出来的唯一来源。
 * - 空闲：`lastActivityAt === null` ⇒ `idleSeconds: null`（判不出，不按 0 顶）；空闲负数（钟回拨）⇒ 抛。
 * - `due`＝**有欠账 且 空闲 ≥ 门槛**；`dueDate`＝欠账里**最近的一天**（一次补一天，同 `trigger24h` 的边界写法）。
 */
export function diaryDecision(input: {
  readonly now: number;
  readonly dayCut: DiaryDayCut;
  readonly ledger: DiaryLedger;
  readonly alreadyWritten?: readonly string[];
  /** **D1**：记忆库里「有记忆」的日键（只作欠账日来源；不折成区间）。 */
  readonly memoryDates?: readonly string[];
  readonly lastActivityAt: number | null;
  readonly idleLimitSeconds?: number;
}): DiaryDecision {
  if (!Number.isFinite(input.now)) throw new Error(`now 必须是有限秒（收到 ${String(input.now)}）`);
  const limit = input.idleLimitSeconds ?? DIARY_IDLE_LIMIT_SECONDS;
  if (!Number.isFinite(limit) || limit < 0) throw new Error(`空闲门槛必须是非负有限秒（收到 ${String(limit)}）`);
  const today = dayKey(input.now, input.dayCut.offsetHours, input.dayCut.splitHour);
  const written = new Set<string>([
    ...writtenDatesOf(input.ledger),
    ...(input.alreadyWritten ?? []),
  ]);
  const observedFrom = [
    ...input.ledger.records.map((record) => record.date),
    ...written,
  ].sort((left, right) => left.localeCompare(right))[0] ?? null;
  const memoryDates = [...new Set(input.memoryDates ?? [])].sort((left, right) => left.localeCompare(right));

  const idleSeconds = input.lastActivityAt === null ? null : input.now - input.lastActivityAt;
  if (idleSeconds !== null && idleSeconds < 0) {
    throw new Error(`now 早于 lastActivityAt（now=${String(input.now)}, lastActivityAt=${String(input.lastActivityAt)}）：钟回拨不在本件处理范围（不夹断、不取绝对值）`);
  }

  const yesterday = previousDay(today);
  const owed = new Set<string>();
  if (observedFrom !== null && observedFrom <= yesterday) {
    for (const date of datesBetween(observedFrom, yesterday)) if (!written.has(date)) owed.add(date);
  }
  for (const date of memoryDates) if (date <= yesterday && !written.has(date)) owed.add(date);
  const owedDates = [...owed].sort((left, right) => left.localeCompare(right));

  if (owedDates.length === 0) {
    const why = observedFrom === null && memoryDates.length === 0
      ? `无欠账：台账与已写日期都还是空的（首个观测日就是今天 ${today}），此前没有可补的日子`
      : observedFrom !== null && observedFrom <= yesterday
        ? `无欠账：${observedFrom}～${yesterday} 每天都有日记（已写 ${String(written.size)} 天）`
        : `无欠账：有记忆的 ${String(memoryDates.length)} 天（${memoryDates.join('、')}）都已有日记或不在可补范围（已写 ${String(written.size)} 天）`;
    return { today, owedDates, dueDate: null, idleSeconds, due: false, reason: why };
  }
  const dueDate = owedDates[owedDates.length - 1] as string;
  const scope = observedFrom !== null && observedFrom <= yesterday
    ? `${observedFrom}～${yesterday} 缺 ${owedDates.join('、')}`
    : `有记忆而无日记的日子 ${owedDates.join('、')}`;
  if (idleSeconds === null) {
    return {
      today, owedDates, dueDate: null, idleSeconds, due: false,
      reason: `欠账 ${String(owedDates.length)} 天（${scope}），但空闲判不出（缺 lastActivityAt）⇒ 本次不补写`,
    };
  }
  if (idleSeconds < limit) {
    return {
      today, owedDates, dueDate: null, idleSeconds, due: false,
      reason: `欠账 ${String(owedDates.length)} 天（缺 ${owedDates.join('、')}），但空闲 ${String(idleSeconds)} 秒 < ${String(limit)} 秒 ⇒ 等空闲到再补写`,
    };
  }
  return {
    today, owedDates, dueDate, idleSeconds, due: true,
    reason: `欠账 ${String(owedDates.length)} 天（${scope}）且空闲 ${String(idleSeconds)} 秒 ≥ ${String(limit)} 秒 ⇒ 本次补 ${dueDate}`,
  };
}

/** 一拍登记行（`outcome` 与 `ok` 成对；`reason` 必带）。 */
export function diaryRecordOf(input: {
  readonly decision: DiaryDecision;
  readonly atEpochSeconds: number;
  readonly writtenDates: readonly string[];
  readonly files: readonly string[];
  readonly reason?: string;
  readonly gaps?: readonly string[];
  readonly error?: string;
}): DiaryRecord {
  const written = [...input.writtenDates];
  const outcome: 'ok' | 'skipped' = written.length > 0 ? 'ok' : 'skipped';
  return {
    kind: DIARY_ENTRY_KIND,
    atEpochSeconds: input.atEpochSeconds,
    date: input.decision.today,
    outcome,
    ok: outcome === 'ok',
    reason: input.reason ?? input.decision.reason,
    owedDates: [...input.decision.owedDates],
    writtenDates: written,
    idleSeconds: input.decision.idleSeconds,
    files: [...input.files],
    ...(input.gaps === undefined || input.gaps.length === 0 ? {} : { gaps: [...input.gaps] }),
    ...(input.error === undefined ? {} : { error: input.error }),
  };
}

/** 「更早的欠账」逐日记 gap（一次只补一天 ⇒ 其余不无声吞掉）。 */
export function earlierGapsOf(decision: DiaryDecision): readonly string[] {
  if (decision.dueDate === null) return [];
  return decision.owedDates
    .filter((date) => date !== decision.dueDate)
    .map((date) => `${date} 仍欠账（一次只补一天 ⇒ 本次不补，记 gap，等下一次空闲补写）`);
}
