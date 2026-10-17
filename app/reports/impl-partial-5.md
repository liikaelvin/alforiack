# impl-partial-5 —— C 类「部分实现」第 5 条：`g(d)` 全层通用（情绪层也用）

- 单号：`partial-5`；执行：dev-core。骨架先落（源件＋判据件＋本件三件空壳），后补实现，末尾构建＋自跑。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-5.mjs`、本件、`_tmp/partial-5/**`。**动了 5 件**：新件 `app/src/core/numeric/inertia-layer.ts`（60 行）、新件 `app/selfcheck/check-partial-5.mjs`（158 行）、`app/src/core/numeric/eight-steps.ts`（补 1 处 import ＋在对象末尾追加第 2 步入口，**既有行一字未改、行号不移**）、`app/src/core/numeric/index.ts`（追加导出）、`_tmp/partial-5/pre-measure.mjs`＋`pre-measure.txt`（改前实测留痕）。本件。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（锚回主表，先查再声称）

- 主表锚：`app/reports/design-code-pending-master.md` **L57** 行内逐字 `L586~L594︱P｜g(d) 全层通用：情绪层也用｜/`（态 `P`＝部分实现；落点栏 `/`）。
- 源片锚：`app/reports/design-code-dynamics-derivation.md` 同条逐字「`g(d)` **全层通用**：情绪层也用（L586–594）｜函数本身不分层（`:35` 入参只有 displacement/beta）；但情绪层无调用点——`grep softConstraint` 仅 define/export 与 `eight-steps.ts:74` 的**文字** `headline`｜部分（差：函数通用，情绪层的接线未见）」；同片 L66 行「`app/src/core/numeric/decay.ts:141` 调用面无」。
- 资产锚（逐字，代码头注释已抄录）：`派生量与动力学.md` **L586**「## 7.2 位移刚度是系统级的,情绪层也用」／**L591**「所以:**`g(d)` 是全层通用的。**」／**L595**「| 情绪 | **用** | "小事推得动,大情绪很难再推高"——这是对的 |」／**L607**「## 7.3 分层的是参数 `β`,不是机制」／**L610** 式 `g(d) = 1 / (1 + β·d)`／**L614–L617** 表（情绪 β 小／感情 β 大）。
- 选条口径（**本单自定，非所有者口径**）：态＝部分实现 ∧ 判据＝接线／结构 ∧ **不需要新取值**（β 与速率都是未定输入，一律由调用方给）∧ 落点在写域内 ∧ 不与前四条重复（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存）。本单**未新增任何数值常量／阈值／样本量**。

## 一、它原来缺什么（改前实测，不是推定）

留痕：`_tmp/partial-5/pre-measure.mjs` → `_tmp/partial-5/pre-measure.txt`（下述读数改前当场跑出，退出码 0）。

| # | 实测（改前） | 读数 | 说明 |
|---|---|---|---|
| A | `softConstraint` 定义处 | **1 份**（`dynamics.ts`） | 机制本身在 |
| B | 全 `app/src` 内 `softConstraint(` 出现 | **2**（`dynamics.ts:35` 定义、`:56` 实现调用） | — |
| C | `dynamics.ts` **以外**的调用点 | **0** | 「感情层在用、情绪层没用」＝源片那句「情绪层无调用点」 |
| D | 「层」这一档入口（`layerContinuousStep`／`INERTIA_LAYERS`） | **0 件** | 双层同一机制没有可判形态 |
| E | 第 2 步（情绪层）空状态实跑 | `status=undetermined` | — |
| F | 第 2 步**给了** `emotionInputs` 后 | 仍 `status=undetermined` | 情绪层根本没有 `g(d)` 接线（不是缺值，是缺通路） |
| G | `dynamics` 导出面 | 8 个，全部**不分层** | 无「按层取 β」的入口 |

⇒ 缺的是**情绪层的调用点**与**「一层一 β、机制一份」的可判形态**；`g(d)` 形状与两份 β 的 id（`inertia.beta_emo`／`inertia.beta_aff`）都已在册，本单不取任何新值。

## 二、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/numeric/inertia-layer.ts`（**60 行**，≤60）：
   - `INERTIA_LAYERS = ['emotion','affection']`（L593–L595 的表两行）；
   - `LAYER_BETA_ID`／`LAYER_RATE_ID`：层 → **既有**未定 id（`inertia.beta_emo`／`inertia.beta_aff`、`emo.decay_rate`／`aff.regression_coefficient`）——分层体现在**参数 id**，不另造 id；
   - `layerContinuousStep(layer, inputs)`：**两层共用同一份 `softConstraint`**，按层取 β 与速率 id；缺 β／速率 ⇒ `undetermined(既有 id)`，缺 `k` ⇒ `undeterminedBecause`（`inertia.push_gain_k` 是**在册值**、不在未定输入登记表，落 `undetermined(id)` 会抛）——**不补 1、不补默认值**；未知层 ⇒ **真抛错**；
   - `inertiaLayerViolations(decl)`／`assertInertiaLayers(decl)`：两层都要有调用点 ＋ 机制只能一份，违例逐条具名。
2. **接线（消费者）** `app/src/core/numeric/eight-steps.ts`：在 `DEFAULT_CODE_STEPS` **对象末尾追加键 `2`**（第 2 步＝情绪层），每维一次 `layerContinuousStep('emotion', …)` ⇒ `推动 = s·k·g(d_emo)`；缺 `emotionInputs` ⇒ `undetermined`（不填数）。**说明**：本步只交出**惯性通道**，其余三加项（评价映射／记忆注入／感知调制）仍按原样由调用方注入 —— 与既有第 5 步「连续通道给了、冲击可缺」的写法同构，**不声称第 2 步已整体实现**。
3. **行号稳定**：该件 `import` 与既有行合并在同一行、追加块放在对象**末尾**（`5: (state) => {` 仍在 **L167**）——因为 `app/selfcheck/check-miss-debug.mjs` 的 BASELINE 逐行校准了这一行；首版插入点在 `4:` 之前曾使该件 `① FAIL`，改为末尾后 `4/4` 复原（如实记，非「无影响」断言）。
4. `app/src/core/numeric/index.ts`：追加 `inertia-layer` 的 7 个值导出 ＋ 3 个类型导出（汇总面接上）。
5. **既有实现一字未改**：`dynamics.ts`／`decay.ts`／`structure.ts` 未改。

**写入口纪律**：新件内 `node:fs`／`writeFileSync|mkdirSync|appendFileSync` 命中 **0**；总闸 ⑥ `写入口=5`（实跑，见 §四 第 3 行）。

## 三、断言与负控制（被测＝`app/dist/core/numeric/inertia-layer.js`；交叉件＝`dynamics.js`、`eight-steps.js`、两份 md）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错／判据必须 false**，实跑 PASS） |
|---|---|---|
| P1 机制只有一份 | 同参数下情绪层与**既有** `affectionContinuousStep` 逐位同值（`0.894090909090909`），且等于判据件自算的 `s·k·g(d)−d·r` | — |
| P2 分层的是 β／速率 | 四个 id 均**在册**；情绪取 `inertia.beta_emo`＋`emo.decay_rate`、感情取 `inertia.beta_aff`＋`aff.regression_coefficient`（按登记表的 `reason` 逐条比对，不比对自陈字符串） | — |
| P3 缺项不填数 | 缺 `k` ⇒ `undetermined` 且点 `inertia.push_gain_k`；`softConstraint` 与判据件自算式逐位同值 | — |
| P4 接线 | `app/src` 内真有消费者（`numeric/eight-steps.ts`、`numeric/index.ts`）；第 2 步给 `emotionInputs` 实跑 **resolved** 且值＝自算式；空状态 ⇒ `undetermined` | **NC5** 第 2 步错形状桩（推动**没有** `g(d)`）⇒ 同一判据必须 `false`（实得 `0.985`，判据 `false`） |
| P5 锚可检索 | 主表 `L586~L594︱P｜g(d) 全层通用：情绪层也用` ＋ 资产 L591／L595 句均可检索 | — |
| P6 判据正向不空跑 | 合法声明 ⇒ `violations=[]`、`assert` 不抛 | **NC1** 未知层 `hair` ⇒ 抛且点「未知层」＋`L586–L597`；**NC2** 只声明感情层 ⇒ 抛且点「层「emotion」未见 g(d) 调用点」；**NC3** 机制 2 份 ⇒ 抛且点「机制必须只有一份」；**NC4**＝负控制的负控：合法值必须**不**报错 |

- 五条负控制**各自抓到自己的坏样本**（报错文本分别含「未知层」／「层「emotion」未见」／「机制必须只有一份」；NC5 是「判据必须 false」型），不是被同一句兜住。

## 四、命令与读数（全部本单末尾当场跑）

| # | 命令 | 退出码 | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-5.mjs` | **0** | `[check-partial-5] 13/13 通过`（含 5 条负控制） |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=369；函数=842；写入口=5`；⑥ `条数=5;期望=5`；①–⑥ 全 PASS，负控制 7 条全有效 |
| 4 | `$n app/selfcheck/check-miss-debug.mjs`（逐行校准件，防行号漂移） | **0** | `4/4 passed；负控制有效 3/3`；L167 仍逐字 `  5: (state) => {` |
| 5 | `$n app/selfcheck/check-emotion-partial.mjs`（第 5 步同族，防回归） | **0** | `16/16 通过` |
| 6 | `$n app/selfcheck/check-all.mjs`（总闸） | **0** | `total=171, passed=148, failed=0, skipped=23`（上轮基线 170／147／0／23 ⇒ **+1 件／+1 过**＝本单新判据件） |

- **首跑如实记**：本单首版把第 2 步入口插在 `DEFAULT_CODE_STEPS` 的 `4:` 之前，`check-all` 曾见 `failed=1`（`check-miss-debug` ①，因 `5: (state) => {` 被挤到 L169）；改到对象末尾、import 合行后 L167 复原，单跑与总闸均 `exit 0`。**跳过 23 项 ≠ 通过**。

## 五、指纹（`sha256_16`＝前 16 位）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/numeric/inertia-layer.ts`（新） | 60 | `90c9e6c137baed5c` |
| `app/src/core/numeric/eight-steps.ts` | 371（原 354，+17） | `ff76c8a6919b9e38` |
| `app/src/core/numeric/index.ts` | 309（原 299，+10） | `7fece281ab1b0379` |
| `app/selfcheck/check-partial-5.mjs`（新） | 158 | `de3d93e9a7b76ff7` |
| `app/dist/core/numeric/inertia-layer.js`（构建产物） | — | `20e14bdd66472192` |
| `派生量与动力学.md`（只读，未改） | — | `75848f56f7c45837` |
| `app/reports/design-code-pending-master.md`（只读，未改） | 124 | `119d1e8a027bd169` |

## 六、未决项（不自证、不代裁）

1. **老债（非本单引入，未改）**：`dynamics.ts:54` 的 `undetermined('inertia.push_gain_k')` 与 `:77` 的 `undetermined('aff.drift_coefficient')` 两个 id **不在** `UNDETERMINED_INPUTS` 登记表 ⇒ 走到该分支会抛「未登记的未定输入 id」。已在 `app/reports/datum-consistency-scan.md` L774／L790 记为旧债。本单新件**绕开**这两个 id（`k` 走 `undeterminedBecause`、感情层速率用**在册**的 `aff.regression_coefficient`），但**未改** `dynamics.ts`（改它属修旧债、超出本单口径，留给所有者裁）。
2. **第 2 步只接惯性通道**：三加项（评价映射／记忆注入／感知调制）仍由调用方注入；本单未实现、也未声称实现。
3. **β 的取值**：`inertia.beta_emo`／`inertia.beta_aff` 在 `undetermined.ts` 标「数值未定」，而 `dynamics.ts` 头注释提到「值提案已批准（`β_emo=0.5`／`β_aff=0.2`）」——两处口径**不一致**，本单**不取值、不裁决**，只要求调用方传入。
4. 总闸 `+1／+1` 增量归属＝本单新判据件 `check-partial-5.mjs`，未逐件核他人增量。
