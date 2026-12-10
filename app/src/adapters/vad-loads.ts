/**
 * adapters/vad-loads.ts —— **转发**：读 VAD 唤醒负载表的实现已搬到 `core/numeric/vad-loads.ts`
 *
 * 〔deps-fix〕`core/derive/**` 直接调这个读口（读的是一份数据件，无装配上下文），而 core 不得 import
 * adapters ⇒ 实现整体搬进 core，本件只做 `export *` 转发：既有 import 路径
 * （`cli/init-first.ts`／`adapters/{draft-store,entry-pipeline}.ts`）与产物一字不变。
 */
export * from '../core/numeric/vad-loads.js';
