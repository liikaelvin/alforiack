/**
 * core/turn-context.ts —— **回合对象（唯一载体）**
 *
 * 所有者指令：先把短期记忆落实（能生成一条短期记忆为准）＋缓存每轮一个文件、留 50 轮；**计算与记录同源**。
 * 口径：**每步只写自己那段**（同一个键重复写即抛错），**禁止整份覆盖**；轮末 `toJSON()` 交给落盘
 * （`app/runtime/turns/<turn>.json`）。本件**不含门槛数值**：判据线由调用方给，缺 ⇒ 判不了。
 */

import { readFileSync } from 'node:fs';

import { listTurnFiles } from './trace-store.js';

/** 一格数值段（对外只读视图）。 */
export type NumSection = Readonly<Record<string, number>>;

/**
 * **一段的交付**（`setSegment` 的唯一入参）：`produced`＝本段算出了值没有；`gaps`＝缺依据**逐条原因**（无缺 ⇒ `[]`，不许空着）；
 * `value`＝该段产出**原样**（不换形、不重算、不补默认值）。逐段写进 `segments[<步名>]`，**不是**逐格写数值。
 */
export interface SegmentDelivery {
  readonly produced: boolean;
  readonly gaps: readonly string[];
  readonly value?: unknown;
}

/** 段一览的一条（`segmentsSummary()` 用）：只有 `produced`／`gaps`／产出键名，不另算值。 */
export interface SegmentSummary {
  readonly produced: boolean;
  readonly gaps: readonly string[];
  readonly valueKeys: readonly string[];
}

/** `shock` 的两条判据线：`ratio`＝`r_d` 的线，`push`＝`max push_d` 的线（口径给定；本件不设默认值）。 */
export interface ShockThresholds { readonly ratio: number; readonly push: number; }

/** 冲击读数（`fired=null` ＝ **判不了**，与「没冲击」不是一回事）。 */
export interface ShockReading {
  readonly fired: boolean | null; readonly maxRatio: number | null; readonly maxPush: number | null;
  readonly thresholds: ShockThresholds | null; readonly gaps: readonly string[];
}

/** 一份回合对象：`turn`＋原样输入＋各步的段＋原子（小抄）。下游一律读它，不另建一份。 */
export class TurnContext {
  arousal: number | null = null;
  shock: ShockReading | null = null;
  /** 〔① 时间快照〕本轮「此刻」一行（装配侧给的原文；缺省 null ⇒ 不落格）。 */
  nowText: string | null = null;
  /** 合法未定（`null`）的原因码：`路径 → {code, why}`；盘上载体＝schema `nullEncoding` 的顶层 `nulls`（本件唯一序列化口），路径点号、数组 `[i]`。 */
  readonly #nulls: Record<string, { code: string; why?: string }> = {};
  readonly #atoms: unknown[] = [];
  readonly #box = {
    segments: {} as Record<string, SegmentDelivery>, derived: {} as Record<string, number>,
    appraisal: {} as Record<string, number>, pushes: {} as Record<string, number>,
    headrooms: {} as Record<string, number>, stiffness: {} as Record<string, number>,
    deltas: {} as Record<string, number>, composed: {} as Record<string, number>,
  };

  /** `snapshotFingerprint` 由调用方给（本件不算、不补默认值）。 */
  constructor(readonly turn: number, readonly input: Readonly<Record<string, unknown>>, readonly snapshotFingerprint: string) {}

  get segments(): Readonly<Record<string, SegmentDelivery>> { return this.#box.segments; }
  get derived(): NumSection { return this.#box.derived; } get appraisal(): NumSection { return this.#box.appraisal; }
  get pushes(): NumSection { return this.#box.pushes; } get headrooms(): NumSection { return this.#box.headrooms; }
  get stiffness(): NumSection { return this.#box.stiffness; } get deltas(): NumSection { return this.#box.deltas; }
  get composed(): NumSection { return this.#box.composed; }
  get atoms(): readonly unknown[] { return this.#atoms; } // 小抄等原子只追加；id 单调由写入方负责

  /**
   * 某一步**交付自己那一段**：`step`＝步名（如 `s5`），`delivery`＝该段产出＋缺依据原因。
   * **同名段只许写一次**：重写即抛（防覆盖）。**语义订正**（2026-10-19）：旧形 `setSegment(step, key, value)` 是段内逐格写数值、
   * 按「段内键」去重；现按「段名」去重、整段交付 —— 产出（`value`）原样写，缺依据（`gaps`）逐条写、不许空着。
   */
  setSegment(step: string, delivery: SegmentDelivery): this {
    if (step in this.#box.segments) throw new Error(`回合对象「segments.${step}」已写：同名段不可重写（防覆盖）`);
    if (!delivery.produced && delivery.gaps.length === 0) throw new Error(`回合对象「segments.${step}」缺依据未写原因：produced=false 时 gaps 不许为空`);
    this.#box.segments[step] = { produced: delivery.produced, gaps: [...delivery.gaps], ...(delivery.value === undefined ? {} : { value: delivery.value }) };
    return this;
  }
  /** 段一览（供缓存与调试）：逐段 `produced`／`gaps`／产出的键名；**不另算值**（与 `segments` 同源）。 */
  segmentsSummary(): Readonly<Record<string, SegmentSummary>> {
    const out: Record<string, SegmentSummary> = {};
    for (const [step, seg] of Object.entries(this.#box.segments)) {
      const value = seg.value;
      out[step] = { produced: seg.produced, gaps: seg.gaps, valueKeys: typeof value === 'object' && value !== null ? Object.keys(value) : [] };
    }
    return out;
  }
  setDerived(key: string, value: number): this { return this.#put(this.#box.derived, 'derived', key, value); }
  setAppraisal(key: string, value: number): this { return this.#put(this.#box.appraisal, 'appraisal', key, value); }
  setPush(key: string, value: number): this { return this.#put(this.#box.pushes, 'pushes', key, value); }
  setHeadroom(key: string, value: number): this { return this.#put(this.#box.headrooms, 'headrooms', key, value); }
  setStiffness(key: string, value: number): this { return this.#put(this.#box.stiffness, 'stiffness', key, value); }
  setDelta(key: string, value: number): this { return this.#put(this.#box.deltas, 'deltas', key, value); }
  setComposed(key: string, value: number): this { return this.#put(this.#box.composed, 'composed', key, value); }
  /** 当时的唤醒值（派生量已有）＋冲击读数：各由对应步写一次。 */
  setArousal(value: number): this { this.#once('arousal', this.arousal); this.arousal = value; return this; }
  setShock(reading: ShockReading): this { this.#once('shock', this.shock); this.shock = reading; return this; }
  addAtom(atom: unknown): this { this.#atoms.push(atom); return this; }
  /** 登记一处「该有值而值空」的原因码（`null` 必须带码；本方法只记码，值由对应步骤照实写 `null`）。码由调用方按 schema 四码给，本件不设默认码。 */
  setNull(path: string, code: string, why?: string): this {
    if (path in this.#nulls) throw new Error(`回合对象「nulls.${path}」已写：段内不可改（禁止整份覆盖）`);
    this.#nulls[path] = why === undefined ? { code } : { code, why }; return this;
  }

  #put(box: Record<string, number>, label: string, key: string, value: number): this {
    if (key in box) throw new Error(`回合对象「${label}.${key}」已写：段内不可改（禁止整份覆盖）`);
    box[key] = value; return this;
  }
  #once(label: string, current: unknown): void { if (current !== null) throw new Error(`回合对象「${label}」已写：段内不可改（禁止整份覆盖）`); }

  /** 轮末整份序列化（同一份对象，不另算；`JSON.stringify(ctx)` 自动走这里）。 */
  toJSON() {
    return { turn: this.turn, input: this.input, snapshotFingerprint: this.snapshotFingerprint,
      segments: this.#box.segments, derived: this.#box.derived, appraisal: this.#box.appraisal,
      pushes: this.#box.pushes, headrooms: this.#box.headrooms, stiffness: this.#box.stiffness,
      deltas: this.#box.deltas, composed: this.#box.composed,
      // 〔① 时间快照〕这一轮的「此刻」一行（没有就不落格；回放历史用它，而不是"现在"）
      ...(this.nowText === null ? {} : { nowText: this.nowText }),
      shock: this.shock, arousal: this.arousal, atoms: [...this.#atoms], nulls: { ...this.#nulls } };
  }
}
/** 轮末落盘的形状（`toJSON()` 的返回；落盘侧照此写 `app/runtime/turns/<turn>.json`）。 */
export type TurnContextJson = ReturnType<TurnContext['toJSON']>;

/** `shock` 判据：`r_d = push_d ÷ headroom_d`，`shock = (max r_d ≥ ratio) ∧ (max push ≥ push)`。
 *  **同源**：只读本对象已写的 `pushes`／`headrooms`，不另算一份；缺 headroom 或 ≤0 的维跳过并记 gap（不按 0 顶）。 */
/** 判一次并**写回**本对象（`setShock` 的产品调用点）：已写 ⇒ 直接读它（同源，不重判）。 */
export function judgeShockInto(ctx: TurnContext, thresholds: ShockThresholds | null): ShockReading {
  const cached = ctx.shock; if (cached !== null) return cached;
  const reading = judgeShock(ctx, thresholds); ctx.setShock(reading); return reading;
}

/** 唤醒写回（`setArousal` 的产品调用点）：非有限数 ⇒ 不写、不补 0（`null`≠0）；已写 ⇒ 不重写。 */
export function recordArousal(ctx: TurnContext, value: number | null): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && ctx.arousal === null) ctx.setArousal(value);
  return ctx.arousal;
}

export function judgeShock(ctx: TurnContext, thresholds: ShockThresholds | null): ShockReading {
  const gaps: string[] = []; const rows = Object.entries(ctx.pushes); const ratios: number[] = [];
  for (const [dim, push] of rows) {
    const headroom = ctx.headrooms[dim];
    if (headroom === undefined || headroom <= 0) { gaps.push(`「${dim}」headroom 缺或 ≤0 ⇒ r_d 无定义，该维不参与`); continue; }
    ratios.push(push / headroom);
  }
  const maxPush = rows.length === 0 ? null : Math.max(...rows.map(([, value]) => value));
  const maxRatio = ratios.length === 0 ? null : Math.max(...ratios);
  if (thresholds === null) gaps.push('两条判据线未给 ⇒ 冲击判不了（本件不设默认门槛）');
  else if (maxRatio === null || maxPush === null) gaps.push('推动量或比值缺 ⇒ 冲击判不了');
  const fired = thresholds === null || maxRatio === null || maxPush === null ? null : maxRatio >= thresholds.ratio && maxPush >= thresholds.push;
  return { fired, maxRatio, maxPush, thresholds, gaps };
}

/**
 * **读上一轮**（硬口径 2）：`turnsDir` 里 turn 最大的那个文件＝上一轮（含出生基线 `0000.json`；
 * 名单与编号口径复用 `trace-store` 的 `listTurnFiles`，不另立一套）。**读不到 ⇒ 明说**：
 * `{kind:'no-previous', reason:'无上一轮，按初始化基线'}`——**不静默当 0／不假装空回合**。
 * 文件在但读不出（非 JSON／不是对象）⇒ **真抛**：坏缓存不算「没有上一轮」。本件不算差值、不判冲击。
 * `at` 只取文件自己的 `at` 字段（出生基线有；**普通回合的时刻在 `file.input.atEpochSeconds`**，本件不挪不改，缺 ⇒ `null`）。
 */
export type LastTurnReading =
  | { readonly kind: 'previous'; readonly turn: number; readonly path: string; readonly at: number | null; readonly file: Readonly<Record<string, unknown>> }
  | { readonly kind: 'no-previous'; readonly reason: typeof NO_PREVIOUS_REASON };

/** 「没有上一轮」的唯一说法（读侧与报告共用同一句，不各写一份）。 */
export const NO_PREVIOUS_REASON = '无上一轮，按初始化基线' as const;

/** 最近一轮缓存；`turnsDir` 缺目录 ⇒ 同「没有上一轮」（首次初始化前就是这个状态）。 */
export function readLastTurn(turnsDir: string): LastTurnReading {
  const files = listTurnFiles(turnsDir);
  const last = files[files.length - 1];
  if (last === undefined) return { kind: 'no-previous', reason: NO_PREVIOUS_REASON };
  const raw: unknown = JSON.parse(readFileSync(last.path, 'utf8'));
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error(`[turn-context] 上一轮缓存不是对象：${last.path}`);
  const file = raw as Record<string, unknown>;
  const at = typeof file['at'] === 'number' && Number.isFinite(file['at']) ? file['at'] : null; // 缺 ⇒ null（不写 0 冒充「时刻 0」）
  return { kind: 'previous', turn: last.turn, path: last.path, at, file };
}
