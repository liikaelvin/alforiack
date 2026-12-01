/**
 * adapters/creed-induction-wire.ts —— 〔R60〕**把信念链接进整理链之后**（唯一装配点）
 *
 * ## 病根（改前的事实）
 * 五个信念函数（`omen.ts:detectOmen`／`creed-recommend.ts:recommendClaim`／`creed-elect.ts:electClaim`／
 * `creed-store.ts:applyElection`／`creed-growth.ts:evaluateGrowth`）在**产品路径上外部调用全 0**（R47 审计）：
 * 实现全在、单件自检全绿，但没有任何调用顺序把它们串起来跑。R58 已把整理链（`closeDaypartAndPersist`）
 * 接到 `/turn` 的时段边界上——本件紧接着它，对**本轮整理出来的条目**跑征兆检测。
 *
 * ## 调用顺序（规格 `team/spec-creed-induction.md` §二，逐条照做；**下列判据与算式一行未改**）
 * ```
 * ① 征兆     对每个桩的全部段落跑 `detectOmen`（本时段整理出来的那些段落也在其中）
 *            无征兆 ⇒ 该桩到此为止（一次模型调用都不发）
 * ② 推荐     只读**征兆那一段**（`recommendClaim`；提不出就答没有 ⇒ status:'none'，不重试）
 * ③ 选举     该桩**全部历史条目**逐条投票（`electClaim`：支持／反对／无关 ＋ 普适性「规律／某一次的事」）
 * ④ 计票落库 `applyElection`：支持 > 反对 **且** 普适性＝规律 ⇒ 立住；否则记「一次猜想」
 * ⑤ 升核心   `promoteCore`：supports−counters ≥ 5 且 counters = 0 且 now−since ≥ 30 天
 * ⑥ 成长     对新进核心集、还没有 `affectionPush` 的那条**跑一次** `growCreedOnAscension`
 *            ⇒ 感情＝基座 ＋ Σ（核心里有效信念的 push）（`recomputeAffection`，纯函数、无「已应用」标记）
 * ```
 * 本件**只接触发点与调用顺序**：不新增判据、不改阈值、不改计票与升核心的算式；参数全部走既有装载口
 * （`adapters/creed-config.ts` 读 `app/data/omen.json`／`app/data/creed.json`）。
 *
 * ## 每次调用写一条读数
 * `app/runtime/readings/creed-induction.jsonl`：一行一步（征兆／推荐／选举／计票／升核心／成长／底色重算），
 * 供窗口看「这一轮信念链走到哪一步、票数与门槛是多少」。同一份读数同时作为本函数返回值交出。
 *
 * ## 不做什么
 * - 不降级、不撤信念（`demoteCore`／`creed-demote` 仍归整理链链尾 `maintainCore`，本件不重复跑）；
 * - 不写断面（`affectionBase` 是派生块，`B2` 起不落盘）：底色重算**只交读数 `affectionWrite`**（新基座＋来路＋沿革），
 *   〔R68〕真正把新基座写回断面的是入口（`adapters/ui-api.ts` 回合末，只对 `ascension`／`core-swap` 放行）；
 * - 不 catch 模型错误：推荐／选举／成长抛 ⇒ 该桩这一步记 `error` 读数并继续下一桩（整理链已经落完盘，
 *   不让一次模型失败把整轮 `/turn` 打断），**错误原文逐字留档**（不静默）。
 */

import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import {
  emptyCreedPool,
  applyElection,
  promoteCore,
  creedOf,
  type CreedPool,
  type CreedRecord,
} from '../core/memory/creed-store.js';
import { detectOmen, type OmenEntry, type OmenPushSet } from '../core/memory/omen.js';
import { recommendClaim } from '../core/memory/creed-recommend.js';
import { electClaim, type ElectFact } from '../core/memory/creed-elect.js';
import { rebaseAffection, rebaseAxes, recomputeAxes, type AxisRebaseReading, type AxisRecomputeReading, type RebaseReading, type RecomputeReading } from '../core/memory/creed-growth.js';
import { entryIdOf, emptyCore, setCore, setCreeds, type TopicStoreCore } from '../core/memory/topic-store.js';
import { loadTidyPegTable, rawRecordsOf, type TidyStore, type TidyPegNode } from '../core/memory/topic-agent.js';
import { buildFaceTable } from '../core/memory/creed-face.js';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { AFFECTION_DIMENSIONS } from '../core/numeric/affection-impact.js';
// 〔R62〕基线层的第一道闸：只有「初始化／升核／换核」可以改感情底色；抖动永远不许（`_tmp/r62/layers.md`）。
import { assertAxisWriteSource, assertBaseWriteSource } from '../core/numeric/base-layer.js';
import { claimFormOf, loadCreedConfig, loadCreedPrompt, loadOmenConfig, type CreedConfig } from './creed-config.js';
import { growCreedOnAscension } from './creed-growth.js';
import { readTopicStore, writeTopicStore, TOPIC_STORE_FILE } from './topic-store-file.js';

/** 读数落点（一行一步；追加写）。 */
export const CREED_INDUCTION_READINGS_FILE = 'app/runtime/readings/creed-induction.jsonl';

/** 模型口（三个阶段同签名，按 `stage` 分派；本件不新造客户端）。 */
export type CreedStageAskModel = (request: {
  readonly stage: 'recommend' | 'elect' | 'growth';
  readonly prompt: string;
  readonly promptVersion: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  readonly attempt: number;
}) => Promise<string> | string;

/** `runCreedInduction` 的入参。 */
export interface CreedInductionInput {
  /** 本轮时刻（epoch 毫秒；本件不读时钟）。 */
  readonly now: number;
  /** 模型口（推荐／选举／成长三阶段由它分派）。 */
  readonly askModel: CreedStageAskModel;
  /** 这一轮的推动量（征兆 ①／③ 的输入；缺 ⇒ 这两类征兆判不出来，读数点名）。 */
  readonly pushes?: OmenPushSet;
  /** 只看这些桩（缺省＝库里全部有经历的桩；按整理链给的「本时段动过的桩」传更省）。 */
  readonly pegIds?: readonly string[];
  readonly storeFile?: string;
  readonly configFile?: string;
  readonly omenFile?: string;
  readonly readingsFile?: string;
  /** 感情基座（断面 `character.affectionBase`；底色重算的输入。缺 ⇒ 不重算，读数点名）。 */
  readonly affectionBase?: Readonly<Record<string, number>>;
  /**
   * 〔R109〕13 轴的**初始值**（断面顶层 `initParams.axes`，逐根 −100…+100）。缺 ⇒ 不重算轴值，读数点名
   * （不按 0 顶、不拿 `classId` 现算一份）。
   */
  readonly initAxes?: Readonly<Record<string, number>>;
  /**
   * 〔R109〕13 轴的**当前值**（断面顶层 `initParams.axisValues`）。缺（R109 之前的断面）⇒ 从初始值按
   * **换核前的核心集**现算一份当基线（`init + Σ旧核`），不按 0 顶。
   */
  readonly axisValues?: Readonly<Record<string, number>>;
}

/** 一个桩上走一步的读数（每步一行）。 */
export interface CreedStepReading {
  readonly step: '征兆' | '推荐' | '选举' | '计票' | '升核心' | '成长' | '底色重算' | '轴重算';
  readonly peg: string | null;
  /** 这一步的结论（人话）。 */
  readonly result: string;
  /** 可复核的数（票数／门槛／天数／差值…）；没有数的步骤为空对象。 */
  readonly numbers: Readonly<Record<string, unknown>>;
}

/** `runCreedInduction` 的读数。 */
export interface CreedInductionReading {
  readonly called: boolean;
  /** 库文件是否被写过。 */
  readonly wrote: boolean;
  readonly steps: readonly CreedStepReading[];
  /** 这一轮立住的信念（id ＋ 断言 ＋ 票数）。 */
  readonly standing: readonly {
    readonly creedId: string;
    readonly peg: string;
    readonly claim: string;
    readonly supports: number;
    readonly counters: number;
    readonly generality: string;
  }[];
  /** 这一轮落选的猜测（id 无、断言有）。 */
  readonly guesses: readonly { readonly peg: string; readonly claim: string; readonly reason: string | null }[];
  /** 这一轮新进核心集的信念 id。 */
  readonly promotedNew: readonly string[];
  /** 成长评价：每条信念的 `affectionPush`（逐维）。 */
  readonly growth: readonly {
    readonly creedId: string;
    readonly push: Readonly<Record<string, number>>;
    readonly why: string;
    readonly attempts: number;
  }[];
  /** 底色重算读数（`base ＋ Σ push` 的落点；= `affectionWrite` 的同一份数，形状沿用 `RecomputeReading`）。 */
  readonly affectionRecompute: RecomputeReading | null;
  /** 底色重算前后的逐维差值（只有动的维）。 */
  readonly affectionDelta: Readonly<Record<string, number>>;
  /**
   * 〔R68〕**底色回写**：本次换核／升核算出的新基座 ＋ 来路（`ascension`／`core-swap`）。
   * `null` ＝ 这一轮核心集没变（或基座没给）⇒ **一格不写**（抖动那一轮走的就是这里）。
   * 写完盘的是**入口**（`adapters/ui-api.ts`）；本件只交读数，不写断面。
   */
  readonly affectionWrite: AffectionWriteBack | null;
  /**
   * 〔R109〕**13 轴重算读数**（`轴值 = 初始值 ＋ Σ 有效核心记忆在该轴的增量`；`null` ＝ 初始值没给／核心集空 ⇒
   * 这一轮不重算轴值，`steps` 里逐条点名原因）。
   */
  readonly axesRecompute: AxisRecomputeReading | null;
  /** 〔R109〕13 轴前后差值（只有动的轴；与 `axesRecompute` 同一份数）。 */
  readonly axesDelta: Readonly<Record<string, number>>;
  /**
   * 〔R109〕**轴值回写**：本次升核／换核算出的新轴值 ＋ 来路。
   * `null` ＝ 这一轮核心集没变（或轴初始值没给）⇒ **一格不写**（抖动那一轮走的就是这里）。
   */
  readonly axesWrite: AxisWriteBack | null;
  readonly readingsFile: string;
}

/** 〔R68〕一次「底色回写」的来路与读数（写盘归入口，本件只算、只交）。 */
export interface AffectionWriteBack {
  /** 来路：升核＝`ascension`；换核（`promotion.successions` 非空）＝`core-swap`。两者都在 `BASE_WRITE_SOURCES` 里。 */
  readonly source: 'ascension' | 'core-swap';
  /** 换核前的基座（逐维原值）。 */
  readonly before: Readonly<Record<string, number>>;
  /** 换核后的基座（＝`affection`）。 */
  readonly after: Readonly<Record<string, number>>;
  /** 换核前后的核心集 id（写进读数，便于「移除谁／加入谁」对账）。 */
  readonly coreBefore: readonly string[];
  readonly coreAfter: readonly string[];
  /** 换核重算的完整读数（removed／added／skipped／noop）。 */
  readonly rebase: RebaseReading;
  /** 沿革：本次被顶掉的旧核（复用 R61b 的 `promotion.successions`，**不另建第二份**）。 */
  readonly successions: readonly { readonly face: string; readonly oldId: string; readonly newId: string; readonly why: string }[];
}

/**
 * 〔R109〕一次「13 轴回写」的来路与读数（写盘归入口，本件只算、只交）。
 * 形状与 {@link AffectionWriteBack} 逐项对齐：同一套来路闸、同一套「移除旧核＋加入新核」。
 */
export interface AxisWriteBack {
  /** 来路：升核＝`ascension`；换核＝`core-swap`。两者都在 `BASE_WRITE_SOURCES` 里（与底色共用一张表）。 */
  readonly source: 'ascension' | 'core-swap';
  /** 改写前的 13 轴当前值。 */
  readonly before: Readonly<Record<string, number>>;
  /** 改写后的 13 轴当前值。 */
  readonly after: Readonly<Record<string, number>>;
  readonly coreBefore: readonly string[];
  readonly coreAfter: readonly string[];
  /** 换核重算的完整读数（removed／added／skipped／noop）。 */
  readonly rebase: AxisRebaseReading;
  readonly successions: readonly { readonly face: string; readonly oldId: string; readonly newId: string; readonly why: string }[];
}

function fail(message: string): never {
  throw new Error(`[creed-induction] ${message}`);
}
/** 追加一行读数（目录缺 ⇒ 建；写失败抛）。 */
function appendReading(reading: Record<string, unknown>, file: string): void {
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(reading)}\n`, 'utf8');
}

/** 库里的一个桩结点（没有 ⇒ `null`）。 */
function pegNodeOf(store: TidyStore, peg: string): TidyPegNode | null {
  return store.pegs.find((node) => node.peg === peg) ?? null;
}

/** 该桩下全部条目 → 选举的事实（`entryId` 用 `entryIdOf` 派生键，与核心集同一公式）。 */
export function factsOfPeg(store: TidyStore, peg: string): readonly ElectFact[] {
  const node = pegNodeOf(store, peg);
  if (node === null) return Object.freeze([] as ElectFact[]);
  return Object.freeze(node.entries.map((entry) => Object.freeze({
    entryId: entryIdOf(peg, entry),
    summary: entry.summary,
    at: entry.at,
  })));
}

/** 该桩下全部段落 → 征兆判定的段落（原句文本从 `store.rawRecords` 按 `segmentId` ＋ 句号取回）。 */
export function omenEntriesOfPeg(store: TidyStore, peg: string): readonly OmenEntry[] {
  const node = pegNodeOf(store, peg);
  if (node === null) return Object.freeze([] as OmenEntry[]);
  const raw = new Map<string, Map<number, string>>();
  for (const record of rawRecordsOf(store)) {
    raw.set(record.segmentId, new Map(record.sentences.map((sentence) => [sentence.idx, sentence.text])));
  }
  return Object.freeze(node.entries.map((entry) => {
    const texts = raw.get(entry.segmentId) ?? new Map<number, string>();
    const sentences = entry.sentences
      .filter((no) => texts.has(no))
      .map((no) => Object.freeze({ no, text: texts.get(no) as string }));
    return Object.freeze({ segmentId: entry.segmentId, summary: entry.summary, sentences: Object.freeze(sentences), at: entry.at });
  }));
}

/** 桩表里该桩的问句（缺 ⇒ 抛：推荐提示词要它、形式约束 ④ 也要它）。 */
function pegQuestionOf(peg: string): string {
  const table = loadTidyPegTable();
  const row = table.pegs.find((item) => item.id === peg);
  if (row === undefined) fail(`桩表（app/data/motifs.json）里没有这个桩：${JSON.stringify(peg)}`);
  if (typeof row.topic !== 'string' || row.topic === '') fail(`桩「${peg}」没有问句（topic）⇒ 不代拟`);
  return row.topic;
}

/** 底色重算用的逐维区间（`PARAM_RANGE_BANDS` 的感情行；缺行 ⇒ 不夹那一维）。 */
function affectionRanges(): Readonly<Record<string, readonly [number, number]>> {
  const out: Record<string, readonly [number, number]> = {};
  for (const dim of AFFECTION_DIMENSIONS) {
    const band = PARAM_RANGE_BANDS.find((row) => row.id === dim);
    if (band !== undefined) out[dim] = [band.low, band.high] as const;
  }
  return Object.freeze(out);
}

/** 在信念池里换掉一条（成长评价后要写 `affectionPush`／`growthWhy`；其余字段原样）。 */
function withGrowthFields(pool: CreedPool, fields: {
  readonly id: string;
  readonly affectionPush: Readonly<Record<string, number>>;
  readonly growthWhy: string;
}): CreedPool {
  const items = pool.items.map((creed) => (creed.id === fields.id
    ? Object.freeze({ ...creed, affectionPush: Object.freeze({ ...fields.affectionPush }), growthWhy: fields.growthWhy })
    : creed));
  return Object.freeze({ ...pool, items: Object.freeze(items) });
}

/** 一条 creed 的支持条目 → 成长评价要的事实摘要（只取该桩下能对上的）。 */
function growthFactsOf(store: TidyStore, creed: CreedRecord, peg: string): readonly { readonly entryId: string; readonly summary: string }[] {
  const facts = factsOfPeg(store, peg);
  const wanted = new Set([...creed.supports, ...creed.counters]);
  return Object.freeze(facts.filter((fact) => wanted.has(fact.entryId)).map((fact) => Object.freeze({ entryId: fact.entryId, summary: fact.summary })));
}

/**
 * **跑一次信念链**（征兆 → 推荐 → 选举 → 立住 → 升核心 → 成长）。
 *
 * @throws 读库／参数件／桩表坏 —— 抛（读都读不到就谈不上接线）
 * @returns 逐步骤读数 ＋ 立住／落选／升核心／成长／底色重算的结构化读数（同时已追加到读数文件）
 */
export async function runCreedInduction(input: CreedInductionInput): Promise<CreedInductionReading> {
  if (input === null || typeof input !== 'object') fail(`runCreedInduction 入参须为对象：${JSON.stringify(input)}`);
  if (typeof input.now !== 'number' || !Number.isFinite(input.now)) fail(`runCreedInduction.now 须为有限数：${JSON.stringify(input.now)}`);
  if (typeof input.askModel !== 'function') fail('缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）');
  const readingsFile = input.readingsFile ?? CREED_INDUCTION_READINGS_FILE;
  const storeFile = input.storeFile ?? TOPIC_STORE_FILE;
  const config: CreedConfig = loadCreedConfig(input.configFile);
  const omenConfig = loadOmenConfig(input.omenFile);
  const recommendPrompt = loadCreedPrompt('recommend', config);
  const electPrompt = loadCreedPrompt('elect', config);
  const pegTable = loadTidyPegTable();
  const faceTable = buildFaceTable(pegTable.faces);

  const read = readTopicStore(storeFile, pegTable);
  let store: TidyStore = read.store;
  const steps: CreedStepReading[] = [];
  const standing: CreedInductionReading['standing'][number][] = [];
  const guesses: CreedInductionReading['guesses'][number][] = [];
  const push = (step: CreedStepReading['step'], peg: string | null, result: string, numbers: Record<string, unknown> = {}): void => {
    const row = Object.freeze({ step, peg, result, numbers: Object.freeze(numbers) }) as CreedStepReading;
    steps.push(row);
    appendReading(Object.freeze({ at: input.now, step, peg, result, numbers }), readingsFile);
  };

  const candidates = input.pegIds === undefined
    ? store.pegs.map((node) => node.peg)
    : [...input.pegIds];
  let pool: CreedPool = (store as TidyStore & { readonly creeds?: CreedPool }).creeds ?? emptyCreedPool();
  let poolChanged = false;

  for (const peg of candidates) {
    const facts = factsOfPeg(store, peg);
    const omenEntries = omenEntriesOfPeg(store, peg);
    if (facts.length === 0 || omenEntries.length === 0) {
      push('征兆', peg, `该桩没有可判的段落（entries=0）⇒ 不判征兆`, { entries: 0 });
      continue;
    }
    // ① 征兆
    let omen: ReturnType<typeof detectOmen>;
    try {
      omen = detectOmen({
        peg,
        entries: omenEntries,
        pushes: input.pushes ?? { self: {} },
        config: omenConfig,
      });
    } catch (error) {
      push('征兆', peg, `征兆判定抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
      continue;
    }
    if (omen === null) {
      push('征兆', peg, `无征兆（三种都不命中）⇒ 不推荐、不选举`, { entries: omenEntries.length, kinds: '情绪冲击／表态／对方强情绪' });
      continue;
    }
    push('征兆', peg, `${omen.kind}：${omen.why}`, { kind: omen.kind, segmentId: omen.segmentId, at: omen.at });

    // ② 推荐（只读征兆那一段）
    const omenEntry = omenEntries.find((entry) => entry.segmentId === omen.segmentId);
    if (omenEntry === undefined) {
      push('推荐', peg, `征兆段落不在本桩条目里（segmentId=${omen.segmentId}）⇒ 不推荐`, { segmentId: omen.segmentId });
      continue;
    }
    let recommend: Awaited<ReturnType<typeof recommendClaim>>;
    try {
      recommend = await recommendClaim({
        askModel: (request) => input.askModel(request),
        promptBody: recommendPrompt.body,
        entry: {
          segmentId: omenEntry.segmentId,
          summary: omenEntry.summary,
          texts: omenEntry.sentences.map((sentence) => sentence.text),
        },
        pegQuestion: pegQuestionOf(peg),
        claimForm: claimFormOf(config, pegQuestionOf(peg)),
        params: config.recommend,
      });
    } catch (error) {
      push('推荐', peg, `推荐抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
      continue;
    }
    if (recommend.status !== 'claim' || recommend.claim === null) {
      push('推荐', peg, recommend.status === 'none' ? '模型答「没有断言」⇒ 该桩到此为止' : `断言被形式约束拦下：${recommend.blockedAt.join('；')}`, {
        status: recommend.status, attempts: recommend.attempts, blockedAt: recommend.blockedAt,
      });
      continue;
    }
    push('推荐', peg, `断言「${recommend.claim}」（${String([...recommend.claim].length)} 字，第 ${String(recommend.attempts)} 次过形式校验）`, {
      claim: recommend.claim, attempts: recommend.attempts,
    });

    // ③ 选举（该桩全部历史事实逐条投票 ＋ 普适性；征兆那段也在其中，只算一票）
    let elect: Awaited<ReturnType<typeof electClaim>>;
    try {
      elect = await electClaim({
        askModel: (request) => input.askModel(request),
        promptBody: electPrompt.body,
        peg,
        claim: recommend.claim,
        facts,
        params: config.elect,
      });
    } catch (error) {
      push('选举', peg, `选举抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
      continue;
    }
    const counts = { 支持: 0, 反对: 0, 无关: 0 };
    for (const vote of elect.votes) counts[vote.vote] += 1;
    push('选举', peg, `票数 支持 ${String(counts.支持)}／反对 ${String(counts.反对)}／无关 ${String(counts.无关)}；普适性＝${elect.generality}`, {
      votes: elect.votes.map((vote) => ({ id: vote.id, vote: vote.vote })),
      counts, generality: elect.generality, attempts: elect.attempts,
    });

    // ④ 计票与落库（支持 > 反对 且 普适性＝规律 ⇒ 立住；否则记一次猜想）
    const before = pool;
    const applied = applyElection(pool, {
      peg,
      claim: recommend.claim,
      votes: elect.votes,
      generality: elect.generality,
      omen: { kind: omen.kind, at: omen.at, segmentId: omen.segmentId },
      now: input.now,
    });
    pool = applied.pool;
    poolChanged = poolChanged || pool !== before;
    push('计票', peg, applied.reading.status === 'standing'
      ? `立住（creedId=${String(applied.reading.creedId)}，since=${new Date(omen.at).toISOString()}）`
      : `落选（原因＝${String(applied.reading.reason)}）⇒ 记一次猜想`, {
      status: applied.reading.status,
      reason: applied.reading.reason,
      support: applied.reading.tally.supports.length,
      counter: applied.reading.tally.counters.length,
      irrelevant: applied.reading.tally.irrelevant.length,
      creedId: applied.reading.creedId,
      rewritten: applied.reading.rewritten,
    });
    if (applied.reading.status === 'standing' && applied.reading.creedId !== null) {
      const creed = creedOf(pool, peg);
      standing.push(Object.freeze({
        creedId: applied.reading.creedId,
        peg,
        claim: recommend.claim,
        supports: applied.reading.tally.supports.length,
        counters: applied.reading.tally.counters.length,
        generality: elect.generality,
      }));
      if (creed !== undefined) {
        push('计票', peg, `该桩当前信念：supports=${String(creed.supports.length)}／counters=${String(creed.counters.length)}／status=${creed.status}`, {
          creedId: creed.id, supports: creed.supports.length, counters: creed.counters.length, status: creed.status,
        });
      }
    } else {
      guesses.push(Object.freeze({ peg, claim: recommend.claim, reason: applied.reading.reason }));
    }
  }

  // ⑤ 升核心〔R61b〕：**面内选举**（12 面各 1 条，同面够格者按 supports−counters → counters → since 比较取胜者）；
  //    门槛（5／0／30 天）由 promoteCore 判，本件不改；被顶掉的旧核转 superseded 并写沿革记录。
  const coreBefore: TopicStoreCore = (store as TidyStore & { readonly core?: TopicStoreCore }).core ?? emptyCore();
  let promotion: ReturnType<typeof promoteCore>;
  try {
    promotion = promoteCore(pool, config.promote, input.now, faceTable, coreBefore.creedIds);
  } catch (error) {
    // 桩→面映射不到／同面边界三条依据全同／核心集引用查无此条 ⇒ 抛；本件记读数、不把整条链打断。
    const message = error instanceof Error ? error.message : String(error);
    push('升核心', null, `面内选举抛错：${message}`, { error: true });
    promotion = Object.freeze({
      items: Object.freeze([]),
      promoted: Object.freeze([]),
      core: Object.freeze({ creedIds: coreBefore.creedIds, entryIds: coreBefore.entryIds, pegIds: coreBefore.pegIds, updatedAt: input.now }),
      faces: Object.freeze([]),
      pool,
      successions: Object.freeze([]),
      superseded: Object.freeze([]),
      emptyFaces: Object.freeze([]),
    }) as ReturnType<typeof promoteCore>;
  }
  const poolBeforePromotion = pool;
  pool = promotion.pool;
  poolChanged = poolChanged || pool !== poolBeforePromotion;
  const promotedNew = promotion.core.creedIds.filter((id) => !coreBefore.creedIds.includes(id));
  // 逐条读数（旧口径照旧：supports／counters／天数／够不够格）
  for (const item of promotion.items) {
    push('升核心', item.peg, item.eligible
      ? `面 ${item.face} 够格（supports−counters=${String(item.lead)}、counters=${String(item.counters)}、持住 ${item.heldDays.toFixed(3)} 天）`
      : `未达门槛：${item.why}`, {
      creedId: item.creedId, face: item.face, supports: item.supports, counters: item.counters, lead: item.lead,
      heldDays: item.heldDays, eligible: item.eligible,
    });
  }
  for (const face of promotion.faces) {
    push('升核心', face.winners.length === 0 ? null : (pool.items.find((item) => item.id === face.winners[0])?.peg ?? null),
      `面 ${face.face}（${face.faceName}）：${face.why}`, {
        face: face.face, winners: face.winners, eligible: face.eligible, tiedAtBoundary: face.tiedAtBoundary,
        candidates: face.items.map((item) => ({ creedId: item.creedId, lead: item.lead, counters: item.counters, eligible: item.eligible, why: item.why })),
      });
  }
  for (const item of promotion.promoted) {
    push('升核心', item.peg, `面 ${item.face} 的核：${item.creedId}（撑住它的条目 ${String(item.entryIds.length)} 条）`, {
      creedId: item.creedId, face: item.face, entryIds: item.entryIds,
    });
  }
  for (const succession of promotion.successions) {
    push('升核心', null, `换核留痕：面 ${succession.face} 的 ${succession.oldId} ⇒ ${succession.newId}；${succession.why}`, {
      face: succession.face, oldId: succession.oldId, newId: succession.newId, why: succession.why,
      oldSupports: succession.oldSupports, oldCounters: succession.oldCounters,
    });
  }
  for (const emptyFace of promotion.emptyFaces) {
    push('升核心', null, `面 ${emptyFace} 本轮空着（没有够格的信念）——空着是正常状态，不报错`, { face: emptyFace, empty: true });
  }

  // ⑥ 成长：核心集里**还没有 affectionPush** 的那几条各跑一次（＝「升核心那一刻跑一次成长」）
  const growth: CreedInductionReading['growth'][number][] = [];
  for (const creedId of promotion.core.creedIds) {
    const creed = pool.items.find((item) => item.id === creedId);
    if (creed === undefined) {
      push('成长', null, `核心集引用的信念不在池里：${creedId} ⇒ 跳过（不补、不当作没推）`, { creedId });
      continue;
    }
    if (creed.affectionPush !== undefined) {
      push('成长', creed.peg, `这条信念已有成长评价（affectionPush 已留档）⇒ 不重复跑`, { creedId });
      continue;
    }
    const facts = growthFactsOf(store, creed, creed.peg);
    if (facts.length < config.growth.minFacts) {
      push('成长', creed.peg, `支撑事实 ${String(facts.length)} 条 < 下限 ${String(config.growth.minFacts)} ⇒ 不跑成长评价（缺输入报缺，不编）`, { creedId, facts: facts.length });
      continue;
    }
    try {
      const grown = await growCreedOnAscension({
        askModel: (request) => input.askModel(request),
        creed: { id: creed.id, claim: creed.claim },
        peg: creed.peg,
        pegQuestion: pegQuestionOf(creed.peg),
        facts: facts.slice(0, config.growth.maxFacts),
        ...(input.configFile === undefined ? {} : { configFile: input.configFile }),
      });
      pool = withGrowthFields(pool, grown.creedFields);
      poolChanged = true;
      growth.push(Object.freeze({ creedId: creed.id, push: grown.creedFields.affectionPush, why: grown.creedFields.growthWhy, attempts: grown.evaluation.attempts }));
      push('成长', creed.peg, `成长评价：${grown.creedFields.growthWhy}`, {
        creedId: creed.id, affectionPush: grown.creedFields.affectionPush, attempts: grown.evaluation.attempts,
      });
    } catch (error) {
      push('成长', creed.peg, `成长评价抛错：${error instanceof Error ? error.message : String(error)}`, { creedId, error: true });
    }
  }

  // ⑦ 底色重算（纯函数）：感情＝基座 ＋ Σ（核心集里有效信念的 push）
  //    〔R68〕**这一格现在真的写回基座**：基座＝上一次写回后的那一份（含旧核的 push）⇒ 换核时必须
  //    「先移除旧核 push、再加入新核 push」（`rebaseAffection`），否则旧 push 会被重复计入。
  //    `input.affectionBase` 仍是「上一次的基座」；新基座由 `affectionWrite` 交回，写盘归入口（`adapters/ui-api.ts`）。
  let affectionRecompute: RecomputeReading | null = null;
  let affectionWrite: AffectionWriteBack | null = null;
  const affectionDelta: Record<string, number> = {};
  if (input.affectionBase === undefined) {
    push('底色重算', null, '感情基座未给（断面 character.affectionBase）⇒ 本轮不重算底色（缺输入报缺，不按 0 顶）', {});
  } else if (promotion.core.creedIds.length === 0 && coreBefore.creedIds.length === 0) {
    push('底色重算', null, '核心集为空 ⇒ 没有可推的信念（底色＝基座本身）', { core: 0 });
  } else {
    try {
      // 〔R62〕**这是唯一被允许改基线的来路**（升核／换核 ⇒ 底色重算）：过第一道闸（来路在册）再算。
      // 抖动那几条路（情绪窗口 ⇒ 感情一步的回归／偏移量／冲击）在这一格里**没有**入口——
      // 闸的实现在 `core/numeric/base-layer.ts`，读数见 `_tmp/r62/layers.md`。
      // 〔R68〕来路按「这次是不是换核」分两档；**两档都在允许表里**，且都在这里先过闸（放行前先认来路）。
      const isSwap = promotion.successions.length > 0;
      if (isSwap) {
        assertBaseWriteSource('core-swap', 'adapters/creed-induction-wire.ts:⑦ 底色重算（换核：移除旧核＋加入新核）');
      } else {
        assertBaseWriteSource('ascension', 'adapters/creed-induction-wire.ts:⑦ 底色重算（升核／换核）');
      }
      const rebase = rebaseAffection(
        input.affectionBase,
        { before: coreBefore.creedIds, after: promotion.core.creedIds },
        pool.items,
        { maxPushAbs: config.growth.pushMaxAbs, ranges: affectionRanges() },
      );
      // 〔R68〕**核心集没变 ⇒ 一格都不写**（`affectionWrite` 留 `null`）：入口据此走「抖动轮」那条全量断言，
      //   基座禁写原样保留。只有真的换了核（移除／加入非空）才交出回写面。
      if (!rebase.noop) {
        affectionWrite = Object.freeze({
          source: isSwap ? 'core-swap' as const : 'ascension' as const,
          before: Object.freeze({ ...input.affectionBase }),
          after: rebase.affection,
          coreBefore: Object.freeze([...coreBefore.creedIds]),
          coreAfter: Object.freeze([...promotion.core.creedIds]),
          rebase,
          successions: Object.freeze(promotion.successions.map((row) => Object.freeze({ face: row.face, oldId: row.oldId, newId: row.newId, why: row.why }))),
        });
      }
      affectionRecompute = Object.freeze({
        affection: rebase.affection,
        contributions: Object.freeze([...rebase.removed.map((item) => Object.freeze({ creedId: item.creedId, push: Object.freeze({ ...item.push }) })), ...rebase.added]),
        skipped: rebase.skipped,
      });
      for (const [dim, value] of Object.entries(rebase.affection)) {
        const before = input.affectionBase[dim];
        if (typeof before === 'number' && value !== before) affectionDelta[dim] = value - before;
      }
      push('底色重算', null, rebase.noop
        ? '核心集没变（移除 0 条／加入 0 条）⇒ 底色一格不动（不写基座）'
        : `底色回写：移除旧核 ${String(rebase.removedIds.length)} 条、加入新核 ${String(rebase.addedIds.length)} 条 ⇒ 动了 ${String(Object.keys(affectionDelta).length)} 维（来路＝${isSwap ? 'core-swap' : 'ascension'}）`, {
        source: isSwap ? 'core-swap' : 'ascension',
        before: input.affectionBase,
        affection: rebase.affection,
        removedIds: rebase.removedIds,
        addedIds: rebase.addedIds,
        removed: rebase.removed,
        added: rebase.added,
        skipped: rebase.skipped,
        delta: affectionDelta,
        successions: promotion.successions.map((row) => `${row.face}:${row.oldId}=>${row.newId}`),
      });
    } catch (error) {
      push('底色重算', null, `底色重算抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    }
  }

  // ⑦b 〔R109〕**13 轴重算**：`轴值 = 初始值 ＋ Σ（核心集里有效信念在该轴的增量）`
  //   来路闸与底色共用一张允许表（`assertAxisWriteSource` ← `BASE_WRITE_SOURCES`）：只许升核／换核改轴，
  //   抖动（情绪窗口 ⇒ 感情一步／漂移／回归／冲击）在这一格里**没有**入口（读数见 `_tmp/r109/neg.md`）。
  //   核心集没变 ⇒ `axesWrite` 留 `null`（一格不写），入口据此走「抖动轮：13 轴一格不许变」那条断言。
  let axesRecompute: AxisRecomputeReading | null = null;
  let axesWrite: AxisWriteBack | null = null;
  const axesDelta: Record<string, number> = {};
  if (input.initAxes === undefined) {
    push('轴重算', null, '13 轴初始值未给（断面顶层 initParams.axes）⇒ 本轮不重算轴值（缺输入报缺，不按 0 顶）', {});
  } else {
    try {
      const isSwap = promotion.successions.length > 0;
      const source = isSwap ? 'core-swap' as const : 'ascension' as const;
      assertAxisWriteSource(source, 'adapters/creed-induction-wire.ts:⑦b 轴值重算（升核／换核）');
      const axisOptions = { axisIds: config.growth.axisIds ?? [], maxPushAbs: config.growth.pushMaxAbs };
      // 「改写前」的那一份：给了当前值就用它；没给（R109 之前的断面）⇒ 从初始值按**换核前的核心集**现算，
      //   否则 rebase 的「移除旧核」会减掉一份从没加进去的量（顺序错 ⇒ 轴值被压到初始值以下）。
      const previous = input.axisValues ?? recomputeAxes(input.initAxes, { creedIds: coreBefore.creedIds }, pool.items, axisOptions).axes;
      const rebaseAxesReading = rebaseAxes(
        previous,
        { before: coreBefore.creedIds, after: promotion.core.creedIds },
        pool.items,
        axisOptions,
      );
      axesRecompute = Object.freeze({
        axes: rebaseAxesReading.axes,
        contributions: Object.freeze([...rebaseAxesReading.removed.map((item) => Object.freeze({ creedId: item.creedId, push: Object.freeze({ ...item.push }) })), ...rebaseAxesReading.added]),
        skipped: rebaseAxesReading.skipped,
      });
      for (const [axis, value] of Object.entries(rebaseAxesReading.axes)) {
        const before = previous[axis];
        if (typeof before === 'number' && value !== before) axesDelta[axis] = value - before;
      }
      if (!rebaseAxesReading.noop) {
        axesWrite = Object.freeze({
          source,
          before: Object.freeze({ ...previous }),
          after: rebaseAxesReading.axes,
          coreBefore: Object.freeze([...coreBefore.creedIds]),
          coreAfter: Object.freeze([...promotion.core.creedIds]),
          rebase: rebaseAxesReading,
          successions: Object.freeze(promotion.successions.map((row) => Object.freeze({ face: row.face, oldId: row.oldId, newId: row.newId, why: row.why }))),
        });
      }
      push('轴重算', null, rebaseAxesReading.noop
        ? '核心集没变（移除 0 条／加入 0 条）⇒ 13 轴一格不动（不写轴值）'
        : `轴值回写：移除旧核 ${String(rebaseAxesReading.removedIds.length)} 条、加入新核 ${String(rebaseAxesReading.addedIds.length)} 条 ⇒ 动了 ${String(Object.keys(axesDelta).length)} 根轴（来路＝${source}）`, {
        source,
        axisIds: Object.keys(rebaseAxesReading.axes),
        before: previous,
        axes: rebaseAxesReading.axes,
        removedIds: rebaseAxesReading.removedIds,
        addedIds: rebaseAxesReading.addedIds,
        removed: rebaseAxesReading.removed,
        added: rebaseAxesReading.added,
        skipped: rebaseAxesReading.skipped,
        delta: axesDelta,
      });
    } catch (error) {
      push('轴重算', null, `轴值重算抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
    }
  }

  // 落库（一次写盘：信念池 ＋ 核心集；两个段互不覆盖）
  let wrote = false;
  const pegIds = new Set(pegTable.pegs.map((row) => row.id));
  try {
    let next: TidyStore = store;
    // 〔R68〕**次序：先核后池**。换核那一轮池里的旧核已经是 `superseded`，而 `setCreeds` 会按**新池**
    //   校验「库里现存的核心集」⇒ 先写池就必然撞 `核心集引用的信念状态是 superseded`（这次实测原文见
    //   `_tmp/r68/base.md` 的 ③ 段），于是**换核永远落不了盘**（R61b 只在纯函数层验过这次序没被踩）。
    //   反过来：`setCore` 按**旧池**校验新核心集（新核在旧池里也立着）⇒ 通过；再写池时核心集已是新核。
    if (promotion.core.creedIds.length > 0 || promotedNew.length > 0) {
      next = setCore(next, promotion.core.entryIds, input.now, { creedIds: promotion.core.creedIds, source: 'creed-induction' });
    }
    if (poolChanged) next = setCreeds(next, pool, input.now, { source: 'creed-induction', pegIds });
    if (next !== store) {
      writeTopicStore(storeFile, next);
      store = next;
      wrote = true;
    }
  } catch (error) {
    push('计票', null, `落库抛错：${error instanceof Error ? error.message : String(error)}`, { error: true });
  }

  const reading: CreedInductionReading = Object.freeze({
    called: candidates.length > 0,
    wrote,
    steps: Object.freeze(steps),
    standing: Object.freeze(standing),
    guesses: Object.freeze(guesses),
    promotedNew: Object.freeze(promotedNew),
    growth: Object.freeze(growth),
    affectionRecompute,
    affectionDelta: Object.freeze(affectionDelta),
    affectionWrite,
    // 〔R109〕13 轴：读数 ＋ 回写面（`axesWrite === null` ⇒ 这一轮一格不写轴）。
    axesRecompute,
    axesDelta: Object.freeze(axesDelta),
    axesWrite,
    readingsFile,
  });
  return reading;
}

/** 只读：该桩当前的信念（没有 ⇒ `null`；供入口读数／自检复用）。 */
export function creedAtR60(store: TidyStore, peg: string): CreedRecord | null {
  const pool: CreedPool = (store as TidyStore & { readonly creeds?: CreedPool }).creeds ?? emptyCreedPool();
  return creedOf(pool, peg) ?? null;
}
