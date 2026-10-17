# 独立验收：阶段 9 功能模块层 · verifier · task-89

**范围**：`task-88`（阶段 9）。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD 三份留档均解析成功；核不可卸形态 5 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage89.mjs`（我方独立）→ **1**（`FAIL 项 = 留痕-2`，1 项）；`stage9.js --out-dir …`（我自跑）→ **0**；回归 `check-stage9`(13/13)／`check-dist-sync`／`check-stage8`／`check-stage6`／`import-graph` → **全 0**。

## 一 · 空载四项 — 通过
`startupExitCode=0`（我自跑退出码 0 亦为证）；**核心自检指针在场**（`by='外部脚本:node app/selfcheck/check-*.mjs'`）＋**源码级确认该 CLI 不起子进程**（`child_process/spawn/execFile` 命中 **0 处**）；**加载计数＝0 且 `loadCountVisible=true`**；**空载显式报告非空**（`空载:插件加载计数=0…`）。

## 二 · 装上 — 通过
**可观察层真的变**：`layer=表达层`，`beforeSha256(fnv1a64:a6f9…) ≠ afterSha256(fnv1a64:bca4…)`，`changed=true`；**核心哈希不变**（`coreHashBefore=coreHashAfter=e9be86693fba…`）。**NC**：「只在内部变」样本（层产出 SHA 相同）⇒ 被同一判据判**不算数** ✓。

## 三 · 卸下 — 通过（我方独立算哈希）
`identicalToPreMount=true`；**我独立计算** `sha256(留档 observation.before)` ＝ **`167176431d6bf60941a200d554827bb91d35ebf050c918dfd2f8bf67c3e886d6`** ＝ 留档 `restoredSha256`（**逐字节回到装前** 成立）；卸载路径可调（`code=unmounted`）＋**卸后加载计数 0**；核心哈希在装前／装后／卸后**三时点一致**。

## 四 · 核心不可卸 — 通过
**我方独立构造** 5 条（`core`／`core/safety`／`core/**`／`app/src/core/plugin`／`src\core`）⇒ **全部 `core-uninstall-forbidden`／`allowed=false`**，拒绝可见；**另加 10 条狡猾形态**（`CORE`／`./core`／`core//safety`／`app/src/core/../core`／`core/safety/`／`app\src\core\plugin`／`src/core/`／`*/core`／`x/core`／`core/`）⇒ **10/10 全被拒**；**对照**：合法插件 `plugins/demo-legit` 可被卸载（`unmounted`）⇒ 守卫**不是一律拒**。**NC**：留档「关掉守卫 ⇒ 能真卸掉」＝`weakenedAllowed=true`／`unmounted-without-guard` ⇒ **守卫确实在起作用**。
**结构三条机检**：① `declaredLayer`（类型＋留档 `表达层`）✓；② **有卸载** `manifest.unloadPath='plugins/demo-expression-tagger'` ✓；③ **核心不在插件路径内**：`targetsCore('core')=true`／`targetsCore('plugins/…')=false`，`CORE_PATH_PREFIXES` **5 条**、`CORE_UNINSTALL_FORMS` **5 条**集中登记 ✓。

## 留痕
- **1 标注在位 — 通过**：三份留档 `structureNote` 均含「**团队构造 · 文档未载**」（3/3）。
- **2 待回查项 — 不通过**：留档 `pending` 仅 **2 条**（`插件最小结构`／`挂载点与生命周期`），而判据点名 **3 项**（**空载严格定义**／**核心 id 权威写法**／挂载点生命周期）⇒ **缺「空载严格定义」「核心 id 权威写法」两项**。**请裁**：是判据点名需逐项落地，还是判据清单为示例。
- **3 未写成「通过」 — 通过**：`pending` 无一条声称判定结论。

## 负控制（三条均在）＋ 我方额外探针
① **能真卸掉核心的路径** ⇒ 被报出（产品侧 `weakenedAllowed=true`；我方另加 10 条绕过探针全被拒，任一条被接受即判失败）；② **「只在内部变」当装上成功** ⇒ 被报出；③ **结构性声明只写在文档里** ⇒ 被报出（三项结构均由代码/留档机检）。

## 仪器修正（如实记录，属我方问题）
① 3a 首版把 `restoredSha256`(sha256) 与 `observation.beforeSha256`(**fnv1a64**) 相比 ⇒ 已改为**我独立算 sha256(装前文本)**；
② 4e 首版字段名猜错（找 `unloadEntryVisible`）⇒ 实际在 `manifest.unloadPath`，已改正。
**观察（不作判据）**：`observation.beforeSha256/afterSha256` 字段名含「Sha256」但实际存 **fnv1a64**，与 `restoredSha256`(sha256) 不同算法，命名易误读。

## 取样版本（前 16，R-015）
`core/plugin/host.ts 7EE6CFA2…`、`types/plugin.ts 1615DF58…`、`cli/stage9.ts E7726CA2…`、`check-stage9.mjs 6B857AB3…`；产出 `app/verify/out/s9a/`（三份留档：`63DE6C60…`／`BCE11452…`／`D13B35D6…`）；判定逻辑哈希**未变**（`144049da…`／`dd84f08e…`）。
