/**
 * adapters/ui-api-pair.ts —— **配对信息路由**（`task-139` 从 `ui-api.ts` 拆出；**行为不变**）。
 * `GET /pair/qr`＝**只读、未鉴权**：手机在配对前先拿"往哪连"；**payload 只含白名单四键**、**无凭据**。
 * **配对码怎么到手机＝PC 侧窗口显示、手机手输**（见 `team/spec-mobile-client.md` §4）。
 */
export const PAIR_QR_FIELDS = ['serviceId', 'hosts', 'handshakePath', 'protocolVersion'];
/**
 * `GET /pair/qr` —— **只读、未鉴权**：手机在配对前先拿"往哪连"。
 *
 * **R-031（`task-131` 改前→改后）**：
 * - **改前**：本行注释已写「未鉴权」，但**服务端仍走统一 Bearer 检查** ⇒ **未带 token 实测 401**
 *   （`task-130` 复核抓到）⇒ **注释与行为不一致，且配对流程起不来**；
 * - **改后**：**行为对齐注释**——本路径进**服务端显式豁免清单** `UNAUTH_ROUTES`
 *   （`adapters/local-service.ts`；**最小化：只此一条**），**未带 token 请求它 ⇒ 200**；
 *   **其余路由未带 token 仍必须 401**（机检核，含"豁免面最小化"负控制）。
 *
 * **payload 只含白名单四字段**；**不回吐配对码／token**（Lead 裁定：在未鉴权读端点上回吐凭据＝把码公开给整个局域网）。
 * **配对码怎么到手机＝PC 侧窗口显示、手机手输**（见 `team/spec-mobile-client.md` §4）。
 */
export function buildPairRoutes(config) {
    return [
        {
            method: 'GET',
            path: '/pair/qr',
            handler: () => 
            // 只回白名单四字段（**没有** writes/note 之类额外键 ⇒ 键集可被机检逐字核）
            ({
                serviceId: config.serviceId,
                hosts: config.hostsProvider === undefined ? [...config.hosts] : [...config.hostsProvider()],
                handshakePath: config.handshakePath,
                protocolVersion: config.protocolVersion,
            }),
        },
    ];
}
