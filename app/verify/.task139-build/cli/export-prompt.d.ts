#!/usr/bin/env node
/**
 * cli/export-prompt.ts —— **导出「产品组装的提示」留档**(task-78;供真模型跑)
 *
 * 用途:把**产品自己组装好的、准备发给模型的请求**落盘,供外部一次性真模型运行使用
 * (`--record` 之外的独立能力;**不改任何既有产出**)。
 *
 * ★ **提示由产品代码产出**(`assembleInjection`),**不手写**;落盘时带**注入形态版本 id**。
 * ★ 输入值全部来自命令行/文件(不发明);`deadline` 必须是**绝对时刻**(策略以数据下传)。
 *
 * 用法:
 *   node app/dist/cli/export-prompt.js --archive <f> --state <f> --constraint <text> \
 *        --user <text> --deadline <epochSeconds> --out <f>
 * 退出码:0 成功 · 2 用法错 · 4 输入错。
 */
export {};
