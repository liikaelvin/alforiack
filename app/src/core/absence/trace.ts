/**
 * core/absence/trace.ts —— 「你不在的时候」痕迹的**形状与拼装**（B-24；`DECISIONS #61`／`#63`／`#64`／`#66`）
 *
 * ## 所有者定稿（逐字）
 * 「用户打开软件的时候，界面上出现了这一段用户不在的时候角色的痕迹。」（#61）
 * 「但日记你要注意。日记的设计决定了他本身看着没痕迹」（#63）
 * 「落真盘。就是明摆着写进去了。」（#64）
 * 「记忆里面都放什么：1 对话…2 动作。没有对话的时候，她自己干的事情，不能没有留痕。就一句话：写了日记。
 *   或者去睡觉了。或者醒了，或者主动发了消息说…3 结果类…」（#66）
 *
 * ## 本件只管三件事（纯函数，零 I/O、零钟、零阈值常量）
 * 1. **两种痕迹**：{@link TraceKind} ＝ `action`（动作，一句话留痕）／`dialogue`（她主动说的话）；
 * 2. **两种结局**：{@link AbsenceKind} ＝ `normal`（补演）／`hibernate`（冬眠，跨度达阈值）；
 * 3. **拼装**：{@link absenceTracesOf} 把两支来源（动作记录行 ＋ 轮档里的对话行）按时刻滤进 `(from, to]`、
 *    按时间升序排成 {@link AbsenceTrace} 列表。
 *
 * ## 三条硬纪律
 * - **日记内容永不出现**：动作记录只有一句话（`写了日记。`），本件**没有**任何读日记正文的入口；
 *   拼装只认 `text` 这一格（动作行的 `text` 由 `action.ts` 造，只有那三句）。
 * - **只取 origin='idle' 的对话**：真实对话（他说话那一轮）**不进**痕迹——{@link ABSENCE_DIALOGUE_ORIGIN}。
 * - **不发明时刻**：来源行缺有限数 `at` ⇒ 该行**丢**并在 `dropped` 里点名（不按 0 顶、不按"现在"顶）。
 *
 * ## 阈值不在这里
 * 「多少天算冬眠」＝ `app/data/lifecycle-params.json:blankGapCoarsenDays`（`core/hibernate.ts:loadLifecycleParams`），
 * 本件由调用方传 {@link absenceKindOf} 的 `thresholdDays`——**代码内无默认值**（与 B-23 同一份阈值，不立第二套）。
 */

/** 痕迹的两种（`#66` ①对话／②动作；结论类〔③〕不在这条路上）。 */
export const TRACE_KINDS = ['action', 'dialogue'] as const;
export type TraceKind = (typeof TRACE_KINDS)[number];

/** 一次空白的两种结局（`#60`：`≤ 阈值 ⇒ 补演`；`> 阈值 ⇒ 冬眠`）。 */
export const ABSENCE_KINDS = ['normal', 'hibernate'] as const;
export type AbsenceKind = (typeof ABSENCE_KINDS)[number];

/**
 * **她主动说的话**在轮档里的记号（与 `core/idle/limits.ts:IDLE_ORIGIN` 同值；这里是读侧的唯一依据）。
 * 一条痕迹对话行的判据＝轮档顶层 `origin === 'idle'`（`#64` ②：她说的话进对话流，痕迹面板从这里读）。
 */
export const ABSENCE_DIALOGUE_ORIGIN = 'idle';

/** 一条痕迹（对外端点的形状，逐字：`{at, kind, text}`）。 */
export interface AbsenceTrace {
  /** 时刻（epoch 秒）。 */
  readonly at: number;
  readonly kind: TraceKind;
  /** 一句话：动作 `写了日记。`／她说的原话（**不含日记正文**）。 */
  readonly text: string;
}

/** 读侧的一次拼装结果。 */
export interface AbsenceTraces {
  readonly kind: AbsenceKind;
  readonly traces: readonly AbsenceTrace[];
}

/** 一支来源里的一行（动作记录行／轮档对话行都先被读成这个形状）。 */
export interface AbsenceSourceRow {
  readonly at: number;
  readonly kind: TraceKind;
  readonly text: string;
  /** 只有对话行有：轮档顶层的 `origin`（`idle` ⇒ 她主动说的）。 */
  readonly origin?: string | null;
}

/** 一次拼装的读数（`traces` 之外的东西：丢了几行、为什么、两支来源各读到几行）。 */
export interface AbsenceAssembleReading {
  readonly from: number | null;
  readonly to: number | null;
  readonly actions: number;
  readonly dialogues: number;
  readonly proactive: number;
  readonly kept: number;
  readonly dropped: readonly string[];
}

/** 一次拼装：痕迹列表 ＋ 读数。 */
export interface AbsenceAssembleResult {
  readonly traces: readonly AbsenceTrace[];
  readonly reading: AbsenceAssembleReading;
}

function fail(message: string): never {
  throw new Error(`[absence/trace] ${message}`);
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * 判结局（**只是读数标签**）：`span > thresholdDays × 86400` ⇒ `hibernate`。〔TASK-OFFLINE-GAP-ABSENCE〕
 * 补演已取消 ⇒ 这个标签不再决定「演不演」，只决定痕迹页怎么称呼这段空窗。
 *
 * **为什么不在这里写 5**：阈值是所有者裁定的数据件键（`lifecycle-params.json:blankGapCoarsenDays`）⇒
 * 必须由调用方传进来；缺（`undefined`／非有限数／负数）⇒ **抛**，不猜一个默认天数。
 */
export function absenceKindOf(from: number, to: number, thresholdDays: number): AbsenceKind {
  if (!isFiniteNumber(from) || !isFiniteNumber(to)) fail(`两个端点必须是有限数（收到 ${String(from)}／${String(to)}）`);
  if (!isFiniteNumber(thresholdDays) || thresholdDays < 0) fail(`阈值天数必须是非负有限数（收到 ${String(thresholdDays)}）：阈值只在数据件里，本件无默认值`);
  if (to < from) fail(`终点早于起点（${String(from)} → ${String(to)}）：不做符号翻转，按调用方错处抛`);
  const seconds = to - from;
  return seconds > thresholdDays * 86400 ? 'hibernate' : 'normal';
}

/** 时刻是否落在半开区间 `(from, to]` 里（端点缺省 ⇒ 该侧不设界）。 */
function inWindow(at: number, from: number | null, to: number | null): boolean {
  if (from !== null && !(at > from)) return false;
  if (to !== null && !(at <= to)) return false;
  return true;
}

/**
 * **拼装痕迹**（`#66`：②动作 ＋ ①里 `origin='idle'` 的对话；日记正文永不出现）。
 *
 * - `sources`：读侧把两支来源读成同一形状后的行（动作行 `kind:'action'`；对话行 `kind:'dialogue'` ＋ `origin`）；
 * - `from`／`to`：半开区间 `(from, to]`（缺省 ⇒ 该侧不设界）；两端的**结局**由 {@link absenceKindOf} 另判。
 * - 排序：`at` 升序；同刻先动作后对话，再按 `text` 字典序（**稳定**，与来源顺序无关）。
 * - 丢行：`at` 非有限数／`text` 空／对话行 `origin` 不是 `idle` ⇒ 不进列表（后两条进 `dropped`，前者也点名）。
 */
export function absenceTracesOf(input: {
  readonly sources: readonly AbsenceSourceRow[];
  readonly from?: number | null;
  readonly to?: number | null;
}): AbsenceAssembleResult {
  const from = input.from ?? null, to = input.to ?? null;
  if ((from !== null && !isFiniteNumber(from)) || (to !== null && !isFiniteNumber(to))) {
    fail(`区间端点必须是有限数或缺省（收到 ${String(from)}／${String(to)}）`);
  }
  const dropped: string[] = [];
  const kept: AbsenceTrace[] = [];
  let actions = 0, dialogues = 0, proactive = 0;
  for (const row of input.sources) {
    if (row.kind === 'action') actions += 1;
    if (row.kind === 'dialogue') dialogues += 1;
    if (!isFiniteNumber(row.at)) {
      dropped.push(`缺有限数时刻（kind=${row.kind}，text=${JSON.stringify(row.text)}）⇒ 不进痕迹`);
      continue;
    }
    const text = typeof row.text === 'string' ? row.text.trim() : '';
    if (text === '') {
      dropped.push(`空文本（kind=${row.kind}，at=${String(row.at)}）⇒ 不进痕迹`);
      continue;
    }
    if (row.kind === 'dialogue') {
      // **只取她主动说的**：真实对话那一轮没有 `origin:'idle'` ⇒ 不进痕迹（#66 ①里"她主动说的"那一支）。
      if (row.origin !== ABSENCE_DIALOGUE_ORIGIN) continue;
      proactive += 1;
    }
    if (!inWindow(row.at, from, to)) continue;
    kept.push({ at: row.at, kind: row.kind, text });
  }
  kept.sort((left, right) => (left.at - right.at) || (left.kind === right.kind ? 0 : left.kind === 'action' ? -1 : 1) || left.text.localeCompare(right.text));
  return {
    traces: kept,
    reading: {
      from, to, actions, dialogues, proactive,
      kept: kept.length,
      dropped,
    },
  };
}
