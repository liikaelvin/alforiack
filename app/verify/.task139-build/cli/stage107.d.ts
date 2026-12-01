#!/usr/bin/env node
/**
 * cli/stage107.ts —— **本机服务起停 ＋ 鉴权自测 ＋ 留档**（`task-107`）
 *
 * 一次调用做完：起服务（**仅本机**）→ 打四条鉴权读数（未鉴权／错配对码／正确配对码换 token／带 token 通过）
 * → 逐条打 UI 接口 → 写留档 → **优雅关闭**（并读数"已关闭"）。
 *
 * **本入口不实现业务规则**：路由表来自 `adapters/ui-api.js`（每条都落到盘上已有函数／常量，见其 `LANDS_ON`）。
 *
 * 用法：`node app/dist/cli/stage107.js --out-dir <dir> --state <state.json> [--port N]`
 * 退出码：0 成功 · 2 用法错。
 */
export {};
