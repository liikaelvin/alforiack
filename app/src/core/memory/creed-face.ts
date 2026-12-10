/**
 * core/memory/creed-face.ts —— 〔R61b〕**核心信念＝面内选举**（纯函数，零 I/O）
 *
 * ## 口径（所有者裁定逐字）
 * ```
 * 「不用管了：直接对应母题产生。12 条，也就不存在核心信念的缺失，只会产生看法的改变。这个改变要留痕就是了」
 * 「每个面一条，面内选举，懂？」
 * ```
 * 据此：
 * ```
 * 核心位置 ＝ 12 个母题面（app/data/motifs.json 的 F01–F12），每面 1 条（coresPerFace）
 * 面内选举 ＝ 同一个面里，凡「够格」的信念互相比较，取一为核
 *             （不是先到先得，也不是后到就替换）
 * 比较依据（沿用既有判据，一行未改）
 *   ① supports−counters 高者胜
 *   ② 同分 ⇒ counters 少者胜
 *   ③ 再同 ⇒ since 早者胜
 * 够格门槛（规格 §六，未改）
 *   supports−counters ≥ 5 且 counters = 0 且 now − since ≥ 30 天
 * 该面只有一条够格 ⇒ 直接为核；一条都不够格 ⇒ 该面空着（空着是正常的，不报错）
 * coreMax=5 取消：容量口径＝按面 12 槽，超了不再是「报错」，而是「同面比较后的胜者占位」
 * ```
 *
 * ## 换核（原核被同面更强的顶掉）
 * ```
 * 旧核  status:'superseded' ＋ supersededAt ＋ supersededBy（不删：supports／counters／since 原样留档）
 * 沿革  写一条 {at, face, oldId, oldClaim, oldSupports, oldCounters, newId, newClaim, why}
 *       其中 why 必须带「把它顶掉的那些支持条目 id」（新核 supports 里旧核没有的那些）
 * ```
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`now` 与桩→面表都由调用方给；入参不动，返回冻结新对象。
 * - 不猜：桩映射不到面 ⇒ 抛并点名；核心集引用的信念在池里查无此条 ⇒ 抛并点名。
 * - 同面够格者前 N 名边界上三条比较依据全同（判不出胜负）⇒ **不发明新判据**：只按 creed id 排序取一，
 *   并在读数 `tiedAtBoundary` 与 `why` 里点名（登记为待裁），不许悄悄挑一条。
 * - 面空着不算错：`emptyFaces` 只是读数。
 * - 没换核 ⇒ `pool` 就是入参那个对象（不凭空造新池）。
 */

import {
  isAliveStatus,
  type CreedPool,
  type CreedRecord,
  type CreedSuccession,
  type PromoteParams,
  type PromoteReading,
  type PromoteReadingItem,
  type FaceElectionReading,
} from './creed-store.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 母题面的个数（`app/data/motifs.json:counts.faces`；核心位置＝这 12 个面）。 */
export const CORE_FACE_COUNT = 12;

/** 比较依据（读数与报告引用同一份文字）。 */
export const FACE_ELECT_CRITERIA = 'supports−counters 高者胜 → counters 少者胜 → since 早者胜';

// ─────────────────────────────────────────────────────────────────────────────
// ① 桩 → 面（唯一来源：app/data/motifs.json 的 faces[].pegs[]）
// ─────────────────────────────────────────────────────────────────────────────

/** 桩表里的一个面（只取判据要用的两样：id 与它下面的桩）。 */
export interface FaceRow {
  readonly id: string;
  readonly name: string;
  readonly pegIds: readonly string[];
}

/** 桩 → 面表（由调用方从 `app/data/motifs.json` 造好注入；本件零 I/O）。 */
export interface FaceTable {
  readonly faces: readonly FaceRow[];
  readonly faceOfPeg: ReadonlyMap<string, string>;
}

/**
 * **造桩→面表**（纯函数）：吃 `app/data/motifs.json` 的 `faces` 数组（`{id, name, pegs: [{id}]}`）。
 * 形状不认识就抛：12 个面、面 id 与桩 id 唯一、每面至少一个桩。
 */
export function buildFaceTable(raw: unknown): FaceTable {
  if (!Array.isArray(raw)) fail(`buildFaceTable 入参须为 motifs.json 的 faces 数组：${JSON.stringify(raw)}`);
  if (raw.length !== CORE_FACE_COUNT) {
    fail(`面数 ${String(raw.length)} ≠ ${String(CORE_FACE_COUNT)}（核心位置＝12 个母题面，见 app/data/motifs.json）`);
  }
  const faceOfPeg = new Map<string, string>();
  const faces: FaceRow[] = raw.map((face, index) => {
    if (!isRecord(face)) fail(`faces[${String(index)}] 须为对象：${JSON.stringify(face)}`);
    const id = face.id;
    const name = face.name;
    if (typeof id !== 'string' || id === '') fail(`faces[${String(index)}].id 须为非空串：${JSON.stringify(id)}`);
    if (typeof name !== 'string' || name === '') fail(`faces[${String(index)}].name 须为非空串：${JSON.stringify(name)}`);
    if (!Array.isArray(face.pegs) || face.pegs.length === 0) fail(`面 ${id} 没有桩（pegs）`);
    const pegIds: string[] = face.pegs.map((peg: unknown, pegIndex: number) => {
      if (!isRecord(peg)) fail(`面 ${id} 的 pegs[${String(pegIndex)}] 须为对象：${JSON.stringify(peg)}`);
      const pegId = peg.id;
      if (typeof pegId !== 'string' || pegId === '') {
        fail(`面 ${id} 的 pegs[${String(pegIndex)}].id 须为非空串：${JSON.stringify(pegId)}`);
      }
      const seen = faceOfPeg.get(pegId);
      if (seen !== undefined) fail(`桩 ${pegId} 同时挂在面 ${seen} 与 ${id}（一个桩只能属于一个面）`);
      faceOfPeg.set(pegId, id);
      return pegId;
    });
    return Object.freeze({ id, name, pegIds: Object.freeze(pegIds) });
  });
  const ids = faces.map((face) => face.id);
  if (new Set(ids).size !== ids.length) fail(`面 id 有重复：${ids.join('、')}`);
  return Object.freeze({ faces: Object.freeze(faces), faceOfPeg });
}

/**
 * **桩 → 面**：映射不到 ⇒ **抛并点名**（不猜、不归 default）。
 *
 * @throws `peg` 非空串以外、或该桩不在 `app/data/motifs.json` 的 12 面里
 */
export function faceOfPeg(peg: string, table: FaceTable): string {
  if (typeof peg !== 'string' || peg === '') fail(`faceOfPeg.peg 须为非空串：${JSON.stringify(peg)}`);
  const face = table.faceOfPeg.get(peg);
  if (face === undefined) {
    fail(`桩 ${JSON.stringify(peg)} 映射不到面（app/data/motifs.json 的 ${String(CORE_FACE_COUNT)} 个面里没有这个桩）`
      + '——不猜、不归 default；核心位置按面算，没有面就没有位置');
  }
  return face;
}

/** 面的名字（读数用；不在表里 ⇒ 抛）。 */
export function faceNameOf(face: string, table: FaceTable): string {
  const row = table.faces.find((item) => item.id === face);
  if (row === undefined) fail(`面 ${JSON.stringify(face)} 不在桩→面表里（app/data/motifs.json）`);
  return row.name;
}

// ─────────────────────────────────────────────────────────────────────────────
// ② 够格判定（三条门槛，一行未改）＋ 面内比较
// ─────────────────────────────────────────────────────────────────────────────

/** 一条信念在某一轮里的读数（够不够格、差在哪条门槛）。 */
export type FaceCandidate = PromoteReadingItem;

/** 一条信念的够格读数（三条门槛逐条点名 why）。 */
export function candidateOf(
  creed: CreedRecord,
  params: PromoteParams,
  now: number,
  table: FaceTable,
): FaceCandidate {
  if (!isRecord(creed)) fail(`candidateOf 入参须为信念：${JSON.stringify(creed)}`);
  const face = faceOfPeg(creed.peg, table);
  const lead = creed.supports.length - creed.counters.length;
  const heldDays = (now - creed.since) / (params.daySeconds * 1000);
  const holdMs = params.holdDays * params.daySeconds * 1000;
  const reasons: string[] = [];
  if (lead < params.supportsLead) reasons.push(`supports−counters=${String(lead)} < ${String(params.supportsLead)}`);
  if (creed.counters.length > params.countersMax) {
    reasons.push(`counters=${String(creed.counters.length)} > ${String(params.countersMax)}`);
  }
  if ((now - creed.since) < holdMs) {
    reasons.push(`now−since=${String(heldDays.toFixed(5))} 天 < ${String(params.holdDays)} 天`);
  }
  const eligible = reasons.length === 0;
  return Object.freeze({
    creedId: creed.id,
    peg: creed.peg,
    face,
    supports: creed.supports.length,
    counters: creed.counters.length,
    lead,
    heldDays,
    since: creed.since,
    eligible,
    why: eligible
      ? `三条门槛全过：lead=${String(lead)}、counters=0、持住 ${String(heldDays.toFixed(5))} 天`
      : reasons.join('；'),
  });
}

/**
 * 面内比较（三条依据逐条落地；`sort` 稳定 ⇒ 只在三条依据都相同时才轮到 id，作读数用）。
 * 返回的是**次序**，胜负判据只有那三条。
 */
function compareCandidates(a: FaceCandidate, b: FaceCandidate, sinceOf: (id: string) => number): number {
  if (a.lead !== b.lead) return b.lead - a.lead;
  if (a.counters !== b.counters) return a.counters - b.counters;
  const sa = sinceOf(a.creedId);
  const sb = sinceOf(b.creedId);
  if (sa !== sb) return sa - sb;
  return 0;
}

/** 一个面的一轮选举读数。 */
export interface FaceElection extends FaceElectionReading {
  /** 该面够格的 creed id（按比较依据排好序，第一即核）。 */
  readonly eligible: readonly string[];
}

/**
 * **面内选举**（纯函数）：`face` 里凡够格的信念按三条依据比较，取前 `coresPerFace` 条为核。
 *
 * **三条依据全同**（lead 同、counters 同 ⇒ supports 也同、since 同）：比较判不出胜负。此时本件**不发明新判据**，
 * 只用 creed id 的字典序作**排序稳定器**取一，并在读数 `why` 里点名「三条依据全同、按 id 取一，待裁」——
 * 这件事必须看得见（`tiedAtBoundary` 带 id），不许悄悄挑一条。
 */
export function electCoreOfFace(
  face: string,
  creeds: readonly CreedRecord[],
  params: PromoteParams,
  now: number,
  table: FaceTable,
): FaceElection {
  if (typeof face !== 'string' || face === '') fail(`electCoreOfFace.face 须为非空串：${JSON.stringify(face)}`);
  if (!Array.isArray(creeds)) fail(`electCoreOfFace.creeds 须为数组：${JSON.stringify(creeds)}`);
  const faceName = faceNameOf(face, table);
  const sinceOf = (id: string): number => {
    const found = creeds.find((creed) => creed.id === id);
    return found === undefined ? 0 : found.since;
  };
  const alive = creeds.filter((creed) => isAliveStatus(creed.status) && faceOfPeg(creed.peg, table) === face);
  const items = alive.map((creed) => candidateOf(creed, params, now, table));
  const pool = items.filter((item) => item.eligible);
  const ranked = [...pool].sort((a, b) => {
    const byCriteria = compareCandidates(a, b, sinceOf);
    if (byCriteria !== 0) return byCriteria;
    // 三条依据全同 ⇒ 只作排序稳定器（字典序），胜负仍算「判不出」，读数里点名。
    return a.creedId < b.creedId ? -1 : a.creedId > b.creedId ? 1 : 0;
  });
  const slots = Number.isInteger(params.coresPerFace) && params.coresPerFace > 0 ? params.coresPerFace : 1;
  const winners = ranked.slice(0, slots);

  // 前 N 名边界上三条依据全同 ⇒ 记进读数（不静默，也不另造判据）。
  const tiedAtBoundary: string[] = [];
  for (const winner of winners) {
    for (const other of ranked.slice(slots)) {
      if (compareCandidates(winner, other, sinceOf) === 0
        && !tiedAtBoundary.includes(winner.creedId)) tiedAtBoundary.push(winner.creedId);
      if (compareCandidates(winner, other, sinceOf) === 0
        && !tiedAtBoundary.includes(other.creedId)) tiedAtBoundary.push(other.creedId);
    }
  }

  let why: string;
  if (ranked.length === 0) {
    const because = items.length > 0 ? '没有一条过三条门槛' : '一条在场上信念都没有';
    why = `面 ${face}（${faceName}）没有够格的信念（${String(items.length)} 条在场上，${because}）⇒ 该面空着（空着是正常的，不报错）`;
  } else if (ranked.length === 1) {
    why = `面 ${face}（${faceName}）只有 1 条够格 ⇒ 直接为核：${ranked[0].creedId}`;
  } else {
    why = `面 ${face}（${faceName}）面内选举：${String(ranked.length)} 条够格，按 ${FACE_ELECT_CRITERIA} 排序 ⇒ `
      + `${ranked.map((item) => `${item.creedId}（lead=${String(item.lead)}／counters=${String(item.counters)}／`
        + `since=${new Date(sinceOf(item.creedId)).toISOString()}）`).join('、')}；取 ${winners.map((item) => item.creedId).join('、')}`;
    if (tiedAtBoundary.length > 0) {
      why += `。⚠ 槽位边界上三条依据全同：${tiedAtBoundary.join('、')}`
        + ' ⇒ 比较判不出胜负，本件不另造判据，只按 creed id 字典序取一（此情形登记为待裁）';
    }
  }

  return Object.freeze({
    face,
    faceName,
    items: Object.freeze(items),
    eligible: Object.freeze(ranked.map((item) => item.creedId)),
    winners: Object.freeze(winners.map((item) => item.creedId)),
    tiedAtBoundary: Object.freeze(tiedAtBoundary),
    why,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ③ 全套：按面选核 ＋ 换核留痕（旧核 superseded ＋ 沿革记录）
// ─────────────────────────────────────────────────────────────────────────────

/** `electCoresByFace` 的请求。 */
export interface ElectCoresRequest {
  readonly pool: CreedPool;
  readonly params: PromoteParams;
  readonly now: number;
  readonly table: FaceTable;
  /** 当前核心集里的 creed id（判「换核」用；缺省＝空集，即这一轮从零建核）。 */
  readonly currentCoreIds?: readonly string[];
  /** 只跑这些面（缺省＝表里的全部面）。 */
  readonly faceIds?: readonly string[];
}

/** 一条被顶掉的旧核。 */
export interface SupersededItem {
  readonly creedId: string;
  readonly by: string;
  readonly face: string;
}

/** `electCoresByFace` 的读数（`pool` 是换核之后的新池）。 */
export interface ElectCoresReading {
  readonly pool: CreedPool;
  readonly core: {
    readonly creedIds: readonly string[];
    readonly entryIds: readonly string[];
    readonly pegIds: readonly string[];
    readonly updatedAt: number;
  };
  readonly faces: readonly FaceElection[];
  readonly successions: readonly CreedSuccession[];
  readonly superseded: readonly SupersededItem[];
  readonly emptyFaces: readonly string[];
}

function requireParams(params: PromoteParams): void {
  if (!isRecord(params)) fail(`electCoresByFace.params 须为对象：${JSON.stringify(params)}`);
  for (const key of ['supportsLead', 'countersMax', 'holdDays', 'coresPerFace', 'daySeconds'] as const) {
    const value = params[key];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      fail(`electCoresByFace.params.${key} 须为有限数：${JSON.stringify(value)}`);
    }
  }
}

/**
 * **按面选核 ＋ 换核**（纯函数）：
 * ```
 * ① 逐面跑 `electCoreOfFace`（该面够格者按三条依据比较，取第一为核）
 * ② 该面没选出核 ⇒ 面空着（不撤既有核：撤核归 creed-demote 的「30 天没用」那条路）
 * ③ 该面选出的核与当前核不同 ⇒ 换核：旧核 status:'superseded'＋supersededAt／supersededBy（不删），
 *    并写一条沿革记录（why 带把它顶掉的那些支持条目 id）
 * ④ 核心集＝当前核里没被顶掉的那些 ＋ 各面新胜者（按面顺序）
 * ```
 *
 * @throws 池／参数形状不对、当前核心集引用了查无此条的信念、同面边界三条依据全同
 */
export function electCoresByFace(request: ElectCoresRequest): ElectCoresReading {
  if (!isRecord(request)) fail(`electCoresByFace 入参须为对象：${JSON.stringify(request)}`);
  const { pool, params, table } = request;
  if (!isRecord(pool) || !Array.isArray(pool.items)) fail(`electCoresByFace.pool 须为 creed 池：${JSON.stringify(pool)}`);
  requireParams(params);
  if (!isRecord(table) || !Array.isArray(table.faces) || !(table.faceOfPeg instanceof Map)) {
    fail(`electCoresByFace.table 须为桩→面表（buildFaceTable 的产物）：${JSON.stringify(table)}`);
  }
  const now = request.now;
  if (typeof now !== 'number' || !Number.isFinite(now)) fail(`electCoresByFace.now 须为有限数：${JSON.stringify(now)}`);

  const currentCoreIds = request.currentCoreIds ?? [];
  if (!Array.isArray(currentCoreIds)) fail(`electCoresByFace.currentCoreIds 须为数组：${JSON.stringify(currentCoreIds)}`);
  const byId = new Map<string, CreedRecord>();
  for (const creed of pool.items) byId.set(creed.id, creed);
  const currentOfFace = new Map<string, string[]>();
  for (const creedId of currentCoreIds) {
    const creed = byId.get(creedId);
    if (creed === undefined) {
      fail(`当前核心集引用的信念不在池里：${JSON.stringify(creedId)}（不补、不当作已经掉了）`);
    }
    const face = faceOfPeg(creed.peg, table);
    const list = currentOfFace.get(face) ?? [];
    list.push(creedId);
    currentOfFace.set(face, list);
  }

  const faceIds = request.faceIds === undefined ? table.faces.map((row) => row.id) : [...request.faceIds];
  const faces: FaceElection[] = [];
  const successions: CreedSuccession[] = [];
  const superseded: SupersededItem[] = [];
  const emptyFaces: string[] = [];
  const coreOrder: string[] = [];
  const supersedeMarks = new Map<string, { readonly at: number; readonly by: string }>();

  for (const face of faceIds) {
    faceNameOf(face, table); // 面不在表里 ⇒ 抛（不静默跳过）
    const election = electCoreOfFace(face, pool.items, params, now, table);
    faces.push(election);
    const current = currentOfFace.get(face) ?? [];
    const winners = election.winners;
    if (winners.length === 0) {
      emptyFaces.push(face);
      for (const creedId of current) coreOrder.push(creedId); // 面空着 ⇒ 不撤既有核
      continue;
    }
    // 换核：当前核里不在胜者名单的，让位（不删）。
    for (const oldId of current) {
      if (winners.includes(oldId)) continue;
      const oldCreed = byId.get(oldId) as CreedRecord;
      const newCreed = byId.get(winners[0]) as CreedRecord;
      if (supersedeMarks.has(oldId)) continue;
      supersedeMarks.set(oldId, { at: now, by: newCreed.id });
      superseded.push(Object.freeze({ creedId: oldId, by: newCreed.id, face }));
      const pushing = newCreed.supports.filter((entryId) => !oldCreed.supports.includes(entryId));
      const oldLead = oldCreed.supports.length - oldCreed.counters.length;
      const newLead = newCreed.supports.length - newCreed.counters.length;
      const oldReading = election.items.find((item) => item.creedId === oldId);
      const pushingText = pushing.length === 0
        ? '（无新增支持条目——胜在 counters／since）'
        : pushing.join('、');
      const why = `面 ${face}（${election.faceName}）内选举：${[newCreed.id, `supports−counters=${String(newLead)}`].join(' ')}`
        + `、counters=${String(newCreed.counters.length)}、since=${new Date(newCreed.since).toISOString()}`
        + ` 胜过旧核 ${oldCreed.id}（supports−counters=${String(oldLead)}、counters=${String(oldCreed.counters.length)}、`
        + `since=${new Date(oldCreed.since).toISOString()}${oldReading === undefined ? '' : `；旧核本轮读数：${oldReading.why}`}）；`
        + `把它顶掉的那些支持条目：${pushingText}`;
      successions.push(Object.freeze({
        at: now,
        face,
        oldId: oldCreed.id,
        oldClaim: oldCreed.claim,
        oldSupports: oldLead,
        oldCounters: oldCreed.counters.length,
        newId: newCreed.id,
        newClaim: newCreed.claim,
        why,
      }));
    }
    for (const creedId of winners) coreOrder.push(creedId);
  }

  const creedIds: string[] = [];
  for (const creedId of coreOrder) if (!creedIds.includes(creedId)) creedIds.push(creedId);
  const entryIds: string[] = [];
  const pegIds: string[] = [];
  for (const creedId of creedIds) {
    const creed = byId.get(creedId);
    if (creed === undefined) fail(`核心集引用的信念不在池里：${JSON.stringify(creedId)}（不补、不猜）`);
    for (const entryId of creed.supports) if (!entryIds.includes(entryId)) entryIds.push(entryId);
    if (!pegIds.includes(creed.peg)) pegIds.push(creed.peg);
  }

  const items = supersedeMarks.size === 0
    ? pool.items
    : pool.items.map((creed) => {
      const mark = supersedeMarks.get(creed.id);
      return mark === undefined
        ? creed
        : Object.freeze({
          ...creed,
          status: 'superseded' as const,
          supersededAt: mark.at,
          supersededBy: mark.by,
        });
    });
  const nextPool: CreedPool = supersedeMarks.size === 0
    ? pool
    : Object.freeze({
      items: Object.freeze(items),
      guesses: pool.guesses,
      ...(successions.length === 0 && pool.successions === undefined
        ? {}
        : { successions: Object.freeze([...(pool.successions ?? []), ...successions]) }),
      updatedAt: now,
    });

  return Object.freeze({
    pool: nextPool,
    core: Object.freeze({
      creedIds: Object.freeze(creedIds),
      entryIds: Object.freeze(entryIds),
      pegIds: Object.freeze(pegIds),
      updatedAt: now,
    }),
    faces: Object.freeze(faces),
    successions: Object.freeze(successions),
    superseded: Object.freeze(superseded),
    emptyFaces: Object.freeze(emptyFaces),
  });
}

/**
 * **升核心（面内选举）**〔R61b〕：`electCoresByFace` 的读数形态（旧调用点的 `items`／`promoted`／`core` 照旧）。
 *
 * @throws 第 4 参缺（桩→面表是判「哪个面」的唯一来源）、或 ③ 里列的任何一条
 */
export function promoteCore(
  pool: CreedPool,
  params: PromoteParams,
  now: number,
  table?: FaceTable,
  currentCoreIds: readonly string[] = [],
): PromoteReading {
  if (table === undefined) {
    fail('promoteCore 缺第 4 参「桩→面表」（核心位置按面算：12 面各 1 条，没有映射就判不出这条信念属于哪个面）'
      + '——由调用方从 app/data/motifs.json 用 buildFaceTable() 造好注入');
  }
  const elected = electCoresByFace({ pool, params, now, table, currentCoreIds });
  const items: PromoteReadingItem[] = [];
  for (const face of elected.faces) for (const item of face.items) items.push(item);
  const byId = new Map(pool.items.map((creed) => [creed.id, creed]));
  const promoted = elected.faces.flatMap((face) => face.winners.map((creedId) => {
    const creed = byId.get(creedId);
    if (creed === undefined) fail(`胜出的信念不在池里：${JSON.stringify(creedId)}`);
    return Object.freeze({ creedId, peg: creed.peg, face: face.face, entryIds: creed.supports });
  }));
  return Object.freeze({
    items: Object.freeze(items),
    promoted: Object.freeze(promoted),
    core: elected.core,
    faces: Object.freeze(elected.faces),
    pool: elected.pool,
    successions: elected.successions,
    superseded: elected.superseded,
    emptyFaces: elected.emptyFaces,
  });
}
