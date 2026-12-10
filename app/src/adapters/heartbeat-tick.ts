/**
 * adapters/heartbeat-tick.ts —— 心跳档的**两块适配侧能力**：读一次分档入参 ＋ 「有穿越才开口」那一次模型调用
 * （`w-hb`；〔H42·V4〕**一拍本体的编排已搬进 main 的模块层**）
 *
 * ## 本件现在还剩什么（H42·V4 之后）
 * 1. `readHeartbeatReading`：给**可见性闸**读一次「唤醒（`character.derived.arousal`）＋率」——纯读，不写盘；
 * 2. `openOnCross`：`settle` 出了 `proactive_cross` 才走的那一条支路（唯一调模型处）；
 *    缺料／缺模型／缺人设／缺截止时刻 ⇒ **如实记「不开口」**（不抛、不编）。
 *
 * ## 一拍本体搬去哪了（这是 H42·V4 的核心改动）
 * 改前：本件的 `runHeartbeatBeat` 自己 `settleAtEntry` → `writeSnapshot`，**不经 main**、整跳无 `seq`
 * ⇒ 审计 `h39-A.md:16-19` 点名 `GET /heartbeat` 是「第三条不经过 main 的入口」；H39 只把它登记成常量
 * （`adapters/ui-api-all.ts:SECOND_EXECUTOR_ROUTES`）而没有收归（`h39-V.md:19`／`:45` 第 4 项）。
 *
 * 改后：**编排**（结算 → 判断有无穿越 → 开口 → 排队 → 交付 → 写回 → 回执）在
 * `core/modules/heartbeat-beat.ts:createHeartbeatBeatSpec`，由 `createWiredMain({ timeStep })` 登记到
 * `s14.time` 上；`GET /heartbeat` 只把请求翻成信号（`enqueue` + `pump`），整拍因此有 `seq`，
 * 断面写回走 `main.io.writeText('snapshot', …)`（与 `/turn` 同一原子写、同一本 `io.entries()` 账）。
 * 本件只提供**库函数**（结算／队列／交付／开口）与**读一次入参**——两条都由装配点（`ui-api-wired.ts`）
 * 经 `HeartbeatBeatPorts` 注入给模块，模块层不 import `adapters/**`（判据 ★V4-3）。
 *
 * ## 命名（〔H39·FA〕`tick` 不再当时间用）
 * 「一拍」＝心跳档的一次节拍，不是定时器（日历定时＝`core/scheduler.ts:timer`，经 `jobs.timer` 跑）。
 * ⚠️ **文件名仍是 `heartbeat-tick.ts`**：改名要动 `import` 之外的注释引用（`core/snapshot.ts`、
 * `core/main.ts` 的口径注），且 NEW 文件属写域外 ⇒ **待归属**（见 `h39-FA.md` ②9）。
 *
 * ## 读钟（〔H39·FA·A③〕同一拍只读一次）
 * 钟由 `GET /heartbeat` 的 handler **读一次**：同一个 `now` 既用来算闸，也放进信号载荷（`payload.at`）
 * 交给出模块 ⇒ 结算与写回用的是同一个「现在」，本件不另读钟。
 *
 * 口径：`team/spec-refresh.md` §2／§3（区间回放、真实时间戳、甲案不丢不并不改时间、交付后清空）
 * ＋`team/spec-proactive.md` §7（判断是读、**结算与判断不调模型**）。
 * ⇒ 本件**不 import 任何 Llm 实现**（只 `import type { Llm }` 作参数型）：模型调用只发生在
 *   「**有 `proactive_cross`**」这一条支路上，且那一次仍走 `adapters/proactive-open.ts`（既有件）。
 * 数值纪律：阈值／间隔／周期全部来自 `app/data/*.json`；`arousal` 缺 ⇒ **抛**（不补 0，RULES §0.4）。
 */
import { existsSync, readFileSync } from 'node:fs';

import { proactiveRate, type ProactiveRateConfig } from '../core/proactive-rate.js';
import { readSnapshotRaw, SNAPSHOT_FILE } from '../core/snapshot.js';
// `M1`：读侧一律经**派生读口**（盘上只有输入／状态 ⇒ 派生块现算补回内存；不写盘）。
import { readDerivedSnapshot } from '../core/derive/derived-read.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { Timestamp } from '../types/time.js';
import type { OpeningLine } from './proactive-open.js';
import { generateOpenings } from './proactive-open.js';
import type { EntrySettleRun } from './entry-pipeline.js';
import { PROACTIVE_CONFIG_FILE, PROACTIVE_MEMORY_FILE, proactiveAxesOfSnapshot, readRateMemory } from './proactive-refresh.js';

/** 读一次分档入参要的依赖：**本次的时钟读数**＋钟端口（派生读口要用）＋可换路径（只给自跑／测试）。 */
export interface HeartbeatBeatDeps {
  readonly clock: ClockSource;
  /** 本次节拍的时钟读数（epoch 秒）。**由调用方读一次**交进来：本件不再自己读钟（同拍同源）。 */
  readonly at: number;
  readonly snapshotFile?: string;
  readonly refreshConfigFile?: string;
  readonly heartbeatConfigFile?: string;
  readonly memoryFile?: string;
}

/** 心跳分档用的两个输入：唤醒（`character.derived.arousal`）与率（`core/proactive-rate.ts`）。 */
export interface HeartbeatReading { readonly now: number; readonly arousal: number; readonly rate: number }

const readJson = (file: string): unknown => {
  if (!existsSync(file)) throw new Error(`心跳缺文件（不补默认值）：${file}`);
  try { return JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/u, '')); }
  catch (error) { throw new Error(`心跳读到坏 JSON（${file}）：${(error as Error).message}`); }
};

/** 读一次（唤醒 ＋ 率），供 `nextIntervalMs(唤醒, 率, 配置)` 定下一拍；时刻取调用方给的 `deps.at`（不另读钟）。 */
export function readHeartbeatReading(deps: HeartbeatBeatDeps): HeartbeatReading {
  const now = deps.at;
  // `M1`（P0-1）：**经派生读口读**——盘上断面瘦身、没有派生块（`character.emotionResting` 等），
  // 直取即抛（`GET /heartbeat?visible=1` 恒 500）。现算表只在内存，不写盘、不改写侧。
  const read = readDerivedSnapshot(deps.snapshotFile ?? SNAPSHOT_FILE, deps.clock);
  const config = readJson(deps.heartbeatConfigFile ?? PROACTIVE_CONFIG_FILE) as ProactiveRateConfig;
  const memory = readRateMemory(deps.memoryFile ?? PROACTIVE_MEMORY_FILE);
  const arousal = read.snapshot.character.derived?.['arousal'];
  if (typeof arousal !== 'number' || !Number.isFinite(arousal)) {
    throw new Error('心跳按唤醒分档，但断面缺 character.derived.arousal（不补默认值）');
  }
  // 〔B-39〕四根人格轴由断面原文现读（缺 ⇒ 抛并点名；不按 0.5 顶）。
  const axes = proactiveAxesOfSnapshot(readSnapshotRaw(deps.snapshotFile ?? SNAPSHOT_FILE));
  return { now, arousal, rate: proactiveRate({ snapshot: read.snapshot, memory, now, config, axes }).rate };
}

/** 开口那一路要的料（缺任一项 ⇒ 如实不开口，不编）。 */
export interface OpenOnCrossDeps {
  readonly llm?: Llm;
  readonly persona?: string;
  readonly memoryFile?: string;
  /** 开口那一次模型调用的截止时刻（宿主给；缺 ⇒ 如实不开口，不代填）。 */
  readonly deadline?: Timestamp;
}

/**
 * 有穿越才走这一支：缺料／缺模型／缺时刻 ⇒ 如实记「不开口」，**不抛也不编**。
 *
 * 〔H42·V4〕从 `runHeartbeatBeat` 里拆出来的**唯一调模型处**：现在由 `createHeartbeatBeatSpec` 经端口
 * （`HeartbeatBeatPorts.open`）调用，因此模型调用发生在 **main 的 pump 里**（这一拍有 `seq`）。
 */
export async function openOnCross(
  run: EntrySettleRun, deps: OpenOnCrossDeps, at: number,
): Promise<{ readonly lines: readonly { readonly at: number; readonly text: string; readonly memoryId?: string }[]; readonly note: string }> {
  const persona = deps.persona ?? '';
  if (!run.decision.initiate) return { lines: [], note: `有穿越但无料（${run.decision.reason}）⇒ 不开口` };
  if (deps.llm === undefined) return { lines: [], note: '有穿越但宿主未给模型端口 ⇒ 不开口（不调模型）' };
  if (persona.trim() === '') return { lines: [], note: '有穿越但缺档案 persona ⇒ 不开口（不代人设）' };
  if (deps.deadline === undefined) return { lines: [], note: '有穿越但缺截止时刻 ⇒ 不开口（不代填 deadline）' };
  const candidates = run.decision.candidates;
  const spoken: readonly OpeningLine[] = await generateOpenings(candidates, {
    persona, snapshot: run.before, deadline: deps.deadline, memoryFile: deps.memoryFile ?? PROACTIVE_MEMORY_FILE, at,
  }, deps.llm);
  // 逐条带上料来源（`memoryId`）：船同一批候选，一句对一条；排进队列后可回指是哪条记忆（不编 id）。
  const lines = spoken.map((line, index) => ({
    at: line.at,
    text: line.text,
    ...(candidates[index] === undefined ? {} : { memoryId: candidates[index]!.memoryId }),
  }));
  return { lines, note: `有穿越 ⇒ 逐条开口 ${String(lines.length)} 条（唯一调模型处）` };
}
