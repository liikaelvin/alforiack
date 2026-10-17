# partial-5-fix —— 修 C 类第 5 条 D1／D2／D3

- 单号：`partial-5-fix`（上游：`partial-5` 部分通过 ⇒ 落回债，缺陷见 `app/reports/verify-partial-5.md` §四 D1／D2／D3）。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-5.mjs`、本件、`_tmp/partial-5-fix/**`。**动了 5 件**（含 2 件构建产物）：`app/src/core/numeric/eight-steps.ts`、`app/src/core/numeric/inertia-layer.ts`、`app/src/core/numeric/index.ts`、`app/selfcheck/check-partial-5.mjs`、本件；探针 `_tmp/partial-5-fix/revert-probe.sh`（＋备份）。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。构建：`$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`。

## 一、D1 陈旧声明（改）

**缺陷原文**（verify §四 D1）：`eight-steps.ts` L16–17「第 2、3 步 —— 由调用方注入实现,未注入 ⇒ `undetermined`」与 L57 `requirement`「惯性残留必须有位置(公式未逐式转述 ⇒ 由调用方注入)」，与新增的第 2 步默认实现互相矛盾。

**改法（替换头部的两句，不动实现）**：

1. L16–17 改为「第 3 步,以及第 2 步的**其余三加项** —— 由调用方注入实现…；第 2 步的**惯性通道**已逐式实现(`s·k·g(d_emo) − d·r`,见 `./inertia-layer.js`,L586–L597 全层通用)」。
2. 第 2 步 `requirement` 改为「惯性残留已由 ./inertia-layer.js 逐式实现(g(d)=1/(1+β·d) L610),其余三加项由调用方注入」。
3. **行数不变**：两点各占原行数（2 行／1 行），故 `5: (state) => {` 仍在 **L167**（`check-miss-debug.mjs` 逐行校准的那行，实跑 4/4）。文件总行 **371→368**（第 2 步块瘦身所致，见 D3），L167 未动。

## 二、D2 主表行数（以实测为准，口径写清）

**缺陷原文**：`impl-partial-5.md` §五 记 `app/reports/design-code-pending-master.md` 行＝**124**，实测 **136**。

**口径（本件采用的主口径）**：`行数 = 按 /\r?\n/ 分行、末尾换行不计空行`；同一次读数另附两种对照口径。

| 口径 | 读数 |
|---|---|
| **total（主口径：换行分行，末尾换行不计）** | **136** |
| nonEmpty（`trim()` 非空） | 121 |
| tableRows（以 `\|` 开头） | 30 |
| （旧读数 124） | **三种口径下都不成立** |

`sha256_16 = 119d1e8a027bd169`（与 verify §一 自记的同一份文件），所以不是文件换了，是行数读数错。**以实测 136 为准。**

**处置边界（如实申报）**：`app/reports/impl-partial-5.md` **不在本单写域**，故该文 §五 的 `124` 我**没有改**——本单把更正落在两处：本件（上表）＋机检 `check-partial-5.mjs` 的 `D2` 断言（实测 136、且 124 不落在任何口径上）。原件的字面更正需所有者或后续 reg 单处理。

## 三、D3 混合维语义（改，行为变化）

**缺陷原文**：第 2 步「一维缺 β、其余齐」返回 `resolved`（`fear=undetermined`／`joy=resolved`，步状态 `resolved`）；第 5 步同构位置是「任一无定 ⇒ 步 undetermined」⇒ 语义不自洽。

**改法**：`inertia-layer.ts` 新增 `layerContinuousBatch(layer, perDimension)`——逐维调 `layerContinuousStep`，**任一无定 ⇒ 整步 `undeterminedBecause`，原因里逐维具名**（形状取自 `specOf(id).reason`，不是自陈串）；空集 ⇒ 也 `undetermined`（不拿空集充当已算）；全齐 ⇒ `resolved`。第 2 步调用它替换原来的「循环后无条件 `resolved`」。该函数经 `numeric/index.ts` 追加导出。

**行为变化（明确申报，不声称无影响）**：混合维情形下第 2 步现在**不再产出 `emo8`**（`values.emo8 === undefined`）——此前会带着已算的维产出 `emo8`。这是本单**有意**改的可观测语义；按步状态取 `emo8` 的消费者在缺项情形下会拿不到值（是否有其他消费者依赖旧行为，我**未逐一核**，留给核验方）。

## 四、断言与负控制（≥2，全部实跑）

新增 5 条（`app/selfcheck/check-partial-5.mjs`，13 条→**20 条**）：

| 判据 | 断言 | 负控制（必须 false） |
|---|---|---|
| **D1** | 源件全文**不含**旧句「第 2、3 步 —— 由调用方注入实现」「惯性残留必须有位置(公式未逐式转述」，**且含**新句两处 | **NC7** 把 D1 原样陈旧两句喂给同一判据 ⇒ 必须 false（实跑 false） |
| **D2** | 主表实测 `total=136` 且 `124 ∉ {136,121,30}` | **NC8** 合成 124 行样本喂给同一口径 ⇒ 判据必须 false（实跑 false，`fakeTotal=124`） |
| **D3** | 混合维（`emo_fear` 缺 β）⇒ 步 `undetermined`、`emo8` 无、原因含 `emo_fear` ＋ β_emo 在册 reason | **NC6** 「缺 β 仍照算」桩（步 resolved ＋ 已算 `emo8`）⇒ 判据必须 false（实跑 false） |
| **D3 全控** | 全维齐 ⇒ 步仍 `resolved`（防「一律 undetermined」假阳性） | 同上 NC6 反向 |

**改前／改后对比（真跑，不是推定）**：`_tmp/partial-5-fix/revert-probe.sh` 把 D1 两句、D3 第 2 步块**回退成改前写法**（各自跑一次 `check-partial-5.mjs`），再恢复。实跑：**revert-D1 exit=1**、**revert-D3 exit=1**，恢复后 `build=0 check=0` ⇒ 新判据真能被改前状态抓红，不是恒绿。

## 五、命令与读数（本单末尾自跑）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n .../typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | 无输出（= 无错） |
| 2 | `$n app/selfcheck/check-partial-5.mjs` | **0** | `[check-partial-5] 20/20 通过`（含 NC1–NC8 八条负控制） |
| 3 | `bash _tmp/partial-5-fix/revert-probe.sh` | **0** | `revert-D1 exit=1 (期望 1)；revert-D3 exit=1 (期望 1)；恢复后 build=0 check=0 (期望 0/0)` |
| 4 | `$n app/selfcheck/check-miss-debug.mjs`（行号校准件） | **0** | `4/4 passed；负控制有效 3/3`；L167 仍逐字 `  5: (state) => {` |
| 5 | `$n app/selfcheck/check-code-health.mjs`（写入口） | **0** | `文件=369；函数=843；写入口=5`；⑥ `条数=5;期望=5` |
| 6 | `$n app/selfcheck/check-dist-sync.mjs`（dist 对应） | **0** | `源 .ts=369;dist .js=369;.d.ts=369;.js.map=369`；`PASS —— 一一对应=true` |

- 函数数 842→**843**＝新增 `layerContinuousBatch` 一件，无删减。
- 总闸 `check-all` **本单未跑**（全量、会重写他人产物）⇒ 其读数不由本件声称。

## 六、指纹（`sha256_16`＝前 16 位）

| 文件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/numeric/eight-steps.ts` | 368（原 371） | `4204157e24415679` |
| `app/src/core/numeric/inertia-layer.ts` | 81（原 60） | `5600c6460c2e5dff` |
| `app/src/core/numeric/index.ts` | 310（原 309） | `7fcfd189c99ed97b` |
| `app/selfcheck/check-partial-5.mjs` | 231（原 158） | `6b13e30342874342` |
| `app/dist/core/numeric/eight-steps.js`（构建产物） | 288 | `6876244bb8f034b6` |
| `app/dist/core/numeric/inertia-layer.js`（构建产物） | 70 | `e1cc99491a828696` |
| `app/reports/design-code-pending-master.md`（只读，未改） | 136 | `119d1e8a027bd169` |

## 七、未决项（不自证、不代裁）

1. **D2 原文未改**：`app/reports/impl-partial-5.md` §五 的 `124` 仍在（该文不在本单写域），只在本件与机检里更正为 136。
2. **D3 是行为变化**：混合维时第 2 步不再给 `emo8`；其他消费者是否依赖旧行为，未核。
3. `impl-partial-5.md` §四 第 6 行自陈的总闸读数（171／148／0／23）本单未复跑，不采信也不否认。
4. 旧债未动（非本单）：`dynamics.ts` 里 `inertia.push_gain_k`／`aff.drift_coefficient` 两个 id 未登记于 `UNDETERMINED_INPUTS`。
