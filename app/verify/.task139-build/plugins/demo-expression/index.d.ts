/**
 * plugins/demo-expression/index.ts —— **示例插件**(P3／P4 的被检对象)
 *
 * ★ **它只 import 一个核心入口**:`../../core/plugin/api-surface.js`(功能模块层暴露给插件的**唯一门**)。
 * ★ **它不 import 核心内部**(`core/**` 的其他路径一律不得出现);
 * ★ **它不自己写文件**:产出经 `emitThroughExistingChannel()` 交回宿主,**走既有通路**(P4)。
 */
import type { PluginModule } from '../../core/plugin/api-surface.js';
/** 示例插件:给**表达层**追加一行标记(产出交回宿主)。 */
export declare const demoExpressionPlugin: PluginModule;
