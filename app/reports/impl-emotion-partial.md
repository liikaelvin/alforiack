# impl-emotion-partial —— 情绪模块「部分实现」修正三条（C 类；**不动数值**）

- 单号：`c-emotion`；执行：dev-core。
- 依据件（**本单只读**）：`app/reports/design-diff-emotion.md`（判定 24 条）＋`app/reports/design-code-pending-master.md`（DD／AFA 片：部分／未见条目）。
- 选条口径（**本单自定，非所有者口径**）：`判定＝修代码` ∧ `不需要新取值`（取值属 B 类）∧ `形态落点可在情绪侧（`core/numeric`）落地`。
- 数值纪律：本单**不改任何既有数值、不新增任何常量/阈值**；需新取值的条目一律不选。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）；本工作区**不是 git 仓库**（`git rev-parse` ⇒ `fatal: not a git repository`）⇒ 无 diff/commit 可采。
- **行号更正（如实记）**：依据件把条目 2、3 的原样句记在 `派生量与动力学.md` L662–665／L723–725；本单实读，**原样句在 L666–667／L725–727**，下表按**实读行号**引用。

## 指纹（`sha256_16`＝前 16 位十六进制；本单改动件）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/numeric/decay.ts` | 9852 | 207（原 159） | `39653cb6d4b4e058` |
| `app/src/core/numeric/dynamics.ts` | 7230 | 154（原 129） | `676f7d6c3a2d4567` |
| `app/src/core/numeric/eight-steps.ts` | 12279 | 279（原 214） | `5ef3eadd3443e1be` |
| `app/src/core/numeric/index.ts` | 4694 | 140（原 138） | `b234ac5850916cb9` |
| `app/selfcheck/check-emotion-partial.mjs`（新） | 10567 | 175 | `5e561aaacd1d78b9` |

（本报告自身**不在此表内自指**；`app/src/types/emotion.ts` 在本单写域内但**未改**。）

## 〇、写域偏离（**如实报，请核验方优先看这一节**）

声称写域＝`app/src/core/numeric/**`、`app/src/types/emotion.ts`、`app/selfcheck/check-emotion-partial.mjs`、`app/reports/impl-emotion-partial.md`、`_tmp/impl-emo-partial/**`。实际**额外动了两处，都在写域外**：

1. **`app/dist/**`（构建产物）**：跑 `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（`outDir: dist`）⇒ 重写 `app/dist/core/numeric/{decay,dynamics,eight-steps,index}.{js,d.ts,js.map}`。**没有**获得扩写域批准（子会话不能向所有者提问）⇒ 偏离**未经授权**，请核验方按越界处理或追认。理由：新机检件按既有惯例 `import` `app/dist/**`（`check-mememo.mjs` 同法），不重建 dist 则新符号不可见。
2. **`app/data/code-health.json`**：`check-code-health.mjs` 的**默认输出路径**（`writeFileSync(jsonOut, ...)`），非我手改。

`_tmp/impl-emo-partial/**` **未使用**（本单不需要暂存件）。

## 一、逐条：改前 → 改后 ＋ 依据

### 条目 1 · 衰减率的**四因子合式**（`r_基础 × 非对称性 × m(焦虑) × m(世界)`）

- 依据（原样句）：`感情更新机制.md` **L905**「> `衰减速率 = r_基础(分维) × 非对称性(感情基础值) × m(焦虑) × m(世界)`。」；同式另见 `参数清单.md` **L795** 代码块「实际衰减率 = r_基础 × 非对称性(感情基础值) × m(依恋焦虑) × m(世界:雨)」；两个调制因子在参数表在册＝`参数清单.md` **L239**（#45「焦虑对衰减的调制」）／**L240**（#46「世界对衰减的调制｜雨 → 变慢」）。
- 判定出处：`design-diff-emotion.md` 表行 4（`感情更新机制.md:905` ↔ **缺失／修代码／高**）；同件 `design-code-dynamics-derivation.md:37` 记「衰减计算链无焦虑因子」。
- 改前：`app/src/core/numeric/decay.ts` **只有**「按维度分组的单因子衰减」（`decayDimensions`，末行 L159）；前两因子在 `structure.ts:75 asymmetryMultiplier`／`approved-config.ts` 有落点，**后两因子只在 `param-ranges-derived.ts` 的区间登记里**（`mod_anx_on_decay_multiplicative`／`mod_world_on_decay`），`decay.ts` **无 anx／world 入参、无合式**。
- 改后（**补**，不改既有函数）：新增 `ModulatedDecayRateInputs`（`decay.ts` **L157–172**）＋ `modulatedDecayRate(inputs)`（**L174–194**）：四因子**相乘**，四个因子**全部由调用方给**；缺任一因子 ⇒ `undetermined`，**不补 1、不补默认值**（补 1 等于伪造「该因子不存在」）。本单**不填** `m(·)` 的形状与取值。
- 机检：`E1-a`（乘式，期望值写在本文件）／`E1-b`（逐个缺一）＋两条负控制。

### 条目 2 · 冲击阈值随状态**两向**调制（焦虑 ↓、**回避 ↑**）

- 依据（原样句）：`派生量与动力学.md` **L666**「| **依恋焦虑高** | **下移** | 对威胁线索的注意偏向……」／**L667**「| **依恋回避高** | **上移** | 去激活——她压低信号的登记 |」（节标题 L656「## 8.2 但还剩一点真内容:阈值随状态下移」）。
- 判定出处：`design-diff-emotion.md` 表行 8「`dynamics.ts:109–114 thresholdUnderAnxiety(…)` 入参**只有 anxiety**，回避侧无参数位 ⇒ 缺失／修代码／中」。
- 改前：`thresholdUnderAnxiety(thetaBase, thetaMin, anxiety, shift)` 只吃焦虑，且返回值被钳在 `[θ_min, θ_base]` ⇒ **回避高也上不去**（`thetaBase` 就是上界）。
- 改后（**改**＝替换该函数的签名与函数体，旧行为分支逐字保留）：新增**可选**第 5 参 `rise?: ThresholdRiseByAvoidance`（`{ avoidance, shiftUp, thetaMax }`，接口在 `dynamics.ts` **L109–118**，函数体 **L125–154**），补出回避侧参数位。
  - 不传 `rise` ⇒ 走旧分支：`Math.min(Math.max(attacked, thetaMin), thetaBase)`（**旧 4 参调用点不需要改**——`check-stage3b.mjs` 的 4 参调用按此分支走）。
  - 传 `rise` ⇒ 上界改由 `rise.thetaMax` 守：`lifted = attacked + rise.shiftUp(rise.avoidance)`，再钳 `[θ_min, θMax]`。
  - `shiftUp` 或 `thetaMax` 缺失 ⇒ `undetermined`（**不退回 θ_base、不自造上界**——上移的**形状与上界文档都没给**）。
- 机检：`E2-a`（上移 0.6＋0.2＝0.8）／`E2-b`（两种缺法）／`E2-c`（旧 4 参路径的下界与上界）＋三条负控制。

### 条目 3 · 八步**第 5 步**接线（连续式 ＋ 离散冲击封顶）

- 依据（原样句）：`派生量与动力学.md` **L725–727**（九、完整更新式代码块）
  「5. 滑动窗口统计 ──▶ 感情六维 ／ 连续:  `s·k·g(d) − d·r` ／ 离散:  冲击(θ 被焦虑调制,C 封顶)」。
- 判定出处：`design-diff-emotion.md` 表行 6「`eight-steps.ts:123–134 DEFAULT_CODE_STEPS` **只有 4、6 两步**；`affectionContinuousStep`／`capImpactSteps` 无生产调用点 ⇒ 缺失／修代码／高」。
- 改前：`DEFAULT_CODE_STEPS` 无 `5` ⇒ `runEightSteps` 对第 5 步一律返回「公式未逐式转述 ⇒ 需由调用方注入实现」；已实现的 `affectionContinuousStep`／`capImpactMagnitude`／`capImpactSteps` **零生产调用点**（`grep`：只有 `index.ts` 的重导出）。
- 改后（**补** `5:` 处理＋两个入参接口（`eight-steps.ts` L130–156／处理函数 L167–196）；**改** 文件头注释第 3 条：把「第 2、3、5 步」改成「第 2、3 步」，把第 5 步移进「式子已载、直接实现」档）：
  - 连续通道：逐维 `affectionContinuousStep({ s, d, rate, beta, gain })`（＝`s·k·g(d) − d·r`）；
  - 离散通道：`capImpactMagnitude(intensity, capC)` ＋ `capImpactSteps(steps)`；
  - **`β`／`k`／`r`／`C`／`s` 一律由调用方给**；缺 ⇒ `undetermined`（`findings` 汇总，**不填数**）。
- 机检：`E3-a`（两维连续值按 `g(d)=1/(1+βd)` 独立复算 ＋ `C` 封顶 5→1、档数封顶 9→3）／`E3-b`（缺入参 ⇒ undetermined）＋两条负控制。

## 二、断言与负控制（≥2）

`app/selfcheck/check-emotion-partial.mjs`：**判据 16 条**（其中**负控制 8 条**），全 PASS，单跑 **exit 0**。
负控制的做法与 `check-code-health.mjs` 同法：**同一条判据**既喂真模块（期望 `true`）、又喂一个**错形状桩**（期望 `false`）；桩不报 `false` ⇒ 该行判 FAIL。

另做 **3 条真回退实测**（把源码改回错形状 → 重建 dist → 跑同一件）：

| 回退（临时改源码） | 读数 |
|---|---|
| 条目 1 乘式 → 加式 | `FAIL E1-a`；`[check-emotion-partial] 13/16 通过`；exit **1** |
| 条目 2 上界 `thetaMax` → 旧 `thetaBase` | `FAIL E2-a`；`15/16`；exit **1** |
| 条目 3 `β` 钉成 0（＝丢掉 `g(d)` 形状） | `FAIL E3-a`；`13/16`；exit **1** |

3 条回退**已全部还原**（`grep -n "临时" app/src/core/numeric/*.ts` ⇒ 无命中）并重建 dist，还原后 16/16、exit 0。

> 说明（不宣称等价）：条目 1、3 的回退实测**分别单独**做过（条目 2 与 1＋3 曾同批），故上表读数行的分母是当批实际条数；每条回退都**真把对应判据打成红**。

## 三、未选条目与原因（如实登记）

| 依据件条目 | 为什么不选 |
|---|---|
| `感情更新机制.md:753–764`「这条边**必须有饱和（或上限）**…具体上界待定」 | **上界值待定 ⇒ 属 B 类**（我不自定数值） |
| `派生量与动力学.md:546–556` 回避「收敛快慢」双通道（`rate_attach_avo_internal`／`_expression` 在册、无收敛实现） | 双通道的**收敛式与两层数学关系文档未载**（只给「表达层快／内部层慢」）⇒ 属「口径不由我定」，本单不代拟 |
| `派生量与动力学.md:586–594`「`g(d)` 是全层通用」 | 依据件自判「**先不管**（中）」，不是「修代码」；且情绪层是否乘同一 `g` 涉及公式落位（越出本单口径） |
| `派生量与动力学.md:643`「阈值 θ＝0.9」↔ 在册 `impact.theta.base = 0.6` | 是**改文案 vs 改数值**的对撞，属所有者裁定（D 类），且改数值＝B 类 |
| `派生量与动力学.md:512` 回归式无生产调用点（`regression.ts`） | 与「第 5 步的 `d·r` 回复项」两条并存、互不调用；**选哪条作生产路径**文档未裁 ⇒ 不由我定 |
| `派生量与动力学.md:616–618` `β_emo > β_aff` 方向冲突（依据件 D1） | 已批准数值与资产口径的正面冲突 ⇒ **D 类**（所有者裁改哪边） |
| `派生量与动力学.md:431` 十维静息值未落 | 需**点值** ⇒ B 类 |

## 四、回归读数（本单实测，改动后）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建） |
| `$n app/selfcheck/check-emotion-partial.mjs` | 0 | `[check-emotion-partial] 16/16 通过`（负控制 8 条全读 `false`） |
| `$n app/selfcheck/check-code-health.mjs` | 0 | `[check-code-health] …文件=150；函数=390；写入口=5`；6 条红线全 PASS；**failed=0**；债额=3（未增）；7 条负控制全「有效」 |
| `$n app/selfcheck/check-all.mjs` | 0 | `{"total":52,"passed":39,"failed":0,"skipped":13,"exit":0,"failures":[]}` |

**基线对照**（改前实测）：`check-all` ＝ `{"total":50,"passed":37,"failed":0,"skipped":13,"exit":0}`。
⇒ `total` ＋2＝**本件 ＋1**（`check-emotion-partial.mjs`）**＋并行单的 1 件**（`app/selfcheck/check-world-partial.mjs`，13:17 落盘，**非本单产物**，本单未改它）；`failed` 仍 0。

## 五、未决项（交给接线／所有者／核验方）

1. **四因子的取值与 `m(·)` 形状未接**：本单只落「乘式骨架」；`m(焦虑)` 的**乘性 vs 抑制比例**两分支仍待裁（`param-ranges-derived.ts` 该条 `note` 自标「本单不代裁」），取值属 B 类。
2. **第 5 步的状态键名 ≠ 规格表字段名**：处理函数读 `affectionInputs`／`impact`，而 `EIGHT_STEPS[5].inputs` 仍写 `['window','g','beta','theta','capC']`；**规格表未改**（改它＝改口径，不属本单）。
3. **第 5 步未接 θ**：冲击阈值仍只在 `thresholdUnderAnxiety` 一侧（条目 2 的落点）；θ 的取值与「0.9 vs 在册 0.6」的对撞未裁。
4. **回避上移的形状与上界**：文档只给方向 ⇒ 本单做成**入参**（`shiftUp`／`thetaMax`），缺则未定；**不是**本单能定的口径。
5. **未跑的总闸外件**：`check-stage3b.mjs`（在册 4 参调用者；含写操作、写域外）**未跑**；旧 4 参路径由 `E2-c` 覆盖。`check-dist-sync.mjs`（含 spawn）等亦未跑。
6. **写域偏离未获授权**：见第〇节（`app/dist/**` 重建、`app/data/code-health.json` 由检查件自写）。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**。条款解释权在所有者。
