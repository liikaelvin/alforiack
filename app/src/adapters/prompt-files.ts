/**
 * adapters/prompt-files.ts —— **转发**：提示词取料口的实现已搬到 `core/prompt/prompt-files.ts`
 *
 * 〔deps-fix〕唯一的 core 消费者 `core/memory/topic-agent.ts` 直接调它，而 core 不得 import adapters
 * ⇒ 实现整体搬进 core，本件只做 `export *` 转发：既有 import 路径
 * （`adapters/{creed-config,expectation-continuation-wire}.ts`）与产物一字不变。
 */
export * from '../core/prompt/prompt-files.js';
