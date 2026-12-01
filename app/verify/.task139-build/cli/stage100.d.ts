#!/usr/bin/env node
/**
 * cli/stage100.ts —— **洞②接线演示 ＋ 留档**（`task-100`）
 *
 * 做什么：用**真实宿主**（`createPluginHost`）走一遍 装载 → 卸载，把
 * **痕迹账本**（`core/shell/trace.ts`：**只增不删**）在三个时点上的读数落成留档：
 * ① 装载后（`present=true`）② 卸载后（条目仍在、`present=false`、`usedAtEpochSeconds` 不变）
 * ③ **负控制**（人为删条 ⇒ 读数里该 id 消失）。
 *
 * ## 事件口径（**照单写明**）
 * **装载＝使用：本实现按"一个事件"处理**——`host.mount()` 成功即调 `recordUsage`。
 * **理由**：`core/plugin/**` 目前只有在 **mount／unmount** 上有钩子；"产出被采用"没有独立的触发点 ⇒
 * **分不清就先算一个事件**（`task-100` 第 1 条允许并**要求写明**）。
 *
 * ## 字段（按 `team/spec-plugin-paths.md` §2.3 的候选，**决定与理由**）
 * - `uninstalledAtEpochSeconds` ⇒ **不新增**：`trace.ts` 的 `TraceEntry.removedAtEpochSeconds` **已承载**同一语义
 *   （`trace.ts` L21／L47–L53）⇒ 新增会与制度层重复。
 * - `pluginName`／`whatItWasFor` ⇒ **不写进 `TraceEntry`**（那要改 `core/shell/trace.ts`，**不在本单写范围**），
 *   而是**落进本留档**（`plugin.pluginName`／`plugin.whatItWasFor`）⇒ 满足"新增字段必须在留档里可见"。
 *
 * ## 时钟
 * 注入式、**固定值**（**测试输入**，不是产品数值）：装载 `1759000000`／卸载 `1759001000`
 * —— 口径同 `stage95` 的 P5 演示；**core 不碰真实定时器**（R4）。
 *
 * 用法：`node app/dist/cli/stage100.js --out-dir <dir>`
 * 退出码：0 成功 · 2 用法错。
 */
export {};
