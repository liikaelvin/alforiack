/**
 * core/subconscious/identity-memory.ts —— 〔H109·im〕**身份旧版成为一条记忆**（留痕写口）
 *
 * ## 口径（不在本件）
 * - 所有者裁定（本单简报，逐字）：「**关系／身份属记忆的一部分，独占一个条目**」。
 * - `team/spec-cognition.md:44`「对记忆侧**只暴露** `MemoryReadView{get,ids}`」＋§3「记忆管生死，认知管选用」
 *   ⇒ 认知层**拿不到**记忆写入口（`cognition-layers.ts:23-24` 自陈）；「旧版成为一条记忆」只能由**记忆侧**做。
 * - `team/spec-cognition-todo.md:53`：第 2 层「她认为自己是／怎么看待这段关系（可一念改）」⇒ 身份原文是**文本**，
 *   本件**不把它变成数值**（不摘要、不解析、不算分）。
 *
 * ## 本件做两件事
 * 1. `storeSupersededIdentity(request)`：把认知侧交回的旧版原文（`SupersededIdentity`）**逐字**写成
 *    心云库（`app/runtime/subconscious/state.json` 这一张记忆库）里的一条**细节**（`Detail`），来源＝
 *    `IDENTITY_ARCHIVE_SOURCE`；id ＝ `identity-superseded:<identityId>@<at>`（可复算）。
 * 2. `commitIdentityChange(request)`：**先**走既有第 2 层写口 `writeSubjectiveIdentity`（判据不复制第二份），
 *    有旧版（`superseded !== null`）⇒ 再调 `storeSupersededIdentity`；首次写新 id（`superseded === null`）
 *    ⇒ **不写记忆**（`archived === null`）。
 *
 * ## 硬约束
 * - **原文逐字**：入库 `text` ＝ `superseded.text`，不摘要、不改写、不切句（不借用 `spec-context-retrieval.md`
 *   §8.3「只收一句」——那是思考结论的判据，身份原文没有这条依据）。
 * - **一切数值由调用方给**：`at`／`forgetting.{weight,shock,consolidationLevel}`／`speaker`／`identityId`
 *   缺 ⇒ **抛并点名**（不拿 `0` 顶、不预置、不猜默认档）。本件**不自造**任何系数、比例、阈值。
 * - **入库路径不复制第二份判据**：成云／切意群走 `ingest.ts:ingestSentence`，可读度登记走
 *   `readability.ts:registerSenseGroup`，落盘走 `state-file.ts:writeSubconsciousStateAtomic`
 *   （写口由装配点注入，缺 ⇒ 抛；本件**不碰 `node:fs`**）。
 * - **不覆盖、不静默合并**：detail id 已存在 ⇒ 抛（同一 `identityId`＋同一 `at` 再写即此情形）。
 * - **只写心云细节**：不 import `adapters`／`cli` 目录的件，也不 import 装配层的 `core/main.ts`；不动 `WRITE_ACTIONS`。
 *
 * ## 为什么落在「心云细节」而不是 `app/runtime/memory.json`
 * `team/spec-memory.md:33` 的回忆是 **12 格**（`who`／`where`／`event`／`feeling`／`quote`／`weight`…）；
 * 身份旧版**没有**事件／地点／感受 ⇒ 塞进去会逼出造值（违 `team/eng-standards.md` 数据纪律）。
 * 心云细节的键集（`id`／`text`／`t`／`speaker`／`senseGroupIds`＋可选 `source`／`forgetting`）与之天然吻合；
 * 先例＝`core/subconscious/thinking-memory.ts`（H107）。**「记忆」指哪张库**仍属待裁（见报告 Q1）。
 *
 * ## 未决（如实申报，不越界补）
 * - **身份旧版是否该参与遗忘**：细节写入必须带 `forgetting`（`model.ts` 的既有形状）⇒ 归档条目**会**进入
 *   遗忘计算的输入域。判据③只保证「身份**值**不参与派生」，不保证「归档条目不参与遗忘」——后者无文档口径。
 * - **第 2 层是否自动留痕**：`spec-cognition.md:44` 是签名级只读 ⇒ 本件是**调用方**要调的写口，
 *   认知层零改动。要不要让产品链自动调它＝新增写入口，属 `adapters/**`（写域外）。
 */

import type { CognitionStatement, SupersededIdentity } from '../../types/cognition.js';
import { writeSubjectiveIdentity } from '../cognition/cognition-layers.js';
import type { CognitionState } from '../cognition/index.js';
import { ingestSentence } from './ingest.js';
import type { DetailForgettingFields } from './model.js';
import { registerSenseGroup, type ReadabilityLedger } from './readability.js';
import {
  makeSubconsciousState,
  readSubconsciousState,
  writeSubconsciousStateAtomic,
  type SubconsciousState,
} from './state-file.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

function assertFiniteNumber(value: unknown, where: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

/**
 * **已登记的唯一来源取值**：`identity-superseded`（身份旧版留痕）。
 *
 * 不写进 `model.ts`：`Detail.source` 只判「非空串」（`model.ts:291`），取值域未载
 * （`team/spec-cognition-todo.md:18`）⇒ 本件自带常量，共享件零改动。
 */
export const IDENTITY_ARCHIVE_SOURCE = 'identity-superseded';

/** 一条身份旧版的细节 id（`identity-superseded:<identityId>@<at>`；外部仪器可复算同值）。 */
export function identityArchiveDetailId(identityId: string, at: number): string {
  const id = assertText(identityId, '身份旧版.identityId');
  const when = assertFiniteNumber(at, '身份旧版.at');
  return `${IDENTITY_ARCHIVE_SOURCE}:${id}@${when}`;
}

/** 把一条旧版原文写进心云库的输入（**事实全部由调用方给**；本件不取时钟、不自判来源）。 */
export interface SupersededArchiveRequest {
  /** 心云状态文件（仪器写 `_tmp/**` 副本；产品态在 `app/runtime/subconscious/state.json`）。 */
  readonly stateFile: string;
  /** 被改写条目的 id（＝`superseded.id`；两者不一致 ⇒ 抛并点名）。 */
  readonly identityId: string;
  /** 认知侧交回的旧版原文（`cognition-layers.ts:writeSubjectiveIdentity` 的 `superseded`）。 */
  readonly superseded: SupersededIdentity;
  /** 说话人标签（谁说的；由调用方给，本件不造枚举）。 */
  readonly speaker: string;
  /** 这条细节的遗忘载荷（`weight`／`shock`／`consolidationLevel`，**由调用方注入**，缺 ⇒ 抛）。 */
  readonly forgetting: DetailForgettingFields;
  /** 情境标记（缺省＝空表＝**不声明**情境，不是「没有情境」的断言）。 */
  readonly scopes?: readonly string[];
}

/** 一次留痕写入的读数（**只报事实**，供核验方对账；不判好坏）。 */
export interface SupersededArchiveReading {
  /** 写进库的细节 id（可复算：`identityArchiveDetailId`）。 */
  readonly detailId: string;
  /** 来源格取值（＝`IDENTITY_ARCHIVE_SOURCE`）。 */
  readonly source: string;
  /** 写进库的正文（与 `superseded.text` 逐字相同）。 */
  readonly text: string;
  /** 旧版被覆盖的时刻（＝`superseded.at`，由调用方给）。 */
  readonly at: number;
  /** 写入前后库内细节条数（Δ 必须为 1；如实报出）。 */
  readonly detailCountBefore: number;
  readonly detailCountAfter: number;
  /** 这条细节落在哪朵云（`ingest.ts` 的判定结果；本件不重判）。 */
  readonly sceneId: string;
  /** 该细节切出的意群数（入库读数；本件不重算）。 */
  readonly senseGroupCount: number;
  /** 落进 `Detail.forgetting` 的载荷（原样回交，便于核对 weight 真写进了库）。 */
  readonly forgetting: DetailForgettingFields;
}

/** 一次「改身份」的输入（认知层状态 ＋ 新条目 ＋ 记忆落点与事实）。 */
export interface IdentityChangeRequest {
  /** 改前的认知层状态（纯函数：入参不动）。 */
  readonly state: CognitionState;
  /** 写入的新条目（判据走 `writeCognitionUnique` 既有闸门，本件不复制）。 */
  readonly entry: CognitionStatement;
  /** 改写发生的绝对时刻（由调用方给；本件不取时钟）。 */
  readonly at: number;
  /** 心云状态文件（旧版留痕的落点）。 */
  readonly stateFile: string;
  /** 说话人标签（由调用方给）。 */
  readonly speaker: string;
  /** 旧版留痕的遗忘载荷（由调用方注入）。 */
  readonly forgetting: DetailForgettingFields;
  /** 情境标记（缺省＝空表）。 */
  readonly scopes?: readonly string[];
}

/** 一次「改身份」的结果：新认知态 ＋（若有）旧版交接件 ＋（若已落痕）写入读数。 */
export interface IdentityChangeResult {
  /** 写入后的认知层状态（纯函数：入参不动）。 */
  readonly state: CognitionState;
  /** 被覆盖的旧版（首次写新 id ⇒ `null`）。 */
  readonly superseded: SupersededIdentity | null;
  /** 旧版在记忆侧的落痕读数（`superseded === null` ⇒ `null`，**不写记忆**）。 */
  readonly archived: SupersededArchiveReading | null;
}

/** 遗忘载荷：**缺 ⇒ 抛并点名**（不拿 0 顶、不预置巩固级别）。 */
function requireForgetting(value: unknown): DetailForgettingFields {
  if (value === undefined || value === null) {
    fail('缺注入：身份旧版.forgetting（weight／shock／consolidationLevel；本件不拿 0 顶、不预置）');
  }
  if (!isRecord(value)) fail(`身份旧版.forgetting 须为对象：${JSON.stringify(value)}`);
  const weight = assertFiniteNumber(value['weight'], '身份旧版.forgetting.weight');
  const shock = value['shock'];
  if (typeof shock !== 'boolean') fail(`身份旧版.forgetting.shock 须为布尔：${JSON.stringify(shock)}`);
  // 巩固级别的三值校验由 `model.ts:assertForgettingFieldsOf` 做（本件不复制第二份判据）；这里只堵「没给」。
  const level = value['consolidationLevel'];
  if (typeof level !== 'string' || level === '') {
    fail(`缺注入：身份旧版.forgetting.consolidationLevel（只有 普通／重要／核心；本件不预置档位）：${JSON.stringify(level)}`);
  }
  return Object.freeze({ weight, shock, consolidationLevel: level as DetailForgettingFields['consolidationLevel'] });
}

/** 情境标记：缺省＝空表；给了就必须是「非空串数组」（不静默丢项）。 */
function requireScopes(value: unknown): readonly string[] {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value)) fail(`身份旧版.scopes 须为字符串数组：${JSON.stringify(value)}`);
  return Object.freeze(value.map((mark, index) => assertText(mark, `身份旧版.scopes[${String(index)}]`)));
}

/**
 * **把一条身份旧版写进心云库**（判据①的落点：改一次身份 ⇒ 记忆多一条旧版）。
 *
 * 步骤：校验入参 → 读库 → id 冲突检查（不覆盖）→ `ingestSentence`（成云判据唯一份）
 * → 登记新意群的可读度记录 → **原子写**落盘。任一校验不过 ⇒ **抛**（不写半个字节）。
 */
export function storeSupersededIdentity(request: SupersededArchiveRequest): SupersededArchiveReading {
  if (!isRecord(request)) fail(`身份旧版入参须为对象：${JSON.stringify(request)}`);
  const stateFile = assertText(request.stateFile, '身份旧版.stateFile');
  const identityId = assertText(request.identityId, '身份旧版.identityId');
  if (!isRecord(request.superseded)) fail(`身份旧版.superseded 须为对象：${JSON.stringify(request.superseded)}`);
  const supersededId = assertText(request.superseded.id, '身份旧版.superseded.id');
  const text = assertText(request.superseded.text, '身份旧版.superseded.text');
  const at = assertFiniteNumber(request.superseded.at, '身份旧版.superseded.at');
  if (supersededId !== identityId) {
    fail(`身份旧版.identityId ${JSON.stringify(identityId)} 与 superseded.id ${JSON.stringify(supersededId)} 不一致（不改写、不猜哪一个是真）`);
  }
  const speaker = assertText(request.speaker, '身份旧版.speaker');
  const forgetting = requireForgetting(request.forgetting);
  const scopes = requireScopes(request.scopes);

  const current: SubconsciousState = readSubconsciousState(stateFile);
  const before = current.store;
  const detailId = identityArchiveDetailId(identityId, at);
  if (before.details.some((detail) => detail.id === detailId)) {
    fail(`身份旧版已入库（细节 id 已存在）：${JSON.stringify(detailId)}（不覆盖、不合并；同一 identityId＋同一 at 只留一条）`);
  }

  // 断情景的三条事实沿用 `turn-write.ts`／`thinking-memory.ts` 已申报的缺省（「不声明」＝false／0，不是「测出没有」）。
  const ingested = ingestSentence(before, {
    sentenceId: detailId,
    text,
    t: at,
    speaker,
    scopes,
    onlineResumed: false,
    dayBoundariesCrossed: 0,
    source: IDENTITY_ARCHIVE_SOURCE,
    forgetting,
  });

  // 可读度台账：只登记（`0/0` 起算），不代激活（与 H107 同一口径）。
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
    detailId,
    source: IDENTITY_ARCHIVE_SOURCE,
    text,
    at,
    detailCountBefore: before.details.length,
    detailCountAfter: ingested.store.details.length,
    sceneId: ingested.sceneId,
    senseGroupCount: ingested.senseGroups.length,
    forgetting,
  });
}

/**
 * **改一次身份**：认知层写入 ＋（有旧版时）记忆侧留痕。
 *
 * - 认知层判据**不复制第二份**：一律走 `writeSubjectiveIdentity`（objective／交集／belief 三条闸门原样生效）；
 * - `superseded === null`（首次写新 id）⇒ **不写记忆**、`archived === null`（判据①的负控制）；
 * - 记忆写失败 ⇒ **抛**（认知层状态不外泄：本件先算纯函数结果、再落盘，调用方拿不到半成品）；
 * - 本件**不自定**「改身份」的产品入口；`at`／`speaker`／`forgetting` 全由调用方给。
 */
export function commitIdentityChange(request: IdentityChangeRequest): IdentityChangeResult {
  if (!isRecord(request)) fail(`改身份入参须为对象：${JSON.stringify(request)}`);
  const at = assertFiniteNumber(request.at, '改身份.at');
  const stateFile = assertText(request.stateFile, '改身份.stateFile');
  const speaker = assertText(request.speaker, '改身份.speaker');
  const forgetting = requireForgetting(request.forgetting);
  const scopes = requireScopes(request.scopes);
  if (!isRecord(request.entry)) fail(`改身份.entry 须为对象：${JSON.stringify(request.entry)}`);

  const written = writeSubjectiveIdentity(request.state, request.entry, at);
  if (written.superseded === null) {
    return Object.freeze({ state: written.state, superseded: null, archived: null });
  }
  const archived = storeSupersededIdentity({
    stateFile,
    identityId: written.superseded.id,
    superseded: written.superseded,
    speaker,
    forgetting,
    scopes,
  });
  return Object.freeze({ state: written.state, superseded: written.superseded, archived });
}
