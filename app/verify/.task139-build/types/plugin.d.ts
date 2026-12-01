/**
 * plugin.ts —— **功能模块层(插件)**的形状(阶段 9;纯类型)
 *
 * ★ **结构＝团队构造 · 文档未载**(spec-stage9 §5 阻塞 ①插件最小结构 ②挂载点与生命周期)
 *   ⇒ 本结构由团队定,**登记为待回流**;它必须撑起 Lead 裁定的四条:
 *   **① 声明改变哪一层(可观察) ② 有卸载 ③ 核心不在插件路径内 ④ 三条可机检**。
 *
 * 本文件是**纯类型**:没有 `const` / `function` / `class`,没有可求值语句。
 */
/** **可观察层**(插件必须声明它改的是哪一层;层名即产物里可核对的名字)。 */
export type ObservableLayer = '表达层' | '记忆层' | '日记层' | '世界层' | '感知层';
/** 插件清单(**团队构造**)。 */
export interface PluginManifest {
    readonly id: string;
    /** ★ 必填:它改变的是**哪一层**(可观察 ⇒ 层的产出必须真的变)。 */
    readonly declaredLayer: ObservableLayer;
    /** 卸载入口标识(**挂载点与生命周期未载** ⇒ 由团队定的形状)。 */
    readonly unloadPath: string;
    readonly note: string;
}
/** 安全判定(与阶段 8 同形状,便于统一读)。 */
export interface PluginDecision {
    readonly allowed: boolean;
    readonly code: string;
    readonly reason: string;
}
/** 装上/卸下的**可观察层**读数(「只在内部变」不算数 ⇒ 必须给层的产出)。 */
export interface LayerObservation {
    readonly layer: ObservableLayer;
    readonly before: string;
    readonly after: string;
    readonly changed: boolean;
    readonly beforeFnv1a64: string;
    readonly afterFnv1a64: string;
}
/** 一次 mount 的留档。 */
export interface MountRecord {
    readonly pluginId: string;
    readonly declaredLayer: ObservableLayer;
    readonly decision: PluginDecision;
    readonly observation: LayerObservation;
    readonly coreHashBefore: string;
    readonly coreHashAfter: string;
    readonly coreUnchanged: boolean;
}
/** 一次 unmount 的留档(须**逐字节回到装前**)。 */
export interface UnmountRecord {
    readonly pluginId: string;
    readonly decision: PluginDecision;
    readonly restored: string;
    readonly restoredSha256: string;
    readonly identicalToPreMount: boolean;
    readonly loadedCountAfter: number;
}
/** 一条「尝试卸载核心」的形态(5 条 **集中登记在此**)与结果。 */
export interface CoreUninstallAttempt {
    readonly form: string;
    readonly detail: string;
    readonly decision: PluginDecision;
    readonly rejected: boolean;
    readonly rejectionVisible: boolean;
}
