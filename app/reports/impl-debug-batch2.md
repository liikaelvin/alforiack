# impl-debug-batch2 —— 开发者调试页**第二批**（原始记录层：只读＋每项一句说明）

口径：行数＝`ctx-probe`（`team/tools/ctx-probe.mjs`）；读数为**本单最后一次改动之后**实测。
方案来源＝`app/reports/task-debug-design.md`（52 行）§2 L3／§4 第 2 批 ＋ 第一批 `impl-debug-page.md`（65 行）；**不自创方案**。

## 1 · 改了什么（**替换 4 件 ＋ 新增 1 件**；`ui-api-all.ts`／`ui-api.ts` 一字未动）
| # | 文件 | 行数／指纹 | 性质 |
|---|---|---|---|
| 1 | `app/src/adapters/ui-api-debug-dict.ts` | 103 行／`b8aea8ecbc72edb5` | **替换**（追加 L3 三张字典 25 项 ＋ 边界句／来源句；改 `PAGE_TITLE`） |
| 2 | `app/src/adapters/ui-api-debug.ts` | 187 行／`229c41bef5027686` | **替换**（L3 段由「本批不做」改为**只读渲染**；`show()` 超 600 字**明写截断**） |
| 3 | `app/src/adapters/ui-api-debug-records.ts` | 115 行／`ce4bcc5b7e7c614c` | **新增**：盘上记录的**只读**收集与摊平（无写调用、无发请求） |
| 4 | `app/src/cli/debug-page.ts` | 170 行／`b965246d1825c156` | **替换**（可选 `--records <目录或文件>` ＋ 读数件加 `recordsRead`；**路由/写入口未动**） |
| 5 | `app/selfcheck/check-debug-page.mjs` | 116 行／`da4afc65ab3e38af` | **替换**（判据 5→7：加 L3 结构＋收集器只读；负控制 3→6） |

**明确没做**：**新增写入口＝0**（`WRITE_ACTIONS` 仍恰 5 条）；**未新增任何路由**（`buildAllRoutes`／`ROUTE_GROUPS`／免鉴权集未动）；不加按钮／表单；不写台账（`team/**` 零写入）；**未自行重建 dist**（见 §3 末）。

## 2 · 记录层呈现什么（每项一句说明＋出处；`--records` 为空 ⇒ 只写「未落盘／读不到」）
- 三张表（逐条轮次）：**事件日志**＝`timestamp`／`endpoint`／`model`／`modelKind`／`latencyMs`／`rawResponse`／`ok`；
  **参数快照**＝`usage`（+`useCount`）／`promptSha256`／`systemSha256`／`injectionFormVersion`／`prompt`／`parametersJson`；
  **可追溯 id**＝`recordId`（＝**盘上文件名**）／`turnIndex`／`producedBy`／`structureNote`／`sourcePath`。
- 说明逐条带「文件＋行号（或键名）」出处；每行带 `[只读]` 标；**缺键不补值**（写「未载（记录里没有这个键）」）；
  超 600 字**明写截断**（`show()`）；**不发明记录**（无文件 ⇒ `stored:false`＋原因）。

## 3 · 自验（每条都在最终改动之后跑；`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）
| 命令 | 退出码 | 末行（原样） |
|---|---|---|
| `"$n" app/dist/cli/debug-page.js --out-dir _tmp/impl-debug2/out --records _tmp/impl-debug2/records` | **0** | `[debug-page] GET=7（POST=0）；状态=200×7；html=21524 字节；记录层=stored 2 条；写入口=0／服务端仍 5` |
| `"$n" app/dist/cli/debug-page.js --out-dir _tmp/impl-debug2/out-norec`（**不传 `--records`**） | **0** | `…记录层=未落盘／未给…` |
| `"$n" app/selfcheck/check-debug-page.mjs --dir _tmp/impl-debug2/out` | **0** | `判据=7/7 通过`；`数据行=60;带出处=60;带只读标=60`；`stored=true;记录节=2;三表=3;记录行=32;带出处=32;带只读标=32`；**负控制 6/6 全部真报错** |
| `"$n" app/selfcheck/check-debug-page.mjs --dir _tmp/impl-debug2/out-norec` | **0** | `判据=7/7 通过`（`stored=undefined;记录节=0` ⇒ 无记录就不许有记录节） |
| `"$n" app/selfcheck/check-debug-page.mjs`（**第一批老产物** `_tmp/impl-debug`） | **0** | `判据=7/7 通过`（老样本不返工） |
| `"$n" app/selfcheck/check-code-health.mjs` | **0** | `文件=147;越线=[]；函数=380；债额=3；新超线=[]；写入口=5`（③显式 any=0／④TODO=0） |
| `"$n" app/node_modules/typescript/bin/tsc -p _tmp/impl-debug2/tsconfig.debug2.json`（本单 3 个 `.ts`，**项目同套 strict 开关**） | **0** | 无输出（错误 0） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json`（全量 `--noEmit`） | **0** | 无输出（错误 0） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json`（**官方全量构建**；`rebuild-gate` 仍需统一重建） | **0** | 无输出（错误 0） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=147;dist .js=147;.d.ts=147;.js.map=147` / `PASS —— 一一对应=true`（本单夹带 4 个 `.ts` 的对应产物已就位） |
| `"$n" app/selfcheck/check-event-driven.mjs` | **0** | `[check-event-driven] 19/19 通过`（判据①：`app/src` 代码层不得再有 `tick`；本单 5 件 **`tick` 命中 0**） |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":49,"passed":36,"failed":0,"skipped":13,"exit":0,…,failures:[]}` |

**负控制（全部真报错）**：② 抹掉只读标／② 抹掉出处列／⑤ 页申报 4 条／⑥ 有记录节却不申报／⑥ 申报 1 条却无记录节／⑦ 收集器里塞一处 `writeFileSync`。
**一单一件**：本单先按**项目同套 strict 开关**单独编译本单 3 个 `.ts`（0 错）；随后**全量** `tsc -p app/tsconfig.json`（`--noEmit`）与官方构建也均为 **0 错**。
**dist 说明（不得自行重建 dist 产物集，故如实申报）**：为跑通 CLI／机检，本单相关件（`adapters/ui-api-debug{,-dict,-records}.*`、`cli/debug-page.*`）曾**先单独编译**；
最终又跑了**官方构建** `tsc -p app/tsconfig.build.json`（0 错）⇒ `check-dist-sync` 实测 **PASS（147/147 一一对应）**；**未新增/删除任何 dist 件**。**是否由 `rebuild-gate` 再统一重建，仍归其裁决**。

## 4 · 待所有者审（只列事实，不做结论）
1. **全量类型检查本单收尾时为 0 错**；过程中一度读到 `app/src/core/world/time-trace.ts`（第 29 行 `*/` 提前闭合注释 ⇒ L31–L38 成注释外裸文本）
   报 56 个语法错，**现已不再复现**（该件属 `impl-time-trace` 写域，本单**未改**；口径：发现真问题只报告不修）。**本单不据此判任何件的对错。**
2. **记录层的查询入口仍缺**：design §4 第 2 批要求新增 `GET /debug/turns`，其挂钩点 `ui-api-all.ts` **不在本单写域** ⇒
   本单交付**渲染＋只读收集**，**未新增任何路由**；页面里有记录的唯一现有来路是 CLI 的 `--records <盘上路径>`。
   **每轮落盘**（写侧）＝既有写入口 `POST /turn` 的事，约定见 design §4 第 2 批，本单未动。
3. **记录文件名形态是本单自定的筛选口径**：`ui-api-debug-records.ts` L31 `TURN_FILE = /^turn-.+\.json$/u`。
   盘上现有 `app/data/turn-local-stub-*.json`（**26 个**，与 `local-model-call-record.json` **帧不同**：前者无 `usage` 键、后者无 `timestamp` 键）
   ⇒ 「一录一帧」**尚未裁定**；单文件入参（`--records <文件>`）可绕过该筛选。
4. **保留条数／落盘路径未裁定**（design §6）：本单**未设上限、未设默认路径**，目录里全部 `turn-*.json` 都列出来。
5. **`--records` 是 CLI 开关**（本地读盘），不是新接口、不是写入口；页面内 0 个控件（判据 ③ 关）。
