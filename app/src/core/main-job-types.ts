/**
 * core/main-job-types.ts —— 作业执行体与收据：`jobRunners` 的键集与调用形状（调度器四件＋结算五件）。
 */
import type { JobId } from './scheduler.js';
import type { SettlementCall, SettlementRunnerId } from './modules/due-settlement.js';

/** 一次作业收据：`run`＝执行体跑过；`unrun`＝没注入执行体（如实记缺什么）；`error`＝执行体抛了。 */
export interface JobReceipt {
  readonly job: JobId;
  readonly cause: string;
  readonly idempotencyKey: string;
  readonly dueAt: number;
  readonly status: 'run' | 'unrun' | 'error';
  readonly detail: string;
}

/**
 * 作业执行体（由调用方注入：结算／压缩／日记／信条重排各自的实现归他单，本层只调用）。
 *
 * ── `S2`（`h27`）追加：**键集与调用形状都放宽一格**，旧键一字未动 ─────────────────────────
 * 改前：只有调度器那四个 `JobId`（`settle`／`compress`／`diary`／`creed-rearrange`）；
 * 到期结算的五个 runner（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`，
 * 见 `core/modules/due-settlement.ts`）**无处登记** ⇒ 产品装配只能传空表，作业恒 `unrun`（`h26` P0-1）。
 * 改后：`JobRunnerKey = JobId | SettlementRunnerId`；调用形状取
 * `SettlementCall`（字段与 `JobCall` 同义且更宽：`job` 并集、`cause` 为 `string`），
 * 故**旧的 `JobCall` 照样可传**（结构上可赋值），本层 `runCalls` 一行未改。
 */
export type JobRunner = (call: SettlementCall) => void;

/** `jobRunners` 的键：调度器的作业 id ＋ 到期结算的五个 runner id。 */
export type JobRunnerKey = JobId | SettlementRunnerId;

/**
 * `jobRunners` 的**全部合法键**（顺序＝报告顺序：调度器四件在前、到期结算五件在后）。
 * 核验方按这张表核「注册了哪几个键」——表由两份清单拼成，不手写第二份。
 */
