# 复验：`aff_drift_band` 结构 ＋ 计数口径 29/28 ＋ 档位 · verifier · task-101

**范围**：`task-100`（结构修正 ＋ 计数口径 ＋ `tier` 对象与档位）。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD 29 项清单=29；ranges=2；rules=1 ⇒ 有效`。
**板状态（新规）：`task-100`＝`completed`（rev 4）；本单 `task-101` claim 时＝`in_progress`（rev 2），交件后置 `completed`。**
**命令／退出码**：`app/verify/check-stage101.mjs`（我方独立）→ **0**（`FAIL 项 = 无`；`NOTE = 无`）；回归 `check-q004`(12/12)／`check-shell`／`check-connect`／`check-dist-sync`／`check-stage3` → **全 0**。

## ① `aff_drift_band` 结构 — 通过（四项齐）
**仍在 29 项内**（未移除，`params.length=29`）；**已不是数值格**：`kind='rule'`／`hasNumberedCell=false`／**无 `value` 字段**；**带节号出处** `参数清单 §6.2`（注册表与 `values` 两处都有）；`values` 侧**已从 `ranges` 移出、单列进 `rules`**，且 `value=null`／`tier=null`／`tierApplicable=false`。

## ② 计数口径 29／28 — 通过（附改动点清单）
- 常量：`INITIAL_PARAM_COUNT=29`（**项数**）／**`NUMBERED_PARAM_COUNT=28`**（有 `#NN`）／`RULE_PARAM_IDS=['aff_drift_band']`；
- 数据一致：29 项中 `number-cell=28` ＋ `rule=1`，`hasNumberedCell=true` 恰 **28**；三处 `_counts`（`parameters.json`／`values-g012-approved.json`／`stage97-q004.json`）均为 29＋28；
- **既有口径未动**：`由档案推演(29) + 框架常数(3) = 口径(32)` 仍自洽；
- **改动点清单（我方扫描，逐处可定位，共 15 处）**：`src/cli/stage97.ts:71`／`src/core/compile/index.ts:52,53`／`src/core/compile/scope.ts:27,31,34,42`（＋`45`）／`data/parameters.json:453`（`_counts`）／`data/values-g012-approved.json`（`_counts`＋`numberedParamCount`）／`data/stage97-q004.json`（`counts`）等 ⇒ **未发现把 29 当作「有编号旋钮数」使用处**。

## ③ `tier` 对象与档位 — 通过
`tierMeaning` **已写明**：`tier` 标的是**值域项**的档位（②＝值域有据／③＝纯拍），并明说**不是「默认值」的档**、两者**不得共用一个 `tier`**；`emo_joy`／`aff_intimacy` ＝ **②**（值域有据：`变量列表` L56 的 `0–1`／L101 的 `−1–+1`）。

## ④ 冻结口径逐条 — 通过（3/3）
`emo_joy`⇒合规（文档名＋`L56`）／`aff_intimacy`⇒合规（`L101`）／`aff_drift_band`⇒合规（**团队构造 · 文档未载 ＋ `definedBy` ＋ `basis`**）。

## ⑤ 边界 — 通过
判定逻辑哈希**逐项**未变：`core/diary/library.ts 144049da…f7830de6e`／`core/memory/library.ts dd84f08e…5d8f3863`；回归 5 项全 0。

## 负控制（三条，均有效）
**NC-a**：`tier` 对象未写明 ⇒ 报出；**NC-b**：把值域有据的项标 ③ ⇒ 报出；**NC-c**：给 `aff_drift_band` 一个 `value` 数值格 ⇒ 报出。

**取样版本（前 16，R-015）**：`parameters.json 1F80726F…`、`values-g012-approved.json 38633A8F…`、`stage97-q004.json 4A9EB203…`、`scope.ts FF337E82…`、`offset.ts 73B02800…`（未变）。
