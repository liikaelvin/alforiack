#!/usr/bin/env node
/**
 * cli/state-path-check.ts —— **入口装配的状态文件存在性自检**（〔H39·FC〕）
 *
 * ## 它替谁把关（审计出处）
 * `h39-C.md:35`（①-1）的读数：最后一轮 `seq=60` 在尾模块 `turn` 抛
 * `读不到文件:app/runtime/state.json(ENOENT)`，主泵折 `stopped='error'`、游标不前移
 * ⇒ 「数据落了、游标没走」，下次启动会把同一条信号**重放**（六片区再追加一份同 seq 记录）。
 * `h39-C.md:39`（第 1 项）给的处置：读点是 `adapters/ui-api.ts` 的 `readStateFile(config.statePath)`，
 * **最小改法是装配入口（`app/src/cli/**` 传 `statePath` 处）先跑 `/init/confirm` 生成状态文件，
 * 或把该路默认值改到已有状态件——并补一条「`/turn` 的 statePath 存在性」启动自检**。
 *
 * ## 本件做什么、不做什么
 * - **做**：读取点前把「装配要交给 `/turn` 的状态文件在不在、是不是可读文件」核一遍；
 *   不在 ⇒ **当场抛**并点名（要么先跑 `POST /init/confirm` 生成，要么把装配的 `statePath` 指到已有的那份）。
 * - **不做**：**不造文件**（`app/runtime/state.json` 的缺件不属本排写域，见 `h39-C.md:63` 第 9 项）；
 *   不读内容（形状校验仍归 `adapters/file-inputs.ts:readStateFile`／`turn-feed` 各自的口径）；
 *   不改任何路由／不新增写入口。
 */

import { existsSync } from 'node:fs';

/**
 * 装配自检：`statePath` 必须是**已存在**的那一份（路径非空 ＋ 在盘上）。
 *
 * ⚠️ 本件**只核存在性**，不核形状、不判「是不是普通文件」：`node:fs` 的类型声明在本仓是**按需补的**
 * （`adapters/node-builtins.d.ts` 只声明实际用到的形状，`statSync` 不在其中，而该文件不在本单写域），
 * 所以「目录顶替文件」这种情形留给读点自己抛（`readFileSync` 对目录是 `EISDIR`）；本自检要拦的是
 * ①-1 那种 `ENOENT`（装配把路径指到**根本不存在**的文件）。
 *
 * @param statePath 装配要交给 `/turn` 的状态文件（`UiWriteApiConfig.statePath`），工作区根相对或绝对均可。
 * @param where 谁在自检（错误文案里点名入口，例：`cli/ui-shell`）——出问题时一眼看出是哪条装配。
 */
export function assertStatePathExists(statePath: string, where: string): string {
  if (typeof statePath !== 'string' || statePath.trim() === '') {
    throw new Error(
      `[${where}] 装配缺 statePath：/turn 的断面读点会以「读不到文件」灭掉整轮（h39-C ①-1）⇒ 不启动（不发明默认路径）`,
    );
  }
  if (!existsSync(statePath)) {
    throw new Error(
      `[${where}] 装配给的 statePath 不在盘上：${statePath} —— /turn 的读点（adapters/ui-api.ts 的 readStateFile）`
        + '会当场抛 ENOENT、主泵折 stopped=error、游标不前移（下轮重放）'
        + '（h39-C ①-1）⇒ 处置只有两条：先跑 POST /init/confirm 生成这份状态文件，或把装配的 statePath 指到已有的那份；'
        + '本自检不代造文件',
    );
  }
  return statePath;
}
