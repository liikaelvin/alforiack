# 执行报告 · 修尺子 ＋ 补 P0 ＋ 诚实重基线

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-REMEASURE-P0-20261206` |
| 执行 | **Lead** |
| 提交 | `5439230`（P0：夹具＋装配断言＋27 步）／`4b4cbb1`（R：AST 尺子＋基线订正） |
| 结论 | **R1–R5、P0a–P0c 全过；B1–B3 过**。基线一次诚实订正：函数 **78 → 115**（37 条是原本就 >80、旧尺子量不到的），文件仍 78。**待所有者签字** |

---

## 一 · R：尺子（R1–R4）

### R1 计法（已写进 `team/eng-standards.md` §1.2）

按 TypeScript AST：

- **算**：`FunctionDeclaration`、`MethodDeclaration`、`Constructor`、`get`／`set` 访问器、**赋值给变量/属性**的 `FunctionExpression`／`ArrowFunction`；
- **不算**：作为实参/返回值直接出现的匿名回调（不构成独立单元，名字随行号漂移）；
- **行数**＝`getStart()` 行 到 `getEnd()` 行（首尾都算）；名字＝函数名／`类名.成员名`／变量名。

为什么必须改：旧实现「字符串找第一个 `{`」会在 `function f(a = {}) {`／`({ a, b })` 上把起点落在**参数里**——
`core/modules/due-settlement.ts::createDueSettlement` **789 行**被算成几十行，直接从债表消失。

### R2 负控制（新增三条真样本，全部真红／一致）

```
负控制：500 行假文件（空表） ⇒ FAIL（有效）；默认参数为 {} 的 100 行函数 ⇒ FAIL（有效）；
解构参数 100 行 ⇒ FAIL（有效）；声明 vs 箭头同形 ⇒ 一致（有效）；…其余 11 条全部（有效）
```

### R3 基线订正（一次性诚实订正，**待签字**）

| | 改前 | 改后 |
|---|---:|---:|
| 文件越线 | 78 | 78 |
| 函数越线 | 78 | **115** |
| 新增登记 | — | **37 条**（全部是原本就 >80 的，不是新欠） |

新增的 37 条 `reason` 统一为：`既有超线（N 行）；〔TASK-REMEASURE-P0〕按 AST 尺子诚实订正登记，本单不拆不改；处置待所有者裁（拆／例外）`。
原 78 条的 reason 原样保留（按 `file::name` 匹配，方法名兼容旧简单名）。基线可整段回滚：`git revert 4b4cbb1`。

### R4 `check-code-health` exit 0

```
PASS ① 文件=1027;越线=78;新超线=[];变长=[];陈旧登记=[];登记表可读=true
PASS ② 函数=6225;债额=115;新超线=[];变长=[];陈旧登记=[];登记表条数=115
第 ③–⑧ 项全 PASS，exit 0
```

注：**115** 比派单估的 107 多，是因为本尺子把「方法／赋值给变量的箭头」也算作函数单元（派单的 107 是只扫函数声明的口径）；
两种口径都是真实的超线，本单按更严格的一种记账。

---

## 二 · P0：补做

| # | 判据 | 结果 | 证据 |
|---|---|---|---|
| P0a | `check-wiring` 非 `--product` 跑绿 | **通过（16/16）** | 只改夹具：补 `MainDeps.cacheRoot` 与 `jobRunners` 空执行体（`JOB_RUNNER_KEYS` 现取），**断言一条没删**；原先 3/13 是因为建库先抛（`缺注入 cacheRoot`→`装配自检缺 10 个 runner`），补齐后 16 条全过（比原 13 条多的是此前不可达的断言） |
| P0b | `createWiredMain` 轻量装配断言进 `gate-fast`，正/负向 | **通过** | 新件 `app/selfcheck/check-wired-assembly.mjs`：正向＝`wiring().modules` 与 `turn.open` 分派表里 `lifecycle` **各恰 1 次**；负向＝再登记一次必须抛（`模块 id 重复登记：「lifecycle」`）；另加"伪造重复"负控证明计数判据真能判红；先做 dist 新鲜度检查（旧 ⇒ 红，fail-closed） |
| P0c | `gate-fast` 26→27，新增步 <5s | **通过** | `GATE-FAST PASS（90.3s；27 步）`；新增步 **397ms**；`gate-fast` 头注与相关文档计数已同步 |

---

## 三 · B：边界

- **B1**：`app/data/**` 0 diff（`git diff --stat -- app/data` 空）；9 个已拆文件未回滚；写入口仍 5 条；`product/archives/index.json` 未变。
- **B2**：`gate-fast` 29 步全绿；`build-product` 冒烟三步 200。
- **B3**：没有为变绿删检查；尺子改动是**收紧**（多量出 37 个），基线订正单独一个提交、diff 全在 `code-health-baseline.json`。

---

## 四 · R5 全量清单（115 条，处置**待所有者批**，本单不执行）

口径：AST 行数 >80；「9 项内」＝该项拆件产生的文件。「建议」是**建议**，不是决定。

| 行数 | 文件 | 函数 | 9 项内 | 建议 | 依据 |
|---:|---|---|---|---|---|
| 789 | `core/modules/due-settlement.ts` | `createDueSettlement` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 380 | `core/subconscious/turn-write.ts` | `wireTurnEnd` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 354 | `adapters/prompt-layers-wire.ts` | `buildPromptBlocksFromRuntime` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 334 | `core/retrieval-loop.ts` | `runRetrievalLoop` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 311 | `core/reply.ts` | `composeReplyFromReadings` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 282 | `core/subconscious/recall.ts` | `recall` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 259 | `core/charter/scheduler.ts` | `createCharterScheduler` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 258 | `adapters/ui-api-turn-handler.ts` | `turnHandler` | 1 | **拆** | 第 1 项拆件遗留：258 行，拆需把局部状态改成显式入参（重构级） |
| 250 | `core/compile/chain.ts` | `compileChain` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 250 | `adapters/ui-api-post-turn.ts` | `postTurnWork` | 1 | **拆** | 第 1 项拆件遗留：250 行，拆需把局部状态改成显式入参（重构级） |
| 236 | `cli/main.ts` | `main` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 234 | `core/subconscious/recall.ts` | `assertRecallResult` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 232 | `core/subconscious/point.ts` | `growPoints` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 229 | `adapters/ui-api-turn-reply.ts` | `turnRoundReply` | 1 | **拆** | 第 1 项拆件遗留：229 行，拆需把局部状态改成显式入参（重构级） |
| 222 | `core/expression/state-matrix.ts` | `renderMatrix` | — | **例外** | 纯表/文案，拆了只多间接 |
| 218 | `cli/stage5.ts` | `main` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 210 | `adapters/ui-api-turn-layers.ts` | `turnRoundPromptLayers` | 1 | **拆** | 第 1 项拆件遗留：210 行，拆需把局部状态改成显式入参（重构级） |
| 201 | `adapters/ui-api-turn-core.ts` | `turnRoundPipeline` | 1 | **拆** | 第 1 项拆件遗留：201 行，拆需把局部状态改成显式入参（重构级） |
| 189 | `core/subconscious/layers.ts` | `growCrossSceneConcepts` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 183 | `core/subconscious/event-points.ts` | `describeSceneEvents` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 176 | `core/memory/expectation-continuation.ts` | `applyContinuationAnswerOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 166 | `core/memory/recall-emergence.ts` | `rememberAgainOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 166 | `adapters/charter-memory-write-wire.ts` | `createMemoryWriteHandlers` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 161 | `core/subconscious/topic-index.ts` | `indexTopics` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 158 | `core/plugin/host.ts` | `createPluginHost` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 158 | `adapters/ui-api-all.ts` | `buildAllRoutes` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 155 | `core/memory/topic-motif.ts` | `validateMotifDecision` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 151 | `core/memory/topic-tree.ts` | `validateTreeDecision` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 150 | `core/subconscious/sleep-settle.ts` | `settleSleep` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 147 | `core/numeric/affection-impact.ts` | `affectionStep` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 147 | `core/memory/recall-emergence.ts` | `recallEmergenceOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 147 | `core/memory/fact-check.ts` | `checkFactFaithfulness` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 146 | `core/request-queue.ts` | `createRequestQueue` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 145 | `adapters/ui-api-creed-post.ts` | `creedTick` | 1 | **拆** | 第 1 项拆件遗留：145 行，拆需把局部状态改成显式入参（重构级） |
| 145 | `adapters/model-local-endpoint.ts` | `createLocalEndpointModel` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 143 | `core/subconscious/shadow-read.ts` | `shadowRead` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 141 | `adapters/ui-api-turn-finish.ts` | `turnRoundFinishTurn` | 1 | **拆** | 第 1 项拆件遗留：141 行，拆需把局部状态改成显式入参（重构级） |
| 137 | `core/subconscious/merge.ts` | `mergeInterruptedScenes` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 133 | `adapters/scribe-wire.ts` | `startScribeRound` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 131 | `core/memory/recall-window.ts` | `readFromStore` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 130 | `core/subconscious/event-points.ts` | `growSceneEvents` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 130 | `core/memory/creed-face.ts` | `electCoresByFace` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 128 | `core/retrieval-loop.ts` | `executeRequest` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 127 | `adapters/ui-api-init-write.ts` | `confirmHandler` | 1 | **拆** | 第 1 项拆件遗留：127 行，拆需把局部状态改成显式入参（重构级） |
| 126 | `adapters/wx-refresh.ts` | `refreshWxIfStale` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 123 | `core/memory/merge.ts` | `mergeBlocks` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 123 | `core/expectation-relapse.ts` | `judgeRelapse` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 123 | `core/charter/scheduler.ts` | `run` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 121 | `core/reply.ts` | `runWiredRetrievalLoop` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 121 | `adapters/window-readings.ts` | `windowReadingsOf` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 121 | `adapters/ui-api-mobile.ts` | `mobilePageScriptStateAndRender` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 120 | `core/memory/segment-clauses.ts` | `splitClauses` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 119 | `core/subconscious/topic-sleep.ts` | `consolidateTopics` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 119 | `core/subconscious/ingest.ts` | `ingestSentence` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 117 | `adapters/snapshot-entry.ts` | `runSnapshotTurn` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 116 | `adapters/ui-api-mobile-boot.ts` | `mobilePageScriptActionsAndBoot` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 116 | `adapters/local-service.ts` | `startLocalService` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 115 | `cli/main.ts` | `turnBody` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 113 | `core/subconscious/sleep-third-layer.ts` | `condenseThirdLayer` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 112 | `core/memory/topic-tree.ts` | `mergeTreeLines` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 111 | `core/subconscious/sense-importance.ts` | `senseImportanceEntriesOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 110 | `core/memory/topic-stream.ts` | `mergeThemeStream` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 110 | `core/memory/topic-store.ts` | `fromDiskShape` | — | **例外** | 纯表/文案，拆了只多间接 |
| 110 | `core/memory/creed-store.ts` | `applyElection` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 109 | `core/memory/topic-motif.ts` | `mergeMotifLines` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 105 | `core/subconscious/dream.ts` | `dreamPass` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 104 | `core/tools/model-tools.ts` | `executeTool` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 103 | `core/subconscious/activation-stack.ts` | `appendActivationDetail` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 103 | `core/scheduler.ts` | `timer` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 103 | `core/idle/cycle.ts` | `runIdleCycle` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 103 | `core/expression/state-matrix.ts` | `expressionViolations` | — | **例外** | 纯表/文案，拆了只多间接 |
| 102 | `core/subconscious/thinking-memory.ts` | `storeThinkingConclusion` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 102 | `core/model/stream.ts` | `runStream` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 101 | `core/modules/idle-cycle.ts` | `createIdleCycleModule` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 99 | `core/subconscious/layers.ts` | `growLayers` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 98 | `core/memory/fact-check.ts` | `numberOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 97 | `core/memory/topic-store.ts` | `toDiskShape` | — | **例外** | 纯表/文案，拆了只多间接 |
| 97 | `adapters/init-profile.ts` | `profileOf` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 96 | `core/expression/prompt-sections.ts` | `expressionSectionsOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 95 | `core/memory/token-two-tier.ts` | `buildKeyframeLexicon` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 95 | `core/catchup/run.ts` | `runActions` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 95 | `adapters/belief-wire.ts` | `runBeliefRound` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 94 | `core/memory/compound-tier.ts` | `resolveCompoundTier` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 94 | `core/diary/trigger.ts` | `createDiaryTriggerModule` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 94 | `adapters/checklist-wire.ts` | `createChecklistDesk` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 93 | `adapters/openai-api.ts` | `buildOpenAiRoutes` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 92 | `core/workbench/foreground.ts` | `checkPromptLayers` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 91 | `adapters/init-state.ts` | `buildInitStateRoute` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 91 | `adapters/creed-config.ts` | `loadCreedConfig` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 90 | `core/numeric/emotion-round.ts` | `emotionRound` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 90 | `adapters/blank-wire.ts` | `blankStateOf` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 89 | `core/memory/entry-ddl.ts` | `sweepExpiredEntries` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 89 | `core/memory/creed-growth.ts` | `recomputeAffection` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 88 | `cli/init-first.ts` | `runFirstInit` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 87 | `core/numeric/affection-impulse.ts` | `validateStepWidth` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 87 | `core/modules/idle-cycle.ts` | `class.handle` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 87 | `core/expression/address-frame.ts` | `load` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 86 | `core/memory/expectation-window.ts` | `requireExpectationConfig` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 86 | `core/init/persona-endpoints.ts` | `loadPersonaTable` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 85 | `core/subconscious/token-dictionary.ts` | `parseTokenDictionary` | — | **拆** | 直线校验，可按判定步骤抽具名子函数（搬移） |
| 85 | `adapters/init-state.ts` | `handler` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |
| 84 | `core/subconscious/layers.ts` | `layerWindows` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 84 | `core/memory/topic-tree.ts` | `applyTreeDecision` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 84 | `core/memory/omen.ts` | `detectOmen` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 83 | `core/model/wiring.ts` | `runWiring` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 83 | `core/memory/belief.ts` | `applyBelief` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 82 | `core/modules/due-settlement.ts` | `sleepSettle` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 82 | `core/modules/blank.ts` | `createBlankModule` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 82 | `core/memory/recall-window.ts` | `readFromBlocks` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `core/subconscious/prune.ts` | `applyPrunePlan` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `core/memory/topic-trace.ts` | `traceLine` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `core/memory/inject.ts` | `assembleMemoryMaterial` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `core/memory/belief.ts` | `beliefMaterialOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `core/catchup/continuous.ts` | `continuousReadingOf` | — | **拆** | 单域算法，可按阶段抽子函数（多数是搬移） |
| 81 | `adapters/memory-store.ts` | `migrateLegacySeeds` | — | **拆** | 装配/接线，可按路由/端点分组搬移 |


统计：115 条里 **9 项拆件内 8 条**（都在第 1 项 `ui-api` 的回合链文件上，拆需把局部状态改成显式入参＝重构级）；
建议「拆」111 条、「例外」4 条（纯数据/文案表）。最大五条：`createDueSettlement` 789、`runRetrievalLoop`(core/retrieval-loop) 334、
`composeReplyFromReadings` 311、`turnHandler` 258、`postTurnWork` 250。

---

## 五 · 风险与待办

1. **基线从 78 涨到 115 会"看起来变红"**：涨的 37 条全是修尺子前就 >80 的（清单见上）；这是把藏起来的债摆到桌上。**需要所有者签字**。
2. `check-wiring` 的条数从 13 变 16（此前 3 条失败导致后续断言不可达）；不是新增判据。
3. 8 条第 1 项遗留函数仍在清单里（见 §四「9 项内」列），所有者批"拆"的话，需要一单专门做状态接力重构。
