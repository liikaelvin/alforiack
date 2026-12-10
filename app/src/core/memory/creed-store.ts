/**
 * core/memory/creed-store.ts —— 〔H316〕**计票 → 立住／猜想 → 改写 → 升核心（纯函数，零 I/O）**
 *
 * ## 口径
 * `team/spec-creed-induction.md` §二④ §四 §五 §六：
 * ```
 * ④ 计票   支持 > 反对 ⇒ 立住，since = 征兆那一刻
 *          否则落选，记成「一次猜想」（留档，等下次再被推荐）
 * §五  creed { id, peg, claim, supports[], counters[], status, since, omen{kind,at,segmentId}, history[] }
 * §六  升核心：supports − counters ≥ 5 且 counters = 0 且 now − since ≥ 30 天 ⇒ 信念本体进 core.creedIds（≤5），
 *      撑住它的条目进 core.entryIds（兼容旧路径），其桩成为核心线；超 5 条 ⇒ 报错，不静默截断
 * 〔H317〕普适性：选举同时判「这句断言是一条规律，还是某一次的事」；判成某一次的事 ⇒ 整条 creed 不立，
 *      记「一次猜想」并写 reason='非规律'（计票结果照常留档）。
 * 〔R61b〕**核心信念＝面内选举**（所有者裁定逐字「不用管了：直接对应母题产生。12 条，也就不存在核心信念的缺失，
 *      只会产生看法的改变。这个改变要留痕就是了」「每个面一条，面内选举」）：
 *      核心位置＝12 个母题面（`app/data/motifs.json` 的 F01–F12），**每面 1 条**；`coreMax=5` 取消。
 *      面内选举的判据与程序在 `creed-face.ts`（本件只留数据结构与状态），换核时旧核转 `superseded`
 *      （不删），并写一条 `successions` 沿革记录。
 * ```
 * 同桩已有 standing 的 creed 时的三条（§四逐字）：
 * ```
 * 新事实支持 ⇒ 追加 supports
 * 新事实反对 ⇒ counters 追加，counters > 0 时 status = challenged
 * 新推荐出不同断言 ⇒ 旧 creed 进 history（改写），不并存
 * ```
 *
 * ## 两个池
 * ```
 * items   立住的（standing／challenged）与改写作废的（retired）信念，一桩最多一条非 retired
 * guesses 落选的「一次猜想」{peg, claim, votes, at}：留档，等下次再被推荐（不参与升核心、不进检索）
 * ```
 * 「不并存」的判法是**一桩最多一条 standing／challenged**；改写时旧记录落 `status:'retired'`（留痕，不删），
 * 同时在新 creed 的 `history` 里记一条 `{claim: 旧断言, changedAt, why}`（规格 §五 的 `history` 段就为这个）。
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`now` 一律由调用方给。入参不动，返回冻结新对象。
 * - 不兜底：形状不对／同桩两条 standing／id 重复 ⇒ 抛并点名（不静默取第一条）。
 * - 不设门槛：一句话也能立（票数只看支持〉反对），本件不查「该桩下有几条事实」。
 */

import type { OmenKind } from './omen.js';
import { CREED_GENERALITIES, CREED_VOTES, type CreedGenerality, type CreedVote, type CreedVoteKind } from './creed-elect.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 同 `isRecord` 但**不作类型收窄**（给「入参已是具体类型、只想判一下形状」的地方用）。 */
const isRecordValue = (value: unknown): boolean => isRecord(value);

/** 同 `Array.isArray` 但**不作类型收窄**（收窄成 `any[]` 会把后面的元素类型冲掉）。 */
const isArrayValue = (value: unknown): boolean => Array.isArray(value);

/** 信念的状态（规格 §五逐字三个值 ＋〔R61b〕换核后的 `superseded`）。 */
export const CREED_STATUSES = Object.freeze(['standing', 'challenged', 'retired', 'superseded'] as const);
export type CreedStatus = (typeof CREED_STATUSES)[number];

/**
 * 〔R61b〕**这条信念还在场上吗**：`retired`（改写作废）与 `superseded`（换核让位）都不在。
 * 「一桩最多一条在场上」与「够格候选」都按这条判。
 */
export function isAliveStatus(status: CreedStatus): boolean {
  return status !== 'retired' && status !== 'superseded';
}

/** 一条 creed 的征兆留档（规格 §五 `omen` 段）。 */
export interface CreedOmen {
  readonly kind: OmenKind;
  readonly at: number;
  readonly segmentId: string;
}

/** 改写的留痕（规格 §五 `history` 段：旧断言、何时、为什么）。 */
export interface CreedHistoryItem {
  readonly claim: string;
  readonly changedAt: number;
  readonly why: string;
}

/** 一条信念（规格 §五 逐项同形；`supports`／`counters` 存条目 id，见 `topic-store.ts:entryIdOf`）。 */
export interface CreedRecord {
  readonly id: string;
  readonly peg: string;
  readonly claim: string;
  readonly supports: readonly string[];
  readonly counters: readonly string[];
  readonly status: CreedStatus;
  /** 立住的时刻＝征兆那一刻（规格 §二④）。 */
  readonly since: number;
  readonly omen: CreedOmen;
  readonly history: readonly CreedHistoryItem[];
  /**
   * 〔H318〕**最后一次被用到的时刻**（三种：检索命中并带进对话／被其他信念或事实引用／被模型主动问起）。
   * 缺省＝从未记过 ⇒ 降级判据用 `since`（立住那一刻用过一次）；本字段只在被用到时写。
   */
  readonly lastUsedAt?: number;
  /** 〔H318〕升核心那一次成长评价给出的六维推动（`{aff_xxx: -0.3..0.3}`，只记非零维）。
   *  〔H319〕它只是**留档**：感情底色由 `creed-growth.ts:recomputeAffection` 从基座 ＋ 当前核心集现算，
   *  本字段不在任何「应用一次」的账上（本件不写、不读「已应用」标记）。 */
  readonly affectionPush?: Readonly<Record<string, number>>;
  /** 〔H318〕成长评价的一句话说明（why）。 */
  readonly growthWhy?: string;
  /** 〔H318〕掉出核心集的时刻（降级只掉核心身份：`status` 仍是 standing，不删、不作废）。 */
  readonly demotedAt?: number;
  /** 〔H318〕降级的原因（人话，含最后用到时刻与阈值）。 */
  readonly demotedWhy?: string;
  /**
   * 〔R61b〕**换核让位的时刻**（原核被同面更强的信念顶掉时写；`status` 同时转 `superseded`）。
   * 旧核**不删**：`since`／`supports`／`counters` 原样留档，一查就知道它当年靠什么立住。
   */
  readonly supersededAt?: number;
  /** 〔R61b〕让位给谁（顶掉它的那条 creed id）。 */
  readonly supersededBy?: string;
}

/**
 * 〔R61b〕**沿革记录**：一次换核（同面原核被顶掉）一条，逐字取所有者裁定的「留痕」。
 * `why` 必须带上「把它顶掉的那些支持条目 id」（见 `creed-face.ts:electCoresByFace`）。
 */
export interface CreedSuccession {
  /** 换核时刻（epoch 毫秒）。 */
  readonly at: number;
  /** 发生在哪个面（F01–F12）。 */
  readonly face: string;
  readonly oldId: string;
  readonly oldClaim: string;
  /** 旧核当选时的 supports−counters 与 counters（数，不抄条目 id；条目 id 在 `why` 里点名）。 */
  readonly oldSupports: number;
  readonly oldCounters: number;
  readonly newId: string;
  readonly newClaim: string;
  /** 人话：为什么换 ＋ 把它顶掉的那些支持条目 id。 */
  readonly why: string;
}

/** 一次猜想（落选留档；`peg` 是本件加的索引键，规格只写 `{claim, votes, at}`）。 */
export interface CreedGuess {
  readonly peg: string;
  readonly claim: string;
  readonly votes: readonly CreedVote[];
  readonly at: number;
  /**
   * 〔H317〕落选原因（只在「普适性判定＝某一次的事」时写，值逐字 `非规律`）。
   * 计票落选（支持 ≤ 反对）的猜想留空——两种落选的原因不同，别混成一个读数。
   */
  readonly reason?: string;
}

/** 两个池（写进 `topic-store` 的 `creeds` 段，见 `topic-store.ts` v4）。 */
export interface CreedPool {
  readonly items: readonly CreedRecord[];
  readonly guesses: readonly CreedGuess[];
  /** 〔R61b〕沿革记录（换核一条）；旧库没有这个键 ⇒ `undefined`（不补空数组，免得往旧文件里塞新键）。 */
  readonly successions?: readonly CreedSuccession[];
  readonly updatedAt: number;
}

/** 空池（新库／旧库迁移的落点：没有信念＝空池，不是编造一条）。 */
export function emptyCreedPool(): CreedPool {
  return Object.freeze({ items: Object.freeze([] as CreedRecord[]), guesses: Object.freeze([] as CreedGuess[]), updatedAt: 0 });
}

/** creed 的 id（`creed:<桩>#<序号>`；序号＝该桩上已有记录数＋1，撞号往后顺延）。 */
export function creedIdOf(peg: string, seq: number): string {
  if (typeof peg !== 'string' || peg === '') fail(`creedIdOf.peg 须为非空串：${JSON.stringify(peg)}`);
  if (!Number.isInteger(seq) || seq < 1) fail(`creedIdOf.seq 须为 ≥1 的整数：${JSON.stringify(seq)}`);
  return `creed:${peg}#${String(seq)}`;
}

/** 计票：三个票面各自的条目 id（顺序＝票的顺序，去重保序）。 */
export interface CreedTally {
  readonly supports: readonly string[];
  readonly counters: readonly string[];
  readonly irrelevant: readonly string[];
}

/** **计票**（纯函数）：支持／反对／无关三堆 id；同一 id 重复投票 ⇒ 抛（票面不唯一时不猜）。 */
export function tallyVotes(votes: readonly CreedVote[]): CreedTally {
  if (!Array.isArray(votes)) fail(`tallyVotes 入参须为数组：${JSON.stringify(votes)}`);
  const supports: string[] = [];
  const counters: string[] = [];
  const irrelevant: string[] = [];
  const seen = new Set<string>();
  votes.forEach((vote, index) => {
    if (!isRecord(vote) || typeof vote.id !== 'string' || vote.id === '') {
      fail(`votes[${String(index)}] 须为 {id, vote}：${JSON.stringify(vote)}`);
    }
    if (!(CREED_VOTES as readonly string[]).includes(String(vote.vote))) {
      fail(`votes[${String(index)}].vote 须取自 ${CREED_VOTES.join('／')}：${JSON.stringify(vote.vote)}`);
    }
    if (seen.has(vote.id)) fail(`同一个条目投了两票：${JSON.stringify(vote.id)}（不猜哪一票算）`);
    seen.add(vote.id);
    const target = vote.vote === '支持' ? supports : vote.vote === '反对' ? counters : irrelevant;
    target.push(vote.id);
  });
  return Object.freeze({
    supports: Object.freeze(supports),
    counters: Object.freeze(counters),
    irrelevant: Object.freeze(irrelevant),
  });
}

function unionInOrder(left: readonly string[], right: readonly string[]): readonly string[] {
  const out: string[] = [...left];
  for (const item of right) if (!out.includes(item)) out.push(item);
  return Object.freeze(out);
}

/** 该桩上非 retired／superseded 的那一条（一桩最多一条；多了就是坏数据 ⇒ 抛）。 */
export function creedOf(pool: CreedPool, peg: string): CreedRecord | undefined {
  if (!isRecord(pool) || !Array.isArray(pool.items)) fail(`creedOf.pool 须为 creed 池：${JSON.stringify(pool)}`);
  const alive = pool.items.filter((item) => item.peg === peg && isAliveStatus(item.status));
  if (alive.length > 1) {
    fail(`同一桩上有 ${String(alive.length)} 条未作废的信念（${alive.map((item) => item.id).join('、')}）`
      + '——一桩只许一条 standing／challenged（规格 §四「不并存」），本件不猜用哪条');
  }
  return alive[0];
}

/** `applyElection` 的请求。 */
export interface ApplyElectionRequest {
  readonly peg: string;
  readonly claim: string;
  /** 选举的票（每条事实一票，`id`＝条目 id）。 */
  readonly votes: readonly CreedVote[];
  /**
   * 〔H317〕选举里对**断言本身**的普适性判定（同一次模型调用给出）。
   * `某一次的事` ⇒ 整条 creed 不立，记「一次猜想」并写 `reason:'非规律'`（计票结果照常留档）。
   */
  readonly generality: CreedGenerality;
  /** 征兆（`since` 取它的 `at`）。 */
  readonly omen: { readonly kind: OmenKind; readonly at: number; readonly segmentId: string };
  /** 落库时刻（本件不读时钟）。 */
  readonly now: number;
}

/** `applyElection` 的读数。 */
export interface ApplyElectionReading {
  /** `standing`＝立住（含追加到已有 creed）；`guess`＝落选（进「一次猜想」）。 */
  readonly status: 'standing' | 'guess';
  readonly tally: CreedTally;
  /** 立住的 creed id；`guess` 时 `null`。 */
  readonly creedId: string | null;
  /** 〔H317〕落选原因：`非规律`＝普适性判成「某一次的事」；`计票`＝支持 ≤ 反对；立住时 `null`。 */
  readonly reason: '非规律' | '计票' | null;
  /** 这次是否改写了旧断言（旧 creed 落 retired 并进 history）。 */
  readonly rewritten: boolean;
  /** 被改写作废的那条旧 creed id；没改写时 `null`。 */
  readonly retiredId: string | null;
}

function requireClaim(claim: string): string {
  if (typeof claim !== 'string') fail(`claim 须为字符串：${JSON.stringify(claim)}`);
  const text = claim.trim();
  if (text === '') fail('claim 为空串（空串＝没有断言，不该走到计票；请先判 recommendClaim 的 status）');
  return text;
}

/**
 * **计票与落库**（纯函数）：支持 > 反对 ⇒ 立住（since ＝ 征兆那一刻）；否则记一次猜想。
 *
 * 三种既有 creed 的处置（规格 §四）：
 * - 同桩同断言 ⇒ 追加 supports／counters（并集保序），counters > 0 ⇒ `challenged`；
 * - 同桩不同断言 ⇒ 旧 creed 落 `retired`，新 creed 的 `history` 记一条改写；
 * - 同桩无 creed ⇒ 新建。
 * 落选（支持 ≤ 反对，或普适性判成「某一次的事」）时**不动**既有 creed，只把这次猜想留档
 * （失败的猜想推翻不了已立住的信念）。两种落选的原因分开记：`reason='非规律'`／计票落选留空。
 */
export function applyElection(
  pool: CreedPool,
  request: ApplyElectionRequest,
): { readonly pool: CreedPool; readonly reading: ApplyElectionReading } {
  if (!isRecord(pool) || !Array.isArray(pool.items) || !Array.isArray(pool.guesses)) {
    fail(`applyElection.pool 须为 creed 池：${JSON.stringify(pool)}`);
  }
  if (!isRecord(request)) fail(`applyElection.request 须为对象：${JSON.stringify(request)}`);
  const peg = request.peg;
  if (typeof peg !== 'string' || peg === '') fail(`applyElection.peg 须为非空串：${JSON.stringify(peg)}`);
  const claim = requireClaim(request.claim);
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`applyElection.now 须为有限数：${JSON.stringify(now)}`);
  if (!isRecord(request.omen) || typeof request.omen.at !== 'number' || typeof request.omen.segmentId !== 'string'
    || !['情绪冲击', '表态', '对方强情绪'].includes(String(request.omen.kind))) {
    fail(`applyElection.omen 须为 {kind, at, segmentId}：${JSON.stringify(request.omen)}`);
  }
  if (!(CREED_GENERALITIES as readonly string[]).includes(String(request.generality))) {
    fail(`applyElection.generality 须取自 ${CREED_GENERALITIES.join('／')}：${JSON.stringify(request.generality)}`);
  }
  const tally = tallyVotes(request.votes);

  // ④ 计票：支持 > 反对 ⇒ 立住；否则记一次猜想。
  // 〔H317〕普适性先判：断言说的是「某一次的事」⇒ 整条 creed 不立，记「一次猜想」并写 reason='非规律'
  //（计票结果照常留在 guesses 里，便于核查「是票不够，还是这句压根不是规律」）。
  const notGeneral = request.generality === '某一次的事';
  if (notGeneral || tally.supports.length <= tally.counters.length) {
    const guess: CreedGuess = Object.freeze({
      peg,
      claim,
      votes: Object.freeze([...request.votes]),
      at: now,
      ...(notGeneral ? { reason: '非规律' } : {}),
    });
    return Object.freeze({
      pool: Object.freeze({
        items: pool.items,
        guesses: Object.freeze([...pool.guesses, guess]),
        updatedAt: now,
      }),
      reading: Object.freeze({
        status: 'guess' as const, tally, creedId: null, reason: notGeneral ? '非规律' as const : '计票' as const,
        rewritten: false, retiredId: null,
      }),
    });
  }

  const current = creedOf(pool, peg);
  const omen: CreedOmen = Object.freeze({
    kind: request.omen.kind, at: request.omen.at, segmentId: request.omen.segmentId,
  });

  if (current !== undefined && current.claim === claim) {
    const supports = unionInOrder(current.supports, tally.supports);
    const counters = unionInOrder(current.counters, tally.counters);
    const status: CreedStatus = counters.length > 0 ? 'challenged' : 'standing';
    const updated: CreedRecord = Object.freeze({
      id: current.id, peg, claim: current.claim, supports, counters, status,
      since: current.since, omen: current.omen, history: current.history,
    });
    return Object.freeze({
      pool: Object.freeze({
        items: Object.freeze(pool.items.map((item) => (item.id === current.id ? updated : item))),
        guesses: pool.guesses,
        updatedAt: now,
      }),
      reading: Object.freeze({
        status: 'standing' as const, tally, creedId: current.id, reason: null, rewritten: false, retiredId: null,
      }),
    });
  }

  const seq = pool.items.filter((item) => item.peg === peg).length + 1;
  let id = creedIdOf(peg, seq);
  while (pool.items.some((item) => item.id === id)) id = creedIdOf(peg, seq + pool.items.length);
  const history: CreedHistoryItem[] = current === undefined
    ? []
    : [...current.history, Object.freeze({
      claim: current.claim,
      changedAt: now,
      why: '新推荐出不同断言 ⇒ 旧断言进 history（改写），不并存',
    })];
  const created: CreedRecord = Object.freeze({
    id,
    peg,
    claim,
    supports: tally.supports,
    counters: tally.counters,
    status: tally.counters.length > 0 ? 'challenged' : 'standing',
    since: omen.at,
    omen,
    history: Object.freeze(history),
  });
  const items = current === undefined
    ? [...pool.items, created]
    : [...pool.items.map((item) => (item.id === current.id
      ? Object.freeze({ ...item, status: 'retired' as const })
      : item)), created];
  return Object.freeze({
    pool: Object.freeze({ items: Object.freeze(items), guesses: pool.guesses, updatedAt: now }),
    reading: Object.freeze({
      status: 'standing' as const,
      tally,
      creedId: id,
      reason: null,
      rewritten: current !== undefined,
      retiredId: current === undefined ? null : current.id,
    }),
  });
}

/**
 * **后续事实对既有信念的一票**（规格 §四前两条：新事实支持 ⇒ 追加 supports；反对 ⇒ counters 追加并 challenged）。
 *
 * @throws 该桩没有 standing／challenged 的 creed —— 抛（没有信念就谈不上「追加支持」，不静默新建）
 */
export function applyVote(
  pool: CreedPool,
  request: { readonly peg: string; readonly entryId: string; readonly vote: CreedVoteKind; readonly now: number },
): { readonly pool: CreedPool; readonly creed: CreedRecord } {
  if (!isRecord(request)) fail(`applyVote.request 须为对象：${JSON.stringify(request)}`);
  if (typeof request.entryId !== 'string' || request.entryId === '') {
    fail(`applyVote.entryId 须为非空串：${JSON.stringify(request.entryId)}`);
  }
  if (!(CREED_VOTES as readonly string[]).includes(request.vote)) {
    fail(`applyVote.vote 须取自 ${CREED_VOTES.join('／')}：${JSON.stringify(request.vote)}`);
  }
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) {
    fail(`applyVote.now 须为有限数：${JSON.stringify(request.now)}`);
  }
  const current = creedOf(pool, request.peg);
  if (current === undefined) {
    fail(`桩 ${JSON.stringify(request.peg)} 上没有立住的信念，无从追加这一票（${request.entryId}／${request.vote}）`);
  }
  if (request.vote === '无关') {
    return Object.freeze({ pool, creed: current });
  }
  const supports = request.vote === '支持' ? unionInOrder(current.supports, [request.entryId]) : current.supports;
  const counters = request.vote === '反对' ? unionInOrder(current.counters, [request.entryId]) : current.counters;
  const updated: CreedRecord = Object.freeze({
    ...current,
    supports,
    counters,
    status: counters.length > 0 ? 'challenged' : 'standing',
  });
  return Object.freeze({
    pool: Object.freeze({
      items: Object.freeze(pool.items.map((item) => (item.id === current.id ? updated : item))),
      guesses: pool.guesses,
      updatedAt: request.now,
    }),
    creed: updated,
  });
}

/**
 * 升核心的参数（`app/data/creed.json:params.promote`；规格 §六的 5／0／30 天）。
 *
 * 〔R61b〕`coreMax` **已取消**（所有者裁定「每个面一条，面内选举」）：容量口径改成「12 个面 × 每面
 * `coresPerFace` 槽」，一整轮的候选由 `creed-face.ts:electCoresByFace` 按面选，选完不再有「超了几条就报错」。
 */
export interface PromoteParams {
  readonly supportsLead: number;
  readonly countersMax: number;
  readonly holdDays: number;
  /** 〔R61b〕每个面留几个核心槽位（所有者裁定＝1；槽位口径见 `creed-face.ts`）。 */
  readonly coresPerFace: number;
  readonly daySeconds: number;
}

/** 一条 creed 的升核心读数。 */
export interface PromoteReadingItem {
  readonly creedId: string;
  readonly peg: string;
  /** 〔R61b〕这条信念所属的面（`app/data/motifs.json` 的 peg→face；映射不到 ⇒ 抛，不猜）。 */
  readonly face: string;
  readonly supports: number;
  readonly counters: number;
  readonly lead: number;
  readonly heldDays: number;
  /** 〔R61b〕立住时刻（面内比较的第三条依据；读数要能复核 since 早者胜）。 */
  readonly since: number;
  readonly eligible: boolean;
  readonly why: string;
}

/** 一个面的选举读数（〔R61b〕面内选举的逐面账）。 */
export interface FaceElectionReading {
  readonly face: string;
  readonly faceName: string;
  /** 该面全部在场上信念的读数（够格与不够格都在里面，便于查「差在哪一条门槛」）。 */
  readonly items: readonly PromoteReadingItem[];
  /** 该面胜出的 creed id（`coresPerFace` 条；一条都不够格 ⇒ 空数组＝面空着，不报错）。 */
  readonly winners: readonly string[];
  /** 〔R61b〕该面够格的 creed id，按比较依据排好序（第一即核；读数用）。 */
  readonly eligible: readonly string[];
  /** 〔R61b〕槽位边界上「三条比较依据全同」的 id（判不出胜负的情形在这里点名；空数组＝没有这种情况）。 */
  readonly tiedAtBoundary: readonly string[];
  readonly why: string;
}

/** `promoteCore` 的读数（`core` 是**建议**落进 `topic-store.core` 的核心集；本件不写盘）。 */
export interface PromoteReading {
  readonly items: readonly PromoteReadingItem[];
  readonly promoted: readonly {
    readonly creedId: string; readonly peg: string; readonly face: string; readonly entryIds: readonly string[];
  }[];
  readonly core: {
    /** 〔H317〕信念本体进核心集：升上去的那几条 creed 的 id（`creedIds` 优先，`entryIds` 为兼容旧路径）。 */
    readonly creedIds: readonly string[];
    /** 撑住它们的条目身份键（兼容旧路径：核心记忆＝被事实顶住够久的那批）。 */
    readonly entryIds: readonly string[];
    readonly pegIds: readonly string[];
    readonly updatedAt: number;
  };
  /** 〔R61b〕逐面读数（12 个面各一条；面空着也算一条）。 */
  readonly faces: readonly FaceElectionReading[];
  /**
   * 〔R61b〕换核之后的信念池：原核 `status:'superseded'`＋`supersededAt`／`supersededBy`，
   * 并追加 `successions` 沿革记录。没有换核时与入参同一个池对象。
   */
  readonly pool: CreedPool;
  /** 〔R61b〕这一轮产生的沿革记录（一条换核一条）。 */
  readonly successions: readonly CreedSuccession[];
  /** 〔R61b〕被顶掉的旧核（id ＋ 让位给谁 ＋ 在哪个面）。 */
  readonly superseded: readonly { readonly creedId: string; readonly by: string; readonly face: string }[];
  /** 〔R61b〕本轮没选出核的面（空着是正常状态，不报错；列出来只为读数）。 */
  readonly emptyFaces: readonly string[];
}

/**
 * **升核心（面内选举）**〔R61b〕：核心位置＝12 个母题面，每面 `coresPerFace` 条；同面够格的多条按
 * 「supports−counters 高者胜 → counters 少者胜 → since 早者胜」比较，取第一为核。
 *
 * 门槛一行未改（规格 §六）：`supports − counters ≥ 5`、`counters = 0`、`now − since ≥ 30 天`。
 * 实现与逐面读数在 `core/memory/creed-face.ts`（本文件只 re-export，保持旧 import 路径不断链）。
 */
export { promoteCore } from './creed-face.js';

// ─────────────────────────────────────────────────────────────────────────────
// 磁盘形状（`topic-store.ts` v4 起的 `creeds` 段；读写都只在这里做校验，topic-store 只调用）
// ─────────────────────────────────────────────────────────────────────────────

function requireText(value: unknown, path: string): string {
  if (typeof value !== 'string' || value === '') fail(`字段缺或非空串：${path}＝${JSON.stringify(value)}`);
  return value;
}

function requireTime(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`字段缺或非有限数：${path}＝${JSON.stringify(value)}`);
  return value;
}

function requireIds(value: unknown, path: string): readonly string[] {
  if (!Array.isArray(value)) fail(`字段缺或非数组：${path}＝${JSON.stringify(value)}`);
  const out: string[] = [];
  value.forEach((item, index) => {
    const id = requireText(item, `${path}[${String(index)}]`);
    if (out.includes(id)) fail(`条目 id 重复：${path}[${String(index)}]＝${JSON.stringify(id)}`);
    out.push(id);
  });
  return Object.freeze(out);
}

/** 读一条 creed（磁盘与内存同口径；只抛不修）。 */
function readCreedRecord(raw: unknown, path: string, source: string, pegIds?: ReadonlySet<string>): CreedRecord {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  const peg = requireText(raw.peg, `${path}.peg`);
  if (pegIds !== undefined && !pegIds.has(peg)) {
    fail(`桩 id 不在 app/data/motifs.json：${path}.peg＝${JSON.stringify(peg)}（${source}）`);
  }
  const status = requireText(raw.status, `${path}.status`);
  if (!(CREED_STATUSES as readonly string[]).includes(status)) {
    fail(`status 须取自 ${CREED_STATUSES.join('／')}：${path}.status＝${JSON.stringify(status)}（${source}）`);
  }
  if (!isRecord(raw.omen)) fail(`字段缺或非对象：${path}.omen（${source}）`);
  const kind = requireText(raw.omen.kind, `${path}.omen.kind`);
  if (!['情绪冲击', '表态', '对方强情绪'].includes(kind)) {
    fail(`omen.kind 须取自 情绪冲击／表态／对方强情绪：${path}.omen.kind＝${JSON.stringify(kind)}（${source}）`);
  }
  if (!Array.isArray(raw.history)) fail(`字段缺或非数组：${path}.history（${source}）`);
  const history: CreedHistoryItem[] = raw.history.map((item, index) => {
    const itemPath = `${path}.history[${String(index)}]`;
    if (!isRecord(item)) fail(`字段须为对象：${itemPath}（${source}）`);
    return Object.freeze({
      claim: requireText(item.claim, `${itemPath}.claim`),
      changedAt: requireTime(item.changedAt, `${itemPath}.changedAt`),
      why: requireText(item.why, `${itemPath}.why`),
    });
  });
  const supports = requireIds(raw.supports, `${path}.supports`);
  const counters = requireIds(raw.counters, `${path}.counters`);
  for (const id of counters) {
    if (supports.includes(id)) fail(`同一条目既是支撑又是反例：${path}（${JSON.stringify(id)}，${source}）`);
  }
  return Object.freeze({
    id: requireText(raw.id, `${path}.id`),
    peg,
    claim: requireText(raw.claim, `${path}.claim`),
    supports,
    counters,
    status: status as CreedStatus,
    since: requireTime(raw.since, `${path}.since`),
    omen: Object.freeze({
      kind: kind as OmenKind,
      at: requireTime(raw.omen.at, `${path}.omen.at`),
      segmentId: requireText(raw.omen.segmentId, `${path}.omen.segmentId`),
    }),
    history: Object.freeze(history),
    ...readLifecycleFields(raw, path, source),
  });
}

/**
 * 〔H318〕信念生命周期字段的读校验（全部**可选**：旧库没有这些字段 ⇒ 不出现，不是补 0）。
 * `affectionPush` 只校验形状（每维有限数、键非空）；±0.3 的上限归 `creed-growth.ts`（那要读参数件，本件零 I/O）。
 * 〔H319〕`growthAppliedAt` 已删：底色是重算的，没有「已应用」这个状态可读可写。
 * 〔R61b〕`supersededAt`／`supersededBy`：换核让位的留痕（旧核不删，只标状态与让位给谁）。
 */
function readLifecycleFields(
  raw: Record<string, unknown>,
  path: string,
  source: string,
): Partial<Pick<CreedRecord,
  'lastUsedAt' | 'affectionPush' | 'growthWhy' | 'demotedAt' | 'demotedWhy' | 'supersededAt' | 'supersededBy'>> {
  const out: Record<string, unknown> = {};
  for (const key of ['lastUsedAt', 'demotedAt', 'supersededAt'] as const) {
    if (raw[key] === undefined) continue;
    out[key] = requireTime(raw[key], `${path}.${key}`);
  }
  for (const key of ['growthWhy', 'demotedWhy', 'supersededBy'] as const) {
    if (raw[key] === undefined) continue;
    out[key] = requireText(raw[key], `${path}.${key}`);
  }
  if (raw.affectionPush !== undefined) {
    if (!isRecord(raw.affectionPush)) fail(`字段须为对象：${path}.affectionPush（${source}）`);
    const push: Record<string, number> = {};
    for (const [dim, value] of Object.entries(raw.affectionPush)) {
      if (dim === '') fail(`字段键须为非空串：${path}.affectionPush（${source}）`);
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        fail(`字段须为有限数：${path}.affectionPush.${dim}＝${JSON.stringify(value)}（${source}）`);
      }
      push[dim] = value;
    }
    out.affectionPush = Object.freeze(push);
  }
  return out as Partial<Pick<CreedRecord,
    'lastUsedAt' | 'affectionPush' | 'growthWhy' | 'demotedAt' | 'demotedWhy' | 'supersededAt' | 'supersededBy'>>;
}

/** 〔R61b〕读一条沿革记录（换核的留痕；字段缺／类型不对 ⇒ 抛，不补、不猜）。 */
function readCreedSuccession(raw: unknown, path: string, source: string): CreedSuccession {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  return Object.freeze({
    at: requireTime(raw.at, `${path}.at`),
    face: requireText(raw.face, `${path}.face`),
    oldId: requireText(raw.oldId, `${path}.oldId`),
    oldClaim: requireText(raw.oldClaim, `${path}.oldClaim`),
    oldSupports: requireTime(raw.oldSupports, `${path}.oldSupports`),
    oldCounters: requireTime(raw.oldCounters, `${path}.oldCounters`),
    newId: requireText(raw.newId, `${path}.newId`),
    newClaim: requireText(raw.newClaim, `${path}.newClaim`),
    why: requireText(raw.why, `${path}.why`),
  });
}

/** 读一次猜想。 */
function readCreedGuess(raw: unknown, path: string, source: string): CreedGuess {
  if (!isRecord(raw)) fail(`字段须为对象：${path}（${source}）`);
  if (!Array.isArray(raw.votes)) fail(`字段缺或非数组：${path}.votes（${source}）`);
  const votes: CreedVote[] = raw.votes.map((vote, index) => {
    const votePath = `${path}.votes[${String(index)}]`;
    if (!isRecord(vote)) fail(`字段须为对象：${votePath}（${source}）`);
    const kind = requireText(vote.vote, `${votePath}.vote`);
    if (!(CREED_VOTES as readonly string[]).includes(kind)) {
      fail(`vote 须取自 ${CREED_VOTES.join('／')}：${votePath}.vote＝${JSON.stringify(kind)}（${source}）`);
    }
    return Object.freeze({ id: requireText(vote.id, `${votePath}.id`), vote: kind as CreedVoteKind });
  });
  const reason = raw.reason === undefined ? undefined : requireText(raw.reason, `${path}.reason`);
  return Object.freeze({
    peg: requireText(raw.peg, `${path}.peg`),
    claim: requireText(raw.claim, `${path}.claim`),
    votes: Object.freeze(votes),
    at: requireTime(raw.at, `${path}.at`),
    ...(reason === undefined ? {} : { reason }),
  });
}

/** **读 `creeds` 段**（磁盘 → 池；`topic-store.ts:fromDiskShape` 调用；只抛不修）。 */
export function readCreedPool(raw: unknown, source: string, pegIds?: ReadonlySet<string>): CreedPool {
  if (!isRecord(raw)) fail(`字段须为对象：creeds（${source}）`);
  if (!Array.isArray(raw.items)) fail(`字段缺或非数组：creeds.items（${source}）`);
  if (!Array.isArray(raw.guesses)) fail(`字段缺或非数组：creeds.guesses（${source}）`);
  const items = raw.items.map((item, index) => readCreedRecord(item, `creeds.items[${String(index)}]`, source, pegIds));
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) fail(`creed id 重复：${JSON.stringify(item.id)}（${source}）`);
    ids.add(item.id);
  }
  const alive = new Map<string, string>();
  for (const item of items) {
    if (!isAliveStatus(item.status)) continue;
    const seen = alive.get(item.peg);
    if (seen !== undefined) {
      fail(`同一桩上有两条在场上（未作废／未让位）的信念：${seen} 与 ${item.id}（${source}）`
        + '——一桩只许一条 standing／challenged（规格 §四「不并存」）');
    }
    alive.set(item.peg, item.id);
  }
  const guesses = raw.guesses.map((item, index) => readCreedGuess(item, `creeds.guesses[${String(index)}]`, source));
  // 〔R61b〕沿革记录：旧库没有这个键 ⇒ 不出现（不补空数组，免得往旧文件里塞新键）。
  const successions = raw.successions === undefined
    ? undefined
    : (() => {
      if (!Array.isArray(raw.successions)) fail(`字段须为数组：creeds.successions（${source}）`);
      return Object.freeze(raw.successions.map((item: unknown, index: number) =>
        readCreedSuccession(item, `creeds.successions[${String(index)}]`, source)));
    })();
  return Object.freeze({
    items: Object.freeze(items),
    guesses: Object.freeze(guesses),
    ...(successions === undefined ? {} : { successions }),
    updatedAt: requireTime(raw.updatedAt, `creeds.updatedAt`),
  });
}

/** **写 `creeds` 段**（池 → 磁盘；字段逐项抄，顺序即池的现状）。 */
export function writeCreedPool(pool: CreedPool): CreedPool {
  if (!isRecordValue(pool) || !isArrayValue(pool.items) || !isArrayValue(pool.guesses)) {
    fail(`writeCreedPool 入参须为 creed 池：${JSON.stringify(pool)}`);
  }
  return Object.freeze({
    items: Object.freeze(pool.items.map((item) => Object.freeze({
      id: item.id,
      peg: item.peg,
      claim: item.claim,
      supports: Object.freeze([...item.supports]),
      counters: Object.freeze([...item.counters]),
      status: item.status,
      since: item.since,
      omen: Object.freeze({ kind: item.omen.kind, at: item.omen.at, segmentId: item.omen.segmentId }),
      history: Object.freeze(item.history.map((entry) => Object.freeze({
        claim: entry.claim, changedAt: entry.changedAt, why: entry.why,
      }))),
      // 〔H318〕生命周期字段：有就写、缺就不写键（旧库读进来再写出去不多个空字段）。
      ...(item.lastUsedAt === undefined ? {} : { lastUsedAt: item.lastUsedAt }),
      ...(item.affectionPush === undefined ? {} : { affectionPush: Object.freeze({ ...item.affectionPush }) }),
      ...(item.growthWhy === undefined ? {} : { growthWhy: item.growthWhy }),
      ...(item.demotedAt === undefined ? {} : { demotedAt: item.demotedAt }),
      ...(item.demotedWhy === undefined ? {} : { demotedWhy: item.demotedWhy }),
      // 〔R61b〕换核让位：有就写、缺就不写键（没换过核的信念不带这两个键）。
      ...(item.supersededAt === undefined ? {} : { supersededAt: item.supersededAt }),
      ...(item.supersededBy === undefined ? {} : { supersededBy: item.supersededBy }),
    }))),
    guesses: Object.freeze(pool.guesses.map((guess) => Object.freeze({
      peg: guess.peg,
      claim: guess.claim,
      votes: Object.freeze(guess.votes.map((vote) => Object.freeze({ id: vote.id, vote: vote.vote }))),
      at: guess.at,
      ...(guess.reason === undefined ? {} : { reason: guess.reason }),
    }))),
    // 〔R61b〕沿革记录：有就写、缺就不写键（旧池没有这个键 ⇒ 写出去也不多个空数组）。
    ...(pool.successions === undefined
      ? {}
      : {
        successions: Object.freeze(pool.successions.map((item) => Object.freeze({
          at: item.at,
          face: item.face,
          oldId: item.oldId,
          oldClaim: item.oldClaim,
          oldSupports: item.oldSupports,
          oldCounters: item.oldCounters,
          newId: item.newId,
          newClaim: item.newClaim,
          why: item.why,
        }))),
      }),
    updatedAt: pool.updatedAt,
  });
}
