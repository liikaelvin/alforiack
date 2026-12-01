/**
 * adapters/ui-api-radar.ts —— **`GET /init/radar`** 的装配（B 单拆出；语义＝`ui-api.ts` 原handler ＋ 位置来源）
 *
 * ## 为什么单列一件
 * `buildUiRoutes` 被 `app/selfcheck/check-code-health.mjs` ② 盯着**单函数 ≤ 80 行**；本 handler 约 30 行，
 * 搬来这里后 `buildUiRoutes` 只多一行 `buildRadarRoute(config)`。**语义未变**，只把"位置从哪来"接上：
 *
 * ## B 单改的两处
 * 1. **位置不再是写死的 `null`**：改取**当前草稿**里那批由十轴生成的真实值（`init-preset.ts:draftPositionsOf`）；
 *    没有草稿 ⇒ 位置为 `null` 并附 `data.positionSource.reason`（**"未定"≠ 0**，不按 0 顶、不取区间中点）。
 * 2. `valueStatus` 不再说"恒为 null"（那已不成立）：有值就报 `已给 k/n`，一个都没有就如实说"全部未定"。
 *
 * ## 不改的
 * 六组／`zeroNote`／`figure` 三件套的形状与文案来源不变（组层仍在 `./radar-groups.ts`）；
 * **不给内部区间数值**；**空组如实画 0 项**。
 */
import { PARAM_RANGE_BANDS, PARAM_RANGE_GAPS } from '../core/compile/param-ranges.js';
import { ATTACHMENT_COORDINATE_IDS, ATTACHMENT_TYPE_NAMES } from '../core/compile/attachment.js';
import { assertGroupRangesCover, groupViews, radarFigure } from './radar-groups.js';
import { draftPositionsOf, presetPaths } from './init-preset.js';
import type { ServiceRoute } from './local-service.js';

/** `GET /init/radar`（**只读**；位置来自当前草稿，无草稿 ⇒ `null` ＋ `reason`）。 */
export function buildRadarRoute(config: { readonly draftPath?: string; readonly snapshotPath?: string }): ServiceRoute {
  return {
    method: 'GET',
    path: '/init/radar',
    handler: () => {
      assertGroupRangesCover(PARAM_RANGE_BANDS);
      const draft = draftPositionsOf(presetPaths(config).draftPath);
      const groups = groupViews(PARAM_RANGE_BANDS, PARAM_RANGE_GAPS, draft.values);
      const known = groups.reduce((count, view) => count + view.items.filter((item) => item.position !== null).length, 0);
      const total = groups.reduce((count, view) => count + view.items.length, 0);
      return {
        note: 'A9／A4：**图 ＋ 数据 ＋ 描述**三件套（所有者裁）；按**六组**呈现；每项给"位置＋标签"——位置＝**当前草稿的真实值**（无草稿 ⇒ `null` ＋ `reason`，不按 0 顶）；**不给内部区间数值**；**空组如实画 0 项＋`zeroNote`**',
        figure: radarFigure(groups),
        data: {
          groups,
          dimensions: { types: ATTACHMENT_TYPE_NAMES, coordinates: ATTACHMENT_COORDINATE_IDS },
          valueStatus: known === 0
            ? '位置全部未定（当前没有可用草稿：`null` 是"没有依据"，不是数值 0）'
            : `位置已给 ${known}/${total} 项（值＝当前草稿里由十轴生成的那批参数值；未给项仍是 \`null\`＝没有依据，不是 0）`,
          positionSource: {
            draftPath: draft.draftPath,
            draftPresent: draft.present,
            classId: draft.classId,
            positionKnown: known,
            positionTotal: total,
            reason: draft.reason,
            basis: '值出自草稿 `preset.values`（由 `core/init/preset-gen.ts` 的 `presetOf(bits)` 生成；本接口只搬，不重算）',
          },
        },
        description: '这是"她此刻的可见量"清单：六组、逐项一个位置。位置＝**当前草稿的真实值**（有草稿才有）；没草稿时位置为 `null` 并附 `reason`——**不要把"未定"读成 0**。区间数值是内部依据，界面不显示。**空组＝该组在本接口的区间面恰 0 项（`zeroNote` 写明归属）——不是遗漏、不是 0 值**。',
      };
    },
  };
}
