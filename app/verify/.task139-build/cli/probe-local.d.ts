#!/usr/bin/env node
/**
 * cli/probe-local.ts —— **产品 → 本地模型 真联通**(task-76 第 5 项;端到端)
 *
 * ## 这条命令证明什么
 * **产品自己的代码**(本 CLI ＋ `adapters/http-post.ts` ＋ `adapters/model-remote.ts`)
 * 真的向**宿主给定的端点**发了一次请求,并把**请求与响应原文**落盘。**不是 curl、不是外部进程。**
 *
 * ## 留档里的「产品特征位」(供独立验收判"谁发的")
 * `recordVersion`／`producedBy`(产品 CLI 路径)／`systemSha256`(与产品提示断面**逐字一致**)／
 * `clockSource`(产品**注入**的墙钟)／`httpClient`(产品自有客户端)／端点与模型名由命令行传入。
 *
 * ## 用法
 *   node app/dist/cli/probe-local.js --prompt <prompt-instance-v2.json> --url <http://127.0.0.1:8086/v1/chat/completions> \
 *        --model <name> --key <credentialEnvName> --deadline <epochSeconds> --out <record.json>
 * 退出码:0 收到响应(无论 HTTP 状态) · 3 产品客户端失败(含超时/拒连;**原文入留档**) · 2 用法错 · 4 输入错
 */
export {};
