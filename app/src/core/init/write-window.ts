/**
 * core/init/write-window.ts —— **用户的直接写窗口**（建档期开，建档完成即关）
 *
 * ## 所有者口径（2026-12-04，逐字）
 * 「用户建档的时候，是用户唯一一次直接写入的机会。然后，建档完成了，用户直接写入的权限也就关闭了。」
 *
 * ## 判据
 * 断面落盘（`snapshot.json` 存在）＝**建档完成**。此后：
 * - `/init/archive`（写身份／草稿）、`/init/render`＋`/init/render/confirm`（写认知／记忆草稿）
 *   一律拒绝，点名「用户直写已关闭」；
 * - 角色主模型与抄写／整理／期待 agent **不受此门约束**——它们走的是另一套写者身份
 *   （`core/persist/store.ts` 的白名单），不是「用户直写」。
 *
 * ## 为什么用文件判定而不是会话标志
 * 会话是进程内的，换进程就没了；「建过档没有」必须看盘上事实（与 `/init/state.confirmed` 同源）。
 */

import { existsSync } from 'node:fs';

import { SNAPSHOT_FILE } from '../snapshot.js';

/** 用户直写还开着吗（断面不存在 ⇒ 还没建档 ⇒ 开着）。 */
export function userWriteOpen(snapshotFile: string = SNAPSHOT_FILE): boolean {
  return !existsSync(snapshotFile);
}

/** 关了就抛（点名是权限，不是参数错误）。 */
export function assertUserWriteOpen(snapshotFile: string = SNAPSHOT_FILE): void {
  if (userWriteOpen(snapshotFile)) return;
  throw new Error('[权限] 建档已完成：用户的直接写入已关闭（/init/archive、/init/render* 不再接受写入；要重来请先删档案）');
}
