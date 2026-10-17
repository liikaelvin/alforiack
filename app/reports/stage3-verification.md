# 阶段 3 独立验收报告（verifier）

> ## ⚑ 本次验收覆盖「**阶段 3 第一轮（task-35）＋ 第二轮（task-46 及其三次补动）**」合起来的状态，**不替代任何前序验收**
>
> - **任务**：task-47 · **验收者**：verifier（未参与 `app/src` 编写）· **日期**：2026-10-12
> - **依据**：`team/spec-stage3.md`、`team/spec-stage3-appendix.md`、`team/values-proposal-stage3.md`、`team/samples/`、`team/research/methods-01.md`、`team/dev-brief.md`、`team/verify-recipes.md` + task-47 冻结十项
> - **边界**：只核**形式与约束**，**不评价数值是否合理**；读不到的资产**不判「分类不实」，只报张力**；无法判定项**直报**。
> - **写入范围**：`app/verify/**`、`app/reports/**`；**未修改 `app/src`**（`app/dist/` 由构建重写，属可再生）。
> - **冻结通知已收到**：Lead 已令 dev-core 冻结 `app/`；本报告所据版本见 §0。

## 0 · 版本快照（R-015：凡引读数必附当时 SHA-256）

| 文件 | SHA-256 | 字节 | 我实际读取/运行到 |
|---|---|---|---|
| `app/src/core/compile/chain.ts` | `372190B92D731CFE2EB1DBA0049F25E2548A903A9732B1B75DA3BF29C03E23AD` | 27131 | **实质读取（L150–234）＝此版本**（与 Lead 给的冻结版本一致 ✓）。首次 grep 时未记哈希，见 §9 备注 |
| `app/src/core/compile/index.ts` | `AEBE655E35BECE66FE1B135161B7045DB3ABD3E5AED94FEDB4E201964655EF27` | 3012 | 未逐行读；经 require 加载的方式调用 |
| `app/selfcheck/check-stage3b.mjs` | `918026291924CDE52022DEB15CA3733DA419FA74348A3735E149724A437D659E` | 25255 | **仅 grep**（不采信为证据） |
| `app/src/core/numeric/approved-config.ts` | `3EC418BFC6B26E8AC0609EF05DF21DA463D8405D6226BFC99239EB42D78A566A` | 6267 | 逐行读完 |
| `app/src/adapters/approved-values.ts` | `B1C75378F3F8BC2178572A84CB0F3453FF748F333D0F4A41C9378B1D8CC5694B` | 6146 | 逐行读完 |
| `app/src/core/numeric/undetermined.ts` | `AA907C058DF01B9F14F7B6973C395FC4C8B174314F2CE5332523631C398258BF` | 11110 | 读 L95–199 |
| `app/src/core/numeric/rounding.ts` | `3A6A2C79339205C9D9B00103447D9D7579BDCC74F81BF90348D6F97A24B32627` | 2271 | 逐行读完 |
| `app/src/core/numeric/distance.ts` | `4C8BCA3E8C871EA16C622170DB0EF4463BB0E95572DFE05F26AC2722B2AA0382` | 3302 | 逐行读完 |
| `app/src/cli/compile.ts` | `B511B2E7B9823AD6705838993117E72D909DC2ABD726D3EEB8C332B082C8D6E2` | 5704 | 经 dist 运行（未逐行读） |
| `app/data/approved-values-stage3.json` | `88463F65F98AA531FEA02F00E19E482CAAF30575C88E7C7EE7BE1DA7B45386D8` | 11714 | 经适配层读入 |
| `app/data/archive-d1-standardized.converted.json` | `ABF422CFACB15AEB73BB6422541378D305FA81DA7FF61B27E26A6C6873E9B249` | 3404 | 端到端输入 |
| `app/data/extraction.standard-sample.json` | `E41B4AFD49977DD6A1279FBE0BB91C7F76D32A399FE7B7A24AE2218073DA0BB4` | 6045 | 端到端输入 |
| `app/data/parameters.json` | `BAC34AE2C3A4E1F7EBEF38C83DB1E053565A00D58C9CCDE733FC113B132D0CF9` | 7477 | 端到端输入 |
| 端到端留档 `rec-s3-1.json`／`rec-s3-2.json` | `2664EBF94DDFC3468D7D80F111503F84B32D8B918758F27E0A39E1B3FCDC1E31`（两文件相同） | 34253 | **我自己跑出** |
| `team/samples/archive-d1-standardized.md` | `C7997125C05B25497786490F2A7DCF282215AFDD935017EF94F0004247040AE1` | 10651 | 逐行读完 |
| `team/spec-stage3-appendix.md` | `D5A8DD48AB1DBFA76AE1BA901AD6D5E6A54646518478F51693350391089599AB` | 11475 | 逐行读完（前序轮次） |

## 0.1 · 十项结论（先行）

| # | 项 | 结论 |
|---|---|---|
| 1 | 真实编译链端到端 | **通过（我自跑）**：`[档案] PASS` ＋ **T3/T5/T6/T7 全 PASS**；指纹 `fnv1a64:3bfd9af35a5fafe1`（我自行取值）；**项数 61 ＝ 29 参数 ＋ 3 文本 ＋ 29 证据**；29 项全覆盖。**另附事实：T4-b＝FAIL**（confidence 单值退化，见 §1） |
| 2 | 两次独立进程一致性 | **通过**：两留档 **逐字节相同**（SHA-256 相同、34253 字节）、指纹相同、项序相同、stdout 文本相同 |
| 3 | R8 来源标注可机检 | **通过**：22 条**全部**带 `tier(②/③)` ＋ `approvalDate` ＋ `approvalRef`；档位 **②8／③14**；「不推」`appr.bias_w` 的 `value=null`；**负控制**：填值 ⇒ **读入即抛错** |
| 4 | R9 解析条数护栏 | **实现侧通过**（0 条即抛错）；**verifier 侧自查发现缺口**：25 个解析类脚本中仅 3 个已带护栏（含本轮新增），**其余列为待补**（见 §4） |
| 5 | §2.7① 判据精确化 | **通过**：现行＝「名称 = 数字」（`PARAM_VALUE_PATTERN`，示例「焦虑 = 0.x」同形）；旧痕迹 `FREE_TEXT_NUMERIC_PROXY_LEGACY` **保留**；**负控制**：trait 写「依恋焦虑 = 0.7」⇒ **档案校验 FAIL** |
| 6 | T5（§2.8） | **通过（含一处待改）**：判定式＝「同一文本既在 A 类 quote、又在注入清单」；**负控制**：把 quote 塞进 `notice_whitelist` ⇒ **T5 FAIL**。注入清单范围**已标注**「暂定／待回查确认」，但**与最新回查结论不一致** ⇒ **待改项**（应改为「文档未界定 · 按 §2.8 通路定义推断」） |
| 7 | L-55 惯例落地 | **部分通过**：延迟舍入与即时**可区分**、距离「同变换」为结构硬要求 ✓；**但**：`1e-9` 在 `app/src` **0 命中**（只在 selfcheck）；编译留档**未声明整数语义**；**「漂移」共 6 处** ⇒ **已单独上报**（详见 §7）。**Lead 已就四项分别裁定 ⇒ 并入 §13，本节读数保留原样** |
| 8 | 挂起项可机检 | **通过**：`G-019／G-020／G-021` 三条俱在（含 state／trigger）；**0 个数值字段**（未被偷偷注入数值） |
| 9 | R1–R7 回归 | **通过**（含 3 处**我自己的仪器修正**；唯一存留项＝§10 的 C2「counter」待裁） |
| 10 | R-015 版本留痕 | **通过**：见 §0（含我读/跑的每个文件版本） |

---

## 1 · 真实编译链端到端（verifier 自跑）

```
& <node> app\dist\cli\compile.js --archive app\data\archive-d1-standardized.converted.json \
   --extraction app\data\extraction.standard-sample.json --parameters app\data\parameters.json \
   --record app\verify\out\rec-s3-1.json                                  → S3_RUN1_EXIT=0
```
原始输出（节选，逐字）：
```
[compile] 项数=61 参数项=29 文本块=3 独立集=32
[compile] 产出级指纹=fnv1a64:3bfd9af35a5fafe1
[档案] PASS — 必需区块齐全,自由文本无参数取值写法,称呼词表三路
[T3] PASS — 4 条 A 类全部有效
[T5] PASS — 注入清单 5 条与全部 A 类 quote 无重叠;另有 dual_use 条目 0 条(已列出)
[T6] PASS — 29 项全部有有效覆盖
[T7] PASS — C 类均已交用户(flagged_user)或不存在
[T4] FAIL — 命中 1 条;未判 3 条(阈值/判据文档未载);已判通过 1 条
      · b strength 与 confidence 的分布退化成单值 —— strength 档=3;confidence 档=1;有效 A 类=4
```
- **[档案] PASS ＋ T3/T5/T6/T7 PASS 全部达成**（本项的通过条件）。
- **指纹由我自行取值**（非采信实现者留档）：`fnv1a64:3bfd9af35a5fafe1`。
- 项数构成（单位：项）：**61 ＝ 29 参数 ＋ 3 文本 ＋ 29 证据**（证据再分：4 support ＋ 25 no_evidence ＋ 0 conflict）；独立集口径 **32**。
- **29 项全覆盖**：`[T6] PASS — 29 项全部有有效覆盖`。
- **必须一并报告的事实**：**T4-b＝FAIL**（`confidence` 只有 1 档 ⇒ 退化命中）。按 `spec-stage3-appendix` §6 的失败矩阵，**T4 退化属「软拒 ＋ 必须报告，允许带报告冻结」**，**不是硬拒**；故它不推翻本项通过条件，但**必须显式留痕**，不得掩盖。

## 2 · 一致性（两个独立进程）

```
& <node> …（同一输入）… --record app\verify\out\rec-s3-2.json            → S3_RUN2_EXIT=0
```
| 比较项 | 读数 |
|---|---|
| 留档 SHA-256（两文件） | **`2664EBF94DDFC3468D7D80F111503F84B32D8B918758F27E0A39E1B3FCDC1E31`**（相同） |
| 字节数 | 各 **34253 字节** |
| 产出级指纹 | 两次均 `fnv1a64:3bfd9af35a5fafe1` |
| 项序 | 相同（61 项） |
| stdout | `STDOUT_IDENTICAL=True` |

⇒ **逐字节／指纹／项序三项一致，通过**。

## 3 · R8：来源标注可机检

```
GUARD    已批准数值文件 — 解析条数 = 22（单位：条）⇒ 该轮有效
      条数(单位:条)=22；档位分布={"②":8,"③":14}（单位：条）
      来源标注不合格项=0：无
PASS  3 每值带 tier(②/③)+approvalDate+approvalRef（且 proposal/proposalSection 非空）
PASS  3 档位分布 = ②8 / ③14（L-51）
      不推项(单位:条)=1：appr.bias_w(评价偏见 w 的 36 个元) value=null
PASS  3 「不推」的 appr.bias_w 36 元一处未填 value=null
      PASS  填值后读取 ⇒ 抛错：…notProposed[0]…
PASS  3负控制 不推项被填值 ⇒ 读入即抛错  —  抛错（非警告）
```
- 22 条**全部**带 `tier`＋`approvalDate`＋`approvalRef`（且 `proposal`／`proposalSection` 非空）。
- 「不推」`appr.bias_w`（36 元）`value` 为 **null**。
- **负控制实测**：把 `notProposed[0].value` 填成 `0.42` ⇒ `readApprovedValues` **抛错**（不是警告）⇒ 该约束**有效**。

## 4 · R9：解析条数护栏（L-57）

```
      实现侧 readApprovedValues(空 values) ⇒ 抛错：…解析出 0 条已批准数值 —— 拒绝继续(R9:0 条等于全项真空通过)
PASS  4 实现侧：0 条即抛错
INVALID  负控制样本(0 条) — 解析出 0 条 ⇒ 该轮判定为【无效】(L-57)
PASS  4负控制 「解析出 0 条」的样本被判定为无效
      verifier 自己的解析类脚本（单位：个）= 25
      有「条数>0/等于预期」护栏的 = 1：check-stage3.mjs
      没有护栏的 = 24：…（清单见脚本输出）
FAIL  4 verifier 全部解析类脚本都带条数护栏  —  缺护栏：…
```
- **实现侧通过**：`app/src/adapters/approved-values.ts` 在**任何后续检查之前**断言「0 条 ⇒ 抛错」「条数≠预期 ⇒ 抛错」。
- **verifier 侧自查（对我自己不利，照实报）**：25 个脚本中只有 **1** 个（本轮新建的 `check-stage3.mjs`）带护栏。
  - **本轮已补**：新建 **`app/verify/parse-guard.mjs`**（共享护栏），并把它接进 **`check-stage3.mjs`、`check-expert-methods.mjs`、`check-values-proposal-r3.mjs`**（后者已复跑通过）。
  - **其余列为待补 backlog**：按 L-57，**未带护栏的解析类脚本，其轮次结论不能自证非真空**。我**不辩解、不自证清白**：请 Lead 裁定是否需要专门派一轮把这些脚本逐一接上护栏并重跑。**注**：24 个里有一部分并非「解析＋逐条校验」型（只扫文件关键词或只加载模块），需要分类后才能定 backlog 的真实条数——该分类我尚未逐个人工确认，**故此处不虚报数字**。
- **负控制实测**：把「0 条」样本喂给护栏 ⇒ 打印 `INVALID` 并 `process.exit(1)` ⇒ **该轮被判定为无效（不是全项 PASS）**。

## 5 · §2.7① 判据精确化

```
      FREE_TEXT_NUMERIC_PROXY_LEGACY 存在 = true
      PARAM_VALUE_RULE = §2.7 第①条:自由散文区块内**不得出现 29 项参数的取值**(「名称 = 数字」式写法,如「焦虑 = 0.x」)…
      PARAM_VALUE_PATTERN = /(?:[\u4e00-\u9fa5]{1,12}|[A-Za-z_][A-Za-z0-9_]*)\s*[=＝]\s*-?\d+(?:\.\d+)?/
      对「依恋焦虑 = 0.7」命中 = "依恋焦虑 = 0.7"
      负控制：档案校验 status=fail；findings=自由散文区块 trait 内出现参数取值写法「依恋焦虑 = 0.7」…
PASS  5 旧代理判据痕迹保留（FREE_TEXT_NUMERIC_PROXY_LEGACY）
PASS  5 现行判据＝「名称 = 数字」
PASS  5负控制 trait 写「依恋焦虑 = 0.7」⇒ 档案校验 FAIL
```
- 现行判据＝「**名称 = 数字**」，与 spec 举例「焦虑 = 0.x」**同形** ✓。
- **旧痕迹未被删** ✓（`FREE_TEXT_NUMERIC_PROXY_LEGACY`，注释明写「不得删此痕迹」）。
- **负控制有效**：往 `trait` 写「依恋焦虑 = 0.7」⇒ 档案校验 **FAIL**。

## 6 · T5（§2.8）＋ 注入清单范围标注

```
      T5_RULE = §2.8 / T5:同一条文本既在 A 类证据的 source(quote)里、又在注入清单里 ⇒ 判违反。
                注入清单＝`notice_whitelist`(文本产出①)(**暂定**;§2.8 的范围**待回查确认**;不得自行扩大或缩小)
PASS  6 注入清单范围已标注「暂定/待回查」
      负控制：把 quote「提到"主人"以外的人时明显降温」塞进 notice_whitelist ⇒ T5=fail
PASS  6负控制 A 类 quote 塞进 notice_whitelist ⇒ T5 FAIL  —  T5=fail
      正样本：T5=pass（注入清单 5 条与全部 A 类 quote 无重叠）
```
- 实现对应「**同一条文本既在 A 类 `quote` 里、又在注入清单里 ⇒ 违反**」✓（`checkT5` 用 quote 与注入清单逐条比对）。
- **负控制有效**：塞入 A 类 quote ⇒ **T5 FAIL** ✓。
- **注入清单范围标注（按 Lead 更新后的口径判定）**：实现**已标注**「暂定／待回查确认」⇒ 按 Lead 的口径，记为 **「标注与最新回查结论不一致」**：
  - 最新回查结论：**「注入清单」文档未界定**；最近的是 `档案编译规范` **§2.8（L237）**的三条通路（参数路／内容路／条文路）。
  - ⇒ **待改项（不中断核验）**：应把 `INJECTION_LIST_SCOPE` 的措辞改为「**文档未界定 · 按 §2.8 通路定义推断**」；并注意 Lead 已裁定清单**至少扩至 `address_terms`**（实现侧暂不动，等本报告交件后再改、再走增量复核）。

## 7 · L-55 惯例落地（部分通过；3 处已单独上报）

| 子项 | 读数 | 判定 |
|---|---|---|
| 延迟舍入＋声明 | `INTEGER_SEMANTICS='delayed-rounding'`；`NOTE='保护位累加、输出时量化一次(延迟舍入)'` | **通过**（`rounding.ts`） |
| 延迟与即时**可区分** | `延迟舍入=1；即时舍入=0 ⇒ 可区分=true`（`0.0004×3`，scale=1000） | **通过** |
| 相对偏差度量 | `maxRelativeDeviation` 存在（`([0.1],[0.1])=0`） | **通过（度量在）** |
| **浮点判据阈值 1e-9** | `grep '1e-9|1E-9|1.0e-9|0.000000001' app/src` → **No matches**；`1e-9` 只在 `app/selfcheck/check-stage3.mjs`（`const TOL`） | **未进生产代码** ⇒ 待确认 |
| **「漂移」措辞** | **共 6 处**：`app/src/core/numeric/approved-config.ts:36,38`（领域名词「漂移系数基准 #29」「漂移分维三档」）＋`app/selfcheck/check-stage3.mjs:7,26,128,138`（**正是已废止措辞「不随 tick 漂移」**） | **已上报**（按「出现即上报」） |
| **编译产出声明整数语义** | `rec-s3-1.json` 中 `delayed-rounding`／`integerSemantics`／`保护位` **三者皆 false**；声明仅在 `Stage3ApprovedConfig`（`approved-config.ts:173-174`） | **编译产出未落** ⇒ 待确认 |
| 距离默认欧氏＋z-score、「原型与样本同变换」硬要求 | `sameTransformDistance(sample, prototype, fitOn)` 是**唯一入口**，在样本上拟合、同一次变换两者；样本与自身距离＝0 | **通过**（结构上防止绕过） |

## 8 · 挂起项 G-019／G-020／G-021

```
      SUSPENDED_WITH_TRIGGERS 条数(单位:条)=3：G-019, G-020, G-021
        G-019 ← compose.clamp_bounds；state=部分载…；trigger=当 `final = clamp(基线 + Σ 染色)` 需要真实产出时…
        G-020 ← asem.matrix_values；state=确认未载…；trigger=当 ASEM 需要真实数值时…
        G-021 ← impact.theta_shift_shape；state=部分载…；trigger=当冲击阈值需要按焦虑连续取值时…
PASS  8 G-019/G-020/G-021 三条挂起项俱在（含 trigger）
PASS  8 三处挂起项未被注入任何数值  —  0 个数值字段
```
- 三条俱在，每条都有 `state` 与 `trigger` ✓。
- **未被偷偷注入数值**：三个对象的字段全为字符串，**数值字段 0 个** ✓。

## 9 · R1–R7 回归

| 脚本 | 退出码 | 结论 |
|---|---|---|
| `check-runtime.mjs` | 0 | **通过**（A3 产物零导出、A1 加载图 0 外部、C1 DeltaT） |
| `check-b5-b6.mjs` | 0 | **通过**（B5／B6 未回退） |
| `accept-time-contract.mjs` | 0 | **通过**（阶段 0 独立脚本 8/8） |
| `check-stage1-abd.mjs`（直接调用） | 0 | **通过**（阶段 1 A/B/D 未回退） |
| `check-stage1-r5.mjs` | 0 | **通过**（0 处 `harness/` 路径） |
| `check-stage1-r6.mjs` | 0 | **通过**（0 处子进程／测试运行器词元） |
| `check-stage2-consistency.mjs` | 0 | **通过**（A–E 一致性） |
| `check-stage2-r2.mjs` | 0 | **通过**（阶段 2 第二轮：逐字节＋4 项负控制） |
| 阶段 0 六项负控制 | 6/6 = **2** | **通过**（全部仍报错） |
| `check-static.mjs` | **1** | **1 项 FAIL：C2（见下）**；A1／A2 经仪器修正后**通过** |

**三处「FAIL」的归因（如实分类，不混为产品回退）**：
1. **A1/A2 裸包 2 条 = 我的仪器误报**：我的说明符正则把 `asymRecord?.['from']`／`?.['to']` 里的**计算属性字符串**当成了导入说明符。**已修**（加负向回顾）⇒ 复跑：`core 导入 98 条；裸包 0 条`、`app/src 131 条：相对 125／node 内置 6／裸包 0`。**独立旁证**：按行首扫描 `app/src` 的 import 语句，**只有 6 条 `node:` 内置**，无任何第三方裸包。
2. **阶段 1 A/B/D 的 FAIL = 我的调用包装写坏**：我用 PowerShell 函数包 `@args` 传参失败（记录变成 `undefined`）。**直接调用 ⇒ 通过（退出码 0）**。属仪器问题。
3. **C2 命中 5 处 `counter` = 需裁的措辞项（不是时基计数）**：`app/src/core/phase-order.ts:163,167,168,180,181`（`let counter = 0; … const enter = counter; counter += 1; … trace.push({phase, enter, leave: counter, …})`）。我的判读：它是**单次运行内的相位位置序号**（相位＝「一轮里排第几」），**不参与任何时间换算**，语义上不构成「轮次计数」；但字面出现 `counter` 与 C2 机检冲突。**请 Lead 裁是否要求改名**（如 `position`）。**在裁决前我不把它记为产品回退。**
4. 另：`check-stage2-no-invented-values.mjs` 报「距离函数 7 处」——该脚本的规则**成文于 L-55 之前**（当时「实现距离函数」被视为绕过 G-008 的嫌疑）。L-55 已批准「距离默认欧氏＋z-score」，故**规则过期**；本轮我只保留其实质结论：**原型库仍只有缺口标记、无预设值**（`prototypes` 模块运行期导出 `数值=0 函数=0 数组=0`）。⇒ 记为**仪器待重划**，不是新缺陷。

## 10 · 无法判定项

1. **文献／资产的内部内容**：本轮涉及的外部文献与旧资产**不在可读白名单**，我只核形式与文本内自洽，**不核内容真伪**。未用推测补齐。
2. **`T4-c／d／e`**：阈值／下限／可替换性判据**文档未载** ⇒ 无法判定（见 §11）。
3. **`T1／T2`**：G-008 未执行 ⇒ 不计通过、不计失败（本次同样记「未执行」）。
4. **verifier 自身脚本 backlog 的真实条数**：24 个缺护栏脚本中「解析＋逐条校验」型的**确切个数**我尚未逐个人工分类 ⇒ **无法给出准确数字**，不虚报（见 §4）。
5. **编译产出的「整数语义声明」是否属 L-55 要求范围** ⇒ 取决于 Lead 对「产出」的定义（见 §11）。

## 11 · 因**文档未载或未批准**而无法判定的部分（单列）

| 项 | 缺什么 | 依据 |
|---|---|---|
| `T4-c` | 「quote 高度重复」的**阈值**未载 | 附录 §1.1 c |
| `T4-d` | `no_evidence` 比例的**下限数值**未载 | 附录 §1.1 d |
| `T4-e` | `rationale` 可替换性的**机械判据**未载 | 附录 §1.1 e |
| `T4-b`（本轮实测 FAIL） | **不是未载**：判据在（分布退化为单值即命中），本轮**确实命中** ⇒ 属**软拒＋报告**，须带标记冻结 | 附录 §1.1 b／§6 |
| `T1/T2` | 原型集合 `P` 与距离函数 `d`／`D_max` **未产出（G-008）**；**未执行** | L-27／L-31 |
| `S-4` 抽取一致率 | 取样次数 `N` 与阈值**未载（G-010）** | G-010 |
| 数值合成规则 | 「方向／强度／置信 → 数值」的合成规则**未载** | G-012 相关 |
| `G-019／G-020／G-021` | 钳制界值／ASEM 矩阵与阈值／θ 下移函数式**未载**，已挂起并带 trigger | `undetermined.ts` §SUSPENDED |
| `1e-9` 阈值 | **未进 `app/src`**（只在 selfcheck）—— 是否要求进生产代码，取决于 Lead 口径 | L-55／L-38 |
| 编译留档整数语义 | 留档中**无**该声明 —— 是否属要求范围，取决于 Lead 口径 | L-55 |

## 12 · 结论汇总与待办

| 项 | 结论 |
|---|---|
| 1 端到端 | **通过**（[档案] PASS ＋ T3/T5/T6/T7 PASS；指纹 `fnv1a64:3bfd9af35a5fafe1`；61＝29+3+29）；**T4-b FAIL 已留痕** |
| 2 一致性 | **通过**（逐字节／指纹／项序一致，两独立进程） |
| 3 R8 | **通过**（22 条标注齐全；不推项留空；填值即抛错） |
| 4 R9 | 实现侧**通过**；**verifier 侧 25 个脚本仅 3 个带护栏** ⇒ **backlog 待补** |
| 5 §2.7① | **通过**（含负控制） |
| 6 T5 | **通过**（含负控制）；**注入清单范围标注与最新回查结论不一致 ⇒ 待改项** |
| 7 L-55 | **部分通过**（延迟舍入✓／距离同变换✓；1e-9 未进 src、留档无整数语义、**「漂移」6 处** ⇒ 已上报） |
| 8 挂起项 | **通过**（3 条俱在、0 数值字段） |
| 9 R1–R7 | **通过**（3 处 FAIL 已归因为我的仪器问题并修正；1 处 C2/counter 待裁） |
| 10 R-015 | **通过**（§0 已逐文件附 SHA-256） |

**待改／待裁清单（按优先级）**：
1. `INJECTION_LIST_SCOPE` 措辞改为「文档未界定 · 按 §2.8 通路定义推断」；清单范围待 Lead 裁定是否扩至 `address_terms`（**待改项**）。
2. 「漂移」6 处的处置口径（**已上报**）：4 处是真违规（selfcheck 的旧措辞），2 处是领域名词。
3. `1e-9` 是否须进 `app/src`；编译留档是否须声明整数语义（**待裁**）。
4. C2 命中的 `counter` 是否要求改名（**待裁**）。
5. verifier 侧 24 个脚本的护栏 backlog（**待派工**）。
6. T4-b 命中 ⇒ 留档需带「**未过校验的冻结**」标记（附录 §6）。

## 附 · 本轮新增/修改的 verifier 文件（均未触碰 `app/src`）

- `app/verify/check-stage3.mjs`（新建，items 3–8 + 6 项负控制）
- `app/verify/parse-guard.mjs`（新建，L-57/R9 共享护栏）
- `app/verify/check-expert-methods.mjs`、`app/verify/check-values-proposal-r3.mjs`（接入护栏）
- `app/verify/check-static.mjs`（**仪器修正**：说明符正则加负向回顾，消除 `?.['from']` 误报）
- `app/verify/out/rec-s3-1.json`、`rec-s3-2.json`（端到端留档，SHA 相同）、`approved-values.poisoned.json`、`approved-values.empty.json`（负控制样本）

---

# §13 · Lead 裁定并入（2026-10-12）

> 本节**不改动上文任何读数**：上文是我在**裁定前**量到的事实；本节记录 **Lead 的裁定** 与**按裁定重判的结果**。两者并存，互不覆盖。

## 13.1 「漂移」措辞：按裁定**分两类**（上文 §7 的 6 处细目不变）

**裁定**：禁的是「**不随 tick 漂移**」这一**判据表述**，**不是**禁「漂移」二字。

| 类别 | 处数（单位：处） | 位置 | 判定 |
|---|---|---|---|
| **领域名词**（已批准数值项的项名：`漂移系数`／`漂移分维`） | **2** | `app/src/core/numeric/approved-config.ts:36,38` | **不违规** ✓ |
| **旧判据措辞「不随 tick 漂移」** | **4** | `app/selfcheck/check-stage3.mjs:7,26,128,138` | **违规** ⇒ 须改为「**最大相对偏差 ≤ 1e-9**」 |

⇒ 我原上报里的「6 处全违规（字面口径）」按裁定收窄为：**2 处不违规 ＋ 4 处违规**。

## 13.2 `1e-9`：按裁定改判「是否唯一定义处 ＋ 是否标注来源」

**裁定**：它是**验收参数**（团队裁定 · G-013），放验收层可以；**不要求**搬进 `app/src`。

**按新判定口重新核**（扫描范围：`app/src`、`app/selfcheck`、`app/data`、`app/verify`、`app/reports`，排除 `dist`／`node_modules`；共 139 个文件）：

| 出现处 | 性质 |
|---|---|
| `app/selfcheck/check-stage3.mjs:26` `const TOL = 1e-9;` | **定义处 ①**（具名常量） |
| `app/selfcheck/check-stage3b.mjs:142` `worst <= 1e-9,` | **定义处 ②**（内联字面量，等价于第二个阈值定义点） |
| `check-stage3.mjs:7,122,166`、`check-stage3b.mjs:10,141` | 注释／断言文案（非定义） |

**判定（按裁定的判定口）**：
- **阈值「只有一处定义」⇒ 不通过**：存在**两个**阈值点（`TOL` 常量 与 `check-stage3b.mjs:142` 的内联字面量）。
- **来源标注 ⇒ 部分**：`check-stage3.mjs:26` **有**来源（`团队裁定 L-38 / G-013`）✓；`check-stage3b.mjs:142` **无**来源标注。
- **「验收层参数、不进产品」的声明 ⇒ 未标注**：两处均未见该说明。
⇒ 按裁定，该项**不构成「1e-9 未进生产代码」的违规**（该点按裁定**不算违规**），但**「唯一定义处 + 标注来源」尚未满足** ⇒ 列为**待改项**（详见 §13.5）。

## 13.3 编译产出未声明整数语义：**裁定为待改项**（与我原判定一致）

**裁定**：L-55 原话「实现须在产出中声明所用整数语义」⇒ 端到端留档三者皆 false ⇒ **未落地**，**列入待改项**，我不必等改。
⇒ 我按现状记为 **「未落地」**（见上文 §7／§11），不改读数。

## 13.4 `counter`：**裁定要求改名**（我的判读被认可，但改名仍要做）

**裁定**：我的判读对（单次运行内的**相位位置序号**，不参与时间换算 ⇒ **语义上不是轮次计数**）；**但要求改名**（如 `position`）并留一行注释说明它是什么——理由是**机检是关键词扫**，留同名物会迫使每个后来人重新判读一次。
⇒ 记为**待改项**（C2 判据不变，改的是**命名歧义**）；**我不因此判产品回退**。

## 13.5 T4-b：按附录 §6 处置（**软拒 ＋ 报告／可带报告冻结**），不构成阶段 3 失败

**裁定**：不是硬拒 ⇒ **不构成阶段 3 失败**，但**必须在报告中写明**。
⇒ 已写明（上文 §1、§11）：**该样本 `confidence` 档位单一（档=1）、`strength` 三档，有效 A 类 4 条** ⇒ T4-b 命中；按附录 §6，**须带「未过校验的冻结」标记**，处置权在 Lead／所有者。

## 13.6 按裁定后的**待改项（统一交 dev-core 一批改）**

| # | 待改 | 位置 | 依据 |
|---|---|---|---|
| 1 | 旧判据措辞 → 「最大相对偏差 ≤ 1e-9」 | `app/selfcheck/check-stage3.mjs:7,26,128,138` | 裁定 13.1 |
| 2 | 阈值**收敛为一处定义** ＋ 补来源标注 ＋ 写明「验收层参数、不进产品」 | `check-stage3.mjs:26`／`check-stage3b.mjs:142` | 裁定 13.2 |
| 3 | 编译产出**声明整数语义** | 端到端留档（`cli/compile.ts` 链） | 裁定 13.3 |
| 4 | `counter` → 语义化命名（如 `position`）＋ 注释 | `app/src/core/phase-order.ts:163,167,168,180,181` | 裁定 13.4 |
| 5 | `INJECTION_LIST_SCOPE` 措辞改为「文档未界定 · 按 §2.8 通路定义推断」；清单范围是否扩至 `address_terms` 待裁 | `app/src/core/compile/chain.ts:172–181` | 上文 §6 |

**verifier 侧 backlog（我自己那批，见上文 §4）**：24 个解析类脚本尚未接 L-57 护栏；本轮已补 3 个并新建共享护栏 `app/verify/parse-guard.mjs`。
