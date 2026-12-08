/**
 * core/memory/belief.ts —— 〔memory-v2 覆盖版·R4／R5〕**信念：代码门 → 汇总材料 → 替换留痕（纯函数，零 I/O）**
 *
 * ## 它是什么
 * 设计唯一权威 `docs/memory-v2.md`：
 * ```text
 * §1  Belief：id, peg, text, at, replacedBy?          「桩当前的结论，可替换」
 * §2  整理挂桩 ──代码判「可能产生信念」──▶ 模型汇总该桩全部条目
 *              （内容＋情绪＋标记＋被回忆次数＋已闭合期待链）
 *              ├─桩有信念 → 决定是否替换
 *              └─桩无信念 → 直接产生            ──▶ 信念 ─▶ 认知层／成长
 * §3-R4 信念门（代码）：出现「可能产生信念」的信号（新挂桩／条目变化／期待链闭合）→ 交模型。
 * §3-R5 信念汇总（模型）：汇总该桩下全部条目；输入＝内容＋情绪＋主动标记＋被回忆次数＋是否完成期待链。
 *       桩有信念→决定是否替换；无→直接产生。产出→认知层／成长。
 * §4    信念门：桩条目变化、期待链闭合、或回忆次数跨档时触发；模型负责汇总与是否替换。
 * §8    信念：汇总输入齐全（内容／情绪／标记／次数／期待链）；有信念时替换留痕。
 * ```
 * ⇒ 本件只做三件事（模型那一段在外面，见 `adapters/belief-wire.ts`）：
 * 1. **代码门**（{@link beliefGateOf}）：三条信号＋「还没汇总过」＝新挂桩 ⇒ `possible:true`；
 * 2. **汇总材料**（{@link beliefMaterialOf}）：把该桩下**全部条目**的五路输入收进一格材料，
 *    并**如实**标出哪一路没有数据（`missing`：没有就是没有，不拿 0 冒充「有」）；
 * 3. **替换留痕**（{@link applyBelief}）：桩无信念 ⇒ 产生；桩有信念 ⇒ 替换时旧信念记 `replacedBy`
 *    **留在历史里**（不覆盖、不删）。加了 `att` 备忘（{@link BeliefMemo}）：门要用「上次汇总时的条目快照／
 *    回忆档／已结账的链」做比较，没有它，「条目变化」与「回忆跨档」两条信号根本判不出来。
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`at` 与阈值由调用方给；入参不动，返回冻结新对象。
 * - 不兜底：不合形状／一桩两条当前信念／桩有信念时还「产生」/桩没信念时还「替换」⇒ 抛并点名
 *   （`[memory-belief]` 前缀），不静默修。
 * - 本件**不调模型**（模型调用与提示词在 `adapters/belief-wire.ts`）；本件也不知道块与索引的文件形状，
 *   取料靠调用方注入的两个函数（`entryOf`／`indexEntryOf`）。
 */

import { createHash } from 'node:crypto';

import { MEMORY_INDEX_MARKS, type MemoryIndexMark } from './index-store.js';
import { judgeShockByRatios } from '../numeric/shock.js';
import type { ExpectationChainFact } from './expectation-chain.js';
import type { BeliefEntryFact } from './belief-material.js';

export * from './belief-material.js';

/** 统一抛法（同仓风格：前缀标模块）。 */
function fail(message: string): never {
  throw new Error(`[memory-belief] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 落盘件的 kind／version（双重指纹；改形状必须改版本，不静默兼容旧形状）。 */
export const BELIEF_STORE_KIND = 'belief-store';
export const BELIEF_STORE_VERSION = 'belief-store/v1';

/** 信念门的信号（§3-R4 ＋ §4；只有这四种，「没信号」＝不交模型）。 */
/**
 * 门的信号表（**只留征兆**；所有者 2026-12-05）：
 * - `emotion-shock`：桩下有条目情绪冲上阈值（明显高于常态 ⇒ 结论可能要变）；
 * - `recall-tier-crossed`：被回忆次数跨档（越来越常想起）；
 * - `chain-closed`：期待链闭合（兑现／落空是大事）。
 *
 * 去掉的两条：
 * - `new-peg`（新挂桩）：一开始桩一堆，每个都判 ⇒ 一直尝试、得不偿失；
 * - `entries-changed`（条目变多）：整理每段都会加条目，是常态不是征兆。
 * 二者仍可从读数（`entriesChanged`／`newPeg`）看出，只是**不放行**。
 */

export const BELIEF_GATE_REASONS = Object.freeze(['emotion-shock', 'entries-fallback', 'recall-tier-crossed', 'chain-closed'] as const);
export type BeliefGateReasonKind = (typeof BELIEF_GATE_REASONS)[number];

/** 阈值（从 `app/data/belief-params.json` 读；纯函数模块只认入参，不留默认值）。 */
export interface BeliefParams {
  /** 1 天＝86400 秒（换算常量）。 */
  readonly daySeconds: number;
  /** R8 的「30 天」（期待链过期天数；本件只用它校验参数一致性，过期判据在 expectation-chain.ts）。 */
  readonly expiryDays: number;
  /** 回忆次数档位（§4「回忆次数跨档」；升序、≥1、互不相同）。 */
  readonly recallCountTiers: readonly number[];
  /** 单次汇总的条目上限（超出取**最近**的 N 条，读数标 `truncated`）。 */
  readonly maxMaterialEntries: number;
  /** 材料里单条原文的截断长度（只截提示词里的副本，不改块里原文）。 */
  readonly materialTextChars: number;
  /** 提示词版本（只用于读数留痕，不参与判定）。 */
  readonly promptVersion: string;
  /** 〔所有者 2026-12-05〕信念的**保底**：桩下每攒够这么多条就强制判一次（不会因一直没征兆而永远没结论）。 */
  readonly beliefEveryEntries: number;

}

/** 回忆档位表的校验（非空、≥1 的整数、互不相同、升序 ⇒ 冻结副本；违约抛）。 */
export function recallTiersOf(raw: readonly number[]): readonly number[] {
  if (!Array.isArray(raw) || raw.length === 0) fail(`参数 recallCountTiers 须为非空数组：${JSON.stringify(raw)}`);
  const tiers: number[] = [];
  for (const tier of raw) {
    if (typeof tier !== 'number' || !Number.isInteger(tier) || tier < 1) {
      fail(`参数 recallCountTiers 里须是 ≥1 的整数：${JSON.stringify(raw)}`);
    }
    if (tiers.includes(tier)) fail(`参数 recallCountTiers 里同一档出现两次：${JSON.stringify(tier)}`);
    tiers.push(tier);
  }
  const sorted = [...tiers].sort((left, right) => left - right);
  if (sorted.join(',') !== tiers.join(',')) fail(`参数 recallCountTiers 须升序：${JSON.stringify(raw)}`);
  return Object.freeze(tiers) as readonly number[];
}

/** 参数校验（缺项／越界／档位乱序 ⇒ 抛；不在代码里留默认值）。 */
export function beliefParamsOf(raw: BeliefParams): BeliefParams {
  if (!isRecord(raw)) fail(`信念参数须为对象：${JSON.stringify(raw)}`);
  const positive = (value: unknown, key: string): number => {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      fail(`参数 ${key} 须为正有限数：${JSON.stringify(value)}`);
    }
    return value;
  };
  const daySeconds = positive(raw.daySeconds, 'daySeconds');
  const expiryDays = positive(raw.expiryDays, 'expiryDays');
  const maxMaterialEntries = positive(raw.maxMaterialEntries, 'maxMaterialEntries');
  if (!Number.isInteger(maxMaterialEntries) || maxMaterialEntries < 1) {
    fail(`参数 maxMaterialEntries 须为 ≥1 的整数：${JSON.stringify(maxMaterialEntries)}`);
  }
  const materialTextChars = positive(raw.materialTextChars, 'materialTextChars');
  if (!Number.isInteger(materialTextChars) || materialTextChars < 1) {
    fail(`参数 materialTextChars 须为 ≥1 的整数：${JSON.stringify(materialTextChars)}`);
  }
  const beliefEveryEntries = positive(raw.beliefEveryEntries, 'beliefEveryEntries');
  if (!Number.isInteger(beliefEveryEntries) || beliefEveryEntries < 1) {
    fail(`参数 beliefEveryEntries 须为 ≥1 的整数：${JSON.stringify(beliefEveryEntries)}`);
  }
  const tiers = recallTiersOf(raw.recallCountTiers);
  if (typeof raw.promptVersion !== 'string' || raw.promptVersion.trim() === '') {
    fail(`参数 promptVersion 须为非空串：${JSON.stringify(raw.promptVersion)}`);
  }
  return Object.freeze({
    daySeconds,
    expiryDays,
    recallCountTiers: Object.freeze(tiers) as readonly number[],
    maxMaterialEntries,
    materialTextChars,
    promptVersion: raw.promptVersion.trim(),
    beliefEveryEntries,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 一、代码门（§3-R4 ＋ §4）
// ─────────────────────────────────────────────────────────────────────────────

/** 汇总材料里的一条条目（五路输入按 `ref` 聚在同一格；`text:null` ＝R9 遗忘后只剩词元，**不编原文**）。 */

/** 上次汇总的备忘（门的比较基准：没有它就判不出「条目变化」「回忆跨档」「链是否已结账」）。 */
export interface BeliefMemo {
  readonly pegId: string;
  /** 上次汇总时该桩下的条目 ref（排序后）。 */
  readonly refs: readonly string[];
  /** 上次汇总时该桩的回忆档（见 {@link recallTierOf}）。 */
  readonly recallTier: number;
  /** 上次汇总时已经「随信念结账」过的闭合链 id。 */
  readonly settledChainIds: readonly string[];
  /** 〔所有者 2026-12-05〕上次汇总时该桩的**情绪均值**——冲击＝「均值变化量 ÷ 上升余量」，
   *  没有这个基准就判不了「变化」。 */
  readonly meanEmotion: number;
  /** 上次汇总时的条目数（保底「每攒够 N 条判一次」的基准）。 */
  readonly countAt: number;
  /** 上次汇总的时刻（epoch 秒）。 */
  readonly at: number;
}

/** 一条门信号（`detail` 是人读的原话，读数与自检都认它）。 */
export interface BeliefGateReason {
  readonly kind: BeliefGateReasonKind;
  readonly detail: string;
}

/** 门的读数：`possible:false` ⇒ **不交模型**（`reasons` 为空）。 */
export interface BeliefGateReading {
  readonly possible: boolean;
  readonly reasons: readonly BeliefGateReason[];
  /** 当前回忆档（写进下一次备忘）。 */
  readonly recallTier: number;
}

/**
 * 桩的**回忆档**：`recallCountTiers` 里 ≤ 该桩下最大单条次数的档数。
 * 取「最大单条次数」而不是总和：一条被反复想起 ≥ 一条被零星想起十次（§4 只说「回忆次数跨档」，未说按总和）。
 */
export function recallTierOf(entries: readonly { readonly recallCount: number }[], tiers: readonly number[]): number {
  if (!Array.isArray(entries)) fail(`entries 须为数组：${JSON.stringify(entries)}`);
  const thresholds = recallTiersOf(tiers);
  let max = 0;
  for (const entry of entries) {
    if (typeof entry.recallCount !== 'number' || !Number.isInteger(entry.recallCount) || entry.recallCount < 0) {
      fail(`条目 recallCount 须为 ≥0 的整数：${JSON.stringify(entry)}`);
    }
    if (entry.recallCount > max) max = entry.recallCount;
  }
  let tier = 0;
  for (const threshold of thresholds) if (max >= threshold) tier += 1;
  return tier;
}

/** 门的入参。 */
export interface BeliefGateInput {
  readonly pegId: string;
  /** 该桩下**全部条目**（已按 ref 排序；门只读 ref 列表与次数）。 */
  readonly entries: readonly BeliefEntryFact[];
  /** 涉及该桩的期待链（闭合＝§3-R7 的信念请求条件之一）。 */
  readonly chains: readonly ExpectationChainFact[];
  /** 上次汇总的备忘（`null`＝这个桩还没汇总过 ⇒「新挂桩」）。 */
  readonly memo: BeliefMemo | null;
  readonly params: BeliefParams;
}

/**
 * **代码门**（§3-R4／§4）：**出现征兆才交模型**（所有者 2026-12-05：
 * 「出现征兆的时候触发」——原来把「条目变化」也当信号，于是**每整理一次就重判一遍信念**）。
 * ```
 * ① 新挂桩       没有备忘（这个桩从没汇总过）——第一次必须有结论
 * ② 回忆跨档     当前回忆档 > 上次汇总时的档（§4「回忆次数跨档」）——越来越常想起
 * ③ 期待链闭合   有 closed 且不在备忘 settledChainIds 里的链——兑现／落空是大事
 * ```
 * **「条目变多」不是征兆**：整理每段都会往桩里加条目，那是常态；它只记读数（`entriesChanged`），
 * 不单独放行模型。注意：`abandoned`（R8 整条链废弃）**也不是**信号——废弃没有结论要汇总。
 */
export function beliefGateOf(input: BeliefGateInput): BeliefGateReading {
  if (!isRecord(input)) fail(`门的入参须为对象：${JSON.stringify(input)}`);
  const params = beliefParamsOf(input.params);
  if (typeof input.pegId !== 'string' || input.pegId.trim() === '') fail(`门的 pegId 须为非空串：${JSON.stringify(input.pegId)}`);
  if (!Array.isArray(input.entries)) fail(`门的 entries 须为数组：${JSON.stringify(input.entries)}`);
  if (!Array.isArray(input.chains)) fail(`门的 chains 须为数组：${JSON.stringify(input.chains)}`);
  const refs = Object.freeze(input.entries.map((entry) => entry.ref).sort()) as readonly string[];
  const tier = recallTierOf(input.entries, params.recallCountTiers);
  const reasons: BeliefGateReason[] = [];
  let entriesChanged = false;
  const memo = input.memo;
  /* 〔所有者 2026-12-05〕「情绪冲击」＝**变化量 ÷ 当前情绪上升余量 ≥ 判据线**（不是绝对值）：
   * 0.6→0.7 是激活（变化 0.1 ÷ 余量 0.4＝25%，不够）；0.6→0.9 才是冲击（0.3 ÷ 0.4＝75%）。
   * 判据线**复用** `core/numeric/shock.ts:SHOCK_THRESHOLDS.ratio`（唯一事实源，不新造数）；
   * 没有上次的均值（新桩）⇒ 判不了「变化」，不算冲击。 */
  /* 〔所有者 2026-12-05〕「她标记过」：角色给记忆打过 like／dislike（索引 `marks`）——
   * 那是她主动挑出来的事，比任何统计量都值得重看一遍。 */
  /* 〔所有者 2026-12-05〕**保底**：桩下每攒够 `beliefEveryEntries`（30）条就强制判一次——
   * 既不会因为一直没征兆而永远没有结论，也不会每段都判（条目累计本身不是征兆）。 */
  const lastCount = input.memo?.countAt ? input.memo.countAt : 0;
  if (input.entries.length >= lastCount + params.beliefEveryEntries) {
    reasons.push(Object.freeze({
      kind: 'entries-fallback',
      detail: `桩 ${input.pegId} 条目攒到 ${String(input.entries.length)} 条（上次判时 ${String(lastCount)} 条，保底每 ${String(params.beliefEveryEntries)} 条）⇒ 强制汇总`,
    }));
  }
  const meanEmotion = input.entries.length === 0 ? 0 : input.entries.reduce((sum, entry) => sum + entry.emotion, 0) / input.entries.length;
  const beforeMean = input.memo?.meanEmotion;
  if (typeof beforeMean === 'number' && beforeMean < 1) {
    const delta = meanEmotion - beforeMean;
    const headroom = 1 - beforeMean;
    /* 判据与评价层**同一条线**（`shock.ts:judgeShockByRatios`，唯一事实源）；本门只把自己的量代进去。 */
    const verdict = judgeShockByRatios({ ratios: [delta / headroom] });
    if (delta > 0 && verdict.shock) {
      reasons.push(Object.freeze({
        kind: 'emotion-shock',
        detail: `桩 ${input.pegId} 情绪均值 ${beforeMean.toFixed(2)} → ${meanEmotion.toFixed(2)}（变化 ${delta.toFixed(2)} ÷ 余量 ${headroom.toFixed(2)}＝${((delta / headroom) * 100).toFixed(0)}%；${verdict.note}）⇒ 出现征兆`,
      }));
    }
  }
  if (memo !== null) {
    if (memo.pegId !== input.pegId) fail(`备忘的桩（${memo.pegId}）与入参的桩（${input.pegId}）不是同一个`);
    const before = memo.refs.join('\u0000');
    const after = refs.join('\u0000');
    /* 〔所有者 2026-12-05〕条目变化**只记读数、不触发**：条目累计是整理的常态，不是征兆。 */
    entriesChanged = before !== after;
  }
  /* 跨档：**与有没有备忘无关**（新桩的基准档是 0 ⇒ 只要被想起来过就是「跨档」）。 */
  const beforeTier = memo === null ? 0 : memo.recallTier;
  if (tier > beforeTier) {
    reasons.push(Object.freeze({
      kind: 'recall-tier-crossed',
      detail: `桩 ${input.pegId} 的回忆次数跨档：${String(beforeTier)} 档 → ${String(tier)} 档（阈值 ${params.recallCountTiers.join('/')}）`,
    }));
  }
  /* 链闭合：**与有没有备忘无关**（新桩没有 settledChainIds ⇒ 任何闭合链都是征兆；
   * 有备忘 ⇒ 已结过账的不再算）。 */
  const settledIds = memo === null ? [] : memo.settledChainIds;
  for (const chain of input.chains) {
    if (chain.status !== 'closed') continue;
    if (settledIds.includes(chain.id)) continue;
    reasons.push(Object.freeze({
      kind: 'chain-closed',
      detail: `期待链闭合（${chain.topic}，${String(chain.points)} 段）⇒ 信念请求条件之一`,
    }));
  }
  return Object.freeze({
    possible: reasons.length > 0,
    reasons: Object.freeze(reasons) as readonly BeliefGateReason[],
    /* 读数：这一段的条目有没有变（**不参与放行**，只让人看懂「为什么这一段没判」）。 */
    entriesChanged,
    recallTier: tier,
  });
}

/** 汇总这一次之后就写进备忘的格（门的下一拍比较基准）。 */
export function beliefMemoOf(input: {
  readonly pegId: string;
  readonly entries: readonly BeliefEntryFact[];
  readonly chains: readonly ExpectationChainFact[];
  readonly params: BeliefParams;
  readonly at: number;
}): BeliefMemo {
  if (!Number.isFinite(input.at)) fail(`备忘的 at 须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const params = beliefParamsOf(input.params);
  const refs = Object.freeze(input.entries.map((entry) => entry.ref).sort()) as readonly string[];
  const settled = Object.freeze(input.chains.filter((chain) => chain.status === 'closed').map((chain) => chain.id).sort()) as readonly string[];
  return Object.freeze({
    pegId: input.pegId,
    refs,
    recallTier: recallTierOf(input.entries, params.recallCountTiers),
    settledChainIds: settled,
    meanEmotion: input.entries.length === 0 ? 0 : input.entries.reduce((sum, entry) => sum + entry.emotion, 0) / input.entries.length,
    countAt: input.entries.length,
    at: input.at,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 二、汇总材料（§3-R5：该桩下**全部条目**的五路输入）
// ─────────────────────────────────────────────────────────────────────────────


// ─────────────────────────────────────────────────────────────────────────────
// 三、信念：产生／替换留痕（§3-R5）
// ─────────────────────────────────────────────────────────────────────────────

/** 一条信念（§1 `id, peg, text, at, replacedBy?`）。 */
/** 信念的**核身份**（面内选举的三态；旧文件缺 ⇒ `standing`）。 */
export type BeliefStatus = 'standing' | 'candidate' | 'superseded';

export interface Belief {
  /** 信念 id（`bel:` ＋ 内容哈希前 16 位；同一份内容同一 id，幂等）。 */
  readonly id: string;
  /** 所属桩。 */
  readonly peg: string;
  /**
   * 〔所有者 #43／D5.4〕所属**面**（`app/data/motifs.json` 的 F01–F12）。
   * 容量单位是**面**不是桩：一个面下三条桩，一个面只留**一条**当前核。旧文件没有这一格 ⇒ 空串（不参与面内唯一校验）。
   */
  readonly face: string;
  /** 结论（一句断言；非空）。 */
  readonly text: string;
  /** 产生时刻（epoch 秒）。 */
  readonly at: number;
  /** 立住时刻＝征兆那一刻（D5.5「立得早者胜」比的就是它）。旧条缺 ⇒ 取 `at`。 */
  readonly since: number;
  /** 支撑这条结论的原文 ref（D5.5「支持−反对 高者胜」）。 */
  readonly supports: readonly string[];
  /** 反对这条结论的原文 ref（门槛要求 0）。 */
  readonly counters: readonly string[];
  /** 核身份：`standing`＝该面的当前核；`candidate`＝够格但同面已有更强的一条（留作候选，不删）。 */
  readonly status: BeliefStatus;
  /** 被谁替换（`null`＝当前有效；替换后**留在历史里**，不删）。 */
  readonly replacedBy: string | null;
  /** 〔沿革〕换核让位的时刻（原核被同面更强的信念顶掉时写；旧核原样留档）。 */
  readonly supersededAt?: number;
  /** 〔沿革〕让位给谁（顶掉它的那条信念 id）。 */
  readonly supersededBy?: string;
  /**
   * 〔成长〕这条信念对 **13 根人格轴**的微调（轴 id `S1…S8／P1…P5` → 增量，绝对值 ≤ `maxPushAbs`）。
   * 由「信念维护完成之后」的**一次**模型调用给出；轴值＝初始值＋Σ（当前核各自的 push）。
   */
  readonly push?: Readonly<Record<string, number>>;
}

/** 模型那一段交出的判定（`adapters/belief-wire.ts` 解析后交进来；本件不猜）。 */
export type BeliefDecision =
  /** `refs`＝支撑这句结论的原文 ref（create 可空；replace **必填**——换结论必须有证据）。
   *  `counters`＝与这句结论**相反**的原文 ref（D5.5 的「反对＝0」门槛靠它；不给＝空表，不是「反对为零」的证明）。 */
  | { readonly action: 'create'; readonly text: string; readonly why: string; readonly refs?: readonly string[]; readonly counters?: readonly string[] }
  | { readonly action: 'replace'; readonly text: string; readonly why: string; readonly refs: readonly string[]; readonly counters?: readonly string[] }
  | { readonly action: 'keep'; readonly why: string };

/** 整份信念库＋门的备忘。 */
export interface BeliefStore {
  readonly kind: typeof BELIEF_STORE_KIND;
  readonly version: string;
  readonly beliefs: readonly Belief[];
  readonly memos: readonly BeliefMemo[];
}

/** 空库（旧文件缺失时的落点：没有信念＝空表，不是编造）。 */
export function emptyBeliefStore(): BeliefStore {
  return Object.freeze({
    kind: BELIEF_STORE_KIND,
    version: BELIEF_STORE_VERSION,
    beliefs: Object.freeze([] as Belief[]),
    memos: Object.freeze([] as BeliefMemo[]),
  });
}

/** 信念 id（`bel:` ＋ sha256({peg,text,at}) 前 16 位：同一份内容同一 id，重复落库不会造出两条一样的信念）。 */
export function beliefIdOf(peg: string, text: string, at: number): string {
  if (typeof peg !== 'string' || peg.trim() === '') fail(`信念的 peg 须为非空串：${JSON.stringify(peg)}`);
  if (typeof text !== 'string' || text.trim() === '') fail(`信念的 text 须为非空串：${JSON.stringify(text)}`);
  if (!Number.isFinite(at)) fail(`信念的 at 须为有限数（epoch 秒）：${JSON.stringify(at)}`);
  const hash = createHash('sha256').update(`${peg}\u0000${text.trim()}\u0000${String(at)}`, 'utf8').digest('hex');
  return `bel:${hash.slice(0, 16)}`;
}

/** 一条信念的形状校验（返回冻结副本）。 */
export function beliefOf(raw: Belief): Belief {
  if (!isRecord(raw)) fail(`信念须为对象：${JSON.stringify(raw)}`);
  for (const key of ['id', 'peg', 'text'] as const) {
    if (typeof raw[key] !== 'string' || (raw[key] as string).trim() === '') {
      fail(`信念 ${key} 须为非空串：${JSON.stringify(raw)}`);
    }
  }
  if (!Number.isFinite(raw.at)) fail(`信念 at 须为有限数（epoch 秒）：${JSON.stringify(raw.at)}`);
  if (raw.replacedBy !== null && (typeof raw.replacedBy !== 'string' || raw.replacedBy.trim() === '')) {
    fail(`信念 replacedBy 须为非空串或 null：${JSON.stringify(raw.replacedBy)}`);
  }
  const status = raw.status ?? 'standing';
  if (status !== 'standing' && status !== 'candidate' && status !== 'superseded') {
    fail(`信念 status 须是 standing／candidate／superseded 之一：${JSON.stringify(raw.status)}`);
  }
  const refsOf = (value: unknown, key: string): readonly string[] => {
    if (value === undefined) return Object.freeze([]) as readonly string[];
    if (!Array.isArray(value)) fail(`信念 ${key} 须为数组：${JSON.stringify(value)}`);
    for (const ref of value) {
      if (typeof ref !== 'string' || ref.trim() === '') fail(`信念 ${key} 里有空串或非字符串：${JSON.stringify(value)}`);
    }
    return Object.freeze([...value]) as readonly string[];
  };
  const extra: { supersededAt?: number; supersededBy?: string; push?: Readonly<Record<string, number>> } = {};
  if (raw.supersededAt !== undefined) {
    if (!Number.isFinite(raw.supersededAt)) fail(`信念 supersededAt 须为有限数：${JSON.stringify(raw.supersededAt)}`);
    extra.supersededAt = raw.supersededAt;
  }
  if (raw.supersededBy !== undefined) {
    if (typeof raw.supersededBy !== 'string' || raw.supersededBy.trim() === '') {
      fail(`信念 supersededBy 须为非空串：${JSON.stringify(raw.supersededBy)}`);
    }
    extra.supersededBy = raw.supersededBy;
  }
  if (raw.push !== undefined) {
    if (!isRecord(raw.push)) fail(`信念 push 须为对象：${JSON.stringify(raw.push)}`);
    for (const [axis, value] of Object.entries(raw.push)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) fail(`信念 push.${axis} 须为有限数：${JSON.stringify(value)}`);
    }
    extra.push = Object.freeze({ ...raw.push }) as Readonly<Record<string, number>>;
  }
  return Object.freeze({
    id: raw.id,
    peg: raw.peg,
    face: typeof raw.face === 'string' ? raw.face : '',
    text: raw.text,
    at: raw.at,
    since: Number.isFinite(raw.since) ? (raw.since as number) : raw.at,
    supports: refsOf(raw.supports, 'supports'),
    counters: refsOf(raw.counters, 'counters'),
    status,
    replacedBy: raw.replacedBy,
    ...extra,
  });
}

/** 一条备忘的形状校验（返回冻结副本）。 */
export function beliefMemoShapeOf(raw: BeliefMemo): BeliefMemo {
  if (!isRecord(raw)) fail(`备忘须为对象：${JSON.stringify(raw)}`);
  if (typeof raw.pegId !== 'string' || raw.pegId.trim() === '') fail(`备忘 pegId 须为非空串：${JSON.stringify(raw.pegId)}`);
  if (!Array.isArray(raw.refs)) fail(`备忘 refs 须为数组：${JSON.stringify(raw.refs)}`);
  for (const ref of raw.refs) {
    if (typeof ref !== 'string' || ref.trim() === '') fail(`备忘 refs 里有空串或非字符串：${JSON.stringify(raw.refs)}`);
  }
  if (!Number.isInteger(raw.recallTier) || raw.recallTier < 0) fail(`备忘 recallTier 须为 ≥0 的整数：${JSON.stringify(raw.recallTier)}`);
  if (!Array.isArray(raw.settledChainIds)) fail(`备忘 settledChainIds 须为数组：${JSON.stringify(raw.settledChainIds)}`);
  for (const id of raw.settledChainIds) {
    if (typeof id !== 'string' || id.trim() === '') fail(`备忘 settledChainIds 里有空串或非字符串：${JSON.stringify(raw.settledChainIds)}`);
  }
  if (!Number.isFinite(raw.at)) fail(`备忘 at 须为有限数（epoch 秒）：${JSON.stringify(raw.at)}`);
  const countAt = raw.countAt === undefined ? 0 : raw.countAt;
  if (!Number.isInteger(countAt) || countAt < 0) fail(`备忘 countAt 须为 ≥0 的整数：${JSON.stringify(raw.countAt)}`);
  const meanEmotion = raw.meanEmotion ?? raw.maxEmotion ?? 0;
  if (typeof meanEmotion !== 'number' || !Number.isFinite(meanEmotion) || meanEmotion < 0 || meanEmotion > 1) {
    fail(`备忘 meanEmotion 须在 [0,1] 的有限数：${JSON.stringify(raw.meanEmotion)}`);
  }
  return Object.freeze({
    pegId: raw.pegId,
    refs: Object.freeze([...raw.refs].sort()) as readonly string[],
    recallTier: raw.recallTier,
    settledChainIds: Object.freeze([...raw.settledChainIds].sort()) as readonly string[],
    meanEmotion,
    countAt,
    at: raw.at,
  });
}

/** 整份库的形状校验（一桩最多一条当前信念／id 不重复／备忘不重复 ⇒ 违约抛）。 */
export function beliefStoreOf(store: BeliefStore): BeliefStore {
  if (!isRecord(store)) fail(`信念库须为对象：${JSON.stringify(store)}`);
  if (!Array.isArray(store.beliefs)) fail(`信念库缺 beliefs 数组：${JSON.stringify(store.beliefs)}`);
  if (!Array.isArray(store.memos)) fail(`信念库缺 memos 数组：${JSON.stringify(store.memos)}`);
  const beliefs = store.beliefs.map((belief) => beliefOf(belief));
  const ids = new Set<string>();
  const currentByPeg = new Map<string, string>();
  /* 〔#43／D5.4〕**一个面只留一条当前核**：面下三桩，但面里只允许一条 `standing` 且未被替换。
   * `candidate`（够格但同面已有更强的）与 `superseded`（让位）都不占这一格。 */
  const standingByFace = new Map<string, string>();
  for (const belief of beliefs) {
    if (ids.has(belief.id)) fail(`信念 id 重复（两份真相）：${JSON.stringify(belief.id)}`);
    ids.add(belief.id);
    if (belief.replacedBy !== null) {
      if (!beliefs.some((seen) => seen.id === belief.replacedBy)) {
        fail(`信念 ${belief.id} 的 replacedBy 指向不存在的信念：${JSON.stringify(belief.replacedBy)}`);
      }
      continue;
    }
    const existing = currentByPeg.get(belief.peg);
    if (existing !== undefined) {
      fail(`同一桩上出现两条当前信念（两份真相）：peg=${JSON.stringify(belief.peg)}，${existing} 与 ${belief.id}`);
    }
    currentByPeg.set(belief.peg, belief.id);
    if (belief.face !== '' && belief.status === 'standing') {
      const occupied = standingByFace.get(belief.face);
      if (occupied !== undefined) {
        fail(`面 ${belief.face} 上出现两条当前核（D5.4「每个面一条」）：${occupied} 与 ${belief.id}`);
      }
      standingByFace.set(belief.face, belief.id);
    }
  }
  const memos = store.memos.map((memo) => beliefMemoShapeOf(memo));
  const seenPegs = new Set<string>();
  for (const memo of memos) {
    if (seenPegs.has(memo.pegId)) fail(`同一桩出现两条备忘（两份真相）：${JSON.stringify(memo.pegId)}`);
    seenPegs.add(memo.pegId);
  }
  return Object.freeze({
    kind: BELIEF_STORE_KIND,
    version: BELIEF_STORE_VERSION,
    beliefs: Object.freeze(beliefs) as readonly Belief[],
    memos: Object.freeze(memos) as readonly BeliefMemo[],
  });
}

/** 这个桩当前的信念（`replacedBy === null` 的那条；没有 ⇒ `null`）。 */
export function currentBeliefOf(store: BeliefStore, peg: string): Belief | null {
  const shaped = beliefStoreOf(store);
  for (const belief of shaped.beliefs) if (belief.peg === peg && belief.replacedBy === null) return belief;
  return null;
}

/** 这个桩的全部信念（按产生顺序；含被替换过的历史，不删）。 */
export function beliefHistoryOf(store: BeliefStore, peg: string): readonly Belief[] {
  const shaped = beliefStoreOf(store);
  return Object.freeze(shaped.beliefs.filter((belief) => belief.peg === peg)) as readonly Belief[];
}

/** 这个桩的备忘（没有 ⇒ `null`）。 */
export function memoOf(store: BeliefStore, peg: string): BeliefMemo | null {
  const shaped = beliefStoreOf(store);
  for (const memo of shaped.memos) if (memo.pegId === peg) return memo;
  return null;
}

/** `applyBelief` 的读数：这次到底做了什么（`kind` 四态；`reason` 是人读原话）。 */
export interface BeliefApplyReading {
  readonly kind: 'created' | 'replaced' | 'kept';
  /** 新产生的那条（`kept` ⇒ `null`）。 */
  readonly belief: Belief | null;
  /** 被替换的旧信念 id（`created`／`kept` ⇒ `null`）。 */
  readonly replacedId: string | null;
  readonly reason: string;
}

/** `applyBelief` 的入参。 */
export interface BeliefApplyInput {
  readonly peg: string;
  /** 〔#43／D5.4〕该桩所属的**面**（调用方用 `buildFaceTable` 从 `motifs.json` 反查后给；不给＝空串）。 */
  readonly face?: string;
  readonly decision: BeliefDecision;
  readonly at: number;
  /** 这一次汇总的备忘（给了就一起写进库；门的下一拍比较基准）。 */
  readonly memo?: BeliefMemo;
}

/** `applyBelief` 的产出：新库 ＋ 读数（入参库不动）。 */
export interface BeliefApplyResult {
  readonly store: BeliefStore;
  readonly reading: BeliefApplyReading;
}

/**
 * **落一条信念**（§3-R5：桩有信念 → 决定是否替换；无 → 直接产生）：
 * - `create` + 桩上**没有**当前信念 ⇒ 产生（`kind:'created'`）；
 * - `create` + 桩上**已有**当前信念 ⇒ **抛**（有信念只能替换：让模型去判「是否替换」，不许悄悄并列两条）；
 * - `replace` + 桩上**没有**当前信念 ⇒ **抛**（没信念谈不上替换：不许拿 replace 绕过「直接产生」）；
 * - `replace` + 新文本与当前**相同** ⇒ `kind:'kept'`（`reason:'同一结论，不重复留痕'`；不造一条一样的记录）；
 * - `replace` ⇒ 旧信念记 `replacedBy: 新 id` 后**留在历史里**，新信念接在后面（`kind:'replaced'`）；
 * - `keep` ⇒ 不动信念（`kind:'kept'`），备忘照写。
 *
 * 幂等：同一份内容（同 peg／text／at）再落一次 ⇒ 命中已有 id ⇒ `kind:'kept'`（`reason:'同一份内容已经落过'`）。
 */
/**
 * **造一条新信念**（create／replace 共用；`face` 由调用方按 peg 反查后给）。
 *
 * 形状口径：`since`＝征兆那一刻（此处取本次汇总时刻）、`supports`＝判定给的支撑 ref、`counters`＝判定给的反对 ref、
 * `status`＝`standing`（先按当前核落，面内是否该让位由选举那一层判）。
 */
function createdBeliefOf(input: {
  readonly id: string;
  readonly peg: string;
  readonly face: string;
  readonly text: string;
  readonly at: number;
  readonly decision: BeliefDecision;
}): Belief {
  const refs = 'refs' in input.decision && Array.isArray(input.decision.refs) ? input.decision.refs : [];
  const counters = 'counters' in input.decision && Array.isArray(input.decision.counters) ? input.decision.counters : [];
  return beliefOf({
    id: input.id,
    peg: input.peg,
    face: input.face,
    text: input.text,
    at: input.at,
    since: input.at,
    supports: [...refs],
    counters: [...counters],
    status: 'standing',
    replacedBy: null,
  });
}

/** **替换留痕**：旧核转 `superseded`（不删；`replacedBy`／`supersededAt`／`supersededBy` 三格留档）。 */
function successionOf(old: Belief, newId: string, at: number): Belief {
  return beliefOf({ ...old, status: 'superseded', replacedBy: newId, supersededAt: at, supersededBy: newId });
}

export function applyBelief(store: BeliefStore, input: BeliefApplyInput): BeliefApplyResult {
  const shaped = beliefStoreOf(store);
  if (typeof input.peg !== 'string' || input.peg.trim() === '') fail(`入参 peg 须为非空串：${JSON.stringify(input.peg)}`);
  if (!Number.isFinite(input.at)) fail(`入参 at 须为有限数（epoch 秒）：${JSON.stringify(input.at)}`);
  const decision = input.decision;
  if (!isRecord(decision)) fail(`判定须为对象：${JSON.stringify(decision)}`);
  if (!['create', 'replace', 'keep'].includes(decision.action)) {
    fail(`判定的 action 须是 create／replace／keep 之一：${JSON.stringify(decision.action)}`);
  }
  if (typeof decision.why !== 'string' || decision.why.trim() === '') fail(`判定的 why 须为非空串：${JSON.stringify(decision.why)}`);
  const current = currentBeliefOf(shaped, input.peg);
  const withMemo = (beliefs: readonly Belief[], reading: BeliefApplyReading): BeliefApplyResult => {
    const memos = input.memo === undefined
      ? shaped.memos
      : (() => {
        const next = beliefMemoShapeOf(input.memo);
        if (next.pegId !== input.peg) fail(`备忘的桩（${next.pegId}）与入参的桩（${input.peg}）不是同一个`);
        const others = shaped.memos.filter((memo) => memo.pegId !== input.peg);
        return Object.freeze([...others, next]) as readonly BeliefMemo[];
      })();
    const nextStore = Object.freeze({
      kind: BELIEF_STORE_KIND,
      version: BELIEF_STORE_VERSION,
      beliefs: Object.freeze(beliefs) as readonly Belief[],
      memos: Object.freeze([...memos]) as readonly BeliefMemo[],
    });
    return Object.freeze({ store: nextStore, reading });
  };

  if (decision.action === 'keep') {
    return withMemo(shaped.beliefs, Object.freeze({
      kind: 'kept' as const,
      belief: null,
      replacedId: null,
      reason: `模型判「保持原结论」：${decision.why}`,
    }));
  }
  const text = decision.text;
  if (typeof text !== 'string' || text.trim() === '') {
    fail(`判定 ${decision.action} 必须带非空 text（结论本体不许空）：${JSON.stringify(decision)}`);
  }
  const id = beliefIdOf(input.peg, text, input.at);
  if (shaped.beliefs.some((belief) => belief.id === id)) {
    return withMemo(shaped.beliefs, Object.freeze({
      kind: 'kept' as const,
      belief: shaped.beliefs.find((belief) => belief.id === id) ?? null,
      replacedId: null,
      reason: '同一份内容已经落过（幂等）',
    }));
  }
  if (decision.action === 'create') {
    if (current !== null) {
      fail(`桩 ${input.peg} 已有当前信念（${current.text.slice(0, 20)}…）⇒ 只能「替换」，不许并列产生第二条（§3-R5）`);
    }
    const belief = createdBeliefOf({ id, peg: input.peg, face: input.face ?? '', text: text.trim(), at: input.at, decision });
    return withMemo([...shaped.beliefs, belief], Object.freeze({
      kind: 'created' as const,
      belief,
      replacedId: null,
      reason: `桩上没有信念 ⇒ 直接产生：${decision.why}`,
    }));
  }
  // replace
  if (current === null) fail(`桩 ${input.peg} 没有当前信念 ⇒ 谈不上替换（走 create）：${decision.why}`);
  if (current.text === text.trim()) {
    return withMemo(shaped.beliefs, Object.freeze({
      kind: 'kept' as const,
      belief: current,
      replacedId: null,
      reason: '同一结论，不重复留痕（旧信念原样保留）',
    }));
  }
  const belief = createdBeliefOf({ id, peg: input.peg, face: input.face ?? current.face, text: text.trim(), at: input.at, decision });
  const beliefs = shaped.beliefs.map((seen) => (seen.id === current.id ? successionOf(seen, id, input.at) : seen));
  return withMemo([...beliefs, belief], Object.freeze({
    kind: 'replaced' as const,
    belief,
    replacedId: current.id,
    reason: `桩上已有信念 ⇒ 替换；旧信念记 replacedBy=${id} 留在历史里（不覆盖、不删）：${decision.why}`,
  }));
}

// ─────────────────────────────────────────────────────────────────────────────
// 四、磁盘形状（往返；坏文件不静默修）
// ─────────────────────────────────────────────────────────────────────────────

/** **信念库 → 磁盘形状**（纯函数：逐条校验，不排序、不去重、不补默认值）。 */
export function beliefStoreToDiskShape(store: BeliefStore): BeliefStore {
  return beliefStoreOf(store);
}

/** **磁盘形状 → 信念库**（纯函数；`kind`／`version` 不符 ⇒ 抛，不清空不覆盖）。 */
export function fromBeliefDiskShape(raw: unknown, source: string = 'app/runtime/beliefs.json'): BeliefStore {
  if (!isRecord(raw)) fail(`磁盘内容须为对象（${source}）：${JSON.stringify(raw)}`);
  if (raw.kind !== BELIEF_STORE_KIND) {
    fail(`kind 不符（${source} 的 kind＝${JSON.stringify(raw.kind)}，本代码只认 '${BELIEF_STORE_KIND}'）⇒ 这不是信念库文件；未清空、未覆盖。`);
  }
  if (raw.version !== BELIEF_STORE_VERSION) {
    fail(`版本不符（${source} 的 version＝${JSON.stringify(raw.version)}，本代码只认 '${BELIEF_STORE_VERSION}'）`
      + '——旧信念库不迁移、不兼容读取（docs/plan-memory-v2-override.md §二）；原文件未清空、未覆盖。'
      + '恢复建议：备份后删除该文件，让程序从空库重建。');
  }
  if (!Array.isArray(raw.beliefs)) fail(`字段缺或非数组：beliefs（${source}）`);
  if (!Array.isArray(raw.memos)) fail(`字段缺或非数组：memos（${source}）`);
  return beliefStoreOf(Object.freeze({
    kind: BELIEF_STORE_KIND,
    version: BELIEF_STORE_VERSION,
    beliefs: Object.freeze(raw.beliefs as readonly Belief[]) as readonly Belief[],
    memos: Object.freeze(raw.memos as readonly BeliefMemo[]) as readonly BeliefMemo[],
  }));
}
