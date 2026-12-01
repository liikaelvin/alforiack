/**
 * core/catchup/content.ts —— 〔B-25〕**内容闸**：没内容就不做事、不留痕迹
 *
 * ## 所有者定稿（逐字，`DECISIONS #62`）
 * 「整理甚至都没发生过。因为内容不够一次整理的。你懂吗」
 *
 * ## 本件只回答一个问题
 * 每个检查点**在执行任何动作之前**先问一句：**有没有该处理的内容？**
 * ```
 * 有   ⇒ 执行（算一轮，结果留存）
 * 没有 ⇒ **不做**；记 noop（只进计数读数，**不写摘要、不写轮档、不进界面痕迹**）
 * ```
 * 「内容」按动作分别定（本件逐条落地，不四舍五入成同一个判据）：
 *
 * | 动作 | 内容是什么 | 判据 |
 * |---|---|---|
 * | 时段整理 | 未整理的对话／事件 | `pendingTurns + pendingEvents ≥ minItems` |
 * | 睡眠巩固 | 同上；且**只在「醒来」点判**（醒来点由 `moments.ts` 枚举，结构上已保证） | 同上 |
 * | 自主发言 | 新念头／新状态 | `newThoughts + newStateChanges ≥ minItems`；无 ⇒ noop |
 * | 作息记账 | 这是「打点」本身（不是内容驱动） | 一律执行，但痕迹等级＝`log`（**仅日志级**，不进摘要／轮档／界面） |
 *
 * ## 阈值
 * SPEC 逐字只给方向（「≥ 一条才算有内容」），**没给条数** ⇒ 门槛住数据件
 * `app/data/lifecycle-params.json:catchupContentMinItems`（标「团队构造·待确认」），代码里只有**镜像常量**
 * {@link CONTENT_MIN_ITEMS}（`_tmp/b25/check-b25.mjs` 的 T1 逐项比对数据件与镜像，不同即红）。
 * 调用方经 `CatchUpState.contentPolicy.minItems` 注入；不注入 ⇒ 用镜像值并在读数里写明用了哪一个。
 *
 * ## 纪律
 * 纯函数：不读钟、不读盘、不写盘、不设定时器；缺值／坏值一律抛（**不猜**），「没有」必须给出可复算的理由。
 * 本件**不执行**任何动作：只回答「有没有内容」，执行仍在 `run.ts`（gate 为 `executed` 时才调处理器）。
 */

import type { GateVerdict, MomentKind, TraceClass } from './types.js';

/**
 * 阈值镜像（数据件 `app/data/lifecycle-params.json:catchupContentMinItems`，团队构造·待确认）。
 * SPEC 逐字「未整理对话/事件 **≥ 一条**才算有内容」⇒ 镜像值 1；改口径只改数据件＋这一行（检件 T1 比对着）。
 */
export const CONTENT_MIN_ITEMS = 1;

/** 四类动作（＝SPEC 的四条「按动作分别定内容」）。 */
export const CONTENT_ACTIONS = ['时段整理', '睡眠巩固', '自主发言', '作息记账'] as const;

/** 动作名。 */
export type ContentAction = (typeof CONTENT_ACTIONS)[number];

/** 一个时刻种类的动作归属；`null` ⇒ 本类不走内容闸（见 {@link ACTION_OF_MOMENT} 的 `期待到期`）。 */
export const ACTION_OF_MOMENT: Readonly<Record<MomentKind, ContentAction | null>> = Object.freeze({
  作息醒来: '作息记账',
  作息入睡: '作息记账',
  时段边界: '时段整理',
  睡眠巩固: '睡眠巩固',
  期待到期: null,
});

function fail(message: string): never {
  throw new Error(`[catchup/content] ${message}`);
}

const isNonNegativeInteger = (value: number): boolean => Number.isInteger(value) && value >= 0;

/** 计数项：缺（`undefined`）⇒ 0（并列进理由）；给了但坏（负／非整数／非数）⇒ **抛**（不静默收下）。 */
function countOf(value: number | undefined, name: string): number {
  if (value === undefined) return 0;
  if (typeof value !== 'number' || !isNonNegativeInteger(value)) {
    fail(`内容计数 ${name} 必须是非负整数（收到 ${JSON.stringify(value)}）：不给就是 0，给了就得是条数`);
  }
  return value;
}

/** 门槛：缺 ⇒ 镜像值；给了但非正整数 ⇒ 抛（不拿 0 当「永远有内容」）。 */
function minItemsOf(value: number | undefined): number {
  if (value === undefined) return CONTENT_MIN_ITEMS;
  if (typeof value !== 'number' || !Number.isInteger(value) || !(value > 0)) {
    fail(`内容闸门槛 minItems 必须是正整数（既非数据件 lifecycle-params.json:catchupContentMinItems 的值，也不许 0 冒充「永远有」）：收到 ${JSON.stringify(value)}`);
  }
  return value;
}

/** 一次「有没有内容」的问与答（**执行前**问，答案决定做不做）。 */
export interface ContentQuestion {
  readonly action: ContentAction;
  /** 未整理的对话轮数（缺 ⇒ 0）。 */
  readonly unprocessedTurns?: number;
  /** 未整理的事件条数（缺 ⇒ 0）。 */
  readonly unprocessedEvents?: number;
  /** 自主发言：新念头（缺 ⇒ 0）。 */
  readonly newThoughts?: number;
  /** 自主发言：新状态变化（缺 ⇒ 0）。 */
  readonly newStateChanges?: number;
  /** 门槛（缺 ⇒ {@link CONTENT_MIN_ITEMS}）。 */
  readonly minItems?: number;
}

/** 答案：有没有内容 ＋ 可复算的理由 ＋ 有内容时**允许落下**的痕迹等级。 */
export interface ContentAnswer {
  readonly action: ContentAction;
  readonly hasContent: boolean;
  /** 该动作眼前的「内容」条数（＝判据左边；不是产物条数）。 */
  readonly items: number;
  readonly minItems: number;
  /** 理由（带条数与门槛，能照着复算）。 */
  readonly why: string;
  /** 有内容 ⇒ 允许落痕；没内容 ⇒ 恒 `'none'`（结构性保证 noop 不留痕）。 */
  readonly trace: TraceClass;
}

/**
 * **有没有该处理的内容**（本件的唯一判据）。
 * @throws 计数给了坏值／门槛非正整数
 */
export function hasContent(question: ContentQuestion): ContentAnswer {
  const minItems = minItemsOf(question.minItems);
  const turnsPart = `未整理对话 ${String(countOf(question.unprocessedTurns, 'unprocessedTurns'))} 条`;
  const eventsPart = `未整理事件 ${String(countOf(question.unprocessedEvents, 'unprocessedEvents'))} 条`;
  const thoughtsPart = `新念头 ${String(countOf(question.newThoughts, 'newThoughts'))} 条`;
  const statesPart = `新状态 ${String(countOf(question.newStateChanges, 'newStateChanges'))} 条`;

  switch (question.action) {
    case '作息记账': {
      // 「这是打点本身」：不是内容驱动 ⇒ 一律执行；但它**不产生痕迹**（仅日志级）。
      return {
        action: question.action,
        hasContent: true,
        items: 1,
        minItems,
        why: `作息记账＝「打点」本身（不按内容判）：执行，但痕迹等级＝log（不写摘要、不写轮档、不进界面；#62 只约束「整理／巩固／发言」三类）`,
        trace: 'log',
      };
    }
    case '时段整理':
    case '睡眠巩固': {
      const items = countOf(question.unprocessedTurns, 'unprocessedTurns') + countOf(question.unprocessedEvents, 'unprocessedEvents');
      const hasContentNow = items >= minItems;
      return {
        action: question.action,
        hasContent: hasContentNow,
        items,
        minItems,
        why: hasContentNow
          ? `${question.action}：有内容（${turnsPart}＋${eventsPart}＝${String(items)} 条 ≥ 门槛 ${String(minItems)} 条）⇒ 执行`
          : `${question.action}：**没内容**（${turnsPart}＋${eventsPart}＝${String(items)} 条 < 门槛 ${String(minItems)} 条）⇒ 不做（noop：不写摘要、不写轮档、不进界面痕迹）`,
        trace: hasContentNow ? 'trace' : 'none',
      };
    }
    case '自主发言': {
      const items = countOf(question.newThoughts, 'newThoughts') + countOf(question.newStateChanges, 'newStateChanges');
      const hasContentNow = items >= minItems;
      return {
        action: question.action,
        hasContent: hasContentNow,
        items,
        minItems,
        why: hasContentNow
          ? `自主发言：有内容（${thoughtsPart}＋${statesPart}＝${String(items)} 条 ≥ 门槛 ${String(minItems)} 条）⇒ 发`
          : `自主发言：**没内容**（${thoughtsPart}＋${statesPart}＝${String(items)} 条 < 门槛 ${String(minItems)} 条）⇒ 不发（noop）`,
        trace: hasContentNow ? 'trace' : 'none',
      };
    }
    default: {
      const never: never = question.action;
      return fail(`不认识的动作：${String(never)}（四类之外不猜内容定义）`);
    }
  }
}

/** 一个检查点的闸结论（`run.ts` 逐行取用；`gate==='noop'` ⇒ **不调处理器**）。 */
export interface MomentGate {
  readonly gate: GateVerdict;
  /** 该时刻归属的动作；`null` ⇒ 不走内容闸（`期待到期`：那条期待本身就是待处理内容）。 */
  readonly action: ContentAction | null;
  readonly content: number;
  readonly minItems: number;
  readonly why: string;
  readonly trace: TraceClass;
}

/**
 * **`(t1, t2]` 里一个检查点的闸**（执行前问一次）。
 * - `作息醒来`／`作息入睡` ⇒ 打点本身：执行、痕迹 `log`；
 * - `时段边界` ⇒ 时段整理；`睡眠巩固` ⇒ 睡眠巩固（结构上只出现在醒来点）；
 * - `期待到期` ⇒ 不走闸（`expectationDueMomentsOf` 只会在「真有到期时刻」时排它；落空与否仍由既有 `judgeRelapse` 判）。
 */
export function gateOfMoment(input: {
  readonly kind: MomentKind;
  readonly unprocessedTurns?: number;
  readonly unprocessedEvents?: number;
  readonly minItems?: number;
}): MomentGate {
  const action = ACTION_OF_MOMENT[input.kind];
  const minItems = minItemsOf(input.minItems);
  if (action === null) {
    return {
      gate: 'executed',
      action: null,
      content: 1,
      minItems,
      why: `${input.kind}：不走内容闸——清单里出现它本身意味着「有一条待兑现的期待到期了」（内容即那条期待），做不做仍由既有 judgeRelapse 判`,
      trace: 'trace',
    };
  }
  const answer = hasContent({
    action,
    unprocessedTurns: input.unprocessedTurns,
    unprocessedEvents: input.unprocessedEvents,
    minItems,
  });
  return {
    gate: answer.hasContent ? 'executed' : 'noop',
    action,
    content: answer.items,
    minItems: answer.minItems,
    why: answer.why,
    trace: answer.trace,
  };
}
