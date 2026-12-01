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
/** 本地(留档驱动)模型适配器。 */
export function createLocalRecordedModel(config) {
    let lastUsage = null;
    return {
        takeUsage: () => lastUsage,
        async complete() {
            lastUsage = null;
            let parsed;
            try {
                parsed = JSON.parse(readFileSync(config.recordPath, 'utf8').replace(/^\uFEFF/, ''));
            }
            catch (error) {
                throw new Error(`local-record-unreadable(${error instanceof Error ? error.message : String(error)})`);
            }
            const outputs = parsed.outputs;
            if (typeof outputs !== 'object' || outputs === null) {
                throw new Error('local-record-malformed(无 outputs)');
            }
            const entry = outputs[config.key];
            if (typeof entry !== 'object' || entry === null) {
                throw new Error(`local-record-missing-key(${config.key})`);
            }
            // ★ **受控失败也由留档驱动**(task-76):留档条目里标了 `failure` ⇒ 端口侧 **reject**
            //   (端口契约:失败只有一种表示;文本内容不构成失败)。
            const failure = entry.failure;
            if (typeof failure === 'string' && failure !== '') {
                throw new Error(failure);
            }
            const text = entry.text;
            if (typeof text !== 'string' || text === '') {
                throw new Error(`local-record-empty-output(${config.key})`);
            }
            const usage = entry.usage;
            if (typeof usage === 'object' && usage !== null) {
                const inputTokens = usage.inputTokens;
                const outputTokens = usage.outputTokens;
                if (typeof inputTokens === 'number' && typeof outputTokens === 'number') {
                    lastUsage = { inputTokens, outputTokens };
                }
            }
            return text;
        },
    };
}
