# 核验：奖杯细则可测性＋距离件＋3 处修复（`trophy-verify`）

**判据（开工前冻结，逐字引任务简报，不加试/不换词表/不改样本量）**：①「核 DoD **可测性**（不可测的逐条列出）」②「核距离件**有无夸大**（抽 ≥6 条回查证据）」③「核 `fix-po3` 三处**真改到位**（尤其 PO-19 封顶公式与 check-po21 是否进总闸）」④「引用逐字：跑 `check-citations.mjs`；负控制 ≥2」⑤ 答复只三行。
**身份**：核验方；另写仪器、不收被验方脚本；**推读／实跑分列**。**读数时点** 2026-10-16 18:41–18:46（并发写者在改盘，读数即快照）。

## 0 · 被检件指纹（本核验当场实读 `sha256sum`，读数与指纹同时引用）
`trophy-definition.md` 15427 B／112 行 `0f9c9605dde1a9cb`｜`trophy-distance.md` 9499 B／63 行 `6de725b04608c85b`｜`fix-po-defects.md` 9887 B／111 行 `8cf56bc19edd5fb9`｜`forgetting.ts` 130 行 `7d486d6cfd7cc208`｜`mem-approved.ts` 203 行 `30b850cc2d8d5dce`｜`check-po21.mjs` 96 行 `9a4482753f98ab72`｜`check-all.mjs` 117 行 `7ce80e1fa09d9501`｜`approved-values-memory.json` `9e433fa0309daa00`。⇒ 三件自陈指纹**逐字相符**（未复用其脚本即对上）。

## 1 · 仪器（全部另写，存 `_tmp/trophy-verify/`）
- `vcheck.mjs`：自带独立算式复算 PO-19／PO-20；总闸 skip 正则**从 `check-all.mjs` 现文本抽**后自测。读数 `断言=22 负控制=8 failed=0`，EXIT=0。
- `check-citations-tv.mjs`：`check-citations.mjs` 的**仅改 OUT 一处**副本（`diff` 只 1 处改动＝第 10 行，输出 2 行；副本 16793 B／原 16779 B）⇒ 审计产物落本单写域，不越写域。`citlab/**`＝引用审计负控制实验台。
- 引用逐字复核（本件引用，实跑）：`app/src/core/numeric/forgetting.ts` 第 36 行「export const DEFAULT_CAP_SCOPE: CapScope = 'decrement';」；同件 第 122 行「const scope: CapScope = inputs.capScope ?? DEFAULT_CAP_SCOPE;」；`记忆系统.md` 第 215 行「| **遗忘度** | 0–100,随时间上升 |」；`app/reports/chain-5-merge.md` 第 25 行「**⇒ 能一路算到底的链＝0 条。**」；`app/reports/init-db-recon.md` 第 67 行「29 项一个数都没有」；`墓碑.md` 第 94 行「**存量是完整的,权限是零。**」；`app/src/core/memory/library.ts` 第 225 行「本条不接线」；`app/selfcheck/check-all.mjs` 第 67 行「含写操作（总闸不改盘）」。

## 2 · DoD 可测性（判据＝「怎么测」栏能否给出可跑或可观察的通过判据）
**可测 20 条**（23 − 3 不可测）：E1 E2 E3 E5 E6 C1 C2 C3 N1 N2 N3 N4 N5 G1 G2 G3 G4 R1 R2 R3。
| # | 不可测（逐条列出，理由照原文） |
|---|---|
| E4 | 怎么测＝「**待补**：端到端机检」⇒ 仪器不存在；判据「**她还记得**」无阈值（记忆分到几算记得、日记核到什么算对，均未给） |
| C4 | 怎么测＝「本件 §1 词表说明 ＋ 引用审计」⇒ **被检对象自己**充当证据（自证）；「不冲突／同指、不另立设定」无任何可判定条件，引用审计只验行级引文 |
| R4 | 怎么测＝「**人核**」⇒ 未给验收标准（核到什么算过）；四件材料自陈「全无」⇒ 现状无可核之物 |
**可测性弱（可测但仅剩人工判读、无既有可复跑仪器）4 条**：E1／E2／C2／N3；**R2 本次未复核**——仪器 `apksigner` 本机不在 PATH ⇒ 记「无法判定」，不判错、也不写成通过。

## 3 · 距离件抽检（实抽 9 条，≥6；全部实跑回查）
| # | 回查动作 | 读数 | 判 |
|---|---|---|---|
| 1 | `sed -n 25p app/reports/chain-5-merge.md` | `- **式子＋参数有值的步＝1／38＝2.6%**…**⇒ 能一路算到底的链＝0 条。**` | 逐字 ✓ |
| 2 | `sed -n 67p app/reports/init-db-recon.md` | 含 `**S4** **每类 29 项默认值表——「29 项一个数都没有」**` | 逐字 ✓ |
| 3 | `sed -n 60,61p app/reports/spec-init-27values.md` | 必须所有者 6／不可分 2，逐字相符 | 逐字 ✓ |
| 4 | `sed -n 94p 墓碑.md` | `**存量是完整的,权限是零。**` | 逐字 ✓ |
| 5 | `sed -n 32p app/reports/coverage-progress.md` | `**仍未见 M ＝ 175**（211 − 36…）` | 逐字 ✓ |
| 6 | `grep -n 'initialActivation: 1,' app/src/cli/*.ts` | 恰 **4** 处：`debug-page:110`／`mobile-client-smoke:78`／`stage107:90`／`ui-shell:112` | 逐字 ✓ |
| 7 | `vcheck.mjs` C 段 | `check-all --filter po21` ⇒ `total 104 passed 1 failed 0 skipped 103`、`po21_in_skipList=false` | ✓ |
| 8 | 跑 `check-time-contract`／`check-ascension`／`check-invariants-safety` | `5/5 衰减量=0.229740`／`判据 9 条，失败 0 条`／`负控制 G(INV-012) 报出 FAIL(有效)` | ✓ |
| 9 | 跑 `check-refusal-visible` | 实跑 `判据：8/8 通过`＋NC 3/3 ⇒ **两件报告写「3 判据」**（沿用该件头注旧声明） | **读数不符（低报 5 条）** |
**不实 1 例**：距离件「来源缺口（如实）」称 `pending-owners.md` **全库不存在**（`find` 0 命中）⇒ **假**：该件在盘 `team/pending-owners.md` 11786 B／93 行／`9e05ff366b6c99f7`，mtime **18:20**（早于其读数时点 18:39）。本核验复现其失败模式：`find . -name` ⇒ `find_exit=1`、`stdout_lines=0`、stderr `failed to read file names from file system at or below '.'` ⇒ 「0 命中」是**遍历坏了**，不是不存在（`find -L` 立得该件）。⇒ 该件据此「改引替代件」建立在错判上（23 条结论未因此改变，但登记不实）。

## 4 · fix-po3 三处真伪
① **PO-19＝真到位**（实跑＋本器独立算式）：`forgetting.ts:36` 新默认 `'decrement'`、`:122` 走 `?? DEFAULT_CAP_SCOPE`、`:123–128` 先 decrement 后 `LEGACY_CAP_SCOPE_LITERAL`；四例不传 `capScope` ⇒ 66.3／31／80／−1，**与本器自算式逐位相同**；显式 `'total'` ⇒ 60／5／20／0。NC-A1（默认退回夹总量）／NC-A2（夹取错写成 `O−cap`）**均真报红**。**未标注 1 例**：第 4 例默认读数 **−1** 越出 `记忆系统.md:215`「遗忘度｜0–100」与同件「O(t)（0–100）」的定义域，报告把它当正常读数列出、未标注。
② **PO-20＝未改到位**（原始缺陷仍在）：`compileMemoryNumerics` 已建且**真过闸**（四值＝批准件 `point` 2／1／0.5／8，区间 `[1,3]`／`[0.5,2]`／`[0,2]`／`[4,12]`；越界与 `NaN` 均指名 `undetermined`；NC-B1～B4 真报红），但**产品调用方＝0**：`grep -rn compileMemoryNumerics app/src` 仅声明（`mem-approved.ts:183`）＋`index.ts:117` re-export；四个 CLI 件仍写死字面。⇒ 缺陷②「区间闸未接线、库里两套数并存」**未消除**；报告 §2 ⚠／§6-1 **如实申报**，故非瞒报，但按「真改到位」判据＝**未到位**。
③ **check-po21 进总闸＝真到位**（实跑）：该件零写操作、零 `child_process|spawn`——本器用**从 `check-all.mjs` 抽出的原正则**自测，NC-C1／C2 合成文本均命中 ⇒ 检查有效；`--filter po21` 下 po21 计 passed；全闸 `{"total":104,"passed":86,"failed":1,"skipped":17}`、`po21_in_skipList=false`（基线 18 ⇒ **18→17**）。**附带 1 例副作用（已申报）**：全闸 exit 0 ⇒ **1**（`check-a1-rest.mjs` 2 条过时断言），报告 §5／§6-2 如实登记并附未应用修正案。

## 5 · 引用逐字 ＋ 负控制
- **实跑**（改道副本）：`CITATIONS total=1142 exact=376 lineoff=474 textmismatch=0 undecided=292`，EXIT=0；按件 `trophy-definition.md` **16/16 逐字命中**、`trophy-distance.md` **10/10** ⇒ 两件自陈可复现。
- **负控制 4 条（实验台，真报红）**：改一字引文 ⇒ **不判**「逐字命中」；行号错位 ⇒ 判「行号错位」并给出真实 L12；被引件不存在 ⇒ 「无法判定」；逐字相同 ⇒ 「逐字命中」（**正样本**，证明本器能过）。**仪器局限（如实）**：`textmismatch=0` **不等于**「无改字」——改字落进「无法判定」，该标签在本器口径下几乎不可达。
- 本件自身引用读数＝**末次审计**（在本件最后一次写入**之后**复跑，故读数与本体同快照）：见 `_tmp/trophy-verify/contract.txt`。

## 6 · 三态结论
① 报告路径＋指纹：`app/reports/trophy-verify.md`（自指指纹写入即失效 ⇒ 以 `_tmp/trophy-verify/contract.txt` 当场读数为准）。
② 核验结果：**DoD 可测性＝部分通过**（20/23 可测，3 条不可测）；**距离件＝部分通过**（9 条抽检 8 条逐字对上，另 1 条不实、1 条读数不符）；**fix-po3＝部分通过**（①③ 真到位，② 未到位）；**引用＋负控制＝通过**（实验台 4 条真报红，另 `vcheck` 8 条）。
③ 不可测 **3** 例（E4／C4／R4）｜夸大/不实 **1** 例（`pending-owners.md`「全库不存在」）｜未改 **1** 例（PO-20 接线）。（另记：读数不符 1 例、未标注域外值 1 例、已申报副作用 1 例。）
**未核（不写成通过）**：R2 的 `apksigner verify`（本机无该工具）；距离件标「承」的条目（E1／E3／R1／R2／R3 等）本核验未逐条复跑；「奖杯」对外用词语义面属待拍，不作可测性判定。
**复跑**：`"$n" _tmp/trophy-verify/vcheck.mjs`｜`"$n" _tmp/trophy-verify/check-citations-tv.mjs .`（$n＝捆绑 node，工作目录＝工作区根）。
