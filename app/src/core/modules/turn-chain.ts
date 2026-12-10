/**
 * core/modules/turn-chain.ts —— **把 8 段挂进 main 的分派表**（S1）
 *
 * ## 这一层做什么
 * 把 `core/turn-segment-bodies.ts` 的 8 个段落体包成 main 能登记的模块（`on:['user.said']`，由 `wireTriggerModule`
 * 折到承载信号 `turn.open`），逐个 `main.register` —— 于是**分派表里看得见每一段**，`pump()` 的
 * `processed[].modules` 上就是 8 段的**真实执行序**（不是从别处的结论推的）。
 *
 * ## 三条硬口径（所有者裁定）
 * 1. **每段只做自己那段**：模块之间不直接调用，只经缓存片区交接
 *    （上游写 `cache/<段 id>.json`，下游只 `cache.read(<上游 id>)`）。
 * 2. **链断必报模块名**：第 n 段跑之前先看第 n−1 段**本信号 seq** 的记录；没有 ⇒ 当场抛
 *    `[turn-chain] 段「…」链断：上游模块「…」…`（点名，不静默跳过、不拿空对象顶）。
 * 3. **链尾有守卫**：每一段都写自己的片区，最后 `turn-chain` 模块核对 8 片齐全并复述顺序
 *    ⇒ **注销任一段（含最后一段）都会红，且报出缺的是哪个模块**。
 *
 * ## 本层不做什么
 * - 不写判定、不造数值、不碰落盘：段的入参来自信号载荷 `turnSegments.<段 id>`（调用方给）＋上游片区；
 *   段落体缺依据一律 `status:'missing'`（见 `turn-segments.ts`）。
 * - 不替 `turn`（入口模块）出话：说话段要的出话体由入口注入，不吃 `turn` 的内部实现。
 *
 * ## 〔H33·A2〕依赖只由装配方给：`ports` 缺注入的处置（试点后收窄，理由写在这里）
 * 本单先试过「`ports` 缺 ⇒ 段 handle 一进场就抛」。实测**不行**：产品 `/turn` 的 `user.said` 是经
 * `createWiredMain` 的段 handle 跑的（`adapters/ui-api-wired.ts` 的 `createSignalBridge` 不注入 `TurnChainPorts`），
 * 一抛就把 `POST /turn` 打成 500（`gate` S3 实测 `ROUTES FAIL 28/29`）。
 * 收窄后的口径：`ports` 缺 ⇒ 按**空能力集**处理，但**不是静默兜底**——每个要端口的段都以
 * `status:'missing'` 落自己的片区，`gaps` 里**逐字点名缺哪个端口**（`port:appraise`／`port:compose`／
 * `wallSemantic`）；守卫片区另有 `vacuous:true` 一格。⇒ 「缺注入」在读数里看得见，且不把整轮对话打死。
 * `TurnChainPorts` 里的某一格没给，与上面同一条口径（点名缺项，不发明实现）。
 */
import type { HandlerOutput, TriggerModuleSpec } from '../main.js';
import {
  TURN_SEGMENT_IDS,
  TURN_SEGMENTS,
  turnSegmentOf,
  type SegmentRunResult,
  type SegmentStatus,
  type SegmentUpstream,
  type TurnChainPorts,
  type TurnSegmentId,
} from '../turn-segment-bodies.js';

/** 每段片区记录的 `schema`（判据按它读，别按「有文件」算）。 */
export const TURN_SEGMENT_SCHEMA = 'turn-segment/1';
/** 链尾守卫的模块 id 与片区名。 */
export const TURN_CHAIN_GUARD_ID = 'turn-chain';
/**
 * 〔H39·FC〕**六片区**（C① 的判据面）：`h39-C.md:1` 的判据原文逐字
 * 「六片区（wall→appraisal→emotion→expression→speech→turn-write）每轮是否都 produced」。
 * ⚠️ 这六片**不含** `affection`（它是第 7 段）：名单照判据原文抄，不按 `TURN_SEGMENTS` 截前六段推。
 */
export const TURN_SIX_REGIONS: readonly TurnSegmentId[] = ['wall', 'appraisal', 'emotion', 'expression', 'speech', 'turn-write'];
/** 链尾守卫片区记录的 `schema`。 */
export const TURN_CHAIN_SCHEMA = 'turn-chain/1';

/**
 * 〔H35·F5〕**装配侧喂入参**：六段要的那一层入参（等价于信号载荷里的 `turnSegments.<段 id>`）
 * 由**装配点**按信号算好交进来。
 *
 * 为什么要有这一格：产品 `/turn` 的信号载荷只带 `sentence`／`who`／`messageId`／截止时刻，
 * 六段需要的断面数值（情绪逐维／静息／表达基线／记忆库…）载荷里没有 ⇒ 只能由装配点从数据件＋断面
 * 读出来喂；模块层不读盘、不自定位（铁律 3）。
 * 优先级：信号载荷 `turnSegments[id]`（调用方显式给）**优先**；载荷没给才用这里给的。
 * **缺这一格／返回 `null` ⇒ 与改前逐字相同**（该段记 `missing` 并点名缺哪一项，不发明值）。
 */
export type TurnChainInputs = Readonly<Record<string, Readonly<Record<string, unknown>> | undefined>>;
export type TurnChainInputsOf = (context: {
  readonly seq: number;
  readonly now: number;
  readonly payload: Readonly<Record<string, unknown>>;
}) => TurnChainInputs | null;

/** 一条「本段读了哪个上游片区」的读数（写进本段片区＝下游从片区读的**物证**）。 */
export interface SegmentRead {
  readonly segment: TurnSegmentId;
  readonly status: SegmentStatus;
  /** 上游那一条 `out` 的键（`null` 的 `out` ⇒ 空表），供判据看「读到的是内容还是空」 */
  readonly outKeys: readonly string[];
}

/**
 * 〔H39·FB·B5〕**读到但没读成的那一条**（写进本段片区）：`upstreamOf` 对所有非相邻上游是 `continue` 的，
 * 改前这一跳**不留任何读数**（审计 `h39-B.md:50`：唯一的静默退化路径）。改后每次跳过都记一行：
 * 哪个上游、为什么（片区不在／还停在旧 seq／形状不符），带原样读数。
 */
export interface SegmentReadSkip {
  readonly segment: TurnSegmentId;
  /** 跳过的三型（与链断三型同一套词）。 */
  readonly kind: 'absent' | 'stale' | 'shape';
  /** 原样读数（例：`seq=99（本轮 103）`／`schema="turn-segment/0"≠"turn-segment/1"`）。 */
  readonly detail: string;
}

/** `turn-chain` 的挂载选项（生产＝装配方给齐；判据用 `omit` 做负控制，不必改 dist）。 */
export interface TurnChainOptions {
  /**
   * 需要模型口／语义过滤的段走这里注入。**缺 ⇒ 按空能力集处理**：每个要端口的段落 `status:'missing'`
   * 并逐字点名缺哪个端口（不是静默兜底，见文件头「〔H33·A2〕」那一段）。
   */
  readonly ports?: TurnChainPorts;
  /**
   * 〔H35·F5〕六段入参的**装配侧来源**（见 `TurnChainInputsOf`）。缺 ⇒ 与改前逐字相同（记 `missing`）。
   * 本层不读盘、不自定位、不补默认值：装配给什么就用什么，没给就点名缺哪一项。
   */
  readonly inputs?: TurnChainInputsOf;
  /**
   * 故意**不登记**的段 id（**只给判据做负控制**：注销一段 ⇒ 链必须在下一段／守卫处真报错并点名）。
   * 生产路径不传。
   */
  readonly omit?: readonly string[];
}

/** 一段片区里的记录（落 `app/runtime/cache/<段 id>.json`）。 */
export interface TurnSegmentRecord {
  readonly schema: typeof TURN_SEGMENT_SCHEMA;
  readonly segment: TurnSegmentId;
  readonly label: string;
  readonly seq: number;
  readonly at: number;
  readonly status: SegmentStatus;
  readonly out: Readonly<Record<string, unknown>> | null;
  readonly gaps: readonly string[];
  /** 〔H35·F5〕本段**实际从上游片区读到的**那几条（按链序；空表＝它是链首或上游未跑）。 */
  readonly reads: readonly SegmentRead[];
  /** 〔H39·FB·B5〕本段**读到但没读成**的前序段（空表＝前面每段都读到了本轮记录）。 */
  readonly unread: readonly SegmentReadSkip[];
}

/**
 * 〔H39·FB·B5〕**链断分三型**（审计 `h39-B.md` B5：改前「旧 seq／片区不存在／形状坏」全压成一个 `null`，
 * `turn-chain.ts:113` ＋ `:110-111`，于是 R3a（旧 seq=99）与 R3b（片区不存在）回交**逐字相同**的话）：
 * - `absent`：片区不存在或片区里没有条目（读侧回 `null`）；
 * - `stale`：片区有记录，但 `seq` 不是本轮（**原样报出读到的是哪个 seq／at**）；
 * - `shape`：记录在、`seq` 也对，但 `schema`／`segment`／`status` 不符（点名哪一格不符）。
 * 三型的处置相同（都不放行、都不跨轮复用），差别只在校验与**回交原文**——判据不必再靠猜。
 */
export type SegmentRecordRead =
  | { readonly kind: 'ok'; readonly record: TurnSegmentRecord }
  | { readonly kind: 'absent'; readonly detail: string }
  | { readonly kind: 'stale'; readonly seq: number | null; readonly at: number | null; readonly detail: string }
  | { readonly kind: 'shape'; readonly detail: string };

/** 读某段在**指定信号**上的记录：三型分开（不猜、不跨信号复用、不把三种情形压成一个 `null`）。 */
function readSegmentRecord(read: (owner: string) => Readonly<Record<string, unknown>> | null, id: string, seq: number): SegmentRecordRead {
  const raw = read(id);
  if (raw === null) return { kind: 'absent', detail: `片区 ${JSON.stringify(id)} 不存在或没有条目（该段一次都没写过）` };
  if (raw['schema'] !== TURN_SEGMENT_SCHEMA) {
    return { kind: 'shape', detail: `schema=${JSON.stringify(raw['schema'])}≠${JSON.stringify(TURN_SEGMENT_SCHEMA)}` };
  }
  if (raw['segment'] !== id) return { kind: 'shape', detail: `segment=${JSON.stringify(raw['segment'])}≠${JSON.stringify(id)}` };
  const rawSeq = raw['seq'];
  const rawAt = raw['at'];
  if (rawSeq !== seq) {
    const shown = typeof rawSeq === 'number' ? String(rawSeq) : `（非数：${JSON.stringify(rawSeq)}）`;
    return {
      kind: 'stale',
      seq: typeof rawSeq === 'number' ? rawSeq : null,
      at: typeof rawAt === 'number' ? rawAt : null,
      detail: `seq=${shown}（本轮 ${String(seq)}）`,
    };
  }
  if (raw['status'] !== 'produced' && raw['status'] !== 'missing') {
    return { kind: 'shape', detail: `status=${JSON.stringify(raw['status'])}（只放行 'produced'／'missing'）` };
  }
  return { kind: 'ok', record: raw as unknown as TurnSegmentRecord };
}

/** 三型 → 回交里的一行原文（链断与「上游跳过」共用同一套词，判据读一处即可）。 */
function readoutOf(read: Exclude<SegmentRecordRead, { kind: 'ok' }>): { readonly kind: 'absent' | 'stale' | 'shape'; readonly detail: string } {
  if (read.kind === 'stale') return { kind: 'stale', detail: read.detail };
  if (read.kind === 'absent') return { kind: 'absent', detail: read.detail };
  return { kind: 'shape', detail: read.detail };
}

/** 链断的抛错原文（**按三型分别成句**，把读到的原样读数带出来；不合并成一句通用话）。 */
function chainBreakMessage(segment: { readonly id: TurnSegmentId; readonly label: string }, prevId: string, read: Exclude<SegmentRecordRead, { kind: 'ok' }>, seq: number): string {
  const head = `[turn-chain] 段「${segment.id}」（${segment.label}）链断：上游模块「${prevId}」在信号 seq=${String(seq)} 上`;
  if (read.kind === 'absent') {
    return `${head}没有记录（${read.detail}；该段未注册、未跑，或没把手交到本段；本段不替它补算、不跳过）`;
  }
  if (read.kind === 'stale') {
    const atText = read.at === null ? '' : `／at=${String(read.at)}`;
    return `${head}没有本轮的记录：片区里读到的是旧记录 ${read.detail}${atText}`
      + `（该段没跑、或还停在上一轮；本段不跨轮复用旧读数、不替它补算、不跳过）`;
  }
  return `${head}的记录形状不符：${read.detail}（本段不猜、不跳过）`;
}

/** 段 id → 它在链里的位置（守卫与上游交接都用这一份，不另写第二份顺序表）。 */
const ORDER: readonly TurnSegmentId[] = TURN_SEGMENT_IDS;

/**
 * 上游交接：只搬**本信号已跑过**的前序段的记录（不跨信号、不搬未来的段）。
 * 〔H39·FB·B5〕改前跳过的那几段**不留读数**（`if (record === null) continue;`，审计 `h39-B.md:50` 的
 * 「唯一静默退化路径」）；现在每次跳过都进 `unread`（哪段、三型中的哪型、原样读数），随本段片区落盘。
 */
function upstreamOf(read: (owner: string) => Readonly<Record<string, unknown>> | null, id: TurnSegmentId, seq: number): {
  readonly upstream: Readonly<Record<string, SegmentUpstream>>;
  readonly unread: readonly SegmentReadSkip[];
} {
  const at = ORDER.indexOf(id);
  const collected: Record<string, SegmentUpstream> = {};
  const unread: SegmentReadSkip[] = [];
  for (const prev of ORDER.slice(0, at < 0 ? 0 : at)) {
    const read_ = readSegmentRecord(read, prev, seq);
    if (read_.kind !== 'ok') {
      const { kind, detail } = readoutOf(read_);
      unread.push({ segment: prev, kind, detail });
      continue;
    }
    collected[prev] = { status: read_.record.status, out: read_.record.out };
  }
  return { upstream: collected, unread };
}

/** 显式入参：信号载荷 `turnSegments.<段 id>`（没有 ⇒ `null`，不造空对象冒充「给了」）。 */
function providedOf(payload: Readonly<Record<string, unknown>>, id: TurnSegmentId): Readonly<Record<string, unknown>> | null {
  const box = payload['turnSegments'];
  if (typeof box !== 'object' || box === null || Array.isArray(box)) return null;
  const row = (box as Readonly<Record<string, unknown>>)[id];
  if (typeof row !== 'object' || row === null || Array.isArray(row)) return null;
  return row as Readonly<Record<string, unknown>>;
}

/** 段模块的 handle：验收上游（链断必报名字）→ 跑本段（端口缺项由段自己点名）→ 只写自己的片区。 */
function segmentHandle(spec: TurnSegmentSpecLike, ports: TurnChainPorts, inputs: TurnChainInputsOf | undefined): TriggerModuleSpec['handle'] {
  return async ({ signal, cache, now }): Promise<HandlerOutput> => {
    const seq = signal.trace.seq;
    const index = ORDER.indexOf(spec.id);
    const prevId = index > 0 ? ORDER[index - 1] : null;
    // 〔H39·FB·B5〕相邻上游不合格 ⇒ 按**三型**分别成句（旧 seq 会把读到的 seq／at 原样报出来）
    const prevRead = prevId === null ? null : readSegmentRecord(cache.read, prevId, seq);
    if (prevId !== null && prevRead !== null && prevRead.kind !== 'ok') {
      throw new Error(chainBreakMessage({ id: spec.id, label: spec.label }, prevId, prevRead, seq));
    }
    // 〔H35·F5〕**下游从片区读**的物证：本段进来时把上游片区（本信号那条记录）的 status 与 out 键记下来。
    const { upstream, unread } = upstreamOf(cache.read, spec.id, seq);
    const reads: readonly SegmentRead[] = Object.entries(upstream).map(([segment, row]) => ({
      segment: segment as TurnSegmentId,
      status: row.status,
      outKeys: row.out === null ? [] : Object.keys(row.out),
    }));
    // 〔H35·F5〕入参来源：信号载荷显式给的优先；载荷没给才用装配侧 `inputs`（都没有 ⇒ `null`，段自己点名缺项）。
    const injected = inputs === undefined ? null : inputs({ seq, now, payload: signal.payload });
    const provided = providedOf(signal.payload, spec.id) ?? (injected === null ? null : (injected[spec.id] ?? null));
    // ── 段内异常的**归因**（`h27` S1 复核项 3）──────────────────────────────────────────────────
    // 改前：段体（含注入端口）抛错时，`pump()` 的 `error` 是端口原话（例：`模型口炸了`）——看不出是哪一段
    // 炸的，「可失败、可归因」只在「段没注册导致链断」这一种情况成立。
    // 改后：段内任何异常当场包一层并**点名模块 id 与段名**，原话原样留在后面（不吞、不改写原因）。
    let result: SegmentRunResult;
    try {
      result = await turnSegmentOf(spec.id).step({
        id: spec.id,
        signal: { seq, payload: signal.payload },
        now,
        upstream,
        provided,
        ports,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(
        `[turn-chain] 模块「${spec.id}」（段${spec.label}）段内失败：${message}`
          + `（信号 seq=${seq}；本段只做自己那段，失败不跳过、不拿上一轮读数顶；上游各段记录仍在各自片区）`,
      );
    }
    const record: TurnSegmentRecord = {
      schema: TURN_SEGMENT_SCHEMA,
      segment: spec.id,
      label: spec.label,
      seq,
      at: now,
      status: result.status,
      out: result.out,
      gaps: [...result.gaps],
      reads: [...reads],
      unread: [...unread],
    };
    return { patch: [{ owner: spec.id, data: { ...record } }], emits: [] };
  };
}

/** 只取本模块用得到的三个字段（避免把 `step` 也传出去）。 */
interface TurnSegmentSpecLike {
  readonly id: TurnSegmentId;
  readonly label: string;
}

/** 链尾守卫：8 段**本信号 seq** 的记录必须齐；缺谁就报谁（注销任一段都会在这里红）。 */
function guardHandle(): TriggerModuleSpec['handle'] {
  return async ({ signal, cache, now }): Promise<HandlerOutput> => {
    const seq = signal.trace.seq;
    const present: TurnSegmentId[] = [];
    const missing: string[] = [];
    // 〔H39·FB·B5〕缺段的回交按**三型**分别点名（旧 seq／片区不在／形状坏不再同一句话）
    for (const id of ORDER) {
      const read_ = readSegmentRecord(cache.read, id, seq);
      if (read_.kind === 'ok') { present.push(id); continue; }
      const { kind, detail } = readoutOf(read_);
      missing.push(`${id}（${kind}：${detail}）`);
    }
    if (missing.length > 0) {
      throw new Error(
        `[turn-chain] 链不完整：信号 seq=${seq} 的 8 段里有 ${String(missing.length)} 段没交本轮记录：${missing.join('；')}`
          + `（已有：${present.length === 0 ? '无' : present.join('→')}；缺段的模块未注册或未跑，本守卫不替它补）`,
      );
    }
    const statuses: Record<string, SegmentStatus> = {};
    const readsFrom: SegmentRead[] = [];
    for (const id of ORDER) {
      const read_ = readSegmentRecord(cache.read, id, seq);
      if (read_.kind !== 'ok') throw new Error(`[turn-chain] 链尾守卫内部错：${id} 刚判为 ok 又读不成（${read_.kind}）`);
      statuses[id] = read_.record.status;
      readsFrom.push({ segment: id, status: read_.record.status, outKeys: read_.record.out === null ? [] : Object.keys(read_.record.out) });
    }
    // ── 空转可见（`h27` S1 复核：产品路径 8 段全 `missing` 却"看起来"跑完了）─────────────────────
    // 改前：守卫只记 `statuses`，8 片齐但**一条都没算**时与"真算过"长得一样 ⇒ 要判断本链是否空转，
    //   得逐条去读 8 个片区文件。改后：把「哪几段真产出／哪几段只有缺项／本轮是否空转」直接写进守卫片区，
    //   **判据读一格就够**（`vacuous:true` ＝ 8 段全缺项，本轮链没算出任何东西）。
    // 只加读数，不改判定：该抛的条件（片区记录缺失）仍是上面那条，抛不抛与这格无关。
    const produced = ORDER.filter((id) => statuses[id] === 'produced');
    const notProduced = ORDER.filter((id) => statuses[id] === 'missing');
    // ── 〔H39·FC〕**六片区判据面**（审计 `h39-C.md:41` 第 3 项）────────────────────────────────
    // C① 的口径是「**六片区**每轮都 produced」，而上面那格 `vacuous` 只在 8 段**全**缺时才真 ⇒
    // 「六片里有 1～6 片没产出」在 `vacuous`／`notProduced` 里读不出来（六片以外还有 affection／memory-write
    // 两段常年不产出，`notProduced` 非空是常态 ⇒ 非空这件事本身说明不了六片）。
    // 改后：把这六片**单列两格**（`sixProduced`／`sixNotProduced`），缺哪片当场点名（含它的 status）。
    // **只加读数，不改判定**：上面那条抛错条件（片区记录缺失）与其触发时机一字未动，`vacuous` 的口径也一字未动。
    const sixProduced = TURN_SIX_REGIONS.filter((id) => statuses[id] === 'produced');
    const sixNotProduced = TURN_SIX_REGIONS
      .filter((id) => statuses[id] !== 'produced')
      .map((id) => `${id}（status=${String(statuses[id])}）`);
    return {
      patch: [{
        owner: TURN_CHAIN_GUARD_ID,
        data: {
          schema: TURN_CHAIN_SCHEMA,
          seq,
          at: now,
          segments: [...ORDER],
          statuses,
          /** 〔H35·F5〕守卫这一拍从八个片区读到的（status＋out 键）：链尾「读到上游」的物证。 */
          readsFrom,
          produced: [...produced],
          notProduced: [...notProduced],
          /** 8 段全 `missing` ⇒ 本轮链空转（不是"跑完了"）。判据：应当为 `false`。 */
          vacuous: produced.length === 0,
          /** 〔H39·FC〕C① 的判据面：六片区名单（一字取自 `h39-C.md` 的判据原文，**不含** `affection`）。 */
          sixRegions: [...TURN_SIX_REGIONS],
          /** 本轮真产出的六片区（应当恒等于 `sixRegions`）。 */
          sixProduced: [...sixProduced],
          /** 本轮没产出的六片区（点名到 status；空表＝六片齐）。 */
          sixNotProduced: [...sixNotProduced],
          /** 六片是否全 produced（**读数，不是抛错判据**：抛不抛仍只由上面的「记录缺失」决定）。 */
          sixVacuous: sixNotProduced.length > 0,
        },
      }],
      emits: [],
    };
  };
}

/**
 * 造 `turn-chain` 这批模块（8 段 ＋ 1 个链尾守卫），按链序返回。
 * `createWiredMain` 在 `diary` 之后、入口 `turn`（`triggers.extra`）之前逐个 `register`。
 */
export function createTurnChainSpecs(options: TurnChainOptions = {}): readonly TriggerModuleSpec[] {
  // 缺注入 ⇒ 空能力集（**不是静默兜底**：每个要端口的段都会把「缺哪个端口」写进自己的 gaps／片区，见文件头）。
  const ports: TurnChainPorts = options.ports ?? {};
  const omitted = new Set(options.omit ?? []);
  for (const id of omitted) turnSegmentOf(id); // 未知 id ⇒ 建库当场抛（不静默忽略拼错的负控制参数）
  const specs: TriggerModuleSpec[] = [];
  for (const segment of TURN_SEGMENTS) {
    if (omitted.has(segment.id)) continue;
    specs.push({
      id: segment.id,
      on: ['user.said'],
      requires: [...segment.requires],
      provides: [...segment.provides],
      handle: segmentHandle({ id: segment.id, label: segment.label }, ports, options.inputs),
    });
  }
  specs.push({
    id: TURN_CHAIN_GUARD_ID,
    on: ['user.said'],
    requires: TURN_SEGMENT_IDS.map((id) => `cache:${id}`),
    provides: [`cache:${TURN_CHAIN_GUARD_ID}.segments`],
    handle: guardHandle(),
  });
  return specs;
}

/** 链的读法（判据／报告用）：从 `pump()` 的 `processed[].modules` 里读 8 段的**实际出现序**。 */
export function turnChainOrderIn(modules: readonly string[]): {
  /** 实际出现过的段（按出现先后，不按声明序）。 */
  readonly seen: readonly string[];
  /** 缺哪几段（声明了但这条信号上没跑）。 */
  readonly missing: readonly TurnSegmentId[];
  /** 出现序是否与链序一致（含"缺段"时为 false）。 */
  readonly inOrder: boolean;
} {
  const seen = modules.filter((id) => (TURN_SEGMENT_IDS as readonly string[]).includes(id));
  const missing = TURN_SEGMENT_IDS.filter((id) => !seen.includes(id));
  const inOrder = missing.length === 0 && seen.length === TURN_SEGMENT_IDS.length && seen.every((id, i) => id === TURN_SEGMENT_IDS[i]);
  return { seen, missing, inOrder };
}
