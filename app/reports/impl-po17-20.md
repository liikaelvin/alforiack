# 落 PO-17／18／19／20（记忆数值层）· `impl-po1720`

- **写域**：`app/data/approved-values-*.json`／`app/src/core/numeric/**`／`app/src/core/memory/**`／`app/selfcheck/check-po17-20.mjs`／本文件／`_tmp/impl-po1720/**`（**未改**别单文件：`check-a1-rest.mjs`／`check-mememo.mjs`／`check-mem-emo-partial2.mjs`／`types/memory.ts`／`adapters/ui-api.ts`）。
- **依据**：所有者 2026-10-16 已批默认（派单逐条照抄）；登记件 `app/reports/record-owner-defaults.md` 与 `team/pending-owners.md` §F 行尾「已闭（2026-10-16 所有者批）」。

## 0. 交付物与指纹（`sha256sum` 当场读数，前 12 位）

| 件 | 动作 | 行数 | sha256(12) |
|---|---|---|---|
| `app/data/approved-values-memory.json` | **新增**（本批唯一集中处） | 143 | `d49365eab938` |
| `app/src/core/numeric/mem-approved.ts` | **新增** | 165 | `2fc2fc366821` |
| `app/src/core/numeric/consolidation-curve.ts` | **新增** | 150 | `867bfa78cd2e` |
| `app/src/core/memory/initial-activation.ts` | **新增** | 165 | `307a9e4ae3da` |
| `app/src/core/numeric/forgetting.ts` | **补**（`capScope` ＋只夹下降量复算式；旧字面式仍可复算） | 124 | `2e3a29ff3dfc` |
| `app/src/core/numeric/undetermined.ts` | **删三条登记项**（τ／s／η）＋补移出说明 | 295 | `7b1c9db93794` |
| `app/src/core/numeric/index.ts` | **补** export | 274 | `7be3951fa932` |
| `app/src/core/memory/consolidation.ts` | **补**（引用单点表＋`violatesCapMonotonicity`；**不动写入口**） | 115 | `9e05045d9f44` |
| `app/src/core/memory/library.ts` | **补**（区间说明；**不动写入口**） | 246 | `aa54a4026147` |
| `app/src/core/memory/index.ts` | **补** export | 151 | `f67243541a84` |
| `app/selfcheck/check-po17-20.mjs` | **新增**（断言＋4 条负控制） | 223 | `7db7b7e64c2c` |

## 1. 落了哪几项＋取值

| PO | 落的什么 | 取值（逐条） | 落点 |
|---|---|---|---|
| **PO-17** | Cap **只降不升**（追认） | 判据 `violatesCapMonotonicity(before, after)`：`after > before` ＝违反；`null` 旧上限不违反（不发明基线）。落地＝`applyConsolidation` 更宽等级**抛错**，除显式 `capIncreaseAllowed=true` | `consolidation-curve.ts`／`consolidation.ts` |
| **PO-18** | 巩固默认三句 → 三参（**写明参数映射**） | ① 「最低保留 20%」⇒ `F_max = 100 − 20 = 80`（取等号）；② 「约 3 天后明显下降」⇒ `t* = 259200 s`（3 天）＝**半衰期**（`F(t*) = F_max/2 = 40`；判据用等式机检，不用「明显」的释义）；③ 「曲线缓」⇒ `α` **由 t\* 决定**：`(1+1)^(−α) = 1/2 ⇒ α = ln2/ln2 = 1`（该 α 下 `F` 严格增且 `F′` 严格递减） | `consolidation-curve.ts`／批准文件 `mapping` |
| **PO-18（η）** | 巩固-检索下压系数 | 团队区间 **η ∈ [0.1, 0.3]**（沿用 spec-memory-three-quantities §6-O2 区间，所有者未改）；点值 **0.1 ＝下界**（依据「曲线缓」：上界 0.3 使单次检索即砍三成遗忘度，与「缓」反向）；**未传 ⇒ `undetermined`**（不代取批准文件） | `consolidation-curve.ts`／`consolidation.ts` |
| **PO-19** | 封顶**只夹下降量** | 新读法 `O_eff = O − clamp(max(0, n·ρ), 0, cap)`（`capScope: 'decrement'`）；**`n=0` ⇒ O 不变**（旧冲突 `CONF-1` 消失）。⚠️ **默认仍 `'total'`**：`check-a1-rest.mjs`（别单写域）按字面式断言 ⇒ 默认切换归接线单（未决项） | `forgetting.ts` |
| **PO-20（取法）** | 上游冲突取「**三者取最小**」 | `编码权重 = min( 情感强度/10 , 重要性 , cache_attention )`（`参数清单.md:285` #61 ✅）；用平均冒充 ⇒ 同一判据四例全红（NC3） | `initial-activation.ts` |
| **PO-20（区间）** | `τ`／`s`／`A_min`／`span` **团队区间** | `A_min ∈ [0,2]`（点 0.5）｜`span ∈ [4,12]`（点 8）｜`τ ∈ [1,3]`（点 2）｜`s ∈ [0.5,2]`（点 1）；`A₀ = A_min + span·编码权重`。**四区间上界均无文档依据**（团队构造，逐条登记待所有者一句） | `initial-activation.ts`／批准文件 |

**移出 `undetermined.ts` 的三条**：`mem.retrieval_noise_s`／`mem.retrieval_threshold_tau`／`mem.consolidation_retrieval_eta`（登记表 27 → 24 条）。
**未移出（仍未定）**：`mem.activation_decay_exponent`（`d`）／`mem.spreading_amount` 等。**`A_min`／`span` 从未登记过**（本表无其条目可移，故不算「移出」）。

### ⚠️ 照实并列（不调和，交所有者/核验方裁）

1. **「四锚点拟合」与所有者三句口径在本形下不可兼得**：本项三参在 `记忆系统.md:310–313` 四锚点的读数＝遗忘度 `[0.4, 1.1, 20.0, 56.0]`（实测 `[41.8, 55.8, 66.3, 75.0]`，**RMS 42.47 点**）；同形在三参另取值下的最佳拟合 RMS 仍 **29.40 点**（读数 `[4.1,11.3,72.0,79.8]`）。⇒ 本单落所有者口径、**不称拟合**，读数与两族取值都写进批准文件 `anchorReadings`。
2. **旧 α 区间不共存**：`spec-memory-three-quantities.md:51` 的 α∈[0.259,0.336] 配的是 `t_c=60 s／F_max=75`（RMS≤8% 拟四锚点）；本项改定后 α 由半衰期定 = 1。
3. **「半衰期」这个读法是团队动作**（资产只写曲线性质与「遗忘度超 70 → 模糊」的另一刻度）⇒ 已在批准文件 `mapping` 标注，不称有据。
4. **四个团队区间的上界无文档依据**（资产只有机制/方向）⇒ 逐条登记。

## 2. 断言 ＋ 负控制（真跑）

件＝`app/selfcheck/check-po17-20.mjs`（自包含、零 spawn、只读；产物缺 ⇒ exit 2）。
**读数：`断言 全过；负控制=4`，`exit=0`**（`self=7db7b7e64c2c`／`approved-values-memory=d49365eab938`）。

- **负控制 4 条（都要求同一批判据真报错／判红）**：`NC1` 曲线 `F_max=90`（保留率 < 20%）⇒ 上界判据**抛错**；`NC2` 曲线换 `t²` 形 ⇒「`F′` 严格递减」比较器**判红**；`NC3` 用**算术平均**冒充三者取最小 ⇒「＝min」判据在四例上**全红**（正解四例全真）；`NC4` 把夹取错写成 `O − cap` ⇒ 与「`n=0` ⇒ 不变」**必分歧**（错写 6.3 对正解 66.3）。
- **不靠被测函数自证**：曲线半衰期、只夹下降量、三者取最小三处都另写独立复算式逐例比对（最大偏差 `0.00e+0`）。
- **区间联合锚点**：三区间 **8 个角点**全部满足 `A₀(情感强度=8) ≥ τ`（最小 `A₀ = 3.2`，最大 `τ = 3`）⇒ 挂起项「`A₀(8) ≥ τ`」（`app/reports/impl-a1-rest.md` §6 第 2 条）在本区间上成立。

## 3. 回归读数（实跑命令＋退出码）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-po17-20.mjs` | **0** | `断言 全过；负控制=4`；`self=7db7b7e64c2c approved-values-memory=d49365eab938` |
| `"$n" app/selfcheck/check-mememo.mjs` | **0** | `31/31 通过` |
| `"$n" app/selfcheck/check-mem-emo-partial2.mjs` | **0** | `18/18 通过` |
| `"$n" app/selfcheck/check-a1-rest.mjs` | **0** | `断言 全过；SKIP=4；负控制=3；冲突登记=2` |
| `"$n" app/selfcheck/check-mem-three-quantities.mjs` | **0** | `断言 全过；检查件行数=313` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":104,"passed":86,"failed":0,"skipped":18,"exit":0,"failures":[]}` |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | 空输出（新三件已 emit 到 `app/dist`） |
| `"$n" app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1113 exact=350 lineoff=472 textmismatch=0 undecided=291` |

（`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；上表读数在**本文件写出前**跑得，`check-citations` 与 `check-all` 的读数**不含本文件**。）

- **写入口未增**：`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 仍**恰 5 条**（该文件**未改动**，`sha256 a1fe2f1ff525a6af…`）；本单只在既有件内新增函数与 export。
- **基线与改后对照**：开工前同批 4 件全 `exit 0`（`check-mememo` 31/31、`check-mem-emo-partial2` 18/18、`check-a1-rest` 全过、`check-mem-three-quantities` 全过）⇒ 改后**同一批仍全 0**。

## 4. 未决项（**不替所有者/别单裁**）

1. **PO-19 默认口径未切换**：`effectiveForgetting` 默认仍 `'total'`（旧字面式）——切换会让 `app/selfcheck/check-a1-rest.mjs`（**别单写域**）的 A1-④5-a 与 `CONF-1`／`CONF-2` 变红 ⇒ 由接线单统一改判据与默认值。
2. **PO-18 三参与四锚点不可兼得**（本文 §1 第 1 条）⇒ 要所有者认哪一头。
3. **四个团队区间的上界无文档依据**（`A_min` 上界 2／`span` 上界 12／`τ` 上界 3／`s` 上界 2）⇒ 待所有者一句；本单只登记，不称有据。
4. **`MEM.*` 字面仍留在别单写域**：`app/src/core/memory/library.ts` 的 `retrievalProbability` 与 `consolidation.ts` 的注释里仍有 `mem.retrieval_*`／`mem.consolidation_retrieval_eta` 字面（**只在注释与说明里**，代码路径已不依赖登记表）；`app/src/types/memory.ts:121` 的注释同理（别单写域，本单未动）。
5. **接线未做**：`τ`／`s`／`A_min`／`span` 的区间闸（`requireRetrievalRanges`／`initialActivation`）**已实现但未接进既有产品路径**——已有夹具（`app/selfcheck/fixtures/stage5-scenario.json` 的 `retrievalThreshold=-2.4356`）特意用区间外的值标「阈值数值未载」，加闸会让既有件变红。
6. **未自证项**：本单**不断言**「不影响别处」「无损失」「等价」——影响面（尤其移出三条登记项对别单自检的波及）**由核验方判**。
