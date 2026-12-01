/**
 * core/clock-holder.ts —— **本进程那一只钟**（core 内部的时间源登记处）
 *
 * ## 为什么要有这一格
 * B-17 立了「触发器是唯一时间源」，B-18 第 1 波把 core 里**自己读钟**的地方收口到端口
 * （`ports/clock.ts` 的 `ClockSource`）。收口时撞到一件结构事实：
 * - `core/main.ts` 的钟是装配注入的（`MainDeps.clock`）⇒ 它自己能读到；
 * - 但 `core/modules/due-settlement.ts`（由 `adapters/ui-api-wired.ts` 建）、
 *   `core/salience-wire.ts`（产品链零参数调用）、`core/init/archive-form.ts`（由 cli／adapters 调）
 *   **手上没有钟**，而它们的建库／调用点都在 core 写域之外（第 2 波才接线）。
 *
 * 本件给的是**同一个实例**的登记口：`createMain` 建库那一刻把 `deps.clock` 装进来，
 * 上述三处按 `where` 名字去取。**它们读到的是同一只钟**——这正是「两套时间」要消掉的东西。
 *
 * * ## 它不是「模块级默认取系统钟」的兜底
 * - **没有缺省实现**：不 new 系统钟、不读系统墙钟、不回退任何实现；
 * - 没装就来取 ⇒ `requireClockSource` **抛错并点名是谁要的**（`where`）；
 * - 只登记一个**已经被装配注入的** `ClockSource` 实例，本件自己不产时间。
 *
 * ## 既有先例（同一形态，不是新花样）
 * `core/trace-store.ts` 的 `installTurnLanding(landing, policy)`：模块级落盘端口也是这么登记进去的，
 * 没装时由装配方选 `compat`／`strict`。本件只做 `strict` 一档（缺 ⇒ 抛）。
 *
 * ## 第 2 波要做的
 * 下面三处的**调用点**（`adapters/ui-api-wired.ts` 的 `createDueSettlement({...})`、
 * `core/pipeline.ts` 的 `productSalienceReading()`、`cli/init-first.ts` 的 `toDeadArchive()`）
 * 应当各自显式传 `clock`，届时本件可摘。现在留着是为了「让 core 先只有一只钟」，而不是为了让谁好写。
 */

import type { ClockSource } from '../ports/clock.js';

/** 本进程已登记的那一只钟（没装 ⇒ `null`；有且只有一个）。 */
let installed: ClockSource | null = null;
/** 谁装的（读数用：判断「是不是 main 装的」）。 */
let installedBy: string | null = null;
/** 换了几次（同一只钟重复登记不算换）。读数用：一个进程里出现多个安装点，这里会看得见。 */
let replaces = 0;

/**
 * 登记本进程的钟。**同一只钟重复登记 ⇒ 幂等**（`createMain` 可能被建多次）；
 * 换另一只 ⇒ 覆盖并记一次 `replaces`（读数看得见，不静默）。
 * 不抛的理由：`createMain` 是装配产物，夹具／脚本一个进程里建两次是合法的；
 * 但「同一时刻有两个读法」这种病由参数检查兜住（`clock` 必须是真 `ClockSource`）。
 */
export function installClockSource(clock: ClockSource, installedByName: string): void {
  if (clock === null || typeof clock !== 'object' || typeof clock.now !== 'function') {
    throw new Error(`[clock-holder] ${installedByName}：登记的不是 ClockSource（缺 now()）⇒ 拒装`);
  }
  if (installed !== null && installed !== clock) replaces += 1;
  installed = clock;
  installedBy = installedByName;
}

/** 已登记的钟（没装 ⇒ `null`）。**只读**：调用方自己决定「没有时怎么办」。 */
export function installedClockSource(): ClockSource | null {
  return installed;
}

/**
 * 取本进程的钟；**没装 ⇒ 抛错点名 `where`**（不取系统时间、不发明默认实现）。
 * `where` 写清「谁在哪一步要时间」，好让装配方一眼看出少给的是哪一格。
 */
export function requireClockSource(where: string): ClockSource {
  if (installed === null) {
    throw new Error(
      `[clock-holder] ${where}：本进程没有登记时钟（ClockSource 未安装）⇒ 不取系统时间、不发明默认钟。`
      + '装配点先 `installClockSource(clock, "…")`（产品路径上由 `createMain` 装 `MainDeps.clock`）',
    );
  }
  return installed;
}

/** 摘掉登记（夹具跑完清场用；产品路径不调）。 */
export function clearClockSource(): void {
  installed = null;
  installedBy = null;
  replaces = 0;
}

/** 读数：装没装、谁装的、换过几次（判据不靠猜「钟是不是同一个」）。 */
export function clockSourceReadout(): { readonly installed: boolean; readonly installedBy: string | null; readonly replaces: number } {
  return { installed: installed !== null, installedBy, replaces };
}
