#!/usr/bin/env node
/**
 * cli/mobile-client-smoke.ts —— **手机端客户端 v0 的端到端驱动**（`task-117`）
 *
 * 一次调用做完：**起本机服务** → 用 `clients/mobile/client.ts` 的客户端
 * **配对 → 建档 → 编译 → 雷达 → 确认 → 对话一轮 → 呈现她 → 装了什么看得见** → 留档 → **关闭服务**。
 *
 * **传输入口**＝PC 上的 `node:http` 适配器（手机外壳换成 `fetch` 即可，客户端模块本身不依赖运行时）。
 *
 * 用法：`node app/dist/cli/mobile-client-smoke.js --out-dir <dir> [--port N]`
 * 退出码：0 全链路成功 · 2 用法错 · 4 链路失败。
 */
export {};
