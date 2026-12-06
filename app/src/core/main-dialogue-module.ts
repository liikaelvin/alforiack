/**
 * core/main-dialogue-module.ts —— **世界消息的对话模块**（登记归产品装配；出话体由入口注入；
 * 缺截止时刻 ⇒ 当场拒收并落显式回执，不静默断）。
 */
import type { Signal } from './events.js';
import type { CachePort } from './main-contract.js';
import { WORLD_REPLY_SIGNAL } from './hibernate.js';
import { dialogueRequestOf, type DialogueRequest } from './main-dialogue.js';
import type { TriggerModuleSpec } from './main-trigger-types.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * `R2` · **世界消息的对话模块**（登记归本层＝产品装配；出话体由入口注入）
 *
 * 改前：`world.said` 只在 `core/hibernate.ts` 里被**排出来**，产品装配（本函数）**没有登记任何** `world.said`
 * 的对话模块 ⇒ 世界消息（入睡／复苏）排进链后没人接，回应永远产不出（核验方 `v-chain2` ④ 的成因）。
 * 改后：本层登记模块 `dialogue`（`on:['world.said']`）——
 * - 入参先经 `dialogueRequestOf` 归一，**与 `user.said` 逐字段同一形状**（`sentence`／`who`／`replyWho`／
 *   `deadlineEpochSeconds`／`worldKind`）；
 * - 再交给**入口注进来的同一个出话体**（`DialogueCompose`）产出回应文本——`user.said` 那条链用的也是它；
 * - 回应写进自己片区 `dialogue`（一个片区一个写手）。
 *
 * **不做**：不产话、不调模型、不编一句、不自造截止时刻——出话体缺就**不建**（当场抛，点名缺什么）；
 * 出话体返回空文本 ⇒ 当场抛（空文本不算回应）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 对话模块的 id ＝ 它的缓存片区名（`patch.owner` 必须是它）。 */
export const DIALOGUE_MODULE_ID = 'dialogue';

/** 一次出话的产出：**要说的话**（非空）＋ 用了哪几段／缺哪几段（本层只转述，不补默认值）。 */
export interface DialogueReply {
  readonly text: string;
  readonly used?: readonly string[];
  readonly gaps?: readonly string[];
}

/**
 * **出话体**（`user.said` 与 `world.said` 用**同一个函数实例**＝同一条链）：由入口注入
 * （产品入口的 `/turn` 链＝`runSnapshotTurn` ＋ `composeReplyFromReadings`）。本层不产话、不调模型。
 */
export type DialogueCompose = (input: {
  readonly request: DialogueRequest;
  readonly signal: Signal;
  readonly now: number;
  readonly cache: CachePort;
}) => Promise<DialogueReply> | DialogueReply;

/** 世界消息 → 回应的模块（按**触发器名**监听 `world.said`；折叠与分派归本层）。 */
export function worldDialogueModule(options: { readonly compose: DialogueCompose }): TriggerModuleSpec {
  return {
    id: DIALOGUE_MODULE_ID,
    on: [WORLD_REPLY_SIGNAL],
    requires: ['sentence', 'who', 'replyWho', 'deadlineEpochSeconds', 'dialogue.compose（入口注入的出话体）'],
    provides: ['reply:text', `cache:${DIALOGUE_MODULE_ID}.text`],
    handle: async ({ signal, cache, now }) => {
      // 与 `user.said` 同一处归一：缺正文／缺「谁说的」⇒ 当场抛（不排空回合）
      const request = dialogueRequestOf({ event: 'world.said', payload: signal.payload });
      // ── `X3`（总表 `M5`：`/app/open` 200 但世界消息链断，且**看不见**） ──────────────────────────
      // 改前：宿主没给截止时刻时，这里**抛** ⇒ 整拍 `stopped='error'`、世界消息那条 emit 永久丢掉，
      //       而 HTTP 仍是 200（只有一句 `error` 字符串）⇒ 静默断。
      // 改后：**当场拒收**并往本片区落一条显式回执（`status:'refused'` ＋ `code` ＋ 缺什么 ＋ 怎么补），
      //       不抛 ⇒ 泵不停、游标前移；拒绝在 `/app/open` 的 `readouts.dialogue` 里读得到。
      // 口径不变：**不自造截止时刻**（数值没有依据 ⇒ 不发明，交宿主给）。
      if (request.deadlineEpochSeconds === null) {
        return {
          patch: [{
            owner: DIALOGUE_MODULE_ID,
            data: {
              event: request.event,
              worldKind: request.worldKind,
              sentence: request.sentence,
              from: { ...request.from },
              replyWho: request.replyWho === null ? null : { ...request.replyWho },
              deadlineEpochSeconds: null,
              status: 'refused',
              code: 'world-reply-deadline-missing',
              reason: '世界消息进对话链：缺宿主给的截止时刻（本层不自造预算）',
              supplyWith: '/app/open?deadlineEpochSeconds=<宿主给的绝对截止时刻，epoch 秒>',
              at: now,
            },
          }],
          emits: [],
        };
      }
      const reply = await options.compose({ request, signal, now, cache });
      const text = typeof reply.text === 'string' ? reply.text.trim() : '';
      if (text === '') {
        throw new Error(`对话链「${DIALOGUE_MODULE_ID}」：出话体对世界消息（${request.worldKind ?? '类型未给'}）返回空文本 ⇒ 不算回应（不替她编一句）`);
      }
      return {
        patch: [{
          owner: DIALOGUE_MODULE_ID,
          data: {
            event: request.event,
            worldKind: request.worldKind,
            sentence: request.sentence,
            from: { ...request.from },
            replyWho: request.replyWho === null ? null : { ...request.replyWho },
            deadlineEpochSeconds: request.deadlineEpochSeconds,
            text,
            used: [...(reply.used ?? [])],
            gaps: [...(reply.gaps ?? [])],
          },
        }],
        emits: [],
      };
    },
  };
}
