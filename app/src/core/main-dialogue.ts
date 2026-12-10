/**
 * core/main-dialogue.ts —— **对话链的唯一入参形状**：`user.said` 与 `world.said` 同一条链、同形状归一
 * （缺正文／缺「谁说的」⇒ 当场抛，不排空回合）。
 */
import type { EmitRequest } from './main-contract.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * `R2` · **信号 → 对话链**那一段（世界消息与用户发言走**同一条**链、**同一形状**的入参）
 *
 * ## 这一段补的是什么
 * 改前：`user.said` 的载荷（`sentence`／`who`／`deadlineEpochSeconds`）只有入口
 * （`adapters/user-said.ts:userSaidPayload`）那一份写法，`main.ts` 侧**不认、不校验**；
 * 世界消息（`core/hibernate.ts:worldReplyOf` 产出）进链时没有任何一处能证明「它的入参和用户那句一样」。
 * 改后：两个事件共用**一个**入参形状（`DialogueRequest`），由本函数**一次**读出来；缺 `sentence`／缺 `who`
 * ⇒ **当场抛**（不排一条空回合，也不替它编一句）。
 *
 * ## 不做
 * 不产话、不调模型、不写记忆：产出回复仍归登记在承载信号上的对话模块（入口给）；本段只保证「同一链、同一入参」。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 对话链认的两个事件：用户说的（`user.said`）与世界说的（`world.said`）——**同一条链**。 */
export const DIALOGUE_EVENTS = ['user.said', 'world.said'] as const;
export type DialogueEvent = (typeof DIALOGUE_EVENTS)[number];

/** 是不是对话事件（收窄；未知串一律 false，不猜）。 */
export function isDialogueEvent(value: unknown): value is DialogueEvent {
  return typeof value === 'string' && (DIALOGUE_EVENTS as readonly string[]).includes(value);
}

/** 对话链的**唯一入参形状**（`user.said` 与 `world.said` 逐字段同义；来源见 `R2` 段注释）。 */
export interface DialogueRequest {
  readonly event: DialogueEvent;
  /** 这句话（世界消息＝世界那条提示的**逐字原文**；用户消息＝用户打的那句）。 */
  readonly sentence: string;
  /** 谁说的（用户＝`{speaker:'user',kind:'user'}`；世界＝`{speaker:'world',kind:'world'}`）。 */
  readonly from: { readonly speaker: string | null; readonly kind: string | null };
  /** 她的回应记进记忆时的 `who`（世界消息那条＝`{speaker:'她',kind:'role'}`；用户那条没有这个键）。 */
  readonly replyWho: { readonly speaker: string; readonly kind: string } | null;
  /** 宿主给的**绝对**截止时刻（epoch 秒）；缺 ⇒ `null`（不发明预算）。 */
  readonly deadlineEpochSeconds: number | null;
  /** 世界消息的类型（`sleep`／`wake`）；用户消息 ⇒ `null`。 */
  readonly worldKind: string | null;
}

const textOrNull = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/**
 * 一条对话信号 → `DialogueRequest`。**缺关键项就抛**（点名缺什么，不排空回合）：
 * - 事件不在 `DIALOGUE_EVENTS` ⇒ 抛；
 * - `sentence` 不是非空串 ⇒ 抛（世界消息与用户那句都必须有正文）；
 * - `who` 不是对象或 `speaker` 不是非空串 ⇒ 抛（「谁说的」不许缺）。
 */
export function dialogueRequestOf(input: {
  readonly event: DialogueEvent;
  readonly payload: Readonly<Record<string, unknown>>;
}): DialogueRequest {
  const { event, payload } = input;
  const sentence = textOrNull(payload['sentence']);
  if (sentence === null) throw new Error(`对话链入参缺正文：${event}.sentence 不是非空串（不排空回合、不替它编一句）`);
  const whoRaw = payload['who'];
  const who = (typeof whoRaw === 'object' && whoRaw !== null && !Array.isArray(whoRaw)) ? whoRaw as Readonly<Record<string, unknown>> : null;
  const speaker = who === null ? null : textOrNull(who['speaker']);
  if (speaker === null) throw new Error(`对话链入参缺「谁说的」：${event}.who.speaker 不是非空串`);
  const replyRaw = payload['replyWho'];
  const replyBox = (typeof replyRaw === 'object' && replyRaw !== null && !Array.isArray(replyRaw)) ? replyRaw as Readonly<Record<string, unknown>> : null;
  const replySpeaker = replyBox === null ? null : textOrNull(replyBox['speaker']);
  const replyKind = replyBox === null ? null : textOrNull(replyBox['kind']);
  const rawDeadline = payload['deadlineEpochSeconds'];
  if (rawDeadline !== undefined && (typeof rawDeadline !== 'number' || !Number.isFinite(rawDeadline) || rawDeadline <= 0)) {
    throw new Error(`对话链入参 ${event}.deadlineEpochSeconds 若是给了，必须是正的有限数（收到 ${JSON.stringify(rawDeadline)}）`);
  }
  return {
    event,
    sentence,
    from: { speaker, kind: who === null ? null : textOrNull(who['kind']) },
    replyWho: replySpeaker === null || replyKind === null ? null : { speaker: replySpeaker, kind: replyKind },
    deadlineEpochSeconds: typeof rawDeadline === 'number' ? rawDeadline : null,
    worldKind: textOrNull(payload['worldKind']),
  };
}

/** 一条 emit 若是对话事件，就按**同一入参形状**校验（缺正文 ⇒ 抛，不排空回合）。 */
export function assertDialogueEmit(moduleId: string, emit: EmitRequest): void {
  if (!isDialogueEvent(emit.id)) return;
  try {
    dialogueRequestOf({ event: emit.id, payload: emit.payload ?? {} });
  } catch (error) {
    throw new Error(`模块「${moduleId}」排的对话信号「${emit.id}」入参不成立：${error instanceof Error ? error.message : String(error)}`);
  }
}
