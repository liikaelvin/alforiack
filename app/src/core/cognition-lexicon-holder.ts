/**
 * core/cognition-lexicon-holder.ts —— **认知层字典的读取端口**（装配点装一次，core 随用随取）
 *
 * 所有者 2026-11-28：「共享数据文件是唯一真值……宪法不能同时有两个版本。」
 *
 * 病根：`productSalienceReading()`（零参数）原来永远拿空表，而 `productSalienceWithKeyframes()` 有字典
 * ⇒ 同一个"档位表"存在两个版本，谁走到零参数那条就悄悄绕过字典。
 *
 * 做法（同 `core/clock-holder.ts` 的先例）：
 * - 装配层（`adapters/ui-api.ts` / `cli/serve.ts`）把 `adapters/salience-product.ts` 的读取函数装上；
 * - core 侧零参数读档位表时，装了就用它（唯一真值，随用随取），没装才退回空表（旧路径行为不变）；
 * - core 自己不读盘：这里只存一个函数引用。
 */

import type { SalienceTierSourcesReading } from './salience-wire.js';

export type CognitionLexiconProvider = () => SalienceTierSourcesReading;

let installed: CognitionLexiconProvider | null = null;

/** 装配点一行接上（`null` ⇒ 摘掉端口）。 */
export function installCognitionLexicon(provider: CognitionLexiconProvider | null): void {
  installed = provider;
}

/** 当前端口（没装 ⇒ `null`；自验读这个判断「装没装上」）。 */
export function installedCognitionLexicon(): CognitionLexiconProvider | null {
  return installed;
}
