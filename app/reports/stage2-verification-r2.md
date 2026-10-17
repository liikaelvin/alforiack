# 阶段 2 第二轮独立验收报告（verifier · 真实编译链）

- **验收者**：verifier（未参与 `app/src`、`app/selfcheck` 任何编写）
- **日期**：2026-10-12
- **判定依据**：`team/spec-stage2.md`、`team/spec-stage2-appendix.md`（判定式本体）与 `task-33` 冻结判据；**不是**实现者说法，**不是**他自己的自检脚本
- **白名单**：只读了 `team/spec-stage2.md`、`team/spec-stage2-appendix.md`、`team/dev-brief.md`、`team/verify-recipes.md`、`app/**`
- **写入范围**：`app/verify/**`、`app/reports/**`；未修改 `app/src/`、`app/selfcheck/`

## 0 · 结论（先行）

| 事项 | 结论 |
|---|---|
| **两次真实编译（两个独立进程）** | **逐字节相同**：`rec1` 与 `rec2` 的 SHA-256 均为 `3342B699E7258A0778818AC04CB6ACCA1659526BF26A5C3EF88FA62DE4AE56DB`（各 34587 字节）；stdout 文本也完全相同 |
| 产出级指纹相同 | **是**：`fnv1a64:6deb47785e805d09` |
| 项序相同 | **是**：共 63 项，id 序列逐位相同 |
| 项数＝29 参数 ＋ 3 文本 ＋ 证据集合 | **是**：29 + 3 + 31 = 63 |
| **T3 / T6 / T7** | **我独立判定：全部通过**（与留档一致） |
| **T4-a / T4-b** | **我独立判定：均未命中**（无退化） |
| **T4-c / T4-d / T4-e** | **因阈值或判据未载，无法判定**（不自定数值，见 §7） |
| **T1 / T2** | **本次未执行**（G-008；L-27／L-31） |
| 29 项 `value` 恒为 `null` | **是**（29/29），且**无任何自造数值或合成规则实现**（§5） |
| **负控制 4 项** | **全部实测有效**，无一项落入「判为无效」的情形 |
| **R1–R7 回归** | **全部通过** |
| 文件与实现者申报不符 | **未发现**，故未单独上报 |

> **边界（照 L-33，必须与结论同读）**：**本报告证明的只是「AI 之后的本地程序部分」的确定性** —— 即：给定**同一份已记录的抽取留档**，其后由本地程序完成的档案校验、证据校验（T3）、覆盖判定（T6）、冲突判定（T7）、文本产出与指纹，在两个独立进程里逐位一致。
> **AI 段本身的稳定性属另一条判据**（抽取一致率 ≥ 阈值），其 **N 与阈值文档未载（G-010）⇒ 本轮不判**。
> **本报告不构成「整条链路已验证一致」**；AI 产出不要求逐位一致，也不因其不一致而判实现失败。

---

## 1 · 两次真实编译的一致性（verifier 自跑，不采信实现者留档）

### 命令与退出码（逐字）

```
& <捆绑 Node> app\node_modules\typescript\lib\tsc.js --noEmit -p app\tsconfig.json        → D1_EXIT=0
& <捆绑 Node> app\node_modules\typescript\lib\tsc.js -p app\tsconfig.build.json            → D2_EXIT=0

# 进程 1
& <node> app\dist\cli\compile.js --archive app\data\archive.sample.json \
   --extraction app\data\extraction.sample-recorded.json \
   --parameters app\data\parameters.json --record app\verify\out\rec-compile-1.json       → RUN1_EXIT=0
# 进程 2（独立进程，同一输入）
& <node> app\dist\cli\compile.js …（同上）… --record app\verify\out\rec-compile-2.json     → RUN2_EXIT=0
```

### 一致性读数（verifier 自算）

```
STDOUT_IDENTICAL=True
[两次编译] rec1 SHA-256=3342B699E7258A0778818AC04CB6ACCA1659526BF26A5C3EF88FA62DE4AE56DB
[两次编译] rec2 SHA-256=3342B699E7258A0778818AC04CB6ACCA1659526BF26A5C3EF88FA62DE4AE56DB
PASS  两次编译产出**逐字节相同**  —  SHA-256 相同=true；字节相同=true（34587 / 34587 字节）
PASS  产出级指纹相同  —  fnv1a64:6deb47785e805d09
PASS  项序相同  —  共 63 项
[两次编译] 项数=63（parameter=29 text=3 evidence=31）
PASS  项数＝29 参数 ＋ 3 文本 ＋ 证据集合  —  29 + 3 + 31 = 63，实际 63
PASS  独立集口径＝32  —  independentSet=32
```

- SHA-256 由 verifier 用 `node:crypto` **自行计算**（未用文件管理器/系统工具），两文件**逐字节相同**。
- 指纹 `fnv1a64:6deb47785e805d09` 两次相同；项序（63 个 id 的序列）两次相同。
- 项数构成：**参数 29（`param.<id>`）＋ 文本 3（`text.推演约束文本` / `text.抓取白名单` / `text.称呼词表`）＋ 证据 31（6 support ＋ 24 no_evidence ＋ 1 conflict，规范化 id `ev-*` / `nb-*` / `cf-*`）**。

---

## 2 · T3 / T6 / T7 —— verifier 独立判定（自写判定式，不读实现者结论）

判定式逐字来自附录 §1。**判定式由我另写一遍**，直接从 `app/data/*.json` 的**原文**读，不读编译产出的结论字段：

```
[输入] 清单 29 项；证据条目 31 条（support=6 no_evidence=24 conflict=1 pair=0）
[我的判定] T3=pass（作废 0 条） T6=pass（零覆盖 0 项） T7=pass（deferred 0 条）
PASS  T3 通过（我的独立判定）  —  无作废条目
PASS  T6 通过（我的独立判定）  —  29 项全部有覆盖
PASS  T7 通过（我的独立判定）  —  无 deferred
PASS  我的 T3 判定与留档一致  —  留档=pass 我的=pass
PASS  我的 T6 判定与留档一致  —  留档=pass 我的=pass
PASS  我的 T7 判定与留档一致  —  留档=pass 我的=pass
```

- **T3**（A 类三条：`source` 区块/段存在 · `quote` 在 source 处逐字命中 · `parameter` 已登记）：6 条 A 类**全部有效**，0 条作废。
- **T6**（29 项每项至少有 A/B/C 之一）：**29 项全部有覆盖**（4 项仅 A、1 项 A+C、24 项仅 B）。
- **T7**（所有 C 类 `resolution` 不处于 `deferred`）：唯一 1 条 C 类（`aff_attach_anx` 的方向冲突）为 `flagged_user` ⇒ **无未决冲突**。

## 3 · T4-a / T4-b 独立判定；T4-c/d/e 无法判定

附录 §1.1：**a/b 有判据**（可判），**c/d/e 缺阈值或判据**（不可判）。

```
[我的判定] T4-a 命中=false（B类=24，仅A覆盖=4/29）；T4-b 命中=false（strength档=3 confidence档=3 有效A=6）
PASS  T4-a 未命中（我的独立判定）
PASS  T4-b 未命中（我的独立判定）
```

- **T4-a**（「29 项全部是 A 类、零个 B 类」）：B 类 **24 条**（≠0）⇒ **未命中**。
- **T4-b**（`strength` / `confidence` 分布退化成单值）：strength **3 档**、confidence **3 档**（>1）⇒ **未命中**。
- **T4-c / T4-d / T4-e**：**因阈值或判据未载，无法判定**（见 §7），verifier **未自定任何数值**；实现者同口径只给指标（`不同 quote=6/6；最大重复占比=16.7%`、`no_evidence=24/31=77.4%`），**未给出通过/不通过**。

## 4 · T1 / T2 —— 本次未执行

```
PASS  留档 T1/T2 记为 undetermined（未执行）  —  T1=undetermined T2=undetermined
```
代码内登记（`scope.ts` 的 `UNIMPLEMENTED_THIS_ROUND`）逐条可见，理由＝**G-008**（原型预设值与距离函数文档未载）。
按 L-27／L-31：**「未执行」≠「未通过」**；本轮**不计通过、不计失败**。

---

## 5 · 独立确认：29 项 `value` 恒为 `null`，且无自造数值 / 合成规则

工具：`app/verify/check-stage2-r2-no-synthesis.mjs`（三层：运行期 → 源码骨架 → 数据）。

```
[①运行期] 参数 29 项；value 非 null 的 = 0
[①运行期] valueReason 去重 = 数值合成规则文档未载;且 T2 依赖的原型预设属 G-008 ⇒ 不自造数值
PASS  ① 29 项参数的 value 恒为 null
[②源码骨架] 被赋成**数字字面量**的 value = 0 处（0 才合格）
[②源码骨架] core/compile 内的数值强制转换 = 0 处
[③数据层] data\archive.sample.json：含 "value" 键 = false
          data\extraction.sample-recorded.json：含 "value" 键 = false
          data\parameters.json：含 "value" 键 = false（清单 29 项；带 value 的 0 项）
[summary] 需上报命中 = 0（运行期 0；参数 value 被赋数字 0；core/compile 数值强制转换 0；数据层 0）
[summary] 结论：未发现自造数值或合成规则实现
```

- **算术/Math 命中的逐处人眼核对**（全部与参数取值无关）：`fingerprint.ts:42/69` 是 FNV 位运算与 BigInt 掩码；`cli/compile.ts:59`、`cli/main.ts:81` 是命令行解析/计数；`chain.ts:87` 是 `paragraphs[paragraph - 1]` 索引；`chain.ts:491/493` 是 **T4-c 的统计指标**；`chain.ts:378` 是 `value: null`。
- **原型库仍只有缺口标记**：`prototypes` 模块运行期导出 `数值=0 函数=0 数组=0`。
- **清单量纲分布与附录一致**：`rangeStatus` ＝ `documented:19 / band_only:3 / undetermined:7` ⇒ **无数值级区间的项 = 3+7 = 10**，与附录「19 / 10」的更正口径**相符**（不是 20/8）。

---

## 6 · 负控制（4 项，全部实测）

| # | 负控制 | 原始读数 | 结论 |
|---|---|---|---|
| 1 | **坏 quote ⇒ T3 必须不通过且该条作废** | `T3=fail :: ev-005(aff_intimacy) 作废:quote 未在 source 处逐字命中:这句话在档案里根本不存在` | **有效**（坏 quote 被抓到；若仍 pass，T3 判定判为**无效**） |
| 2 | **删掉某项全部证据 ⇒ T6 必须报缺项** | `条目 31 → 30；T6=fail :: 4 aff_longing(渴望) 零覆盖` | **有效**（若仍 pass，T6 判定判为**无效**） |
| 3 | **改一个产出项 ⇒ 指纹必变** | `fnv1a64:4a58c3261f591d30 → fnv1a64:e67be825943d5cb4` | **有效**（若不变，指纹判为**无效**） |
| 4 | **输入顺序颠倒 ⇒ 指纹不变** | 基线 `fnv1a64:4a58c3261f591d30` → 颠倒后 `fnv1a64:4a58c3261f591d30`；**项序也不变** | **有效**（若变了，说明规范化未生效，该项判为**无效**） |

> 负控制的基线用**未变异的原始输入**单独跑一次（`[负控制基线] fnv1a64:4a58c3261f591d30`），未与变异样本互相比较——第一版脚本曾把「坏 quote 的产出」当基线，属**我的脚本缺陷**，已修正后复跑。

---

## 7 · 逐条回归 R1–R7

| 编号 | 判据 | 结果 | 证据（退出码 / 关键行） |
|---|---|---|---|
| R1 | 阶段 0 的 14 条 + 阶段 1 的 A/B/D 不得回退 | **通过** | `STATIC_EXIT=0`（A1 42 条导入 0 裸包/0 适配层；A2 0 裸包；A3 ports 0 可求值；C2 剔除注释 0）；`RUNTIME_EXIT=0`；`B5B6_EXIT=0`；`ACCEPT_EXIT=0`（8/8）；`NEG1..6_EXIT=2`；`ABD_EXIT=0`（阶段 1 A/B/D 全 PASS） |
| R2 | `app/src/core` 0 裸包 0 适配层引用 | **通过** | `PASS  A1  —  core 导入共 42 条；裸包 0 条；指向适配层/旧宿主的 0 条` |
| R3 | 类型检查 0；构建 0 | **通过** | `D1_EXIT=0`、`D2_EXIT=0` |
| R4 | 零真实定时器 | **通过** | `PASS  C2  —  剔除注释后命中 0 处（原文含注释 11 处）` |
| R5 | 无指向 `harness/` 的路径 | **通过** | `PASS  R5  —  app/src、app/cli、app/selfcheck 中指向旧工程 harness/ 的路径残留 = 0 处` |
| R6 | 单进程；禁测试运行器与 spawn | **通过** | `[R6] 扫描 39 个手写源文件（已剔除注释）；命中 0 处`；本轮全部命令单进程执行，两次"独立进程"是指两次 `node` 调用，不是被测程序内部起子进程 |
| R7 | 计数口径 32＝29＋3，且「29」只作改写口径 | **通过** | `29 + 3 = 32 且自洽`；`.ts` 骨架里字面量 29 **仅 2 处且都是具名常量**：`DERIVED_FROM_ARCHIVE_COUNT = 29`（改写口径）与 `INITIAL_PARAM_COUNT = 29`（参数项数），**越界使用 = 0**；`PRODUCTION_COUNT = 32` 仍是「口径/总数」 |

**verifier 仪器更新两处（记录在案，不改交付物）**：
1. `check-stage2-consistency.mjs` 原先断言「未实现登记表覆盖 T3/T4/T6/T7」——**第二轮这两条已落地**，该断言随之作废。已改为只断言登记表仍覆盖 **T1/T2（G-008）**（当前 7 条登记，逐条可见）。
2. `check-stage2-no-invented-values.mjs` 原先只允许 `scope.ts:18` 出现 29；现 `INITIAL_PARAM_COUNT = 29` 是附录 §3 明列的常量。已把规则改为**语义式**：凡「赋给具名常量的 29」都算改写口径，**只有裸用在逻辑里的 29 才算越界**（现为 0）。

---

## 8 · 无法判定项（执行面 / 数据面）

1. **S-1 / S-3（稳留档的模型名、版本、解码设置）**：本轮喂入的 `extraction.sample-recorded.json` 是**人工构造的样例留档，不是模型产出**，`extractor.model / revision / temperature` 三项为 `null`。⇒ **无法判定**（既非通过也非失败）。**不伪造模型版本**这一点与纪律一致。
2. **「真实档案 / 真实抽取留档」下的编译**：三份输入**全部是样例**（`archive.sample.json`、`extraction.sample-recorded.json`、`parameters.json` 为清单）。⇒ 本轮证明的是**这条本地程序在同一样例输入下的确定性**；对**真实档案**的编译结果**无法判定**（真实抽取留档尚不存在）。
3. **S-4（抽取一致率）**：需要 AI 段产出的多次抽样，本机无模型访问且阈值未载 ⇒ **无法判定**（见 §9 第 1 条）。

## 9 · 因**文档未载**而无法判定的部分（单列）

| 项 | 缺什么 | 依据 |
|---|---|---|
| **T4-c** | 「quote 高度重复」的**阈值**未载 | 附录 §1.1 c；实现同口径只给指标（`不同 quote=6/6；最大重复占比=16.7%`） |
| **T4-d** | `no_evidence` 比例的**下限数值**未载（文档只定「必须存在一个下限」） | 附录 §1.1 d；实现只给比例（`24/31=77.4%`） |
| **T4-e** | `rationale` 可替换性的**机械判据**未载 | 附录 §1.1 e；实现只报条数（`6`） |
| **S-4** | 取样次数 **N** 与一致率**阈值**未载 | 缺口 **G-010**（`EXTRACTOR_STABILITY_GAP`） |
| **29 项数值本身** | **数值合成规则**（方向／强度／置信 → 数值）未载；且 T2 依赖的 `p*` 属 G-008 | ⇒ `value` 恒为 `null`，**不自造数值**（本轮已验证为 0 处自造） |
| **档案 §2.7 第②–⑦条** | 运行终止字样／口令式触发／会话事实／算好的基线／绕过开关／判据式文本：**无词表或判据** | 实现只判了第①条（自由散文无数字），其余不判 |
| **T1 / T2** | 原型集合 `P` 与距离函数 `d`／`D_max` 未产出 | **G-008** ⇒ 记「**本次未执行**」（不是「因文档未载无法判定」） |

> **不再列入**：**差异处置映射**。附录 §6 已写明**文档载有映射**（T1/T2/T6 ⇒ 硬拒；T3/T4/T5/T7 ⇒ 挂起），实现已按 `compare.ts` 的 `dispositionFor` 照此执行 —— 第一轮报告中「统一记硬拒、映射待裁」的记法**已作废**（L-28 按附录更正）。

---

## 10 · 观察（不影响任何判据；供 Lead 决策）

1. **适配层解析丢弃 `conflict` 的 `notes`**（round-trip 不对称）。诊断证据：
   ```
   原始 conflict 条目字段 = conflict_id,kind,parameter,evidence_refs,pattern,resolution,notes
   解析后 conflict 条目字段 = conflict_id,kind,parameter,evidence_refs,pattern,resolution
   仅此差异导致的指纹 = fnv1a64:6deb47785e805d09（CLI 留档 = fnv1a64:6deb47785e805d09）
   ```
   ⇒ 用同一份数据、走 `readExtractionFile` 与不走它，会得到**不同指纹**；CLI 始终走解析路径，故其留档自洽且可复现。`notes` 是可选自由备注、不参与 T3/T6/T7，**不影响任何判定**；仅记明这条不对称。
2. **第二轮与第一轮相比，实现范围显著扩张**（新增 `chain.ts`、`cli/compile.ts`、`types/archive.ts`、`types/evidence.ts`、`adapters/compile-inputs.ts`、`app/data/*`），第一轮判为「无法判定」的 T3/T6/T7 **本轮已可判且通过**。

## 11 · 结论汇总

| 项 | 结论 |
|---|---|
| 两次真实编译一致性（AI 之后的本地程序部分） | **逐字节相同**（SHA-256 相同、指纹相同、项序相同） |
| 项数 | **63 ＝ 29 参数 ＋ 3 文本 ＋ 31 证据** |
| T3 / T6 / T7 | **通过**（verifier 独立判定，与留档一致） |
| T4-a / T4-b | **未命中**（verifier 独立判定） |
| T4-c / T4-d / T4-e | **因阈值或判据未载，无法判定**（未自定数值） |
| T1 / T2 | **本次未执行**（G-008） |
| `value` 恒 `null` / 无自造数值 | **确认**（运行期 29/29 为 null；骨架层 0 命中） |
| 负控制 | **4/4 实测有效** |
| R1–R7 | **全部通过** |
| 文件与申报不符 | **未发现** |

## 附 · 本轮新增/更新的验收文件（均未触碰 `app/src/`、`app/selfcheck/`）

- `app/verify/check-stage2-r2.mjs` —— 两次编译一致性 + 我自写的 T3/T6/T7/T4-a/b + 4 项负控制 + 诊断
- `app/verify/check-stage2-r2-no-synthesis.mjs` —— `value` 恒 null 与「无自造数值/合成规则」三层扫描
- `app/verify/out/rec-compile-1.json`、`rec-compile-2.json` —— 两次真实编译的留档（SHA-256 相同）
- 沿用并**更新仪器**：`check-stage2-consistency.mjs`、`check-stage2-no-invented-values.mjs`（更新点见 §7 末）
