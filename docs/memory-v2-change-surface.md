# 心云记忆 v2 · 改动面逐行清单（落地第 0 步）

> 对应 `docs/memory-v2.md` §十一。**本单只出清单，一行代码未改。**
> 代码基线：`app/src`（TS 源）＋ `app/data`（数据件）＋ `app/scripts`（自检）＋ `team/ui`（UI 源）。
> 行号取自当前工作树（`app/src/adapters/ui-api.ts` 3092 行等），改动后即失效，动第一行前须复核。

> ## 执行纪录（2026-12-01；所有者授权「你自己确认好就可以了」后开工）
>
> **已落地并进门禁**（`tsc 0`；gate 十七步；负控 NC-1…NC-16 全 ok）：
>
> | 批 | 内容 | 证据 |
> |---|---|---|
> | A0 | `core/memory/blockchain.ts`（块形状 / `prevHash` 接链 / 追加不可改 / 篡改必红）＋ `scripts/check-memory-chain.mjs` | 22/22 PASS；gate **S9** ＋ NC-9 |
> | A1 | `core/memory/record.ts`（五种行类型，§9.1）＋ `adapters/memory-record-file.ts`（追加写 `app/runtime/records/<day>.md`）＋ `/turn` 落 `用户：`／`角色[分析]：`／`角色：` | 32/32 PASS；gate **S10** ＋ NC-10 |
> | R6 | 思维链落料（§9.3 硬需求 1）：`core/model/sse.ts` 认 `reasoning_content`／`reasoning` 出独立 `reasoning` 事件；`core/model/stream.ts` 新增 `onReasoning` ＋ `reasoningChars/reasoningText`（**不进台词、不进 display**，§10.6）；`ports/llm.ts` 的 `stream` 增第三个可选参数；`cli/product-model.ts` 透传；`adapters/model-local-endpoint.ts`（**真运行路径**）解析并上交；`core/reply.ts` 加 `onReasoning`；`ui-api.ts` 收料后写 `角色[分析]：…`，收不到写 `角色[分析]（缺）` | 17/17 PASS；gate **S12** ＋ NC-12 |
> | C | `core/prompt/log-block.ts` 读法换代（块头行取代摘要行；7 天滚动窗口；旧数据降「其它」）＋ `ui-api.ts:buildPromptLogBlock` 优先读块的 `types` | 17/17 PASS；gate **S11** ＋ NC-11 |
> | R8/R9-part1 | `core/memory/recall-window.ts`（**按块开窗**纯函数：块键命中／原文取料／§七-2 预算 12 条·120 字／排序口径**如实标注** `score`↔`time`）＋ `scripts/check-memory-recall-window.mjs` | 23/23 PASS；gate **S13** ＋ NC-13 |
> | R7（补完 2/3） | `adapters/memory-record-file.ts:tryRecordToolLine`／`tryRecordToolLines`（**只记行、不发页面块**；一批按工具去重）＋ `adapters/handoff-wire.ts`（门铃真收下后写 `handoff`）＋ `adapters/scribe-wire.ts`（整批一次写 `propose_entry`／`propose_revision`） | `check-memory-record.mjs` **42/42**（T9–T13 含静态断言、去重与负控制）；gate **S10** |
> | 真端到端证据 | gate **S4** 冒烟真跑一轮 `/turn` ⇒ `_tmp/g4/*-run/app/runtime/records/<day>.md` 里五类行齐全（`用户：`／`角色[分析]（缺）`／`角色：`／`角色[工作：memory.tidy]`／`角色[工作：propose_entry]`） | 见 `docs/memory-v2-selfcheck-status.md` §二·五 |
> | 档案安全（核过 + 断言） | 剧本落在 `app/runtime/records`；产品的 `product/app/runtime` 是**目录联接**（→ `product/archives/<id>/app/runtime`）⇒ 剧本天然按档案隔离，**不串台**。已加回归断言（T14：目录必须是相对路径且在 `app/runtime` 下，含负控制） | `check-memory-record.mjs` **49/49**；gate **S10** |
> | E2E 从"看见"变"断言" | 新增 `scripts/check-memory-record-e2e.mjs`：读 **S4 冒烟真跑那一轮**留下的剧本，断言五类行齐全、工具标识是原文、**不许连续 3 行完全相同**（10 行重复那次的回归）、无空行／无行首空白；目录不存在 ⇒ 明示 SKIP（不把"没跑过"当通过） | **15/15 PASS**；gate **S16** ＋ NC-16 |
> | 多段话并成一行（真跑抓到） | 她那句带两个空行的回话原样落盘会破坏「**行**是最小单位」⇒ `record.ts:oneLineOf` 把行内换行并成全角空格 `　`（措辞不丢、不造新标记） | 自检 T15 四项；`check-memory-record.mjs` **49/49** |
> | R1b（真库读数逼出来的修） | 发现「先补断裂行再切窗口」会把从最老时段到今天的**每个空日**都补成「想不起来了。」——真库实测 **132 行／273 处／2305 字**。改法：`core/prompt/log-block.ts:windowedLogOf`（**先切 7 天窗、只在窗内补断行**，窗外折成那两行占位），`ui-api.ts` 改走它 | 真库同口径重跑：**2305 → 243 字**、24 行；`check-memory-log-block.mjs` 21/21（新增 T5b 与 T9 回归）；gate **S11** |
> | 预览工具（不进 gate） | `scripts/preview-memory-prompt.mjs`：拿**真库**（`product/app/runtime/`）把改前／改后两版提示词段落并排打出来，并报「检索打开后能拿回多少字」＋「若她此刻按块回忆会拿到什么」 | 产物 `_tmp/memory-preview/prompt-before-after.md` |
> | R5-part1 词元评分 | `core/memory/memory-score.ts`：§五 的算式（加权平均除权重和，分量归一到 [0,1]，越界不夹取）＋`orderByScore`／`compressByScore`（并列按 `ref` 定序）；数据件 `app/data/memory-score.json` 的 `weights` **留 null**、`loadScoreWeights` 返回 `pending:true`（**代码里零默认权重**） | `check-memory-score.mjs` **24/24**（T7 断言"谁偷偷填了数就红"）；gate **S14** ＋ NC-14 |
> | R9-part2 接检索往返 | `core/retrieval-loop.ts`：`blockRecall` 取料口＋块键分流（`isBlockKeyOf`）——块键 ⇒ 交该段原句、没给取料口 ⇒ 与改前逐字相同、空块 ⇒ 诚实回执、非块键 ⇒ 不碰取料口；教学段加一行「按时段整段翻」；`core/reply.ts`／`adapters/ui-api.ts` 全链透传（**只在 `retrievalLoop` 配置存在时才建** ⇒ 产品行为不变） | `check-memory-recall-round.mjs` **16/16**；gate **S15** ＋ NC-15 |
>
> **清单里三处与实际不符，已照实改**：
> 1. **N2 写盘不叫 `record-file.ts`**：`adapters/record-file.ts` 早被阶段-1 的证据记录口占用（`writeRecordFile`）⇒ 记忆剧本写口取名 `adapters/memory-record-file.ts`。
> 2. **R7 只落了一半**：`emitToolBlock` 全仓仍只有 2 个调用点（都是 `memory.tidy`）。已把「发块 ⇒ 必留工作行」收进 `ui-api.ts:emitToolBlockAndRecord` 一个出口；`handoff`／`propose_entry`／`propose_revision` 已于 2026-12-01 **补只记行**（`tryRecordToolLine`，不发页面块）；`worker.dispatch` 在 `app/src` 里**根本不存在**（子系统未接），到它接进来时补 1 行即可。
> 3. **gate 不是「加一步」而是加六步**：链（S9）、剧本（S10）、读法（S11）、思维链（S12）、按块开窗（S13）、词元评分（S14）各自独立判据、各自负控。
> 4. **§十一 说「`core/memory/sse.ts`」，实际两条解码路**：`core/model/sse.ts`（core 解码器）与 **`adapters/model-local-endpoint.ts`（产品真跑的那条，自己读 SSE 帧）**。R6 两处都改了，否则真机收不到思维链。
>
> **落地状态（2026-12-01 收尾更新，取代下面那段"未落地"）**：R1／R2／R3／R4／R5／R6／R7／R8／R9／R10 **全部落地**，
> G1（提示词 v22）与 G2（tidy-vote 迁走并删除）已办，G3（schema 的 `blocks` 段）已补；
> 门禁已到 **二十一步**（S1–S20 ＋ 原 S1–S8），负控 **NC-1…NC-20**。
> 仍未做完的只有三件：**G5 的自检欠账**（`h105` 夹具脱节、`h277` 判据陈旧、`h312` T5 缺历史夹具）、
> **G6 旧整理链 `tidyDaypartNow` 的作废**（零产品调用点；删代码要所有者一句话）、
> **④ 剧本行时刻**（我判断暂不做，收益要等真要用 `types[]` 归时段时）。
>
> ~~未落地（旧记录，已被上面取代）~~：R2 · R3＋G1 · R4 · R5-part2 · R9-part2 · R10。
>
> ⇒ 需要所有者回的只剩下 `docs/memory-v2-open-questions.md` 里那两条**精度**口径（桩面细分／情绪封顶），
> 以及 G6 要不要删旧链。
>
> ⚠️ **上线顺序风险（已解除）**：检索**已按所有者裁定打开**（`cli/serve.ts` 与冒烟都传 `retrievalLoop`，
> 门禁 S4 断言 `readings.retrievalLoop` 存在）。所以"C 批之后过去时段只剩块头行、回忆却调不动"这个风险不再成立。

## 〇、先订正一处口径（已同步改 `docs/memory-v2.md`）

`memory-v2.md` §五 原有两句「每块有自己的衰减速度（由块内 types 决定）」「全局档位改成块级速度」，
与 §10.4「工具不参与决定速度」、§10.10「不做块速度档」矛盾。**按 §10 定稿为准**：
速度只由 `挂桩 × 情绪强度 × 词元重要度` 定，块不分速度档；四档 DDL 只保留给「太泛池」清理。
本清单按订正后的口径写。

## 一、新增件（4）

| 编号 | 新件 | 内容 | 影响的判据 |
|---|---|---|---|
| N1 | `app/src/adapters/memory-tags.ts` | 监听工具调用 → 当轮条目 `types[]`（标签＝工具标识原文，不造词表） | 验收 §七-1（提示词出现工具标识） |
| N2 | `app/src/core/memory/record.ts` | 行式剧本写入：`用户：`／`角色[分析]`／`角色[回忆]`／`角色[工作：<工具>]`／`角色：` | 验收 §七-1；§9.3 两条硬需求 |
| N3 | `app/src/core/memory/blockchain.ts` | 块 `hash`＋`prevHash`＋`verifyChain` | **验收 §七-5（硬要求）**；新 gate 步 |
| N4 | `app/scripts/check-memory-chain.mjs` | 断链检出（正常库过；改一块必红） | 接进 `gate.mjs` 新步（见 §五） |

**N2 的落点与原设计不一致，须先裁**：§11.1 把 `record.ts` 放在 `core/memory/`，但它要写
`app/runtime/records/<day>.md`。而 `core/memory/**` 目前**零写盘**——`diary-write.ts:40` 逐字写着
「〔H37〕本件**不再有任何 fs 写调用**（`mkdirSync`／`writeFileSync`／`renameSync` 三条已随 `fsWriteText` 搬进」adapters。
且 `check-layers.mjs:81-87,325-328` 的扫描面只有 `core/modules/**`／`core/subconscious/**`／`core/*.ts`，
**不含 `core/memory/**`** ⇒ 写盘放那里**不会被 gate 拦住**，属"惯例违规、机器不报"。
建议：本体（拼行、行类型、seq）留 `core/memory/record.ts`，写盘落 `app/src/adapters/record-file.ts`（新增第 5 件）。

## 二、替换点逐行（10 处，对应 §十一 的 10 行）

### R1　提示词读法换代（摘要行 → 块头＋高权词元，7 天滚动）

规格只点了 `buildPromptLogBlock`，但**排版全在另一个文件**：取料在 adapters，渲染／断裂行／窗口折叠在 core。

| 位置 | 现状 | 改成 |
|---|---|---|
| `adapters/ui-api.ts:988-995`　`PromptLogBlockInput` | 只有 `nowSeconds`＋两个可选 `file` | 加块级入参（窗口天数、块预算）；`file` 保留给自检换盘 |
| `adapters/ui-api.ts:1020-1083`　`buildPromptLogBlock` | 读三池 `summary`（`:1046-1050`），按时段键归并摘要（`:1051-1061`），`foldToWindow`（`:1071`） | **改**：读块的 `types[]`／`entries[]`；窗口＝最近 7 天滚动（滑动，不是自然周）；窗外只块头，再往前一条「更早的记忆」占位 |
| `adapters/ui-api.ts:1031-1033`　当前时段原句 | 按 `daypartKeyOf` 过滤聊天记录，原文进提示词 | **改**：当前时段仍给原句（§10.9「骨架不变」），但行首带行类型前缀 |
| `core/prompt/log-block.ts:42-51`　`PromptLogDaypart` | 字段是 `summary: string \| null` | **改**：换成 `types[]`＋`tokens[]`；`summary` 降级为「块标签」且不进提示词 |
| `core/prompt/log-block.ts:70-71`　`LOG_SUMMARY_MAX_CHARS=30` | 摘要有 30 字上限 | **改**：换成「高权词元 ≤120 字」，30 字约束随之作废 |
| `core/prompt/log-block.ts:77`　`LOG_SUMMARY_WINDOW=16` | 按**条数**折叠（16 行） | **改**：按**7 天滚动时间窗**，条数只作次级上限 |
| `core/prompt/log-block.ts:92-97`　`summaryLineOf` | 渲染 `… ｜ 摘要：…` | **改**：`2026-11-29 睡前 ｜ 聊天 · 找人办事`（只有类型） |
| `core/prompt/log-block.ts:111-134`　`buildPromptLog` | 摘要行／断裂行分支在 `:121-123` | **改**：块头行＋窗外占位；`gapLineOf`（`:86`）语义保留（忘了要明说） |
| `core/prompt/log-block.ts:220-239`　`fillGaps` | 按**日**补断裂行 | **保留**（时间算术与 v2 不冲突）；窗口改了要重核边界 |
| `core/prompt/log-block.ts:253-261`　`foldToWindow` | 按条数折走最老的 | **改**：按时间窗折，折走部分只留块头 |

判据影响：验收 §七-1（有块头、无摘要句）、§七-2（问「昨天聊了什么」能先答有这事再忆细节）。
现有 `:1531` 的 `hasLog`／`hasRecall` 读数要加 `hasBlockHeader`。

### R2　话题库改形状：写「桩＋分数」块，不写 summary

| 位置 | 现状 | 改成 |
|---|---|---|
| `adapters/topic-store-file.ts:137-158`　`writeTopicStore` | `toDiskShape` → 原子写（tmp→rename→回读逐字校验） | **改**：磁盘形状加 `hash`／`prevHash`／`types`／`entries[].score` |
| `adapters/topic-store-file.ts:216-264`　`tidyDaypartPersistingStore` | 整理＋DDL＋一次写盘＋回读比对 | **改**：写块而不是写摘要；写盘前插 `blockchain.ts:appendBlock` |
| `adapters/topic-store-file.ts:224-238`　**冲库闸** | 要清零且盘上原本有内容 ⇒ 保留原库 | **必须原样保留**（`handoff` §五-1 的事故语义）；重写这段时判据一个字都不许放松 |
| `adapters/topic-store-file.ts:194-201`　`carryCoreAndCreeds` | 落盘前接回 `core`／`creeds`／`rawRecords` | **改**：再接回 `prevHash`（不然链断在每次写盘） |

判据影响：`h311 T1`（`:79-81` 断言 `TOPIC_STORE_VERSION==='topic-store/v6'`）⇒ 升版本即红，须同改；
`h311 T2`（`:88-99` 用 `summaryOf(...)` 造 5 条 entries）⇒ fixture 要换成块形状。

### R3　整理只挂桩＋打分

| 位置 | 现状 | 改成 |
|---|---|---|
| `core/memory/daypart-close-tidy.ts:1014-1274`　`tidyDaypartSegments` | 排队→N 跑→投票→落桩／两池 | **改**：只挂桩到条目＋打分排序，不产 `summary` |
| `:1049-1054`　`segmentParams` | 传 `summaryMaxChars` 给模型 | **删**该入参（模型不再写字） |
| `:1096-1107`　逐跑 `tidySegment` | N 跑（缺省由 `tidy-vote.json:params.runs` 给） | **改**：单跑即可（投票逻辑随 R4 废弃） |
| `:1108-1118`　`voteTidy`→`landedSummaries` | 投票决定落哪条摘要 | **改**：模型只回「这句挂哪个桩／多重要」，落 `peg`＋`score` |
| `:1121-1130`　`markRawReferenced` | 摘要引用句号写进 `referencedBy` | **保留**（条目仍要指回原句，细节才能回查） |
| `:1134-1163`　`applyTidySegmentDetailed` | 落摘要进桩 | **改**：落条目（`ref`／`peg`／`score`／`tokens`） |
| `:1166-1168`　`tooGenericItemsOf` | 投票打平 ⇒ 太泛池 | **改**：判据换成「挂不上桩」；池与 1h DDL 保留 |

判据影响：`h277-daypart-close-check.mjs`（59 条，验 H277 旧形状）、`h324-idempotent-check.mjs`（同段重跑去重）、
`h325`（段级定稿跳过）都要重跑核对。

### R4　`tidy-vote` 整体废弃（**连带面比文档写的大**）

| 位置 | 处置 |
|---|---|
| `core/memory/tidy-vote.ts`（682 行全件） | **删** |
| `app/data/tidy-vote.json`（62 行） | **删** |
| `app/scripts/h308-tidy-vote-check.mjs` | **删** |
| `core/memory/unpegged-expiry.ts:42`　`UNPEGGED_TTL_PARAMS_PATH` | **改**：参数改从自己的数据件读（现在指向 `tidy-vote.json`） |
| `core/memory/topic-agent.ts:1326,1341,2204,2234,2343` | **改**：这 5 处注释／缺省快照都声明「与 `tidy-vote.json:params` 同值」；数据件删了就成了悬空引用，须一并改到新数据件 |
| `core/memory/daypart-close-tidy.ts:1035,1038,785,791,794` | **改**：`voteMod` 的动态 import、`TidyVoteParams` 等类型全部连带 |
| `app/data/topic-store-schema.json:59`　`semanticsChange.h312` | 文档件，随改 |
| `adapters/ui-api-wired.ts:1009`、`adapters/topic-store-file.ts:445` | 注释里的 `tidy-vote.json:runs=3` 要改 |

**这不是「删一个文件」**：`tidy-vote.json` 是目前**未成条池／太泛池 TTL 的唯一取料口**（`unpeggedTtlMs`／
`tooGenericTtlMs`）。删它必须先把这两个参数迁到新数据件，否则整理链开头那次两池 DDL 直接崩。

### R5　遗忘：四档 → 按词元分数压缩

| 位置 | 现状 | 改成 |
|---|---|---|
| `core/memory/entry-ddl.ts:117`　`landedEntryDdlOf` | `expiresAt = landedAt + ttlMs`（档由关联级定） | **改**：主路径不算到期，改算 `score` |
| `core/memory/entry-ddl.ts:207`　`assignEntryDdl` | 每条落桩即定过期时刻 | **改**：只给「太泛池」这类清理路径用 |
| `core/memory/entry-ddl.ts:351`　`sweepExpiredEntries` | `expiresAt<=now` ⇒ **真删** | **改**：按词元分数从低往高丢到预算为止（不整段删） |
| `core/memory/forget-ddl.ts:66`　`FORGET_DDL_TIER_ORDER` | `one-hour／one-daypart／five-days／thirty-days` | **保留**（四档只留给太泛池）；**不许写第五档**（见 `handoff` §五-4） |

判据影响：`h312-forget-ddl-check.mjs`、`r70-forget-ddl-check.mjs`；验收 §七-4（同一输入同一排序）。

### R6　思维链落盘（§9.3 硬需求 1）

| 位置 | 现状 | 改成 |
|---|---|---|
| `core/model/sse.ts:72-77` | 只取 `choices[0].delta.content` | **改**：同时取 `reasoning_content`（或等价字段）⇒ `角色[分析]` 行 |
| `core/model/sse.ts:157`　`decodeSse` | 同上，非流式一并只认 content | **改**：同上 |
| `adapters/model/sse-post.ts` | 消费 `StreamEvent` | **改**：把分析增量交给 N2 的写入口 |
| 收不到时 | — | 写 `角色[分析]（缺）`＋记 gap，**不编**（§9.3 原文） |

判据影响：`h107-thinking-memory-check.mjs`（现有「thinking 不进记忆」的口径要改向）。
**这条与 owner「思维链不给用户看」（§10.6）不冲突**：只落她的记忆，不进 UI。

### R7　工具调用逐条落行（§9.3 硬需求 2）

| 位置 | 现状 | 改成 |
|---|---|---|
| `adapters/turn-progress.ts:64`　`emitToolBlock` | 只推页面块（SSE），**不落盘** | **改**：同一处并发一行 `角色[工作：<工具标识>]` 给 N2 |
| `adapters/ui-api.ts:2210`　整理开始 | `emitToolBlock({tool:'memory.tidy'...})` | 调用点不用改（落行收在 `emitToolBlock` 内）；只需确认工具标识原文 |
| `adapters/ui-api.ts:2348`　整理结束 | 同上 | 同上 |
| 素材 | 目前 `emitToolBlock` 全仓只有 2 个调用点（都是 `memory.tidy`） | **缺口**：`worker.dispatch`／`handoff`／`propose_entry` **目前根本不发 block** ⇒ §二 表格里那 4 个工具标识在运行时拿不到，须先补发点，否则 `types[]` 只有 `memory.tidy` 一种 |

这一格是 v2「事件类型＝监听工具调用」的**前置阻塞**：不改这里，N1 采不到东西。

### R8　检索切片兼容 `event` 形＋按块开窗

| 位置 | 现状 | 改成 |
|---|---|---|
| `adapters/memory-store.ts:689-741`　`readMemoryEntriesForRetrieval` | 只认 `id`／`text`（`:702-707` 缺 text 直接跳过并点名） | **改**：兼容块／`event` 形（`ref`＋`tokens`），按块开窗 |
| `:708-711`　`tokens` 现抽 | 缺 `tokens` 用 `extractTokens` 现算 | **保留**（同一支分词器口径） |
| `:729-732`　缺字段点名 | 缺 `at`／`lastAt`／`useCount` 记 gap 但仍进切片 | **保留**（不拿 0 顶的既有纪律） |

判据影响：`r93-retrieval-loop-check.mjs`、`h105-retrieval-context-check.mjs`。

### R9　检索接线（**文档点错文件**）

§十一 写「`core/reply.ts` 检索接线 → `memory.recall({seg})`」。实情：

- `core/reply.ts:169` 逐字写「本件**不读盘、不造记忆**」——检索不在 reply.ts；
- 实际链路是 `adapters/ui-api.ts:1468-1481`（组切片）→ `:1513-1518`（`retrievalLoop`）→
  `core/retrieval-loop.ts`（781 行，两段编排）→ `core/retrieval-round.ts:255` `runRetrievalRound`
  → `core/retrieval-tools.ts:125` `searchMemory` → `core/memory/recall.ts:122` `rankMemories`；
- 工具标识在 `core/retrieval-tools.ts:43` 是 `'memory' | 'cognition' | 'diary'`，**没有 `memory.recall` 这个名字**
  （`memory.recall` 只出现在提示词文本 `prompt/log-block.ts:82` 和页面映射 `chat.html:983`）。

⇒ 要改的 4 处：`retrieval-tools.ts:125`（入参加 `seg`）、`retrieval-round.ts:255`（按块展开）、
`recall.ts:122`（命中＝一次被想起，加分）、`ui-api.ts:1468-1481`（切片来源换块）。
**另外**：产品装配没开检索（`ui-api-wired.ts` 里没有 `retrievalLoop`）⇒ 现状是她**根本不会回忆**；
v2 打开检索是行为变化，属验收 §七-2 的探针前提，要单独报给所有者。

### R10　UI：拒收 → 可插（steer）

| 位置 | 现状 | 改成 |
|---|---|---|
| `team/ui/chat.html:922` | 注释逐字「还没发完时进来的一律拒收（不排队、不插话）」 | **改**：改成 steer（插队消息进当前上下文，不是排队也不是丢弃重来） |
| `team/ui/chat.html:929`　`PHASE_TEXT` | 已有 `recalling:'她在回忆'` | **保留**（v2 正好用上） |
| `team/ui/chat.html:983`　`TOOL_TEXT` | `'memory.recall':'翻记忆'` 等 3 条 | **保留**（这正是 §二 说的「显示层可选映射」，与分类无关） |

注意：`team/ui/` 是 UI 源，改 `product/ui` 会被 `build-product` 覆盖（`handoff` §六）。
判据影响：`check-ui.mjs`（gate S7）。

## 三、文档没列、但不动就做不成（6 处缺口）

| 编号 | 位置 | 为什么要紧 |
|---|---|---|
| G1 | `prompts/topic-merge.v19.md`（`topic-agent.ts:1315` `TIDY_V19_PROMPT_PATH`；正文注入在 `daypart-tidy-wire.ts:68`、`daypart-close-tidy.ts:1025`） | 现行提示词正文逐字要求「一句 ≤30 字摘要」⇒ 不改提示词，模型照样产摘要。§十一 通篇没提提示词，这是**最大漏项**；要出 v22 版（只判挂桩＋打分） |
| G2 | `app/data/tidy-vote.json` | 见 R4：删之前要先迁 `unpeggedTtlMs`／`tooGenericTtlMs` |
| G3 | `app/data/topic-store-schema.json` | 形状唯一事实源；`h311 T1` 逐项比对 `storeVersion`，链字段要进这个文件 |
| G4 | `app/data/forget-ddl.json` | 四档表；太泛池清理仍读它 |
| G5 | `app/scripts/h311-topic-store-check.mjs`（`:79-81` 版本断言、`:88-99` summary fixture）、`h277`、`h312`、`r70`、`h324` | 都会因形状／判据变化而红，须同批改，否则 gate 过不去 |
| G6 | `core/memory/daypart-close-tidy.ts:420,445,564`（`buildTidyPrompt`／`parseTidyReply`／`tidyDaypartNow`，H277 旧形状，已标 deprecated） | `h277` 的 59 条仍在验它。v2 要不要连它一起作废，**请裁定**（不裁就两份整理链并存） |

## 四、废弃清单（合并）

- `core/memory/tidy-vote.ts`（全件）
- `app/data/tidy-vote.json`
- `app/scripts/h308-tidy-vote-check.mjs`
- `core/memory/daypart-close-tidy.ts:tidyDaypartNow` 及其 `buildTidyPrompt`／`parseTidyReply`（**待裁定**，见 G6）
- `core/prompt/log-block.ts:LOG_SUMMARY_MAX_CHARS`／`summaryLineOf`／`LOG_SUMMARY_WINDOW=16`

## 五、自检与 gate 影响矩阵

`gate.mjs:256-339` 现有 9 步：S1 check-deps → S2 tsc-build → S3 check-routes → S3b check-snapshot →
S4 smoke-chain → S5 check-model-routes → S6 check-layers → S7 check-ui → S8 check-archive-switch
（`handoff` 里的「S1–S8」指的就是这 9 个 id）。

| 要加的步 | 内容 | 备注 |
|---|---|---|
| **S9** | `check-memory-chain.mjs`（N4） | 排在 S8 之后；`runOne`（`:341`）与 fail-fast 逻辑不用改 |
| 负控制 | 改一块 ⇒ 校验必红 | `--neg-control` 现有 NC-1…NC-8（`gate.mjs:525-581`），加 NC-9 |

| 自检 | 受哪条改动影响 | 处置 |
|---|---|---|
| `h277-daypart-close-check.mjs` | R3、G6 | 重写判据或随旧链一并作废 |
| `h308-tidy-vote-check.mjs` | R4 | 删 |
| `h311-topic-store-check.mjs` | R2、G3 | 改版本断言＋fixture 换块形状 |
| `h312-forget-ddl-check.mjs`／`r70-forget-ddl-check.mjs` | R5 | 四档语义收窄到太泛池，断言要改 |
| `h324-idempotent-check.mjs` | R3 | 同段重跑去重按身份键，落库形状变了要跟 |
| `h107-thinking-memory-check.mjs` | R6 | 口径反转（分析要进记忆） |
| `h105-retrieval-context-check.mjs`／`r93-retrieval-loop-check.mjs` | R8、R9 | 检索从「关」到「开」，读数基线要重立 |
| `check-ui.mjs` | R10 | 拒收改可插，页面行为断言要重写 |
| **全部** | 任何一条形状改动 | `tsc`（S2）＋`build-product`＋`check-layers`（S6）照旧跑，末行必须 `GATE PASS` |

## 六、三条要先裁的事（不裁就写不下去）

1. **N2 写盘放哪**：照 §11.1 放 `core/memory/record.ts`（惯例违规、机器不拦），还是照 H37 惯例加
   `adapters/record-file.ts`？我建议后者。
2. **R7 的前置缺口**：`worker.dispatch`／`handoff`／`propose_entry` 现在**不发** `emitToolBlock`，
   不补发点，`types[]` 只能记到 `memory.tidy`。补发点属新开工，不在本清单内——要不要一起做？
3. **R5 与「不整段清空」的口径差**：`entry-ddl.ts:351 sweepExpiredEntries` 现在是**真删**；
   §10.3／§10.10 要求「保留碎片、按词元丢到预算」。改的是「删整条」还是「删词元」，跟 1h DDL
   怎么并存，需要一个明确口径（我读 §10 的结论是：条目引用不删，只丢词元；真删只留给太泛池与用户手动删）。

## 七、建议批序（每批可单独验，别跳）

| 批 | 内容 | 单独验什么 |
|---|---|---|
| A | G1 提示词 v22 ＋ R3 ＋ R4（含 G2 参数迁移） | 整理不再产 `summary`；`tsc`／`h311`／原 `h324` |
| B | N1 ＋ R7（补齐 4 个工具发点）＋ N2（写 A 批的块） | 库里出现 `types[]`；剧本文件有 5 类行 |
| C | R1（提示词读法）＋ G5 相关自检 | 提示词有块头、无摘要句；窗口＝7 天 |
| D | N3 ＋ N4 ＋ gate S9／NC-9 | 正常库过；改一块必红 |
| E | R8 ＋ R9（检索打开） | 问「昨天聊了什么」⇒ 先答有这事再忆细节（探针自动跑） |
| F | R5（词元排序压缩） | 同输入同排序 |
| G | R10（UI 可插） | 回忆中插话能打断／改变走向 |

C 批之前必须先做 A／B：读法换代依赖块形状与剧本落行，倒了顺序就没有东西可读。
