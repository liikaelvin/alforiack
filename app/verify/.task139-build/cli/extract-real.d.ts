#!/usr/bin/env node
/**
 * cli/extract-real.ts —— **真实抽取入口**（`task-57`；走既有 `Llm` 端口）
 *
 * ## 它做什么
 * 读**档案** → 组**抽取提示**（system ＋ user）→ 经 **`ports/llm.ts` 的 `Llm`** 调**本地端点**
 * （`createLocalEndpointModel` ＋ 宿主注入的 `createHostHttpPost`）→ 把模型输出解析成
 * **抽取留档**（`extraction.real-local-*.json`）→ **用既有读取器 `readExtractionFile` 自校**。
 *
 * ## 与样例留档的区分（"真实"三判据的落地）
 * ① **可复现入口代码**＝本文件（**不是手写 JSON**）；
 * ② **产出带入口与时间戳**＝留档内 `producedBy`（本入口路径）＋ `producedAt`（宿主墙钟）；
 * ③ **与样例明确区分**＝文件名前缀 `extraction.real-local-`，且**拒绝**写到含 `sample` 的路径。
 *
 * ## 凭据（按 **L-18** 粒度；本地端点比"会话可见粒度"更强）
 * 留档内 `extractor` 段写：执行方式（`kind: 'external-local-endpoint'`）／模型名／
 * **模型 revision 与权重 SHA-256（若宿主提供）**；**拿不到就写 `null` ＋ 明写"不可见"**。
 *
 * ## 不做什么
 * 不判"抽取稳定"（`G-010`：N 与阈值未载）；不合成数值；不改既有导出语义；不起定时器
 * （超时＝`--deadline-seconds` 传成**绝对截止时刻**给端口，由适配器在发起前检查）。
 *
 * 用法：`node app/dist/cli/extract-real.js --archive <档案.json> --endpoint <url> --model <名> \
 *        --out <留档.json> [--raw-out <原文.txt>] [--deadline-seconds N] [--max-tokens N]`
 * 退出码：0 成功 · 2 用法错 · 4 输入／解析／校验错。
 */
export {};
