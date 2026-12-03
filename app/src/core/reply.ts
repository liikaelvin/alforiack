/**
 * core/reply.ts —— **新链出话**：`readings` → 一次模型调用 → 一句话（U4-a；`i-reply` 改推理式）
 * ★ 所有者 2026-10-16：「我们要把 AI 和角色分隔开……我们给的任务只有：依据以下内容，推断角色的下一步反应。」
 * ⇒ 不用角色扮演式 `assembleInjection`（保留作 legacy／对照），改用 `assembleInferencePrompt`：材料一律第三人称。
 * 材料出处（**不新造断面、不补默认值、不按 0 顶**）：档案＝**现算**（`core/derive/live-persona.ts:personaOfArchive`：
 * 六字段形状逐字复用初始化那一次编译、9 区块形状逐块拼接；空/缺 ⇒ 抛业务错误并点名缺哪几项。**不再读
 * `turn.archive.persona` 那种事先拼好的派生串** —— `POST /turn` 的入参是 `{blocks}`，那里根本没有该字段，
 * 旧写法 `persona.trim()` 会抛 `TypeError`，见 `app/reports/f-turn500.md` §0 B 段）；情绪＝`s6.levels`（十维里的九个
 * 持续维）＋ 当轮 `instantSurprise`（`null` ⇒ 该维落进「未产出：…」，材料照实写；〔R03〕九维旧形状 `s6.values` 只作回退口）；
 * 感情＝`s7.step.after`（六维，缺维 ⇒ 抛）；派生量＝
 * `s3` 的 `emo_valence`／`emo_ambivalence`／`emo_arousal`（净值／矛盾度／唤醒，字段名取自 `compile/derived-current.ts:vadRows`；
 * **缺一即抛**：整表缺／表缺行／任一行不是 `computed` ⇒ 抛并点名**缺哪条派生量**、**由哪个输入算不出**（行 `reason` 原文）
 * ＋该行缺口码；不按 0 顶、不以「缺口已登记」为由缺席）；表达六维＝`s11.profile`（`renderExpression`）；记忆＝〔H106〕
 * **只有她检索来的 ②**（`cycle.retrieved.items`；读侧总装材料与 `s9` 回落都不再进表达层，那是评价层的输入）；
 * 世界＝`s12.section`（缺 ⇒ `gaps`）；截止＝`s14.deadline`（缺 ⇒ 抛）；`s15` 被拒 ⇒ 不调模型。
 */
import { renderExpression } from './expression.js'; import { AUTHORITATIVE_IDS } from './id-authority.js';
// 〔R18〕表达层两段（「她此刻」「她和他之间」）：渲染由 `core/expression/` 出，本件只**拼进去**、不产一个字。
import { expressionSectionsOf } from './expression/prompt-sections.js';
import type { ExpressionSectionsInput, LevelMap } from './expression/prompt-sections.js';
import type { Emotion10Dim } from './emotion10.js';
import { personaOfArchive } from './derive/live-persona.js';
// H54：四段材料（身份／外貌／性格／她叫你什么）的**唯一出口**——区块形状 → 四段材料的归一化在这里，本件不再直读档案键。
// 〔R56〕称呼**不再给候选清单**（所有者：「只给处境，不给词汇」）⇒ 本件不再 import
// `addressCandidatesLineOf`；四句描述由表达层渲（`core/expression/address-frame.ts`）。
import { archiveViewOf } from './derive/archive-view.js';
import type { ArchiveView, ArchiveViewField } from './derive/archive-view.js';
import { assembleInferencePrompt } from './inference-prompt.js';
import { readRefusal } from './refusal.js'; import { AFFECTION_DIMENSIONS } from './numeric/affection-impact.js';
import { outputOrganizationFaceOf } from './numeric/bandwidth.js';
// U2（§3.6）：说话这一处走统一调用层——`renderPrompt('speech')`（固定八段骨架）＋`callModel`（过预算／落记录）。
import { callModel, fixedMaterials, recordCompletedCall, renderPrompt, validateOutput } from './prompt/index.js';
import type { PromptMaterials, PromptMaterialsSource, PromptRecordWriter, ModelTier } from './prompt/index.js';
import type { MillisecondSource } from '../types/model-wiring.js';
// 缺口纪律：**单一口径＝缺一即抛**（不按 0 顶）。s3 三行里任一行不是 `computed` ⇒ 抛并点名缺哪条派生量、
// 由哪个输入算不出（行 `reason` 原文）＋该行的缺口码（有就照登）。
import type { MemoryMaterial } from './memory/inject.js';
// 〔H105〕检索式上下文：表达层材料的两个出口（第一轮只给固定部分／检索后只多给 ②）。
// 〔H105〕检索式上下文：表达层材料的出口（第一轮只给固定部分／检索后只多给 ②）。
// 〔H106〕`retrievedPromptMemoryOf` 本件不再直接调（`afterRetrievalMaterials` 内部用它），故不进值 import。
import { afterRetrievalMaterials, firstRoundMaterials } from './cycle-materials.js';
import type { RetrievedBlock } from './retrieval-round.js';
import type { Reading } from './pipeline.js'; import type { Llm } from '../ports/llm.js'; import type { ExpressionProfile } from '../types/expression.js';
import type { LlmMessage, LlmRequest } from '../types/llm.js'; import type { Timestamp } from '../types/time.js';
// 〔R94／R97〕**检索循环的接线**：编排（一轮一条消息流：请求 → 回执 → 台词）由 `core/retrieval-loop.ts`
// 一处实现，本件只把「模型口」「台词校验」「记录口」接上去（不复制编排、不复制回执口径）。
import { RetrievalArchive, runRetrievalLoop, streamFingerprintOf, handoffAskSection, roundSystemPrompt } from './retrieval-loop.js';
import type { BlockRecallReading } from './retrieval-loop.js';
import type { LoopModelRequest, QueryOutcome, QueryOutcomeCode, RetrievalLoopResult } from './retrieval-loop.js';
// 〔DECISIONS #81〕找人：**所有出话路共用**——送出去＋从台词里剔掉；流式时先把那行藏住。
import { deliverHandoffOf, handoffDeltaFilterOf, type HandoffPort } from './handoff-line.js';
import type { MemoryEntry, MemorySearchOptions } from './retrieval-tools.js';
import { createHash } from 'node:crypto';
/** 一节读数表（＝`PipelineResult['readings']`，逐字同形）。 */
export type ReplyReadings = Readonly<Record<string, Reading>>;
/**
 * ⚠️ **〔H54〕扁平四键的 `ArchiveMaterials` 已删**：它的键名（`identity`／`appearance`／`traits`／`address`）只存在于
 * 测试夹具 `app/data/fixtures/archive-complete.json`，而运行时递进来的档案是 **9 区块 `{ blocks }`** ⇒ 四行恒
 * 「（缺依据：档案未提供）」（`_tmp/h53/prompt/call-03.txt:43`–`:46`）。
 * 四段材料现在只有一个出口：`core/derive/archive-view.ts:archiveViewOf`（区块 → 四段）。
 */
export interface ReplyTurn {
  /**
   * 档案（**形状由现算入口判**，本类型不再假装它有 `persona`）：产品 `/turn` 给 `{ blocks }`（9 区块）、
   * 初始化那一路给六字段（死档案 `fields`／扁平 6 键）。旧写法把类型写成「必有 `persona: string`」，
   * 用 `as never` 压掉形状不符 ⇒ 到 `persona.trim()` 才炸成 `TypeError`（`app/reports/f-turn500.md` §0 B 段）。
   */
  readonly archive: unknown; readonly sentence: string; readonly constraint: string;
}
/** 读侧材料：`memoryMaterial` ＝ `assembleMemoryMaterial` 的产物（与评价**同一个对象**，同一轮只检索一次）。
 *  ⚠️〔H106〕**表达层已不读它**（记忆／涌现／认知一概不再从这份材料进说话提示词）；字段留着只为不改
 *  调用点签名，产品侧照旧把同一份对象交给评价层（`pipeline.ts`）。 */
export interface ReplyOptions {
  readonly memoryMaterial?: MemoryMaterial | null;
  /**
   * **〔H45〕觉醒度的带外读数**（`runPipeline` 的 `PipelineResult.awareness` 原样交进来）。
   * 给了 ⇒ 先判「回不回」：档 4–6 睡着 ⇒ **一个字不回、不调模型**；档 1–3 照常回（表达降级不在本单）。
   * **不给 ⇒ 与改前逐字相同**（不判觉醒度）。
   */
  readonly awareness?: ReplyAwarenessReading | null;
  /**
   * **〔H104·A-19〕带宽系数的输出组织面**（`core/numeric/bandwidth.ts` 的同一系数原样交进来）。
   * 给了 ⇒ 出话层把「句子组织」这一面算成读数（`ReplyComposition.faces.sentenceOrg`）；
   * **不给 ⇒ 该面读数记 `null` 并点名「未注入带宽系数」**（不按 1 顶、不假装没降级）。
   */
  readonly bandwidth?: ReplyBandwidthInput | null;
  /** **U2 统一调用层接线**（§3.6）。给了 ⇒ 说话走 `renderPrompt('speech')`＋`callModel`（记录落 `prompts` 片区）；
   *  不给 ⇒ 保留改前原路（`assembleInferencePrompt`），行为一字未改。不给时不造默认值：`model`／`clock`／`writer`
   *  三项在 `core/reply.ts` 无来源（模型名在适配层、墙钟在端口、缓存根在入口）⇒ 由装配侧注入，本文件写域外。 */
  readonly prompts?: SpeechPromptEnv;
  /**
   * 〔提示词分层·实验〕**system 覆盖**：给了 ⇒ 用这份 system 取代 `renderPrompt` 的 system；
   * `messages`（含用户原话）仍按原路生成。只用于 `PRODUCT_LAYERS_V1` 小范围验证；
   * 不给 ⇒ 与改前逐字相同。
   */
  readonly systemPrompt?: string;
  /** 〔提示词分层〕动态上下文（状态/动作/涌现）：作为首条 user 消息，不进稳定 system。 */
  readonly contextPrompt?: string;
  /**
   * **〔R18〕表达层两段的渲染输入**（静息值／上轮十维／覆盖标记／感情五维）。
   * 给了 ⇒ 组话时把「她此刻」「她和他之间」拼进【二 她此刻的情绪】段；
   * **不给或缺 `restingLevels` ⇒ 两段不出现、`gaps` 记 `expressionGap`，回复照常**（表达层不许阻断说话）。
   */
  readonly expression?: ReplyExpressionInput;
  /**
   * **〔H105〕检索式上下文的周期相位**（`team/spec-context-retrieval.md` §3／§8.1）。
   * - 给了 `{ phase: 'first' }` ⇒ 表达层第一轮**只给固定部分**（提示词 ＋ 状态断面）：`memory` 段材料
   *   （记忆／涌现／认知）**一概不进**——两条提示词路（`renderPrompt` 与 `assembleInferencePrompt`）同一切法；
   * - 给了 `{ phase: 'after-retrieval', retrieved }` ⇒ 只把**她检索来的 ②**（`retrieved.items`）以记忆段命中条目进材料；
   *   ③ 工具产物不进（`§2` 分账、`§8.2` 工具产物不进记忆）；
   * - **不给 ⇒ 按第一轮处理**（〔H106〕密封：旧口径「不给 ⇒ 与改前逐字相同」＝读侧总装材料（记忆／涌现／认知）
   *   经默认路进说话提示词，那正是后门 ⇒ 本单改为 **fail-closed**；要让她「想起来」只能给
   *   `{ phase: 'after-retrieval', retrieved }`，即她**自己检索来的 ②**）。
   */
  readonly cycle?: ReplyCycleInput;
  /**
   * 〔R69〕**她的自我认知一行**（`core/cognition/self-view.ts` 的 `line` 原样；形如「你觉得自己是：…。」）。
   * - 给了（非空）⇒ 进 `speech` 提示词的第一块（新路与旧路同一个位置口径）；
   * - 不给／空 ⇒ **整行不渲染**（不写「未填」）；
   * - 本件不读盘：来源由装配侧（`adapters/ui-api.ts`）读 `app/runtime/cognition.json` 的 `slots.self` 给。
   */
  readonly selfView?: string | null;
  /**
   * 〔DECISIONS #81〕**找人**的送信端口（门铃适配器；**只送不等**，回话由门铃推回产品入口）。
   * - 给了 ⇒ 台词里**单独一行** `〔找人〕要办的事`（或 `〔找人〕D:\…` 绝对路径）被送出去、并从台词里剔掉；
   *   **三条出话路都生效**（检索循环那条路／新路 `callModel`／旧路 `llm.complete`），不依赖检索循环开没开；
   * - 不给 ⇒ 不认那几行（当普通台词，**不静默丢内容**）——这是「通道没接上」时的诚实行为；
   * - `sessionId` 由装配侧从档案配置取（`core/handoff.ts:handoffSessionIdOf`）；取不到 ⇒ 整格不传。
   */
  readonly handoff?: HandoffPort;
  /**
   * 〔R94／R97〕**检索循环的接线口**（`core/retrieval-loop.ts` 的编排挂进本件的出话路）。
   * - 给了 ⇒ 一轮一条消息流：`[system] [user 他这句话]` → `phase 'first'`（结构化请求 `{need,queries,why}`）
   *   →（`need=true`）检索 ⇒ **追加一条 user（帧／回执）** → `phase 'after-retrieval'`（台词，同一个 system）；
   * - 第一段**直接给了台词**（没有 `{…}`）⇒ 那一句就是台词，**只 1 次调用**；`decision:'forced-off'` ⇒ 也只 1 次，
   *   且 system 逐字＝改前那一份；
   * - 任何一段失败（模型超时／抛错／直答过不了台词校验）⇒ **降级为 need=false 那条路**（system 逐字＝改前、再出一次），不 500；
   * - **不给 ⇒ 一个字都不变**（与改前逐字相同）——这是「base 不变」的闸。
   */
  readonly retrievalLoop?: ReplyRetrievalLoopInput;
  /**
   * 〔动作反馈〕**这一轮她到底在干什么**（事实级、只报真发生的事）。
   * - `recalling`：检索循环真的开始查记忆了（`core/retrieval-loop.ts` 执行查询前）；
   * - `thinking`：检索结束、回到模型推理（下一段调用前）。
   * 不给 ⇒ 一个回调都不发（行为与改前逐字相同）；阶段字符串归调用方（装配层）解释与落盘/推送。
   */
  readonly onPhase?: (phase: 'recalling' | 'thinking') => void;
  /**
   * 〔日志块〕**对话日志**（`core/prompt/log-block.ts:buildPromptLog` 的原样文本）：
   * 由装配层按"首行＋时段头＋摘要行／断裂行＋当前时段正文"组好交进来。
   * 新路进记忆段最后一块；旧路走 `InferenceMaterials.log`（R21 之后旧路不渲染 memory）。
   * 不给／空 ⇒ 提示词与改前逐字相同。
   */
  readonly log?: string;
  /**
   * 〔每轮时间快照〕**这一轮的时间行原文**（`core/prompt/turn-reminder.ts:buildTurnReminder` 的产出，
   * 形如「此刻：2026-11-27 星期五 · 晚上 · 本时段第 12 轮」）。
   * - 给了 ⇒ 两条提示词路都渲染成 system 的**最后一行**（旧路 `InferenceMaterials.now`／新路在 `renderPrompt`
   *   的产物末尾接一行；同一位置口径，不新增段落）；
   * - 空／缺 ⇒ **一个字都不变**（与改前逐字相同）。
   * 时刻与轮次由装配侧算（`adapters/ui-api.ts`：本轮 `roundAt`×1000 ＋ 当前时段已聊轮数＋1）——本件不读钟、不数轮。
   */
  readonly now?: string;
  /**
   * 〔流式·可选〕每段增量回调（页面逐字显示用）。
   * 给了且 `llm.stream` 存在 ⇒ 边走边交；否则退回整段（行为与改前逐字相同）。
   */
  readonly onDelta?: (delta: string) => void;
  /**
   * 〔memory-v2·R6〕**思维链增量回调**（`delta.reasoning_content`／`reasoning`）。
   *
   * - 给且 `llm.stream` 存在 ⇒ 边走边交；**不拼进台词、不给页面看**（§10.6）；
   * - 不给 ⇒ 一个字都不交（行为与改前逐字相同）；
   * - 落 `角色[分析]` 行是调用方的事（本件不读盘、不写盘）。
   */
  readonly onReasoning?: (text: string) => void;
  /**
   * 〔留档·只读〕**最终 system 交出去看一眼**（给装配层做读数：字数、是否含日志块首行）。
   * 只传字符串、不写盘、不打印内容；不给 ⇒ 什么都不发生。
   */
  readonly onPrompt?: (system: string) => void;
}

/**
 * 〔R94〕检索循环的入参（见 `ReplyOptions.retrievalLoop`）。
 * 本件**不读盘、不造记忆**：记忆切片由装配侧从产品记忆库映射后注入（`memory-store.ts:readMemoryEntriesForRetrieval`）。
 */
export interface ReplyRetrievalLoopInput {
  /** 本轮回合号（轮档的 `turn`）。 */
  readonly turn: number;
  /** `'model'`（默认）＝她决定要不要查；`'forced-off'` ＝人为令 `need=false`（④ 的读法口／C 组）。 */
  readonly decision?: 'model' | 'forced-off';
  /** 记忆库切片（`core/retrieval-tools.ts:MemoryEntry`；空数组＝库里没有 ⇒ 检索一定未命中）。 */
  readonly memories: readonly MemoryEntry[];
  /** 检索选项（`now`／`mood`／`maxRank`／`table` 原样转给 `rankMemories`；不给 ⇒ 缺席路记 degraded，不拿 0 顶）。 */
  readonly memoryOptions?: MemorySearchOptions;
  /** 轮档（不给 ⇒ 本件建一个；本轮那一笔仍在 `ReplyComposition.retrieval` 里交出去）。 */
  readonly archive?: RetrievalArchive;
  /**
   * 〔memory-v2·R9-part2〕**按块开窗**的取料口（可选）。
   * 给了 ⇒ 她的某条查询长得像块键（`2026-11-29#睡前`）时，直接返回那一段的原句；
   * 不给 ⇒ 与改前逐字相同（一律按关键词检索）。
   */
  readonly blockRecall?: (seg: string) => BlockRecallReading | null;
  /**
   * 〔memory-v2·R10〕**插队一句话（steer）**：每次模型调用前取一次排队中的用户原话。
   * 语义照 DSH：不打断在飞的那次调用，插进**下一次**调用的上下文；不给 ⇒ 与改前逐字相同。
   */
  readonly steer?: (max?: number) => readonly string[];
}

/** 〔R94〕检索循环的**读数**（`/turn` 的 `readings.retrievalLoop` 就搬这一份，不另算）。 */
export interface ReplyRetrievalReading {
  readonly decision: 'model' | 'forced-off';
  readonly need: boolean;
  readonly why: string;
  /** 这轮**真正执行**的检索词（按序；`need=false` ⇒ 空数组）。 */
  readonly queries: readonly string[];
  readonly hitIds: readonly string[];
  readonly miss: boolean;
  /** 未命中时给她的回执原文（命中 ⇒ `null`）。 */
  readonly receipt: string | null;
  /** 〔R96〕本轮**结果类别**：有命中 ⇒ `'hit'`；没要求检索 ⇒ `'not-requested'`；降级 ⇒ `'degraded'`；
   *  没有内容 ⇒ 六种 code（`library-empty`／`query-empty`／`index-missing`／`retrieval-error`／`no-hits`／`empty-text`）。 */
  readonly outcome: QueryOutcomeCode | 'not-requested' | 'degraded';
  /** 〔R96〕逐条检索的类别（「查了什么、结果哪一类」；六种 code 都在这里留痕）。 */
  readonly outcomes: readonly QueryOutcome[];
  /** 本轮**模型调用次数**（`forced-off` ⇒ 1；两段 ⇒ 2；含失败那一次）。 */
  readonly modelCalls: number;
  readonly retrievalCalls: number;
  readonly phases: readonly string[];
  readonly violations: readonly { readonly kind: string; readonly raw: string; readonly reason: string }[];
  /** 每段送模型的输入指纹：`systemSha256`／`systemChars`＝那一份 system（核「与改前逐字相同」用这两个）；
   *  `sha256`／`chars` 覆盖**整份输入**（system ＋ 当时那条流）——〔R97〕起第二段带的是同一条流。 */
  readonly prompts: readonly {
    readonly phase: string; readonly chars: number; readonly sha256: string;
    readonly messages: number; readonly systemChars: number; readonly systemSha256: string;
  }[];
  /** 这一轮送模型的**输入里**有没有检索段（帧／回执——〔R97〕起它进追加的那条消息，不进 system）。 */
  readonly promptHasRetrievalSection: boolean;
  /** 降级原因（`null` ＝没降级）；非空 ⇒ 某一段抛了，已按 need=false 那条路重出（不 500）。 */
  readonly degraded: string | null;
  /** 〔DECISIONS #81〕这一轮真的送出去几条「找人」请求（`0` ＝没找；通道没接上也是 0）。 */
  readonly handoffSent: number;
  /** 〔DECISIONS #81〕送失败／她那行解不出来／通道缺口的原因（`null` ＝没有问题）。 */
  readonly handoffGap: string | null;
}
/** 〔H105〕表达层的周期相位（见 `ReplyOptions.cycle`）。 */
export interface ReplyCycleInput {
  readonly phase: 'first' | 'after-retrieval';
  /** 检索回合的 ② 块（`core/retrieval-round.ts:runRetrievalRound` 的 `block`）；`first` 相位下忽略。 */
  readonly retrieved?: RetrievedBlock | null;
}
/** 统一调用层接线（六处迁移点各写一份等价形状）。 */
export interface SpeechPromptEnv {
  readonly model: string; readonly tier?: ModelTier; readonly replyCapChars?: number;
  readonly clock: MillisecondSource; readonly writer: PromptRecordWriter;
  /** 材料来源口（§3.6 hard 1「只给 cache 与 kind」）：给了 ⇒ 材料由它供（`cache.materials(kind, ctx)`），
   *  本件不再自己组材料；不给 ⇒ 用本件的八段材料兜（装配侧接线前唯一可用来源）。 */
  readonly cache?: PromptMaterialsSource;
}
/** 记忆材料的来路（`retrieved`＝**她检索来的 ②**（H105 检索回合）；`none`＝没有）。
 *  〔H106〕旧取值 `material`／`material-empty`／`s9` **已不可达**（那三条路就是后门，已收掉）；
 *  类型里留着是不改公开形状，读数里不会再出现。 */
export type MemorySource = 'material' | 'material-empty' | 's9' | 'retrieved' | 'none';

/* ─────────── 〔H104·A-14／A-19〕四条可观察面 ＋ 输出组织面的机读读数 ─────────── */

/** 带宽系数（输出组织面）：系数由 `numeric/bandwidth.ts` 算一次，这里只消费，不重写算式。 */
export interface ReplyBandwidthInput {
  /** 带宽系数（`numeric/bandwidth.bandwidthCoefficientOf` 的产出，0–1）。 */
  readonly coefficient: number;
  /** 调用方声明的句长上限（字符；`numeric/bandwidth.outputOrganizationFaceOf` 的分母）。 */
  readonly declaredCapChars: number;
}

/**
 * 一面的读数（`team/spec-clarity.md:86` 的四条可观察面：① 回不回 ② 答不答得对题 ③ 句子组织 ④ 判断力）。
 * - `value`：该面的机读值（`null` ＝ 本轮没有来源，**不按满值顶**）；
 * - `source`：这个数从哪来（`pending:` 前缀 ＝ 仓内无代码通道，**不许编文案／不许假装有**）；
 * - `degradation`：相对满量的降级量（`null` ＝ 无来源或该面不适用）。
 */
export interface ObservableFaceReading {
  readonly value: number | null;
  readonly source: string;
  readonly degradation: number | null;
}

/** 四条可观察面的读数（每面各有 `source`，②④ 目前无代码通道 ⇒ 记 `pending`，见报告 D-2）。 */
export interface ObservableFacesReading {
  readonly responds: ObservableFaceReading;
  readonly onTopic: ObservableFaceReading;
  readonly sentenceOrg: ObservableFaceReading;
  readonly judgment: ObservableFaceReading;
}

/** 这一面的「无代码通道」说明（**不编行为文案**，只登记缺口，理由见 `app/reports/h104-fill-gaps.md` §五 D-2）。 */
export const FACES_PENDING_SOURCE = 'pending:D-2 仓内无代码通道（该面由模型行为决定，无判据可算；不编文案）';

/**
 * **四条可观察面**（A-14）的机读读数：① 用本轮判定（唯一判定口）；③ 用带宽系数的输出组织面；
 * ②／④ 仓内无可算通道 ⇒ `value:null` ＋ `source` 记 `pending`（**不冒充已落**）。
 */
export function observableFacesOf(
  verdict: AwarenessReplyVerdict,
  bandwidth: ReplyBandwidthInput | null,
): ObservableFacesReading {
  const org = bandwidth === null ? null : outputOrganizationFaceOf(bandwidth.coefficient, bandwidth.declaredCapChars);
  const orgRatio = org === null ? null : org.ratio;
  return Object.freeze({
    responds: Object.freeze({
      value: verdict.responds ? 1 : 0,
      source: `awarenessReplyVerdict（${verdict.reason}）`,
      degradation: null,
    }),
    onTopic: Object.freeze({ value: null, source: FACES_PENDING_SOURCE, degradation: null }),
    sentenceOrg: Object.freeze({
      value: orgRatio,
      source: bandwidth === null ? '未注入带宽系数（deps.bandwidth 未给）⇒ 该面无读数（不按 1 顶）' : 'numeric/bandwidth.outputOrganizationFaceOf（系数与句长上限均由调用方注入）',
      degradation: orgRatio === null ? null : 1 - orgRatio,
    }),
    judgment: Object.freeze({ value: null, source: FACES_PENDING_SOURCE, degradation: null }),
  });
}
/**
 * **〔R18〕表达层的状态断面**：拼「她此刻」「她和他之间」两段要的**渲染输入**（`levels` 不在这里——它由 `s6` 现算）。
 *
 * 为什么这些值要从调用方给：它们**不在 `readings` 里**（`s6` 只交 `levels`／`instantSurprise`／`nextState`…，
 * 静息值与上轮值都在断面 `character.emotion` ＋ 预设 `classId` 那一侧）⇒ 由入口（`adapters/ui-api.ts` →
 * `adapters/expression-state.ts`）从**断面文件**取，本件只消费。不给 ⇒ 两段不出现并记 `expressionGap`（回复照常）。
 */
export interface ReplyExpressionInput {
  /** 十维静息值（`preset-gen:restingOf` 那一份；缺 `emo_relief` 由渲染器侧按数据件补）。**缺 ⇒ 该段留空并记缺口**。 */
  readonly restingLevels?: LevelMap;
  /** 上轮十维（回合开始时的断面当前值）。缺 ⇒ 一律涌动版（不许凭空说「还是」）。 */
  readonly prevLevels?: LevelMap;
  /** 本轮 Δ；不给 ⇒ 由 `prevLevels` 现算（本轮 − 上轮）。 */
  readonly deltas?: LevelMap;
  /** 覆盖标记（`true` ⇒ 该维即使同档也走涌动版）。 */
  readonly overridden?: Readonly<Partial<Record<Emotion10Dim, boolean>>>;
  /** 感情五维（＋`aff_longing` 暂缺）：当前渲染器不读它，只作缺口读数。 */
  readonly affection?: Readonly<Partial<Record<string, number>>>;
  /**
   * 〔R22〕**断面里真实存在的维**（入口从断面文件取，见 `adapters/expression-state.ts`）。
   * 给了 ⇒ 渲染只许用这些维的 `levels`：s6 里多出来的键（典型：动力学占位的 `emo_relief`）不渲染、记 skipped。
   * 不给 ⇒ 不做过滤（老行为）。
   */
  readonly truthDims?: readonly Emotion10Dim[];
  /**
   * 〔R56／R57〕**称呼三行的入参**：`taIsWho`＝档案区「TA是你的什么人」；
   * `iAmWho`＝认知层那条「他认为我是…」里的词（**不从档案读**）；
   * `userName`＝用户的名字（已有用户侧字段）；`desiredAddresses`＝「你怎么称呼TA」标签（≤3 条）。
   * 给了 ⇒ 三行（关系／候选＋可用别的／固定句）并进「她和他之间」那一整段；不给 ⇒ 与改前逐字相同。
   */
  readonly addressFrame?: {
    readonly taIsWho?: readonly string[];
    readonly iAmWho?: string;
    readonly userName?: string;
    readonly desiredAddresses?: readonly string[];
  };
  /** 入口自己取不到值时留下的原因（本件原样记进 `expressionGap`；**不阻断回复**）。 */
  readonly gaps?: readonly string[];
}

/** 一次组话的产出：要说的话 ＋ 下传的请求（被拒 ⇒ `request:null`）＋ 用了哪几段、缺哪几段。 */
export interface ReplyComposition {
  readonly text: string;
  /**
   * 〔⑤〕**服务商拒绝时的系统提示**（不是她的话）：命中 `finish_reason` 里的拒答类原因时给出。
   * 与「她的拒绝（`refusal`）」区分：那是她看见了但不说；这一格是**内容没到她那儿**。
   */
  readonly refusalNotice?: string; readonly request: LlmRequest | null; readonly refusal: boolean; readonly used: readonly string[]; readonly gaps: readonly string[];
  /** 记忆材料的来路（自验用：证明「同一份材料」进了提示词；旧链对照字面量不产此格）。 */
  readonly memorySource?: MemorySource;
  /** 进提示词的记忆材料字数（码点；`0`＝没进；旧链对照字面量不产此格）。 */
  readonly memoryChars?: number;
  /**
   * **〔H45〕本轮「不回」是不是因为她睡着**（`true`＝睡着不回：`text` 为空、`request` 为 `null`、未调模型）。
   * 与既有的 `refusal`（她有权不说）**正交**：两者不得同时为真（见 `assertSilenceOrthogonal`）。
   * 可缺省：旧链对照的字面量（`adapters/ui-api.ts`）不产这一格 ⇒ 缺省按「不是睡着」读。
   */
  readonly silent?: boolean;
  /** 睡着的**机读原因**（`AWARENESS_REPLY_REASONS` 里的一条）；不睡着 ⇒ `null`／缺省。 */
  readonly silenceReason?: string | null;
  /**
   * **〔H104·A-14〕四条可观察面的读数**（`team/spec-clarity.md:86`）：只在注入了觉醒度读数或带宽系数时产出
   * （两者都没有 ⇒ 本轮不判这些面，这一格缺席，行为与改前逐字相同）。
   */
  readonly faces?: ObservableFacesReading;
  /**
   * **〔R18〕表达层两段的拼装读数**：`expressionGap`＝非空 ⇒ 这一轮「她此刻」／「她和他之间」**没有进提示词**
   * （原因逐条：缺静息值／缺上轮值以外的渲染错／入口没给断面）。**回复照常**——表达层出错不许让人不说话。
   */
  readonly expressionGap?: readonly string[];
  /** 本轮进提示词的两段原文（空串＝没进；自验与 `/turn` 读数用）。 */
  readonly expressionPrompt?: string;
  /**
   * 〔R94〕**检索循环的读数**（只在 `options.retrievalLoop` 给了时才产这一格）。
   * 不给 ⇒ 缺席（旧行为：一次模型调用、无检索段）。
   */
  readonly retrieval?: ReplyRetrievalReading;
  /**
   * 〔日志块〕**取证读数**：这一轮最终送模型的 `system` 里，对话日志块到底拼没拼进去。
   * `chars`＝日志块字数（`options.log` 的 UTF-16 长度，与装配层 `[prompt-log] …／N 字` 的 N 同源）；
   * `hasStartLine`＝最终 `system` 是否含首行 `对话开始于[`（直接证明它进没进 system，不是看 `options.log` 有没有）。
   * 只读、只打字数与布尔，不把日志块内容打进日志。
   */
  readonly promptLog?: { readonly chars: number; readonly hasStartLine: boolean };
}

/* ───────────── 〔H45〕觉醒度 ⇒ 「回不回」（只接回应能力，不接表达细则） ───────────── */

/** 觉醒度的**带外读数**（与 `core/pipeline.ts:AwarenessTurnReading` 同形；只读这几格，不复制算式；**不进提示词**，`spec-clarity.md` L48–L49）。 */
export interface ReplyAwarenessReading {
  readonly status: 'not-injected' | 'resolved' | 'undetermined';
  /** 六档里的那一档（`resolved` 时必须给；其余状态为 `null`）。 */
  readonly band: number | null;
  readonly forced: 'sleep' | 'awake' | null;
  readonly wake: {
    /** 档 4「叫名字」用的称呼（调用方的称呼来源；给不出 ⇒ `null`）。 */
    readonly name: string | null;
    /** 档 5「需几次」（数值未载；给不出 ⇒ `null`）。 */
    readonly stimuliNeeded: number | null;
    /** 档 5 本轮之前已累计的言语刺激次数（跨轮计数由调用方给；给不出 ⇒ `null`）。 */
    readonly stimuliSoFar: number | null;
  };
  readonly reason: string | null;
}

/** 「回不回」的**机读原因码**（沉默与拒绝必须可区分：`spec-clarity.md` L64）。 */
export const AWARENESS_REPLY_REASONS = [
  'awake', // 档 1–3：照常回（档 2／3 的表达降级不在本单）
  'awake:woken', // 档 4：被特定言语唤醒（「喂」「嗨」／叫名字）
  'awake:repeated-utterance', // 档 5：凑够次数才醒
  'not-injected', // 未注入 ⇒ 不判觉醒度（行为与改前逐字相同）
  'undetermined', // 测量值缺项 ⇒ 不判（不补 0，也不按「睡着」顶）
  'asleep:not-woken', // 档 4：这句叫不醒（只能言语，没有触觉通道）
  'asleep:needs-more', // 档 5：次数不够
  'asleep:repeated-source-missing', // 档 5：N／已累计次数没给 ⇒ 保持不回并记缺口（不自造次数）
  'asleep:sleep-through', // 档 6：叫不醒，只能等睡眠足够长
] as const;

/** 这一档要求的**唤醒通道**读数（`null`＝不适用／未判）。**没有触觉**：只有这几种言语情形（L65）。 */
export type AwarenessStimulus = 'not-asleep' | 'single-utterance' | 'repeated-utterance' | 'sleep-through' | null;

/** 一次「回不回」的判定（纯函数产物）：`reason` 机读、`detail` 给人看。 */
export interface AwarenessReplyVerdict {
  readonly responds: boolean;
  readonly band: number | null;
  readonly reason: string;
  readonly detail: string;
  readonly stimulus: AwarenessStimulus;
  readonly forced: 'sleep' | 'awake' | null;
  /** 判定缺口（例：档 4 缺称呼来源、档 5 缺 N）——**如实点名，不补**。 */
  readonly gaps: readonly string[];
}

/**
 * 能叫醒她的**言语**刺激（所有者原话逐字，`spec-clarity.md` L58：「「喂」「嗨」、**叫名字**能醒；
 * **继续叽里咕噜叫不醒**」）。**没有触觉通道**（L65）⇒ 本件不设第二条唤醒入口。
 */
export const SPEC_WAKE_TOKENS = ['喂', '嗨'] as const;

/** 这一句能不能叫醒她（「喂」「嗨」／叫名字；名字由调用方的称呼来源给，**不造名字、不拿空串当名字**）。 */
export function isWakingUtterance(utterance: string, name: string | null): boolean {
  const text = utterance.trim();
  if (text === '') return false;
  if (SPEC_WAKE_TOKENS.some((token) => text.includes(token))) return true;
  const trimmed = name === null ? '' : name.trim();
  return trimmed !== '' && text.includes(trimmed);
}

/** 沉默（睡着不回）与拒绝（她有权不说）**互斥**：同置即读数坏 ⇒ 抛（`spec-clarity.md` L64）。 */
export function assertSilenceOrthogonal(composition: { readonly refusal: boolean; readonly silent?: boolean }): void {
  if (composition.refusal && composition.silent === true) {
    throw new Error('沉默与拒绝互斥：refusal=true 与 silent=true 不得同时成立（「睡着不回」与「她有权不说」必须可区分，spec-clarity L64）');
  }
}

const AWAKE_BANDS: readonly number[] = [1, 2, 3];
const asleep = (band: number, reason: string, detail: string, stimulus: AwarenessStimulus, forced: 'sleep' | 'awake' | null, gaps: readonly string[]): AwarenessReplyVerdict =>
  ({ responds: false, band, reason, detail, stimulus, forced, gaps });

/** 档 4：**只认**「喂」「嗨」／叫名字；其余叫不醒（`spec-clarity.md` L58）。 */
function bandFourVerdict(reading: ReplyAwarenessReading, utterance: string): AwarenessReplyVerdict {
  const name = reading.wake.name;
  const gaps = name === null
    ? ['觉醒度档 4：「叫名字」缺称呼来源（reading.wake.name 未给）⇒ 只认「喂」「嗨」，名字这条判定记缺口（代码里不硬编码名字）']
    : [];
  return isWakingUtterance(utterance, name)
    ? { responds: true, band: 4, reason: 'awake:woken', detail: '档 4：被特定言语唤醒（「喂」／「嗨」／叫名字）⇒ 回应（醒后惯性是衰减项；表达降级不在本单）', stimulus: 'single-utterance', forced: reading.forced, gaps }
    : asleep(4, 'asleep:not-woken', '档 4：入睡，这句不是能叫醒她的特定言语（只认「喂」「嗨」／叫名字；**没有触觉通道**）⇒ 不回', 'single-utterance', reading.forced, gaps);
}

/** 档 5：单次呼唤不行，要**反复叫**；本轮这句算**一次**言语刺激（次数来源缺 ⇒ 保持不回并记缺口）。 */
function bandFiveVerdict(reading: ReplyAwarenessReading): AwarenessReplyVerdict {
  const { stimuliNeeded: needed, stimuliSoFar: soFar } = reading.wake;
  const gaps: string[] = [];
  if (needed === null) gaps.push('觉醒度档 5：「需几次」未注入（wake.stimuliNeeded 未给；数值未载，不自造）');
  if (soFar === null) gaps.push('觉醒度档 5：「已累计几次」未注入（wake.stimuliSoFar 未给；跨轮计数由调用方给，本件不新建计数器）');
  if (needed === null || soFar === null) {
    return asleep(5, 'asleep:repeated-source-missing', '档 5：需多次言语刺激，但次数依据缺项 ⇒ 本轮保持不回（不拿单次呼唤顶，也不猜次数）', 'repeated-utterance', reading.forced, gaps);
  }
  const reached = soFar + 1;
  if (reached >= needed) {
    return { responds: true, band: 5, reason: 'awake:repeated-utterance', detail: `档 5：第 ${String(reached)} 次言语刺激 ≥ 需 ${String(needed)} 次 ⇒ 醒（单次呼唤不行，要反复叫）`, stimulus: 'repeated-utterance', forced: reading.forced, gaps };
  }
  return asleep(5, 'asleep:needs-more', `档 5：第 ${String(reached)} 次言语刺激 < 需 ${String(needed)} 次 ⇒ 还没醒，不回`, 'repeated-utterance', reading.forced, gaps);
}

/**
 * **六档 ⇒ 回不回**（纯函数；口径唯一一处）：1–3 照常回；4 只认特定言语；5 需多次言语刺激；6 叫不醒。
 * 未注入／测量值缺项 ⇒ **不判**（照常回应并记缺口）——「不判」不等于「判成醒着」，理由写进 `reason`。
 * 档位**不进提示词**：本函数只回判定，材料里一个字不加。
 */
export function awarenessReplyVerdict(reading: ReplyAwarenessReading | null, utterance: string): AwarenessReplyVerdict {
  if (reading === null || reading.status === 'not-injected') {
    return { responds: true, band: null, reason: 'not-injected', detail: '觉醒度未注入 ⇒ 本轮不判「回不回」，照常回应（行为与改前逐字相同）', stimulus: null, forced: null, gaps: [] };
  }
  if (reading.status === 'undetermined') {
    const why = reading.reason ?? '未给原因';
    return { responds: true, band: null, reason: 'undetermined', detail: `觉醒度本轮无定（${why}）⇒ 不判「回不回」，照常回应（不按「睡着」顶）`, stimulus: null, forced: null, gaps: [`觉醒度读数 undetermined：${why}`] };
  }
  const band = reading.band;
  if (band === null) throw new Error('觉醒度读数 status=resolved 但 band 为 null（读数坏了：不猜档位）');
  if (band >= 4 && reading.forced === 'awake') {
    throw new Error(`觉醒度读数自相矛盾：档 ${String(band)}（入睡）却 forced='awake'（强制清醒）——不静默取一`);
  }
  if (AWAKE_BANDS.includes(band)) {
    return { responds: true, band, reason: 'awake', detail: `档 ${String(band)}：清醒 ⇒ 照常回应（表达六维的降级不在本单）`, stimulus: 'not-asleep', forced: reading.forced, gaps: [] };
  }
  if (band === 4) return bandFourVerdict(reading, utterance);
  if (band === 5) return bandFiveVerdict(reading);
  if (band === 6) return asleep(6, 'asleep:sleep-through', '档 6：入睡且强制睡眠 ⇒ 叫不醒，只能等睡眠足够长（没有触觉通道）⇒ 不回', 'sleep-through', reading.forced, []);
  throw new Error(`未知觉醒度档位：${String(band)}（只有 1–6，spec-clarity L53–L60）`);
}
const valueOf = (readings: ReplyReadings, key: string): unknown => (readings[key]?.status === 'produced' ? readings[key]?.value : undefined);
const whyOf = (readings: ReplyReadings, key: string): string => {
  const reading = readings[key];
  return reading?.status === 'missing' ? `${key} 缺依据：${reading.missing.join('；')}` : `${key} 无读数`;
};
/** 权威 id → 中文名（`id-authority.ts` 是唯一集中映射；未登记 id 原样用 id）。 */
const NAME_OF: ReadonlyMap<string, string> = new Map(AUTHORITATIVE_IDS.map((entry) => [entry.id, entry.name]));
const labelOf = (id: string): string => NAME_OF.get(id) ?? id;
// E（2026-10-23 任务 `e`）：**材料里不出现维 id**。旧形态 `喜悦(emo_joy)=0.55` 把 id 直接喂给模型
// （旧路 `assembleInferencePrompt` 不经 `renderPrompt`，渲染器的 id→中文名改写覆盖不到它）；
// `inference-prompt.ts` 的 `InferenceMaterials` 注释写的可读形态本就是「生气=0.82｜喜悦=0.55」⇒ 这里改回该形态。
const renderDims = (ids: readonly string[], values: Readonly<Record<string, number>>): string =>
  ids.filter((id) => typeof values[id] === 'number').map((id) => `${labelOf(id)}=${String(values[id])}`).join('｜');
const absentDims = (ids: readonly string[], values: Readonly<Record<string, number>>): readonly string[] => ids.filter((id) => typeof values[id] !== 'number');
/** `s3` 表的一行（本件只取这几个字段；形状＝`compile/derived-current.ts` 的 `DerivedCurrentRow` 子集）。
 *  `blocker`＝该行缺口的**登记 id**（`core/numeric/undetermined.ts`）；非空＝缺的东西已登记、可缺席。 */
interface VadRow { readonly id: string; readonly status: string; readonly value: number | null; readonly reason: string | null; readonly blocker?: string | null }
/** 派生量三行的实际字段名（取自 `vadRows`）＋ 所有者口径里的中文叫法。 */
const VAD_DIMENSIONS = [['emo_valence', '净值'], ['emo_ambivalence', '矛盾度'], ['emo_arousal', '唤醒']] as const;
/**
 * `s3` 表 → 派生量文本。**单一口径：缺一即抛**（不按 0 顶、不以「缺口已登记」为由缺席、不以 0／旧值顶）。
 * - 整表缺／表缺行／任一行不是 `computed` ⇒ **抛**，并点名**缺哪条派生量**、**由哪个输入算不出**
 *   （行 `reason` 原文照搬，不概括）＋该行缺口码（`blocker`，有就照登；登记与否都不改变「抛」）。
 * 依据：任务 F③「缺一即抛（不许按 0 顶）；错误信息要指出缺哪个派生量、由哪个输入算不出」。
 * （上一版按 `core/numeric/undetermined.ts` 的登记表把缺口分「已登记⇒材料写未产出／未登记⇒抛」两支；
 *  该两分口径在规则里没有授权来源，已删。现算入口由**本轮当前值全量**驱动三量，
 *  正常路径三行都是 `computed`；真缺时按字面抛。）
 */
function derivedText(rows: readonly VadRow[] | undefined): string {
  if (rows === undefined) throw new Error('组话缺派生量：s3 无派生量表（不按 0 顶）');
  return VAD_DIMENSIONS.map(([id, name]) => {
    const row = rows.find((candidate) => candidate.id === id);
    if (row === undefined) throw new Error(`组话缺派生量：s3 表缺 ${id}（${name}）（不按 0 顶）`);
    // E：同上——材料只给中文叫法，不把派生量 id 喂给模型（抛错文案里的 id 是给人看的，保留）。
    if (row.status === 'computed' && typeof row.value === 'number') return `${name}=${String(row.value)}`;
    const reason = row.reason ?? '该行未给原因';
    const code = typeof row.blocker === 'string' && row.blocker !== '' ? `缺口码 ${row.blocker}` : '该行无缺口码';
    throw new Error(`组话缺派生量：s3 ${id}（${name}）未算出（status=${row.status}）⇒ 缺哪条＝${name}；由哪个输入算不出：${reason}（${code}；不按 0 顶，缺一即抛）`);
  }).join('｜');
}
/** `s9` → 记忆文本：〔H106〕**已删**（`const memoryText`＋`interface MemoryReading`）。
 *  它只服务于「没给读侧材料就回落 `s9.recalled` ＋ `library` 原文」那条路——表达层的记忆若还能从 `s9`
 *  直接取原文，堵住 `memoryMaterial` 那一路也等于没堵（同一个内容的第二个入口）。表达层不再读 `s9` 的正文。 */
/**
 * **现算出的** `persona` ＋ 「材料用全」四段：**身份／外貌／性格／她叫你什么**。
 * 入参是 `derive/archive-view.ts:archiveViewOf` 的产出——**四段只从那里来**（本函数不再直读任何档案键：
 * 旧写法直读扁平键 `identity/appearance/traits/address`，那套键只在测试夹具里，运行时档案是 9 区块
 * ⇒ 四行恒「缺依据：档案未提供」，见 `_tmp/h53/prompt/call-03.txt:43`–`:46`）。
 * 硬口径：称呼候选**只看「她和他之间」那一段的三行**（v3：用户的名字＋「你怎么称呼TA」标签）；`user_name` 在档案材料里
 * 只标「候选里标『姓名』的那条」；**缺项按 `missing` 的确切原因点名**，
 * 不默认、不概括：**有来源但值为空** ⇒ 「缺依据：<原因>」；**档案里根本没有这一段**（外貌）⇒ 「无出处：<原因>」。
 */
export function renderArchiveMaterials(view: ArchiveView): string {
  const reasonOf = (field: ArchiveViewField): string => view.missing.find((item) => item.field === field)?.reason ?? '未登记原因（收敛为缺失）';
  const line = (name: string, value: string, field: ArchiveViewField, absentPrefix = '缺依据'): string =>
    value === '' ? `${name}：（${absentPrefix}：${reasonOf(field)}）` : `${name}：${value}`;
  const lines = [
    line('身份', view.identity.trim(), 'identity'),
    // 外貌：9 区块表里**没有单独的 appearance 区块**（`档案编译规范.md:83` 把它记在 identity 内）⇒ 没有内容时点名「无出处」，
    // 不写「档案未提供」（那四个字是 H54 要消掉的旧口径），也不编内容。
    line('外貌', view.appearance.trim(), 'appearance', '无出处'),
    line('性格', view.traits.map((trait) => trait.trim()).filter((trait) => trait !== '').join('／'), 'traits'),
    line('她叫你什么', view.address.trim(), 'address'),
  ];
  if (view.userName !== undefined) {
    // 〔R57〕v3 起用户的名字**也是候选之一**（候选里与它完全相同的那条标「姓名」）⇒ 不再写「不用这个名字」。
    lines.push(`你的名字：${view.userName}（候选里标「姓名」的那条；怎么称呼看「她和他之间」的候选）`);
  }
  return [view.persona, ...lines].join('\n');
}
/** 〔日志块〕取证读数：日志块字数 ＋ 最终 system 是否真的含首行「对话开始于[」（只读；不把日志内容打进日志）。 */
function promptLogReadoutOf(log: string | undefined, system: string): { readonly chars: number; readonly hasStartLine: boolean } {
  return { chars: (log ?? '').length, hasStartLine: system.includes('对话开始于[') };
}
/** 从 `readings` 组装**推理式**提示词并**调一次模型**；缺关键段如实抛（不补默认值、不按 0 顶）。 */
export async function composeReplyFromReadings(readings: ReplyReadings, llm: Llm, turn: ReplyTurn, options: ReplyOptions = {}): Promise<ReplyComposition> {
  const used: string[] = []; const gaps: string[] = [];
  /** 每条返回都过「沉默／拒绝互斥」守卫（不静默放行；见 `assertSilenceOrthogonal`）。 */
  const emit = (composition: ReplyComposition): ReplyComposition => { assertSilenceOrthogonal(composition); return composition; };
  // ── **〔H45〕觉醒度 ⇒ 回不回**：早退点放在**任何模型调用、任何提示词组装之前** ────────────────
  // 睡着（档 4–6）⇒ 一个字不回、`request:null`、不调模型；`silent`＋`silenceReason` 与 `refusal`（她有权不说）
  // 正交，两者不可能同时为真。档 1–3 的**表达降级不在本单**（照常回，一个字不改）。
  const verdict = awarenessReplyVerdict(options.awareness ?? null, turn.sentence);
  // 〔H104·A-14〕四条可观察面：只在「注入了觉醒度读数或带宽系数」时产出（都不给 ⇒ 不判、不加格）。
  const faces = options.awareness === undefined && options.bandwidth === undefined
    ? undefined : observableFacesOf(verdict, options.bandwidth ?? null);
  const facesOf = (composition: ReplyComposition): ReplyComposition => (faces === undefined ? composition : { ...composition, faces });
  if (!verdict.responds) {
    return emit(facesOf({
      text: '', request: null, refusal: false, silent: true, silenceReason: verdict.reason,
      // 机读码也进 `gaps`：产品入口只转交 `used`／`gaps`／`refusal`（`adapters/ui-api.ts`），
      // 这样「睡着不回」在 `/turn` 的读数里与「拒绝」可区分，不必新增写入口／响应字段。
      used: [], gaps: [`silent:${verdict.reason}`, verdict.detail, ...verdict.gaps], memorySource: 'none', memoryChars: 0,
    }));
  }
  gaps.push(...verdict.gaps);
  const gate = valueOf(readings, 's15') as { readonly refused?: boolean; readonly userText?: string } | undefined;
  if (gate?.refused === true) return emit(facesOf({ text: gate.userText ?? '', request: null, refusal: true, silent: false, silenceReason: null, used: ['s15'], gaps, memorySource: 'none', memoryChars: 0 }));
  const deadline = (valueOf(readings, 's14') as { readonly deadline?: Timestamp } | undefined)?.deadline;
  if (deadline === undefined) throw new Error(`组话缺截止时刻：${whyOf(readings, 's14')}（不造时刻）`);
  // 档案：**现算**（`derive/live-persona.ts`）。空/缺 ⇒ 那里抛**业务错误**并点名缺哪几项；
  // 旧写法 `turn.archive.persona.trim()` 在 `{blocks}` 入参上抛 `TypeError`（`f-turn500` §0 B 段），已删。
  const persona = personaOfArchive(turn.archive).persona;
  // 「空档案仍然要抛」那句守卫**保留**：现算入口给空串（不该发生）也当场抛，不代人设。
  if (persona.trim() === '') throw new Error('组话缺档案：现算出的 persona 为空（缺 persona；不代人设）');
  // 〔R03〕**十维 s6 的取值面是 `levels`（九个持续维）＋ 当轮 `instantSurprise`**。
  // 改前只读九维时代的 `values`：`core/pipeline.ts` 的 s6 切到 `core/emotion10.ts` 后不再产 `values` 键
  // （`pipeline.ts:1511-1519` 的 produced 只交 `levels`／`instantSurprise`／`arousal`／`nextState`／`relationImpulse`）
  // ⇒ 本件恒抛「组话缺情绪读数：s6 无读数」⇒ `POST /turn` 500（本单实测原文见 `_tmp/r03/turn-full.json`）。
  // 九维旧形状 `values` 作为**回退口**保留（与 `adapters/turn-assembly.ts:60-72` 同一口径：段里没有十维读数才走它，
  // 不静默换算法）。瞬时维只存在于当轮这一份取值里（`core/emotion10.ts:23-24`）⇒ `instantSurprise` 是有限数才补回
  // `emo_surprise`；`null`＝判不了，**不按 0 顶**（该维落进下面 `absentDims` 的「未产出」清单，如实现状）。
  const s6Out = valueOf(readings, 's6') as {
    readonly levels?: Readonly<Record<string, number>>;
    readonly instantSurprise?: number | null;
    readonly values?: Readonly<Record<string, number>>;
  } | undefined;
  const emotionValues: Readonly<Record<string, number>> = s6Out?.levels === undefined
    ? (s6Out?.values ?? {})
    : {
      ...s6Out.levels,
      ...(typeof s6Out.instantSurprise === 'number' && Number.isFinite(s6Out.instantSurprise) ? { emo_surprise: s6Out.instantSurprise } : {}),
    };
  if (Object.keys(emotionValues).length === 0) throw new Error(`组话缺情绪读数：${whyOf(readings, 's6')}（不按 0 顶）`);
  used.push('s6');
  // 〔R19〕**十维数字行（`喜悦=0.101…｜悲伤=0.343…`）不进提示词**（所有者裁定：该段正文只放两段人话）。
  // 原值不丢：仍在轮档落盘里（`app/runtime/turns/<轮号>.json` 的 `composed`／`readings.pipeline.segments.s6`），
  // 自验读数见 `_tmp/r19/kept.md`。本件只删「进提示词」这一步，不删取数（`emotionValues` 上面照旧算、照旧兜缺读数即抛）。
  // 〔R05〕**必填维＝基础五维**：六维里标了 `status:'pendingDriver'` 的暂缺维（现为 `aff_longing`——
  // 驱动源＝情绪滑动窗口统计 `win_*`，与期待链同源，归心云；链接回后补）由 s7 的 `skipped` 逐条点名；
  // 缺它**不抛**（不编值：不 0.5 顶、不借别的维），缺维清单与理由进 `gaps`。**基础维缺 ⇒ 仍抛**（不放松）。
  const s7 = valueOf(readings, 's7') as {
    readonly step?: { readonly after?: Readonly<Record<string, number>> };
    readonly skipped?: readonly { readonly id: string; readonly reason: string; readonly upstreamValue?: number | null }[];
  } | undefined;
  const after = s7?.step?.after ?? {};
  const s7Skipped = s7?.skipped ?? [];
  const skippedDims = s7Skipped.map((row) => row.id);
  const requiredDims = AFFECTION_DIMENSIONS.filter((id) => !skippedDims.includes(id));
  const affectionMiss = absentDims(requiredDims, after);
  if (affectionMiss.length > 0) throw new Error(`组话缺感情维（必填＝基础五维）：${whyOf(readings, 's7')}；缺维 ${affectionMiss.join('／')}（不按 0 顶）`);
  for (const row of s7Skipped) {
    // 暂缺维：**不抛**，理由逐字来自数据件（`affection-weights.json:pendingDriverReason`）。
    gaps.push(`感情｜skipped ${row.id}：${row.reason}${row.upstreamValue === null || row.upstreamValue === undefined ? '' : `（断面另有值 ${String(row.upstreamValue)}，暂缺维不采用）`}`);
  }
  used.push('s7');
  const derived = derivedText(valueOf(readings, 's3') as readonly VadRow[] | undefined);
  used.push('s3');
  const expression = valueOf(readings, 's11') as { readonly profile?: ExpressionProfile } | undefined;
  if (expression?.profile === undefined) throw new Error(`组话缺状态断面：${whyOf(readings, 's11')}（本件不补基线、不按 0）`);
  used.push('s11');
  const world = (valueOf(readings, 's12') as { readonly section?: string } | undefined)?.section;
  if (world === undefined) gaps.push(whyOf(readings, 's12')); else used.push('s12');
  // 〔H106〕**密封**：表达层的记忆只可能来自**她检索来的 ②**（`retrieved.items`）。
  // 读侧总装那份 `memoryMaterial`（记忆正文）与旧的 `s9` 回落**都不进表达层**——它们是**评价层**的输入
  // （`pipeline.ts:709` 读侧总装，s5 吃它），不是表达层的材料。此处**不留任何 fallback**：有 ② 才有内容。
  // 〔H105〕**周期相位**：第一轮只给固定部分（不检索、不补位、不写占位）；**不给相位＝第一轮**（fail-closed）。
  const cycle = options.cycle ?? null;
  const firstRound = cycle === null || cycle.phase === 'first';
  const retrieved = cycle !== null && cycle.phase === 'after-retrieval' ? (cycle.retrieved ?? null) : null;
  const retrievedText = retrieved === null || retrieved.items.length === 0
    ? undefined : retrieved.items.map((item) => item.text.trim()).filter((text) => text !== '').join('\n');
  const memory = firstRound ? undefined : retrievedText;
  const memorySource: MemorySource = memory === undefined ? 'none' : 'retrieved';
  if (firstRound) {
    // 第一轮：不注入是**口径**，不是缺口 ⇒ 不记 gap（缺什么东西由提示词固定八段照实写「（本轮无）」）。
  } else if (memory === undefined) {
    // 检索后仍无 ② ⇒ 如实记「没拿到」，**不回落读侧材料**（回落＝后门）。
    gaps.push(retrieved !== null
      ? `检索回合 ${String(retrieved.items.length)} 条命中（② 为空：如实返空，不注入）`
      : '未给检索回合的 ② 块（不注入记忆；不回落读侧总装材料）');
  } else used.push('retrieval-round');
  const memoryChars = memory === undefined ? 0 : [...memory].length;
  // 〔H90·rw〕涌现／〔H94·cw2〕认知：**表达层已无来源**（〔H106〕密封）。
  // 它们的文本由 `subconscious/emergent-material.ts`／`cognition/material.ts` 产出、挂在**读侧总装材料**上，
  // 与记忆正文同一条老路；那条路现在是**评价层**的输入，不再往说话提示词里搬一次。
  // 两件取文本口 `materialEmergentOf`／`materialCognitionOf` 仍在（导出、无调用点），要恢复必须先有「她检索来的」依据。

  if (valueOf(readings, 's5') === undefined) gaps.push(`${whyOf(readings, 's5')}（评价六维不进推理材料；s11 的派生已吃过 apprImportance）`); else used.push('s5');
  // ★〔H54〕四段材料从**唯一出口**取：`{blocks}` → 身份／外貌／性格／她叫你什么（`derive/archive-view.ts`）。
  // 〔R54·G9 作废〕称呼的「档」**不再进提示词**：改前它取 `s11` 的 `profile.addressForm`（三路阈值判定的产出），
  // 判定已按 `team/DECISIONS-xinyun.md` #39 废止 ⇒ `addressForm` 只留在断面读数里。
  // 〔R56〕**称呼改「只给处境，不给词汇」**：改前这里把档案称呼词表＋默认档做成**候选清单**塞进提示词
  // （`addressCandidatesLineOf`）——那正是所有者否掉的「给词汇」。现在这一段由表达层渲**四句描述**
  // （关系／亲密档／情绪档／唯一约束），并进「她和他之间」那一段（`core/expression/address-frame.ts`）；
  // 本件不再拼任何称呼字面。
  const archiveView: ArchiveView = archiveViewOf(turn.archive, expression.profile === undefined ? {} : { addressForm: expression.profile.addressForm });
  const personaText = renderArchiveMaterials(archiveView);
  // ── 〔R18〕表达层两段：先「她此刻」再「她和他之间」，拼好插进【二 她此刻的情绪】段的**开头** ────────────
  // 纪律（派单逐条）：① 两段里不许有数字／维度名（渲染器＋ `assertCleanSection` 各判一次）；
  // ② 静息时第二族的句子不出现（渲染器判；〔R56〕处境句例外）；③ 段名固定；④ **表达层抛错不阻断回复**：
  // 这里 catch，留空＋记 `expressionGap`。
  const expressionParts = expressionSectionsOrGap(emotionValues, options.expression, gaps);
  // 〔R19〕**本段只放这两段人话**：原「＋换行＋十维数字行」已按所有者裁定删掉（改前＝`两段 ＋ 十维数字行`）。
  // 表达层没拼出来（`text === ''`）⇒ 本段正文空（渲染器写「（本轮无）」），不再拿数字行顶。
  const emotionWithState = expressionParts.text;
  if (options.prompts !== undefined) {
    // ★ U2：说话走统一调用层。材料按**八段**给（结构化），提示词由 `renderPrompt` 拼（含 §2 固定骨架与输出要求）。
    // 〔H105〕材料改由 `cycle-materials` 的两个出口给（第一轮只有固定部分；检索后多一份 ②）。
    // 〔H106〕密封：第一轮的材料**不含 `memory` 键**（`firstRoundMaterials` 结构上就没有这一格）；
    // 材料来源口同样密封——给了 `prompts.cache` 也在出口处把记忆段摘掉，不靠「调用点自己记得别给」。
    const fixedSections = {
      persona: personaText, emotion: emotionWithState, affection: renderDims(AFFECTION_DIMENSIONS, after), derived,
      expression: renderExpression(expression.profile), world: world ?? '', sentence: turn.sentence,
    };
    const fixedBase: PromptMaterials = firstRound
      ? firstRoundMaterials(fixedSections)
      : afterRetrievalMaterials(fixedSections, retrieved);
    // 〔R69〕自我认知一行：与「基本档案」同一个出处口径；空／缺 ⇒ 不加这一格（渲染器整块不出现）。
    const selfViewText = options.selfView?.trim() ?? '';
    const logText = options.log?.trim() ?? '';
    const materials: PromptMaterials = {
      ...fixedBase,
      ...(selfViewText === '' ? {} : { selfView: selfViewText }),
      // 〔日志块〕装配层组好的对话日志原样进记忆段最后一块（不给 ⇒ 与改前逐字相同）。
      ...(logText === '' ? {} : { log: logText }),
    };
    const source = firstRound
      ? sealedMaterialsSource(options.prompts.cache ?? fixedMaterials(materials))
      : fixedMaterials(materials);
    const renderedByRenderer = renderPrompt(source, 'speech', {
      model: options.prompts.model,
      ...(options.prompts.tier === undefined ? {} : { tier: options.prompts.tier }),
      ...(options.prompts.replyCapChars === undefined ? {} : { replyCapChars: options.prompts.replyCapChars }),
      userMessage: turn.sentence,
      // 〔R46〕`turn.constraint`（`ComposeReplyInput` 的**必填项**）在这条路上原先是**丢的**（只有旧路
      // `assembleInferencePrompt` 带着它）⇒ 提示词里没有「不要解释、不要旁白」，模型照写「（轻轻叹了口气）」
      // 又被 `kinds.ts:validateSpeech` 判「括号注释」⇒ `/turn` 500。这里把它交给渲染层当第 ④ 块（输出要求）。
      constraint: turn.constraint,
    });
    // 〔提示词分层·实验〕system 覆盖只换 system，不动 messages；不给 ⇒ 原样。
    const renderedBase = options.systemPrompt?.trim()
      ? { ...renderedByRenderer, system: options.systemPrompt.trim() }
      : renderedByRenderer;
    // 〔每轮时间快照〕新路也带上：接在渲染产物的**最后一行**（同一位置口径：第 ④ 块之下）；
    // 不给／空 ⇒ 原样用 `renderedBase`（`renderPrompt` 返回冻结对象 ⇒ 给的时候另造一份，不改它的任何既有字段）。
    const nowText = options.now?.trim() ?? '';
    // 〔DECISIONS #81〕找人：**这条新路没有检索循环** ⇒ 「怎么写〔找人〕」这一段得由本件补进 system
    // （循环开着时由循环自己加，这里再加就是两段重复 ⇒ 只在循环没开时加）。
    const renderedWithHandoff = handoffSectionOf(options) === '' ? renderedBase : { ...renderedBase, system: `${renderedBase.system}${handoffSectionOf(options)}` };
    const rendered = nowText === '' ? renderedWithHandoff : { ...renderedWithHandoff, system: `${renderedWithHandoff.system}\n${nowText}` };
    // 〔R94／R97〕**检索循环接线**：固定部分＝改前送模型的那一份 `rendered.system`（逐字，本件不改写、不裁剪）；
    // 说话那一支仍走 `callModel`（同一个 `validateSpeech` ＋ 同一个记录落点）；〔R97〕第二段带的是**同一条流**
    // （`messages` 由循环给，含第一段的请求与检索回执），不再重拼提示词。
    const promptEnv = options.prompts;
    const loopUserMessage = options.contextPrompt?.trim() ? `${options.contextPrompt}\n\n${turn.sentence}` : turn.sentence;
    if (options.retrievalLoop !== undefined) {
      // 〔提示词分层·可验证〕把**这一轮真正送进模型的 system** 交出去一次：循环的 system 是
      // `roundSystemPrompt(fixedPrompt, handoff)`（固定部分＋判据段＋问句段），两段逐字同一份、不重拼。
      options.onPrompt?.(roundSystemPrompt(rendered.system, options.handoff !== undefined));
      /** 〔R97〕第一段直答那条路要补的记录（那次调用走裸 `complete` ⇒ 记录在这里落）。 */
      let rawStartedAt = 0;
      let rawText = '';
      let rawMs = 0;
      const wired = await runWiredRetrievalLoop({
        loop: options.retrievalLoop,
        fixedPrompt: rendered.system,
        userMessage: loopUserMessage,
        deadline,
        speak: async (systemPrompt, messages) => (await callModel('speech', { ...rendered, system: systemPrompt }, {
          llm, clock: promptEnv.clock, writer: promptEnv.writer, deadline, messages,
        })).text,
        raw: async (systemPrompt, messages) => {
          rawStartedAt = promptEnv.clock.nowMilliseconds();
          rawText = await llm.complete({ system: systemPrompt, messages, deadline });
          rawMs = promptEnv.clock.nowMilliseconds() - rawStartedAt;
          return rawText;
        },
        // 〔R97〕直答那一句就是台词 ⇒ 过同一道 `validateSpeech`（不过 ⇒ 抛 ⇒ 降级，不 500）。
        validateLine: (line) => validateOutput('speech', line, { maxReplyChars: rendered.maxReplyChars }),
        // 〔R97〕直答那次调用也落 `prompts` 片区（§3.6：每次调用留记录）。
        recordLine: () => { recordCompletedCall('speech', rendered, rawText, rawMs, promptEnv.writer, rawStartedAt); },
        ...(options.onPhase === undefined ? {} : { onPhase: options.onPhase }),
        // 〔DECISIONS #81〕找人：循环那条路统一在循环里送（本函数不再重复送）。
        ...(options.handoff === undefined ? {} : { handoff: options.handoff }),
      });
      // 帧块是从**循环自己的**提示词进模型的（不走 `cycle.retrieved` 那条材料口）⇒ 来路照实记 `retrieved`。
      const enteredFrames = wired.reading.hitIds.length > 0;
      return emit(facesOf({
        text: wired.text, request: wired.request, refusal: false, silent: false, silenceReason: null,
        used: enteredFrames ? [...used, 'retrieval-loop'] : used,
        gaps: wired.reading.degraded === null ? gaps : [...gaps, `retrievalLoop:degraded：${wired.reading.degraded}`],
        memorySource: enteredFrames ? 'retrieved' : memorySource, memoryChars: enteredFrames ? wired.frameChars : memoryChars,
        retrieval: wired.reading, ...expressionReadout(expressionParts),
      }));
    }
    const call = await callModel('speech', rendered, { llm, clock: promptEnv.clock, writer: promptEnv.writer, deadline });
    // 〔留档〕最终 system 交给装配层做读数（只读、不写盘）。
    options.onPrompt?.(rendered.system);
    // 〔DECISIONS #81〕**找人**：这条新路不走检索循环 ⇒ 在这里送（没端口 ⇒ 原样，一个字都不动）。
    const delivered = await deliverHandoffOf(options.handoff, call.text);
    if (delivered.gap !== null) gaps.push(`handoff:${delivered.gap}`);
    const usedWithHandoff = delivered.sent > 0 ? [...used, 'handoff'] : used;
    const request: LlmRequest = { system: rendered.system, messages: rendered.messages, deadline };
    return emit(facesOf({ text: delivered.line, request, refusal: false, silent: false, silenceReason: null, used: usedWithHandoff, gaps, memorySource, memoryChars, ...expressionReadout(expressionParts) }));
  }
  // 〔R64〕旧路（`options.prompts` 未注入：产品服务没设 `DSH_API_MODEL_NAME`／`DSH_LOCAL_MODEL_GGUF` ⇒ 走这里）：
  // `turn.constraint` 一直递进 `assembleInferencePrompt`，但那一层把第 ④ 块硬写成兜底句 ⇒ 禁令被静默丢掉。
  // 分支已修（`core/inference-prompt.ts:61-62`：给了就原文用、置空才回落兜底），本行不用再改。
  const systemBase = assembleInferencePrompt({
    persona: personaText, emotion: emotionWithState, affection: renderDims(AFFECTION_DIMENSIONS, after), derived,
    expression: renderExpression(expression.profile),
    // 〔日志块〕旧路：**不能**塞进 `memory`（R21 起旧路根本不渲染 memory，会被静默丢掉）⇒ 走 `log` 那一格。
    ...(() => {
      const logText = options.log?.trim() ?? '';
      if (logText === '') return {};
      return { log: logText };
    })(),
    ...(memory === undefined ? {} : { memory }),
    ...(world === undefined ? {} : { world }),
    sentence: turn.sentence, constraint: turn.constraint,
    // 〔R69〕旧路同样带这一行（空／缺 ⇒ 不加这一格 ⇒ 旧路提示词与改前逐字相同）。
    ...(options.selfView === undefined || options.selfView === null || options.selfView.trim() === '' ? {} : { selfView: options.selfView.trim() }),
    // 〔每轮时间快照〕旧路：原样交 `InferenceMaterials.now`（渲染在 system 最后一行）。
    // 空／缺 ⇒ 不加这一格 ⇒ 旧路提示词与改前**逐字相同**（sha256 对拍见自验 ④）。
    ...(() => {
      const nowText = options.now?.trim() ?? '';
      if (nowText === '') return {};
      return { now: nowText };
    })(),
  });
  // 〔DECISIONS #81〕找人：旧路同一条口径——循环没开时由本件把这（唯一）一段教法补在 system 末尾。
  // 〔提示词分层·实验〕旧路也认 `systemPrompt` 覆盖（默认不给 ⇒ 下面这一行与改前逐字相同）：
  //   覆盖时 system 只由「分层 system ＋ now 行 ＋ 找人段」组成，原来那份八段 material 不再拼。
  const overrideSystem = options.systemPrompt?.trim() ?? '';
  const overrideNow = options.now?.trim() ?? '';
  const system = overrideSystem === ''
    ? `${systemBase}${handoffSectionOf(options)}`
    : `${overrideSystem}${overrideNow === '' ? '' : `\n${overrideNow}`}${handoffSectionOf(options)}`;
  const messages: readonly LlmMessage[] = [
    ...(options.contextPrompt === undefined || options.contextPrompt.trim() === ''
      ? []
      : [{ role: 'user' as const, content: options.contextPrompt }]),
    { role: 'user', content: turn.sentence },
  ];
  // 〔R94／R97〕同一条编排也挂旧路（`options.prompts` 未注入的产品进程走这里；编排只有一份，不按路分叉）。
  // 旧路的说话那一支**本来就不过 `validateSpeech`**（改前就是这样）⇒ 照旧直接 `llm.complete`，不加校验、不落记录。
  if (options.retrievalLoop !== undefined) {
    // 〔提示词分层·可验证〕旧路循环同样把最终 system 交出去一次（与循环内部同一份）。
    options.onPrompt?.(roundSystemPrompt(system, options.handoff !== undefined));
    const wired = await runWiredRetrievalLoop({
      loop: options.retrievalLoop, fixedPrompt: system, userMessage: (options.contextPrompt?.trim() ? `${options.contextPrompt}\n\n${turn.sentence}` : turn.sentence), deadline,
      speak: async (systemPrompt, stream) => await llm.complete({ system: systemPrompt, messages: stream, deadline }),
      raw: async (systemPrompt, stream) => await llm.complete({ system: systemPrompt, messages: stream, deadline }),
      validateLine: (line) => line,
      ...(options.onPhase === undefined ? {} : { onPhase: options.onPhase }),
      ...(options.handoff === undefined ? {} : { handoff: options.handoff }),
    });
    const enteredFrames = wired.reading.hitIds.length > 0;
    return emit(facesOf({
      text: wired.text, request: wired.request, refusal: false, silent: false, silenceReason: null,
      used: enteredFrames ? [...used, 'retrieval-loop'] : used,
      gaps: wired.reading.degraded === null ? gaps : [...gaps, `retrievalLoop:degraded：${wired.reading.degraded}`],
      memorySource: enteredFrames ? 'retrieved' : memorySource, memoryChars: enteredFrames ? wired.frameChars : memoryChars,
      retrieval: wired.reading, ...expressionReadout(expressionParts),
    }));
  }
  // 〔⑤ 拒答标识〕把 finish_reason 收回来：命中拒答 ⇒ 用产品文案替换台词（不把风控原话当她说的话）。
  let finishReason: string | null = null;
  const request: LlmRequest = { system, messages, deadline, onFinishReason: (reason) => { finishReason = reason; } };
  // 〔留档〕旧路的最终 system 同样交给装配层做读数。
  options.onPrompt?.(system);
  // 〔流式〕有 `stream` 且调用方要增量 ⇒ 边走边交；否则整段（行为不变）。
  // 〔DECISIONS #81〕找人：流式时先过一道**逐行过滤**，别让 `〔找人〕` 那行在页面上闪一下（结束再 flush）。
  const deltaSink = options.onDelta === undefined ? null : handoffDeltaFilterOf(options.onDelta);
  const rawText = options.onDelta !== undefined && typeof llm.stream === 'function'
    // 〔memory-v2·R6〕第三个参数＝思维链回调：不给就什么都不交（与改前逐字相同）。
    ? await llm.stream(request, (piece: string) => { deltaSink?.push(piece); }, options.onReasoning)
    : await llm.complete(request);
  deltaSink?.flush();
  const refusalReading = readRefusal({ finishReason });
  // 〔DECISIONS #81〕找人：旧路同样在这里送（没端口 ⇒ 原样）。
  const delivered = await deliverHandoffOf(options.handoff, rawText);
  if (delivered.sent > 0) used.push('handoff');
  if (delivered.gap !== null) gaps.push(`handoff:${delivered.gap}`);
  // 服务商拒答 ⇒ **她一个字都没说**（内容没到），提示走 `refusalNotice`，不塞进她的台词。
  const text = refusalReading.refused ? '' : delivered.line;
  if (refusalReading.refused) gaps.push(`refusal:${String(refusalReading.reason)}`);
  return emit(facesOf({
    text, request, refusal: refusalReading.refused, silent: false, silenceReason: null, used, gaps, memorySource, memoryChars,
    ...(refusalReading.refused && refusalReading.copy !== null ? { refusalNotice: refusalReading.copy } : {}),
    ...expressionReadout(expressionParts),
  }));
}

/* ───────────── 〔DECISIONS #81〕「找人」那一段提示词（唯一出处是 `core/retrieval-loop.ts:handoffAskSection`） ───────────── */

/**
 * 本件该补进 system 的「找人」教法。
 *
 * - 端口没给 ⇒ 空串（一个字都不加 ⇒ 提示词与改前逐字相同）；
 * - 检索循环开着 ⇒ 空串（循环自己在 `roundSystemPrompt` 里加，**两处都加就是两段重复**）；
 * - 其余（产品现状：循环没开、端口在）⇒ `\n\n` ＋ 那一段。
 */
function handoffSectionOf(options: ReplyOptions): string {
  if (options.handoff === undefined || options.retrievalLoop !== undefined) return '';
  return `\n\n${handoffAskSection()}`;
}

/* ───────────── 〔R94〕检索循环的编排（接线层；编排本体的唯一出处是 `core/retrieval-loop.ts`） ───────────── */

/** 接线的一次产出：台词 ＋ 最后那一支**说话**请求 ＋ 读数（＋帧块字数，供 `memoryChars` 照实记）。 */
interface WiredLoopResult {
  readonly text: string;
  readonly request: LlmRequest;
  readonly reading: ReplyRetrievalReading;
  /** 帧块进提示词的字数（没检索／未命中 ⇒ 0）。 */
  readonly frameChars: number;
}

/**
 * 〔R94／R97〕把循环接在出话路上：
 * ```
 * 一轮 system ＝ 固定部分（改前那一份）＋ 判据段 ＋ 问句段；messages 起手只有他这一句话
 * phase 'first'  ⇒ 结构化请求（裸调用：那不是台词，不过 validateSpeech）；第一段直接给台词 ⇒ 那句就是台词
 * need=true      ⇒ 检索 ⇒ 回执**追回到同一条流** ⇒ phase 'after-retrieval' ⇒ 台词（过 validateSpeech／落记录）
 * need=false     ⇒ 不追加，第二段在同一条流里说台词（改前那一份「重拼 fixedPrompt」的旧路已删除）
 * forced-off     ⇒ 只调一次模型，system 逐字＝固定Prompt（与改前那条路相同）
 * 任一段抛（超时／网络／坏输出／直答过不了校验）⇒ 降级：拿 fixedPrompt 再出一次话（不 500、不把失败藏起来）
 * ```
 * `fixedPrompt` 是**改前送模型的 system 正文**（调用方原样给）：本函数不改写它、不补默认值。
 */
async function runWiredRetrievalLoop(opts: {
  readonly loop: ReplyRetrievalLoopInput;
  readonly fixedPrompt: string;
  /** 〔R97〕他这句话（这轮唯一那条起手 user 消息；循环自己现造消息流 ⇒ 跨轮不携带）。 */
  readonly userMessage: string;
  /** 〔提示词分层〕动态上下文：插在用户原话前的首条 user 消息。 */
  readonly contextMessage?: string;
  readonly deadline: Timestamp;
  /** 说话那一支（system ＋ 这时的整条流；新路＝`callModel`，旧路＝直接 `llm.complete`）。 */
  readonly speak: (systemPrompt: string, messages: readonly LlmMessage[]) => Promise<string>;
  /** 第一段的裸调用（结构化请求／直答；不作台词校验）。 */
  readonly raw: (systemPrompt: string, messages: readonly LlmMessage[]) => Promise<string>;
  /** 〔R97〕第一段直答那一句要过**台词校验**（新路＝`validateOutput('speech')`；旧路＝原样，改前也不校验）。 */
  readonly validateLine: (line: string) => string;
  /** 〔R97〕直答那一句的**调用记录**（新路落 `prompts` 片区；旧路没有记录口 ⇒ 不给）。 */
  readonly recordLine?: () => void;
  /** 〔动作反馈〕阶段回调（见 `ComposeReplyOptions.onPhase`；不给 ⇒ 不发）。 */
  readonly onPhase?: (phase: 'recalling' | 'thinking') => void;
  /** 〔DECISIONS #81〕找人端口：交给循环去认 `〔找人〕` 那几行（**只在这一条路上由循环送**，本函数不再重复送）。 */
  readonly handoff?: HandoffPort;
}): Promise<WiredLoopResult> {
  const archive = opts.loop.archive ?? new RetrievalArchive();
  const sent: { readonly phase: string; readonly system: string; readonly messages: readonly LlmMessage[] }[] = [];
  /** 〔R97〕这一轮的起手消息（降级重出那一支也要用它；跨轮不携带）。 */
  const opening: readonly LlmMessage[] = [
    ...(opts.contextMessage === undefined || opts.contextMessage.trim() === ''
      ? []
      : [{ role: 'user' as const, content: opts.contextMessage }]),
    ...(opts.userMessage.trim() === '' ? [] : [{ role: 'user' as const, content: opts.userMessage }]),
  ];
  let calls = 0;
  let lastSpeechText: string | null = null;
  let speechRequest: LlmRequest = { system: opts.fixedPrompt, messages: opening, deadline: opts.deadline };
  const speak = async (systemPrompt: string, messages: readonly LlmMessage[]): Promise<string> => {
    calls += 1;
    speechRequest = { system: systemPrompt, messages, deadline: opts.deadline };
    const text = await opts.speak(systemPrompt, messages);
    lastSpeechText = text;
    return text;
  };
  const complete = async (request: LoopModelRequest): Promise<string> => {
    sent.push({ phase: request.phase, system: request.system, messages: request.messages });
    // 说话支＝`after-retrieval` 那段，或 system **逐字**就是固定部分（forced-off 那一次）。
    const isSpeech = request.phase === 'after-retrieval' || request.system === opts.fixedPrompt;
    if (isSpeech) return await speak(request.system, request.messages);
    calls += 1;
    return await opts.raw(request.system, request.messages);
  };
  const sha = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');
  let result: RetrievalLoopResult | null = null;
  let line = '';
  let degraded: string | null = null;
  try {
    result = await runRetrievalLoop({
      turn: opts.loop.turn,
      fixedPrompt: opts.fixedPrompt,
      userMessage: opts.userMessage,
      complete,
      memories: opts.loop.memories,
      ...(opts.loop.memoryOptions === undefined ? {} : { memoryOptions: opts.loop.memoryOptions }),
      ...(opts.loop.decision === undefined ? {} : { decision: opts.loop.decision }),
      // 〔memory-v2·R9-part2〕按块开窗的取料口（装配层给就透传；不给 ⇒ 与改前逐字相同）。
      ...(opts.loop.blockRecall === undefined ? {} : { blockRecall: opts.loop.blockRecall }),
      // 〔memory-v2·R10〕插队一句话的取料口（DSH 语义：进下一次调用，不打断在飞的那次）。
      ...(opts.loop.steer === undefined ? {} : { steer: opts.loop.steer }),
      // 〔DECISIONS #81〕找人：**端口由装配层注入**（没注入 ⇒ 循环不认 `〔找人〕` 那几行，不静默丢内容）。
      ...(opts.handoff === undefined ? {} : { handoff: opts.handoff }),
      ...(opts.onPhase === undefined ? {} : { onPhase: opts.onPhase }),
    }, archive);
    if (result.decisionForm === 'line') {
      // 〔R97〕第一段直答：那一句就是台词 ⇒ 过同一道台词校验（不过就当失败走降级，不 500）＋落记录。
      line = opts.validateLine(result.line);
      opts.recordLine?.();
    } else {
      line = result.line;
    }
  } catch (error) {
    // 降级（纪律 ④）：任一段抛了 ⇒ 按「need=false」那条路重出一次——system 逐字＝改前，不 500。
    degraded = error instanceof Error ? error.message : String(error);
    // 降级那一支也**照实进读数**（`sent`）：否则读数里看不见「最后送出去的是改前那一份」。
    sent.push({ phase: 'degrade-base', system: opts.fixedPrompt, messages: opening });
    await speak(opts.fixedPrompt, opening);
    line = lastSpeechText ?? '';
  }
  const items = result === null || result.block === null ? [] : result.block.items;
  const miss = result !== null && result.block !== null && items.length === 0;
  return {
    text: line,
    request: speechRequest,
    frameChars: items.reduce((sum, item) => sum + [...item.text].length, 0),
    reading: {
      decision: opts.loop.decision === 'forced-off' ? 'forced-off' : 'model',
      need: result?.need ?? false,
      why: result?.why ?? '（降级：循环没跑完 ⇒ 按 need=false 出话）',
      queries: result?.requests ?? [],
      hitIds: items.map((item) => item.id),
      miss,
      receipt: miss ? (result?.archive.receipt ?? null) : null,
      // 〔R96〕结果类别（六种「没有内容」都要在读数里看得见；降级 ⇒ `degraded`）。
      outcome: degraded !== null ? 'degraded' : (result?.archive.outcome ?? 'not-requested'),
      outcomes: result?.archive.outcomes ?? [],
      modelCalls: calls,
      retrievalCalls: result?.retrievalCalls ?? 0,
      phases: sent.map((row) => row.phase),
      violations: (result?.violations ?? []).map((row) => ({ kind: row.kind, raw: row.raw, reason: row.reason })),
      // 〔R97〕每段指纹：`system*` 就是那一份 system，`sha256/chars` 覆盖整份输入（system ＋ 当时的流）。
      prompts: sent.map((row) => {
        const fingerprint = streamFingerprintOf(row.system, row.messages);
        return {
          phase: row.phase, chars: fingerprint.chars, sha256: fingerprint.hash,
          messages: fingerprint.messages, systemChars: fingerprint.systemChars, systemSha256: sha(row.system),
        };
      }),
      promptHasRetrievalSection: result?.archive.promptHasRetrievalSection ?? false,
      degraded,
      // 〔DECISIONS #81〕找人读数：真的送出去几条、有没有缺口（降级 ⇒ 循环没跑完 ⇒ 如实记 0，不按"应该送了"顶）。
      handoffSent: result?.handoffSent ?? 0,
      handoffGap: result?.handoffGap ?? null,
    },
  };
}

/* ───────────── 〔R18〕表达层两段：拼装＋缺口（**抛错不阻断回复**） ───────────── */

/** 拼装结果的读数格（进 `ReplyComposition`；空文本也如实说「这回没进提示词」）。 */
function expressionReadout(parts: ExpressionParts): Pick<ReplyComposition, 'expressionGap' | 'expressionPrompt'> {
  return parts.gap.length === 0 ? { expressionPrompt: parts.text } : { expressionGap: Object.freeze(parts.gap), expressionPrompt: parts.text };
}

/** 拼装结果（本件内部形状）：`text` 空＋`gap` 非空 ⇒ 这一轮没有表达层那两段，但说话照旧。 */
interface ExpressionParts { readonly text: string; readonly gap: readonly string[] }

/**
 * **〔R18〕把表达层两段拼出来；出差错就留空并记缺口**（派单纪律 ④：表达层抛错不许阻断回复）。
 *
 * ```
 * 入口没给断面（连 restingLevels 都没给）      ⇒ 空串 ＋ expressionGap：未注入
 * 渲染器抛（缺某维静息值／非法值／文案带数字）    ⇒ 空串 ＋ expressionGap：<渲染器原文>
 * 拼成功（哪怕只有第一段）                    ⇒ text ＋ 无 gap
 * ```
 * 缺 `restingLevels` 的负控制见 `_tmp/r18/gaps.md`：这里**只 catch，不抛**。
 */
function expressionSectionsOrGap(
  levels: Readonly<Record<string, number>>,
  state: ReplyExpressionInput | undefined,
  gaps: string[],
): ExpressionParts {
  const record = (why: readonly string[]): ExpressionParts => {
    const full = why.map((line) => `expressionGap：${line}`);
    // 同时进 `gaps`（`/turn` 的响应用它；机读字段 `expressionGap` 另给自验读）。
    for (const line of full) gaps.push(line);
    return { text: '', gap: full };
  };
  if (state === undefined) return record(['未注入表达层断面（restingLevels／prevLevels 未给）⇒「她此刻」「她和他之间」两段不出现；回复照常']);
  const extra = state.gaps ?? [];
  if (state.restingLevels === undefined) {
    return record(['缺 restingLevels（十维静息值）⇒ 渲染器不拿 0.5 顶、该段留空；回复照常', ...extra]);
  }
  try {
    const input: ExpressionSectionsInput = {
      levels: levels as LevelMap,
      restingLevels: state.restingLevels,
      ...(state.prevLevels === undefined ? {} : { prevLevels: state.prevLevels }),
      ...(state.deltas === undefined ? {} : { deltas: state.deltas }),
      ...(state.overridden === undefined ? {} : { overridden: state.overridden }),
      ...(state.affection === undefined ? {} : { affection: state.affection }),
      ...(state.truthDims === undefined ? {} : { truthDims: state.truthDims }),
      ...(state.addressFrame === undefined ? {} : { addressFrame: state.addressFrame }),
    };
    const sections = expressionSectionsOf(input);
    if (extra.length > 0) for (const line of extra) gaps.push(`expressionGap（入口读数）：${line}`);
    // 〔R22〕缺键／不在断面真值面的维：**不渲染**，读数里点名（进 `readings.reply.gaps`）。
    if (sections.skipped.length > 0) {
      gaps.push(`expressionSkipped：${sections.skipped.join('／')} 不在断面真值面（levels 没有真值）⇒ 不渲染，不补默认值`);
    }
    return { text: sections.text, gap: [] };
  } catch (error) {
    return record([`表达层渲染抛错：${error instanceof Error ? error.message : String(error)}（该段留空；回复照常）`, ...extra]);
  }
}

/**
 * 〔H106〕**密封的材料来源**：不论来源是谁（`prompts.cache` 或本件兜的材料），交给渲染器前把
 * `memory` 那一格（记忆三段／涌现／认知）**摘掉**——摘的是**材料对象**，不是渲染出来的字符串。
 * 只放过去七段状态断面；这一段是「一堵在出口处」的封条，不依赖任何调用点记得别给。
 */
function sealedMaterialsSource(source: PromptMaterialsSource): PromptMaterialsSource {
  return {
    materials: (kind, ctx): PromptMaterials => {
      const supplied = source.materials(kind, ctx);
      // 逐字段显式搬（不用 `{...supplied, memory: undefined}`：留一个 `memory: undefined` 的键也算占位）。
      return {
        persona: supplied.persona, emotion: supplied.emotion, affection: supplied.affection,
        derived: supplied.derived, expression: supplied.expression,
        world: supplied.world, sentence: supplied.sentence,
        // 〔R69〕自我认知那格**不是记忆**（结构上不属于「密封」摘掉的对象）：原样放行。
        ...(supplied.selfView === undefined ? {} : { selfView: supplied.selfView }),
      };
    },
  };
}

/* 〔H106〕`itemsOfBlock`／`speechMemoryOf` **已删**：它们只服务于「把读侧总装材料切成记忆三段塞进提示词」
   那条默认路，而那条路就是后门。表达层的记忆三段现在只有一处来源：`cycle-materials.ts:retrievedPromptMemoryOf`
   （她检索来的 ②）。删它们不是打补丁——是把**唯一入口**收掉，留着一份没人调的实现只会被再调起来。 */

/**
 * **〔H90·rw〕涌现材料的唯一取文本口**（两条提示词路都经它，禁两处各拼一遍）。
 * `null`／缺 ⇒ `undefined`（本轮没有这段材料）；空串 ⇒ **抛**（空串＝静默，与「空也要显式标记」相反）。
 */
export function materialEmergentOf(material: MemoryMaterial | null): string | undefined {
  const emergent = material?.emergent ?? null;
  if (emergent === null || emergent === undefined) return undefined;
  const text = emergent.trim();
  if (text === '') throw new Error('涌现材料是空串（空则显式写「（本轮无涌现）」，不静默）');
  return emergent;
}

/**
 * **〔H94·cw2〕认知材料的唯一取文本口**（两条提示词路都经它，禁两处各拼一遍）。
 * `null`／缺 ⇒ `undefined`（本轮没有这段材料，**不写「（无认知）」占位**）；空串 ⇒ **抛**（空串＝静默）。
 * 本件只**转交**：材料内容由 `core/cognition/material.ts` 产出（只读记忆、只给事实行）。
 */
export function materialCognitionOf(material: MemoryMaterial | null): string | undefined {
  const cognition = material?.cognition ?? null;
  if (cognition === null || cognition === undefined) return undefined;
  if (cognition.trim() === '') throw new Error('认知材料是空串（不给＝本轮没有这段材料，不写占位，也不静默）');
  return cognition;
}
