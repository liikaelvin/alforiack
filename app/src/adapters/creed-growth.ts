/**
 * adapters/creed-growth.ts —— 〔H319〕**成长评价的装载口与一次跑（模型口注入，唯一读文件的地方）**
 *
 * ## 为什么在这里
 * `core/memory/creed-growth.ts` 是纯函数（零 I/O）：提示词正文、六个维名、±上限、预算全部由调用方注入。
 * 本件就是那个调用方的取料口 ＋ 一条最小组合：
 * ```
 * loadCreedConfig()              读 app/data/creed.json       ⇒ 维集／±上限／预算／降级判据
 * loadCreedPrompt('growth', cfg) 读 prompts/creed-growth.v1.md ⇒ 正文 ＋ sha256
 * growCreedOnAscension(request)  评价一次 ⇒ 给出 creed 的两格留档（affectionPush／growthWhy）
 * ```
 *
 * ## 口径（写清，免得与调度链打架）
 * - 成长评价**不在** `closeDaypartAndPersist` 的链尾：那条链尾按派单 ③ 只跑纯函数 `promoteCore`／`demoteCore`
 *   （「读内存库，无新调用」）。成长是**一次模型调用**，落在「升核心那一刻」的调用方手里（本件）。
 * - **本件不应用、也不算底色**：感情底色由 `recomputeAffection(base, core, creeds)` 现算（基座 ＋ 当前核心集里
 *   有效信念的 push 之和）。所以这里没有「应用一次」的动作，也不写任何「已应用」标记——
 *   信念掉出核心集，它的推动就自动没了，没有可退回的状态。
 * - 感情基座与区间归调用方（断面 `character.affectionBase`／`parameters.json` 的 range），本件不按 0 顶、不自选默认值。
 */

import { loadCreedConfig, loadCreedPrompt, type CreedConfig } from './creed-config.js';
import {
  evaluateGrowth,
  type GrowthAskModel,
  type GrowthFact,
  type GrowthPegHistory,
  type GrowthReading,
} from '../core/memory/creed-growth.js';

/** `growCreedOnAscension` 的入参：一次升核心 ＋ 一次评价（只留档，不改底色）。 */
export interface GrowCreedRequest {
  /** 模型口（网络与密钥在调用方；本件只拼提示词、解析、校验）。 */
  readonly askModel: GrowthAskModel;
  /** 刚升为核心的那条信念（至少 `{id, claim}`）。 */
  readonly creed: { readonly id: string; readonly claim: string };
  /** 该桩的问句（桩表 `topic`）。 */
  readonly pegQuestion: string;
  /** 桩 id（写进提示词，便于对账）。 */
  readonly peg: string;
  /** 支撑这句断言的事实摘要（3–5 条；有 `entryId` 就一起拼进提示词）。 */
  readonly facts: readonly GrowthFact[];
  /** 该桩的历史（落选的猜想＋被改写的旧断言）；给了就让「从不信到信」参与评价。 */
  readonly pegHistory?: GrowthPegHistory;
  /** 参数件路径（缺省 `app/data/creed.json`）。 */
  readonly configFile?: string;
}

/** `growCreedOnAscension` 的读数：评价读数 ＋ 要落库的两格 ＋ 提示词指纹。 */
export interface GrowCreedReading {
  readonly evaluation: GrowthReading;
  /** 落库用：`affectionPush`（这次读数）＋ `growthWhy`（一句话）。底色不在这里改。 */
  readonly creedFields: {
    readonly id: string;
    readonly affectionPush: Readonly<Record<string, number>>;
    readonly growthWhy: string;
  };
  readonly prompt: { readonly path: string; readonly sha256: string; readonly chars: number };
  readonly params: { readonly dims: readonly string[]; readonly pushMaxAbs: number; readonly minFacts: number; readonly maxFacts: number };
  readonly model: string;
}

/**
 * **升核心那一刻跑一次成长评价**（组合：读参数件／提示词 → evaluateGrowth → 给出 creed 的两格留档）。
 *
 * @throws 参数件缺项／提示词读不到／事实条数越界／回复两次都过不了校验
 */
export async function growCreedOnAscension(request: GrowCreedRequest): Promise<GrowCreedReading> {
  if (request === null || typeof request !== 'object') {
    throw new Error(`[creed-growth] growCreedOnAscension 入参须为对象：${JSON.stringify(request)}`);
  }
  const config: CreedConfig = loadCreedConfig(request.configFile);
  const prompt = loadCreedPrompt('growth', config);
  const evaluation = await evaluateGrowth({
    askModel: request.askModel,
    promptBody: prompt.body,
    claim: request.creed.claim,
    peg: request.peg,
    pegQuestion: request.pegQuestion,
    facts: request.facts,
    ...(request.pegHistory === undefined ? {} : { pegHistory: request.pegHistory }),
    params: config.growth,
  });
  return Object.freeze({
    evaluation,
    creedFields: Object.freeze({
      id: request.creed.id,
      affectionPush: evaluation.push,
      growthWhy: evaluation.why,
    }),
    prompt: Object.freeze({ path: prompt.path, sha256: prompt.sha256, chars: prompt.chars }),
    params: Object.freeze({
      dims: config.growth.dims,
      pushMaxAbs: config.growth.pushMaxAbs,
      minFacts: config.growth.minFacts,
      maxFacts: config.growth.maxFacts,
    }),
    model: config.cost.model,
  });
}
