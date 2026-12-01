/**
 * core/catchup/run.ts —— **`catchUp(t1, t2, state)`：事后诸葛亮**（#59／#60 的主入口）
 *
 * ## 四步（与 #59 ①② 逐条对应）
 * 1. **枚举** `(t1, t2]` 内「该发生的时刻」（`moments.ts`；时间升序）；
 * 2. **连续量闭式一次算**（`continuous.ts`；不逐步迭代 ⇒ 不积累舍入）；
 * 3. **离散动作按顺序补执行**（`actions.ts`；每个时刻一行，**不许跳过而不记账**）；
 * 4. **幂等**：同一 `(t1, t2]` ＋ 同一状态 ⇒ 逐位同产物（`fingerprint` 是 sha256，可直接对拍）。
 *
 * ## 〔B-25／`DECISIONS #62`〕在第 3 步之前插一道**内容闸**
 * 所有者逐字：「整理甚至都没发生过。因为内容不够一次整理的。」
 * ⇒ 每个时刻在**调处理器之前**先问 `content.ts:gateOfMoment`：
 * - `executed`（有内容）⇒ 照旧调处理器、算一轮、结果留存；
 * - `noop`（没内容）⇒ **处理器一次都不调用**，只写一行 `gate:'noop'` 的账（`outcome.produced=0`、
 *   `signal=null`、`trace:'none'`）并只进 {@link CatchUpGateReading} 的计数。
 *   **不写摘要、不写轮档、不进界面痕迹**——这三件事在本件里本来没有写口，闸把「会不会交出去」也一并掐了。
 * - 整理一旦真执行（过闸且既有三前置判「该整理」）⇒ 那批内容**算被消化**，本窗口后续边界点看到 0 条 ⇒ `noop`
 *   （「一次空白只整理一次」不是靠数量上限，是靠内容被消费掉）。
 *
 * ## 纪律
 * - **不新增定时器**：本件没有任何定时器调用、没有节拍，一切由调用方给的两个时刻驱动；
 * - `alreadyApplied` 只作读数，**不进指纹**（重跑不改产物）；
 * - 不读钟、不读盘、不写盘；不自己发信号（`actions.ts` 只把信号名交出去，接线归装配层）。
 */

import { createHash } from 'node:crypto';
import { catchUpKeyOf, enumerateMoments } from './moments.js';
import { continuousReadingOf } from './continuous.js';
import { DEFAULT_HANDLERS } from './actions.js';
import { CONTENT_MIN_ITEMS, gateOfMoment } from './content.js';
import { MOMENT_KINDS } from './types.js';
import type {
  CatchUpActionRow,
  CatchUpGateReading,
  CatchUpMoment,
  CatchUpNoopRow,
  CatchUpResult,
  CatchUpState,
  MomentKind,
} from './types.js';
import type { ActionHandler, CatchUpHandlers } from './actions.js';

/** `catchUp` 的可选注入（不给就用默认处理器集：五类齐、缺料即 `applied=false` ＋ 理由）。 */
export interface CatchUpOptions {
  readonly handlers?: CatchUpHandlers;
}

/** 逐位稳定的串行化（键按字典序排；数组保序）——指纹的前提。 */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => (left < right ? -1 : left > right ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${stableStringify(item)}`).join(',')}}`;
}

/** 产物指纹（sha256 over 稳定串；同一产物 ⇒ 同一指纹，改一个字符就变）。 */
export function fingerprintOf(value: unknown): string {
  return createHash('sha256').update(stableStringify(value), 'utf8').digest('hex');
}

/** 只枚举、不执行（「补演清单」的第一步；排读数的 plan 用它）。 */
export function catchUpPlan(input: {
  readonly from: number;
  readonly to: number;
  readonly state: CatchUpState;
}): { readonly moments: readonly CatchUpMoment[]; readonly gaps: readonly string[]; readonly key: string } {
  const { from, to, state } = input;
  const enumerated = enumerateMoments({ from, to, state });
  return { moments: enumerated.moments, gaps: enumerated.gaps, key: catchUpKeyOf(from, to) };
}

/** 逐类计数（`MOMENT_KINDS` 全列，缺的写 0 —— 结构性计数）。 */
function emptyByKind(): Record<MomentKind, { executed: number; noop: number }> {
  return Object.fromEntries(MOMENT_KINDS.map((kind) => [kind, { executed: 0, noop: 0 }])) as Record<
    MomentKind,
    { executed: number; noop: number }
  >;
}

/**
 * 〔B-25〕**过内容闸 ＋ 按时间顺序补执行**（`moments` 已是时间升序 ⇒ 顺序＝时间顺序）。
 *
 * 闸在**处理器之前**：`noop` 的时刻**不调处理器**（所以不可能有产物、不可能交出信号、不可能落痕），
 * 只写一行账并进计数。整理一旦真执行，就把「未整理内容」清零 ⇒ 同一段空白里后续边界点必然是 `noop`。
 */
function runActions(input: {
  readonly moments: readonly CatchUpMoment[];
  readonly from: number;
  readonly to: number;
  readonly state: CatchUpState;
  readonly handlers: CatchUpHandlers;
}): { readonly rows: readonly CatchUpActionRow[]; readonly gate: CatchUpGateReading } {
  const minItems = input.state.contentPolicy?.minItems;
  const byKind = emptyByKind();
  const noopRows: CatchUpNoopRow[] = [];
  const rows: CatchUpActionRow[] = [];
  let pendingTurns = input.state.pendingTurns ?? 0;
  let pendingEvents = input.state.pendingEvents ?? 0;
  let executed = 0;
  let noop = 0;
  let tidyCount = 0;
  let summary = 0;
  let interfaceTraces = 0;

  for (const moment of input.moments) {
    const verdict = gateOfMoment({ kind: moment.kind, unprocessedTurns: pendingTurns, unprocessedEvents: pendingEvents, minItems });
    if (verdict.gate === 'noop') {
      noop += 1;
      byKind[moment.kind].noop += 1;
      noopRows.push({
        at: moment.at,
        kind: moment.kind,
        ref: moment.ref,
        action: verdict.action,
        content: verdict.content,
        minItems: verdict.minItems,
        why: verdict.why,
      });
      rows.push({
        at: moment.at,
        kind: moment.kind,
        ref: moment.ref,
        // 处理器**没有被调用**：这一格写清，免得读账的人以为「调了但判 false」。
        handler: `${moment.kind}处理器（未调用：内容闸 noop）`,
        gate: 'noop',
        gateWhy: verdict.why,
        trace: 'none',
        outcome: { applied: false, detail: `内容闸 noop——${verdict.why}`, produced: 0, signal: null },
      });
      continue;
    }
    const handler: ActionHandler = input.handlers[moment.kind];
    const outcome = handler({ moment, from: input.from, to: input.to, state: input.state });
    executed += 1;
    byKind[moment.kind].executed += 1;
    rows.push({
      at: moment.at,
      kind: moment.kind,
      ref: moment.ref,
      handler: `${moment.kind}处理器`,
      gate: 'executed',
      gateWhy: verdict.why,
      trace: verdict.trace,
      outcome,
    });
    // 痕迹只认「过闸且真有动作落地」的行：noop 行根本走不到这里。
    if (verdict.trace === 'trace' && outcome.applied) {
      summary += 1;
      if (outcome.signal !== null) interfaceTraces += 1;
    }
    if (verdict.action === '时段整理' && outcome.applied) {
      tidyCount += 1;
      // 整理把「未整理对话／事件」消化掉 ⇒ 本窗口后续边界点看到 0 条 ⇒ noop（#62「没内容就不做事」）。
      pendingTurns = 0;
      pendingEvents = 0;
    }
  }

  const notes: string[] = [];
  notes.push(
    minItems === undefined
      ? `门槛用数据件镜像值 content.ts:CONTENT_MIN_ITEMS=${String(CONTENT_MIN_ITEMS)}（state.contentPolicy 未注入；数据件＝app/data/lifecycle-params.json:catchupContentMinItems，团队构造·待确认）`
      : `门槛由调用方注入 minItems=${String(minItems)}（数据件＝app/data/lifecycle-params.json:catchupContentMinItems）`,
  );
  notes.push('轮档条数结构性为 0：补演器没有写轮档口（轮档由 `main.io.writeTurn` 落；`_tmp/b25/check-b25.mjs` 的 ⑥ 扫本目录写盘 API 命中 0）');
  notes.push('noop 只进本读数：不写摘要、不写轮档、不进界面痕迹（`trace` 恒 none、`produced` 恒 0、`signal` 恒 null）');

  return {
    rows,
    gate: {
      executed,
      noop,
      byKind,
      tidyCount,
      traces: { summary, roundRecord: 0, interface: interfaceTraces },
      noopRows,
      notes,
    },
  };
}

/**
 * **`catchUp(t1, t2, state)`** —— 把 `(t1, t2]` 快速捋一遍。
 * @throws 跨度不合法（非整数秒／倒流）／连续量的换算或曲线参数不合法（坏输入不静默收下）
 */
export function catchUp(t1: number, t2: number, state: CatchUpState, options: CatchUpOptions = {}): CatchUpResult {
  const plan = catchUpPlan({ from: t1, to: t2, state });
  const continuous = continuousReadingOf({ from: t1, to: t2, moments: plan.moments, continuous: state.continuous });
  const gated = runActions({ moments: plan.moments, from: t1, to: t2, state, handlers: options.handlers ?? DEFAULT_HANDLERS });
  const applied = state.applied ?? [];
  const alreadyApplied = applied.includes(plan.key);
  const product = {
    from: t1,
    to: t2,
    moments: plan.moments,
    actions: gated.rows,
    gate: gated.gate,
    continuous,
  };
  const gaps = [...plan.gaps, ...continuous.gaps];
  return {
    ...product,
    key: plan.key,
    alreadyApplied,
    fingerprint: fingerprintOf(product),
    gaps,
  };
}
