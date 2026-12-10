/**
 * `app/scripts/ui-api-wired-source.mjs` —— **`ui-api-wired` 拆分后的静态扫描入口**。
 *
 * 〔拆分跟进〕`adapters/ui-api-wired.ts` 按职责拆成下面这组文件（原单文件的内容都在里面，
 * `ui-api-wired.ts` 只留汇总出口）。原先有自检直接按路径读 `adapters/ui-api-wired.ts` 做
 * **静态判据**（例：`selfcheck/check-scheduler-boundary.mjs` 的「wired 里不得有第二处
 * `createCharterRuntime` 构造」）；拆分后实现分散到各自职责件，所以这里按**同一份文件清单**
 * 把它们拼起来供扫描——**判据与断言本身一个字没改，也没有放宽**。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** 拆分出的文件（＝原 `ui-api-wired.ts` 的实现域；`ui-api-wired.ts` 只是汇总出口）。 */
export const UI_API_WIRED_SPLIT_FILES = [
  'ui-api-wired-constants.ts',
  'ui-api-wired-events.ts',
  'ui-api-wired-bridge-types.ts',
  'ui-api-wired-self-act.ts',
  'ui-api-wired-turn-post.ts',
  'ui-api-wired-model-gate.ts',
  'ui-api-wired-background.ts',
  'ui-api-wired-turn-chain.ts',
  'ui-api-wired-bridge-settlement.ts',
  'ui-api-wired-bridge-modules.ts',
  'ui-api-wired-bridge-run.ts',
  'ui-api-wired-signal-bridge.ts',
  'ui-api-wired-routes.ts',
  'ui-api-wired.ts',
];

/**
 * 读「原 `ui-api-wired.ts` 的实现域」（拆分后的整组文件拼起来）。
 *
 * @param {string} srcRoot `app/src` 的绝对路径。
 * @returns {string}
 */
export function readWiredSource(srcRoot) {
  return UI_API_WIRED_SPLIT_FILES.map((name) => readFileSync(join(srcRoot, 'adapters', name), 'utf8')).join('\n');
}
