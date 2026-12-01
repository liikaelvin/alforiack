#!/usr/bin/env node
/**
 * cli/stage35.ts —— **依恋类型形状层**的留档入口（`task-35`）
 *
 * 做什么：调用 `core/compile/attachment.js` 的**纯形状**函数，把「四类名 ＋ 两坐标 ＋ 空表 ＋ 缺口」
 * 写成一份留档，供 `app/selfcheck/check-stage35.mjs` **独立机检**。
 *
 * **不做什么**：**不产生任何数值**（`Q-011` 暂缓、`G-028`／`G-008` 挂起）⇒ 留档里
 * **不允许出现任何数值型 JSON 值**（自检会用一条机械扫描来证明这一点）。
 *
 * 用法：`node app/dist/cli/stage35.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */
export {};
