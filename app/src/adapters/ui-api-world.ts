/**
 * adapters/ui-api-world.ts —— **世界两维的两条路由**（`task-177`）
 *
 * 从 `ui-api.ts` 拆出来，只为**行数**（该文件已越 400 行红线；`check-code-health` ①）。
 * **接口语义一字未改**：
 * - `GET /init/world`：**只读**读回（会话优先、其次盘上；都没有 ⇒ `stored:false,world:null`）。
 * - `POST /init/confirm` 的**落盘那一步**：在**既定写入口**里顺手写（写入口仍恰 5 条）。
 *
 * 世界两维**不参与任何计算**：这里只碰**状态文件**，而 `compileChain` 不吃状态文件。
 */

import { validateWorld } from '../core/compile/world.js';
import { persistWorldToStateFile } from './world-persist.js';
import { readPersistedWorld } from './world-store.js';
import type { InitSession, WorldRead } from './ui-api-world-types.js';
import type { ServiceRoute } from './local-service.js';

/**
 * **世界两维的读回解析**：**内存会话优先，其次盘上承载**。
 * 会话有 ⇒ `session`（改前行为不变）；会话没有、盘上有 ⇒ `state-file`（**重启后的那条路**）；
 * 都没有 ⇒ `stored:false` ＋ **可读原因**（**绝不发明值**）。⚠️ **只读**：不写、不建文件。
 */
export function resolveWorldRead(session: InitSession | undefined, statePath: string): WorldRead {
  const inSession = session?.world ?? null;
  if (inSession !== null && inSession !== undefined) {
    const verdict = validateWorld(inSession);
    return verdict.ok
      ? { stored: true, world: inSession, source: 'session', carriedInSession: true, reason: null }
      : { stored: false, world: null, source: 'none', carriedInSession: true, reason: `会话里的世界两维不合法（${String(verdict.code)}）：${String(verdict.message)}` };
  }
  const persisted = readPersistedWorld(statePath);
  if (persisted.present && persisted.world !== null) return { stored: true, world: persisted.world, source: 'state-file', carriedInSession: false, reason: null };
  return { stored: false, world: null, source: 'none', carriedInSession: false, reason: persisted.reason };
}

/**
 * **`GET /init/world`**（`task-172`／`task-177`；**只读**、受鉴权、无写入口）。
 * 读数四件：`stored`／`world`／`source`／`reason` ＋ 盘上承载文件路径。
 */
export function buildWorldRoute(config: { readonly session?: InitSession; readonly statePath: string }): ServiceRoute {
  return {
    method: 'GET',
    path: '/init/world',
    handler: () => {
      const read = resolveWorldRead(config.session, config.statePath);
      return {
        note: '`task-172`／`task-177`：世界两维（`env_nature`／`env_civ`）的**承载读回**（**只读**）；**只承载、不参与任何计算**',
        stored: read.stored,
        world: read.world,
        source: read.source,
        carriedInSession: read.carriedInSession,
        persistedPath: config.statePath,
        reason: read.reason,
        required: true,
        noDefault: true,
      };
    },
  };
}

/**
 * **`POST /init/confirm` 里的落盘那一步**（`task-177`）：会话里有世界两维才写；没有 ⇒ `null`（**不凭空造值**）。
 * - **不新增写入口**（本条路由是既定动作之一，落盘只是新副作用）；**不新建状态文件**（沿用既有 `statePath`）。
 * - 落盘失败 ⇒ **抛**（可见报错；**不留下"已确认但没落盘"**）——调用方在置确认时间**之前**调它。
 */
export function persistWorldAtConfirm(session: InitSession, statePath: string): ReturnType<typeof persistWorldToStateFile> | null {
  if (session.world === null || session.world === undefined) return null;
  return persistWorldToStateFile(statePath, session.world);
}
