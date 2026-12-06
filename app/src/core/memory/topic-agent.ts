/**
 * core/memory/topic-agent.ts —— 〔H278·ta〕**话题归并交云端**（取料 → 调用 → 校验 → 重试 → 落库）
 *
 * > 〔H303·tidy〕**本件的现行入口是文件末尾的 v19 整理链**（`tidySegment`：段 → 若干摘要 →
 * > 面／桩／并列数／不成条 → 桩 or 未成条池）。下面 H278–H291 的 v9 链（三动作／话题线 `ts:`／
 * > 十六母题）**保留并标 `deprecated`，只为回退**：产品路径不再调用它，末节注释逐条写明。
 * > 数据件：桩表 `app/data/motifs.json`（motifs/v3）、提示词 `prompts/topic-merge.v19.md`、
 * > 落库形状 `app/data/topic-store-schema.json`。
 *
 * ## 口径（所有者裁定，H278 简报逐字）
 * 「彻底把话题归并交给云端，这是最好的选择。」「还要允许话题发展：话题名称可以迭代，形散而神不散。」
 * 「主旨没必要存在，直接：对话段，摘要归入话题线（话题是一条线）。」「得让模型结构化输出。」
 * 「让模型先读话题库再归并，归不进去就看新话题重不重要，不重要的就不归了，等着被删。」
 *
 * ## 最终形状（本地只负责取料、校验、落库）
 * ```
 * 天 → 时段 → 对话段（事件） → 云端：读话题库 → 三选一 + 写摘要 → 话题线（一条线 ＝ 一串摘要）
 * ```
 * 「主旨」这个概念**不存在**：摘要就是话题线上的 entry。
 *
 * ## 数据结构
 * 唯一形状事实源＝`app/data/topic-line-schema.json`；本件的 `TopicLine`／`TopicLineEntry`／`TopicNameChange`
 * 是它的运行时类型副本（`app/scripts/h278-topic-agent-check.mjs` T1 逐项比对）。
 * **线的身份靠 id**（`ts:` 前缀）；名字可迭代，改名留痕（`nameHistory` 只追加，旧名不丢）。
 * **不做任何字面相似度计算**（θ 已废弃，`app/data/topic-merge.json` 里标 deprecated，不物理删）。
 *
 * ## 云端一次调用的形状
 * 输入：① 现有话题库（每条线：id ＋ 名字 ＋ 各段摘要，每段前是它在本线里的编号）
 * ② 本次的一个对话段（原文，整段喂）。输出只回一行 JSON（字段名以提示词正文为准）：
 * `{"choice":"接已有|开新线|不落线","lineId":"ts:…","afterEventId":"…","renamedTo":"…","lineName":"…","summary":"≤25字","why":"≤40字"}`
 * （H280 起：`why`／`renamedWhy` 上限 40 字，与提示词同值；H291 起：JSON 键是 `choice`，字段按 choice 取用，见下。）
 * 旧口径的 `action` 键与中英动作名（落线／开线／岔口／并线／merge／new／branch／join／drop）仍被归一收下。
 *
 * ## 〔H286〕五个动作 ＋ 两个指针（所有者裁定逐字）
 * 「允许拆分或者合并。但是我们只看后来的，不管从前的。就像是铁轨的岔路口或者合并。
 * 记下合并或者分岔口就行，保证一条链能从头到尾。」「归入话题线不在乎隔了多长时间。唯一的限制是遗忘。」
 * ```
 * 开线    从头开始                                        → new      （无指针）
 * 落线    接到某条线后面（只能接在它之前的线后；距离不限）  → merge    （lineId）
 * 岔口    从某条线的某一点分出去，走新支线                 → branch   （branchFrom: lineId ＋ afterEntryId）
 * 并线    两条线是同一件事的两头，汇成一条                 → join     （mergeFrom: ≥2 × {lineId, afterEntryId}）
 * 不落线  过渡／应答／确认，不成线                         → drop     （无指针）
 * ```
 * **历史不可重写**：旧线旧 entry 一字不动；新线只加指针（`branchFrom`／`mergeFrom`）。
 * **指针必须指向真实存在的线与段**（否则 ② 拦下）。**时间距离不进任何判据**：查询表里没有「隔了多久」。
 * 「段编号」＝ entry 的 `eventId`（每条 entry 由哪个对话段来，全局唯一，见 `app/data/topic-line-schema.json`）。
 *
 * ## 〔H291〕三动作 ＋ 必填 `afterEventId`（所有者裁定逐字）
 * 「用词语完全丧失了事件级别的关联。那就这样：不分什么岔或者合并了。」
 * ```
 * 接已有  接到某条线上的**某一段事件**之后（lineId ＋ afterEventId，两样都必填）  → merge
 * 开新线  自成一条                                                        → new
 * 不落线  过渡、应答、确认，不成线                                          → drop
 * ```
 * **判据从「这条线牵挂什么」压回到「你接在哪一件具体的事后面」**：`afterEventId` 是那一段事件在该线上的
 * 编号（`entry.eventId`），必须在该线上真实存在（② 拦）。
 * **分岔／合并停止产出**：`branch`／`join` 仍留在 `TopicAction` 里（旧数据与 `traceLine` 仍认这两个指针），
 * 但 ① 不再收它们——`branchFrom`／`mergeFrom` 保留在 schema 里，模型不再产出。
 * **牵挂（spirit）退出判据**：`app/data/topic-line-schema.json` 里标 `deprecated`，本件不读、不写、不校验。
 *
 * **提示词规则正文＝`prompts/topic-merge.v8.md`（单一事实源）**：本件不内联一份规则，`buildTopicPrompt`
 * 只把「甲：现有话题线清单（每条线逐段带编号）／乙：对话段原文」这类**输入**拼在正文后面（见 §②）。旧口径
 * `merge|new|drop` 与旧中文名（落线／开线）仍被 `validateTopicAction` 当同义词收（旧调用方不因此红），内部口径不变。
 *
 * ## 本地 loop
 * ```
 * 取料 → 逐段调云端 → 结构化校验 → 通过则落库 / 不通过带具体错误重下（≤2 次）→ 仍失败进 pending
 * ```
 * 结构化校验（**必做，逐条给读数**；H280 起按 action 分派，不再一刀切）：
 * ```
 * ① action ∈ {接已有, 开新线, 不落线}（旧口径 merge/new/drop 与 落线／开线 作同义词收；岔口／并线 ⇒ 拦，说明已停止产出）
 * ② 接到哪：接已有 lineId 须存在于当前清单（骗不了）**且 afterEventId 须是该线上真实存在的段**；
 *    带 renamedTo 时非空、非虚词、renamedWhy 非空且 ≤40 字
 * ③ 开新线：lineName 必填且非空、非虚词表、且不在现有线名里（避免绕开 ② 变相归并）
 * ④ 接已有／开新线：summary 必填、≤25 字；不落线忽略 summary（why 才是必填）
 * ⑤ 不落线：why 必填且 ≤40 字；其余动作忽略 why
 * ⑥ 事实校验：**summary 存在时**才执行（`fact-check.ts:checkFactFaithfulness`：只查数字与时间／专名与实体／动作对象；
 *    语义生长一律放行。H284 起取代旧的「逐内容词二元组重叠 ≥0.5」，旧函数保留并标 `deprecated`）；不落线无 summary ⇒ 不适用
 * ```
 * （读数固定六条、编号固定 ①…⑥：既有自检按位取读数，扩指针校验折进 ②，不另开第七条。）
 * 校验不过 ⇒ 错误原文写回下一次提示词（「上一次回复没通过校验：…」），总次数 ≤ `TOPIC_AGENT_MAX_ATTEMPTS`；
 * 仍不过 ⇒ 该对话段进 `pending`（**不用规则版顶、不字面相似度兜底**），下一个时段带进 queue 再来。
 *
 * ## 纪律
 * - **每轮零云端不变**：本件不自造网络、不读密钥、不含端点；`askTopicModel` 由调用方注入（只在时段收尾整理那一步调）。
 * - 纯函数＋注入：不读时钟／环境／随机；入参不动，返回冻结新对象；注入缺失／形状不对一律抛（不兜底）。
 * - **唯一例外（H279 所有者裁定）**：提示词规则正文从 `prompts/topic-merge.v8.md` 读（单一事实源，禁止在代码里
 *   再内联一份），因此 `loadTopicMergePrompt()` 会**只读一次**该文件并按进程缓存；除此之外本件不碰盘。
 */

// ─────────────────────────────────────────────────────────────────────────────
// 汇总出口：实现按职责拆到下列同目录模块（取料／提示词／解析／校验／落库；v9 与 v19 各一组）。
// 本文件**只做再导出**，不含实现；对外的导出名与拆分前逐一相同（行为不变）。
// ─────────────────────────────────────────────────────────────────────────────

export { TOPIC_LINE_SCHEMA_PATH, TOPIC_LINE_ID_PREFIX, TOPIC_LINE_RECENT_SUMMARIES, TOPIC_AGENT_PROMPT_VERSION, TOPIC_AGENT_MAX_TOKENS, TOPIC_AGENT_TEMPERATURE, TOPIC_AGENT_THINKING, TOPIC_SUMMARY_MAX_CHARS, TOPIC_RENAME_WHY_MAX_CHARS, TOPIC_WHY_MAX_CHARS, TOPIC_NAME_MAX_CHARS, TOPIC_VIRTUAL_WORDS, TOPIC_AGENT_MAX_ATTEMPTS, TOPIC_DIRECT_MAX, topicLibraryOf, topicContextOf } from './topic-agent-line.js';
export type { TopicLineEntry, TopicNameChange, TopicLine, TopicLineRef, AskTopicModelRequest, AskTopicModel, TopicLibraryRow, TopicSegment } from './topic-agent-line.js';
export { TOPIC_AGENT_PROMPT_PATH, TOPIC_AGENT_PROMPT_SECTION, extractPromptBody, topicMergePromptFile, loadTopicMergePrompt, buildTopicPrompt } from './topic-agent-line-prompt.js';
export { TOPIC_PRODUCIBLE_ACTIONS, parseTopicReply, TOPIC_RETIRED_ACTIONS, TOPIC_RETIRED_ACTION_NOTE } from './topic-agent-line-parse.js';
export type { TopicAction, NormalizedTopicAction, TopicCheckReading, TopicActionValidation, ParsedTopicReply } from './topic-agent-line-parse.js';
export { checkSummaryFaithfulness, validateTopicAction } from './topic-agent-line-validate.js';
export { nextTopicLineSeq, applyTopicAction } from './topic-agent-line-apply.js';
export type { TopicApplyReading, TopicApplyResult } from './topic-agent-line-apply.js';
export type { TopicAttemptReading, TopicSegmentReading, TopicPendingSegment, TopicLineMergeRequest, TopicLineMergeResult } from './topic-agent-line-merge-types.js';
export { mergeTopicLines } from './topic-agent-line-merge.js';
export { TIDY_V19_PROMPT_PATH, TIDY_PREVIOUS_PROMPT_PATH, TIDY_V19_PROMPT_SECTION, TIDY_V19_PEG_TABLE_PATH, TIDY_V19_STORE_SCHEMA_PATH, TIDY_V19_PROMPT_VERSION, TIDY_V19_SUMMARY_MAX_CHARS, TIDY_V19_MAX_ATTEMPTS, TIDY_V19_RETRY_GATES, TIDY_V19_TEMPERATURE, TIDY_V19_MAX_TOKENS, TIDY_V19_THINKING_PARAMS, TIDY_V19_UNPEGGED_TTL_MS, TIDY_CLAUSE_PARAMS_PATH, TIDY_V19_COUNT_GATE, parseTidyPegTable, loadTidyPegTable, extractTidyPromptBody, loadTidyPromptBody, loadClauseSplitParams, tidySpeakerLabel, tidyCompressSeqs, tidyFaceTableLines, buildTidyPrompt } from './topic-agent-tidy-data.js';
export type { TidyPeg, TidyFace, TidyPegTable, TidyPromptRequest, TidySentence } from './topic-agent-tidy-data.js';
export { TIDY_PARSE_MODES, tidyJsonObjectsIn, parseTidyReply, normalizeTidyPegId, normalizeTidyFaceId } from './topic-agent-tidy-parse.js';
export type { TidyParseMode, ParsedTidyReply } from './topic-agent-tidy-parse.js';
export type { TidyCheckReading, TidyCoverage, TidySummaryRow, TidyValidation, TidyValidateOptions } from './topic-agent-tidy-checks.js';
export { validateTidySummaries } from './topic-agent-tidy-validate.js';
export type { TidySegmentInput, TidyAskModelRequest, TidySegmentParams, TidyAskModel, TidySegmentDeps, TidyAttemptReading, TidySummaryOut, TidySegmentResult } from './topic-agent-tidy-segment-types.js';
export { tidySegment } from './topic-agent-tidy-segment.js';
export { emptyTidyStore, rawRecordsOf, tooGenericPoolOf } from './topic-agent-tidy-store.js';
export type { TidyEntryDdl, TidyPegEntry, TidyPegNode, TidyUnpeggedItem, TidyUnpeggedPool, TidyPendingRun, TidyPendingItem, TidyPendingPool, TidyGenericRun, TidyGenericItem, TidyGenericPool, TidyRawSentence, TidyRawRecord, TidyStore } from './topic-agent-tidy-store.js';
export { tidyEntryIdentityOf, tidyStoreIdentities } from './topic-agent-tidy-dedupe.js';
export type { TidyDedupeAction, TidyDriftCounts, TidyDedupeEvent, TidyDedupeReading } from './topic-agent-tidy-dedupe.js';
export { applyTidySegmentDetailed, applyTidySegment, appendTooGenericDetailed, appendTooGeneric, appendTidyPending } from './topic-agent-tidy-apply.js';
export { ingestRawRecords, markRawReferenced } from './topic-agent-tidy-raw.js';
export type { RawIngestReading, RawReferenceReading } from './topic-agent-tidy-raw.js';
export { tidyTraceMarkdown } from './topic-agent-tidy-trace.js';
