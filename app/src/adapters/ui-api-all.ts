/**
 * adapters/ui-api-all.ts —— **唯一权威"服务组合"**（`task-159`）
 *
 * ## 为什么要有这个文件
 * `task-159` 撞出一个**产品级组合缺陷**：**各启动器挂载的路由集不一致** ⇒
 * 同一份客户端在不同"服务组合"下会 **404**（实测：`/self/diary` 在漏挂 self 组的服务上返回
 * `404 未暴露的路径`），而当时的机检**只读声明、不发真实请求**，看不出来。
 * ⇒ 从此**起服务一律用本文件的 `buildAllRoutes`**，**不再各自拼盘子**。
 *
 * ## 五组（缺一不可是口径，不是建议）
 * | 组 | 构造器 | 说明 |
 * |---|---|---|
 * | ui | `buildUiRoutes` | 只读呈现与初始化状态申报（`/present/self`、`/plugins`、`/init/*`…） |
 * | write | `buildWriteRoutes` | 初始化四步 ＋ 对话一轮（**服务端写入口恰 5 条**） |
 * | self | `buildSelfRoutes` | 她自己的东西（`/self/diary`、`/self/memory`、`/self/relation`） |
 * | pair | `buildPairRoutes` | 配对信息（`/pair/qr`；**只读、未鉴权**） |
 * | mobile | `buildMobileRoutes` | 手机页（`/mobile`；**只读、未鉴权**） |
 *
 * **免鉴权集恰为** `['GET /pair/qr', 'GET /mobile']`（Lead 已批准；**再加第三条必须走裁定**）。
 * **不改任何既有接口语义**：本文件只做**组合**。
 */

import { buildWriteRoutes, buildUiRoutes, buildSelfRoutes, type UiWriteApiConfig, type SelfViewConfig } from './ui-api.js';
import { buildPairRoutes, type PairRouteConfig } from './ui-api-pair.js';
import { buildMobileRoutes, type MobilePageConfig } from './ui-api-mobile.js';
import type { ServiceRoute } from './local-service.js';

/** 组合所需的全部配置（＝五组配置的并集）。 */
export type AllRoutesConfig = UiWriteApiConfig &
  SelfViewConfig &
  Pick<PairRouteConfig, 'serviceId' | 'hosts' | 'hostsProvider' | 'handshakePath'> &
  Pick<MobilePageConfig, 'protocolVersion'>;

/** **唯一权威组合**：五组一次性挂齐（顺序固定，便于读数比对）。 */
export function buildAllRoutes(config: AllRoutesConfig): readonly ServiceRoute[] {
  const serviceId = config.serviceId;
  const protocolVersion = config.protocolVersion;
  return [
    ...buildUiRoutes(config),
    ...buildWriteRoutes(config),
    ...buildSelfRoutes(config),
    ...buildPairRoutes({
      serviceId,
      hosts: config.hosts,
      handshakePath: config.handshakePath,
      protocolVersion,
      ...(config.hostsProvider === undefined ? {} : { hostsProvider: config.hostsProvider }),
    }),
    ...buildMobileRoutes({ serviceId, protocolVersion }),
  ];
}

/** 五组的**组名**（机检读数用；`DF-013` 逐组断言解析数 >0）。 */
export const ROUTE_GROUPS: readonly string[] = ['ui', 'write', 'self', 'pair', 'mobile'];
