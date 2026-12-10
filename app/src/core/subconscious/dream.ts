/**
 * core/subconscious/dream.ts —— **梦**：REM 判定 ＋ 两值（逻辑分／唤醒价值）＋ 梦境云入库
 *
 * ## 口径出处（逐条对行，`team/spec-dream.md`）
 * - **L18–L25 §3 REM 判定**：深睡段（档 6）判**一次**；触发条件**任一**成立 ——
 *   ① 当天发生过「**情绪冲击较大**」的事件；② 当天产生了「**新的概念级记忆点**」。
 *   「普通睡眠**不进最深档**」⇒ 档 ≠ 最深档 ⇒ **不梦**。
 * - **L29–L38 §4 流程**：以 REM 判据（那个冲击／那个新点）为「点」⇒ 广泛联想（把相关细节一股脑捞出来）
 *   ⇒ 全量交表达层（**必须用尽全部内容**）⇒ 评价层返回**两个值** ⇒ ① 逻辑分决定模糊化 ② 唤醒价值决定叫不叫醒
 *   ⇒ 按逻辑分模糊化 ⇒ 按句子入库 ⇒ 生出一朵「梦境云」。
 * - **L40–L43**：「一次评价调用，返回两个值 `{逻辑分, 唤醒价值}`」；逻辑分管模糊度（存进心云时用）；
 *   唤醒价值只管叫不叫得醒（走 `team/spec-clarity.md` §5·六 那条通道）；梦境云**与情景云等价**——
 *   同一套存储、检索、侵蚀、读出，**不新增机制**。
 * - **L47–L50 §5**：「不给梦开特殊通道」⇒ 本件也**不造**任何梦专用的点／云／存储。
 * - `team/spec-clarity.md` **L141–L147 §5·六·二**：唤醒价值＝跃迁能量 `E`；`E += v`；`E ≥ 当前档门槛 ⇒ 跳一档`。
 *   ⇒ 本件**不复制算式**，直接调 `core/numeric/awareness.ts:wakeEnergyStep`（H81·cl 已落）。
 * - `team/memory-v2-structure.md` **L44**：「中断是布尔事实：你离开过／**她睡过**／跨日界／长时间无人应答 ⇒ 中断即分家」
 *   ⇒ 梦句与前一句之间隔着「她睡过」⇒ 由 `ingest.ts` 的判据③（`sleptSince`）开新云，**不新增存储**。
 *
 * ## 本件只做四件
 * 1. `shouldDream`：REM 判定（纯函数、**不自定阈值**）；
 * 2. `dreamVerdictOf`：两值 ⇒ `f = 1 − 逻辑分`（模糊化只走**既有** `ingest.ts` 的 `f` 字段，不新写侵蚀）；
 * 3. `dreamWakeStep`：唤醒价值 ⇒ E 通道（`wakeEnergyStep` 的**唯一**接线点，算式不复制）；
 * 4. `dreamPass`：判据 ⇒ `recall` 全量 ⇒ 注入口写散文 ⇒ 逐句 `ingestSentence` ⇒ **恰一朵**梦境云。
 *
 * ## 纪律（与潜意识层一致）
 * - **零模型依赖**：本件不 import 任何 `ports/**`／模型适配器；表达层与评价层**由调用方注入**
 *   （`writeDream` 与 `DreamVerdict`）；缺注入 ⇒ **抛**（不造默认散文、不造默认分）。
 * - **纯代码判据、无魔数**：出现的数只有「几个点／几句」这类计数，与 `f = 1 − 逻辑分` 这条**比例换算**；
 *   「情绪冲击**较大**」的那条线文档没给（`spec-dream.md` L22 只写「较大」）⇒ 本件收**布尔事实**
 *   （`emotionShock`），阈值与判定归属**评价层／调用方**，本件一个数都不落。
 * - **不读时钟、不取随机**：`now`／`arousal`／判据全部由调用方给。
 * - **不改 `Store` 形状**：梦境云＝`Scene`（既有四种集合之一），不新增字段、不新增集合（L43／L50）。
 *
 * ## 失败面（逐类写完，全部**抛**、逐条具名）
 * | 类 | 判据 |
 * |---|---|
 * | REM 入参 | 档号不认识／`emotionShock` 非布尔／`newConceptPointIds` 非字符串数组（含空串、重复）／`remAlreadyDoneThisSleep` 非布尔 |
 * | 两值 | `logicScore`／`wakeValue` 非有限数或 ∉ [0,1]（L137 的两值值域） |
 * | 表达口 | `writeDream` 不是函数；返回非数组／空数组／含空串 |
 * | 用尽内容 | 注入口给的每一段材料都必须出现在落库句子里（**缺一段 ⇒ 抛**，不静默） |
 * | 成一朵云 | 一次 `dreamPass` 必须**恰**新建 1 朵云，且所有梦句落在**同一朵**云里（否则抛） |
 * | E 通道 | `wakeEnergyStep` 既有失败面（档 1–3 不给唤醒价值／门槛缺项／`value` 越界）原样上抛 |
 *
 * ## 未落项（如实申报 —— 不许把本件读成「梦已上线」）
 * - **产品触发点**：仓内没有「深睡段」这个时段（`hibernate.ts` 只管离线冬眠；`scheduler.ts` 的 `JOB_IDS` 无梦）
 *   ⇒ 本件只交**纯函数**，`shouldDream` 的调用方（定时／回合末）**另单**（计划 D10）。
 * - **两值契约**：`core/appraisal.ts` 是**六维**契约、`core/prompt/kinds.ts` 只有六种 kind ⇒ 「一次评价调用返回两个值」
 *   在产品侧**无落点**（计划 D8／待裁 E1）；本件只定义两值的**入参形状**，不调模型。
 * - **散文 kind**：表达层那一格（`writeDream`）由调用方注入，本件不写提示词（计划 E2）。
 */

import {
  AWARENESS_BAND_COUNT,
  isAwarenessBand,
  wakeEnergyStep,
  type AwarenessBand,
  type WakeEnergyStep,
  type WakeEnergyThresholds,
} from '../numeric/awareness.js';
import { ingestSentence, type IngestResult } from './ingest.js';
import { assertStore, type Store } from './model.js';
import { recall, type RecallResult } from './recall.js';
import type { ReadabilityLedger } from './readability.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不猜默认值）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 梦句的说话人标签（数据，不参与任何判据）。 */
export const DREAM_SPEAKER = '梦';
/**
 * 梦境云的 id 前缀（`ingest.ts:sceneIdOf` 的第三格）。
 * 取 `dream` 使梦云在 `Scene.id` 上**可辨认**，但它仍是**同一张表里的 `Scene`**（L43「不新增机制」）。
 */
export const DREAM_SCENE_PREFIX = 'dream';

/**
 * 深睡档＝**最深档**（`spec-dream.md` L25「普通睡眠不进最深档」）。
 * 取值**不是**本件自定：六档 ⇒ 最深档就是 6（`awareness.ts:AWARENESS_BAND_COUNT` 是结构量）。
 */
export const DREAM_DEEPEST_BAND: AwarenessBand = AWARENESS_BAND_COUNT as AwarenessBand;

/* ───────────────────────── 一、REM 判定（L18–L25） ───────────────────────── */

/**
 * 一次 REM 判定的输入（**全是事实**，判据线一个都不在本件）。
 * - `bandBefore`：入睡前的档位（六档映射的读数，由调用方从觉醒度算好）；
 * - `emotionShock`：当天是否发生过「**情绪冲击较大**」的事件 —— **布尔事实**；
 *   「较大」的线文档未载（L22 原话只有「较大」）⇒ 阈值归评价层，本件**不自定**；
 * - `newConceptPointIds`：当天**新产生的概念级记忆点**（心云的 `concept` 层点 id；空数组＝没有）；
 * - `remAlreadyDoneThisSleep`：**这一次睡眠**是否已经判过 REM（L18「深睡段，一次」）。
 *   由调用方给布尔事实（本件不自建计数器／不落盘）。
 */
export interface DreamRemInput {
  readonly bandBefore: AwarenessBand;
  readonly emotionShock: boolean;
  readonly newConceptPointIds: readonly string[];
  readonly remAlreadyDoneThisSleep: boolean;
}

/** REM 判定的**理由**（读数；不许拿它当第二套判据用）。 */
export type DreamRemReason =
  /** 档 ≠ 最深档 ⇒ 不梦（L25「普通睡眠不进最深档」）。 */
  | 'not-deepest-band'
  /** 这一次睡眠已经判过 ⇒ 不梦（L18「深睡段，一次」）。 */
  | 'already-done-this-sleep'
  /** 两条触发都不成立 ⇒ 不梦（L20–L23）。 */
  | 'no-criterion'
  /** ④ 情绪冲击较大 ⇒ 梦（L22）。 */
  | 'emotion-shock'
  /** ⑤ 新概念级点 ⇒ 梦（L23）。 */
  | 'new-concept-point';

/** REM 判定结果：**做不做梦** ＋ 命中的判据（读数）＋ 注入的判据点（梦的「点」，L30）。 */
export interface DreamRemDecision {
  readonly shouldDream: boolean;
  readonly reason: DreamRemReason;
  /** 梦的「点」＝命中的判据（情绪冲击／新概念点 id 集）；不做梦 ⇒ 空数组。 */
  readonly criterionPointIds: readonly string[];
  /** 情绪冲击这一条是否命中（读数）。 */
  readonly emotionShock: boolean;
}

function assertStringList(value: unknown, where: string): readonly string[] {
  if (!Array.isArray(value)) fail(`${where} 须为字符串数组：${JSON.stringify(value)}`);
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== 'string' || item.length === 0) fail(`${where} 项须为非空串：${JSON.stringify(item)}`);
    if (seen.has(item)) fail(`${where} 含重复项：${JSON.stringify(item)}`);
    seen.add(item);
  }
  return value as readonly string[];
}

/**
 * **REM 判定**（L18–L25）。判据序（先到先判，**不改文档口径**）：
 * 1. `bandBefore !== 最深档` ⇒ 不梦（L25）；
 * 2. `remAlreadyDoneThisSleep === true` ⇒ 不梦（L18「一次」）；
 * 3. `emotionShock ∨ newConceptPointIds.length > 0` ⇒ 梦；都不成立 ⇒ 不梦（L20–L23）。
 *
 * **第三条的「较大」不在本件**：入参是布尔事实（见 `DreamRemInput.emotionShock`）。
 */
export function shouldDream(input: DreamRemInput): DreamRemDecision {
  if (typeof input !== 'object' || input === null) fail('REM 判定入参不是对象');
  if (!isAwarenessBand(input.bandBefore)) fail(`REM 判定.bandBefore 未知档位：${JSON.stringify(input.bandBefore)}`);
  if (typeof input.emotionShock !== 'boolean') fail(`REM 判定.emotionShock 须为布尔事实（「较大」的线不在本件）：${JSON.stringify(input.emotionShock)}`);
  const conceptIds = assertStringList(input.newConceptPointIds, 'REM 判定.newConceptPointIds');
  if (typeof input.remAlreadyDoneThisSleep !== 'boolean') {
    fail(`REM 判定.remAlreadyDoneThisSleep 须为布尔（「深睡段，一次」）：${JSON.stringify(input.remAlreadyDoneThisSleep)}`);
  }

  if (input.bandBefore !== DREAM_DEEPEST_BAND) {
    return Object.freeze({
      shouldDream: false,
      reason: 'not-deepest-band' as const,
      criterionPointIds: Object.freeze([]),
      emotionShock: input.emotionShock,
    });
  }
  if (input.remAlreadyDoneThisSleep) {
    return Object.freeze({
      shouldDream: false,
      reason: 'already-done-this-sleep' as const,
      criterionPointIds: Object.freeze([]),
      emotionShock: input.emotionShock,
    });
  }
  if (input.emotionShock) {
    // 判据①命中：梦的「点」＝那个冲击（它落在哪些概念点上由调用方给，本件不猜）。
    return Object.freeze({
      shouldDream: true,
      reason: 'emotion-shock' as const,
      criterionPointIds: Object.freeze([...conceptIds]),
      emotionShock: true,
    });
  }
  if (conceptIds.length > 0) {
    return Object.freeze({
      shouldDream: true,
      reason: 'new-concept-point' as const,
      criterionPointIds: Object.freeze([...conceptIds]),
      emotionShock: false,
    });
  }
  return Object.freeze({
    shouldDream: false,
    reason: 'no-criterion' as const,
    criterionPointIds: Object.freeze([]),
    emotionShock: false,
  });
}

/* ───────────────────── 二、两值 ⇒ 模糊化 / 唤醒（L34–L43） ───────────────────── */

/** 评价层返回的**两个值**（L40：「一次评价调用，返回两个值」）。 */
export interface DreamVerdict {
  /** ① 逻辑分（通顺度），`0–1`。 */
  readonly logicScore: number;
  /** ② 唤醒价值（＝§5·六 的 `v`），`0–1`。 */
  readonly wakeValue: number;
}

/** 两值经本件换算后的读数：模糊化系数 `f` 与它的口径。 */
export interface DreamVerdictReading extends DreamVerdict {
  /** 模糊化系数（＝`SenseGroup.f`／`ingest.ts:f`，L36–L37「高逻辑⇒保真度高；低逻辑⇒模糊度高」）。 */
  readonly f: number;
  /** `f` 的算式**逐字登记**（防被误读成别的口径）。 */
  readonly fDefinition: '1-logicScore';
}

const isUnit = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

/**
 * **两值 ⇒ 模糊化**（L34–L37）。
 *
 * 口径（本件唯一一处）：`f = 1 − logicScore`。
 * 依据是文档那句**单调**关系（高逻辑 ⇒ 保真度高 ⇒ 模糊低）；`0–1` 两端是量程端点，不是拍的阈值。
 * 模糊化的落点**只有** `ingest.ts:IngestRequest.f`（既有字段）——本件**不新写**侵蚀机制（L43「不新增机制」）。
 */
export function dreamVerdictOf(verdict: DreamVerdict): DreamVerdictReading {
  if (typeof verdict !== 'object' || verdict === null) fail('梦的两值不是对象');
  if (!isUnit(verdict.logicScore)) fail(`梦的逻辑分须在 [0,1]：${JSON.stringify(verdict.logicScore)}`);
  if (!isUnit(verdict.wakeValue)) fail(`梦的唤醒价值须在 [0,1]（spec-clarity L137）：${JSON.stringify(verdict.wakeValue)}`);
  return Object.freeze({
    logicScore: verdict.logicScore,
    wakeValue: verdict.wakeValue,
    f: 1 - verdict.logicScore,
    fDefinition: '1-logicScore' as const,
  });
}

/** E 通道的输入：当前档 ＋ 已攒 E ＋ 门槛表（梦只提供 `wakeValue`）。 */
export interface DreamWakeRequest {
  readonly band: AwarenessBand;
  readonly energy: number;
  readonly thresholds: WakeEnergyThresholds;
}

/**
 * **唤醒价值 ⇒ E 通道**（`spec-clarity.md` §5·六·二 L141–L147；`spec-dream.md` L42「与外界刺激同一套 E 累积」）。
 *
 * 本件**不复制算式**：一次原样转交 `wakeEnergyStep`（H81·cl 的落点），只把「两值里的第二个」接到 `value` 上。
 * 于是「噩梦吓醒／美梦笑醒同一源头」（L154–L157）在代码上就是**同一条通道、同一个累积量**。
 */
export function dreamWakeStep(reading: DreamVerdictReading, request: DreamWakeRequest): WakeEnergyStep {
  if (typeof reading !== 'object' || reading === null || !isUnit(reading.wakeValue)) {
    fail(`梦的唤醒价值未就绪（须先过 dreamVerdictOf）：${JSON.stringify(reading)}`);
  }
  if (typeof request !== 'object' || request === null) fail('梦的 E 通道入参不是对象');
  if (!isAwarenessBand(request.band)) fail(`梦的 E 通道.band 未知档位：${JSON.stringify(request.band)}`);
  return wakeEnergyStep({
    band: request.band,
    energy: request.energy,
    value: reading.wakeValue,
    thresholds: request.thresholds,
  });
}

/* ───────────────────── 三、梦的流程：联想 ⇒ 散文 ⇒ 入库（L29–L38） ───────────────────── */

/**
 * 交给表达层的**全量**材料（L31–L32「把相关细节一股脑捞出来」「**必须用尽全部内容**」）。
 * - `clue`：判据那句话（梦的「点」的文本；由调用方给）；
 * - `items`：`recall` 列出来的**全部**条目（顺序＝§8.5 的条目序；**本件不截断、不再排序**）。
 */
export interface DreamMaterial {
  readonly clue: string;
  readonly items: readonly string[];
}

/** 表达层的注入口：给材料，返回散文（**按句子**给，L37「按句子入库」）。 */
export type DreamWriter = (material: DreamMaterial) => readonly string[] | Promise<readonly string[]>;

/** 一次做梦的输入（除 `writeDream` 外全是事实）。 */
export interface DreamPassRequest {
  readonly store: Store;
  /** 判据（那个冲击／那个新点）的文本 ⇒ `recall` 的线索。 */
  readonly clue: string;
  /** 当前唤醒度 `0–1`（`recall` 必填；**无默认值**——仓内没有「梦里的默认唤醒度」的依据）。 */
  readonly arousal: number;
  /** 可读度台账（`recall` 必填）。 */
  readonly readability: ReadabilityLedger;
  /** 评价层的两值（`logicScore`／`wakeValue`；本件不调模型）。 */
  readonly verdict: DreamVerdictReading | DreamVerdict;
  /** 表达口（散文）。**缺 ⇒ 抛**（不造默认句子）。 */
  readonly writeDream: DreamWriter;
  /** 梦的起始绝对时刻（同一场的所有句子共用；本件不取时钟）。 */
  readonly now: number;
  /**
   * 断景事实「她睡过」（`memory-v2-structure.md` L44；`ingest.ts` 判据③）。
   * **缺省 `true`**：梦境发生在深睡段（`spec-dream.md` L18）是**结构事实**，不是拍的经验值；
   * 只有第一句吃这条事实，同场后续句子取 `false`（同一场里不可能是两次中断）。
   * 显式传 `false` 只用于核验负控制（关掉断景 ⇒ 梦句并进现实云）。
   */
  readonly sleptSince?: boolean;
  /** 给了 ⇒ 顺手走一次 E 通道（L42），把唤醒价值接到跃迁上；不给 ⇒ 不做唤醒。 */
  readonly wake?: DreamWakeRequest;
}

/** 一次做梦的读数（判据逐项可复算）。 */
export interface DreamPassResult {
  /** 入库后的**新** `Store`（原 `Store` 不动）。 */
  readonly store: Store;
  readonly material: DreamMaterial;
  /** 落库的句子（＝表达口交回的原文，顺序不变）。 */
  readonly sentences: readonly string[];
  /** 逐句入库读数（与 `sentences` 等长）。 */
  readonly ingests: readonly IngestResult[];
  /** 模糊化系数（每句都取这个值）。 */
  readonly f: number;
  /** 这次梦生成的**那一朵**云的 id。 */
  readonly sceneId: string;
  /** 新开云数（判据①：必须恰 `1`）。 */
  readonly sceneCreatedCount: number;
  /** 句子数（判据①：必须 `> 0`）。 */
  readonly sentenceCount: number;
  /** `recall` 的读数（只报事实：列了几条／点亮几点／窗口容量）。 */
  readonly recallReading: Readonly<{
    listedDetailCount: number;
    litPointCount: number;
    candidateCount: number;
    windowSlots: number;
    hopsRun: number;
  }>;
  /** E 通道读数（没给 `wake` ⇒ `null`）。 */
  readonly wake: WakeEnergyStep | null;
}

/** 材料里**没被用尽**的条目（落库句子里一个都没出现 ⇒ 列出来）。 */
function unusedItems(sentences: readonly string[], items: readonly string[]): readonly string[] {
  const joined = sentences.join('\n');
  return items.filter((item) => !joined.includes(item));
}

/**
 * **一次做梦**（`spec-dream.md` L29–L38 的五步，逐条对应）：
 *
 * ```
 * ① 判据为「点」→ recall 广泛联想（L30–L31）        ⇒ material.items（全量，不截断）
 * ② 全量交表达层（L32）                             ⇒ writeDream(material) ⇒ sentences
 * ③ 用尽内容（L32「必须用尽全部内容」）              ⇒ 缺一段 ⇒ 抛
 * ④ 按逻辑分模糊化（L36–L37）                       ⇒ 每句 f = 1 − logicScore
 * ⑤ 按句子入库（L37–L38）                           ⇒ 逐句 ingestSentence（判据③ sleptSince 开新云）
 *                                                    ⇒ **恰一朵**梦境云（L43 与情景云等价，不新增存储）
 * ```
 *
 * 只读输入：`store` 不动；返回新 `Store`。不读时钟、不调模型、不落盘（落盘归调用方／`turn-write`）。
 */
export async function dreamPass(request: DreamPassRequest): Promise<DreamPassResult> {
  if (typeof request !== 'object' || request === null) fail('做梦入参不是对象');
  assertStore(request.store);
  if (typeof request.clue !== 'string' || request.clue.trim() === '') fail('做梦.clue（判据文本）须为非空串');
  if (!isUnit(request.arousal)) fail(`做梦.arousal 须在 [0,1]（recall 必填，无默认值）：${JSON.stringify(request.arousal)}`);
  if (typeof request.writeDream !== 'function') fail('做梦.writeDream 未注入（表达层缺席 ⇒ 不许造默认散文）');
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) fail(`做梦.now 须为有限数：${JSON.stringify(request.now)}`);
  if (request.sleptSince !== undefined && typeof request.sleptSince !== 'boolean') {
    fail(`做梦.sleptSince 须为布尔（断景事实）：${JSON.stringify(request.sleptSince)}`);
  }
  const verdict = dreamVerdictOf(request.verdict);

  // ① 判据为点 ⇒ 广泛联想（只读；判据唯一份在 recall.ts，本件不重实现）
  const recalled: RecallResult = recall(request.store, {
    clue: request.clue,
    arousal: request.arousal,
    readability: request.readability,
  });
  const material: DreamMaterial = Object.freeze({ clue: request.clue, items: Object.freeze([...recalled.items]) });

  // ② 全量交表达层（散文按句子交回）
  const written = await request.writeDream(material);
  if (!Array.isArray(written) || written.length === 0) {
    fail(`表达层交回的梦句子须为非空数组（一次梦至少一句，L37「按句子入库」）：${JSON.stringify(written)}`);
  }
  const sentences: string[] = [];
  for (const sentence of written) {
    if (typeof sentence !== 'string' || sentence.trim() === '') fail(`梦句子须为非空串：${JSON.stringify(sentence)}`);
    sentences.push(sentence);
  }

  // ③ 用尽内容：材料里每一段都要在落库句子里出现（缺一段 ⇒ 抛，不静默）
  const unused = unusedItems(sentences, material.items);
  if (unused.length > 0) {
    fail(
      `梦没有用尽材料（L32「必须用尽全部内容」）：以下 ${String(unused.length)} 段在落库句子里一段都没出现 ⇒ ` +
        unused.map((item) => JSON.stringify(item)).join('｜'),
    );
  }

  // ④⑤ 逐句入库（模糊化只走既有 f 字段；判据③ 只让第一句吃「她睡过」）
  const sleptSince = request.sleptSince === undefined ? true : request.sleptSince;
  const before = request.store.scenes.length;
  let store = request.store;
  const ingests: IngestResult[] = [];
  for (let index = 0; index < sentences.length; index += 1) {
    const result = ingestSentence(store, {
      sentenceId: `${DREAM_SPEAKER}@${String(request.now)}#${String(index + 1)}`,
      text: sentences[index],
      t: request.now,
      speaker: DREAM_SPEAKER,
      // 梦里没有真实情境（谁在场／在哪儿／天光）：**不造标记**（空集）；标记本就不是断开判据（H31）。
      scopes: [],
      onlineResumed: false,
      dayBoundariesCrossed: 0,
      sleptSince: index === 0 ? sleptSince : false,
      f: verdict.f,
      sceneIdPrefix: DREAM_SCENE_PREFIX,
    });
    store = result.store;
    ingests.push(result);
  }

  // 判据①：一次梦**恰**一朵云，且所有梦句都落在**同一朵**云里
  const sceneId = ingests[0].sceneId;
  const strayed = ingests.filter((item) => item.sceneId !== sceneId);
  if (strayed.length > 0) {
    fail(
      `一次梦的句子分散到了多朵云（L37–L38 只生出一朵「梦境云」）：首句云 ${sceneId}，` +
        strayed.map((item) => `${item.detail.id}→${item.sceneId}`).join('｜'),
    );
  }
  const sceneCreatedCount = store.scenes.length - before;
  if (sceneCreatedCount !== 1) {
    fail(
      `一次梦必须**恰**新建 1 朵云（实为 ${String(sceneCreatedCount)} 朵；判据①）：` +
        `首句=${sceneId}；若为 0，多半是断景事实 sleptSince 被关掉（梦句并进了上一朵现实云）`,
    );
  }
  if (!sceneId.startsWith(`${DREAM_SCENE_PREFIX}:`)) {
    fail(`梦境云的 id 须以 \`${DREAM_SCENE_PREFIX}:\` 开头（可辨认，L43 同一张表）：${sceneId}`);
  }

  // E 通道（可选）：唤醒价值够高 ⇒ 抬一档（L42；算式在 awareness.ts，本件不复制）
  const wake = request.wake === undefined ? null : dreamWakeStep(verdict, request.wake);

  return Object.freeze({
    store,
    material,
    sentences: Object.freeze([...sentences]),
    ingests: Object.freeze([...ingests]),
    f: verdict.f,
    sceneId,
    sceneCreatedCount,
    sentenceCount: sentences.length,
    recallReading: Object.freeze({
      listedDetailCount: recalled.listedDetailCount,
      litPointCount: recalled.lit.length,
      candidateCount: recalled.candidateCount,
      windowSlots: recalled.windowSlots,
      hopsRun: recalled.hopsRun,
    }),
    wake,
  });
}
