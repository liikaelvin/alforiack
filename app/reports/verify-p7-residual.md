# verify-p7-residual —— partial-7 残余 2 条独立复核（verify-p7r）

判据原文（动手前冻结，逐字取 `_tmp/p7-residual/criteria.md` R1a–R1d／R2a–R2b／C1–C6；未加试、未换样本、未改阈值）：**R1a** 期望真值不再取自被测名册：`time-perception-truth.ts` 存在且被 `time-perception-layers.ts` 引入；**R1b** 旧自参照写法 grep 计数＝0；**R1c** 整表同步漂移（三层同名改、引文同步改，资产未动）⇒ `timePerceptionViolations` 非空；**R1d** 真值件与资产 L544–L546／L552 整行全等；**R2a** 主表 L76 该片锚的行区间须覆盖 L544 与 L546（现 `L540~L544` ⇒ 红）；**R2b** 上界改 `L546` 后转绿。三态：通过／部分通过／不通过／无法判定。

## 一、读时指纹（sha256 前 16 位；同批读同批指纹）

| 件 | 行／B | sha16 | 备注 |
|---|---|---|---|
| `世界系统.md`（真值来源，只读） | — | `9a386f2f5b585f68` | 与验方基线同 |
| `app/reports/design-code-pending-master.md`（真件） | 136／52123 | `119d1e8a027bd169` | 与验方基线同＝未被改；mtime 13:49 |
| `app/src/core/world/time-perception-truth.ts` | 33／2370 | `78c1151d5b7d4a89` | 自报复现 |
| `app/src/core/world/time-perception-layers.ts` | 69／5170 | `20152836d94701f2` | 自报复现 |
| `app/selfcheck/check-partial-7.mjs` | 138／11934 | `2f350a39370ef7e1` | 自报复现 |
| `app/dist/core/world/time-perception-truth.js` | 11／1199 | `cadc16d2097f0cba` | 自报复现 |
| `app/dist/core/world/time-perception-layers.js` | 67／4925 | `d1a9da648968941f` | 自报复现 |
| `_tmp/verify-partial-7/dist-build/.../time-perception-layers.js` | 3419 | `84265a0a18993218` | **改前基线**（14:16 构建，验方指纹同） |
| `_tmp/p7-residual/master-copy.md` | 136／52123 | `19d84a424029c5b3` | 自报复现 |
| `_tmp/p7-residual/verify-range.mjs` | 18／1445 | `34022d56b10d19ce` | 自报复现 |
| `_tmp/p7-residual/criteria.md` | **29／3259** | **`974b8878389c14b2`** | 自报 30／3181／`2ee4d9a1` **不符**；mtime 14:22:57 |
| `app/reports/partial-7-residual.md`（被验方报告） | 62／6694 | `20ddc4abea4756ee` | — |

## 二、R1（模块侧自参照）逐条读数——我的仪器 `_tmp/verify-p7r/verify.mjs`（28/28，exit 0）

| 判据 | 实测（我另写仪器，不 import 其脚本；真值直接读资产原文） | 态 |
|---|---|---|
| R1a | dist 真值件可载入且恰 3 行；`layers.ts` 有 `from './time-perception-truth.js'`；真值件 import 数＝0（叶子，不反向依赖名册）；`violations` 比 `TIME_PERCEPTION_ASSET_ROWS[i]` | 通过 |
| R1b | 旧写法 `TIME_PERCEPTION_LAYERS.map((row) => row.layer)`：源件 0 命中、dist 0 命中；**同一正则对改前基线件命中 3** ⇒ 该检查非空转 | 通过 |
| R1c | 同一「引文整表同步漂移」样本：**旧件（基线 `84265a0a`）违例 0**＝缺陷存在；**新件违例 3 且含「整行不全等」**；三层改名漂移 5 条；触发列漂移 1 条且含「表列不符」；真表违例 0（反空跑） | 通过 |
| R1d | 真值 3 行 `quote` 与资产 L544／L545／L546 整行全等（trim）；`layer/trigger/injects` 与资产表列（我自行 split 解析）全同；`L552` 整行＋「心跳节律」同 | 通过 |

复跑：**C1** `$n app/selfcheck/check-partial-7.mjs` ⇒ `35/35 通过`、`负控制报错文本种类=10/10`、**exit 0**（log `_tmp/verify-p7r/c1-check-partial-7.log`）；**C4** `tsc -p app/tsconfig.build.json --outDir _tmp/verify-p7r/dist-build`（不动 `app/dist`）⇒ **exit 0、0 行诊断**；373 个 `.js` 与 `app/dist` 逐一比对：缺失 0／内容不一致 0；**C5** `check-dist-sync.mjs` ⇒ `PASS 一一对应=true`、exit 0；**C6** 验方仪器 `_tmp/verify-partial-7/verify.mjs` ⇒ `18/18 通过；失败=0`、exit 0；**C2** 等价断言见 R1b。

## 三、R2（主表 L76 区间）读数

- R2a：主表 L76 实为 `L540~L544︱N｜§6.3 …`，`covers=false`（上界 544＜546）⇒ **红，债真实存在**；`verify-range.mjs` 复跑 exit 1（与我判据一致）。
- 「主表一字未改」为真：sha16 `119d1e8a` 与 `verify-partial-7.md` 记的基线相同；mtime 13:49 早于本单工作（14:21）。
- R2b：抄本 L76 `L540~L546`，`covers=true`；真件 vs 抄本**仅第 76 行不同**；半补丁（上界 545）仍 `covers=false` ⇒ 判据非空转。
- 依赖属实：抄本内 check P3 字面 `L540~L544︱N｜§6.3 …` 命中 0；`verify-range` 打印 J4 字面命中 `false` ⇒ 修 R2 须主表＋P3＋J4 三处同步。

## 四、观察（不并入三态）

1. **「先判据清单再写码」无法判定（证据相反）**：`criteria.md` 现件与报告自报指纹不符；其 mtime 14:22:57 晚于 `truth.ts` 14:21:35、`layers.ts` 14:21:47、机检件 14:22:08，也晚于被验方报告 14:22:55；且文件内含「原写 9/9 为笔误」的事后更正注。
2. **「既有 P1–P8／NC1–NC9 未改未放宽」无法判定**：工作区非 git，`.pnpm-store` 内唯一副本与现件同哈希（`2f350a39`），无改前基线；35 项全绿可核，文字层未放宽核不到。
3. 其余 8 个自报指纹全部复现；报告 6694 B 复现。

## 五、三态结论

- **R1：通过**。
- **R2：不通过（未清）**——主表仍 `L540~L544`、`covers=false`；抄本转绿只证改法可行，不等于真件已改。
- **整体：部分通过** ⇒ 按核验结果记账：R1 销账，R2 落回债（主表侧，须主表＋P3＋J4 三处同步）。
