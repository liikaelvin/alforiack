/**
 * adapters/forget-wire.ts —— **转发**：遗忘投影的实现已搬到 `core/memory/forget-projection.ts`
 *
 * 〔deps-fix〕投影是纯函数（零 I/O、不写盘），`core/memory/read-support.ts` 直接调它，而 core 不得
 * import adapters ⇒ 实现整体搬进 core，本件只做 `export {...} from` 转发：既有 import 路径
 * （`adapters/ui-api.ts`、`app/scripts/check-charter-recall.mjs` 等）与产物一字不变。
 *
 * 与旧件的唯一差异：`fullPegRefsOfChains`（适配层同义包装，`return fullPegRefsOf(chains)`）换成
 * core 的 `expectation-chain.ts:fullPegRefsOf` —— 同一实现，投影读数不变。
 */
export {
  forgetFlagsOf,
  projectChainForRead,
  type ForgetProjectionInput,
  type ForgetProjectionReading,
} from '../core/memory/forget-projection.js';
