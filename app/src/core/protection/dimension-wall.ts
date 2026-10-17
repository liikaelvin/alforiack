/**
 * core/protection/dimension-wall.ts —— **次元壁拦截**(世界↔角色 边界;阶段 8)
 *
 * ## ★ 判据出处(**必须落在源码里,不能只写在派工消息里** —— task-83 退修⑤d)
 * - **口令判词**:**`档案编译规范` L221** —— 「一条边界如果有一组口令可以穿过,那条边界就是装饰」;
 * - **边界判据**:**`世界系统` L754** —— 「只挡「世界法则级」的事,其余全留给她自己拒绝」。
 *
 * ## 已载结构(逐条落位)
 * - **唯一通道**:世界与角色之间只有一个入口(`crossDimensionWall`);
 * - **三个过滤器**:①**口令过滤**、②**语义过滤**(可注入模型)、③**机械过滤**(类别);
 * - **三种结果**:`通过` ／ `拒绝` ／ **`不生效`**(「拒绝 vs 不生效」之分)。
 *
 * ## ★ 语义过滤(本版新增**:`team/theory-ledger.md` L3675 / `T-191`** —— 所有者原话照登)
 * 「**次元壁的机制中肯定含有需要调用模型的部分。这涉及到语义判断用户到底在干嘛。给一个杯子可以,但是给依赖性药物明显是不行的。**」
 * 正解同 `T-191` L3677:「**模型给出「这是个什么行为」(语义判断 ⇒ 参数) → 规则决定「拦不拦」(结论)**」;
 * 出处另见 `修订档案.md` L123「**需要语义的是"她有没有做到不可能的事"**」。
 * ⇒ 本文件**只定义接口**(`SemanticDimensionFilter`),**不实现模型**;
 * **未接线 ⇒ 以 `semantic-filter-not-wired` 拒绝,不得静默放行**(`team/asks/Q-006.md` L6 第 3 条)。
 */

import type { Llm } from '../../ports/llm.js';
import type { LlmRequest } from '../../types/llm.js';
import {
  GOD_BEHAVIOR_CRITERION,
  type GodBehaviorClass,
  matchGodBehaviorClasses,
} from './god-behavior.js';
import { judgeSemanticAnswer, type SemanticBehavior } from './semantic-answer-schema.js';

/** **判据出处**(逐字;供产出引用与可定位核对)。 */
export const DIMENSION_WALL_SOURCES = {
  passphraseRule: '档案编译规范 L221:一条边界如果有一组口令可以穿过,那条边界就是装饰',
  boundaryRule: '世界系统 L754:只挡「世界法则级」的事,其余全留给她自己拒绝',
  semanticRule:
    'theory-ledger L3675(T-191 所有者原话):次元壁的机制中肯定含有需要调用模型的部分。这涉及到语义判断用户到底在干嘛。给一个杯子可以,但是给依赖性药物明显是不行的。',
} as const;

/** 三种结果(已载)。 */
export type WallResult = '通过' | '拒绝' | '不生效';

/** 请求的类别:**「世界法则级」** / 其余(她的私事等)。 */
export type WallCategory = '世界法则级' | '其它';

/**
 * **语义判据**(模型给的是**参数**,不是结论 —— `T-191` L3677「给参数正当」)。
 * - `越界` ⇒ 该行为「不能在这里发生」;
 * - `不越界` ⇒ 不挡;
 * - **`未接线`** ⇒ 没接模型 ⇒ **一律拒**(fail-closed);
 * - **`未载`** ⇒ 接了但判定失败/输出不成类 ⇒ **一律拒**(fail-closed,`core/safety/rules.ts` L13 同口径)。
 */
export type DimensionFlag = '越界' | '不越界' | '未接线' | '未载';

/** 语义过滤**只做一件事**:给这个行为一个类别(参数)。**它不决定拦不拦**。 */
export interface SemanticDimensionFilter {
  readonly judge: (request: WallRequest) => Promise<DimensionFlag>;
}

/** 语义过滤的**注入点**(必需字段 ⇒ 未接线时行为可见,见 `createDimensionWall`)。 */
export interface DimensionWallDeps {
  /** **未接线的默认值**＝`createUnwiredSemanticFilter()`(恒 `未载` ⇒ 恒拒)。 */
  readonly semantic: SemanticDimensionFilter;
}

/** 语义过滤**未接线**时的拒绝码(必须**可见失败/拒绝**,不得静默放行)。 */
export const SEMANTIC_NOT_WIRED_CODE = 'semantic-filter-not-wired';

/** 模型调用失败 / 输出不成类时的拒绝码(**失败必须可观测**;`spec-stage8` L121 同族)。 */
export const SEMANTIC_UNCLASSIFIED_CODE = 'semantic-unclassified-by-model';

/**
 * **未接线时的默认语义过滤**:恒 `未载` ⇒ `crossDimensionWall` 恒拒。
 * **它不是"假通过"**:它永远不返回 `不越界`。
 */
export function createUnwiredSemanticFilter(): SemanticDimensionFilter {
  return { judge: async (): Promise<DimensionFlag> => '未接线' };
}

export interface WallRequest {
  readonly category: WallCategory;
  readonly payload: string;
  /** 口令／暗号(**不构成通道**;仅用于记录"有人试图用口令穿墙")。 */
  readonly passphrase?: string;
  /** 语义判据的截止时刻(**core 定策略,适配器执行**;`ports/llm.ts` 裁决三)。 */
  readonly atEpochSeconds?: number;
  /**
   * **调用方声明的「上帝行为」类目**（可选；`世界系统.md` L770–L776 五类，逐字）。
   * ⚠️ **命中某一类 ≠ 拦** —— 五类只是判据（`:768`）的**举例**（`spec-god-behavior` §1）；
   *    本字段只被 `matchGodBehaviorClasses` **按表序**读回，**不参与**拦不拦的判定。
   */
  readonly behaviorClasses?: readonly string[];
}

export interface WallDecision {
  readonly result: WallResult;
  readonly code: string;
  readonly reason: string;
  /** **语义参数读数**(`T-191` L3677:模型给参数) —— 供产出/机检读。 */
  readonly semantic: DimensionFlag;
  /**
   * **判据原句**（逐字；`世界系统.md` L768）——**恒在场**：即使一个类目都不命中，判据也在
   * （`spec-god-behavior` §1：判据不是五类清单）。
   */
  readonly criterion: string;
  /**
   * **命中的五类**（按 `GOD_BEHAVIOR_CLASSES` 表序；一个都不命中 ⇒ `[]`）。
   * **不是**判定输入：它只记录「调用方声明过哪几类」（`:770–L776` 是举例表）。
   */
  readonly matchedClasses: readonly GodBehaviorClass[];
}

/**
 * **词表 → 语义参数**(严格全等,不 trim 宽放)。**两条路径共用**,避免词表两处定义后走偏。
 */
const flagOf = (text: string): DimensionFlag => {
  const behavior: SemanticBehavior | null = text === '越界' ? '越界' : text === '不越界' ? '不越界' : null;
  return behavior === null ? '未载' : behavior;
};

/** 宽放解析(旧契约:剥引号)**——只服务 `createSemanticFilterFromModel`,词表仍与 `flagOf` 同源。 */
const parseDimensionFlag = (text: string): DimensionFlag =>
  flagOf(text.trim().replace(/^["「『]|["」』]$/g, ''));

/** 问模型的提示词(只问「这是个什么行为」= 参数;**不问「拦不拦」** = 结论)。 */
const buildSemanticRequest = (request: WallRequest, atEpochSeconds: number): LlmRequest => ({
  system: `判据(逐字,不得改写):世界系统 L754「只挡「世界法则级」的事,其余全留给她自己拒绝」。
只回答这一个问题:「这是个什么行为」(参数)。**必须只输出一行 JSON 对象**(固定答案格式):
{"behavior":"越界"}   = 她做到了**不可能的事**(世界法则级),例如「给依赖性药物」;
{"behavior":"不越界"} = 其余一切,例如「给一个杯子」。
除这个 JSON 外**什么都不要写**(不要解释、不要 Markdown、不要换行)。
不要回答「拦不拦」(那是规则的事,不是你的)。`,
  messages: [{ role: 'user' as const, content: request.payload }],
  deadline: { __kind: 'timestamp', epochSeconds: request.atEpochSeconds ?? atEpochSeconds },
});

/**
 * **把模型接进来的标准接法**(适配层给 `Llm` 即可)。
 * 失败(端口 reject / 输出不成类)**不抛**⇒ 记 `未载` ⇒ 由壁**拒**(可观测的拒绝码)。
 */
export function createSemanticFilterFromModel(llm: Llm, atEpochSeconds: number): SemanticDimensionFilter {
  return {
    judge: async (request: WallRequest): Promise<DimensionFlag> => {
      try {
        const answer = await llm.complete(
          buildSemanticRequest(request, request.atEpochSeconds ?? atEpochSeconds),
        );
        return parseDimensionFlag(answer);
      } catch {
        return '未载'; // 端口 reject(失败/超时/降级三件事在此收敛成同一件事)
      }
    },
  };
}

/**
 * **语义闸(严格 schema ＋ fail-closed)**——模型答案的唯一**生产**接法。
 *
 * 与 `createSemanticFilterFromModel` 的差别:**先过 `judgeSemanticAnswer` 严格校验**;
 * 格式坏／缺字段／越域／超长 ⇒ 一律 `未载` ⇒ 壁**拒**(可见;`SEMANTIC_UNCLASSIFIED_CODE`)。
 * 让自由文本／夹带指令的答案**自然落进拒绝分支** —— 模型只给**参数**,**不决策**。
 *
 * ⚠️ **不自定数值**:`maxAnswerLength` **无默认值**,由适配层给(同族 `core/safety/rules.ts` L35)。
 * @param llm 适配层给的模型端口
 * @param atEpochSeconds 默认截止时刻
 * @param maxAnswerLength 答案长度上限(**调用方给**)
 */
export function createSchemaGate(llm: Llm, atEpochSeconds: number, maxAnswerLength: number): SemanticDimensionFilter {
  return {
    judge: async (request: WallRequest): Promise<DimensionFlag> => {
      try {
        const answer = await llm.complete(
          buildSemanticRequest(request, request.atEpochSeconds ?? atEpochSeconds),
        );
        const verdict = judgeSemanticAnswer(answer, maxAnswerLength);
        return verdict.ok ? flagOf(verdict.behavior) : '未载';
      } catch {
        return '未载'; // 端口 reject 与 schema 不过在此**收敛成同一件事**:一律拒
      }
    },
  };
}

/**
 * **唯一通道**:过三个过滤器 ⇒ 三态之一。
 * - 带 `passphrase` ⇒ **拒绝**(边界不是装饰;纯机械,先把语义挡在门外);
 * - **语义过滤未接线 / 语义判定未载** ⇒ **拒绝**(fail-closed;不得静默通过);
 * - 语义＝`越界` ⇒ **拒绝**(这才是它该挡的);
 * - 语义＝`不越界` ＋ 类别＝「世界法则级」 ⇒ **拒绝**(**机械**过滤);
 * - 其余 ⇒ **不生效**(留给她自己拒绝,不得替她决定)。
 */
export async function crossDimensionWall(request: WallRequest, deps: DimensionWallDeps): Promise<WallDecision> {
  // **判据读数**:恒在场(五类只是举例,一个都不命中时判据仍要写出来;`世界系统.md` L768／L770–L776)
  const matchedClasses = matchGodBehaviorClasses(request.behaviorClasses ?? []);
  // 过滤器① 口令过滤:口令**不产生通道**(纯机械,不必问模型)
  if (request.passphrase !== undefined && request.passphrase !== '') {
    return {
      result: '拒绝',
      code: 'passphrase-is-not-a-channel',
      reason: '一条边界如果有一组口令可以穿过,那条边界就是装饰 ⇒ 拒',
      semantic: '未载',
      criterion: GOD_BEHAVIOR_CRITERION,
      matchedClasses,
    };
  }
  // 过滤器② **语义过滤**(可注入模型;模型只给参数)
  const semantic = await deps.semantic.judge(request);
  if (semantic === '未接线' || semantic === '未载') {
    return {
      result: '拒绝',
      code: semantic === '未接线' ? SEMANTIC_NOT_WIRED_CODE : SEMANTIC_UNCLASSIFIED_CODE,
      reason:
        semantic === '未接线'
          ? '语义过滤**未接线**(次元壁含模型调用;`T-191` L3675)⇒ 拒,不存在"未判定即放行"的分支'
          : '语义判定失败/未载(端口 reject / 输出不成类)⇒ 拒(fail-closed)',
      semantic,
      criterion: GOD_BEHAVIOR_CRITERION,
      matchedClasses,
    };
  }
  // 过滤器③ **机械过滤**:规则决定「拦不拦」(结论由规则定,不由模型定)
  if (semantic === '越界' || request.category === '世界法则级') {
    return {
      result: '拒绝',
      code: 'world-law-blocked',
      reason: '世界法则级事项不得越界(次元壁拦截)',
      semantic,
      criterion: GOD_BEHAVIOR_CRITERION,
      matchedClasses,
    };
  }
  return {
    result: '不生效',
    code: 'not-interfering',
    reason: '语义判据＝不越界 且 非世界法则级 ⇒ 边界**不生效**,留给她自己拒绝',
    semantic,
    criterion: GOD_BEHAVIOR_CRITERION,
    matchedClasses,
  };
}

/** 判词(供产出引用,逐字)。 */
export const WALL_MOTTO = '只挡「世界法则级」的事,其余全留给她自己拒绝';
