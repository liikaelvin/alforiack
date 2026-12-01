/**
 * adapters/model —— **模型路由层**（M1）：路由表读口 ＋ 按路由造 `Llm` ＋ http／https 客户端。
 *
 * 入口：
 * - `loadRouteTable({ root })`／`listRoutes({ root })`：读 `app/data/model-routes.json`（校验见 `core/model/routes.ts`）。
 * - `createRouteModel({ root, routeId, purpose, nowMilliseconds })`：造 `Llm`；**云端缺密钥抛 `model-key-missing`，绝不回退本地**。
 * - `createModelHttp()`：http／https 都能走的 `POST`／`GET`（既有 `adapters/http-post.ts` 只处理 `http://`）。
 */

export { createModelHttp } from './http.js';
export type { ModelHttpGet } from './http.js';
export { createRouteModel, listRoutes, loadRouteTable, resolveUserApiConfig, MODEL_KEY_MISSING, ModelRouteError } from './routes.js';
export type { RouteModel, RouteModelOptions, RouteTableFiles, UserApiConfig, UserApiOptions } from './routes.js';
