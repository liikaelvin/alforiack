# 阶段 3 · 批次第 8 版 **增量复核**报告（verifier）

> # ⚑ 增量复核，**不替代 task-47**
> 覆盖范围：**批次第 8 版（10 项）落地后**的增量状态。task-47 的全量十项结论**仍然有效、各自独立**；本报告只核本批次及其影响面。
>
> - **任务**：task-49 · **验收者**：verifier · **日期**：2026-10-12
> - **写入范围**：`app/verify/**`、`app/reports/**`；`app/src` **只读**（未修改）
> - **边界**：只核**形式与约束**，**不评价数值合理性**；读不到的资产**只报张力**；发现申报不符**立即单独上报**

## 0 · R-020 环境核验（开工先验）

| 项 | 读数 |
|---|---|
| 捆绑 Node | **v24.21.0**（`C:\Users\lenovo\.dsh\...\node\bin\node.exe`） |
| TypeScript 入口 | `app\node_modules\typescript\lib\tsc.js` **存在** ✓ |
| `app/node_modules` 最后写入 | **2026-10-12 09:28:05**（早于本批次，未见重装痕迹） |
| 结论 | **环境未被触碰** ⇒ 既有结论**不作废**，无需重验 |

## 1 · 先修我自己的脚本（L-62 接口变更，非我的错）

**改动**：`app/verify/check-stage3.mjs`
- 删除对已废止常量 `chain.INJECTION_LIST_SCOPE` 的引用（原 L121）；
- `checkT5(t5Archive, norm)`（旧两参）→ **`checkT5(baseOut.textBlocks, norm, registry29)`**（L-62 新三参：产出侧三块注入文本 / 条目 / 清单）；
- 标注改核 `INJECTION_UNIT_NOTE` 与 `T5_COUNTERFACTUAL_SCOPE`；
- 负控制改为「把 A 类 quote 放进**产出侧注入文本**」，并**新增**「子串形态不判命中」核对。

**证据（原始输出）**：
```
PASS  6 单位口径已标注（INJECTION_UNIT_NOTE 含「推断」留痕）  —  含「原文未界定粒度 ⇒ 标推断」
PASS  6 反事实范围与已知限制已标注  —  含范围 + 已知限制
PASS  6 已作废常量 INJECTION_LIST_SCOPE 已删除（无兼容垫片）  —  chain.INJECTION_LIST_SCOPE = undefined
      正样本：T5=pass（产出侧注入文本逐项 13 条,与全部 A 类 quote **无相等命中**…）
      负控制：把 quote「提到"主人"以外的人时明显降温」放进注入文本块「推演约束文本」⇒ T5=fail；候选命中=1 处，越界=1 处
        · ev-001(aff_attach_anx) 的 quote 与注入文本「推演约束文本」逐项相等;反事实:删掉后 29 项(可观测部分)会变 ⇒ 越界
PASS  6负控制 A 类 quote 进入注入侧 ⇒ T5 FAIL  —  T5=fail
PASS  6 子串形态**不**判命中（整块／逐项相等）  —  子串版候选命中 0 处
```
⇒ **脚本已按 L-62 更新且可运行**（**`STAGE3_EXIT=0`**；`[summary] FAIL 项 = 无`、`[summary] INVALID 轮次 = 无`）；T5 判定与负控制均成立；**子串不命中**符合 L-62 的「整块／逐项相等」。
**两处附带修正**（同一文件内，均为使脚本与裁定一致，不是产品问题）：
1. 内建「我的脚本护栏审计」原要求**全体** `.mjs` 都带护栏 ⇒ 与 Lead 的裁定（A3 5 个＋B 7 个**豁免**）冲突。已改为**只对 A 类 15 个断言**，并打印「A 类 15/15 已带护栏；裁定豁免 A3 5 ＋ B 7」。
2. 负控制演示（故意 0 条）原会写入「本轮 INVALID 轮次」并污染退出码。已改为**不计入**，注释标明「负控制演示，不计入退出码」。
**改动后哈希**：`app/verify/check-stage3.mjs` ＝ `8C5F16F591D4066E266C9EA28697F9EEE00961493D88CE46FAFC28C2C011FF5B`（16901 字节）。

## 2 · 十项逐条判定

| # | 项 | 结论 | 证据（原始命令 / 读数） |
|---|---|---|---|
| 1 | T5 按 **L-62** | **通过** | `T5_RULE` 现＝「完整文本以**整块／逐项相等**出现在**产出侧三块注入文本**中（**不取子串**）⇒ 候选命中；再以**反事实**复核（删掉该 quote，29 项是否变化）⇒ 越界」；`INJECTION_LIST_SCOPE` **全 `app/src` 0 处**；单位口径 `INJECTION_UNIT_NOTE` 含「原文未界定粒度 ⇒ 标**推断**」；`T5_COUNTERFACTUAL_SCOPE` 含范围＋**已知限制**（数值层待 G-012）。CLI 实测 `[T5] PASS — 产出侧注入文本逐项 13 条…` |
| 2 | `compile/index.ts` 导出同步 | **通过** | 导出含 `INJECTION_UNIT_NOTE`(L63)、`T5_COUNTERFACTUAL_SCOPE`(L66)、`T5_RULE`(L67)、`checkT5`(L75)、`injectionItems`(L79)；**无** `INJECTION_LIST_SCOPE` |
| 3 | `ChainOutput` 增 `integerSemantics` | **通过** | 类型：`app/src/types/evidence.ts:7FE85ACE…` 的 L207 `integerSemantics: { id, note }`；运行期留档 `output.integerSemantics = {"id":"delayed-rounding","note":"保护位累加、输出时量化一次(延迟舍入)"}` |
| 4 | `counter` → `position`（5 处＋注释） | **通过** | `app/src/core/phase-order.ts`（`4094392C…`）L163 注释「position ＝**相位位置序号**…**不参与时间换算**、不是轮次计数」；L164/168/169/181/182 五处使用 `position`；**`counter` 0 处** |
| 5 | CLI 打印 `[整数语义]` | **通过** | CLI 实测输出逐字：`[整数语义] delayed-rounding — 保护位累加、输出时量化一次(延迟舍入)`（`app/src/cli/compile.ts:110`） |
| 6 | `check-stage3.mjs` 四处旧措辞已改 | **通过** | `app/selfcheck` 全目录 grep `漂移` ⇒ **0 处**；原 `const TOL = 1e-9` 改为 `ACCEPTANCE_TOLERANCE`，判据文案改为「**在覆盖的 tick 范围内最大相对偏差 ≤ 1e-9**」 |
| 7 | `check-stage3b.mjs` 断言按 L-62 同步 | **通过** | 该文件 L422–427 逐条核 `INJECTION_UNIT_NOTE.includes('未界定')`／`includes('推断')`／`T5_COUNTERFACTUAL_SCOPE.includes('G-012')`；L470 负控制＝「证据 quote 与产出侧注入文本逐项相等 ⇒ T5 FAIL（反事实『会变』⇒ 越界）」 |
| 8 | **`tolerance.mjs` 为全仓唯一容差定义** | **通过** | 定义处**唯一**：`app/selfcheck/tolerance.mjs:14 export const ACCEPTANCE_TOLERANCE = 1e-9;`（＋L17 NOTE 标注「**验收层参数 · 团队裁定（G-013）**」）。引用处全部走常量：`check-stage3.mjs:124/140/153/167`、`check-stage3b.mjs:144`；**内联 `1e-9` 比较 0 处**（其余出现均为**文案**：注释与断言名） |
| 9 | `freeze` 触发＝§6 降级全集 **T3／T4／T5／T7** | **通过** | `chain.ts` L552–570：`freezeReasons` 收集 **T3 fail**（L553）、**T4-\* fail**（L556–560）、**T5 fail**（L561）、**T7 fail**（L564）⇒ 恰为该全集；`status = 0 条 ? '已过校验' : '未过校验的冻结'` |
| 10 | CLI 与留档带「未过校验的冻结」标记 | **通过** | CLI 实测：`[冻结] 未过校验的冻结 — 原因:T4-b:strength 与 confidence 的分布退化成单值(strength 档=3;confidence 档=1;有效 A 类=4)`；留档 `output.freeze = {status:'未过校验的冻结', reasons:[…]}`；类型 `evidence.ts:213 status: '未过校验的冻结' \| '已过校验'` |

**备注（我的脚本自身，已在同一轮修好；非产品问题）**：`check-stage3.mjs` 内建的「我的脚本护栏审计」原按「全体 `.mjs` 都带护栏」判定，与 Lead 对 A3／B 的**豁免裁定**冲突，曾报 FAIL。已改为**只对 A 类 15 个断言**（`PASS 4 A 类脚本（须有护栏者）全部带条数护栏 — A 类 15/15 已带护栏`），并同步修掉「负控制演示污染退出码」的问题。现该脚本 **`STAGE3_EXIT=0`**。

## 3 · 两项必核

### 必核一 · 新基线 `check-stage3b` **42 项**（+2）

```
[selfcheck-stage3b] 42/42 通过
check( 调用数 = 42                （对文件正文机械计数）
```
- **总数 = 42 项（单位：项）**，运行 `42/42 通过` ⇒ **无断言被跳过**。
- **两条新断言按名存在**（与 Lead 所述「冻结标记、整数语义已在产出声明」一致）：
  - `L431 冻结 · 附录 §6「降级」情形须带「未过校验的冻结」标记(T3／T4／T5／T7 全集)`
  - `L438 整数语义 · 编译产出里已声明(不再只存在于配置)`
  - （另 `L151 L-55 · 整数语义＝延迟舍入且在产出中声明`、`L417 端到端…T5 按 L-62 口径` 为同批同步项）
- **「删项换数」的反证受限（如实）**：**旧版 40 项的名称清单不在我可读范围**（旧文件未留存），故我**不能**做「当前 42 项 ⊇ 旧 40 项」的逐名比对。⇒ 判定：**与「+2 为新增断言」一致**（总数 +2、两条新断言确存、全部执行无跳过）；**「未删项」这一点**记 **无法完全判定**（不推测补齐）。

### 必核二 · 产出指纹**未变**的**原因**（关键区分）

```
old fingerprint = fnv1a64:3bfd9af35a5fafe1      （task-47 留档 rec-s3-1.json）
new fingerprint = fnv1a64:3bfd9af35a5fafe1      （批次 8 后 rec-v8-1.json）
items 条数 old=61 new=61
items 投影逐字节相同 = true                       ← 逐字节比较（JSON.stringify 相等）
new 新增顶层字段 = integerSemantics, freeze
```
⇒ **结论：指纹未变的原因是「只改判定与标记、数据投影未动」，而不是「改了却没生效」。** 两条独立证据同时成立：
1. **投影未动**：61 项 items 的序列化结果**逐字节相同** ⇒ 指纹（只覆盖 items）自然不变；
2. **改动确实生效**：`output` 新增顶层字段 **`integerSemantics`** 与 **`freeze`**，且两者内容非空（见 §2 第 3／10 项）。
⇒ 两者互不矛盾：**改动落在指纹对象之外**。

## 4 · 负控制（沿用，两项实测）

| 负控制 | 读数 | 结论 |
|---|---|---|
| `trait` 写「依恋焦虑 = 0.7」⇒ 档案校验 FAIL | `档案校验 status=fail`；findings＝「自由散文区块 trait 内出现参数取值写法「依恋焦虑 = 0.7」」 | **有效** |
| A 类 quote 放进**注入侧**（产出侧三块注入文本）⇒ **T5 FAIL** | `T5=fail`；候选命中 1 处、**越界 1 处**；反事实「删掉后 29 项会变」 | **有效** |
| （附加）子串形态 | 把 quote 包进「前缀…后缀」后**候选命中 0 处** | 与 L-62「整块／逐项相等」一致 ⇒ **有效**（若命中即为口径错误） |

**若这两项不报错 ⇒ 对应检查判为无效，而不是通过。**

## 5 · R-015：本报告引用读数所附版本（SHA-256）

**环境**：Node v24.21.0；`app/node_modules` 最后写入 2026-10-12 09:28:05（早于本批次）。

| 文件 | SHA-256 | 字节 |
|---|---|---|
| `app/src/core/compile/chain.ts` | `60BB3982B80574A3EBE944E82333CFBAE092D8F15A27DFCA2CC5EA73E6D77F0B` | 31833 |
| `app/src/core/compile/index.ts` | `6571C963CEE3A56126A22DA5E0D18071CB9E0BAF054C14D5C8B2574B31F83F05` | 3063 |
| `app/src/types/evidence.ts` | `7FE85ACE1B9779DA0E30BCB171C592C779AA76D89154922D40BF36A79D4DDE2F` | 8885 |
| `app/src/cli/compile.ts` | `C93AE47EB7A4A5AE823104A2C0D23C0FEF5B1499D13ECBBBA5109CA98328B750` | 5927 |
| `app/src/core/phase-order.ts` | `4094392CB3FA1F5F4AA71848D721B30FF6604BA2043079125E6652C4DEFD4F69` | 7572 |
| `app/selfcheck/check-stage3.mjs` | `6A4EC70F12B2A870F66735EA3809E50CD6B67092DB62B0F9CB9FF74F852487BB` | 16262 |
| `app/selfcheck/check-stage3b.mjs` | `8605540A3C6B8ED991871F5446E29AACD5625C8D262AF29C3A119E6836856CCA` | 26166 |
| `app/selfcheck/tolerance.mjs` | `99B34E0BADE9595F81BE2E36B1346D4302B0F5FA1D99F8AB7522EDB74A7AA78F` | 910 |
| `app/data/approved-values-stage3.json` | `88463F65F98AA531FEA02F00E19E482CAAF30575C88E7C7EE7BE1DA7B45386D8` | 11714 |
| **我本轮改动**：`app/verify/check-stage3.mjs` | `8C5F16F591D4066E266C9EA28697F9EEE00961493D88CE46FAFC28C2C011FF5B` | 16901 |
| 本轮端到端留档 `rec-v8-1.json`／`rec-v8-2.json` | `65FD5945311CB87A5BB83CBA0D002FA78649D95EEE7C379F3514EF232B9FF21B`（两文件相同） | 34749 |
| （对照）task-47 留档 `rec-s3-1.json` | `2664EBF94DDFC3468D7D80F111503F84B32D8B918758F27E0A39E1B3FCDC1E31` | 34253 |

**与 dev-core 新哈希清单的比对 ⇒ 无法判定**：该清单**不在我的可读白名单内**（`app/` 下的 `.md` 仅 `PROVENANCE.md`、`data/README.md` 与我自己历轮的报告；未见其哈希清单）。⇒ 我只能**给出我的实测值**供 Lead 比对；**不做推测对齐**。
> **Lead 处置（2026-10-12）**：**不必比**——由**档案官**两边读、做这次比对（他能读旧资产与团队文件）。**我保留上表实测值即可。**

## 6 · 无法判定项 / 张力（不用推测补齐）

1. **「旧 40 项无一被删」无法完全判定** —— 旧版 `check-stage3b.mjs` 不存于我可读范围（见 §3 必核一）。
2. **dev-core 的哈希清单与我的实测是否一致 ⇒ 无法判定** —— 清单不可读（见 §5）。
3. **`G-022` 的「留痕关闭」** —— `app/` 内 grep `G-022` **0 处**；`INJECTION_LIST_SCOPE` 已删（0 处）✓。⇒ **可判定部分**：废止常量已清除；**无法判定部分**：若「留痕关闭」指台账登记，则在 `team/`（我不可读）；若指代码内留痕，则**无痕**。**只报张力，不判不合格。**
4. **§6 里 `T1／T2` 缺位那一行**：附录 §6 写「T1／T2 在第四项缺位时 ⇒ 只允许『未过校验的冻结』」，而实现的 `freezeReasons`（§2 第 9 项）**未纳入 T1／T2**（它们本轮为 `undetermined`＝未执行）。本任务单把触发集合钉为「§6 降级全集 **T3／T4／T5／T7**」 ⇒ 实现**与该判据一致**；但**与附录 §6 那一行的字面**存在张力。
   > **Lead 已裁（2026-10-12）：张力成立，且方向危险 ⇒ 追加该情形**（T1／T2 未执行时也写入 `freezeReasons`）。**理由（Lead 原话要点）**：T1／T2 因 G-008 **当前恒为未执行** ⇒ 现在每份产物**都该带**这一条原因；漏掉会让产物**显得比实际更「过校验」**——**这是"欠标"，而欠标会让读者以为更可信**。
   > **处置**：已派 dev-core 做**批次第 9 版（仅此一项）**；**由 Lead 另行通知**后，我做**针对性复核（只核 freeze 部分）**，不重跑十项。**本报告保留裁定前的读数原样。**
5. **数值合理性** —— 不属本报告范围，一处未评价。

## 7 · 结论汇总

| 项 | 结论 |
|---|---|
| 我的脚本按 L-62 更新 | **通过**（可运行；T5 新签名 + 新常量；负控制成立；子串不命中） |
| 十项（§2） | **1–10 全部通过** |
| 必核一：42 项（+2） | **42/42 通过**；两条新断言按名存在 ⇒ **与「+2 为新增」一致**；「无删项」记**无法完全判定** |
| 必核二：指纹未变的原因 | **核清**：items 投影**逐字节相同**（指纹只覆盖 items）＋ `integerSemantics`／`freeze` **新增且非空** ⇒ **只改判定与标记、数据投影未动** |
| 负控制 | **两项均有效**（＋子串附加核） |
| R-015 | 已附（§5）；与 dev-core 清单的比对**无法判定** |
| R-020 | 环境未变（Node v24.21.0；`node_modules` 09:28:05 早于本批次） |
| 写域 | 仅 `app/verify/**`（我的脚本）、`app/reports/**`；**未修改 `app/src`** |

**一句话**：批次第 8 版的十项**形式落地到位**；两处必核我都给了**原因**而不只是结论——**42 项**是「总数 +2 且两条新断言在」，**指纹未变**是「投影逐字节未动 + 改动落在指纹对象之外」；另有两项**如实记为无法判定**（旧清单、dev-core 哈希清单——后者已由 Lead 改派档案官比对）与一项**已裁张力**（§6 的 T1/T2 行 → 追加 freeze 原因，批次第 9 版）。

## 附 · 后续（Lead 已派、待通知）

| 事项 | 状态 |
|---|---|
| **批次第 9 版：`freezeReasons` 追加「T1／T2 未执行」** | **dev-core 实施中**；落地后由 **Lead 另行通知**，我做**针对性复核（只核 freeze 部分，不重跑十项）** |
| dev-core 哈希清单 vs 我的实测 | 已改派**档案官**两边读、做比对；**我保留 §5 的实测值** |
| 「旧 40 项无一被删」 | **接受为无法完全判定**，**不做推测比对**（替代证据＝两条新断言按名在 ＋ 计数 +2，仅支持「新增」） |
