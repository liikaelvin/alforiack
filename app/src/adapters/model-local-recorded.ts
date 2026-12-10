/**
 * adapters/model-local-recorded.ts —— **本地模型接线(留档驱动)**(适配层;阶段 6)
 *
 * ## 为什么不是"直接调 llama.cpp"
 * 调用 `llama.cpp` 需要**起子进程**,而团队规则 **R6 禁止 spawn**;本地接入形态**待裁**
 * (见 `../core/model/sources.js` 的 `LOCAL_SOURCE_STATUS`)。
 * ⇒ 本文件实现**不 spawn 的接线形态**:读取**一次性外部运行**产出的**留档**
 * (原始输出 ＋ 用量),按端口契约返回。**留档由谁跑、怎么跑属待裁定项**,本文件不发明。
 *
 * ★ **失败只有一种表示**:留档缺失/字段不合法 ⇒ `reject`。
 * ★ 不估算 token:留档没给用量 ⇒ `takeUsage()` 返回 `null`。
 */

import { readFileSync } from 'node:fs';
import type { Llm } from '../ports/llm.js';

/** 一份本地模型留档的形状(由外部一次性运行产出)。 */
interface LocalModelRecord {
  readonly outputs?: unknown;
}

/** 按 `id` 键存放的留档:一次外部运行把多次调用的输出写在一份 JSON 里。 */
export interface LocalRecordedConfig {
  /** 留档文件路径(宿主给)。 */
  readonly recordPath: string;
  /** 留档里的键(通常是调用 id;宿主给)。 */
  readonly key: string;
}

/** 本地(留档驱动)模型适配器。 */
export function createLocalRecordedModel(config: LocalRecordedConfig): Llm & { takeUsage?(): { readonly inputTokens: number; readonly outputTokens: number } | null } {
  let lastUsage: { inputTokens: number; outputTokens: number } | null = null;
  return {
    takeUsage: () => lastUsage,
    async complete(): Promise<string> {
      lastUsage = null;
      let parsed: LocalModelRecord;
      try {
        parsed = JSON.parse(readFileSync(config.recordPath, 'utf8').replace(/^\uFEFF/, '')) as LocalModelRecord;
      } catch (error) {
        throw new Error(`local-record-unreadable(${error instanceof Error ? error.message : String(error)})`);
      }
      const outputs = parsed.outputs;
      if (typeof outputs !== 'object' || outputs === null) {
        throw new Error('local-record-malformed(无 outputs)');
      }
      const entry = (outputs as Record<string, unknown>)[config.key];
      if (typeof entry !== 'object' || entry === null) {
        throw new Error(`local-record-missing-key(${config.key})`);
      }
      // ★ **受控失败也由留档驱动**(task-76):留档条目里标了 `failure` ⇒ 端口侧 **reject**
      //   (端口契约:失败只有一种表示;文本内容不构成失败)。
      const failure = (entry as { failure?: unknown }).failure;
      if (typeof failure === 'string' && failure !== '') {
        throw new Error(failure);
      }
      const text = (entry as { text?: unknown }).text;
      if (typeof text !== 'string' || text === '') {
        throw new Error(`local-record-empty-output(${config.key})`);
      }
      const usage = (entry as { usage?: unknown }).usage;
      if (typeof usage === 'object' && usage !== null) {
        const inputTokens = (usage as { inputTokens?: unknown }).inputTokens;
        const outputTokens = (usage as { outputTokens?: unknown }).outputTokens;
        if (typeof inputTokens === 'number' && typeof outputTokens === 'number') {
          lastUsage = { inputTokens, outputTokens };
        }
      }
      return text;
    },
  };
}
