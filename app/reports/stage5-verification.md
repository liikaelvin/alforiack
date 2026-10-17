# 阶段 5 独立验收（verifier）· 记忆系统 + 日记系统

**环境（R-020）**：Node v24.21.0；`tsc` 在；`app/node_modules` mtime 09:28:05（未触碰）。**写入范围**：`app/verify/**`、`app/reports/**`；`app/src` 只读。
**自跑命令／退出码**：`stage5.js --fixture app/selfcheck/fixtures/stage5-scenario.json --record …`（×2 独立进程）→ **0／0**；`app/verify/check-stage5.mjs`（我方独立）→ **0**；`app/selfcheck/check-stage5.mjs` → **0（16/16）**；`app/selfcheck/import-graph.mjs` → **0**。

**验收 1 · 隔一段能想起 — 通过**。`writtenId=mem-001`，`Δt=48h`，**同一次检索命中 1/1**（`considered=1`）；阈值 **0.3** 在产出中声明（`memoryConfig` 与 `recallScenario` 一致）。高阈值负控制（0.99）⇒ 召回 0（CLI 打印 `高阈值负控制召回=0`）。
**验收 2 · 24h 触发且断档可见 — 通过**。`triggerCount=4`＝推进 4 次，触发点**相对首触落在 24h 整数网格、相邻差恰 86400s**（⇒ 到点/未到点可区分）。三态**按你的裁定分开核**：
· **证据用途**（`diaryBeforeInference`）：缺席日 `[08-10, 08-12]` **无任何条目**，在场日作者＝她 ⇒ **证明不是实时记录**；
· **可见性用途**（`diary`）：4 个日期**各恰 1 条**；2 条断档条目 `author=系统`＋`inferred=true`＋`trace` 非空；
· **补写**（`diaryAfterBackfill`）：`08-10` 变「有内容」`backfilled=true`，**其 `trace` 与 `diary` 中同日逐字相同 ⇒ 痕迹仍在**；`08-12` 仍为断档。
**验收 3 · 回归 — 通过**：13 个既有自检（阶段 0／1／注入机检／阶段 2 比较层／阶段 2 链／阶段 3／阶段 3b／阶段 4／阶段 5／我的 check-static／check-stage2-r2／v9-freeze／check-stage4）**全 exit 0**，无回退。

**必核 1 · 阈值真是测试输入 — 通过**：夹具与**产出双处声明**「测试输入 · 非产品数值」；**我方独立扫描 `app/src` 67 个文件、`retrievalThreshold` 7 个引用点，数值默认值 0 处**（负控制：合成 `const retrievalThreshold: number = 0.3` ⇒ 检测器报出 ✓）。
**必核 2 · 断档是事后推断而非实时 — 通过**（见上三态分核；负控制：合成「作者＝她／未推断／无痕」的断档条目 ⇒ 被报出 ✓）。
**必核 3 · 重读行为 — 通过（独立复核）**：`memoryCountBefore=1 → After=1`（**不增条目**），`activationBefore=0.6562682848061104 → After=1`（**激活被刷新**）。
**其他必核**：`import-graph` 打印 **`日记→记忆=0`** ✓；`modelCallCount=0` 可见 ✓；**桩标注** ✓（`shapeStatus.timezoneSplit`／`consolidationThreshold` 均「桩 · 未载（待回查确认）」＋`registeredAs='阶段 5 收尾前必补…'`）。
**R-015**：我实测 `stage5-scenario.json`＝`BC5538552B774104…`、两进程留档＝`C7EBB89A40209C1D…`（各 4246 字节、**SHA 逐字节相同**）——与 dev-core 自述 `bc5538552b774104`／`c7ebb89a` **一致**；其余哈希清单见 `team/write-log.md` 本批次行与 `app/verify/out/`。
**无法判定／张力（如实）**：① 我的负控制 1 首版正则过严（漏 `: number = 0.3` 形式）⇒ **已修正并复跑**（属我的仪器问题，非产品问题）；② 负控制 3 首版按「绝对午夜网格」断言 ⇒ 实际基准为夹具首触时刻，**已改为相对首触的网格判定**（同样属我的仪器口径，产品触发间隔本就是 86400s）；③ 「24h 未到点不触发」本轮**无直接输入场景**，我以「相对首触整数网格＋间隔恰 24h＋计数＝推进次数」为可判形态，**如需真实未到点场景请补夹具**。

## 补充核（task-59，夹具新增 `undueSegment`）
夹具 SHA `86C1165859034FF6…`（与我实测一致）；`stage5.ts`＝`7D4DE8F2…`、`core/diary/library.ts`＝`144049DA…` ⇒ **产品代码未动** ✓；新夹具重跑 CLI → 留档 SHA 仍 `C7EBB89A40209C1D…`（**逐字节相同**）⇒ **既有 4 次触发不变、间隔仍恰 86400s** ✓；`check-stage5.mjs` **16/16 exit 0** ✓。
**但：新增段未进入任何产出** —— `app/src` 与 `app/selfcheck/check-stage5.mjs` 中 `undueSegment`／`advanceHours`／`continueToFirstBoundaryHours` **命中 0 处**（只存在于夹具自身），且留档逐字节未变 ⇒ **「6h ⇒ 触发 0」目前只是夹具声明 ＋ 运行器外的边界算术（6<24 ⇒ 0；6+18=24 ⇒ 1），不是可复核的产出读数** ⇒ 按 Lead 判据：**task-59 目标未达成**。

## 补充核（task-64，`undueSegment` 已进入产出）— **缺口闭合**
1. **产出读数**：留档含 `undueSegmentResult`，`declaredDurationHours=6` ⇒ `boundariesCrossedInSegment=0`／`triggerCountInSegment=0`／`diaryEntriesCreatedInSegment=0`；`continuedHours=18` ⇒ `boundariesCrossedAfterContinue=1`／`triggerCountAfterContinue=1`（**同字段组内 0 vs 1 对照**）✓。
2. **SHA**：旧 `C7EBB89A…38605`（**4246 字节**，无该字段）→ 新 **`B05DF8CBC3326565…215BE`**（**4706 字节**）；**两独立进程新留档 SHA 相同** ✓；+460 字节与**新增字段**一致 ⇒ **预期变化、非回归**。
3. **既有不变**：`triggerCount=4`、间隔 `86400,86400,86400`、`diary` `4→4` 条 ✓（同一留档内核对）。
4. **改动面仅读取位/输出位**：`cli/stage5.ts` `7D4DE8F2`→`FC7FBD11`、`types/memory.ts` `D588CAC4`→`7B890232`、`check-stage5.mjs` `DD2175F0`→`1309063D` 有变；**`core/diary/library.ts`＝`144049DA…`、`core/memory/library.ts`＝`DD84F08E…` 与 task-57 批次清单一致 ⇒ 判定逻辑未动** ✓；夹具仍 `86C11658…` ✓；`check-stage5.mjs` **18/18 exit 0**。
**负控制（Lead 指定，本轮新增）**：拿**旧留档**（无该字段）喂同一判定 ⇒ **报「缺字段 undueSegmentResult」** ✓ ⇒ 「字段在场」这一判据**真的会判**，不只是「我没看见它不在」。
**照录一处局限（dev-core 自述）**：续推段的触发用「她来了/空文本」的**驱动性输入** ⇒ 属**驱动选择，不是产品语义声明**。


