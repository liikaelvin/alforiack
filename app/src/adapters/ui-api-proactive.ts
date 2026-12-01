/**
 * adapters/ui-api-proactive.ts —— **`GET /proactive`**：页面**重新聚焦**时的刷新口（`rate-wire`）
 *
 * 口径：所有者 2026-10-16「我们改成动态刷新。刷新次数跟时间流逝没关系，非用户触发应该不用调用模型吧？」
 * ⇒ 本路由**只在页面送达一次"重新聚焦"事件时被调用**：读一次钟 → 算一次率 → 写回断面
 *   `character.proactive`；**不调模型**（不 import 任何 Llm 端口）、**无定时器**。
 *
 * ⚠️ **不算新写入口**：服务端写入口仍恰 5 条（`WRITE_ACTIONS` 全是 POST，本路由是 GET、一字未加）；
 *   它写的是**同一份断面的同一段读数**，落盘仍走既有 `writeSnapshot`（原子写＋回读校验）。
 *   ⚠️ 它**不产出**任何业务数值：率与两腿全部来自 `core/proactive-rate.ts`。
 */
import { proactiveAxesOrGap, refreshProactive } from './proactive-refresh.js';
import { readSnapshotRaw } from '../core/snapshot.js';
import type { ServiceRoute } from './local-service.js';
import type { ClockSource } from '../ports/clock.js';

/** 该路由的依赖：钟（每事件读一次）＋断面路径（只给自跑／测试换路径）。 */
export interface ProactiveRouteConfig {
  readonly clock: ClockSource;
  readonly snapshotFile?: string;
}

/** **`GET /proactive`**（页面重新聚焦 ⇒ 刷新一次；只读信封，无模型调用）。 */
export function buildProactiveRoutes(config: ProactiveRouteConfig): readonly ServiceRoute[] {
  return [
    {
      method: 'GET',
      path: '/proactive',
      handler: () => {
        // 〔B-39〕五个派生量的自变量（四根人格轴）读不全 ⇒ **不算率、不编中位人、也不 500**：
        // 如实回一封信封「这次没算，因为缺谁」。算式口的纪律不变（缺轴抛），这里只是入口的两态回应。
        const axesRead = proactiveAxesOrGap(readSnapshotRaw(config.snapshotFile));
        if (axesRead.axes === null) {
          return JSON.parse(JSON.stringify({
            note: '页面重新聚焦：主动表达率这一轮**没算**（〔B-39〕缺人格轴，不按 0.5 顶）',
            event: 'refocus',
            available: false,
            gap: axesRead.gap,
          }));
        }
        const run = refreshProactive('refocus', {
          clock: config.clock,
          ...(config.snapshotFile === undefined ? {} : { snapshotFile: config.snapshotFile }),
        });
        return JSON.parse(JSON.stringify({
          note: '页面重新聚焦 ⇒ 刷新一次主动表达率（事件驱动；不调模型、无定时器）',
          event: run.event,
          available: true,
          proactive: run.stamp,
          snapshot: { file: run.write.path, chars: run.write.chars, verified: run.write.verified },
        }));
      },
    },
  ];
}
