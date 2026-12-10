/**
 * core/memory/retrieval-triggers.ts —— **检索的四种触发条件**(资产 `记忆系统.md` L281–291 §4.4)
 *
 * ## 本条补的是什么(C 类 · 不必新取值)
 * 改前:`design-diff-memory.md` **#3**／`design-code-pending-master.md` MEM 片
 *   「L280~L290︱N｜四种触发条件:情境匹配／情感共鸣／主动联想／显式请求｜/」——落点栏是 `/`,即**无任何代码落点**;
 *   检索只有 `library.ts` 的 `retrieve()`(「激活值 > 阈值」一条门)。
 * 现在:四条 Trigger **各自有判定函数**,名字与表内四行同字面(不新造名称、不合并成一条)。
 *
 * ## 数值纪律(R9):本文件**不含任何数值**
 * - 「重合」(一)与「共振」(二)的**匹配度形式**文档未载(L285 只说「重合」、L286 只说「共振」)
 *   ⇒ 一律由调用方传入判定回函数;**缺 ⇒ `undetermined`**,**不代拟算法、不补 0**;
 * - 「情感强度」(L210 `0–10`)本文件**只判在场**,不取任何阈值;
 * - **主动联想**是资产 L290「唯一一个由模型而非代码触发」的入口 ⇒ 本文件**只做保真透传**,
 *   绝不自行判定「该不该想起」(否则代码就替模型做了决定)。
 */

import type { Resolved } from '../../types/numeric.js';

/** 四条触发条件的**名称**(原样取自资产 L283–288 的行首字面)。 */
export const RETRIEVAL_TRIGGERS = ['情境匹配', '情感共鸣', '主动联想', '显式请求'] as const;
export type RetrievalTrigger = (typeof RETRIEVAL_TRIGGERS)[number];

/** 四点之一的详情(留档用;`modelOnly` 标出「由模型触发」这一条特征)。 */
export interface TriggerSpec {
  readonly trigger: RetrievalTrigger;
  readonly mechanism: string;
  readonly modelOnly: boolean;
}

/**
 * 四条触发条件表(资产 L283–288)。
 * 只有「主动联想」的 `modelOnly` 为 `true` —— 依据 L290–291
 * 「第三种是唯一一个**由模型而非代码触发**的检索入口」。
 */
export const RETRIEVAL_TRIGGER_SPECS: readonly TriggerSpec[] = [
  { trigger: '情境匹配', mechanism: '当前输入与记忆的「关联标签」重合', modelOnly: false },
  { trigger: '情感共鸣', mechanism: '当前情绪与记忆的「情感标签」共振(情绪一致性效应)', modelOnly: false },
  { trigger: '主动联想', mechanism: '模型在推演时自行判断需要调用某段记忆', modelOnly: true },
  { trigger: '显式请求', mechanism: '用户明确提及过去的事', modelOnly: false },
];

/** 对照用:哪些条目**没有**「关联标签」/「情感标签」⇒ 该条触发函数无从判定(如实列名,不按 false 处理)。 */
export interface MissingFieldList {
  readonly without: readonly string[];
}

/** 「情境匹配」的判定输入(形式未载 ⇒ 全部由调用方给)。 */
export interface ContextMatchInput {
  /** 当前触发检索的**输入关键词**(L285「当前输入」)。 */
  readonly inputKeywords: readonly string[];
  /** 「重合」的**判定回函数**(形式文档未载 ⇒ 不代拟);缺 ⇒ `undetermined`。 */
  readonly overlaps?: (memoryTags: readonly string[], inputKeywords: readonly string[]) => boolean;
}

/** 「情境匹配」结果:命中条目 ＋ 因**无关联标签**而无法判定的条目(两类分开,不混)。 */
export interface ContextMatchOutcome extends MissingFieldList {
  readonly triggered: readonly string[];
}

/**
 * **一 · 情境匹配**(L285「当前输入与记忆的『关联标签』重合」)。
 *
 * - 无「关联标签」的条目 ⇒ 进 `without`(它**不是**「不匹配」,是**无从判定**);
 * - `overlaps` 缺 ⇒ 整个函数返回 `undetermined`(`mem_context_overlap`)——「重合」的形式未载。
 */
export function matchByContext(
  library: readonly { readonly id: string; readonly associationTags?: readonly string[] }[],
  input: ContextMatchInput,
): Resolved<ContextMatchOutcome> {
  if (typeof input.overlaps !== 'function') {
    return {
      status: 'undetermined',
      reason:
        '「重合」的判定形式文档未载(资产 L285 只写「与…「关联标签」重合」)⇒ 必须由调用方传 overlaps;本函数不代拟匹配算法、不按 0 处理',
    };
  }
  const triggered: string[] = [];
  const without: string[] = [];
  for (const entry of library) {
    const tags = entry.associationTags;
    if (tags === undefined || tags.length === 0) {
      without.push(entry.id);
      continue;
    }
    if (input.overlaps(tags, input.inputKeywords) === true) triggered.push(entry.id);
  }
  return { status: 'resolved', value: { triggered, without } };
}

/** 「情感共鸣」的判定输入。 */
export interface EmotionalResonanceInput {
  /** 当前情绪的标签集合(10 维情绪指纹的**简写**命名;**至少一项**,否则共振无从谈起)。 */
  readonly currentEmotionLabels: readonly string[];
  /** 「共振」的**判定回函数**(形式文档未载 ⇒ 不代拟);缺 ⇒ `undetermined`。 */
  readonly resonates?: (memoryTag: string, currentEmotionLabels: readonly string[]) => boolean;
}

/** 「情感共鸣」结果:`0 维` 与 `1 维` 各自列名(与前批「没标签／强度为 0 不是同一件事」同纪律)。 */
export interface EmotionalResonanceOutcome extends MissingFieldList {
  readonly triggered: readonly string[];
}

/**
 * **二 · 情感共鸣**(L286「当前情绪与记忆的『情感标签』共振」)。
 *
 * - 无「情感标签」的条目 ⇒ 进 `without`;
 * - 当前情绪**空集** ⇒ `undetermined`(没有可共振的对象 —— 不是「没有共鸣」);
 * - `resonates` 缺 ⇒ `undetermined`。**本文件不代拟共振算法,也不引入任何阈值。**
 */
export function matchByEmotion(
  library: readonly { readonly id: string; readonly emotionalTag?: string }[],
  input: EmotionalResonanceInput,
): Resolved<EmotionalResonanceOutcome> {
  if (typeof input.resonates !== 'function') {
    return {
      status: 'undetermined',
      reason: '「共振」的判定形式文档未载(资产 L286 只写「共振(情绪一致性效应)」)⇒ 必须由调用方传 resonates;本函数不代拟相似度函数',
    };
  }
  if (input.currentEmotionLabels.length === 0) {
    return {
      status: 'undetermined',
      reason: '当前情绪标签为空 ⇒ 无共振对象(这是「没拿当前情绪」,不是「没有共鸣」;不补 false)',
    };
  }
  const triggered: string[] = [];
  const without: string[] = [];
  for (const entry of library) {
    const tag = entry.emotionalTag;
    if (tag === undefined || tag === '') {
      without.push(entry.id);
      continue;
    }
    if (input.resonates(tag, input.currentEmotionLabels) === true) triggered.push(entry.id);
  }
  return { status: 'resolved', value: { triggered, without } };
}

/** 「主动联想」载荷:模型给出的条目 id ＋ 理由留档。 */
export interface ActiveAssociationPayload {
  readonly entryIds: readonly string[];
  readonly rationale: string;
}

/**
 * **三 · 主动联想**(L287「模型在推演时自行判断」)。
 *
 * ⚠️ 本函数**只做保真透传**:资产 L290 明写它是「唯一一个**由模型而非代码**触发」的入口
 * ⇒ 代码**不得**在此加任何 gating(加 gating ＝ 代码替模型判「该不该想起」)。
 * 两条拒收:`rationale` 空串(要留「为什么想起」的痕迹);`entryId` 空串或重复。
 */
export function matchByModel(payload: ActiveAssociationPayload): readonly string[] {
  if (typeof payload.rationale !== 'string' || payload.rationale.trim() === '') {
    throw new Error('主动联想的 rationale 不得为空(资产 L287「模型自行判断」——判断理由必须留档,否则无从区分它与另三条触发)');
  }
  const seen = new Set<string>();
  for (const id of payload.entryIds) {
    if (typeof id !== 'string' || id === '') throw new Error(`主动联想给出空条目 id(收到 ${JSON.stringify(id)})`);
    if (seen.has(id)) throw new Error(`主动联想给出的条目 id 重复:${id}(同一条不重复触发)`);
    seen.add(id);
  }
  return payload.entryIds;
}

/**
 * **四 · 显式请求**(L288「用户 明确提及过去的事」)。
 *
 * 判据＝用户消息里出现**时间指代词**(「过去／以前／上次／那天／当时／还记得／想起／那次」)
 * —— 该词表取自本条资产的**原样句**「明确提及**过去的事**」,是**词表**不是**数值**
 * (R9 数值纪律只管系数/阈值;此处不引入任何阈值,只做子串在场判定)。
 * ⚠️ 这是**必要条件的近似**:命中 ≠ 一定是显式请求 ⇒ 代码只**提出候选**,
 *   是否按显式请求检索**仍由调用方/模型裁**(与「不许替模型裁」同纪律)。
 */
export const PAST_REFERENCE_MARKERS = ['过去', '以前', '上次', '那天', '当时', '还记得', '想起', '那次'] as const;

export interface ExplicitRequestOutcome {
  readonly matched: boolean;
  readonly matchedMarkers: readonly string[];
  /** 本判据的定位声明(必须随产出报出:它是必要条件近似,不是判定)。 */
  readonly judgmentKind: string;
}

export const EXPLICIT_REQUEST_JUDGMENT_KIND =
  '必要条件近似(词表取自资产 L288 原样句「明确提及过去的事」);命中只作候选,不是「一定按显式请求检索」的判定';

export function matchByExplicitRequest(userMessage: string): ExplicitRequestOutcome {
  if (typeof userMessage !== 'string') {
    throw new Error(`用户消息必须是字符串(收到 ${String(typeof userMessage)})—— 本判据只读消息文本`);
  }
  const matchedMarkers = PAST_REFERENCE_MARKERS.filter((marker) => userMessage.includes(marker));
  return { matched: matchedMarkers.length > 0, matchedMarkers, judgmentKind: EXPLICIT_REQUEST_JUDGMENT_KIND };
}
