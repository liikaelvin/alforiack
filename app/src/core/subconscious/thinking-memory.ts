/**
 * core/subconscious/thinking-memory.ts —— 〔H107·tm〕**思考结论入记忆**（`source=thinking`，降权）
 *
 * ## 口径（逐字摘自团队件，不新造）
 * - `team/spec-context-retrieval.md` **§8.3**（L86–93）：
 *   > 「记忆只收思考的结论，不收推理过程」
 *   > 「模型的思考**对外界来说已经是摘要**，所以记忆里也只存**结论那一句**；**推理过程不留**；
 *   >  收进记忆时**降权**（没有情绪冲击、不是被绑定的事，重要度天然低）；
 *   >  一条链：**思考 → 一句结论 → 进记忆（来源＝thinking）→ 被反复想起 → 升成认知**」
 * - `team/spec-cognition-todo.md` L46–55（认知层四层形状）只作**背景**：本件不碰认知层。
 *
 * ## 本件做三件事（派单三条；不做第四件）
 * 1. **格**：来源落在 `model.ts` 的 `Detail.source`（**可选**键，旧库无此键仍读得进；值 `DETAIL_SOURCE_THINKING`）。
 * 2. **入口**：`storeThinkingConclusion(request)` —— 周期结束时把那**一句结论**作为一条细节写进心云库。
 *    成云／切意群一律交 `ingest.ts:ingestSentence`（**判据不复制第二份**）；落盘只走
 *    `state-file.ts:writeSubconsciousStateAtomic`（写口必须由装配点注入；缺 ⇒ 抛并点名，本件不碰 `node:fs`）。
 * 3. **只收结论**：正文含换行、或含第二句 ⇒ **拒并点名**（见 `assertSingleConclusion`）。
 *
 * ## 降权怎么落地（**不自造系数、不自造比例**）
 * 全仓关于「降权」只有 §8.3 一句**定性**（`spec-context-retrieval.md:92`），**没有系数、没有区间**。
 * 故本件只落一条**可复算的比较式**，两个数都用既有唯一实现 `core/memory/weight.ts:weightOf`
 * （`0.30 + 0.50·arousal + 0.40·shock`，钳 `[0,1]`；系数是文档原数，本件一个数都不新增）：
 * - 思考条目 weight ＝ `weightOf(request.thinkingArousal, request.thinkingShock)`；
 * - 同周期用户原话 weight ＝ `weightOf(request.userArousal, request.userShock)`；
 * - **`thinkingWeight ≥ userWeight` ⇒ 拒并点名**（两个读数都写进报错文本）。
 * - 两个 arousal／两个 shock 一律**由调用方给**（本件不拿 0 顶：`0` 是一个真实取值，不是「没说」）。
 *   派单判据③的读数因此可被外部仪器复算（例：零情绪端点 `weightOf(0,false)=0.30`）。
 *
 * ## 未决（如实申报，不越界补）
 * - **「一句结论」没有生产者**：`ports/llm.ts:33-62` 的 `Llm.complete(request): Promise<string>` 只回文本，
 *   **没有推理／结论通道**；心云唯一的回合末写入口 `turn-write.ts:wireTurnEnd` 在产品链上不被调用
 *   （该件自陈 L44–49）。⇒ 本件只交**写入口**；「谁在出话后把一句结论交给它」＝ 产品接线，
 *   属 `adapters/**`（本单写域之外）⇒ **待裁**（见报告）。
 * - **降权比例**：只有定性一句，本件取「严格小于」比较式；若要固定比例／区间，须所有者给数（**待裁**）。
 * - **来源取值域**：`spec-cognition-todo.md:18` 明写「来源有哪几种……未获确认」⇒ 本件只登记 `thinking` 一个值，
 *   `Detail.source` 只判非空串，不封闭枚举（**待裁**）。
 * - **可读度台账**：新意群只 `registerSenseGroup`（`0/0` 起算，与 W2 同一口径），**不代激活**
 *   （一条思考结论没有「被打进材料」这一事实；`act=0 ⇒ 可读度 0` 是公式既定结果，本件不改它）。
 */

import { weightOf } from '../memory/weight.js';
import { requireConsolidationLevel } from '../memory/consolidation-level.js';
import type { ConsolidationLevel } from './detail-forgetting-payload.js';
import { ingestSentence } from './ingest.js';
import { DETAIL_SOURCE_THINKING, type DetailForgettingFields, type Store } from './model.js';
import { registerSenseGroup, type ReadabilityLedger } from './readability.js';
import {
  makeSubconsciousState,
  readSubconsciousState,
  writeSubconsciousStateAtomic,
  type SubconsciousState,
} from './state-file.js';
// 〔H107·tm〕说话人标签**借用唯一出处**（`turn-write.ts:WIRE_SPEAKER_HER`＝`'她'`），不另立第二个字面量。
import { WIRE_SPEAKER_HER } from './turn-write.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底、不猜默认值）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 本件写入的细节**来源**取值（唯一出处仍是 `model.ts:DETAIL_SOURCE_THINKING`，本件只转出）。 */
export const THINKING_MEMORY_SOURCE = DETAIL_SOURCE_THINKING;

/** 思考结论的**说话人**标签（她自己的念头；出处同 `turn-write.ts` 的「她的话」）。 */
export const THINKING_MEMORY_SPEAKER = WIRE_SPEAKER_HER;

/**
 * 一轮结束时收一句结论的输入（**事实全部由调用方给**；本件不取时钟、不自判周期）。
 * `cycle`／`turn`／`at` 三格沿用 `core/cycle-context.ts` 的周期身份口径（同名字段）。
 */
export interface ThinkingConclusionRequest {
  /** 心云状态文件（仪器写 `_tmp/**` 副本；产品态在 `app/runtime/subconscious/state.json`）。 */
  readonly stateFile: string;
  /** 周期身份（`cycle-context.ts` 的周期 id；本件用它派生细节 id，同一周期只收一条）。 */
  readonly cycle: string;
  /** 周期内的回合身份（`cycle-context.ts` 同名口径；只作读数，不参与判据）。 */
  readonly turn: string;
  /** 周期结束的时刻（绝对秒；调用方统一单位）。 */
  readonly at: number;
  /** 一句结论（正文；**逐字入库**，不摘要、不改写）。 */
  readonly conclusion: string;
  /** 这条思考的**唤起度**（0–1；由调用方给，本件不拿 0 顶）。 */
  readonly thinkingArousal: number;
  /** 这条思考是否**冲击**（§8.3「没有情绪冲击」是定性；布尔事实由调用方给，本件不代拟）。 */
  readonly thinkingShock: boolean;
  /** 这条细节的**巩固级别**（三值口径在 `core/memory/consolidation-level.ts`；必给，无默认）。 */
  readonly consolidationLevel: ConsolidationLevel;
  /** 同周期用户原话的**唤起度**（0–1；降权比较式的另一侧）。 */
  readonly userArousal: number;
  /** 同周期用户原话是否冲击（同上，由调用方给）。 */
  readonly userShock: boolean;
  /**
   * 情境标记（谁在场／在哪／做什么／天光；`ingest.ts:IngestRequest.scopes`）。
   * 缺省＝空表（**不声明情境**，不是「没有情境」的断言）；思考结论目前没有标记来源。
   */
  readonly scopes?: readonly string[];
}

/** 一次写入的读数（**只报事实**，供核验方对账；不判好坏）。 */
export interface ThinkingMemoryReading {
  readonly stateFile: string;
  readonly cycle: string;
  readonly turn: string;
  readonly at: number;
  /** 写进库的**细节 id**（＝`thinking:<cycle>`；同周期重复写 ⇒ 抛）。 */
  readonly detailId: string;
  /** 写进库的**正文**（与入参 `conclusion` 逐字相同）。 */
  readonly text: string;
  /** 来源格取值（＝`thinking`）。 */
  readonly source: string;
  readonly speaker: string;
  /** 这条细节落在哪朵云（`ingest.ts` 的判定结果；本件不重判）。 */
  readonly sceneId: string;
  readonly sceneCreated: boolean;
  /** 归属判定规则名（`ingest.ts:SceneDecisionRule` 原样回交）。 */
  readonly sceneRule: string;
  /** 该细节切出的意群数（入库读数；本件不重算）。 */
  readonly senseGroupCount: number;
  /** 写入前后库内细节条数（Δ 必须为 1；由本件如实报出）。 */
  readonly detailCountBefore: number;
  readonly detailCountAfter: number;
  /** 降权比较式的两个读数（都可被外部用 `weightOf` 逐字复算）。 */
  readonly thinkingWeight: number;
  readonly userWeight: number;
  /** 思考条目与用户条目的差（`userWeight - thinkingWeight`；必为正——负数/零在写入前就被拒）。 */
  readonly weightDrop: number;
  /** 落进 `Detail.forgetting` 的载荷（原样回交，便于核对 weight 真写进了库）。 */
  readonly forgetting: DetailForgettingFields;
  /** 本笔是否有「降权」依据的申报（本件不自证结论，只说明比较式的出处）。 */
  readonly weightBasis: string;
}

/** 句子结束符（用来判「一句」；出现位置不是末字符 ⇒ 不止一句）。 */
const SENTENCE_TERMINATORS: readonly string[] = ['。', '！', '？', '；', '!', '?', ';', '…'];

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function assertFiniteNumber(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

/**
 * **只收一句**（`spec-context-retrieval.md:90-92`：结论只存那一句，推理过程不留）。
 *
 * 判据（结构判据，不改写正文）：
 * - 空串／全空白 ⇒ 拒（不写空条目占位）；
 * - 含换行（`\n`／`\r`）⇒ 拒（多行＝推理过程或一段话，不是「一句结论」）；
 * - 句子结束符出现在**非末字符**位置 ⇒ 拒（第二句）。
 *
 * 通过 ⇒ **原样返回**（一个字符都不动；不截断、不补句号）。
 */
export function assertSingleConclusion(text: string): string {
  assertText(text, '思考结论.conclusion');
  if (text.trim().length === 0) fail(`思考结论.conclusion 不得为全空白（不写空条目占位）：${JSON.stringify(text)}`);
  if (/[\n\r]/.test(text)) {
    fail(`思考结论.conclusion 不得含换行（§8.3 只收结论那一句，推理过程不入库）：${JSON.stringify(text)}`);
  }
  const head = text.slice(0, -1);
  const offending = SENTENCE_TERMINATORS.find((mark) => head.includes(mark));
  if (offending !== undefined) {
    fail(`思考结论.conclusion 只许一句（在非末字符处出现句子结束符 ${JSON.stringify(offending)}）：${JSON.stringify(text)}`);
  }
  return text;
}

/** 一条思考结论的细节 id（`thinking:<cycle>`；同一周期只收一条，重复写 ⇒ 抛，不静默覆盖）。 */
export function thinkingDetailIdOf(cycle: string): string {
  return `thinking:${cycle}`;
}

/**
 * **把一句思考结论写进心云库**（周期结束时调用）。
 *
 * 步骤：校验入参 → 只收一句 → 降权比较（拒则抛）→ 读库 → 去重／id 冲突检查
 * → `ingestSentence`（成云判据仍是唯一份）→ 登记新意群的可读度记录 → **原子写**落盘。
 * 任一校验不过 ⇒ **抛**（不写半个字节）；写盘失败 ⇒ **抛**（`writeSubconsciousStateAtomic`，本件不吞）。
 */
export function storeThinkingConclusion(request: ThinkingConclusionRequest): ThinkingMemoryReading {
  if (typeof request !== 'object' || request === null) fail(`思考结论入参须为对象：${JSON.stringify(request)}`);
  const stateFile = assertText(request.stateFile, '思考结论.stateFile');
  const cycle = assertText(request.cycle, '思考结论.cycle');
  const turn = assertText(request.turn, '思考结论.turn');
  const at = assertFiniteNumber(request.at, '思考结论.at');
  const conclusion = assertSingleConclusion(request.conclusion);
  const thinkingArousal = assertFiniteNumber(request.thinkingArousal, '思考结论.thinkingArousal');
  if (typeof request.thinkingShock !== 'boolean') {
    fail(`思考结论.thinkingShock 须为布尔：${JSON.stringify(request.thinkingShock)}`);
  }
  const userArousal = assertFiniteNumber(request.userArousal, '思考结论.userArousal');
  if (typeof request.userShock !== 'boolean') {
    fail(`思考结论.userShock 须为布尔：${JSON.stringify(request.userShock)}`);
  }
  const level = request.consolidationLevel;
  // 非法值 ⇒ `requireConsolidationLevel` 自己抛（含「只有三值」原样理由）；这里只堵「没给」这一格。
  if (requireConsolidationLevel(level) === undefined) {
    fail(`思考结论.consolidationLevel 缺字段（只有 普通／重要／核心，资产 L216；不拿默认值顶上）：${JSON.stringify(level)}`);
  }
  const scopes: readonly string[] = request.scopes === undefined
    ? Object.freeze([])
    : Object.freeze(request.scopes.map((mark, index) => assertText(mark, `思考结论.scopes[${index}]`)));

  // ── 降权：两个数都由唯一实现 `weightOf` 现算（系数是文档原数，本件不新增任何常量）──────────
  const thinkingWeight = weightOf(thinkingArousal, request.thinkingShock);
  const userWeight = weightOf(userArousal, request.userShock);
  if (!(thinkingWeight < userWeight)) {
    fail(
      `思考结论.weight 未降权（思考 ${thinkingWeight} ≥ 同周期用户原话 ${userWeight}；`
        + `§8.3「收进记忆时降权」⇒ 拒写、不改判据；两个读数都来自 weight.ts:weightOf）`,
    );
  }
  const forgetting: DetailForgettingFields = Object.freeze({
    weight: thinkingWeight,
    shock: request.thinkingShock,
    consolidationLevel: level,
  });

  // ── 读库 → 去重／id 冲突（不静默覆盖、不静默去重）────────────────────────────────────
  const current: SubconsciousState = readSubconsciousState(stateFile);
  const before: Store = current.store;
  const detailId = thinkingDetailIdOf(cycle);
  if (before.details.some((detail) => detail.id === detailId)) {
    fail(`同一周期已收过一条思考结论（细节 id 已存在）：${JSON.stringify(detailId)}（不覆盖、不合并）`);
  }
  if (before.details.some((detail) => detail.source === DETAIL_SOURCE_THINKING
    && detail.text === conclusion && detail.t === at)) {
    fail(`同一条思考结论已入库（同正文同刻）：${JSON.stringify(conclusion)}（不重复写）`);
  }

  // ── 入库：成云／切意群判据唯一份在 `ingest.ts`（本件不重实现、不改它一行）──────────────
  // 断情景的三条事实沿用 `turn-write.ts` 已申报的缺省（「不声明」＝false／0，不是「测出没有」）。
  const ingested = ingestSentence(before, {
    sentenceId: detailId,
    text: conclusion,
    t: at,
    speaker: THINKING_MEMORY_SPEAKER,
    scopes,
    onlineResumed: false,
    dayBoundariesCrossed: 0,
    sleptSince: false,
    source: DETAIL_SOURCE_THINKING,
    forgetting,
  });

  // ── 可读度台账：只登记（`0/0` 起算），不代激活（见文件头「未决」最后一条）────────────────
  let readability: ReadabilityLedger = current.readability;
  for (const group of ingested.senseGroups) {
    readability = registerSenseGroup(readability, { sentenceId: group.sentenceId, start: group.start });
  }

  const next = makeSubconsciousState({
    schema: current.schema,
    store: ingested.store,
    readability,
    settledAt: current.settledAt,
  });
  writeSubconsciousStateAtomic(stateFile, next);

  return Object.freeze({
    stateFile,
    cycle,
    turn,
    at,
    detailId,
    text: conclusion,
    source: DETAIL_SOURCE_THINKING,
    speaker: THINKING_MEMORY_SPEAKER,
    sceneId: ingested.sceneId,
    sceneCreated: ingested.sceneCreated,
    sceneRule: ingested.decision.rule,
    senseGroupCount: ingested.senseGroups.length,
    detailCountBefore: before.details.length,
    detailCountAfter: ingested.store.details.length,
    thinkingWeight,
    userWeight,
    weightDrop: userWeight - thinkingWeight,
    forgetting,
    weightBasis: 'weight.ts:weightOf（0.30+0.50·arousal+0.40·shock；系数为文档原数）；降权＝严格小于同周期用户原话',
  });
}
