/**
 * core/idle/gate.ts —— **空闲触发**（软件开着 ＋ 他未说话 ⇒ 起一次循环）
 *
 * 口径：B-27 简报「触发：软件开着 + 他未说话（空闲）⇒ 起一次循环」；
 * spec `team/spec-idle-loop.md` §五③ 逐字：「空闲多久触发（设计未载；现值 1800 秒，团队构造）」。
 *
 * ## 数值纪律（本件不写数）
 * 触发秒数**不是本件常量**：`idleLimitSeconds` 必须由调用方注入（装配侧从数据件／参数面取）。
 * 本件只做一句判定；`null`（判不出上一次活动）**不当 0 用**、不当「一直空闲」用——如实返回 `due:false` 带原因。
 *
 * ## 判据
 * `idleSeconds = now − lastActivityAt`；`due = idleSeconds >= idleLimitSeconds`（**含等于**：到点即算空闲）。
 * 不读系统时间（`now` 传入）、不读盘、不调模型。
 */

/** 一次触发的判定入参（全注入）。 */
export interface IdleGateInput {
  /** 此刻（epoch 秒）。 */
  readonly now: number;
  /** 他最后一次说话／做事的时刻（epoch 秒）；`null`＝没有记录（判不出）。 */
  readonly lastActivityAt: number | null;
  /** 空闲到多久算空闲（秒）；**调用方注入**，本件不设默认值。 */
  readonly idleLimitSeconds: number;
}

/** 判定结果：`due` ＋ 空闲秒数（判不出 ⇒ `null`）＋ 一句话原因 ＋ 触发秒数的来源注记。 */
export interface IdleGateReading {
  readonly due: boolean;
  readonly idleSeconds: number | null;
  readonly idleLimitSeconds: number;
  readonly reason: string;
}

const fail = (message: string): never => { throw new Error(`[idle/gate] ${message}`); };

/**
 * 判一次「现在该不该起空闲循环」。
 * @throws 秒数非有限数／负数、`now` 非有限数 —— 抛（不补默认值、不按 0 顶）。
 */
export function idleGate(input: IdleGateInput): IdleGateReading {
  const { now, lastActivityAt, idleLimitSeconds } = input;
  if (!Number.isFinite(now)) fail(`now 必须是有限数（epoch 秒；实得 ${JSON.stringify(now) ?? 'undefined'}）`);
  if (!Number.isFinite(idleLimitSeconds) || idleLimitSeconds <= 0) {
    fail(`idleLimitSeconds 必须是 >0 的有限数（实得 ${JSON.stringify(idleLimitSeconds) ?? 'undefined'}；本件不设默认值，由调用方注入）`);
  }
  if (lastActivityAt === null) {
    return { due: false, idleSeconds: null, idleLimitSeconds, reason: '他最后一次活动的时刻没有记录 ⇒ 判不出空闲多久（不当「一直空闲」用，本次不起循环）' };
  }
  if (!Number.isFinite(lastActivityAt)) fail(`lastActivityAt 必须是有限数或 null（实得 ${JSON.stringify(lastActivityAt)}）`);
  const idleSeconds = now - lastActivityAt;
  if (idleSeconds < 0) fail(`lastActivityAt 在未来（idleSeconds=${String(idleSeconds)}）：时刻口径错，不按 0 夹取`);
  const due = idleSeconds >= idleLimitSeconds;
  return {
    due,
    idleSeconds,
    idleLimitSeconds,
    reason: due
      ? `空闲 ${String(idleSeconds)}s ≥ ${String(idleLimitSeconds)}s ⇒ 起一次空闲循环`
      : `空闲 ${String(idleSeconds)}s < ${String(idleLimitSeconds)}s ⇒ 还不到点`,
  };
}
