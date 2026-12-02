# 计划：整个软件的可视化代码流程图（总图 ＋ 调用图 ＋ 关键函数 CFG ＋ 真实运行路径）

> 2026-12-02。**先写计划，再实现。**
> 所有者要求：不是只看刚形成的记忆 V2，而是**整个软件**；回来要能打开一份可视化图。
> 本文件定义“整个”的边界、交付物、生成器设计、验收与限制。

## 〇、先说清 CFG 是什么、不是什么

- **CFG（控制流图）**：**单个函数**内部的基本块与分支（顺序、if/else、循环、try/catch、return/throw）。
- 全软件几万个函数画成一张 CFG：节点爆炸、不可读。
- 所以交付是**多层**：
  1. **总图**：组件/文件/入口/运行时链/数据/外部边界；
  2. **调用图**：文件与函数之间的调用边；
  3. **CFG 下钻**：点关键函数，看它自己的基本块与分支，并标出真实运行走过的分支；
  4. **真实一轮高亮**：把产品实际跑过的一轮叠在总图上。

## 一、覆盖范围（“整个软件”的清单）

| 层 | 根 | 当前规模 | 处理 |
|---|---|---:|---|
| 核心/适配/入口 | `app/src/**/*.ts` | 861 | AST：文件、导出、函数、调用、import；全部进图 |
| 工具/门禁 | `app/scripts/**/*.mjs` | 194 | AST/ESM：入口脚本、gate、check；全部进图 |
| 启动器 | `product/desktop/**/*.mjs` | 9 | AST：launch、archive-switch、migrate 等 |
| 页面 | `product/ui/**` | 8 | HTML/JS：首屏、外壳、组件稿；文件级＋关键事件 |
| 数据件 | `app/data/**` | 153 | 数据节点（schema/用途），不把每个字段画成节点 |
| 提示词 | `prompts/**/*.md` | 29 | 数据节点（被谁读） |
| 运行档案 | `product/archives/*/app/runtime/**` | — | 只画“数据层”边界与当前 live 档案；不逐文件画旧数据 |
| 构建产物 | `app/dist/**`、`product/app/dist/**` | — | **不重复画**；标注“由 tsc 生成”，只留构建映射节点 |
| 第三方 | `node_modules` | — | 外部边界节点，不展开 |

外部边界：云端模型、DSH、文件系统、浏览器/窗口、启动器进程。

## 二、交付物

1. `docs/code-map/index.html`
   - **离线、自包含**：不引 CDN、不发网络请求；双击即可看。
   - 总图：分层/分组、搜索、过滤、缩放、拖拽、点节点看详情。
   - 边：import / call / signal / charter step / data read-write / runtime.
   - 真实运行路径叠加：高亮走过的节点与边，未走到的灰。
2. `docs/code-map/graph.json`
   - 机器可读：nodes/edges/layers/entrypoints/routes/signals/charters/dataFiles/runtimeTrace.
3. `docs/code-map/cfg/*.json`＋`*.mmd`
   - 关键函数的 CFG；HTML 里点节点可下钻；Mermaid 源可单独看。
4. `docs/code-map/README.md`
   - 怎么重新生成、图例、盲区、如何读。
5. `app/scripts/build-code-map.mjs`
   - 生成器；幂等；不新增依赖（用仓库自带 TypeScript）。

## 三、生成器设计

### 3.1 静态层

用 `app/node_modules/typescript` 的 Compiler API 解析：

- 文件/模块：相对 import、export、目录归属、层分类；
- 函数/方法/类：声明、导出、所属文件、起止行；
- 调用边：CallExpression 的简单名/属性名，解析到已声明函数；歧义/动态调用标 `unresolved`，不假装确定；
- 关键常量：`SIGNAL_IDS`、模块 `on[]`、`id`、`MEMORY_*_CHARTER_ID`、`*_FILE` 路径常量；
- 路由：从 `ui-api-all.ts`／`ui-api.ts` 的 route 装配代码提 method/path/handler（静态提不到就用运行期路由表补）；
- 数据读写：按路径常量与 `read*/write*` 包装函数，连到数据节点（读/写两种边）。

### 3.2 运行层

- **路由表**：跑一次 `buildAllRoutes`／成品服务，拿真实 method/path（只读；不写真实 runtime）。
- **信号/链**：`SIGNAL_IDS` → 模块 `on` → 模块 id；`charter.*` 步骤 → capability → handler；生成“同一条链”的边。
- **真实一轮**：解析产品日志（`[main]`、`[turn.post]`、`[charter-runtime]`、`[charter]`、`[memory-v2]`）或可选 trace 文件，映射到节点/边；没有 trace 就只画静态图并标注“未叠加”。
- 运行层数据只读，不碰 live 档案；用 `_tmp` 副本/已有日志。

### 3.3 CFG 层

先做**关键函数**（可下钻，不求全量）：

| 函数 | 为什么关键 |
|---|---|
| `runTurnRound` / `turnHandler` | 一轮对话主流程 |
| `postTurnWork` | 整理/信念/期待/合并的收尾岔路 |
| `charter-runtime` 的 `pump`／`resumeFromJournal` | 常驻调度与断电续跑 |
| `judgeContinuationSegment` | 期待链判续接/闭合 |
| `runBeliefRound` / `beliefGateOf` | 信念门与汇总 |
| `mergePreviousPeriods` / `applyForget` | 合并/遗忘 |
| `packIntoChain` | 打包与链 |

CFG 构造：AST 语句序列 → 基本块；`if/else`、`for/while`、`try/catch/finally`、`return/throw`、`break/continue` 建边；边标签 `true/false/loop/exception`；可从运行 trace 标“本轮走过”。

后续可扩到“任意函数按需生成”，HTML 点函数节点现算或预生成缓存；全量 CFG 不塞进一张图。

### 3.4 渲染

- 不引第三方前端库；内嵌 `graph.json` ＋ 原生 JS/SVG（或 Canvas，按性能选）。
- 总图默认折叠到“层/包”，点开文件/函数；节点多时按层过滤，避免一次画 8000 节点。
- 搜索（文件名/函数/路由/信号/数据件）；点节点右侧面板显示路径、行号、入/出边、相关 CFG。
- CFG 面板：基本块、分支、真实走过的高亮；可回到总图。
- 深色/浅色均可；打印友好。

## 四、实现顺序

| 阶段 | 内容 | 验收 |
|---|---|---|
| P0 | 清点：所有根的文件清单、hash、层分类；`_tmp/code-map/inventory.json` | 文件数对得上；无漏根 |
| P1 | 静态文件/import 图 | 每个源文件有节点；import 边可点 |
| P2 | 函数/调用图＋关键入口 | 导出函数可查；调用边有 `resolved/unresolved` 标记 |
| P3 | 运行层：路由/信号/章程/数据/门禁 | 路由表与 `SIGNAL_IDS`/charter id 全在 |
| P4 | CFG：上表关键函数 | 每张 CFG 有分支边与基本块；可下钻 |
| P5 | HTML 渲染器 | 离线打开；搜索/过滤/缩放；无外部请求 |
| P6 | 真实一轮叠加 | 产品一轮日志能高亮路径；无 trace 时降级为静态 |
| P7 | 整机校验 | 见 §五；把图提交 |
| P8 | cutover 后重跑 | 旧路切断后的最终图；旧图不提交 |

## 五、验收（“整个软件”不是口号）

1. **覆盖**：`app/src` 861、`app/scripts` 194、`desktop` 9、`ui` 8、`data` 153、`prompts` 29 全部有节点或在“构建产物/外部”边界里点名；`unmapped=[]`。
2. **入口**：`启动.bat → launch.mjs → serve.js`、`/turn`、`/init/*`、`/app/open`、`/tick`、`/v1/*`、gate/gate-fast 脚本都能从图里点到实现。
3. **运行时链**：16 段、三条记忆链、信念、回忆/遗忘、合并/过期、常驻 runtime、文件落点可见。
4. **CFG**：关键函数每个都有基本块/分支/异常边；真实一轮走过的分支有高亮。
5. **离线**：HTML 内无 `http(s)://` 外部依赖，断网可开。
6. **性能**：默认视图 < 2s 可交互；全量节点不一次性铺开。
7. **诚实**：动态调用/字符串装配/插件加载标 `unresolved`，不画假边；构建产物标“生成”。

## 六、限制与风险

- TypeScript 是静态语言但装配是动态的（`createWiredMain` 的 spec、字符串路由、模板拼路径）⇒ 调用图必然有 best-effort 边；用运行 trace 补，并标不确定。
- 861 文件 + 194 脚本的函数图很大：总图只到文件/关键函数，其余按需展开。
- `product/app/dist` 是构建产物，不重复画；避免“源码/成品两份节点”。
- 真实运行 trace 依赖日志；日志不全就只画静态路径，并在图例标明。
- CFG 只对关键函数生成；全函数 CFG 可后续按需加，不放进首屏。

## 七、和 cutover 的关系

- 先做 clean/complete 的 cutover（旧 creed/旧 expectations 停写、维护入队＋loop），
- 再跑本图生成器；这样图反映的是**最终一条路**，不是新旧并存的半接状态。
- 生成器幂等：`node app/scripts/build-code-map.mjs`；cutover 后再跑一次，覆盖 `docs/code-map/`。

## 八、提交纪律

- 生成器、HTML、graph.json、CFG、README 一起提交；
- 不把 `_tmp` 中间产物提交；
- 每次大改后重跑；图与代码不一致时，以代码为准并重生成。
