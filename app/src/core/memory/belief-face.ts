/**
 * core/memory/belief-face.ts —— 〔D5.4／D5.5〕**面内选举**：同一个面里的信念互相比较，取一为核（纯函数，零 I/O）
 *
 * ## 口径（所有者裁定逐字，见 `team/DECISIONS-xinyun.md` #43、`team/DESIGN-xinyun.md` D5.4／D5.5）
 * ```
 * 「每个面一条，面内选举，懂？」
 * 「直接对应母题产生。12 条，也就不存在核心信念的缺失，只会产生看法的改变。这个改变要留痕就是了」
 * ```
 * ```
 * 核心位置 ＝ motifs.json 的 12 个面（F01–F12），每面 1 条
 * 比较依据（**不新造判据**，逐条沿用 `creed-face.ts:compareCandidates`）
 *   ① supports−counters 高者胜
 *   ② 同分 ⇒ counters 少者胜
 *   ③ 再同 ⇒ since 早者胜
 * 够格门槛（沿用 `app/data/creed.json:params.promote`：supports−counters ≥ 5、counters ＝ 0、now−since ≥ 30 天）
 * 一条都不够格 ⇒ 该面空着（正常，不报错）
 * ```
 *
 * ## 与 `creed-face.ts` 的关系
 * 那一件跑的是**旧信条池**（`CreedPool`／`CreedRecord`，charter 模式下已停写）。
 * 本件是它在新信念库（`BeliefStore`）上的同口径实现：**读数形状与三条依据照旧**，
 * 只是把输入换成 `Belief`。不复制判据里的数值——门槛从 `promoteParams` 读进来。
 *
 * ## 三态
 * - `standing`：该面的当前核（每面至多 1 条；`beliefStoreOf` 另有一道校验）；
 * - `candidate`：够格但同面已有一条更强的（**留作候选，不删**）；
 * - `superseded`：原来占着核位、这次被更强的顶掉（写 `supersededAt`／`supersededBy`，沿革留痕）。
 *
 * ## 纪律
 * - 纯函数：不读文件／时钟／随机；`now` 与面表都由调用方给；入参不动，返回冻结新对象。
 * - 不猜：桩映射不到面 ⇒ 该条不参与选举并把原因记进读数（不静默跳过，也不替它编个面）。
 * - 三条依据全同 ⇒ 只按 id 字典序稳定排序，并在 `tiedAtBoundary` 点名（不发明新判据）。
 */

import type { Belief, BeliefStore, BeliefStatus } from './belief.js';
import type { CreedSuccession } from './creed-store.js';

/** 选举用的门槛（来自 `app/data/creed.json` 的 `params.promote`，逐项原值）。 */
export interface FaceElectionParams {
  readonly supportsLead: number;
  readonly countersMax: number;
  readonly holdDays: number;
  readonly daySeconds: number;
  readonly coresPerFace: number;
}

/** 一个面的选举读数。 */
export interface FaceElection {
  readonly face: string;
  /** 该面在场上（未替换、非 superseded）的信念数。 */
  readonly alive: number;
  /** 过门槛的信念 id（按依据排好序）。 */
  readonly eligible: readonly string[];
  /** 选中的当前核（空面 ⇒ 空数组）。 */
  readonly winners: readonly string[];
  /** 落选但够格的（转 `candidate`）。 */
  readonly candidates: readonly string[];
  /** 三条依据全同、只按字典序取一的 id（点名，不静默）。 */
  readonly tiedAtBoundary: readonly string[];
  /** 人读的一句话。 */
  readonly why: string;
}

/** 换核沿革：沿用既有 `CreedSuccession` 的形状（`oldClaim`／`newClaim`＝信念原句；`why` 必须带上把它顶掉的支持条目）。 */
export type BeliefSuccessionRecord = CreedSuccession;

/** 选举的产出：新库 ＋ 读数（入参库不动；`memos` 原样保留）。 */
export interface BeliefElectionResult {
  readonly store: BeliefStore | null;
  readonly faces: readonly FaceElection[];
  readonly successions: readonly BeliefSuccessionRecord[];
  readonly superseded: readonly { readonly beliefId: string; readonly by: string; readonly face: string }[];
  readonly changed: boolean;
}

function fail(message: string): never {
  throw new Error(`[memory-belief-face] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 门槛校验（数值逐项来自数据件；缺项／类型不对 ⇒ 抛，不补默认）。 */
export function faceParamsOf(raw: FaceElectionParams): FaceElectionParams {
  if (!isRecord(raw)) fail(`选举参数须为对象：${JSON.stringify(raw)}`);
  for (const key of ['supportsLead', 'countersMax', 'holdDays', 'daySeconds', 'coresPerFace'] as const) {
    const value = raw[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(`选举参数 ${key} 须为有限数：${JSON.stringify(value)}`);
  }
  if (!Number.isInteger(raw.coresPerFace) || raw.coresPerFace < 1) fail(`coresPerFace 须为 ≥1 的整数：${JSON.stringify(raw.coresPerFace)}`);
  if (!(raw.daySeconds > 0)) fail(`daySeconds 须为正数：${JSON.stringify(raw.daySeconds)}`);
  return Object.freeze({ supportsLead: raw.supportsLead, countersMax: raw.countersMax, holdDays: raw.holdDays, daySeconds: raw.daySeconds, coresPerFace: raw.coresPerFace });
}

/** 一条信念的资格读数（不参与比较，只判够不够格）。 */
export function eligibilityOf(belief: Belief, params: FaceElectionParams, now: number): { readonly eligible: boolean; readonly reasons: readonly string[] } {
  const lead = belief.supports.length - belief.counters.length;
  const heldMs = now - belief.since;
  const reasons: string[] = [];
  if (lead < params.supportsLead) reasons.push(`supports−counters=${String(lead)} < ${String(params.supportsLead)}`);
  if (belief.counters.length > params.countersMax) reasons.push(`counters=${String(belief.counters.length)} > ${String(params.countersMax)}`);
  if (heldMs < params.holdDays * params.daySeconds) reasons.push(`now−since=${String((heldMs / params.daySeconds).toFixed(2))} 天 < ${String(params.holdDays)} 天`);
  return { eligible: reasons.length === 0, reasons: Object.freeze(reasons) };
}

/** 三条比较依据（高者胜 → 少者胜 → 早者胜）；返回负值＝a 胜。 */
function compareOf(a: Belief, b: Belief): number {
  const leadA = a.supports.length - a.counters.length;
  const leadB = b.supports.length - b.counters.length;
  if (leadA !== leadB) return leadB - leadA;
  const countersA = a.counters.length;
  const countersB = b.counters.length;
  if (countersA !== countersB) return countersA - countersB;
  if (a.since !== b.since) return a.since - b.since;
  return 0;
}

/**
 * **跑一次面内选举**：返回三态改好的新库。
 *
 * @param beliefs   信念库里的全部信念
 * @param faceOfPeg 桩 → 面（缺失的面返回 `''`）
 * @param now       当前时刻（epoch **秒**；`Belief.since`／`at` 同刻度）
 */
/** 一个面的排序结果（纯计算；不碰库）。 */
interface FaceRanking {
  readonly face: string;
  readonly inFace: readonly Belief[];
  readonly current: Belief | null;
  readonly ranked: readonly Belief[];
  readonly winners: readonly Belief[];
  readonly tiedAtBoundary: readonly string[];
}

/** **单面排序**：三条依据（高者胜→少者胜→早者胜）＋门槛；三条全同只按 id 稳定排序并点名。 */
function rankFaceOf(face: string, request: {
  readonly beliefs: readonly Belief[];
  readonly faceOfPeg: (peg: string) => string;
  readonly params: FaceElectionParams;
  readonly now: number;
}): FaceRanking {
  const inFace = request.beliefs.filter((row) => row.replacedBy === null && row.status !== 'superseded' && request.faceOfPeg(row.peg) === face);
  const current = inFace.find((row) => row.status === 'standing') ?? null;
  const eligibleRows = inFace.filter((row) => eligibilityOf(row, request.params, request.now).eligible);
  const ranked = [...eligibleRows].sort((a, b) => {
    const byCriteria = compareOf(a, b);
    return byCriteria !== 0 ? byCriteria : (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
  const winners = ranked.slice(0, request.params.coresPerFace);
  const tiedAtBoundary: string[] = [];
  for (const winner of winners) {
    for (const other of ranked.slice(request.params.coresPerFace)) {
      if (compareOf(winner, other) !== 0) continue;
      if (!tiedAtBoundary.includes(winner.id)) tiedAtBoundary.push(winner.id);
      if (!tiedAtBoundary.includes(other.id)) tiedAtBoundary.push(other.id);
    }
  }
  return { face, inFace, current, ranked, winners, tiedAtBoundary };
}

/** **套用三态**：胜者转 standing；原核让位转 superseded（沿革留痕）；其余够格转 candidate。 */
function applyFaceOf(ranking: FaceRanking, marks: Map<string, FaceStatusMark>, now: number): {
  readonly face: FaceElection;
  readonly successions: readonly BeliefSuccessionRecord[];
  readonly superseded: readonly { readonly beliefId: string; readonly by: string; readonly face: string }[];
  readonly changed: boolean;
} {
  const { face, inFace, current, ranked, winners, tiedAtBoundary } = ranking;
  const successions: BeliefSuccessionRecord[] = [];
  const superseded: { readonly beliefId: string; readonly by: string; readonly face: string }[] = [];
  let changed = false;
  if (winners.length === 0) {
    return {
      face: Object.freeze({
        face,
        alive: inFace.length,
        eligible: Object.freeze([]),
        winners: current === null ? Object.freeze([]) : Object.freeze([current.id]),
        candidates: Object.freeze(inFace.filter((row) => row.id !== current?.id).map((row) => row.id)),
        tiedAtBoundary: Object.freeze([]),
        why: `面 ${face} 没有够格的信念（${String(inFace.length)} 条在场上，没有一条过三条门槛）⇒ 该面空着（空着是正常的，不报错）`,
      }),
      successions: Object.freeze(successions),
      superseded: Object.freeze(superseded),
      changed: false,
    };
  }
  const winner = winners[0] as Belief;
  for (const row of inFace) {
    if (row.id === winner.id) {
      if (row.status !== 'standing') { marks.set(row.id, { status: 'standing' }); changed = true; }
      continue;
    }
    if (row.status === 'standing') {
      marks.set(row.id, { status: 'superseded', supersededAt: now, supersededBy: winner.id, replacedBy: winner.id });
      changed = true;
      superseded.push(Object.freeze({ beliefId: row.id, by: winner.id, face }));
      const pushing = winner.supports.filter((ref) => !row.supports.includes(ref));
      const oldLead = row.supports.length - row.counters.length;
      const newLead = winner.supports.length - winner.counters.length;
      successions.push(Object.freeze({
        at: now,
        face,
        oldId: row.id,
        oldClaim: row.text,
        oldSupports: oldLead,
        oldCounters: row.counters.length,
        newId: winner.id,
        newClaim: winner.text,
        why: `面 ${face} 内选举：${winner.id}（supports−counters=${String(newLead)}、counters=${String(winner.counters.length)}）`
          + ` 胜过旧核 ${row.id}（supports−counters=${String(oldLead)}、counters=${String(row.counters.length)}）；`
          + `把它顶掉的那些支持条目：${pushing.length === 0 ? '（无新增支持条目——胜在 counters／since）' : pushing.join('、')}`,
      }));
    } else if (row.status !== 'candidate') {
      marks.set(row.id, { status: 'candidate' });
      changed = true;
    }
  }
  return {
    face: Object.freeze({
      face,
      alive: inFace.length,
      eligible: Object.freeze(ranked.map((row) => row.id)),
      winners: Object.freeze([winner.id]),
      candidates: Object.freeze(ranked.slice(1).map((row) => row.id)),
      tiedAtBoundary: Object.freeze(tiedAtBoundary),
      why: `面 ${face}：${String(inFace.length)} 条在场上、${String(ranked.length)} 条够格 ⇒ 核＝${winner.id}`
        + (ranked.length > 1 ? `（落选转 candidate：${ranked.slice(1).map((row) => row.id).join('、')}）` : ''),
    }),
    successions: Object.freeze(successions),
    superseded: Object.freeze(superseded),
    changed,
  };
}

/** 三态标记（只在本次推演里用）。 */
interface FaceStatusMark {
  readonly status: BeliefStatus;
  readonly supersededAt?: number;
  readonly supersededBy?: string;
  /**
   * 〔2026-12-09〕被顶掉时**同时写 `replacedBy`**：`core/memory/belief.ts` 的「替换留痕」与多处读侧
   *（`prompt-layers-wire.ts` 的「当前信念」块、`standingBeliefOf`）都按 `replacedBy === null` 认「当前」。
   * 只写 `status`＋`supersededBy` 会让被顶掉的旧核心仍被当成当前 ⇒ 她的提示词里新旧两条并存。
   */
  readonly replacedBy?: string;
}

/**
 * **跑一次面内选举**：逐面排序 + 套用三态，返回新库与读数。
 *
 * @param beliefs 信念库里的全部信念；`store` 给了就只换 beliefs（`memos` 原样保留）
 * @param faceOfPeg 桩 → 面（缺失返回 `''`，不静默跳过）
 * @param now 当前时刻（epoch **秒**，与 `Belief.since` 同刻度）
 */
export function electBeliefFaces(request: {
  readonly beliefs: readonly Belief[];
  readonly store?: BeliefStore;
  readonly faceOfPeg: (peg: string) => string;
  readonly faceIds: readonly string[];
  readonly params: FaceElectionParams;
  readonly now: number;
}): BeliefElectionResult {
  const params = faceParamsOf(request.params);
  if (!Array.isArray(request.beliefs)) fail('beliefs 须为数组');
  if (typeof request.now !== 'number' || !Number.isFinite(request.now)) fail(`now 须为有限数：${JSON.stringify(request.now)}`);
  const marks = new Map<string, FaceStatusMark>();
  const faces: FaceElection[] = [];
  const successions: BeliefSuccessionRecord[] = [];
  const superseded: { readonly beliefId: string; readonly by: string; readonly face: string }[] = [];
  let changed = false;
  for (const face of request.faceIds) {
    const applied = applyFaceOf(rankFaceOf(face, { beliefs: request.beliefs, faceOfPeg: request.faceOfPeg, params, now: request.now }), marks, request.now);
    faces.push(applied.face);
    successions.push(...applied.successions);
    superseded.push(...applied.superseded);
    changed = changed || applied.changed;
  }
  const beliefs = request.beliefs.map((row) => {
    const mark = marks.get(row.id);
    if (mark === undefined) return row;
    return Object.freeze({
      ...row,
      status: mark.status,
      ...(mark.supersededAt === undefined ? {} : { supersededAt: mark.supersededAt }),
      ...(mark.supersededBy === undefined ? {} : { supersededBy: mark.supersededBy }),
      ...(mark.replacedBy === undefined ? {} : { replacedBy: mark.replacedBy }),
    } satisfies Belief);
  });
  return Object.freeze({
    store: request.store === undefined ? null : Object.freeze({ ...request.store, beliefs: Object.freeze(beliefs) as readonly Belief[] }),
    faces: Object.freeze(faces),
    successions: Object.freeze(successions),
    superseded: Object.freeze(superseded),
    changed,
  });
}
