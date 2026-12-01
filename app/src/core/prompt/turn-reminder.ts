/**
 * core/prompt/turn-reminder.ts —— **每轮时间快照**（照 `deepseek-ai/chat-demo` 的做法拿来）
 *
 * 出处：`chat-demo/src/services/chat/latestReminder.ts` 的 `createLatestReminder`（五元组、逗号分隔），
 * 以及 `chat-demo/src/services/chat/reply.ts:toRequestMessages` 的注入方式（**每轮插一条、内容变了才插**）。
 * 我们走 OpenAI 兼容口，没有 `latest_reminder` 这个 role ⇒ 压成一行短句放进 system 末尾。
 *
 * 为什么要有它：日志块只在开头写「对话开始于[…]」，历史轮次没有各自的时间锚；
 * 这条快照每轮刷新，模型不必再猜「现在几点、哪个时段、聊到第几轮」。
 *
 * 纪律：纯函数，不读时钟（`at` 由调用方给）；日期与星期用**东八区**（H274 的时区口径），不做 UTC 跨日。
 */

import { DAYPART_WINDOWS } from '../memory/time-query.js';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'] as const;



const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

const pad = (value: number): string => String(value).padStart(2, '0');

/** 把 epoch 毫秒换算成东八区的 `{year,month,day,hour,minute,weekday}`。 */
export function shanghaiPartsOf(atMilliseconds: number): { readonly year: number; readonly month: number; readonly day: number; readonly hour: number; readonly minute: number; readonly weekday: number } {
  const shifted = new Date(atMilliseconds + SHANGHAI_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    weekday: shifted.getUTCDay(),
  };
}

/** 该时刻落在 H274 的哪一段（按段名返回；与 `time-query.ts` 的窗口表同源）。 */
export function daypartOfHour(hour: number): string {
  for (const window of DAYPART_WINDOWS) {
    const inside = window.crossMidnight
      ? hour >= window.startHour || hour < window.endHour
      : hour >= window.startHour && hour < window.endHour;
    if (inside) return window.name;
  }
  return '未覆盖'; // 表里没覆盖到的时刻：如实报，不猜成某一时段
}

export interface TurnReminderInput {
  /** 这一轮的时刻（epoch 毫秒）。 */
  readonly at: number;
  /** 当前时段一共聊到第几轮（1 起；缺省不写）。 */
  readonly turnIndex?: number;
  /** 今天已经聊过多久（秒；缺省不写）。 */
  readonly talkedSeconds?: number;
}

/**
 * 一行时间快照，例：
 * `此刻：2026-11-27 星期五 · 晚上 · 本时段第 12 轮`
 * 只放**模型真用得上的**四样：日期、星期、时段、轮次（有余量再加已聊时长）。
 */
export function buildTurnReminder(input: TurnReminderInput): string {
  const parts = shanghaiPartsOf(input.at);
  const date = `${String(parts.year)}-${pad(parts.month)}-${pad(parts.day)}`;
  const weekday = `星期${WEEKDAYS[parts.weekday] ?? '?'}`;
  const daypart = daypartOfHour(parts.hour);
  const bits = [`此刻：${date} ${weekday} · ${daypart}`];
  if (input.turnIndex !== undefined && Number.isInteger(input.turnIndex) && input.turnIndex > 0) {
    bits.push(`本时段第 ${String(input.turnIndex)} 轮`);
  }
  if (input.talkedSeconds !== undefined && Number.isFinite(input.talkedSeconds) && input.talkedSeconds >= 60) {
    const minutes = Math.floor(input.talkedSeconds / 60);
    bits.push(`已聊 ${String(minutes)} 分钟`);
  }
  return bits.join(' · ');
}
