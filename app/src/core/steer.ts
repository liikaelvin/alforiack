/**
 * core/steer.ts —— 〔memory-v2·R10〕**插队一句话（steer）的队列语义**（纯函数，零 I/O）
 *
 * ## 出处
 * `docs/memory-v2.md` §10.7／§10.8：回忆要做**表现**、步数不限；这一路上用户**随时可以插一句话**。
 * 所有者 2026-12-01：「③ 你觉得能做就顺手做了」「参考 DSH 就是最好的示例」。
 *
 * ## DSH 的语义（本件照抄，不加料）
 * - **不打断正在生成的那一次调用**（技术上做不到，DSH 也不做）；
 * - 那句话作为**一条 user 消息**进**下一次**模型调用的上下文 —— 在 DSH 里就是「下一跳」；
 * - 她可以接着回忆、换方向，或者先回答你；选择权在她（我们不替她决定）。
 *
 * ## 本件只做「排队」这一件事
 * 队列本身**不进提示词、不编措辞**：`drain()` 吐出来的就是用户的原话，
 * 由 `core/retrieval-loop.ts` 原样作为 `{role:'user', content}` 推进这条流（不套壳、不加标签）。
 *
 * ## 纪律（每条都有自检）
 * 1. **只收非空串**（trim 后为空 ⇒ 拒收，不静默吞成空消息）；
 * 2. **单次 pull 有上限**（`STEER_PULL_MAX`），剩下的留到下一次 —— 不让一次插队把上下文顶爆；
 * 3. **相邻重复只算一次**（他连按两下回声），跨次不合并（那可能是真的说了两遍）；
 * 4. `drain()` **取走即清**：同一条不会被注入两次（注入两次＝她会以为你说了两遍）。
 */

/** 一次最多取走几条（超出的留到下一次调用）。 */
export const STEER_PULL_MAX = 3;

/** 一条插队消息（`at` 只作读数，不参与判定）。 */
export interface SteerMessage {
  readonly at: number;
  readonly text: string;
}

/** 拒收的原因（对得上 `push` 的返回）。 */
export type SteerRejectReason = 'empty' | 'no-window';

/** 队列的只读视图（给调用方读，不给改）。 */
export interface SteerQueueReading {
  readonly size: number;
  readonly texts: readonly string[];
}

/**
 * 一个插队队列。`push` 只收非空串；`drain` 取走即清。
 * （工厂函数而不是 class：与仓里其它纯件的写法一致，冻结返回值。）
 */
export interface SteerQueue {
  /** 收一条：成功 `true`；空串/非串 ⇒ `false`（**不抛**：用户点太快不该让后台炸）。 */
  readonly push: (text: unknown, at: number) => boolean;
  /** 取走至多 `max` 条（缺省 {@link STEER_PULL_MAX}）；取走即清。 */
  readonly drain: (max?: number) => readonly string[];
  /** 只看不取（读数用）。 */
  readonly reading: () => SteerQueueReading;
}

/** 造一个空队列。 */
export function createSteerQueue(): SteerQueue {
  let items: SteerMessage[] = [];
  const push = (text: unknown, at: number): boolean => {
    if (typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (trimmed === '') return false;
    const tail = items.length === 0 ? null : items[items.length - 1];
    // 相邻重复（他连点两下）只算一次；**不相邻的重复照收**（可能是真的说了两遍）。
    if (tail !== null && tail.text === trimmed) return true;
    items.push(Object.freeze({ at: Number.isFinite(at) ? at : 0, text: trimmed }));
    return true;
  };
  const drain = (max: number = STEER_PULL_MAX): readonly string[] => {
    if (!Number.isInteger(max) || max < 0) {
      throw new Error(`[steer] drain 的上限须为 ≥0 的整数：${JSON.stringify(max)}`);
    }
    const taken = items.slice(0, max);
    items = items.slice(taken.length);
    return Object.freeze(taken.map((item) => item.text));
  };
  const reading = (): SteerQueueReading => Object.freeze({
    size: items.length,
    texts: Object.freeze(items.map((item) => item.text)),
  });
  return Object.freeze({ push, drain, reading });
}
