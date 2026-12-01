/**
 * core/plugin/api-surface.ts —— **功能模块层暴露给插件的唯一 API 面**(P3)
 *
 * ## 形态(Lead 裁定,照此实现)
 * **插件与核心之间只有一个门** ＝ **本文件**(功能模块层暴露给插件的 API 面);
 * - **核心不 import 插件**;
 * - **插件不 import 核心内部**(只允许 import **本文件**);
 * - **该 API 面由核心定义**(所以它在 `core/` 里)。
 *
 * ## P4:插件产出**走既有通路**
 * 插件不自己写文件、不自己造通路:它只 `emitThroughExistingChannel(payload)` 把产出交回宿主,
 * 由宿主用**既有**的留档通路写盘(与阶段 0–9 同一套)。
 *
 * ★ 本文件**只依赖自己的类型**,不 import 核心内部实现 ⇒ 插件侧只需这一个入口。
 */
/** 插件能用的层名(**与阶段 9 同一套可观察层**)。 */
export type PluginLayer = '表达层' | '记忆层' | '日记层' | '世界层' | '感知层';
/** 插件产出(经**既有通路**交回宿主;不是新通路)。 */
export interface PluginEmission {
    readonly pluginId: string;
    readonly layer: PluginLayer;
    /** 追加到该层产出的文本(宿主用既有渲染路径合并)。 */
    readonly appendText: string;
}
/** 宿主交回插件的**只读**环境(插件只见这个面)。 */
export interface PluginEnvironment {
    /** 读某层的**当前产出**(只读)。 */
    readLayer(layer: PluginLayer): string;
    /**
     * 把产出**交回既有通路**(宿主负责落盘,插件不碰文件)。
     * @returns 该次交付的受理码
     */
    emitThroughExistingChannel(emission: PluginEmission): string;
}
/** 插件实现(只依赖本文件导出的形状)。 */
export interface PluginModule {
    readonly id: string;
    readonly declaredLayer: PluginLayer;
    /** 按只读环境产出一次交付;返回交付码列表。 */
    run(environment: PluginEnvironment): readonly string[];
}
