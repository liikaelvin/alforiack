# 心云 · 代码画布（flow-canvas2）

这个目录里有三层东西，从“机器事实”到“人工理解”，请分开看：

| 文件 | 是什么 | 谁生成的 |
|---|---|---|
| `callgraph.html` | **代码调用图**：15 个文件的 282 个函数/方法按行号排在列里，429 条调用边，点节点看该函数源码 | **脚本从 TypeScript AST 抽出**（不是手画） |
| `steps.html` | **一步一步**：64 步（评价 s5 / 情绪 s6 / 感情 s7 / 表达 s11 / 抄写链 / 挂桩 / 期待 / 信念 / 调度），每步写输入·动作·输出·条件，展开是源码原文 | 步骤标题是我读代码写的，代码是逐字摘的 |
| `index.html` | 手工布局的流程画布（四带）+ 代码面板 + 代码清单 | 手画的“理解层”，用来讲主干的因果关系 |

## 机器渲染 vs 人工标注

`callgraph.html` 里每个函数都是 AST 里真实存在的定义（`ts.isFunctionDeclaration` / `MethodDeclaration` / 箭头函数变量），
行号是源码行号，边是 `CallExpression` 按名字解析出来的调用。**这一层没有我的解释。**

叠在上面的只有一层：卡片里那行棕色小字（目前 24 条），是我给关键函数写的中文说明；按钮「人工标注」可以整层关掉。
若关掉后看到的东西不对，说明机器解析错了（同名函数只连第一个、跨文件按全局唯一名匹配，会漏也会误连）——这层责任在脚本，不在标注。

重新生成：

```
node gen-callgraph.cjs <app/src 绝对路径> <本目录> <typescript 包路径>
```

脚本在 `gen-callgraph.cjs`。要加文件就改里面的 `FILES` 数组。解析器是 repo 里自带的 `app/node_modules/typescript`。

## 一步一步（steps.html）

60+ 步，分组：A 评价 s5(11) · B 情绪 s6(9) · C 感情 s7(12) · D 表达 s11(5) · E 抄写链(4) · F 整理挂桩(3) · G 期待(5) · H 信念(7) · I 调度(8)。
每一步 = 输入 / 动作（函数调用或算式）/ 输出 / 条件 / 代码证据，点开是那一段源码原文。
`steps.json` 是同一份数据的 JSON。

**注意**：步骤的“动作”一栏是我对代码的简写（例如“regression: step = −(current − target)·0.02”），
不是从代码自动生成的；数字来自源码，但措辞是我的。有疑问就展开源码或去 `callgraph.html` 看函数本体。

## 手工画布（index.html）

四条带：① 前台串行执行序 ② 维护三链 + 信念汇合 ③ 调度 ④ 状态库。点卡片 → 右侧代码面板；点反馈边 → 机制卡。
黄边表示该节点有代码片段。开关：「技术细节」「只看反馈」「只看串并行」「代码清单」。
数据：`flow.json`（57 节点/78 边）、`mech.json`（23 行机制表，`req` 1–18 对应 §3.5 的 18 条反馈）、`code.json`（37 段逐字源码）。
**这一层是手画的，形状、分组、边的走向都带我的判断，不是机器结论。**

## 读代码时发现的与旧文档不一致（都带行号）

1. 产品路径不调用 `core/appraisal.ts:appraise`（六维 `appr_*`），只有类型引用；s5 现役是 act 矩阵 / 本机 delta / 预录三档（`pipeline.ts:1153-1360`）。
2. 情绪→感情 §四拉动表未接线（`affection-impact.ts:24-33` 有表，`steps.ts:98` 传 `push:null`）。
3. 16 段执行序 ≠ 编号序：s1→s2→世界→s4→调制→s5→s6→s3→检索→s7→s8→s9→s10→s11→s12→s13→s14→s15→s16。
4. `recall-links.json` 落盘适配器尚未接线；`recall-emergence.json` 阈值运行时未见读取装配。
5. 盘上数据旧：`topic-store.json` 为 v6，代码只认 v8 且 legacy 表为空 ⇒ 会被拒读；beliefs/expectation-chains/memory-index/expectations/recall-hits/records/charter-runs 目前都不存在。
6. 旧期待账默认仍跑（`memoryWriteCharterEnabled` 默认 false）；charter 模式只由 projection 单向写。
7. 旧 `creed.post` 在 charter 模式停写。

## 已知不足

- 调用图只收 15 个文件（见脚本 `FILES`），`adapters/model/**`、`product/**`、`core/subconscious/**` 等未进；不是全仓。
- 调用解析按**名字**：同名函数只连第一个，跨文件只在全局唯一时连；`this.x()`/`obj.x()` 一律按名字匹配 ⇒ 有漏边和错边。
- 没有类型/泛型/回调（`arr.map(fn)`）解析；箭头函数只在“赋值给变量”时被收。
- 步骤里的中文是我写的简写，不是机器生成；`callgraph.html` 才是机器事实层。
- 手工画布的布局与分组是我的判断，可能漏掉未读文件里的反馈。
