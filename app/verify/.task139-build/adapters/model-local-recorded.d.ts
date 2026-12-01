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
import type { Llm } from '../ports/llm.js';
/** 按 `id` 键存放的留档:一次外部运行把多次调用的输出写在一份 JSON 里。 */
export interface LocalRecordedConfig {
    /** 留档文件路径(宿主给)。 */
    readonly recordPath: string;
    /** 留档里的键(通常是调用 id;宿主给)。 */
    readonly key: string;
}
/** 本地(留档驱动)模型适配器。 */
export declare function createLocalRecordedModel(config: LocalRecordedConfig): Llm & {
    takeUsage?(): {
        readonly inputTokens: number;
        readonly outputTokens: number;
    } | null;
};
