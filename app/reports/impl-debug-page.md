# impl-debug-page —— 开发者调试页**第一批**（概览＋单模块；只读＋每项说明）：实现与自验

口径：行数＝`ctx-probe`（`team/tools/ctx-probe.mjs`）；本轮全部读数为**本单最后一次改动之后**的实测，原样抄录。
**前置**：方案取自 `app/reports/task-debug-design.md`（4 行）＋ `app/reports/task-debug-inventory.md`（78 行），**本单不自创方案**。

## 1 · 改了什么（**新增 4 件 ＋ dist 编译产物 3 件；既有文件一字未改**）

| # | 文件 | ctx-probe 行数／指纹 | 性质 |
|---|---|---|---|
| 1 | `app/src/adapters/ui-api-debug-dict.ts` | 64 行／`5be5ed32a24e7e08` | **新增**：每项一句话说明＋「文件＋行号」出处（18 项，含只读标） |
| 2 | `app/src/adapters/ui-api-debug.ts` | 152 行／`7ecbc6f0973c7057` | **新增**：HTML 渲染（三层：L1 概览／L2 单模块／L3 记录＝本批不做，如实写） |
| 3 | `app/src/cli/debug-page.ts` | 161 行／`17d7afa8ee9c947a` | **新增**：起本机服务 ⇒ **只发既有 GET** ⇒ 写 `debug-page.html` ＋ `debug-page.json` |
| 4 | `app/selfcheck/check-debug-page.mjs` | 71 行／`f58ac62110bbd84d` | **新增**：独立机检（5 判据＋3 负控制；自身只读 ⇒ 会被 `check-all` 收进总闸） |
| 5 | `app/dist/{adapters/ui-api-debug*.js,d.ts,map, cli/debug-page.js,d.ts,map}` | — | **新增**：`tsc -p app/tsconfig.build.json` 产物（`check-dist-sync` PASS） |

**明确没做（照 design §6）**：不加路由（`ui-api-all.ts` `buildAllRoutes` 五组未动）、**不加写入口**、不碰免鉴权集（仍恰 2 条）、不美化主题、不写台账（`team/**` 本单零写入）。

## 2 · 页上有什么（每项都带说明与出处；本机实测读数照抄）

- **L1 概览（7 项）**：`expression`／`labels`／`trace`／`installed`／`env_nature`／`env_civ`／`currentStage`。
  实测：表达六维＝`1 句长 [0.2, 0.4] … 6 称呼 默认`；`env_nature=山地`、`env_civ=孤居`（`source=state-file`）；
  `currentStage=undetermined`＋理由「stageAxes（Q-011 未定）与 stageBoundaries（G-012 未载）⇒ 判不了」＋`gap`。
- **L2 参数三桶**：实测 `26 ／ 3 ／ 2`（`PARAM_RANGE_TOTAL = {bands:26, gaps:3, enums:2, total:31}`）；`basisKind` 三型照 `PARAM_RANGE_BASIS_KINDS`。
- **L2 情绪十维**：静息值区间（10–19 号）＋衰减速率（**逐维点值＝仅内存，未落地**）＋当前值＝快照件 `emotion` 键。
  ⚠️ 本机夹具 `state-a.json` 里 `emotion` **只有 `placeholder: 0.93751` 一个占位键** ⇒ 页面照实写「**不是真十维**」，**不把它当十维读数**。
- **L2 记忆曲线**：`activationNow`／`halfLifeHours`／`retrievalThreshold`／`thresholdKind` ＋遗忘曲线资产 4 点（**照抄资产，未参与本页计算**）。
  实测记忆库＝**空**（`app/data/**` 无记忆库文件）⇒ 页面写「暂无条目（库为空或读不到 ⇒ 不自拟条目）」。
- **L2 世界两维与转移**：两维枚举（4×4）＋七种天气与静态概率（**只在资产**）＋PRNG 转移式（**1–6 小时段时长与马尔可夫转移未实现**）。
- **读数字段另给**：`状态快照` 与 `记忆库来源` 是**直读夹具／调用方配置**（不是接口值）——页头已按「接口取值 vs 代码直读」两类如实分开。

## 3 · 自验（命令＝捆绑 node；下表 `$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；每条都是**最终改动之后**跑的）

| 命令 | 退出码 | 末行（原样） |
|---|---|---|
| `"$n" app/dist/cli/debug-page.js --out-dir _tmp/impl-debug` | **0** | `[debug-page] GET=7（POST=0）；状态=200,200,200,200,200,200,200；html=9955 字节；写入口=0／服务端仍 5` |
| `"$n" app/selfcheck/check-debug-page.mjs` | **0** | `[check-debug-page] 判据=5/5 通过`（数据行=24；带出处=24；带只读标=24；writes=0；fetches 无 POST；`/present/self`／`/init/radar`／`/init/world`／`/self/memory`／`/self/relation` 五条全 200；**负控制 3/3 全部真报错**） |
| `"$n" app/selfcheck/check-code-health.mjs` | **0** | `文件=144；函数=355；写入口=5`；① 越线=[]；② 债额=3／新超线=[]／陈旧例外=[]；⑥ 写入口恰 5 条 |
| `"$n" app/selfcheck/check-ui-shell.mjs` | **0** | `[check-ui-shell] 判据：7/7 通过`（负控制 6/6 有效） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=144;dist .js=144;.d.ts=144;.js.map=144` / `PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":43,"passed":33,"failed":0,"skipped":10,"exit":0,…}` |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json`（`--noEmit` 类型检查） | **0** | 无输出（错误 0） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` | **0** | 无输出（错误 0） |

**过程账（一条必须记的红→绿，归因照实）**：本单**第一次** `check-all` ＝ `{"total":43,"passed":32,"failed":1,…,exit":1}`，
唯一红行＝`check-event-driven.mjs`：`FAIL ① 删 tick · app/src 代码层（剔注释＋剔字符串）不得再有 tick — 命中=adapters/ui-api-debug.ts:26, adapters/ui-api-debug.ts:96, cli/debug-page.ts:127`。
**归因**：那 3 处 `tick` **是本单新写的**（字段名／页头／逐格抽取那句），**不是既有回归**。
**处置＝就地改**：字段改 `epochSeconds`（与既有读数同名）、页头改「取数时刻（Epoch 秒）」、转移式那句改「现 `world.ts` L57：每格独立抽取」。
改后 `check-event-driven` ＝ `19/19 通过`，`EXIT=0`；`check-all` 随之转绿（33/0/0 型）。

**写入口计数**：**服务端仍恰 5 条**（`check-code-health` ⑥ 源码取数＝5，同 `check-ui-shell` 的 `ALLOWED_WRITES` 5 条）；
**本页新增写入口＝0**（页内 0 个 `<button|form|input|textarea>`；`debug-page.json` 的 `writes=[]`；`fetches` 里 POST＝0 条）。

## 4 · 产物（供核验抓指纹）

- `_tmp/impl-debug/debug-page.html` —— 73 行／13473 字节／sha256_16 `03f7c4c281d91481`（10 项表格行 × 段落；三层标题＋四模块锚）。
- `_tmp/impl-debug/debug-page.json` —— 读数（7 条 fetch 与原样状态码、三桶实读、世界读回、记忆读回、`writes=[]`、`writeActionsCount=5`）／sha256_16 `00c8c5275f4f7f9e`。

## 5 · 待所有者审（✅ 不做结论，只列事实）

1. **参数三桶的项数（26／3／2／31）是「代码直读」**（`ui-api-debug.ts` 导入 `PARAM_RANGE_*`），**不经接口**；
   既有 `GET /init/radar` 只回**六组＋位置（恒 `position:null`）**、**不含三桶项数**。若要求「页面上的数一律走接口」⇒ 需裁定是否扩 `radar` 接口（本单**未改**接口语义）。
2. **情绪十维的「当前值」本机取不到真值**：夹具只有 `placeholder` 键。十维是否进状态快照＝design §6 的**待裁定项**（原样未代选）。
3. **天气权重与转移式仍只在资产**（未实现）：页面只作为「未实现／只在资产」如实登记，**未给任何权重数值**。
4. **记忆库留档路径**：本机 `app/data/**` 无记忆库文件 ⇒ 页面上记忆条目恒空；`halfLifeHours`／`retrievalThreshold` 显示「未载（走夹具／调用方传入）」，**未发明默认值**。
5. 页头用词：`取数时刻`＝Epoch 秒（`NOW=1759005000`，**本单的测试输入**，非产品数值）；design §2 里 L3 的「当前 tick 号」属**第二批**（本批不做 L3，页面只写「本批不做＋原因」）。
