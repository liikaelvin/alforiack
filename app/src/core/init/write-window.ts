/**
 * core/init/write-window.ts —— **用户的直接写窗口**（建档期开，建档完成即关）
 *
 * ## 所有者口径（2026-12-04，逐字）
 * 「用户建档的时候，是用户唯一一次直接写入的机会。然后，建档完成了，用户直接写入的权限也就关闭了。」
 *
 * ## 判据
 * **死档案封存**（`dead-archive.json` 存在）＝**建档完成**（确认的最后一步就是封存它）。
 * 只看断面不行：断面是确认流程里先写的，中途失败会留下「断面在、没封存」——
 * 那种情况必须允许重跑建档（`smoke-chain` 的副本起点就是这一档）。此后：
 * - `/init/archive`（写身份／草稿）、`/init/render`＋`/init/render/confirm`（写认知／记忆草稿）
 *   一律拒绝，点名「用户直写已关闭」；
 * - 角色主模型与抄写／整理／期待 agent **不受此门约束**——它们走的是另一套写者身份
 *   （`core/persist/store.ts` 的白名单），不是「用户直写」。
 *
 * ## 为什么用文件判定而不是会话标志
 * 会话是进程内的，换进程就没了；「建过档没有」必须看盘上事实（与 `/init/state.confirmed` 同源）。
 */

import { existsSync } from 'node:fs';

/**
 * 死档案落点（**唯一一份定义**：`adapters/draft-store.ts` 从这里引用）。
 * 建档确认的最后一步就是写它 ⇒ 它在＝建档完成。
 */
export const DEAD_ARCHIVE_FILE = 'app/runtime/dead-archive.json';

/** 用户直写还开着吗（死档案未封存 ⇒ 还没建完档 ⇒ 开着）。 */
export function userWriteOpen(deadArchiveFile: string = DEAD_ARCHIVE_FILE): boolean {
  return !existsSync(deadArchiveFile);
}

/** 关了就抛（点名是权限，不是参数错误）。 */
export function assertUserWriteOpen(deadArchiveFile: string = DEAD_ARCHIVE_FILE): void {
  if (userWriteOpen(deadArchiveFile)) return;
  throw new Error('[权限] 建档已完成：用户的直接写入已关闭（/init/archive、/init/render* 不再接受写入；要重来请先删档案）');
}
