/**
 * core/idle/behaviors.ts —— **自主行动下辖的两个行为：候选与条件**〔B-33〕
 *
 * ## 口径来源（`team/DECISIONS-xinyun.md` #70 ② 逐字）
 * > 自主开口　改名「自主行动」，是**触发器**，下辖两个行为：
 * > 发消息（一天可多次）／写日记（**下午或晚上**、**每天最多一篇**、**模型确认材料足够才写**）
 *
 * ⑤ 逐字：
 * > 循环上限　**有几个候选行为就问几次，问过的不再重复**（不再硬编码 4 次）
 *
 * ## 本件判什么（纯函数：不读钟、不读盘、不调模型）
 * - **候选行为表**：`message`／`diary`——两个都算「候选」，`none` 不在表里（它不是行为，是「不做了」）。
 * - **日记三条件**里本件判前两条（硬条件，代码判）：
 *   ① 只在**下午或晚上**（`dayPartOf`：上午＝不写）；② **每天最多一篇**（`diariesToday` 由调用方数好传进来）。
 *   第三条「材料足够才写」是**模型的判断**（提示词里写明，见 `remainingCandidatesBlock`），本件不替它判。
 * - **上限＝候选数**：`behaviorCapOf(candidates) === candidates.length`；没有第二个上限常量。
 *
 * ## 数值纪律
 * 本件**没有一处产品数值**：下午从几点起、晚上从几点起、时区偏移、每天最多几篇，全部由
 * `app/data/self-act-config.json`（构造值，`provenance` 逐格标）经 `parseSelfActBehaviorConfig` 给；
 * 缺键／非整数／越界 ⇒ **抛**（不补默认值）。
 */

/** 候选行为（唯一清单；`none` 不在其中——「不做了」不是一个行为）。 */
export const SELF_ACT_BEHAVIORS = ['message', 'diary'] as const;
export type SelfActBehavior = (typeof SELF_ACT_BEHAVIORS)[number];

/** 一天里的时段（日记条件的「下午或晚上」按它判）。 */
export const DAY_PARTS = ['上午', '下午', '晚上'] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** 数据件 `app/data/self-act-config.json` 里本件要的那几格（全部构造值）。 */
export interface SelfActBehaviorConfig {
  readonly diary: {
    /** 下午从几点开始（含）。 */
    readonly afternoonStartHour: number;
    /** 晚上从几点开始（含）。 */
    readonly eveningStartHour: number;
    /** 当地时偏移（小时，可为负；与 `trigger-config.json` 的 `sleep-consolidate.offsetHours` 同一口径）。 */
    readonly dayOffsetHours: number;
    /** 每天最多写几篇（#70②「每天最多一篇」＝1；仍从数据件读，不在代码里写死）。 */
    readonly maxDiariesPerDay: number;
  };
}

const fail = (message: string): never => { throw new Error(`[idle/behaviors] ${message}`); };

const isInteger = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value);

/** 取一个整数并要求落在 `[min, max]`（闭区间；不合格 ⇒ 抛）。 */
function integerOf(value: unknown, path: string, min: number, max: number): number {
  if (!isInteger(value)) return fail(`${path} 必须是 [${String(min)}, ${String(max)}] 内的整数（实得 ${JSON.stringify(value) ?? 'undefined'}；不补默认值）`);
  if (value < min || value > max) return fail(`${path} 超出 [${String(min)}, ${String(max)}]（实得 ${String(value)}；不补默认值）`);
  return value;
}

/**
 * 解析 `app/data/self-act-config.json` 的 `diary` 段（严格；缺格即抛，消息带字段路径与数据件名）。
 * 只认 `diary` 段：行为表本身是**代码里的口径**（#70② 逐字两项），不是数据件里的可调项。
 */
export function parseSelfActBehaviorConfig(parsed: unknown): SelfActBehaviorConfig {
  const source = 'app/data/self-act-config.json';
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) fail(`${source} 必须是对象（实得 ${JSON.stringify(parsed) ?? 'undefined'}）`);
  const diary = (parsed as Readonly<Record<string, unknown>>)['diary'];
  if (diary === null || typeof diary !== 'object' || Array.isArray(diary)) fail(`${source} 缺 diary 段（日记三条件的两条硬条件从这里读）`);
  const box = diary as Readonly<Record<string, unknown>>;
  const config: SelfActBehaviorConfig = {
    diary: {
      afternoonStartHour: integerOf(box['afternoonStartHour'], `${source} diary.afternoonStartHour`, 0, 24),
      eveningStartHour: integerOf(box['eveningStartHour'], `${source} diary.eveningStartHour`, 0, 24),
      dayOffsetHours: integerOf(box['dayOffsetHours'], `${source} diary.dayOffsetHours`, -12, 14),
      maxDiariesPerDay: integerOf(box['maxDiariesPerDay'], `${source} diary.maxDiariesPerDay`, 1, 10),
    },
  };
  const { afternoonStartHour, eveningStartHour } = config.diary;
  if (!(afternoonStartHour < eveningStartHour)) {
    fail(`${source}：下午起点必须早于晚上起点（实得 ${String(afternoonStartHour)}／${String(eveningStartHour)}；否则「晚上」这个时段不存在）`);
  }
  if (!(eveningStartHour <= 24)) fail(`${source} diary.eveningStartHour 必须 ≤24（实得 ${String(eveningStartHour)}）`);
  return config;
}

/** 此刻的当地小时（0–23；`offsetHours` 注入，不读系统时区）。 */
export function localHourOf(now: number, dayOffsetHours: number): number {
  if (!Number.isFinite(now)) fail(`now 必须是有限数（epoch 秒；实得 ${JSON.stringify(now) ?? 'undefined'}）`);
  if (!Number.isFinite(dayOffsetHours)) fail(`dayOffsetHours 必须是有限数（实得 ${JSON.stringify(dayOffsetHours) ?? 'undefined'}）`);
  return ((Math.floor(now / 3600) + dayOffsetHours) % 24 + 24) % 24;
}

/** 当地日键（`YYYY-MM-DD` 口径的数字日：`floor((now + offset)/86400)`；同日再触发 ⇒ 同一个日键）。 */
export function localDayKeyOf(now: number, dayOffsetHours: number): number {
  if (!Number.isFinite(now)) fail(`now 必须是有限数（epoch 秒；实得 ${JSON.stringify(now) ?? 'undefined'}）`);
  return Math.floor((now + dayOffsetHours * 3600) / 86400);
}

/** 此刻属于一天里的哪一段（上午／下午／晚上）。 */
export function dayPartOf(now: number, config: SelfActBehaviorConfig): DayPart {
  const hour = localHourOf(now, config.diary.dayOffsetHours);
  if (hour < config.diary.afternoonStartHour) return '上午';
  return hour < config.diary.eveningStartHour ? '下午' : '晚上';
}

/** 一个行为这一拍能不能做（`available` ＋ 人读原因；原因进提示词与读数，不让「为什么没有它」静默）。 */
export interface BehaviorVerdict {
  readonly behavior: SelfActBehavior;
  readonly available: boolean;
  readonly reason: string;
}

/** 候选判定的入参（`diariesToday`＝今天已经写过几篇，由调用方数好传进来；本件不读盘）。 */
export interface BehaviorAvailabilityInput {
  readonly now: number;
  readonly config: SelfActBehaviorConfig;
  /** 今天（当地日键）已经写了几篇日记。 */
  readonly diariesToday: number;
  /** 这一轮里已经做过的行为（问过的不再重复）。 */
  readonly performed?: readonly SelfActBehavior[];
}

/** 候选判定的结果：两个行为的判定 ＋ 剩下的候选 ＋ 上限（＝候选数）。 */
export interface BehaviorCandidates {
  readonly dayPart: DayPart;
  readonly verdicts: readonly BehaviorVerdict[];
  /** 这一轮还要问的候选（顺序＝`SELF_ACT_BEHAVIORS`；做完的、条件不成立的都不在）。 */
  readonly candidates: readonly SelfActBehavior[];
  /** **上限＝候选数**（#70⑤）；没有第二个上限常量。 */
  readonly cap: number;
  readonly reason: string;
}

/** 判一次「这一轮有哪几个候选行为」。 */
export function behaviorCandidatesOf(input: BehaviorAvailabilityInput): BehaviorCandidates {
  const { now, config, diariesToday } = input;
  if (!isInteger(diariesToday) || diariesToday < 0) {
    fail(`diariesToday 必须是 ≥0 的整数（实得 ${JSON.stringify(diariesToday) ?? 'undefined'}；数不出来就报错，不按 0 顶）`);
  }
  const performed = input.performed ?? [];
  const dayPart = dayPartOf(now, config);
  const max = config.diary.maxDiariesPerDay;
  // ① 给他发消息：一天可多次（#70②）⇒ 只要这一轮还没做过就在候选里。
  const message: BehaviorVerdict = performed.includes('message')
    ? { behavior: 'message', available: false, reason: '本轮已经发过消息（问过的不再重复，#70⑤）' }
    : { behavior: 'message', available: true, reason: '发消息一天可多次（#70②）' };
  // ② 写日记：三条件——下午或晚上（硬）、每天最多一篇（硬）、材料足够才写（模型判）。
  const diaryReason = performed.includes('diary')
    ? '本轮已经写过日记（问过的不再重复，#70⑤）'
    : dayPart === '上午'
      ? `现在是上午（当地 ${String(localHourOf(now, config.diary.dayOffsetHours))} 时 < ${String(config.diary.afternoonStartHour)} 时）⇒ 日记只在下午或晚上写（#70②）`
      : diariesToday >= max
        ? `今天已经写过 ${String(diariesToday)} 篇（上限 ${String(max)} 篇／天，#70②）⇒ 不再写第二篇`
        : '下午或晚上、今天还没写、材料是否够由模型判（#70②）';
  const diary: BehaviorVerdict = {
    behavior: 'diary',
    available: !performed.includes('diary') && dayPart !== '上午' && diariesToday < max,
    reason: diaryReason,
  };
  const verdicts = [message, diary];
  const candidates = verdicts.filter((row) => row.available).map((row) => row.behavior);
  const reason = `时段 ${dayPart}；候选 ${candidates.length === 0 ? '（无）' : candidates.join('／')}（上限＝候选数 ${String(candidates.length)}）：`
    + verdicts.map((row) => `${row.behavior}=${row.available ? '可' : '不可'}（${row.reason}）`).join('；');
  return { dayPart, verdicts, candidates, cap: candidates.length, reason };
}

/** 上限＝候选数：给一组候选就是它们有几个（`behaviorCapOf` 存在的意义是**不许别处另写数**）。 */
export function behaviorCapOf(candidates: readonly SelfActBehavior[]): number {
  return candidates.length;
}

/** 行为的人读标签（提示词与回执共用这一份，免得两处措辞走样）。 */
export function behaviorLabelOf(behavior: SelfActBehavior): string {
  return behavior === 'message' ? '给他发消息' : '写日记';
}

/**
 * 接在提示词后面的「本轮还能做的」块（**由本件给，改提示词原件不动**）：
 * 只列这一轮的候选；日记那条把 #70② 的三个条件写全（含「材料不够就不写」——那是模型自己判的）。
 */
export function remainingCandidatesBlock(candidates: readonly SelfActBehavior[]): string {
  if (candidates.length === 0) return '本轮候选（已做完的不再问）：没有了。';
  const rows = candidates.map((behavior, index) => `${String(index + 1)}、${behavior === 'message'
    ? '给他发消息（一天可以发多次）'
    : '写日记（只在下午或晚上；每天最多一篇；材料不够就不写）'}`);
  return ['本轮还能做的（做过的不再问）：', ...rows].join('\n');
}

/** 候选都问完之后的回执（不是提示词：这是宿主的拒绝说明；数字全部来自当轮的候选）。 */
export function selfActCapRefusalOf(input: {
  readonly asked: number;
  readonly candidates: readonly SelfActBehavior[];
}): string {
  const names = input.candidates.length === 0 ? '（无）' : input.candidates.map(behaviorLabelOf).join('／');
  return `不再问「还要做点什么吗」：本轮候选 ${String(input.candidates.length)} 个（${names}）都问过 ⇒ 上限＝候选数 ${String(input.candidates.length)}（#70⑤「问完就不再问同一个」），已达（已问 ${String(input.asked)} 次）`;
}
