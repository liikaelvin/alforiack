# 外包任务单：提示词数据源审计与隐藏问题清单

> 交单人：主线程（提示词分层实现方）  
> 接收人：外部审计/实现者  
> 目标：独立审计“提示词分层”所需的真实数据源，找出缺失、错位、空值、旧路径、重复、缓存边界问题；**只写审计报告与夹具，不改产品代码**。  
> 主线程不会与你抢同一工作区；你使用独立 worktree/分支。

## 1. 背景（只给必要信息）

心云正在把提示词从“一整段八段模板”改成“按稳定性排序的分层提示词”：

- TurnBase（一轮一次）：稳定层、状态层、动作记忆、涌现层；
- StepLog（同轮每步）：用户原话、工具调用、工具结果、steer；返回区是 StepLog 的视图；
- 原则：稳定前缀缓存、空段不渲染、库内容直接镜像、只有介绍/标题由提示词层写。

当前主线程已完成：

- `docs/prompt-layers-plan.md`：分层原则与正式文案；
- `app/src/core/prompt/layers.ts`：纯分层器；
- `app/scripts/check-prompt-layers.mjs`：纯夹具；
- `app/scripts/preview-prompt-layers.mjs`：真实运行目录预览。

**但产品 turn 还没接入分层器**；旧八段 prompt 仍在用，V2 数据没有完整进入提示词。  
你的任务不是接产品，而是把“到底哪些数据可用、哪些是空/旧/错位/重复”查清，形成可执行清单。

## 2. 工作方式与边界（重要）

- 使用**独立 git worktree 或独立 clone**，分支建议 `audit/prompt-data`；不要直接改主工作区。
- **只允许写**：`docs/prompt-audit/**`。
- **不允许改**：`app/src/**`、`product/**`、`app/runtime/**`、`app/data/**`、`prompts/**`。
- 不启产品、不跑真机、不改档案、不提交主分支。
- 需要测试代码时，只放 `docs/prompt-audit/` 或你自己的分支；不要动主线程的 `app/scripts/**`。
- 所有结论必须带 **文件:行** 或 **真实运行目录读数**；没有证据的推测标“待确认”，不要写“已确认”。
- 不把旧文档当事实；以当前工作树代码和真实数据为准。

## 3. 阅读范围（按顺序）

1. `docs/prompt-layers-plan.md`（口径）
2. `docs/handoff-prompt-layers.md`（当前状态与已知问题）
3. `app/src/core/prompt/layers.ts`（分层器）
4. `app/src/core/prompt/render.ts`（旧八段）
5. `app/src/core/cycle-materials.ts`（第一轮/检索后材料）
6. `app/src/core/reply.ts`（H106 密封、材料出口、prompt 调用）
7. `app/src/adapters/ui-api.ts`（`buildPromptLogBlock`、turn 装配、V2 涌现）
8. `app/src/core/memory/**`、`app/src/core/charter/**`、`app/src/adapters/*wire*.ts`（数据来源）
9. `app/data/**`（情绪/感情/参数/提示词）
10. 真实运行目录：`_tmp/rm-cut/app/runtime`（样本）或 `product/archives/<当前档案>/app/runtime`（先确认路径再做）

## 4. 审计对象（逐项给结论）

### A. 稳定层

- 客观身份：`snapshot.character.archive` 哪些字段可用？缺哪些？哪些是主观、不能进“客观身份卡”？
- 常驻认知：`cognition.json` 的 `self/user/world` 实际内容、空槽、与 `cognition-lexicon` 的区别。
- 生效信念：`beliefs.json` 当前项（`replacedBy === null`）、历史沿革（`replacedBy`）能否取出；空库怎么表现。
- 规则/工具说明：现有规则常量在哪；真实工具/检索协议是什么；哪些“工具”只是 UI 块、不能写进 prompt。

### B. 状态层

- 情绪 10 维、感情 5 维、整体感受、表达、世界/时间的真实字段与空值。
- 哪些字段该进提示词、哪些只是读数；有没有 id 未翻中文、undefined、缺维。
- 状态层与旧八段的重复/冲突。

### C. 动作记忆层

- `topic-store.blocks[]` 的 `level/seg/entries/mergedFrom`：真实层级、重复块、空块。
- “时段/天/周/月/年”同一原文重复出现几次；展示层应该取哪一级，现状有没有去重。
- `chat-log.json` 与 `records` 的边界：最后一块之后哪些是“未整理原文”；跨时段怎么切。
- 块头需要哪些字段（seg/level/条数/时间范围）；当前 `buildPromptLogBlock` 读的 `types/summary` 是否还在。
- 直接镜像时，哪些正文会被截断/改写/丢换行。

### D. 涌现层

- 回忆涌现：`recall-emergence`/`recall-links` 落盘适配器是否接线；命中条目形状；阈值来源。
- 认知涌现：`cognition`/`cognition-lexicon` 能否给出“与现有信念高度重合”的条目；现有读口是否密封。
- 期待涌现：`expectation-chains` 的 open 链、points 事件；有没有“与现有活动期待高度重合”的判定。
- 三源去重：与动作记忆/命中重复的条目现状。
- “建议性，不干扰判断”的文案位置；现在有没有命令式措辞。

### E. 返回区 / StepLog

- 当前检索循环的返回是什么（messages？user receipt？tool block？）；有没有时间/工具/结果三元组。
- 产品路径是否每步重拼 system；`fixedPrompt` 是否逐字不变。
- 空结果、工具失败、steer、超预算的真实表现。
- 返回区与 `log-block`/`prompt-dump` 的关系。

### F. 缓存与空值

- 稳定层实际能保持多久不变；信念/认知变更会不会打破 `stableHash`。
- 空数组/`null`/缺文件/坏 JSON 四种情况，各数据源分别怎么表现。
- 当前 prompt 有没有“（本轮无）”、固定骨架、空标题占 token 的情况。
- 旧八段与新分层器同时存在时，哪些内容会重复。

## 5. 交付物

写到 `docs/prompt-audit/`：

1. `REPORT.md`
   - 按 A–F 分节；
   - 每节一张表：`项 | 来源（文件:行/运行目录） | 现状 | 期望 | 缺口级别 P0/P1/P2 | 修复归属（主线程/审计/待定）`；
   - 末尾“隐藏问题 Top 10”，每条带证据与影响。
2. `fixtures/`
   - 至少 4 份最小 JSON：正常、空库、缺文件、坏/旧结构；
   - 说明每份对应哪个数据源、预期提示词层行为。
3. `CHECK.md`
   - 如何在不改产品的前提下复现每条结论；
   - 命令、路径、读数。
4. `OPEN-QUESTIONS.md`
   - 需要所有者/主线程裁决的语义问题（例如块层级选哪一级、未整理边界、工具说明范围）。

## 6. 验收

- [ ] A–F 每项都有“有/无/空/错位”的明确结论，带文件:行或读数；
- [ ] 至少 10 条隐藏问题，按 P0/P1/P2 分级；
- [ ] 每份 fixture 能说明一个真实边界（空、坏、旧、重复）；
- [ ] 不修改产品文件；`git status` 只出现 `docs/prompt-audit/**`；
- [ ] 结论可被主线程直接拿去改代码，不需要二次考古。

## 7. 时间与协作

- 先交 `REPORT.md` 的目录 + Top 10（不必等全部完成），主线程确认优先级后再补细节。
- 不要等“产品接好”才做；现在旧路径和新层并存，正是审计窗口。
- 主线程会并行做 `prompt-layers-wire` 与产品接入；你的报告用于堵隐藏问题，不用于评价实现。
- 有冲突或需要裁决，写进 `OPEN-QUESTIONS.md`，不要自行改产品口径。

## 8. 不在本单范围

- 不实现产品 turn 接入；
- 不重写提示词文案；
- 不迁移/删除旧数据；
- 不跑真机、不调模型、不改档案；
- 不评价画布/代码图。
