# 报告 · 拆 `topic-agent.ts` / `creed-induction-wire.ts`（批次二·第 7、9 项）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` §2.2 第 7、9 项 |
| 执行方 | `split-mem` |
| 提交 | 第 7 项：`a7a1e2b`（主体）＋ `1368cef`（收尾：两个函数再拆到 ≤80）；第 9 项：`40c9df1` |
| 日期 | 2026-12-06 |

> 收尾提交的原因：`a7a1e2b` 落盘后复算发现 `mergeAttemptOnce`（109 行）与 `markRawReferenced`（87 行）按**物理行**仍 >80（`check-code-health` 的朴素解析因函数体字符串里的 `}` 少算，机器判据当时是过的）。两处再拆成具名子函数后单独补一提交；该提交仍只含第 7 项的源文件。之所以没有 amend：并行代理在 `a7a1e2b` 之后已落 `0655e5a`，改写历史会动到别人的提交。

---

## 一 · before / after

| 件 | 改前 | 改后 | 说明 |
|---|---:|---:|---|
| `app/src/core/memory/topic-agent.ts` | **3345** | **121** | 汇总出口：原文件头（H278–H291、H303 交代）＋按文件再导出；实现全部移出 |
| `app/src/adapters/creed-induction-wire.ts` | **713** | **51** | 汇总出口：原文件头（五段调用顺序／不做什么）＋再导出 |

- 最大新文件：`topic-agent-line-merge.ts` **383**；`creed-induction-wire-writeback.ts` **204**。
- 两批新文件全部 **≤400**；全部新文件与汇总出口里的 `function` 按**物理行**全部 **≤80**（另用 `check-code-health` 同口径的朴素解析复算，也没有一条 >80）。

## 二 · 新文件清单（行数＝`wc -l`；文件头第一句即职责）

### 第 7 项 `topic-agent`（20 个新件）

| 文件 | 行数 | 职责 |
|---|---:|---|
| `topic-agent-shared.ts` | 19 | 公共小件：`[memory]` 报错、`isRecord`、`trimmedOrNull`（唯一一份实现） |
| `topic-agent-line.ts` | 149 | 取料：v9 话题线数据结构与常量 ＋ `topicLibraryOf`／`topicContextOf` |
| `topic-agent-line-prompt.ts` | 114 | 提示词：v9 正文取段／文件定位／进程缓存 ＋ `buildTopicPrompt` |
| `topic-agent-line-parse.ts` | 163 | 解析：v9 一行 JSON 解析与动作／字段同义词归一（含停止产出常量） |
| `topic-agent-line-validate.ts` | 358 | 校验：旧编造校验（对照用）＋ 六条结构化校验（`validateTopicAction`） |
| `topic-agent-line-apply.ts` | 177 | 落库：v9 五选一各一条路径（`applyTopicAction`） |
| `topic-agent-line-merge-types.ts` | 79 | 归并 loop 的读数与入参／结果形状 |
| `topic-agent-line-merge.ts` | 383 | 归并 loop：逐段调云端→校验→重试→落库／pending（`mergeTopicLines`） |
| `topic-agent-tidy-data.ts` | 354 | 取料＋提示词：v19 桩表／提示词／句群参数读取与提示词拼装 |
| `topic-agent-tidy-parse.ts` | 157 | 解析：v19 宽容解析与桩／面 id 归一 |
| `topic-agent-tidy-checks.ts` | 94 | 校验读数：v19 条级／段级／覆盖形状与注入项 |
| `topic-agent-tidy-validate-item.ts` | 331 | 校验：v19 单条摘要的 ②…⑧ 逐条读数 |
| `topic-agent-tidy-validate.ts` | 135 | 校验：v19 段级 ①／⑨ ＋ `validateTidySummaries` 编排 |
| `topic-agent-tidy-segment-types.ts` | 121 | 核心形状：`tidySegment` 的入参／注入／结果类型 |
| `topic-agent-tidy-segment.ts` | 290 | 核心：v19 一段→若干摘要（`tidySegment`，零 I/O） |
| `topic-agent-tidy-store.ts` | 194 | 落库形状：库结构与 `emptyTidyStore`／`rawRecordsOf`／`tooGenericPoolOf` |
| `topic-agent-tidy-dedupe.ts` | 201 | 落库去重：条目身份键、追加即定稿的跳过与漂移计数 |
| `topic-agent-tidy-apply.ts` | 200 | 落库：整理结果并进库与太泛池落库（纯函数） |
| `topic-agent-tidy-raw.ts` | 227 | 落库：原始记录入库与摘要引用标记（纯函数） |
| `topic-agent-tidy-trace.ts` | 53 | 读数：库的树打印（纯函数） |

### 第 9 项 `creed-induction-wire`（11 个新件）

| 文件 | 行数 | 职责 |
|---|---:|---|
| `creed-induction-wire-types.ts` | 144 | 对外读数形状与入参（含底色／13 轴回写面） |
| `creed-induction-wire-store.ts` | 100 | 取料与库内小件：读数追加、桩结点／段落／问句、底色区间、成长字段 |
| `creed-induction-wire-state.ts` | 33 | 一次运行的累计状态（阶段之间只通过它交接） |
| `creed-induction-wire-omen.ts` | 34 | ① 征兆：`detectOmen`（无征兆 ⇒ 到此为止） |
| `creed-induction-wire-recommend.ts` | 54 | ② 推荐：只读征兆那一段（`recommendClaim`） |
| `creed-induction-wire-elect.ts` | 92 | ③ 选举 ＋ ④ 计票落库（`electClaim`／`applyElection`） |
| `creed-induction-wire-promote.ts` | 75 | ⑤ 升核心：面内选举＋逐条读数（`promoteCore`） |
| `creed-induction-wire-growth.ts` | 48 | ⑥ 成长：新核各跑一次成长评价（`growCreedOnAscension`） |
| `creed-induction-wire-writeback.ts` | 204 | ⑦／⑦b 回写（底色／13 轴重算，只交读数）＋ 落库一次写盘 |
| `creed-induction-wire-chain.ts` | 30 | 单桩链编排：征兆→推荐→选举→计票（顺序即判据） |
| `creed-induction-wire-run.ts` | 127 | `runCreedInduction` 编排：读库／参数→逐桩→升核心→成长→回写→落库→读数 |

## 三 · 超线函数怎么拆（名字＋物理行数）

| 原函数（改前） | 现在 | 拆出的具名子函数 |
|---|---|---|
| `validateTidySummaries`（312） | `topic-agent-tidy-validate.ts`（45） | `tidyValidateInputsOf` 20／`tidyMissingSummariesResult` 22／`tidyCoverageOf` 15；条级 ②…⑧ 在 `topic-agent-tidy-validate-item.ts`：`tidySummaryCheckOf` 20／`tidySentencesCheckOf` 34／`tidyPegCheckOf` 38／`tidyFaceCheckOf` 39／`tidyTiesCheckOf` 59／`tidyAlsoCheckOf` 50／`tidyFactCheckOf` 27／`tidyItemOf` 38 |
| `validateTopicAction`（196） | `topic-agent-line-validate.ts`（50） | `checkActionPart` 27／`checkLinkPart` 59／`checkNewLinePart` 31／`checkSummaryPart` 23／`checkDropPart` 23／`checkFaithfulPart` 31 |
| `mergeTopicLines`（179） | `topic-agent-line-merge.ts`（40） | `segmentInputOf` 35／`alreadyMergedReadingOf` 20／`mergeAskOnce` 35／`applyMergedOutcome` 33／`mergeAttemptOnce` 10／`pendingOutcomeOf` 32／`mergeOneSegment` 13 |
| `tidySegment`（172） | `topic-agent-tidy-segment.ts`（16） | `tidySegmentInputs` 67／`tidyAttemptOnce` 80／`tidyResultOf` 45／`coverageOfTexts` 10 |
| `applyTopicAction`（101） | `topic-agent-line-apply.ts`（19） | `applyDropOf` 17／`applyNewOf` 33／`applyMergeOf` 45 |
| `markRawReferenced`（87） | `topic-agent-tidy-raw.ts`（60） | `rawReferenceMarksOf` 34 |
| `runCreedInduction`（422） | `creed-induction-wire-run.ts`（15） | `creedRunStateOf` 47／`readingOf` 28；单桩 `runPegChain` 19；五段各自一件（见上表） |

## 四 · 验证

环境：`export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"`。

```
$ node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit
（无输出）
TSC EXIT=0
```

其他证据：

1. **函数一个没丢、未拆的函数逐字不变**：用 TypeScript 编译器 API 按 `FunctionDeclaration` 逐个取原文，与拆分前（`3ae36d0`）比对——`topic-agent` 64 个函数、`creed-induction-wire` 12 个函数**全部存在（missing=none）**；文本差异只有两类：①16 个函数只加了 `export` 前缀（跨模块复用：`fail`／`trimmedOrNull`／`normalizeRef`／`normalizeCandidate`／`normalizeRefs`／`isVirtualWord`／`newDedupe`／`freezeDedupe`／`genericIdentityOf`／`findStoredEntry`／`noteSkippedExisting`／`appendReading`／`pegQuestionOf`／`affectionRanges`／`withGrowthFields`／`growthFactsOf`）；②上表 6 个 topic 函数＋1 个 creed 函数按连续段拆成具名子函数（分支／顺序／错误处理／文案均未改）。
2. **导出面不变**：`topic-agent.ts` 改前 135 个导出名逐名仍从汇总出口导出；`creed-induction-wire.ts` 11 个导出名全部保留（`tsc` 覆盖了全部外部 import 点）。
3. **`app/data/**` 0 diff**；`check-code-health.mjs` ⑥「写入口恰 5 条」PASS（条数=5，清单 `POST /init/archive|compile|confirm|restart|/turn`）；③–⑧ 均 PASS。
4. **结构红线**：①「新超线」与②「新超线函数」**没有**本单任何文件；两批新文件行数见上表。

## 五 · 未做到 / 阻塞点

1. **基线未改**（按并行纪律，`app/selfcheck/code-health-baseline.json` 归 Lead 统一收口）。因此整仓跑 `check-code-health` 时 ① 会把 `core/memory/topic-agent.ts`、`adapters/creed-induction-wire.ts` 记为“陈旧登记”，② 会把 8 条旧函数名记为“陈旧登记”并 FAIL——这是**预期**，需 Lead 收口时删掉这些旧条目；本单文件本身没有新增超线。当时的原始输出摘要：
   ```
   FAIL ① … 陈旧登记=["core/memory/topic-agent.ts","core/pipeline.ts","adapters/charter-runtime.ts","adapters/charter-memory-tidy-wire.ts","adapters/creed-induction-wire.ts"]
   FAIL ② … 陈旧登记=["core/pipeline.ts:runPipeline","adapters/creed-induction-wire.ts:runCreedInduction","core/memory/topic-agent.ts:validateTidySummaries","…validateTopicAction","…mergeTopicLines","…tidySegment","…applyTopicAction","adapters/charter-runtime.ts:charterRuntimeJobFromJournal"]
   （③–⑥ 全 PASS；负控制全部“有效”）
   ```
2. **未跑依赖 `app/dist` 的自检**（按要求，dist 由 Lead 最后统一重建）。因此行为证据是“编译 API 逐函数原文比对＋`tsc --noEmit`”，不是自检读数。
3. 并行期间其他代理的 `core/pipeline*`、`adapters/charter-*` 曾在工作树里短暂红过 `tsc`；三个提交落盘时复跑均为 `TSC EXIT=0`。
4. 除本报告外，没有改 `team/**`、`app/scripts/**`、`app/data/**`、`product/**`、`app/src/core/main.ts`。
