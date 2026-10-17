# impl-partial-1 —— C 类「部分实现」第 1 条：用途三选（内部计算／验证／显示已删）

- 单号：`partial-1`；执行：dev-core。骨架先落（本件＋`app/selfcheck/check-partial-1.mjs`），后改代码，再跑构建与回归。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-1.mjs`、本件、`_tmp/partial-1/**`；**只动了 1 个源件**（`app/src/core/numeric/eight-steps.ts`），写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（锚回主表）

- 主表锚：`app/reports/design-code-pending-master.md` **L56**（DD 片第 2 条）逐字 `L60~L62︱P｜用途三选：内部计算／验证／显示已删｜/`
- 源片锚：`app/reports/design-code-dynamics-derivation.md` **L10** 逐字「用途三选：内部计算／验证／**显示已删**（L60–62）｜`eight-steps.ts:82` 把派生三项列进第 6 步产出；无 `//状态` 类指令（`grep 状态指令` 无命中）｜部分（差：用途未分级，只登记为一步产出）」
- 资产锚：`派生量与动力学.md` L56–L62（三行表 ＋ L62「**注入不在其中。**」）——L57「| **内部计算** | `exp_metaphor_warmth` 读 `emo_valence`;`exp_gesture_density` 读 `emo_ambivalence` |」；L58「| **验证** | 四象限分类、阶段判定——可离线验收的结论 |」；L60「| ~~**显示**~~ | ✅ **本轮删除** —— `//状态` 类指令已废(管理员只能扫墓) |」
- 选条口径（**本单自定，非所有者口径**）：三态＝部分实现 ∧ 判定＝修代码 ∧ **不需要新取值** ∧ 落点在写域内。本单**未新增任何数值常量／阈值／样本量**。

## 一、它原来缺什么（改前实测，不是推定）

1. **「用途」这一档在源件里根本不存在**：`grep -rn "用途三选\|注入不在其中\|USAGE_KIND" app/src --include=*.ts` ⇒ **0 命中**（改前）。
2. **第 6 步派生量只作为「一步的产出」登记**：源件 `EIGHT_STEPS[5].outputs` 逐字 `['attachSecurity', 'stage', 'asymmetry']`、`requirement` 逐字「三项都是派生,不得当成可自由填的独立参数」——**有「不许当状态写」，但没有「用途是什么」**；这正是源片 L10 写的「差：用途未分级，只登记为一步产出」。
3. **两个禁令（`显示` 已删 L60／`注入` 不在其中 L62）没有任何机器可判形态**：既没有合法用途集，也就没有一个能真报错的判据——把某量标成「显示」或「用作注入」在代码里**无人拦**。

## 二、改了什么（「补」，非「替换」）

`app/src/core/numeric/eight-steps.ts`：**只在文件末尾追加 59 行**，既有 265 行**一字未改**（`EIGHT_STEPS`／`DEFAULT_CODE_STEPS`／`runEightSteps` 全文原样）。

补的四件：
- `UsageKind`／`USAGE_KINDS`：合法用途恰两行＝`内部计算`／`验证`，**每行带原样句引文与出处行号**（L57／L58）。
- `RETIRED_USAGES`：`显示`（L60 逐字「✅ **本轮删除** —— `//状态` 类指令已废(管理员只能扫墓)」）／`注入`（L62 逐字「**注入不在其中。**」）——**登记成「不是用途」，不是登记成第三个合法用途**。
- `DERIVED_USAGE`：第 6 步派生量的用途登记。**只登资产点名的**：`stage → 验证`（L58「阶段判定——可离线验收的结论」）；资产 L56–L62 **未点名**用途的 `attachSecurity`／`asymmetry`／`familyByAmbiguity` 一律 `usage: null` ＋ `note` 以「未取值：」开头，**不代填**（`未取值`）。
- `usageViolation(id, usage)`／`assertUsageGrading(specs)`：合法用途 ⇒ `null`；`显示`／`注入`／三选之外各自**具名报错**；无用途又未标「未取值」⇒ 报错（**不得静默留空**）。不合 ⇒ `throw`（沿用同目录 `affection-read-face.ts` 的「真报错」写法）。

**写入口纪律**：`app/src/core/numeric/eight-steps.ts` 内 `node:fs` 命中 **0**、`writeFileSync|mkdirSync|appendFileSync` 命中 **0**；总闸 ⑥「写入口恰 5 条」实跑仍 `条数=5`。

## 三、断言与负控制（`app/selfcheck/check-partial-1.mjs`，新件；单进程、零 spawn、只读；被测＝`app/dist/core/numeric/eight-steps.js`）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错**，实跑 PASS） |
|---|---|---|
| U1 三选口径 | 合法用途 `["内部计算","验证"]` 恰两条；非用途 `["显示","注入"]`；引文非空 | — |
| U2 逐条登记 | 第 6 步每个产出都有登记（缺登记 `[]`）；`stage:验证`、其余 `null`＋`未取值`；真表过校验不抛 | NC1 用途「显示」⇒ 抛「不合法（✅ **本轮删除** …；L60）」；NC2 用途「注入」⇒ 抛「不合法（**注入不在其中。**；L62）」；NC3 无用途又未标「未取值」⇒ 抛「不得静默留空」 |
| 反空跑 | NC4 合法用途「内部计算」⇒ `usageViolation` 必须返回 `null`（负控制的负控，防「一律报错」的假阳性判据） | — |

- 三条负控制**各自抓到自己的坏样本**（报错文本分别含「本轮删除」／「注入不在其中」／「未取值」），不是被同一句兜住。

## 四、命令与读数（全部本单末尾当场跑）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-1.mjs` | **0** | `[check-partial-1] 11/11 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=342；函数=790；写入口=5`；①–⑥ 全 PASS，负控制 7 条全有效 |
| 4 | `$n app/selfcheck/check-emotion-partial.mjs`（同目录既有件，防回归） | **0** | `[check-emotion-partial] 16/16 通过` |
| 5 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `total=156, passed=133, failed=0, skipped=23` |

- 总闸**首跑**曾见 `failed=1`（`check-dist-sync.mjs`）；该件**单跑 exit 0**（`[dist-sync] PASS —— 一一对应=true`），次跑总闸即 `failed=0` ⇒ 判为并行同伴构建期读到中途 dist 的**瞬时读数**，非本单改动所致；如实记，不下「无影响」结论。

## 五、指纹（`sha256_16`＝前 16 位；一栏在写后当场复算）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/numeric/eight-steps.ts` | 339（原 280，**+59**） | `51ed792d80b2a18f` |
| `app/selfcheck/check-partial-1.mjs`（新） | 67 | `c747c70fd42cbb61` |
| `app/reports/impl-partial-1.md`（本件） | 67 | `c20f2d0055d7bd9c`（＝把该格换成占位符后自算；含该格无法自指） |

## 六、未决项（交所有者裁，本单不替定）

1. `attachSecurity`／`asymmetry`／`familyByAmbiguity` 的**用途仍未载**（资产 L56–L62 只点名「四象限分类、阶段判定」，未点名这三个量本身）⇒ 现落 `未取值`，**不推定**。若所有者认定「四象限分类用到 `aff_security` 即算『验证』」，那是**口径裁定**，本单不做。
2. 本表只覆盖**第 6 步**派生量（源片落点 `eight-steps.ts:82`）；其余派生量（如 `emo_valence`、`aff_stage` 之外的派生项）是否逐条补用途，属扩面决定，本单未扩。
3. 「用途三选」是否要下沉到数据件（如 `parameters.json` 逐行加 `usage` 列）——本单只落代码侧判据，未碰数据件。
