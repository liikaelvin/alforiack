/**
 * core/main-time-step.ts —— `s14.time` 的时间步监听者（未注入端口时的 `unimplemented` 回执；不发明数值）。
 */
import type { TriggerModuleSpec } from './main-trigger-types.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * `X3`（总表 `M11`）· **`s14.time` 的时间步监听者**
 *
 * 改前：`s14.time` 在 `core/events.ts` 有定义、在 `adapters/ui-api-wired.ts:EVENT_SIGNALS` 有折法
 *   （外部事件 `tick` → 承载信号 `s14.time`；事件名是外部契约，本单未改），但**装配里没有任何模块监听它** ⇒ `GET /tick` 答 200、`modules=[]`、`wrote=0`、
 *   什么都不做（A 单的 S2）——**静默空转**：看不出"这一拍没做事"是因为没人听。
 * 改后：本模块**在场**（无条件登记），每拍往自己片区 `time-step` 落一条**显式回执**：
 *   `status:'unimplemented'` ＋ `code` ＋ `needs[]`（还缺哪几样入参）＋ 为什么本层做不了。
 *   ⇒ `/tick` 的 `steps[].modules` 不再为空、`wrote≥1`、片区里有可核的拒绝记录。
 *
 * 口径：**不发明**任何数值/节律。心跳节拍（arousal／rate／heartbeatConfig）归 `adapters/heartbeat-tick.ts`（导出名 `runHeartbeatBeat`）
 * 与其数据件，日历定时归 `core/scheduler.ts:timer`，四个作业执行体归 `triggers.jobRunners`——
 * 这些都没有实现体／入参在本层 ⇒ 本模块**只如实报缺**，不假装跑过（与 `jobs.*.receipts` 的 `unrun` 口径同向）。
 *
 * 〔H42·V4〕**上面这条「本层没有实现体」现在只对「未注入端口」的装配成立**：
 * `createWiredMain({ timeStep })` 注入了 `HeartbeatBeatPorts` ⇒ 登记的是
 * `core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`（**真跑一拍**：结算 → 判断 → 开口 → 甲案交付 →
 * 断面经 `main.io` 写回，整拍有 `seq`）。`GET /heartbeat` 因此不再是「main 之外的第二执行器」；
 * 未注入的桥（如 `/tick` 那条）仍落 `status='unimplemented'` 回执，口径不变（见 `app/reports/h42-V4.md`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */
export const TIME_STEP_MODULE_ID = 'time-step';

/** 时间步**还缺**的入参（逐条点名；空＝本层已能真跑）。来源＝各自归属单，本层不替它们取值。
 *  〔H42·V4〕第一条（心跳档入参）在 `createWiredMain({ timeStep })` 注入端口时**已提供** ⇒ 那时的监听者是
 *  `heartbeat-beat` 模块（见 `core/modules/heartbeat-beat.ts`），本清单只用于**未注入**的回执。 */
export const TIME_STEP_MISSING_INPUTS = [
  '心跳档一拍的能力：结算／开口／队列／交付／断面写口（归装配 `createWiredMain({ timeStep })` 注入；缺 ⇒ 本层只留回执，实现体见 core/modules/heartbeat-beat.ts）',
  '日历定时入参：dayCut／weekStartDay／calendar／debts／schedulerState（归 core/scheduler.ts:timer 的调用方）',
  '作业执行体：triggers.jobRunners 里的 settle／compress／diary／creed-rearrange（仓内只有类型、无实现体）',
] as const;

export function timeStepModule(): TriggerModuleSpec {
  return {
    id: TIME_STEP_MODULE_ID,
    on: ['s14.time'],
    requires: [...TIME_STEP_MISSING_INPUTS],
    provides: [`cache:${TIME_STEP_MODULE_ID}.status`],
    handle({ now }) {
      return {
        patch: [{
          owner: TIME_STEP_MODULE_ID,
          data: {
            signal: 's14.time',
            status: 'unimplemented',
            code: 'time-step-unimplemented',
            at: now,
            reason: '本层没有时间步的实现体：这一拍没做事（改前这里是「没有模块监听」，无声；现在每拍留一条回执）',
            needs: [...TIME_STEP_MISSING_INPUTS],
          },
        }],
        emits: [],
      };
    },
  };
}
