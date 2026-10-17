# 独立验收：后段 P1–P6 · verifier · task-96

**范围**：`task-95`（后段工作包；`Q-008＝A` ⇒ **P5 本轮实测**）。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD P1 呈现项=7／P5 ledger=1 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage96.mjs`（我方独立）→ **0**（`FAIL 项 = 无`；`NOTE = 1`）；回归 `check-shell`(11/11)／`check-dist-sync`／`check-stage9`／`check-connect`／`import-graph` → **全 0**。

## 六组必核（含 R-035 口径与命中数）
| 组 | 结论 | 口径 ＋ 命中数 |
|---|---|---|
| **P1 只呈现不操作** | **通过** | 口径＝呈现描述**不得含动作入口**（排除合规字段 `actionEntries` 本身）＋ 宿主模块**不得导出 mutator**。命中 **actionEntries=0／动作键=0／mutator 导出=0**；`kind=presentation-only`、呈现项 **7** |
| **P2 档案冻结** | **通过** | **我方独立复算**档案 SHA＝`abf422cfacb15aeb73bb6422541378d305fa81da7ff61b27e26a6c6873e9b249`（与断言同值）；`ARCHIVE_WRITE_PATHS` 内容＝`""`（**长度 0**） |
| **P3 两条 0 边** | **通过** | 口径＝**只扫** `src/core/**` 与 `src/plugins/**` 的静态 import、相对说明符解析到 `.ts`、CLI(组装根)不计入核心侧。命中 **边①(核心→插件)=0／边②(插件→核心内部，放行唯一门 `core/plugin/api-surface.ts`)=0**；唯一门在位 |
| **P4 产出走既有通路** | **通过** | 插件自写文件 **0** 次（源码级）＋ 留档 `writesByPlugin=[]`；交付 1 次、受理 `accepted:demo-expression-tagger`；产出经既有通路交回宿主 |
| **P5 痕迹闭环（本轮必测）** | **通过** | 条目**仍在**（`entryKept=true`）、`present=false`、**`usedAtEpochSeconds` 保留 1759000000**；产出读数逐字：`demo-expression-tagger: 用过@1759000000;现在没了;她用过;它现在没了(痕迹保留)` ⇒ **保留 ＋ 可追溯** |
| **D3 阶段 7＝暂缓·保留可选** | **通过（附观察）** | 逐条在场（`check-shell` 输出行含「暂缓·保留可选」）、**未写成「通过」**；**观察**：该结论**无留档字段**，只出现在程序输出行（见下 NOTE） |

## 三条负控制（实测，均有效）
① **合成「插件→核心内部」与「核心→插件」边各 1 条 ⇒ 同一判据命中**（**R-035：证明「0 命中」非真空**）——边①=1、边②=1 ✓；② **痕迹被抹掉（ledger 清空）** ⇒ 报出 ✓；**不可核对（无用过时刻／读数缺「现在没了」）** ⇒ 报出 ✓；③ P1 合成带 `onClick` 的呈现描述 ⇒ 报出 ✓；P2 合成非空写档案路径表 ⇒ 报出 ✓；P4 合成插件自写文件 ⇒ 报出 ✓。

## 观察（不作判据）
**D3 无留档字段**：「阶段 7＝暂缓·保留可选」目前仅在 `check-shell.mjs` 的**输出行**里可读，三份 `stage95-*.json` **无对应字段**。**不判不合格**（判据只要求「在场、不得沉默、不得写成通过」）；若要求**留档字段**，请裁后补。

## 仪器修正（如实记录，属我方问题）
① NC-1 首版把留档里的**合规字段名 `actionEntries`** 误当动作入口 ⇒ 已改为「排除该字段 + 独立判定函数」；
② P3 首版放行门比较用了**正斜杠**，而 `path.relative` 在 Windows 返回**反斜杠** ⇒ 把合法的 `api-surface.ts` 误报为越界 ⇒ 已统一路径分隔符后复跑（边② = **0**）。

**回归**：判定逻辑哈希**未变**（`diary 144049da…`／`memory dd84f08e…`）。
**取样版本（前 16）**：`core/shell/presentation.ts 4A055E32…`、`core/shell/trace.ts 2D07F65F…`、`plugins/demo-expression/index.ts 2845A236…`、`check-shell.mjs DF3368E2…`。
