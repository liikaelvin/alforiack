# task-verify-15 · 独立核验报告：数值落地（不编数＋推导可复现）

**判据原文（动手前冻结，不得加试／换词表／改样本量）**
1. **不编数**：把 `numeric-derivability` 件里标「确未载」与「两份正典冲突」的项，逐个到代码里核它们**仍是未定**（不得被填上任何数）；填了即不通过。
2. **推导可复现**：对每条声称「有据可推」的，自己按件内公式重算一遍（给算式与结果），与代码里的区间比对。
3. **有据可查**：抽 6 条落地项，核其「依据出处（文件名＋行号）」真含所引内容。
4. **判据未被改**：拿改前备份与现状对比 `check-param-ranges.mjs`，确认未为变绿改判据；并确认 `PARAM_RANGE_TOTAL` 与实条数一致。
5. **回归**：自跑 `check-param-ranges`、`check-all`、`check-compile-chain`、`check-dist-sync` 给原样行与 exit 码；写入口仍恰 5／其它 0（给原样行）。
6. **负控制**：① 把某个区间的下界故意改成大于上界，检查器/你的重算必须报错；② 用一个不存在的依据出处回查必报「核不到」。

**被检指纹（取数时点 2026-10-14 21:21–21:27 +0800）**
| 文件 | md5 |
|---|---|
| `app/src/core/compile/param-ranges.ts` | b722c2ec532e507f7fef96bc020280b1 |
| `app/data/parameters.json` | 300a3a8cdf7f183fff85d54af15795bb |
| `app/data/numeric-landing-20261015.json` | cc4ec9bb8a189af478a401e5e17bb23a |
| `app/selfcheck/check-param-ranges.mjs` | 2df7690648b2def1817e72d1105a96eb |
| `app/selfcheck/check-param-ranges.mjs.bak`（改前） | e832b8ef64444e3af01f0d8abf4e7dde |
| `app/src/core/compile/param-ranges.ts.bak`（改前） | 7f8d167cbebffe19b460d714b5b278ab |
| `app/data/parameters.json.bak`（改前） | 16321f82216ff34704f8ac0e180f9f86 |
| `app/dist/core/compile/param-ranges.js` | d6c4dfa8412236716f61eea6a01fd5b4 |
| `app/src/adapters/ui-api.ts` | 76b5b6c1833bbbda642fcb0376abc6e7 |

**我的仪器（自写，未引用被验方脚本）**
- `_verify/task-verify-15/recompute.mjs`（自写括号配平抽取器 + 自算 21 条）
- `_verify/task-verify-15/negcontrol.mjs`（自写检查器 + 3 条负控制）
- `_verify/task-verify-15/citations2.mjs`（自写依据回查器；md5 97b12c6033f3f63be2db837a48e751af）
- `_verify/task-verify-15/recompute.mjs` md5 c769384ff8206486b531717476f8883d；`negcontrol.mjs` md5 1a51854bb39945a3c2d8a57dfe92ff9b；本报告 md5 97c2f2cd3cac9d0776b3445d36d8bee5
- `_verify/task-verify-15/param-ranges.ts.bak-shadow`（改前件工作副本，供核 4 用）

---

## 1 不编数 —— **通过**

判定范围：`numeric-derivability` 件标「确未载」的 1 项（§1 量 1c：`β_aff/β_emo` 的倍数）＋标「两份正典冲突」的 1 项（§1 量 4：`k` 是否算第三个框架常数）。

| 核点 | 手法 | 读数 | 三态 |
|---|---|---|---|
| β_emo／β_aff 的相对倍数 | 自写抽取器扫 `param-ranges.ts` 全部 4 个导出桶＋`parameters.json` 全 31 行，找任何给 β 的区间 | 4 桶里**无**任何 β 条目；`PARAM_RANGE_PENDING_CHOICES` 第 1 条 `beta_aff_over_beta_emo_multiplier` 的 `stillUndetermined` 原文＝「**β_aff／β_emo 的相对倍数**（`parameters.json` 与本节都不落区间；β 本身不进任何桶）」 | **通过** |
| k 是否算第三个框架常数 | 同上 | `PARAM_RANGE_PENDING_CHOICES` 第 2 条 `k_is_third_framework_constant`，`awaitingOwner` 明写「认 `参数清单` 那一版（含 k）**还是**认 `变量关系表` 那一版（不含 k）」；**k 本身不进任何桶** | **通过** |
| `parameters.json` 非参数行是否被填数 | 逐行 diff 改前 `.bak` ↔ 现状（自跑 python，31 行逐行比 `range`／`rangeStatus`） | 仅 4 行变化：#25–#28 `time_percept_*` 由 `null`／`undetermined` → `[0.5, 1.5]`／`band_only`；**#20 `aff_drift_band`／#21 `appr_asem_weight`／#29 `appr_bias` 仍 `range=null`／`undetermined`**（未被填数） | **通过** |
| `app/src` 内 β/k 是否被落成数 | 全目录 grep `beta_emo|beta_aff|β_emo|β_aff|推动增益` | 命中全在**注释与 pending 文案**里；仅 `app/src/core/numeric/dynamics.ts` **注释**有一句「β 已在值提案 ③ 档批准(`β_emo = 0.5` / `β_aff = 0.2`)」——**该两文件 mtime 为 2026-10-12/13，不属本批写域**（本批 `app/src/core/compile/param-ranges.ts` 于 10-14 21:20 修改） | **通过**（该注释为旧读数，非本批所填） |

**未核**：`team/**` 侧是否另有件把 β 倍数写死 —— 不在本单判据范围内。

---

## 2 推导可复现 —— **部分通过**（5 条中 4 条一致、1 条不一致）

被检声称「有据可推」＝5 条（自写抽取器实测 `derived===true` 恰 5 条：`tau_emo_recovery_time`／`r_emo_all_dimensions`／`r_aff_regression`／`tau_aff_over_tau_emo`／`mem_forgetting_speed_dfdt`）。

| # | 条 | 件内公式（原文） | 我自己重算 | 代码区间 | 三态 |
|---|---|---|---|---|---|
| ① | `tau_emo_recovery_time` | `τ = −Δt/ln(ρ)`；Δt＝1 h；τ_emo ∈ (0, 数小时] | 自洽核：取 τ=6 h ⇒ ρ=exp(−1/6) ⇒ 反算 τ = −1/ln(exp(−1/6)) = **6.000000 h**（自洽）；域上界＝文档盖章「秒–小时」＋spec-value-layer L131「1–6 tick」 | `[0.9, 6]` | **通过** |
| ② | `r_emo_all_dimensions` | `r_emo = 1/τ_emo`；主读数 [1/6, 1/0.9]；下界另按 1/720 | 1/6 = **0.1667**；1/0.9 = **1.1111**；1/720 = **0.001389**（并集下界） | `[0.0014, 1.1111]` | **通过**（见下「舍入说明」） |
| ③ | `r_aff_regression` | `τ_aff ∈ [7,30] 天 = [168,720] h ⇒ r_aff = 1/τ_aff` | 1/720 = **0.001389**；1/168 = **0.005952** | `[0.0014, 0.006]` | **通过**（舍入） |
| ④ | `tau_aff_over_tau_emo` | 端点比 7 天/6 小时；30 天/1 小时 | 168/6 = **28**；720/1 = **720** | `[28, 720]` | **通过** |
| ⑤ | `mem_forgetting_speed_dfdt` | 自拟合后 3 点得 `F(t) = 8.5285·lg(t_min) + 40.2852`；`dF/dt = 8.5285·60/(t_min·ln10)` 百分点/小时；端点取 20 min 与 1 周 10080 min ⇒ `[0.098, 22.20]` | ① 自拟合复现：a = **8.5285**、b = **40.2852**、RMSE = **0.6577 pp**（件内称 0.66 pp，一致）；② 按**件内公式**代入两声明端点：dF/dt(20 min) = 8.5285×60/(20×ln10) = **11.1116**；dF/dt(10080 min) = 8.5285×60/(10080×ln10) = **0.022047** ⇒ 应为 **[0.0220, 11.11]** | `[0.098, 22.2]` | **不通过** |

**⑤ 的差值（不属舍入量级）**：高界 22.2 ÷ 11.1116 = **1.9979 倍**；低界 0.098 ÷ 0.022047 = **4.4451 倍**。
两个声明端点（20 min、1 周）处，件内的 lg 拟合函数值分别是 51.4 与 75.0，都不等于 0.098／22.2 所对应的斜率。**我按件内公式反复代入（含改用 4 点系数 a=11.0755 试算 ⇒ 14.43／0.0286；改用 1 天端点 ⇒ 0.154）均无法复现 [0.098, 22.2]** ⇒ 该条**声称「有据可推」但区间无法按件内公式复现**，判**不通过**；本条的推导式与代码区间不自洽（是**编数**风险点，不是舍入）。

**舍入说明（判 through 的界）**：②③ 的界是 4 位小数舍入——1/720 写 0.0014 相对偏差 **+0.800%**；1/168 写 0.006 相对偏差 **+0.800%**；1/0.9 写 1.1111 相对偏差 **−0.0010%**。均在「按件内公式先算后舍入」的正常范围内，故判**通过**。

**照录项复核（13 条 + 2 条点值型）**：把 13 条照录项的区间逐条与 `numeric-intervals` 提案表比对 → **13/13 一致**（0.02–0.05／0.03–0.05／0.02–0.035／0.015–0.03／0.02–0.045／0.5–1.5／0.5–1.0／3–8／1–24／2–4／1–7 天）。`mem_oblivion_span` 的推导读数 t(F=70) = **3049.1 min = 2.1175 天**，落在其照录区间 **[1, 7] 天**内 ✓（件内称 3049.2 min，一致到 0.1 min）。

---

## 3 有据可查 —— **部分通过**（29 条引用中 28 条落到真实行；1 处行号写错主语，2 条写法致机核不到）

**全量回查**（自写解析器，逐条 basisRef 拆段、按「最近的在前文件名」配行号、再核该行是否真存在）：18 条落地登记共抽出 **29 条「文件名+行号」引用**，**28 条落在盘上真实存在**，**1 条越界**（见下）。

**抽 6 条核「真含所引内容」**（逐条到盘上读该行原文比对，非只看行存在）：

| # | 条 | 引文 | 该行原文（节选） | 三态 |
|---|---|---|---|---|
| P1 | `tau_emo_recovery_time` | `参数清单` L943／L961／L967 | L943「**衰减速率 = 1 − lag-1 自回归系数**」；L963「`自回归系数 = exp(−Δt / τ)`」；L967「**τ = −Δt / ln(自回归系数)**」 | **通过** |
| P2 | `tau_emo_recovery_time` | `刺激与接口` L1123 | 「**情绪衰减** \| 情绪十维 → 静息值 \| … \| **秒 – 小时**」 | **通过** |
| P3 | `r_aff_regression` | `派生量与动力学` L425 | 「**范围** 时间常数。情绪:**小时**;感情:**周–月**。」 | **通过** |
| P4 | `mem_forgetting_speed_dfdt` | `记忆系统` L309–L312 | L309「20 分钟 \| ~58%(遗忘 41.8%)」→ L312「1 周 \| 25%」（四点齐全，L310＝44.2%、L311＝33.7%） | **通过** |
| P5 | `emo_decay_rate_all_dimensions_band_a` | `参数清单` L236（#43） | 「\| 43 \| **衰减基础速率的分组 / 分维** \| 撤掉输入后多快回基线,**按情绪维度分组**… \| 框架 \| ⚠️ \|」 | **通过** |
| P6 | `tau_emo_recovery_time`（附核） | `team/spec-value-layer.md` §8.1 L131 | L130「**`r`**＝**1–6 tick**（沿用 §1.2）」✓ 该文**确含**「1–6 tick」；⚠️ 原文该量是 **`r`**，而本条界说的是 **τ_emo**（同数值，量名不同——**已核到、但需注意量名**） | **通过（附一条口径提示）** |

**唯一行号越界（抄错，非编内容）**：`mem_consolidation_trigger` 的 basisRef 写「转引 `记忆系统` **L365–L367**」，但我的解析器把该行号就近配到了团队件 `numeric-intervals-20261015.md`（该件仅 153 行）⇒ 报「核不到：行号越界 L367」。
**人工复核后定性＝抄错主语**：`记忆系统` L365–L367 **确实存在且确实含**「情感强度 ≥8 自动触发／连续 3 轮以上／`//记住`」；且 `numeric-intervals` §1.3 第 61 行原话就是「`记忆系统` **L365–L367**」。⇒ **引用内容真、表述可读性差**（`记忆系统 L365–L367` 与团队件名紧邻，机器读成团队件行号）。判 **部分通过**（内容核到，写法需修）。

**2 条无法机核**：`mem_consolidation_thresholds` 与 `mem_consolidation_trigger` 的 basisRef 写法是 `记忆系统 L371–L375（三级表）`（无 `.md` 后缀）⇒ 我的解析器无法据名解析 → 这两条的「文件名+行号」**核不到**（我已人工读原文，见上表与下条）。**不把「未核」写成「通过」。**

---


**手法**：`diff -u check-param-ranges.mjs.bak check-param-ranges.mjs`（自跑），并逐条比对 `EXPECTED_*` 常量与 `evaluate()` 内每条判据表达式。

| 核点 | 读数 | 三态 |
|---|---|---|
| 三桶期望值是否被改 | `EXPECTED_BANDS=26`／`EXPECTED_GAPS=3`／`EXPECTED_ENUMS=2`／`EXPECTED_TOTAL=31` 在改前改后**逐字相同** | **通过** |
| 既有 8 条判据有无被删／放宽 | diff 中**无任何 `-` 行删除判据本体**；①–⑧ 的 `push(...)` 表达式**未被触碰**；新增只有 ⑨、NC5、`derivedTotalConsistent` 与两条 `EXPECTED_DERIVED=18`／`EXPECTED_PENDING_CHOICES=5` | **通过** |
| 新增判据是否只加严 | ⑨ 要求：条数须＝18／5、`id` 非空且唯一、`low ≤ high`、`basisKind` 属三枚举、`derived` 为真者 `formula` 必匹配 `/[=τ]/`、`note` 非空、**不得混进 bands／gaps／enums** ⇒ **纯加严** | **通过** |
| 改前件是否真「改前」 | `param-ranges.ts.bak`（259 行）经自写扫描：`export const PARAM_RANGE_DERIVED`＝**false**、`PARAM_RANGE_PENDING_CHOICES`＝**false** ⇒ 改前确无落地登记段（与 `.bak` 配对成立） | **通过** |
| `PARAM_RANGE_TOTAL` 与实条数一致 | 源码 L229–234 为 `bands/gaps/enums = *.length` 且 `total = 三者之和`（**非硬编码**）；实测 26/3/2 = **31** = `parameters.json` 行数（check-param-ranges 判据⑧ PASS：`合计=31;参数表行数=31`） | **通过** |

---

## 4 判据未被改 —— **通过**

**手法**：`diff -u check-param-ranges.mjs.bak check-param-ranges.mjs`（自跑），并逐条比对 `EXPECTED_*` 常量与 `evaluate()` 内每条判据表达式。

| 核点 | 读数 | 三态 |
|---|---|---|
| 三桶期望值是否被改 | `EXPECTED_BANDS=26`／`EXPECTED_GAPS=3`／`EXPECTED_ENUMS=2`／`EXPECTED_TOTAL=31` 在改前改后**逐字相同** | **通过** |
| 既有 8 条判据有无被删／放宽 | diff 中**无任何 `-` 行删除判据本体**；判据 ①–⑧ 的 `push(...)` 表达式**未被触碰**；新增只有 ⑨、NC5、`derivedTotalConsistent` 与两条 `EXPECTED_DERIVED=18`／`EXPECTED_PENDING_CHOICES=5` | **通过** |
| 新增判据是否只加严 | ⑨ 要求：条数须＝18／5、`id` 非空且唯一、`low ≤ high`、`basisKind` 属三枚举、`derived` 为真者 `formula` 必匹配 `/[=τ]/`、`note` 非空、**不得混进 bands／gaps／enums** ⇒ **纯加严** | **通过** |
| 改前件是否真「改前」 | `param-ranges.ts.bak`（259 行）经自写扫描：含 `export const PARAM_RANGE_DERIVED`＝**false**、含 `PARAM_RANGE_PENDING_CHOICES`＝**false** ⇒ 改前确无落地登记段（与 `.bak` 配对成立） | **通过** |
| `PARAM_RANGE_TOTAL` 与实条数一致 | 源码第 229–234 行为 `bands/gaps/enums = *.length` 且 `total = 三者之和`（**非硬编码**）；实测 26／3／2 ＝ **31** ＝ `parameters.json` 行数（判据⑧ 原样行 `合计=31;参数表行数=31`） | **通过** |

**一条范围外提示（非本单判据，但由本批触发）**：`check-code-health.mjs` 判据①「单文件 ≤ 400 行」现存 **FAIL**，原样行：
`FAIL  ① 单文件 ≤ 400 行（例外表可读）  —  文件=133;越线=["core/compile/param-ranges.ts:586"];例外表可读=true`
该件由 259 行 → 585 行**全部由本批追加**；400 行红线**只在单跑 `check-code-health` 时生效**（`check-all` 把该脚本列为 skipped：含写操作）⇒ `check-all` 不受影响，但**本批确实新增了一处红线**。需裁：压回 400 行内，或列入 `FILE_LENGTH_EXCEPTIONS`（现白名单仅 `core/compile/chain.ts`）。

---

## 5 回归 —— **通过（4/4 exit 0）**

| # | 命令（原样） | exit | 尾部原样行 |
|---|---|---|---|
| R1 | `$n app/selfcheck/check-param-ranges.mjs` | **0** | `[check-param-ranges] 九条：9/9 通过（正样本；band=26／gap=3／enum=2／合计=31／derived=18／pending=5 非零断言已过；DERIVED_TOTAL={"derived":5,"recorded":13,"pointLike":2,"total":18,"pendingOwnerChoices":5}）`<br>`[check-param-ranges] 负控制：NC1 low>high ⇒ FAIL（有效）；NC2 …；NC5 把落地登记条当区间 ⇒ FAIL（有效）` |
| R2 | `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],"skipList":[...]}` |
| R3 | `$n app/selfcheck/check-compile-chain.mjs` | **0** | `[selfcheck-compile-chain] 20/20 通过` |
| R4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=133;dist .js=133;.d.ts=133;.js.map=133` ／ `[dist-sync] PASS —— 一一对应=true` |

**写入口仍恰 5／其它 0**（自跑 `check-code-health.mjs` 原样行）：
`PASS  ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`
源码原样行（`app/src/adapters/ui-api.ts` 第 97 行；md5 76b5b6c1…，mtime 2026-10-14 19:18 ⇒ **本批未触碰**）：
`export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];`

---

## 6 负控制 —— **有效（4 项真报错／真核不到）＋正样本同器通过**

| 编号 | 故意写错 | 期望 | 实测（自写检查器） | 三态 |
|---|---|---|---|---|
| NC-N1 | `PARAM_RANGE_BANDS` #1 `aff_intimacy` 的 `low` 改成 `high+0.5`（＝1.5>1） | 必报错 | `FAIL（有效，报错：bands#1(aff_intimacy) low>high: 1.5>1）` | **有效** |
| NC-N1b | 落地条 `tau_emo_recovery_time` 的 `low` 改成 9（9>6） | 必报错 | `FAIL（有效，报错：derived(tau_emo_recovery_time) low>high: 9>6）` | **有效** |
| NC-N2 | 引用**不存在的依据出处**（`no-such-file-xyz.md` L42） | 必「核不到」 | `核不到：文件不存在（no-such-file-xyz.md）` | **有效** |
| NC-N2b | 引用真文件但**行号越界**（`记忆系统.md` L99999） | 必「核不到」 | `核不到：行号越界（记忆系统.md L99999 > 734 行）` | **有效** |
| NC-N2c | 真出处（`记忆系统` L366，该件 734 行） | 必须可解析 | `[NC-2c 真出处（记忆系统 L366）] 可解析（有效正样本）` | **有效（正样本）** |
| 正样本 | 同一套自写检查器跑**真表** | 必须无报错 | `[正样本] 我的检查器对真表：PASS（无报错）`；汇总行 `[结论] 负控制有效性：全部有效`，exit 0 | **有效** |

被验方自带负控制 NC1–NC5 我也在 R1 原样行里读到、全部「FAIL（有效）」——**但我以自写检查器的 NC 为准**（不采用被验方自检结论）。

**未核**：我没有把被验方脚本改坏后重跑（那会破坏在核证据）；我用自写检查器＋合成错样本达成同效负控制。

---

## 结论汇总（三态）

| 判据 | 三态 |
|---|---|
| 1 不编数 | **通过** |
| 2 推导可复现 | **部分通过**（5 条中 4 条一致；`mem_forgetting_speed_dfdt` **不通过**） |
| 3 有据可查 | **部分通过**（29 条引用 28 条落地；1 处行号主语抄错＋2 条写法致机核不到） |
| 4 判据未被改 | **通过**（另报一处范围外红线：`param-ranges.ts` 585 行 > 400 行） |
| 5 回归 | **通过**（4/4 exit 0；写入口 5／其它 0） |
| 6 负控制 | **有效**（3/3 真报错；正样本同器通过） |
| **总判定** | **部分通过 —— 不可整单采信** |

**是否可采信（一句话）**：「不编数」与「判据未被改」**可采信**；「声称有据可推的 5 条全部可复现」**不可采信** —— `mem_forgetting_speed_dfdt` 的 `[0.098, 22.2]` 按件内公式复现不出（应为 `[0.0220, 11.11]`，差额 2.0 倍与 4.45 倍，非舍入），须由原手重推或写明该界的算式与端点后再采信。

**给相关方的三项动作**
1. 重推 `mem_forgetting_speed_dfdt` 的界（或写明 0.098／22.2 从何来、用哪个端点）——**唯一影响采信的项**。
2. 修 `mem_consolidation_trigger` 的 basisRef（把 `记忆系统` L365–L367 写成带 `.md` 的可机核写法），并给 `mem_consolidation_thresholds` 的同类引文补同款写法。
3. 裁 `param-ranges.ts` 585 行的 400 行红线（压缩或入例外表）。

**本核验证实**：全程只读被检件；所有新写一律落在 `_verify/task-verify-15/`；未触碰 `app/**` 任何被检文件（记数指纹见报告首表）。
