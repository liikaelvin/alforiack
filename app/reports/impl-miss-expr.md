# 未见211·表达：三条结构实现（报告）

<!-- SEAL: 377ee7dd36d7362455b30e1f58bc904ef175053fe1c9198f569322a0c9f7e78d -->

- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**的 sha256（离线复核：删掉 SEAL 行 → 重算 sha256；生成器 `_tmp/miss-expr/seal.mjs` 自验证 `verify:true`）。

- **单号**：miss-expr（未见211·表达，第二批）。写域：`app/src/core/expression.ts`、`app/src/types/expression.ts`、`app/selfcheck/check-miss-expr.mjs`、`app/reports/impl-miss-expr.md`、`_tmp/miss-expr/**`。**未改写域外任何文件**。
- **依据**：`app/reports/spec-expression-derivation.md` §2 ＋ `app/reports/qa-expr-framework-rounds.md` §2.1（现行清单 F1／F2／F6）／§3（「可用且现行」表）。**只取「可用且现行」项**：不引 §3 草案（＝团队构造）、不引**待裁**的 §2 第 3 条（下压优先 vs 同向叠加，C1）。
- **口径**：只落**结构**（形状分组／选项形态／渲染出口）——**不新取值**（无一个阈值・系数・样本量被写死；`profileOf` 的占位 `0` 不参与任何维的渲染结果）；**不新增写入口**；断言可机检、**负控制 5 条**。

## 一、三条（逐条：改前 → 改后 ＋ 依据）

### ① 六维「不是六个数」＝形状分组（未见；施工决策 L701–706）
- **改前**：形状信息只藏在 `DimensionSpec.kind` 与类型层三个别名里，**没有一处能判「六维是不是同一种数」**；`DIMENSION_GROUPS` 之类的分组表不存在。
- **改后**：`core/expression.ts` 新增 `DIMENSION_GROUPS`（**六行 `[分组, 键名]`，从 `EXPRESSION_DIMENSIONS` 现算**，不另写字面量）＋ `validateDimensionGroups()`（**六维、逐行同序同名、kind 口诀 4／1／1**，不满足即抛 `ExpressionShapeError`）；`renderExpression()` **每次渲染先过该检**（坏了当场抛，不静默出六行）。`types/expression.ts` 新增**纯类型** `ExpressionDimensionGroup = '标量' | '区间' | '选择器'`。
- **依据（原样句／位点）**：`施工决策.md` **L703**「**按 `变量定义.md` §三,它是:五个连续量 + 一个「句长」区间 + 一个「称呼」三路选择器。**」；L701「**`表达六维` 不是六个数**」。旁证 `量化层设计.md` L193–198 六行表。
- **⚠️ 计数口径两读（只报不改）**：**资产口径**＝连续量 5（非选择器维）＋选择器 1；**本表 `kind` 口径**＝标量 4（动作密度／比喻温度／自我暴露／主动）＋区间 1＋选择器 1。差异在**「区间维算不算标量」的措辞**：`变量定义.md` L556「### 二、五个标量 + 一个模式选择器」把句长区间也计入「五个标量」（故不提区间），而 `kind` 把区间另立一类。**本件按 `kind` 口径断言 4／1／1，并把连续量 5 一并打印**（判据输出里两个数都在）。

### ② 称呼＝三路选择器、**不是有序档位**（未见；术语表 L273／定义层 L646）
- **改前**：`types/expression.ts` 已把选项名收紧为 `'默认' | '直呼' | '防御式'`，但**没有任何可检面**能判「选项恰三名」「渲染出来的值落在三名内」「退化成序数」——旧的 `1|2|3` 形态在代码里**无处被拒**。
- **改后**：`core/expression.ts` 新增 `ADDRESS_FORM_CHOICES`（**唯一来源**，取自类型层联合）＋ `validateAddressSelector()`：第 6 维 kind 必须是 `selector`、选项**恰三名且互异**、**渲染结果必须落在三名之内**、且**出现数值／序数形态即抛**（`ExpressionsShapeError`）。
- **依据（原样句／位点）**：`术语表.md` **L273**「**`exp_address_form` 不是有序档位。**」；`定义层.md` **L646**「**所以它不是一个从远到近的标量,而是一个三路选择器。**」；`量化层设计.md` L198「**不是标量、不是有序档位**」。
- **未决（不自行判定）**：三条口径（`变量定义.md` L774–782 的三阈值分支）**不落本件**——三阈值是 **B 类未取值**（`spec-expression-derivation.md` §4 第 5 行「触发率本身(待定)」），本件**不新取值**。

### ③ 渲染出口形态（未见；L-15／L-19）
- **改前**：`renderExpression()` 的形态只由模板字符串隐式决定，**没有校验**能判「恰 1 行块名＋6 维行」「行＝编号 键名＝值」「行内无定性词」。
- **改后**：新增 `validateRenderedForm()`——首行必须是 `EXPRESSION_BLOCK_LABEL`、**行数恰 7**、每行匹配 `编号 键名＝值`、**行内无「高/低」**；行内出现定性词即抛。另：本模块**导出面仍为零写入口**（判据 EX-3 逐行扫 `export function *write|save|commit|update|set|put|append|create|delete|remove*` ⇒ 命中 0）。**文档示例注释里的 `6 称呼=1` 改为 `6 称呼=默认`**（原文与现行「选项名不是序号」相冲，属**修正既有示例文字**，不改任何行为）。
- **依据（原样句／位点）**：`team/theory-ledger.md` **L531–539**（L-15 六维正式键名与顺序，表在 L536–543）；**L617–618**（L-19「**不携带任何定性解释或「高/低」标签**」）。

## 二、断言与负控制（`app/selfcheck/check-miss-expr.mjs`；8 条结果 = 3 正式＋5 负控制）

- 正式：**EX-1**（分组表六行·同序同名·kind 口径 4／1／1·连续量 5·分组表**自维度表现算**·类型层三种数在场·维数钉在表长上）／**EX-2**（选项恰三名互异·无数值形态·第 6 维 kind＝selector·反例守卫在场）／**EX-3**（零写入口·行模板·单块名拼装·定性词守卫在场）。
- 负控制（**弄坏实现必须转 FAIL**）：**A** 第 2 维 kind 改 `interval` ⇒ EX-1 FAIL；**B** 选项表改 `['1','2','3']` ⇒ EX-2 FAIL；**C** 插入 `export function writeExpression` ⇒ EX-3 FAIL；**D/E 跑 dist 里的**真实现**：缺一维／乱序必抛 `ExpressionShapeError`（渲染返回值与行数 7 一并读）／选择器与出口校验正常不抛。**5/5 真报错**。
- ⚠️ **实现期踩到的坑（如实记）**：修 `validateDimensionGroups` 时首版「同序同名」判据写成**两边都从同一张表取组名**⇒ 恒等，`renderExpression` 一跑就抛「分组表与维度表不同序同名」（**判据自证恒真**）。现改为**逐维把表里的分组名与 `GROUP_OF_KIND[dimension.kind]` 对**，并保留「索引↔键名」对照。**D 这条负控制正是为看住这类恒真判据而加**。

## 三、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| `"$n" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` | **0** | 无输出（`app/dist/core/expression.js` 已出） |
| `"$n" app/selfcheck/check-miss-expr.mjs` | **0** | `[check-miss-expr] 8/8 passed`（3 正式＋5 负控制） |
| `"$n" app/selfcheck/check-all.mjs --filter miss-expr` | **0** | `{"total":73,"passed":1,"failed":0,"skipped":72,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":73,"passed":57,"failed":0,"skipped":16,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-expr/check-all.out.txt`） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- ⚠️ **计数口径**：简报写「69 项／54 过／0 失败／15 跳过」，本机实跑 **73 项／57 过／0 失败／16 跳过**——**这批在并行落件**，差异**只报不改、不推定**：本件新增一个被跑件（＋1 过），其余 ＋3 过／＋1 跳过来自**同期他单**（`check-miss-diary.mjs`／`check-miss-params.mjs`／`check-miss-init.mjs` 在场且被跑）。**总闸 failed＝0**。

## 四、未决项（不隐去；**不自行下「无影响」结论**）

1. **「五个标量」与「4 标量＋1 区间」的口径差**：本件按 `kind` 断言 4／1／1 并同时打印连续量 5；**哪个口径是正式说法由所有者／核验方裁**（本件不改 `变量定义.md`，也不改判据的 4）。
2. **`spec-expression-derivation.md` §2 第 3 条（下压优先）未取用**：`qa-expr-framework-rounds.md` §3 标其「**可用但须加注**」且与 §3 草案**先后待裁**（C1）⇒ 本件**不落**该项。
3. **三阈值分支、幅度上限、系数 `w`**：全部属 **B 类未取值**，本件**一个都不写**（`spec` §3.1／§3.2／§4）。
4. **`renderExpression` 新增了「每次渲染先过形状校验」**：这是**行为变化**（多一次 O(6) 检查）；是否会牵连既有调用方（`core/injection.ts`、`core/shell/presentation.ts`、`core/connect/flow.ts`、`core/plugin/host.ts`）**由核验方判**——本件只报「总闸 0 失败、`tsc` 无错」，**不宣称无影响**。
5. **写入口计数口径**：本件**未新增**（`core/expression.ts` 导出里的 `validate*` 全是判定、不写盘）；「恰 5 条写入口」的新旧计数**由核验方独立复核**。
6. **注释里 `6 称呼=1` → `6 称呼=默认`**：属**文档示例修正**（不改行为）；若核验方认为示例注释不该动，回滚这一行即可，判据不受影响。
