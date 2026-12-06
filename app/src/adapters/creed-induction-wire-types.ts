/**
 * adapters/creed-induction-wire-types.ts —— 信念链的对外读数形状与入参（含底色／13 轴回写面）。
 */

import type { AxisRebaseReading, AxisRecomputeReading, RebaseReading, RecomputeReading } from '../core/memory/creed-growth.js';
import type { OmenPushSet } from '../core/memory/omen.js';

/** 读数落点（一行一步；追加写）。 */
export const CREED_INDUCTION_READINGS_FILE = 'app/runtime/readings/creed-induction.jsonl';

/** 模型口（三个阶段同签名，按 `stage` 分派；本件不新造客户端）。 */
export type CreedStageAskModel = (request: {
  readonly stage: 'recommend' | 'elect' | 'growth';
  readonly prompt: string;
  readonly promptVersion: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  readonly attempt: number;
}) => Promise<string> | string;

/** `runCreedInduction` 的入参。 */
export interface CreedInductionInput {
  /** 本轮时刻（epoch 毫秒；本件不读时钟）。 */
  readonly now: number;
  /** 模型口（推荐／选举／成长三阶段由它分派）。 */
  readonly askModel: CreedStageAskModel;
  /** 这一轮的推动量（征兆 ①／③ 的输入；缺 ⇒ 这两类征兆判不出来，读数点名）。 */
  readonly pushes?: OmenPushSet;
  /** 只看这些桩（缺省＝库里全部有经历的桩；按整理链给的「本时段动过的桩」传更省）。 */
  readonly pegIds?: readonly string[];
  readonly storeFile?: string;
  readonly configFile?: string;
  readonly omenFile?: string;
  readonly readingsFile?: string;
  /** 感情基座（断面 `character.affectionBase`；底色重算的输入。缺 ⇒ 不重算，读数点名）。 */
  readonly affectionBase?: Readonly<Record<string, number>>;
  /**
   * 〔R109〕13 轴的**初始值**（断面顶层 `initParams.axes`，逐根 −100…+100）。缺 ⇒ 不重算轴值，读数点名
   * （不按 0 顶、不拿 `classId` 现算一份）。
   */
  readonly initAxes?: Readonly<Record<string, number>>;
  /**
   * 〔R109〕13 轴的**当前值**（断面顶层 `initParams.axisValues`）。缺（R109 之前的断面）⇒ 从初始值按
   * **换核前的核心集**现算一份当基线（`init + Σ旧核`），不按 0 顶。
   */
  readonly axisValues?: Readonly<Record<string, number>>;
}

/** 一个桩上走一步的读数（每步一行）。 */
export interface CreedStepReading {
  readonly step: '征兆' | '推荐' | '选举' | '计票' | '升核心' | '成长' | '底色重算' | '轴重算';
  readonly peg: string | null;
  /** 这一步的结论（人话）。 */
  readonly result: string;
  /** 可复核的数（票数／门槛／天数／差值…）；没有数的步骤为空对象。 */
  readonly numbers: Readonly<Record<string, unknown>>;
}

/** `runCreedInduction` 的读数。 */
export interface CreedInductionReading {
  readonly called: boolean;
  /** 库文件是否被写过。 */
  readonly wrote: boolean;
  readonly steps: readonly CreedStepReading[];
  /** 这一轮立住的信念（id ＋ 断言 ＋ 票数）。 */
  readonly standing: readonly {
    readonly creedId: string;
    readonly peg: string;
    readonly claim: string;
    readonly supports: number;
    readonly counters: number;
    readonly generality: string;
  }[];
  /** 这一轮落选的猜测（id 无、断言有）。 */
  readonly guesses: readonly { readonly peg: string; readonly claim: string; readonly reason: string | null }[];
  /** 这一轮新进核心集的信念 id。 */
  readonly promotedNew: readonly string[];
  /** 成长评价：每条信念的 `affectionPush`（逐维）。 */
  readonly growth: readonly {
    readonly creedId: string;
    readonly push: Readonly<Record<string, number>>;
    readonly why: string;
    readonly attempts: number;
  }[];
  /** 底色重算读数（`base ＋ Σ push` 的落点；= `affectionWrite` 的同一份数，形状沿用 `RecomputeReading`）。 */
  readonly affectionRecompute: RecomputeReading | null;
  /** 底色重算前后的逐维差值（只有动的维）。 */
  readonly affectionDelta: Readonly<Record<string, number>>;
  /**
   * 〔R68〕**底色回写**：本次换核／升核算出的新基座 ＋ 来路（`ascension`／`core-swap`）。
   * `null` ＝ 这一轮核心集没变（或基座没给）⇒ **一格不写**（抖动那一轮走的就是这里）。
   * 写完盘的是**入口**（`adapters/ui-api.ts`）；本件只交读数，不写断面。
   */
  readonly affectionWrite: AffectionWriteBack | null;
  /**
   * 〔R109〕**13 轴重算读数**（`轴值 = 初始值 ＋ Σ 有效核心记忆在该轴的增量`；`null` ＝ 初始值没给／核心集空 ⇒
   * 这一轮不重算轴值，`steps` 里逐条点名原因）。
   */
  readonly axesRecompute: AxisRecomputeReading | null;
  /** 〔R109〕13 轴前后差值（只有动的轴；与 `axesRecompute` 同一份数）。 */
  readonly axesDelta: Readonly<Record<string, number>>;
  /**
   * 〔R109〕**轴值回写**：本次升核／换核算出的新轴值 ＋ 来路。
   * `null` ＝ 这一轮核心集没变（或轴初始值没给）⇒ **一格不写**（抖动那一轮走的就是这里）。
   */
  readonly axesWrite: AxisWriteBack | null;
  readonly readingsFile: string;
}

/** 〔R68〕一次「底色回写」的来路与读数（写盘归入口，本件只算、只交）。 */
export interface AffectionWriteBack {
  /** 来路：升核＝`ascension`；换核（`promotion.successions` 非空）＝`core-swap`。两者都在 `BASE_WRITE_SOURCES` 里。 */
  readonly source: 'ascension' | 'core-swap';
  /** 换核前的基座（逐维原值）。 */
  readonly before: Readonly<Record<string, number>>;
  /** 换核后的基座（＝`affection`）。 */
  readonly after: Readonly<Record<string, number>>;
  /** 换核前后的核心集 id（写进读数，便于「移除谁／加入谁」对账）。 */
  readonly coreBefore: readonly string[];
  readonly coreAfter: readonly string[];
  /** 换核重算的完整读数（removed／added／skipped／noop）。 */
  readonly rebase: RebaseReading;
  /** 沿革：本次被顶掉的旧核（复用 R61b 的 `promotion.successions`，**不另建第二份**）。 */
  readonly successions: readonly { readonly face: string; readonly oldId: string; readonly newId: string; readonly why: string }[];
}

/**
 * 〔R109〕一次「13 轴回写」的来路与读数（写盘归入口，本件只算、只交）。
 * 形状与 {@link AffectionWriteBack} 逐项对齐：同一套来路闸、同一套「移除旧核＋加入新核」。
 */
export interface AxisWriteBack {
  /** 来路：升核＝`ascension`；换核＝`core-swap`。两者都在 `BASE_WRITE_SOURCES` 里（与底色共用一张表）。 */
  readonly source: 'ascension' | 'core-swap';
  /** 改写前的 13 轴当前值。 */
  readonly before: Readonly<Record<string, number>>;
  /** 改写后的 13 轴当前值。 */
  readonly after: Readonly<Record<string, number>>;
  readonly coreBefore: readonly string[];
  readonly coreAfter: readonly string[];
  /** 换核重算的完整读数（removed／added／skipped／noop）。 */
  readonly rebase: AxisRebaseReading;
  readonly successions: readonly { readonly face: string; readonly oldId: string; readonly newId: string; readonly why: string }[];
}
