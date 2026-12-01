/**
 * core/cycle-context.ts —— **周期上下文**：一个周期内不刷新，周期末一次性更新
 *
 * 口径：`team/spec-context-retrieval.md` §8.1「我们上下文不是每轮调用模型更新，而是一次从刺激到
 * 表达完成后更新」⇒ 一次「刺激 → 评价 → 检索 → 表达」是**一个周期**；**周期内上下文不刷新**；
 * **周期结束后一次性更新**。§3 流程也写死「表达层第一轮只收到：提示词 ＋ 状态断面」。
 *
 * ## 本件只做三件事（纯内存件，不读盘、不写盘、不调模型）
 * 1. `openCycle(...)`：把**固定部分**（提示词 ＋ 状态断面）在一开周期时就**冻结**下来；
 * 2. `readFrozen()`：周期内每次取都是**同一份**（正文与指纹逐字相同；上游再改也影响不到已冻结的这份）；
 * 3. `closeCycle()`：周期末**一次性**交出本周期上下文并推进；**未调用前不推进**（幂等：第二次 no-op 并记原因）。
 *
 * ## 指纹
 * `fingerprint` ＝ 冻结正文的 sha256（同 `adapters/ui-api.ts`／`cli/connect.ts` 的既有手法：`sha256(text)`，
 * 不另立第二套摘要口径）。正文＝**固定顺序**的「段 id ＋ 段正文」逐行拼接（顺序由 `CYCLE_SECTION_IDS` 定死），
 * 所以同一份固定部分的指纹**恒定**，换了任意一段内容 ⇒ 指纹必变（仪器里有正控制）。
 *
 * ## 缺段纪律
 * `openCycle` 里七段状态断面**缺任一段**（`undefined`／不是字符串）⇒ **抛并点名**缺哪段；
 * 空串**允许**（空串是「这一段本轮确实没有」，与「没有给这一段」不是一回事），照原样进正文与指纹。
 */
import { createHash } from 'node:crypto';

/** 固定部分里的**状态断面**七段（顺序即正文与指纹里的顺序；id 与 `prompt/render.ts` 的段 id 同一套叫法）。 */
export const CYCLE_SECTION_IDS = ['persona', 'emotion', 'affection', 'derived', 'expression', 'world', 'sentence'] as const;
export type CycleSectionId = (typeof CYCLE_SECTION_IDS)[number];

/** 状态断面：七段正文（**原样**，本件不改写、不裁剪、不补默认值）。 */
export type CycleSections = Readonly<Record<CycleSectionId, string>>;

/** 开一个周期的入参。 */
export interface OpenCycleInput {
  /** 本轮回合号（周期身份；产品侧＝`TurnContext.turn`）。 */
  readonly turn: number;
  /** 周期开始的 unix 秒（墙上时刻由调用方给，本件不取钟）。 */
  readonly at: number;
  /** 状态断面七段。 */
  readonly sections: CycleSections;
  /**
   * 固定部分里的**提示词骨架正文**（她是谁／规则／输出要求那一份；由 `prompt/render.ts` 拼好交给本件）。
   * 不给 ⇒ 记 `null` 并进 `gaps`（**本件不造提示词**；也只有这一格可缺）。
   */
  readonly prompt?: string | null;
}

/** 冻结下来的一份周期上下文（`readFrozen()` 的返回值；每次都是同一份内容）。 */
export interface FrozenCycleContext {
  readonly cycle: number;
  readonly turn: number;
  readonly at: number;
  readonly prompt: string | null;
  readonly sections: CycleSections;
  /** 冻结正文（段 id ＋ 段正文逐行；指纹的输入）。 */
  readonly body: string;
  /** 正文的 sha256（十六进制）。 */
  readonly fingerprint: string;
  /** 第几次取（1 起；只用于读数，不参与内容）。 */
  readonly readNo: number;
  /** 开周期时登记的缺口（如未给提示词）。 */
  readonly gaps: readonly string[];
}

/** 周期末交出的一份（`closeCycle()` 的返回值）。 */
export interface CycleCloseReceipt {
  /** 本次调用是否真的收口（`false` ⇒ 已收口过／从未开过，`reason` 说明）。 */
  readonly closed: boolean;
  readonly reason: string;
  readonly cycle: number;
  /** 收口时刻（`at`；**未收口前为 `null`**——「周期末才推进」）。 */
  readonly refreshedAt: number | null;
  /** `refreshedAt === null ? false : true`（机读；供入口读数直读）。 */
  readonly refreshedAtEnd: boolean;
  readonly context: FrozenCycleContext;
}

const sha256 = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

/** 段正文拼成冻结正文（固定顺序；不做任何裁剪或格式化）。 */
const bodyOf = (sections: CycleSections): string =>
  CYCLE_SECTION_IDS.map((id) => `${id}\n${sections[id]}`).join('\n');

/**
 * 一个周期对象（工厂 `openCycle` 造；构造即冻结）。
 * 周期内 `readFrozen()` 反复调用 ⇒ 正文／指纹逐字相同；`closeCycle()` 之后 `readFrozen()` **抛**
 * （周期已结束，不许再取上一周期的上下文冒充本轮）。
 */
export class CycleContext {
  readonly #frozen: Omit<FrozenCycleContext, 'readNo'>;
  #reads = 0;
  #refreshedAt: number | null = null;
  #closeReason = '';

  constructor(input: OpenCycleInput) {
    if (!Number.isFinite(input.turn)) throw new Error(`周期上下文缺回合号（turn）：${String(input.turn)}`);
    if (!Number.isFinite(input.at) || input.at < 0) throw new Error(`周期上下文缺开始时刻（at）：${String(input.at)}（不造时刻）`);
    const gaps: string[] = [];
    const copy: Record<string, string> = {};
    for (const id of CYCLE_SECTION_IDS) {
      const value = (input.sections as Readonly<Record<string, unknown>>)[id];
      if (typeof value !== 'string') throw new Error(`周期上下文缺状态断面「${id}」：固定部分七段缺一即抛（不补空串、不顶默认值）`);
      copy[id] = value;
    }
    if (input.prompt === undefined || input.prompt === null) gaps.push('提示词未给（prompt 缺省 ⇒ 冻结点只有状态断面；本件不造提示词）');
    const sections = Object.freeze({ ...copy }) as CycleSections;
    const body = bodyOf(sections);
    this.#frozen = Object.freeze({
      cycle: input.turn, turn: input.turn, at: input.at,
      prompt: input.prompt ?? null, sections, body, fingerprint: sha256(body),
      gaps: Object.freeze([...gaps]),
    });
  }

  get cycle(): number { return this.#frozen.cycle; }
  get fingerprint(): string { return this.#frozen.fingerprint; }
  /** 是否已收口（＝本周期上下文已交出、可开下一周期）。 */
  get closed(): boolean { return this.#refreshedAt !== null; }
  /** 周期末推进的时刻；**未收口前恒 `null`**。 */
  get refreshedAt(): number | null { return this.#refreshedAt; }
  /** 取过几次（读数用）。 */
  get reads(): number { return this.#reads; }

  /** 取本周期上下文：每次都是同一份内容（正文与指纹逐字相同）。 */
  readFrozen(): FrozenCycleContext {
    if (this.closed) throw new Error(`周期 ${String(this.cycle)} 已收口（${this.#closeReason}）⇒ 不再取该周期上下文（不许拿上一周期冒充本轮）`);
    this.#reads += 1;
    return Object.freeze({ ...this.#frozen, readNo: this.#reads });
  }

  /**
   * 周期末**一次性**交出并推进。第二次调用 ⇒ `closed:false` ＋ 原因（幂等，不重复推进 `refreshedAt`）。
   * `at` 必须由调用方给（墙上时刻无来源 ⇒ 抛；本件不取钟、不用 `Date.now()`）。
   */
  closeCycle(at: number): CycleCloseReceipt {
    if (!Number.isFinite(at) || at < 0) throw new Error(`周期收口缺时刻（closeCycle(at)）：${String(at)}（不造时刻）`);
    if (this.#refreshedAt !== null) {
      return { closed: false, reason: `周期 ${String(this.cycle)} 已收口（refreshedAt=${String(this.#refreshedAt)}）⇒ 本次 no-op，不重复推进`, cycle: this.cycle, refreshedAt: this.#refreshedAt, refreshedAtEnd: true, context: Object.freeze({ ...this.#frozen, readNo: this.#reads }) };
    }
    this.#refreshedAt = at;
    this.#closeReason = `refreshedAt=${String(at)}`;
    return { closed: true, reason: `周期 ${String(this.cycle)} 收口：一次性交出「提示词＋状态断面」并推进（周期内不刷新）`, cycle: this.cycle, refreshedAt: at, refreshedAtEnd: true, context: Object.freeze({ ...this.#frozen, readNo: this.#reads }) };
  }
}

/** 开一个周期（唯一入口；构造即冻结）。 */
export function openCycle(input: OpenCycleInput): CycleContext {
  return new CycleContext(input);
}
