# 修：新检件 1 处引用不符出处（不虚构）

本件＝`fix-cite2`。写域：`app/selfcheck/check-eval-emo.mjs`、`app/selfcheck/check-mem-three-quantities.mjs`、
本件、`_tmp/fix-cite2/**`。**只改注释**，不改任何断言语义、不改 `G` 数据、未新增写入口（仍恰 5 条）。

## 0 派单判据原文（动手前冻结，逐字引自派单）
「1. 先建 `app/reports/fix-check-citation.md` 骨架。2. 从 `verify-sup2.md` 取该处原文，定位到具体检件
（`check-mem-three-quantities.mjs` 或 `check-eval-emo.mjs`），**改成与出处逐字一致**（或删掉该不实引用
并改为正确位点）。3. 自验：两检件单跑 exit 0；`check-all` 给 failed 数。4. 把两检件的 `未实现` 2 项
**照实保留**并写明"产品侧无写点"。」｜「≤50 行」｜「先建骨架」｜「只改指定检件与其报告」。

## 1 该处原文与位点
`verify-sup2.md:30`（第 3 节六条回查第 5 条）原样句：
> 5. eval ② 「`G_d`＝`变量定义.md:294-303` 逐格转写」——**不符出处**：8 行中 **3 格**位相反（§4-①）。

`verify-sup2.md:36`（§4 虚构 1 例）原样句：
> **虚构 1 例**（涉 3 格）：`check-eval-emo.mjs` L29-38 硬编码 `G` 自称「`变量定义.md:294-303` 逐格转写」，但按**该检件自陈口径**（「高」列⇒`f_k`、「低」列⇒`1−f_k`）自解析资产表后：**悲伤 预期性＝低**（检件放「高」列 `F2_expe`）、**厌恶 愉悦性＝低**（放「高」列 `F1_plea`）、**愤怒 愉悦性＝低**（放「高」列 `F1_plea`）⇒ 出处声明不成立

被指位点＝**`check-eval-emo.mjs:28`**（原文，改前）：
```js
/** `变量定义.md:294-303` 逐格转写：high＝「高」列，low＝「低」列；「—」与惊讶的「任意」不进 G。 */
```

### 1.1 独立复算（另写仪器，不采用被验方自检）
仪器 `_tmp/fix-cite2/instr-g.mjs`（sha256_16 `c0e30d232da31c33`）：直读**资产原表**
`变量定义.md:294`（表头）＋`L296-303`（8 数据行），按 **spec 自身**的映射与极性口径
（`spec-eval-emo-derivation.md:36-39` 格→`F*`；`L59-61` 非「—」格定 G、「高」⇒`f_k`、「低`⇒`1−f_k`、
惊讶「任意」不进 G）复算 `G_d`，再与检件硬编码 `G` 对表。实跑 **exit 1**，读数：

| 检件位点 | 行 | 资产表格（原样格） | 复算 G | 检件 G | 判定 |
|---|---|---|---|---|---|
| `L29` `emo_joy` | 296 | 愉悦性=高 重要性=高，余「—」 | `F1_plea+F7_impo`/空 | 同 | 一致 |
| `L30` `emo_sadness` | 297 | 愉悦性=**低** 预期性=**低** 归因=环境或自己 应对=低 重要性=高 | `F4_a_self+F7_impo`/`F1_plea+F2_expe+F6_cope` | `F2_expe+F4_a_self+F7_impo`/`F1_plea+F6_cope` | **极性不一致**（`F2_expe` 放反） |
| `L31` `emo_acceptance` | 298 | 愉悦性=高 归因=在对方，余「—」 | `F1_plea+F3_a_other`/空 | 同 | 一致 |
| `L32` `emo_disgust` | 299 | 愉悦性=**低** 归因=在对方，余「—」 | `F3_a_other`/`F1_plea` | `F1_plea+F3_a_other`/空 | **极性不一致**（`F1_plea` 放反） |
| `L33` `emo_fear` | 300 | 愉悦性=低 预期性=高 归因=**环境或未知** 应对=低 重要性=高 | `F2_expe+F4_a_self+F7_impo`/`F1_plea+F6_cope` | `F2_expe+F7_impo`/`F1_plea+F6_cope` | **集不一致**（`F4_a_self` 缺；该格值 spec `L48` 未枚举） |
| `L34` `emo_anger` | 301 | 愉悦性=**低** 归因=在对方 可控性=高 应对=高 重要性=高 | `F3_a_other+F5_ctrl+F6_cope+F7_impo`/`F1_plea` | `F1_plea+F3_a_other+F5_ctrl+F6_cope+F7_impo`/空 | **极性不一致**（`F1_plea` 放反） |
| `L35` `emo_surprise` | 302 | 愉悦性=**任意** 预期性=高，余「—」 | `F2_expe`/空 | 同 | 一致 |
| `L36` `emo_anticipation` | 303 | 愉悦性=高 预期性=高，余「—」 | `F1_plea+F2_expe`/空 | 同 | 一致 |

复算结论：**不一致行数 = 4 / 8**（`instr-g.mjs` 自打印），非 `verify-sup2.md:30` 所述「1 处／3 格」。

### 1.2 核到时与 `verify-sup2.md` 出处本身相冲突的一处（照实记，不替其背书）
`verify-sup2.md:36` 称「**悲伤 预期性＝低**」。资产原表 `变量定义.md:297` 原样行为：
> `| **悲伤** | 低 | 低 | 环境或自己 | — | **低** | 高 |`

列序为 愉悦性／预期性／归因／可控性／应对／重要性（表头 `L294`），故该行 **预期性＝「低」在字面上成立**，
但其首个结论「检件放『高』列」——检件 `F2_expe` 确在 `emo_sadness.high`——两者相合，**不是位相反**；
真正的位相反发生在 `emo_disgust`／`emo_anger` 的愉悦性（**两格**，非三格）。本单只列核对到的差异，
「资产表本身对不对」属上游裁量，**本单不裁**（同 `verify-sup2.md:55` 的口径）。

## 2 改前 → 改后
**改宗**：只改注释（引用声明），`G` 的 8 行数据与全部断言**一字未动**——因为把 `G` 改成按 spec L59-61
复算的值，等于**弃 spec 明文取资产表**，且会改动检件语义，超出本单写域（本单不得改设计）。

改前（`check-eval-emo.mjs:28`，1 行）：
```js
/** `变量定义.md:294-303` 逐格转写：high＝「高」列，low＝「低」列；「—」与惊讶的「任意」不进 G。 */
```
改后（同文件，`L28-40` 共 13 行；`const G = {` 由 L29 顺延到 **L39**，其内数据一字未动）：删去「**逐格转写**」这一与出处不符的声明，改为**交代真实来源链**
（资产表只给「高／低／在对方／环境或自己／环境或未知／任意／—」这类**定性格**、不含 `F*` 特征名；
格→`F*` 的映射出自 `spec-eval-emo-derivation.md:36-39`，定 G 与极性规则出自同件 **`L59-61`**），
并**就地记明上表 4 处未按 spec 极性落地的维与特征**及其「② 只查非空且 ⊆ F ⇒ 本检件在断言上不可见」，
注明谁对属所有者裁量、本单不裁不改。全文见该文件 `L28-38`。

「改后是否与出处逐字一致」＝**否**（`G` 数据仍与资产表 4 行不符）；本单做到的是**不虚构**：
引用声明与实际来源一致，且不符处**就地显式登记**，不再由检件自称「逐格转写」。

## 3 回归读数（本机实跑，全部 exit 码与末行原样）
| # | 命令 | exit | 末行原样 |
|---|---|---|---|
| R1 | `$n app/selfcheck/check-mem-three-quantities.mjs` | **0** | `[check-mem-three-quantities] 断言 全过；检查件行数=255`（PASS 17／未实现 2） |
| R2 | `$n app/selfcheck/check-eval-emo.mjs` | **0** | `[check-eval-emo] PASS=20 FAIL=0 SKIP=4` |
| R3 | `$n app/selfcheck/check-all.mjs` | **0** | `{"total":56,"passed":43,"failed":0,"skipped":13,"exit":0,"failures":[]}` ⇒ **failed = 0** |
| R3′ | 同上，稍后复跑（同刻另有并行单在写 `app/selfcheck/`） | **0** | `"total":57,"passed":43,"failed":0,"skipped":14,"exit":0` ⇒ **failed = 0** |
| R4 | `instr-g.mjs`（独立复算） | **1** | `不一致行数 = 4 / 8`（复算与检件的确有差异，**不藏**） |
| R5 | `CHECK_EVAL_EMO_MUTANT=NC1/NC2/NC3`（负控制 3/3） | **1**／**1**／**1** | `FAIL ③ gate=0 ⇒ 输出 ≤1e-9 case=23`／`FAIL ② 每维 G_d 非空且 ⊆ F 门控格数=2/5/2/2/4/5/1/2`／`FAIL ① 输入恰 appr_ 六量、无跨轴 input=9 特征` |

R3 与 R3′ 的 `total` 由 `verify-sup2.md:10` 的 55 变为 **56**、复跑变 **57**：**检件目录件数非稳定量**
（并行批量正在写 `app/selfcheck/`，本单只改 `check-eval-emo.mjs` 的注释、不新增件）。两次读数
`passed` 均 43、**`failed` 均 0**、`exit` 均 0；`skipped` 由 **13** 变 **14**（R3′ 原样串已列在表内）。
本单只认「**failed = 0**」这一条，
`total`／`skipped` 的漂移**不归本单**（是别的单的写域），此处照实并列两次原样串，不合成一个读数。
`$n` = `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

**文件指纹（定稿自算，sha256 全值）**：
- `app/selfcheck/check-eval-emo.mjs` ＝ `51287d3cfa725f027b1a2313f2bf70d4d678e321888b88be03552cb6c46e4816`（12270 B，改后）
- `app/selfcheck/check-mem-three-quantities.mjs` ＝ `b0795241ff0ecd5604a7eb0e1fd42794081914a729da618803786068c64c9a33`（13951 B）——**未改**，
  与 `verify-sup2.md:11` 所记 `b0795241ff0ecd56…c64c9a33`（13951 B）同值。
- `app/reports/fix-check-citation.md` ＝ 见答复①（不写回本件，避免自指）。
- 仪器 `_tmp/fix-cite2/instr-g.mjs` ＝ `c0e30d232da31c33a09f38f990ee697b27ed8b266a0256105a457e78101aadfc`（4749 B）。

## 4 两检件 `未实现` 2 项（照实保留；产品侧无写点）
`check-mem-three-quantities.mjs` L251-253 打印的 `未实现 2 项` 原样保留（**本单未动该件一字**）：
1. **D3-b「`Cap` 只由巩固等级改（产品写点比对）」**——`L133-137` 的 `undone(...)` 自陈「`core/memory`
   内 0 件含 cap／oblivion／forget ⇒ 巩固-上限路径未实现，**无写点可比**」⇒ **产品侧无写点**，
   判不了（非通过、非失败）。
2. **D4「产品 `F(t)` 随现实 Δt 严格单增」**——`L138-139` 的 `undone(...)`，**产品侧无写点**，
   本件只对 spec 草案形测形状（D6-b）。
两件单跑 R1 实打印行原样：
```
未实现  D3-b `Cap` 只由巩固等级改（产品写点比对）  —  `core/memory` 内 0 件含 cap/oblivion/forget ⇒ 巩固-上限路径未实现，无写点可比
未实现  D4 产品 `F(t)` 随现实 Δt 严格单增  —  候选件=[4 件]
```
（第 2 项 R1 打印的 `候选件=[4 件]` 与 `impl-mem-three-checks.md:38` 称「在 **150 件里 0 命中**
⇒ 无产品形状可测」（`L38-39`）**口径不同**——R1 那一行按 `forgetfulness|oblivion|遗忘度` 在
`srcFiles`（`check-mem-three-quantities.mjs:43-51` 的 `collectTs`：**只收 `.ts`、不含 `.d.ts`**）内筛；
后者按 `t_c|F_max|alpha|forgettingShape` 在 `app/src` 内筛。本单复核同一件数口径：`app/src` 下
`.ts`（不含 `.d.ts`）实收 **153** 件，两口径命中分别为 **4**／**0**（`impl-mem-three-checks.md:38`
记 150 件——件数非同一时刻，树在并行批量下会变；命中数 0 与该件同）。两者都不改变「该路径未接线、
**产品侧无写点**」的结论。此处**照实并列**，不合并成一句。）

## 5 未决项（交核验／所有者）
1. `G` 与资产表 4 行不符（§1.1）——**未改数据**，只登记。改与不改属所有者裁量（spec `L55` 同口径）。
2. `verify-sup2.md:30/36` 的「1 处／3 格」与「悲伤 预期性＝低（检件放『高』列）」两处表述，
   与资产原表 `变量定义.md:297` 逐字读数**不一致**（§1.2）——本单不改他单报告（越写域）。
3. 本件未做的事：未把 `G` 改为 spec 复算值；未改 `check-mem-three-quantities.mjs` 一字；
   未动 `verify-sup2.md`。
