# 数据对账扫描器 —— 独立核验（datum-verify）

> verifier 另写仪器所得；不采用被验方自检结论，被验文件一字未改（扫描器 sha256 与 handoff 一致可证）。
> 判据（动手前冻结，原文照录，未加试／未换词表／未改样本量）：
> 1. 负控制：自造 3 处人造冲突（改值／改名／删依据）⇒ 必须被扫出。2. 手核：任选 5 个数据名人工查一遍，与扫描结果对账。3. 结论：漏报率／误报各几处。

## 1. 被验件指纹（核验时点）

| 文件 | 行数 | sha256 | 与 handoff 比 |
|---|---|---|---|
| `app/selfcheck/check-datum-consistency.mjs` | 167 | `ea8c744368554c3e97a3fd64a7c44c360967f0cdd65b1109a63bd37a38126cd1` | **一致** |
| `app/reports/datum-consistency-scan.md` | 657 | `f891f117c0c93909d76d16236beac914cf354203b602cb156d00ea1d6791e34f` | handoff 报 `c3373bd3fca3…`；**不一致**（见 §5 第 1 条） |

复现核对（推读 vs 实跑分开）：扫描器实跑输出 `names 150 = 参数清单编号 86 ＋ 变量定义名 41 ＋ approved-values id 23`、`conflicts 27`、`onlyOnce 2`、`noValue 118`、`spread 3` —— 与报告 §0 一致；但实跑为 `files 1431／lines 196337`，报告与 handoff 均写 `1430／196305`（本批多单并行写盘）。

## 2. 负控制（3 处人造冲突）

试验台＝缩微根 `_tmp/datum-verify/fx2-*`（7 个源文件副本；`_tmp` 在被扫器的 SKIP 名单内，故不得拿真工作区当试验台）。基线（不注）＝`conflicts 5`，四案同基线、点对点可比。

| # | 类型 | 注入（注入物原句） | 扫出？ | 证据（扫器输出原文） |
|---|---|---|---|---|
| 1 | 改值 | registry `"value": { "base": 0.777, "min": 0.35 }` | **否** | 冲突清单仍 `impact.theta｜2｜0.6×1｜0.9×1`；明细仍 `derivation.md:43 = 0.6`；`0.777` 只出现在 §0.1 在册值表 `L26` |
| 2 | 改名 | `（`impact.cap_cX`=0.777）` | **否** | 报告内 `cap_cX` 命中 **0** 次（grep -c）；`impact.cap_c` 仍判「仅一处·值 1」 |
| 3 | 删依据 | 删 `× `派生量与动力学.md:643``（只删依据、不动取值） | **否** | 报告内「依据已删」命中 **0** 次；与基线报告 `diff` 只差第 7 行的试验根路径，其余全同 ⇒ 删除零痕迹 |

**负控制结论：3/3 未被扫出** ⇒ 按判据，该扫描器对本节三类扰动**不成立**。（另注：§4「真冲突」里 `qa-time-verify.md:21 仍按改前行号引原值（β_emo 0.5）」这一条我手核**成立**，见 §3 第 1 条——即它抓得住的是历史残留冲突，不是新注入的扰动。）

## 3. 手核 5 名（人查 vs 扫描器）

在册值＝我直接读 `app/data/approved-values-stage3.json`：`impact.theta id@L113 value@L120 {base:0.6,min:0.35}`｜`aff.drift_coefficient id@L41 value@L48 0.03`｜`inertia.beta_emo id@L269 value@L276 0.2`｜`inertia.beta_aff id@L287 value@L294 0.5`｜`impact.cap_c id@L125 value@L132 1.0`。

| # | 数据名 | 人查（原句所在行） | 扫描器判 | 对账 |
|---|---|---|---|---|
| 1 | `inertia.beta_emo` | 在册 0.2；`design-diff-emotion.md:20`、`source-vs-descendants.md:24`、`qa-time-verify.md:21` 均写 `0.5`（引旧行号 L267/L279） | 冲突（0.2｜0.5，位点 18） | **命中（真）**，两侧引文与行号属实 |
| 2 | `inertia.beta_aff` | 在册 0.5；`source-vs-descendants.md:24` 写 `0.2`——**仅此一处** | 冲突（0.5×2｜0.2，位点 16） | **误报**：另两处「0.5」是拿隔壁 β_emo 的数（`design-diff-emotion.md:20` 的 β_aff 实为 0.2） |
| 3 | `impact.theta` | `derivation.md:43` 原句 `θ`＝**0.9**；`:55` 也写 0.9 | 冲突（0.6×1｜0.9×1）；且**把 `:43` 读成 0.6** | **命中（真）但归因错**：冲突两值实为 0.9 vs registry 0.6；`:43` 被读成 0.6 系误取括注 `base:0.6` |
| 4 | `aff.drift_coefficient` | 在册 0.03；`design-code-params-b.md:28` 引 `0.03`；`design-diff-emotion.md:22` 括注 `（0.03）` | 冲突（0.03×1｜1×1），★分散 | **误报**：`1` 实为 `dynamics.ts:63–79` 的行号残渣（同文件 `design-diff-emotion.md:22` 实值 0.03） |
| 5 | `impact.cap_c` | 在册 1.0；`derivation.md:44` 原句 `（`impact.cap_c`=1.0）` | 仅一处（`derivation.md:44 = 1`），无冲突 | **命中（真）**，无冲突判对 |

## 4. 结论：漏报率／误报

**漏报（负控制 3 处注入，0 处被扫出 ⇒ 3/3 漏）：**
1. 改值 —— registry 里改在册值完全不可见：值行不含名（名@L113／值@L120），扫器 §0.1 表另按 id 取 `"value"`，**提取路径与冲突判定不共享**，故「在册值」这一基准侧永不参与冲突比对（报告 §3「未找到值 118 个」同源，handoff 自陈的局限）。
2. 改名 —— 新名不命中：`impact.cap_cX` / `impact.thetaX` 在报告里 0 命中；旧名在同行仍被命中并把新数的值记到旧名头上（`thetaX` 实验里 `impact.theta` 取值数由 2 涨到 4）。
3. 删依据 —— 无痕可扫（`L643` 类行号引用被 `stripRefs` 先剔），删依据结构性不可见。

**误报（27 个冲突里我手核出的 2 处）：**
1. `aff.drift_coefficient` ★分散(`0.03×1｜1×1`) —— `1` 是行号 `:63–79`／`:77` 残渣，真实取值两处皆 0.03，无冲突。
2. `inertia.beta_aff`（`0.5×2｜0.2`）—— 右侧 0.5 两处系隔壁 β_emo 的值被记到 β_aff 名下，真冲突只有一处（`source-vs-descendants.md:24`）。

**误报率：2/27 ≈ 7%。** 漏报率只能按注入样本计：3 处注入 3 处漏（100%），但样本量＝3（判据原文要求的就是 3 处），不外推。
**误报根因**：`numIn` 在表格单元内先 `stripRefs` 剔行号、再取「第一个数」，于是右邻单元的括注/行号残渣会被算作本名取值；`design-diff-emotion.md:20` 一行两列（β_emo=0.5、β_aff=0.2）是稳定复现点。

## 5. 待所有者审（本单只报告不核销）

1. **`app/reports/datum-consistency-scan.md` 当前指纹 ≠ handoff**（`f891f117…` vs `c3373bd3…`）。核验中我为调试 import 了扫描器，其**顶层无 main guard**（第 92–167 行在 import 时即执行并按绝对路径覆写报告），故该文件被重扫过两次；`_tmp` 内注入件最终已不参与（`_tmp` 在 SKIP 内），数字与报告 §0 自洽。**建议**：扫描器等价重跑一次以定为交付指纹，并考虑加 `import.meta.main` 守卫。
2. `impact.theta` 在 `derivation.md:43` 的**归因错但结论对**：报告 §4 只说「两套口径并存」，未说它把 0.9 读成 0.6；若要下游按报告引用取值，此坑会误导。
3. 报告 §4 的 `inertia.beta_aff` 侧引文把 `design-diff-emotion.md:20`、`qa-time-verify.md:21` 记为「引原值 0.2」，与我手核（该两行 β_aff 确为 0.2，但扫器记为 0.5）不一致 —— 需所有者定以哪侧为准。

## 6. 仪器与可重跑（均在写域内）

- `_tmp/datum-verify/build-fixture.sh` 建缩微根；`_tmp/datum-verify/neg-control2.sh` 四案负控制（基线＋改值＋改名＋删依据）。
- `_tmp/datum-verify/verify-instrument.mjs` 自写仪器（不调用被验函数，精确名匹配＋行内取值）；`_tmp/datum-verify/cmp-extract.mjs` 对比仪器（用被验抽取函数核我的读数，阳性对照）。
- 跑法：`$n _tmp/datum-verify/verify-instrument.mjs <根> "名1,名2"`；`bash _tmp/datum-verify/neg-control2.sh`。
