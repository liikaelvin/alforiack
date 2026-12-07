# 拆分报告 · split-core（批次二第 6、8 项）

| 项 | 内容 |
|---|---|
| 执行方 | `split-core`（署名＝实际执行者） |
| 日期 | 2026-12-06 |
| 任务 | `TASK-structure-support-20261206` 批次二 **第 6 项**（`core/pipeline.ts`）＋ **第 8 项**（`core/memory/daypart-close-tidy.ts`） |
| 性质 | 纯拆分：不动数值／行为、不动 `app/data/**`、不改 `app/scripts/**`、不改 `code-health-baseline.json` |

---

## 一 · 两个提交（各自独立、可单独回滚）

| # | 提交 | 说明 |
|---|---|---|
| 6 | `0655e5a` | `refactor(core): 拆 pipeline.ts 为职责模块（runPipeline 989 行 → 17 个阶段函数；单文件 ≤400／单函数 ≤80，行为不变）`（提交标题里的「17」是当时按段组数写，**实际具名阶段函数 21 个**，见 §2.3） |
| 8 | `437ce61` | `refactor(core): 拆 daypart-close-tidy.ts 为职责模块（判断／排队／去重／整理执行；tidyDaypartSegments 297 行 → 6 个具名子函数，行为不变）` |

两个提交都只含 `app/src/core/**`（第 6 项 17 个文件、第 8 项 9 个文件）；未 `git add -A`。

---

## 二 · 第 6 项：`core/pipeline.ts`

### 2.1 行列数

| | 拆前 | 拆后 |
|---|---|---|
| `pipeline.ts` | **2008 行** | **42 行**（纯汇总出口：显式 `export { … } from`，对外名字一个不少） |
| `runPipeline` | **989 行** | **19 行**（只按原顺序调用各段具名函数） |
| 最大新文件 | — | `pipeline-types-input.ts` **363 行** |
| 最大新函数 | — | `retrievalStep` **65 行**（工具口径同 `check-code-health` 的花括号计数） |

### 2.2 新文件清单（行数 ＋ 职责）

| 文件 | 行数 | 职责 |
|---|---|---|
| `pipeline-types-input.ts` | 363 | 编排入参类型面（时钟／语义判据／评价三档／act 数据件／调制与感受／期待／动力学／觉醒度／潜意识接线） |
| `pipeline-types-result.ts` | 286 | 快照与结果类型面（断面、16 段读数、出口读数） |
| `pipeline-readings.ts` | 101 | 段读数与推动量小工具（`Reading` 三态、段写回、比较／合入／截断、缺项登记、`PIPE_SEGMENTS`） |
| `pipeline-helpers.ts` | 150 | 段装配小算式（调制基线／表达六维／十维一步／记忆写／觉醒读数） |
| `pipeline-readside.ts` | 94 | 读侧材料总装（记忆库＋小抄＋信条＋涌现／认知 → 一份 `MemoryMaterial`） |
| `pipeline-run-state.ts` | 250 | 一轮管道的运行态（跨段中间值的唯一载体；字段赋值点＝原局部变量声明点） |
| `pipeline-run.ts` | 40 | `runPipeline` 编排（按原顺序串各段） |
| `pipeline-run-input.ts` | 102 | 输入归一／感知与调制（s1／s2／s4、档×幅度、数值基线） |
| `pipeline-run-appraisal.ts` | 312 | 评价七数三档来源（act／local／cloud）＋ 认知层 → 感受 → 增益 → 期待 |
| `pipeline-run-emotion.ts` | 234 | 情绪十维与感情（s6 推进／趋近疏离／s6 读数写回／s7 感情一步） |
| `pipeline-run-derived.ts` | 75 | 派生量与冲击／舒缓读数（s3 现算、冲击信号、舒缓来路） |
| `pipeline-run-retrieval.ts` | 82 | 记忆读侧（段 9 检索、W3 影子读取、涌现材料、读侧材料） |
| `pipeline-run-s5.ts` | 102 | 评价段读数装配（s5 的 value／missing；环境染色留到 s11 后回写） |
| `pipeline-run-memory.ts` | 39 | 记忆写／读／遗忘段（s8–s10） |
| `pipeline-run-expression.ts` | 53 | 表达段与环境染色（s11 ＋ `modulation` 段回写 s5） |
| `pipeline-run-tail.ts` | 161 | 收尾读数（s12–s16）、回合末 W2 写回、`PipelineResult` 装配 |

### 2.3 `runPipeline` 拆成的 21 个阶段函数（名字 ＋ 行数）

| 函数 | 行数 | 函数 | 行数 |
|---|---|---|---|
| `openStep` | 59 | `affectionInputsStep` | 43 |
| `modulationStep` | 17 | `affectionStep` | 51 |
| `resolveAppraisalDelta` | 32 | `derivedStep` | 60 |
| `actJudgeStep` | 49 | `retrievalStep` | 65 |
| `actCognitionStep` | 32 | `s5Step` | 9 |
| `actFeelStep` | 62 | `s5ValueOf` | 64 |
| `actGainExpectationStep` | 64 | `memoryStep` | 19 |
| `emotionStep` | 53 | `expressionStep` | 39 |
| `relationStep` | 23 | `worldStep` | 27 |
| `emotionRecordStep` | 23 | `writebackStep` | 35 |
| | | `finishStep` | 54 |

全部 ≤80；拆分只抽连续段成具名子函数，分支／顺序／错误处理／文案（含 `missing` 与 gap 原文、16 段 `produced/missing` 判据、返回值形状）一字未改。

---

## 三 · 第 8 项：`core/memory/daypart-close-tidy.ts`

### 3.1 行列数

| | 拆前 | 拆后 |
|---|---|---|
| `daypart-close-tidy.ts` | **1184 行** | **64 行**（纯汇总出口） |
| `tidyDaypartSegments` | **297 行** | **67 行**（只按原顺序调用具名子函数） |
| 最大新文件 | — | `daypart-close-tidy-exec.ts` **296 行** |
| 最大新函数 | — | `tidyDaypartSegments` **67 行** |

### 3.2 新文件清单（行数 ＋ 职责）

| 文件 | 行数 | 职责 |
|---|---|---|
| `daypart-close-tidy-judge.ts` | 157 | **判断**：`shouldTidyAtDaypartEnd`（跨时段 ＋ 该段有内容）＋ 常量／判定入参与读数 |
| `daypart-close-tidy-queue.ts` | 220 | **排队**：事件／pending／时段收尾入参与读数字型 ＋ `buildTidyQueue`（pending 在前、同 id 去重） |
| `daypart-close-tidy-dedupe.ts` | 37 | **去重**：一次落库的去重读数（空读数／两次读数相加，`events` 按序拼） |
| `daypart-close-tidy-exec.ts` | 296 | **整理执行·主流程**：`tidyDaypartSegments` 编排（校验 → 排队 → 两池 DDL → 逐段落库 → 合计 → 读数） |
| `daypart-close-tidy-land.ts` | 220 | **整理执行·落库件**：`runSegmentAttempts`（单跑直采）／`landSegmentSummaries`（引用标记＋落桩）／`landTooGeneric`（太泛池）／`segmentPendingOf`（pending 交接） |
| `daypart-close-tidy-segments-types.ts` | 210 | v19 段链类型面（类型别名、逐段投票读数、时段收尾入参与读数） |
| `daypart-close-tidy-guards.ts` | 55 | 入参小校验（`fail`／`isRecord`／时间与文本校验，错误文案原样） |
| `daypart-close-tidy-peg.ts` | 113 | 整理之后两步的纯函数（`pegIndexWritesOf` 挂桩索引写单／`segmentLineFactsOf` 段点材料） |

拆分后 `tidyDaypartSegments` 的具名子函数：`prepareTidyRun`（49）、`tidyDaypartSegments`（67）、`segmentReadingOf`、`aggregateCountsOf`、`segmentsResultOf`；落库四支在 `-land.ts`。判断／排队／去重／整理执行的**顺序与判据不变**，落库顺序（原始记录入库 → 跑模型 → 引用标记 → 落桩 → 太泛池 → 合计 → 读数 → pending）逐句照旧。

---

## 四 · 验证

### 4.1 `tsc --noEmit`（只用指定命令，未写 `app/dist`）

```
$ export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"
$ node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit
$ echo $?
0
```

原文输出：**（空，0 行）**；exit code **0**。两个提交各自完成后各跑一次，均为 0（提交时另两个并行项在树上造成的临时红字已随其完成消失；本件两个目录在任一时刻都是 0 命中）。

### 4.2 行为等价性（临时对拍，仪器不提交）

把拆前原件临时并入 `app/src/core`（`.orig-compare.ts`）编译到 `app/_tmp-eqv/`（**不写 `app/dist`**），同一夹具分别喂拆前／拆后，逐字节比较返回 JSON 或抛错原文：

- `pipeline`：4 个场景全部 `SAME` —— ① 默认路径／醒着 ② 默认路径／睡着档 6 ③ 预录云端七数（s5／s6／s7 全跑）④ act 档（真 `loadActData`＋感受层＋人格/关系增益＋推动腿）。
- `daypart-close-tidy`：17 项全部 `SAME` —— 判断 6 组（含时间倒流／空对象）、`tidySentenceOf` 2 组、`buildTidyQueue` 3 组（含重复 id／非对象）、`pegIndexWritesOf` 2 组、`segmentLineFactsOf` 2 组、**`tidyDaypartSegments` 2 个整链**（模型桩取 pending 路径＋真实桩表成功落桩路径）。

未跑依赖 `app/dist` 的自检（按派单要求，dist 由 Lead 统一重建）；两件均为机械搬家，dist 重建后建议由 Lead 跑 `gate-fast` 与受影响自检。

---

## 五 · 阻塞点／需要 Lead 收口的地方（都在我的写域之外）

1. **`app/scripts/b06-modulation-judge.mjs` G4 会红**：该检查要求提到 `ABOLISHED_WEATHER_ROWS` 的命中只来自 `core/numeric/modulation.ts`／脚本自身／`core/pipeline.ts`。原 `pipeline.ts` 的那句注释现落在 **`app/src/core/pipeline-run-expression.ts`**，命中前缀不在白名单 ⇒ 需把该件（或 `pipeline-run-*` 前缀）加进白名单。属 `app/scripts/**`，按纪律未动。
2. **`app/scripts/h104-awareness-check.mjs` H5 会红**：H5 用源码字符串断言 `core/pipeline.ts` 里两处写入闸（`const written = heard.unheard ? undefined` 与回合末 `heard.unheard || snap.sentence.trim() === ''`）。这两句现分别在 **`pipeline-run-memory.ts`**／**`pipeline-run-tail.ts`**（实现一字未改）⇒ 需改 H5 的取样文件（或改扫 `pipeline-run-*`）。属 `app/scripts/**`。
3. **纯报告行号引用（不判绿红，只影响报告文字）**：`scripts/r58-window-tidy-check.mjs` 用 `findLine('app/src/core/memory/daypart-close-tidy.ts','export function shouldTidyAtDaypartEnd(')`（现返回 -1）；`scripts/r67-lexicon-check.mjs` 的 `s5Read`（`cognitionLookup(deps.cognitionLayer`）现为空。两处都只写进 md 表格。
4. **`app/selfcheck/code-health-baseline.json` 未动**：其中 `core/pipeline.ts`（2008）与 `core/memory/daypart-close-tidy.ts`（1184）及对应函数条目已**陈旧**（现都回线内），`check-code-health` 会报「陈旧登记」⇒ 按派单由 Lead 统一收口（本件只报告事实：两原文件 42／64 行，两最大新文件 363／296 行，全部新函数 ≤67 行）。
5. **未改动**：`app/data/**`、`team/**` 其它文件、`product/**`、`app/scripts/**`、`app/src/core/main.ts`、其它代理的目标文件；`app/selfcheck/code-health-baseline.json`。

---

## 六 · 风险与回退

- 风险最低的两类拆分：pipeline 用「运行态对象」承接跨段中间值（赋值点＝原声明点），daypart 用「具名子函数＋显式入参/返回」；都经对拍（含抛错原文）逐字节一致。
- 任一项若验收认为行为有变：`git revert 0655e5a`／`git revert 437ce61` 单项回退，互不连坐。
- 临时对拍件（`_tmp/split-core/**`、`app/_tmp-eqv/**`）已从 `app/src` 删除，未进提交；`_tmp` 下的生成器／对拍脚本保留在工作区，可复跑。
