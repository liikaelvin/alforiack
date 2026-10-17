# 独立验收：D3 留档 ＋ Q-004 落地 · verifier · task-99

**范围**：`task-97`。**新口径（Lead 冻结）**：**常数必须可溯源到获批**（旧「不得出现自定常数」已失效）。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD D3 status=暂缓 · 保留可选；kTrace 字段=4；rangeAuthority=3 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage99.mjs`（我方独立；**直接调用产品 `offsetOf`/`kFor`/`clampToRange` 自跑**）→ **0**（`FAIL 项 = 无`；`NOTE = 1`）；回归 `check-q004`(8/8)／`check-shell`／`check-connect`／`check-dist-sync` → **全 0**。

## 1 · D3 持久落点 — 通过
`app/data/poststage-d3-status.json` **在位**：`item='D3(阶段 7 / DSH 适配器)'`、**`status='暂缓 · 保留可选'`**、`reason` 写明「文档标为**可选**⇒暂缓、保留可选」、`notDoing=['不接 DSH','不改宿主形态']`、`note` 注明「**必须有持久落点（不只一次 stdout）**」⇒ **结论不再只在程序输出里**。

## 2 · Q-004 规则与四项性质（**我方独立实测，不采信其自述**）— 通过
式子＝`offset = 符号 × k × strength × confidence`，**`k = rangeUpper / 2`**：
| 性质 | 我方实测（rangeUpper=1） |
|---|---|
| 符号随 `direction` | `(+1,1,1)=0.5`／`(−1,1,1)=−0.5`／`(0,1,1)=0` ✓ |
| 量级单调于 `strength` | `0.2→0.1 < 0.5→0.25 < 0.9→0.45` ✓ |
| `confidence` 作乘子 | `c=1→0.25`／`c=0.5→0.125`（恰半）／`c=0→0` ✓ |
| **钳制在值域内** | 越界输入 `strength=10` ⇒ `offset=1` ＝ **rangeUpper** ✓ |
| `k` 由推导得 | `kFor(range)=0.5=1/2` ✓（非写死） |
⇒ 留档 `properties` 四条与**我方实测一致**。

## 3 · 来源标注与 k 溯源 — 通过
`kTrace` **四字段齐**：`derivation='rangeUpper / 2'`／`approvedBy='Q-004=A'`／`approvalSource`（非空，指向 `values-proposal-g012 §5`）／`valueUsed=0.5`；值域 **3/3** 带 `tier∈{②,③}` ＋ 出处（`emo_joy:③`／`aff_intimacy:③`／`aff_drift_band:②`）；批准记录含**结构化条目** `Q-004=A`＋出处（另 `Q-003=A`）。

## 4 · 常量纪律 — 通过（口径 ＋ 命中数 ＋ R-035）
- **口径（R-008）**：范围＝`app/src/core/connect/offset.ts`（.ts，**剔除注释与字符串**）；三类模式＝**浮点字面量**／**写死 `k=`数字**／**希腊常数（beta/alpha/…）**。
- **命中数＝0／0／0**（浮点 0、写死 k 0、希腊 0）；`rangeUpper / 2` 这一处推导**在场**。
- **R-035 能命中证明**：合成 `const k = 0.5;`／`return 0.5 * s;`／`const beta = 1;` ⇒ **同一判据全部报出**；而合法的 `return range.rangeUpper / 2;` **不报** ✓。

## 负控制（三条，均有效）
① **不可溯源的 `k`**（`derivation='hardcoded 0.5'`／缺 `approvedBy`）⇒ 报出；② **缺 `tier`** 的取值 ⇒ 报出；③ **越界未钳制**（合成 `offset=5 > rangeUpper=1`）⇒ 报出。

## 抽验结果（事后并入，R-015）
档案官按「只看关键词在不在那一句里」抽验 `values-g012-approved.json` 的 **全部 3 条** ranges：
- `emo_joy`（声称「变量列表 值域列（情绪十维 0–1）」）⇒ **命中**（原文句内含 `0 – 1`，`变量列表` **L56**）；
- `aff_intimacy`（声称「感情位置量 −1–+1」）⇒ **命中**（句内含 `−1 – +1`，**L101**）；
- **`aff_drift_band`（声称「`参数清单` 值域列（漂移分维差异 0–1）」）⇒ 出处未命中** —— 该文档内 **无 `aff_drift_band` 该 id**，**原句取不到** ⇒ **该条来源标注不成立**（建议改真实落点或标「未载」）。
**对本报告 §3 的影响**：§3b 的**形式**判定（每值带 `tier`＋出处**非空**）**仍然成立**；但**实质**上 **1/3 出处不可定位** ⇒ 记为**待改项**（不推翻整轮通过）。**已直连抄送 Lead 与档案官。**


## 边界／观察
既有判定逻辑哈希**未变**（`diary 144049da…`／`memory dd84f08e…`）。**NOTE（口径边界）**：本轮常量纪律**只扫代码**；`values-g012-approved.json`／`stage97-q004.json` 内数值属**数据**，按 Lead 冻结口径**不受限**且已带 `tier`＋出处。
**仪器修正（如实，我方问题）**：3c 首版用字符串 `includes('Q-004=A')`，而批准记录是**结构化条目**（`{id:'Q-004',decision:'A'}`）⇒ 已改为结构化判定后复跑通过。
**取样版本（前 16）**：`offset.ts 73B02800…`、`stage97-q004.json 4A338D0B…`、`poststage-d3-status.json 6719B1EA…`、`check-q004.mjs 23C435B8…`。
