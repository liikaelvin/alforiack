/**
 * core/model/sources.ts —— **两个模型来源的接线状态与「待前置」清单**(阶段 6)
 *
 * 出处:`team/spec-stage6.md` §3(两个来源与前置)、§4(可行性＝前置)、§7(未定项);
 * **口径变更(Lead,2026-10-12)**:所有者原话「这只是测试,本地模型是一个选择。
 * **保留本地模型和 API 接口两个方案**」⇒ **本阶段不取舍**:
 * `Llm` 端口抽象不变,**本地与 API 各做一个适配器**(适配器可换正是端口设计的用途)。
 * ⇒ 可行性①**降级**为「**本地这一路可用**」的事实,**不再是阶段 6 的门**
 *   (不取舍 ⇒ 不存在"非它不可")。
 *
 * ★ **本文件只陈述「能不能接、还缺什么」;不含任何阈值**,也不做真实调用。
 */
import type { SourceWiringStatus, WiringThresholds } from '../../types/model-wiring.js';
/** ① **本地 llama.cpp**(两条实施路径之一;**不做取舍**)。 */
export declare const LOCAL_SOURCE_STATUS: SourceWiringStatus;
/** ② **远端 API**(两条实施路径之二;**不做取舍**;本环境不执行)。 */
export declare const REMOTE_SOURCE_STATUS: SourceWiringStatus;
/** **本地那套阈值**(Lead 裁定,2026-10-12)。 */
export declare const LOCAL_THRESHOLDS: WiringThresholds;
/** **API 那套阈值**(判定式＝**延迟 ＋ 成本**):**不落**(Lead 裁定:待真接入时定)⇒ `null`。 */
export declare const REMOTE_THRESHOLDS: WiringThresholds | null;
/** **待前置项清单**(收官后应**只剩远端凭证**;其余不得留尾巴)。 */
export declare const WIRING_PENDING_ITEMS: readonly {
    readonly id: string;
    readonly reason: string;
}[];
/** **已知限制**(不是待前置项;**如实登记,不得当"通过"**)。 */
export declare const WIRING_LIMITATIONS: readonly {
    readonly id: string;
    readonly reason: string;
}[];
