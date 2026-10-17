# 接清行号漂移（lineoff 187 → 186，可定位残留 28 → 2）

- 任务：fix-lineoff2（run「清红轮…」）。口径来源：**任务简报**（187→尽量归零、残留逐条分类）＋ `app/selfcheck/check-citations.mjs` 自带判据。
- 性质：**只改引用行号**，引文文字一字未动；未新增写入口（仍恰 5 条）；**未改任何判据**（check-citations.mjs 指纹未变）。

## 一 · 本单做了什么

1. **先跑既有器**：`_tmp/fix-lineoff/relocate-lineoff.mjs`（v1）。首跑 `fixed=2 files=2`，其后 `fixed=0`；开工基线读数 `lineoff=188`。
2. **残留逐条分类**：新写只读分类器 `_tmp/fix-lineoff2/classify2.mjs`，把「行号错位」逐条判定为
   引文已删／已改／目标行不唯一／跨文件／可定位却未改／行号本就对。判据：归一（剥空白＋剥 Markdown 装饰）后**整串落在单行**＝可定位。
   - 发现 **28 条「可定位却未改（器漏）」**：v1 定位用「原样逐字」＋长引文不套归一，故漏。
3. **写新器 `_tmp/fix-lineoff2/relocate2.mjs`**（只改行号、可重跑、幂等）：补「归一整串落在唯一行」的定位；
   命中多行且原行号在命中集内**不动**；归一长度 <6 字**不动**（与 check-citations 的比对门槛一致）。
   - 首次落盘 `fixed=27 files=16`；复跑 `fixed=0`。其中 26 条对应上述 28 条漏项。
4. **出逐条列因表**：`app/reports/fix-lineoff2-residual.md`（由 `_tmp/fix-lineoff2/emit2.mjs` 机读生成）。

## 二 · 残留逐条分类（186 条，见 fix-lineoff2-residual.md）

| 类别 | 条数 | 建议处置 |
|---|---|---|
| A1 行号本就对（仅差装饰） | 143 | 改行号无用；差异在引文 `｜`／`**`／`\` 等装饰，改引文越出本单写域 |
| A2 可定位却未改 | 2 | 归一后 <6 字，低于比对门槛；本单不据此改 |
| C 目标行不唯一 | 16 | 同文件多处出现（表头/重复行），无法唯一定位 |
| D 省略号各截跨行 | 6 | 无单行逐字含全文，改行号无法归一 |
| E 引文已改/已删 | 15 | 至少一截全篇核不到，需人工复核 |
| G 跨文件 | 4 | 同串在别的文件，疑被引文件写错 |
| **合计** | **186** | |

**关键事实（不自证无损失）**：A1 的 143 条**行号本来就是对的**——`check-citations.mjs` 第 119 行把「行号对、仅差 Markdown 装饰」也计入 `行号错位`
（证据串原文：「行号对（L\*），但引文与原文仅差 Markdown 装饰」）。该桶条数随并行写单增长（116 → 143），**不属行号可修项**。
抽验：`app/reports/init-db-B-section.md:32` 引 `三部分架构.md:124` 现判「行号对（L124）…仅差 Markdown 装饰」——行号已由本单改准，flag 来自装饰。

## 三 · 读数（复跑命令与结果；$n＝捆绑 node，工作目录＝工作区根）

| 命令 | 退出码 | 末行输出 |
|---|---|---|
| `"$n" _tmp/fix-lineoff/relocate-lineoff.mjs` | 0 | `RELOCATE fixed=0 files=0`（幂等） |
| `DRY=1 "$n" _tmp/fix-lineoff2/relocate2.mjs` | 0 | `RELOCATE2 fixed=0 files=0 skippedMulti=2`（无待改） |
| `"$n" app/selfcheck/check-citations.mjs` | 0 | `CITATIONS total=1442 exact=948 lineoff=186 textmismatch=0 undecided=308` |
| `"$n" _tmp/fix-lineoff2/classify2.mjs` | 0 | 分类表合计 186（见上） |
| `"$n" _tmp/fix-lineoff2/emit2.mjs` | 0 | `EMIT2 residual=186 → app/reports/fix-lineoff2-residual.md` |

- 开工基线：`total=1426 exact=934 lineoff=188`（本次首跑 v1 前）→ 收工：`total=1442 exact=948 lineoff=186`。**lineoff 187→186**（净降 1）。
- 指纹（sha256[0:16]）：`relocate2.mjs`=`a320ed932e79ba9e`；`classify2.mjs`=`762b98b0ebeac150`；`emit2.mjs`=`397d141656124bc5`；
  `check-citations.mjs`=`adf51cac070e2f3e`（未改）；`fix-lineoff2-residual.md`=`58aef2e9abe25add`；`citation-audit.md`=`974ef8f704073cbc`。

## 四 · 未决项（不主张「无影响」）

1. **计数是快照，且被并行写单推高**：本单执行期间 total 由 1426 涨到 1442、exact 由 934 涨到 948，
   有一次 v1 pass 一次性报出 `fixed=39 files=22`（并行单新引入的漂移）。故 `lineoff=186` 只在本次复跑时刻成立；
   净降 1 说明**降幅被并行新增漂移抵消**，本单不据此断言归零进度。
2. **v1 与 v2 会互相覆盖同一文件的引用**：两器均改共享 md（v1 扫描 app/reports/**、team/**，未限制写域）。
   本单写域为 app/reports/**、team/**、_tmp/**；`relocate2.mjs` 亦按 v1 同域跑，以便「能定位的改到定位」。
   若要求严格限域，请明示——v2 可加路径白名单参数。
3. **A2 剩 2 条**（`触发｜产物`、`取最后一对`）：归一后各 <6 字，低于比对门槛。本单**不**据短串改行号（免放宽判据）；建议人工核或补长引文。
4. **C 剩 16 条**：所标行多数已在命中集内（14/16），改行号不改变判定；2 条所标行不在命中集（`已登记（缺口，挂起）`→ `team/INDEX.md` L257/258）属多行同题，无法唯一。
5. **列因表可重生成**：`emit2.mjs` 读 `citation-audit.md`＋`classify2.out`；审计报告每次重跑重写，故列因表内容随快照变化，指纹只在本次成立。
