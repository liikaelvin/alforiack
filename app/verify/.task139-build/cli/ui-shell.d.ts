#!/usr/bin/env node
/**
 * cli/ui-shell.ts —— **PC 端本地窗口壳（甲）** ＋ 全链路 smoke（`task-112`）
 *
 * ## 它是什么
 * **壳**＝本进程内的一个**本地会话**：**PC 端也走本机服务**（`127.0.0.1`＋token，**不另开直连**）；
 * 它把「建档 → 编译 → 看雷达图 → 同意/重来」这条**唯一路径**跑一遍，并产出一份
 * **确认页快照**（**图＋数据＋描述**）＋一份**窗口视图 HTML**（**不做美化**）。
 *
 * ## 写入口（②「无越权入口」的落点）
 * 界面暴露的写动作**只有**：`POST /init/archive`（写档案）／`POST /init/confirm`（确认）＝**既定两个**；
 * 另有**初始化内部步骤** `POST /init/compile`／`POST /init/restart`（不新增业务写入面）与 `POST /turn`（对话一轮）。
 * **其它写入口＝0**。
 *
 * 用法：`node app/dist/cli/ui-shell.js --out-dir <dir> [--port N]`
 * 退出码：0 成功 · 2 用法错 · 4 链路失败。
 */
export {};
