/**
 * `app/scripts/ui-api-source.mjs` —— **`ui-api` 拆分后的静态扫描入口**。
 *
 * 〔拆分跟进〕`adapters/ui-api.ts` 按职责拆成下面这组文件（原单文件的内容都在里面，`ui-api.ts`
 * 只留汇总出口与被搬走的再导出）。原先有一批自检直接 `readFileSync('adapters/ui-api.ts')` 做
 * **静态marker断言**（「产品调用点还在不在」）；拆分后这些调用点分散到各自职责件，
 * 所以这里按**同一份文件清单**把它们拼起来供扫描——**断言本身一个字没改，也没有放宽**。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 拆分出的文件（＝原 `ui-api.ts` 的实现域；不含 `ui-api-wired/self/pair/all/mobile/...` 那些原本就在别的件里的）。 */
export const UI_API_SPLIT_FILES = [
  'ui-api-config.ts',
  'ui-api-route-json.ts',
  'ui-api-routes-read.ts',
  'ui-api-routes-write.ts',
  'ui-api-history-write.ts',
  'ui-api-init-routes.ts',
  'ui-api-init-write.ts',
  'ui-api-feedback.ts',
  'ui-api-prompt-log.ts',
  'ui-api-stable-identity.ts',
  'ui-api-turn-types.ts',
  'ui-api-turn-shared.ts',
  'ui-api-turn-prep.ts',
  'ui-api-turn-core.ts',
  'ui-api-turn-layers.ts',
  'ui-api-turn-reply.ts',
  'ui-api-turn-finish.ts',
  'ui-api-turn-readings.ts',
  'ui-api-turn-round.ts',
  'ui-api-turn-handler.ts',
  'ui-api-turn-report.ts',
  'ui-api-turn-openai.ts',
  'ui-api-tidy-boundary.ts',
  'ui-api-post-turn.ts',
  'ui-api-post-turn-memory.ts',
  'ui-api-creed-post.ts',
  'ui-api-memory-v2-tidy.ts',
  'ui-api-memory-v2-emergence.ts',
  'ui-api.ts',
];

/**
 * 读「原 `ui-api.ts` 的实现域」（拆分后的整组文件拼起来）。
 *
 * @param {string} srcRoot `app/src` 的绝对路径（各自检里的 `SRC`）。
 * @returns {string}
 */
export function readUiApiSource(srcRoot) {
  return UI_API_SPLIT_FILES.map((name) => readFileSync(join(srcRoot, 'adapters', name), 'utf8')).join('\n');
}
