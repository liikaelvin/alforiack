/**
 * `ui-api-route-json.ts` —— **路由响应的 JSON 归一**（把返回值拍成纯 JSON 再交服务层）。
 *
 * 原先 `buildUiRoutes`／`buildWriteRoutes` 各有一个同形的本地 `json` lambda；按职责拆开之后
 * 只留这一份（同一实现不写第二遍）。
 */
export const jsonOf = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
