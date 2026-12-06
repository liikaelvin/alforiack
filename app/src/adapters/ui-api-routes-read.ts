/**
 * `ui-api-routes-read.ts` —— **只读路由装配**（`buildUiRoutes`）。
 *
 * 每条只把请求转到盘上已有的函数／常量（`LANDS_ON` 是证据表）。
 */

// `fix-radar`（C2）：**组层**（组的 index 范围／分组／图）落在同目录 `radar-groups.ts`（400 行红线）。
// `B`：`/init/radar` 的**装配**搬去 `./ui-api-radar.ts`（位置＝当前草稿真值；无草稿 ⇒ null＋reason）。
//   ⇒ 本文件不再直接用 `groupViews`／`radarFigure`／`assertGroupRangesCover`／`PARAM_RANGE_*`／`ATTACHMENT_*`。
import { buildRadarRoute } from './ui-api-radar.js';
import { jsonOf } from './ui-api-route-json.js';
import { OBSERVATION_PROFILE } from '../core/plugin/index.js';
import { presentExpression, presentedLabels } from '../core/shell/presentation.js';
import { traceReadings } from '../core/shell/trace.js';
import { readStateFile } from './file-inputs.js';
import { buildWorldRoute } from './ui-api-world.js';
import { buildPresetPreviewRoute } from './init-preset.js';
// `B`：初始化三态的**实现**搬去 `./init-status.ts`（type 降级／conversion 降级／compose 真实现），
//   `GET /init/state`（确认后的只读快照）搬去 `./init-state.ts`；本文件只留接线（行数与职责）。
import { conversionRouteHandler, typeRouteHandler } from './init-status.js';
import { buildInitExtraRoutes } from './ui-api-init-extra.js';
import type { ServiceRoute } from './local-service.js';

import type { UiApiConfig } from './ui-api-config.js';

/** 造 UI 接口的路由表（**全是只读**；无任何写入口）。 */
export function buildUiRoutes(config: UiApiConfig): readonly ServiceRoute[] {
  return [
    {
      method: 'GET',
      path: '/present/self',
      handler: () =>
        jsonOf({
          note: 'C1「她此刻的样子」＝只读聚合；来源限定＝表达断面＋痕迹＋装了什么（**未新增任何写入口**）',
          expression: presentExpression(OBSERVATION_PROFILE),
          labels: presentedLabels(presentExpression(OBSERVATION_PROFILE)),
          trace: traceReadings(config.host.traceLedger()),
          installed: config.host.listMounted(),
        }),
    },
    {
      method: 'GET',
      path: '/plugins',
      handler: () => jsonOf({ note: 'D2：名称＋是否启用（可含版本号；本实现无版本字段 ⇒ 不显示）', list: config.host.listMounted(), loadCount: config.host.loadCount() }),
    },
    {
      method: 'GET',
      path: '/state/self',
      handler: (request) => jsonOf({ note: 'B2：状态读出（落到既有 readStateFile）', path: String(request.query['path'] ?? config.statePath), state: readStateFile(String(request.query['path'] ?? config.statePath)) }),
    },
    {
      method: 'GET',
      path: '/init/type',
      // `B`：**降级**（所有者口头认可）——不做判定，改为「从 `app/data/preset-library.json` 选一个类型」。
      handler: (request) => jsonOf(typeRouteHandler(request.query)),
    },
    {
      method: 'GET',
      path: '/init/conversion',
      // `B`：**降级**（所有者口头认可）——只给结论不给公式，并**硬标未实现**（G-012）。
      handler: () => jsonOf(conversionRouteHandler()),
    },
    // `B`：`/init/compose`（真实现）＋ `GET /init/state`（确认后只读快照）——装配搬去 `./ui-api-init-extra.ts`，
    //   只为 `buildUiRoutes` 不越「单函数 ≤ 80 行」（`check-code-health` ②）。
    ...buildInitExtraRoutes(config),
    {
      method: 'GET',
      path: '/init/irreversible-notice',
      handler: () => jsonOf({ note: 'A8：不可逆提示（只读常量；引用以冻结件＋哈希为准）', text: config.irreversibleNotice.text, frozenFile: config.irreversibleNotice.frozenFile, frozenSha256: config.irreversibleNotice.frozenSha256, frozenNote: '所引＝**2026-10-13 重冻版**（`task-105` 解冻→按乙重写 C5→重新冻结；`T-293`）；本机实测与 `T-293` 记的前缀一致' }),
    },
    // `B`：`/init/radar`（位置＝当前草稿真值；无草稿 ⇒ null＋reason）——装配搬去 `./ui-api-radar.ts`。
    buildRadarRoute(config),
    // ⚠️ `task-159`：**`/mobile` 不在这里挂**——它属"唯一权威组合" `ui-api-all.ts` 的 **mobile 组**
    //    （`task-156` 曾挂在这里 ⇒ 与 `buildAllRoutes` 重复挂载；现在只留一处权威定义）。
    // `task-177`：**`GET /init/world`**（只读；会话优先、其次既有 `statePath`）——**拆到 `ui-api-world.ts`**
    //    （只为行数；语义一字未改）。
    buildWorldRoute({ ...(config.session === undefined ? {} : { session: config.session }), statePath: config.statePath }),
    // `w2`：**`GET /init/preview`**（七屏 4 的预览：`presetOf(bits)`＋`applyGain`；**只读**、不落盘、无写入口）。
    buildPresetPreviewRoute(config),
  ];
}
