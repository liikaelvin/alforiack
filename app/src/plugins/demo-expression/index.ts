/**
 * plugins/demo-expression/index.ts —— **示例插件**(P3／P4 的被检对象)
 *
 * ★ **它只 import 一个核心入口**:`../../core/plugin/api-surface.js`(功能模块层暴露给插件的**唯一门**)。
 * ★ **它不 import 核心内部**(`core/**` 的其他路径一律不得出现);
 * ★ **它不自己写文件**:产出经 `emitThroughExistingChannel()` 交回宿主,**走既有通路**(P4)。
 */

import type { PluginEnvironment, PluginModule } from '../../core/plugin/api-surface.js';

/** 示例插件:给**表达层**追加一行标记(产出交回宿主)。 */
export const demoExpressionPlugin: PluginModule = {
  id: 'demo-expression-tagger',
  declaredLayer: '表达层',
  run(environment: PluginEnvironment): readonly string[] {
    // ① 只读地看一眼该层当前产出(P3:插件只见功能模块环境)
    const current = environment.readLayer('表达层');
    if (current.trim() === '') {
      throw new Error('该层产出为空 ⇒ 插件拒绝产出(P4:不造新通路,也不静默兜底)');
    }
    // ② 产出交回**既有通路**(宿主落盘)
    const receipt = environment.emitThroughExistingChannel({
      pluginId: demoExpressionPlugin.id,
      layer: '表达层',
      appendText: '[plugin:demo-expression-tagger]',
    });
    return [receipt];
  },
};
