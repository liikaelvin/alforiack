/**
 * core/memory/topic-agent-line-parse.ts —— 解析：v9 一行 JSON 的解析与动作／字段同义词归一（含停止产出的读数常量）。
 */

import { fail, isRecord, trimmedOrNull } from './topic-agent-shared.js';
import { TOPIC_VIRTUAL_WORDS, type TopicLine, type TopicLineRef } from './topic-agent-line.js';

// ─────────────────────────────────────────────────────────────────────────────
// ③ 解析 ＋ 结构化校验（六条，逐条给读数）
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 动作的内部口径。
 * 〔H291〕模型产出三种：`merge`（接已有）／`new`（开新线）／`drop`（不落线）。
 * `branch`（分岔）／`join`（合并）**停止产出**：仍在联合类型里，因为旧数据里带 `branchFrom`／`mergeFrom`
 * 指针的线仍要被 `traceLine`／`normalizeLines` 认出来；校验 ① 已不再收这两个动作。
 */
export type TopicAction = 'merge' | 'new' | 'drop' | 'branch' | 'join';

/** 模型可以产出的动作（① 只认这三个）。 */
export const TOPIC_PRODUCIBLE_ACTIONS: readonly TopicAction[] = Object.freeze(['merge', 'new', 'drop']);

/** 通过校验后的规范化动作（字段齐、类型对）。 */
export interface NormalizedTopicAction {
  readonly action: TopicAction;
  readonly topicId: string | null;
  readonly topicName: string | null;
  readonly summary: string;
  readonly renameTo: string | null;
  readonly renameWhy: string | null;
  readonly why: string | null;
  /** 〔H291〕接已有：承接的那一段事件在该线上的编号（必填，② 拦）。 */
  readonly afterEventId: string | null;
  /** 〔H286〕岔口指针（H291 起模型不再产出；旧数据仍可能有）。 */
  readonly branchFrom: TopicLineRef | null;
  /** 〔H286〕汇合指针（H291 起模型不再产出；旧数据仍可能有）。 */
  readonly mergeFrom: readonly TopicLineRef[] | null;
}

/** 单条校验读数。 */
export interface TopicCheckReading {
  /** ①…⑥，与简报逐条对应。 */
  readonly id: '①' | '②' | '③' | '④' | '⑤' | '⑥';
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

/** 一次云端回复的校验结果（`ok` 时才带 `action`）。 */
export interface TopicActionValidation {
  readonly ok: boolean;
  readonly checks: readonly TopicCheckReading[];
  /** 不通过的具体错误（原样写回下一次提示词）。 */
  readonly errors: readonly string[];
  readonly action: NormalizedTopicAction | null;
}

/**
 * 解析：只认一行 JSON 对象（多行／空／坏 JSON／非对象 ⇒ 直接给解析错误）。
 * @deprecated〔H303〕v9 链已从产品路径摘掉（改用文件末尾的 v19 整理链 `tidySegment`）；保留本件只为回退，产品不再调用。
 */
export type ParsedTopicReply =
  | { readonly ok: true; readonly raw: Record<string, unknown> }
  | { readonly ok: false; readonly why: string };

export function parseTopicReply(raw: string): ParsedTopicReply {
  if (typeof raw !== 'string') return { ok: false, why: `回复不是字符串：${JSON.stringify(raw)}` };
  const text = raw.trim();
  if (text === '') return { ok: false, why: '空回复' };
  if (text.includes('\n')) return { ok: false, why: `不是一行（${String(text.split('\n').length)} 行）` };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    return { ok: false, why: `JSON 坏：${error instanceof Error ? error.message : String(error)}` };
  }
  if (!isRecord(value)) return { ok: false, why: `JSON 不是对象：${text.slice(0, 80)}` };
  return { ok: true, raw: value };
}

/** ① 认的动作集＝三个（`branch`／`join` 停止产出，见 `TopicAction` 注释）。 */
export const ACTIONS: readonly TopicAction[] = TOPIC_PRODUCIBLE_ACTIONS;

/** 停止产出的动作（① 拦下时用这段原文说明：字段保留、停止产出）。 */
export const TOPIC_RETIRED_ACTIONS: readonly TopicAction[] = Object.freeze(['branch', 'join']);
export const TOPIC_RETIRED_ACTION_NOTE = '分岔／合并已停止产出（branchFrom／mergeFrom 字段保留在 schema 里，模型不再产出）';

/**
 * 入参边界的同义词归一：提示词让模型用中文三选一（接已有／开新线／不落线）与 `lineId`／`lineName`／
 * ` renamedTo` 三个字段名；内部口径（`TopicAction`／`topicId`／…）不变。旧调用方与旧自检的英文口径、
 * 旧中文名（落线／开线）照收；岔口／并线只保留英文别名用于给出「已停止产出」的明确读数。
 */
const ACTION_ALIASES: Readonly<Record<string, TopicAction>> = Object.freeze({
  merge: 'merge',
  new: 'new',
  drop: 'drop',
  branch: 'branch',
  join: 'join',
  '岔口': 'branch',
  '并线': 'join',
  '分岔': 'branch',
  '合并': 'join',
  '接已有': 'merge',
  '落线': 'merge',
  '开新线': 'new',
  '开线': 'new',
  '不落线': 'drop',
});

const FIELD_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  lineId: 'topicId',
  lineName: 'topicName',
  renamedTo: 'renameTo',
  renamedWhy: 'renameWhy',
  // 〔H291〕承接位置的同义写法（宽容收，规范键只有一个）：afterEventId。
  afterEvent: 'afterEventId',
  afterEntryId: 'afterEventId',
  'after': 'afterEventId',
});

/** 指针归一：接受 {lineId, afterEntryId}，也接受 {line, after}／{lineId, after} 这类同义写法（都归一成规范键）。 */
export function normalizeRef(raw: unknown): TopicLineRef | null {
  if (!isRecord(raw)) return null;
  const lineId = trimmedOrNull(raw.lineId ?? raw.line ?? raw.topicId);
  const afterEntryId = trimmedOrNull(raw.afterEntryId ?? raw.after ?? raw.entryId ?? raw.eventId);
  if (lineId === null || afterEntryId === null) return null;
  return Object.freeze({ lineId, afterEntryId });
}

export function normalizeCandidate(candidate: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...candidate };
  for (const [alias, canonical] of Object.entries(FIELD_ALIASES)) {
    if (out[canonical] === undefined && out[alias] !== undefined) out[canonical] = out[alias];
  }
  // 〔H291〕动作键：v8 正文用 `choice`，旧口径用 `action`；两个键都收，归一成内部 `action`。
  if (out.action === undefined && out.choice !== undefined) out.action = out.choice;
  const rawAction = typeof out.action === 'string' ? (out.action as string).trim() : '';
  const mapped = ACTION_ALIASES[rawAction];
  if (mapped !== undefined) out.action = mapped;

  // 〔H286〕岔口：接受嵌套 branchFrom，也接受「lineId ＋ afterEntryId」平铺写法（两者只差一层壳）。
  if (out.branchFrom === undefined) {
    const flat = normalizeRef({ lineId: out.lineId, afterEntryId: out.afterEntryId });
    if (flat !== null) out.branchFrom = flat;
  }
  // 〔H286〕并线：mergeFrom 归一成规范键数组（≥2 条才留；不足交给 ② 拦）。
  if (Array.isArray(out.mergeFrom)) {
    const refs = out.mergeFrom.map((raw) => normalizeRef(raw)).filter((ref): ref is TopicLineRef => ref !== null);
    out.mergeFrom = refs;
  }
  return out;
}

export function normalizeRefs(value: unknown): readonly TopicLineRef[] | null {
  if (!Array.isArray(value)) return null;
  const refs = value.map((raw) => normalizeRef(raw)).filter((ref): ref is TopicLineRef => ref !== null);
  return refs.length === value.length && refs.length > 0 ? Object.freeze(refs) : null;
}


export function isVirtualWord(name: string): boolean {
  return (TOPIC_VIRTUAL_WORDS as readonly string[]).includes(name);
}
