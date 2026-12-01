/**
 * store.ts —— 存储端口(**按域分方法,不给泛 `get/set`**)
 *
 * **只声明,不实现。** 依据:`施工决策.md` §六 端口正典表(`Store` 一行):
 * > **★ 按域分方法,不给泛 `get/set`** —— 域至少四个:`archive` · `longTerm` · `cache` · `worldAnchor`。
 * > **理由:泛 `get/set` 会让 core 里的域名字符串到处漏,而域是架构概念,不是配置。**
 */
export {};
