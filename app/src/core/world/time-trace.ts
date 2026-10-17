/**
 * core/world/time-trace.ts —— **时间贯穿·处处留痕（最小集）**（`impl-time-trace`）
 *
 * ## 只做三件事（口径见 `app/reports/time-rollback-design.md` §1–§3；`team/spec-time-traceability.md` P-5/P-6/P-7）
 * 1. **处处留痕**：每条记录带 `atEpochSeconds`（真实 epoch 秒）＋ `source`（写入口 id）＋
 *    `actor`（谁）＋ `prevFingerprint`（本处上一条的链指纹）＋ `entryHash`（本条的链指纹）。
 *    M（最小字段）逐字照 §1 L11；**纯新增**，不改任何既有键（同 `world-persist.ts` L13–L15 口径）。
 * 2. **只增锚点**：`lastAppliedAnchorAt`（state）与 `atEpochSeconds`（ledger 逐条）**只增不减**；
 *    倒流的时刻**照原样记下**（不静默吞掉，铁则 4），但**不推进**锚点（`advanceEventChain` 同口径）。
 * 3. **回滚＝留证据**：`detectRollback` 只**判定并指名**，**不惩罚、不自动修复、不清零**（铁则 5／§4-①）。
 *
 * ## 明确不做（§3 逐字）
 * ⛔ **不加密锁死用户文件**（状态文件是用户的）；⛔ **不做隐写**；⛔ **不搞严防死守**
 * （不拒绝启动、不熔断、不覆盖回用户修改）⇒ 本模块**没有**任何拒绝启动／熔断分支，
 * `detectRollback` 返回判定而不是抛错。
 *
 * ## 链指纹的诚实边界（§2 共同前提）
 * 复用 `core/compile/fingerprint.ts` 的 `fnv1a64`——它**自标不是密码学哈希**（该件 L12–L13，
 * 本设计 L32 已引）⇒ 本模块**不承诺抗伪造**，只承诺「**伪造要动手，动手必留差**」。
 * **不升级为密码学哈希**（升级＝引依赖＝权限问题，`world-persist` 同族约束）。
 *
 * ## 只读钟（P-3／铁则 3）
 * 本模块**不读钟**：`atEpochSeconds` 一律由调用方（事件入口，读钟恰一次）传入。
 * ⇒ 与「不自走定时器、不轮询」的既有机检口径（`check-event-driven.mjs` 判据 2）不冲突。
 *
 * ## 落盘边界（**留给所有者裁，本单不裁**）
 * `design §4-②`（外部锚放在哪／是否新建文件）**未裁** ⇒ 本模块**全部是纯函数**，
 * **一个字节都不落盘**；"只增锚点"只活在调用方持有的 `TimeTraceState` 里（如实申报：重启即丢）。
 *
 * ## ⚠️ 为什么链指纹函数是**注入**的（不是 import 的）—— 一条实跑抓出来的不变量
 * 本模块**零 import**（纯独立件）。原实现曾 `import { canonicalize, fnv1a64 } from '../compile/fingerprint.js'`，
 * 被 `app/selfcheck/check-invariants-world.mjs` **判据 INV-034／035** 当场报红：
 * 「世界→角色＝["core\world\time-trace.ts -> ../compile/fingerprint.js"]」（该判据要求 `worldToRole` 为空）。
 * ⇒ 哈希函数改为**调用方注入**（`TraceHasher`），口径**没收窄**：`compile/fingerprint.ts` 的
 * `fnv1a64`／`canonicalize` 仍由调用方（本单＝`app/selfcheck/check-time-trace.mjs`）**逐字传进来**，
 * 自检照样能被独立重算。**如实申报**：注入后本模块不自带哈希 ⇒ 换一个 `hash` 就是另一条链。
 */

/** **创世链头**：尚无上一条时的 `prevFingerprint`（照 `fingerprintOf` 的字面形状，**不是**密码学常量）。 */
export const GENESIS_CHAIN_HEAD = 'fnv1a64:0000000000000000';

/**
 * **链指纹函数对**（由调用方注入；本模块**零 import**，见文件头「为什么是注入的」）。
 * 口径＝`core/compile/fingerprint.ts` 的 `fnv1a64`（16 位十六进制）＋ `canonicalize`（键排序规范化）。
 */
export interface TraceHasher {
  /** 规范化序列化（与键插入顺序无关）。 */
  readonly canonicalize: (value: unknown) => string;
  /** 16 位十六进制滚动哈希。 */
  readonly hashBody: (text: string) => string;
}

/** 谁在写（§1 L11 的 `actor`；三者并列，不多不少）。 */
export type TraceActor = '使用者' | '宿主' | '系统';

/** **一条留痕**（只增不删；`atEpochSeconds` 逐条照记，含倒流的那些）。 */
export interface TimeTraceEntry {
  /** 本次时刻（真实 epoch 秒，由调用方读钟一次后传入；取值非法 ⇒ 拒绝写入，见 `appendTrace`）。 */
  readonly atEpochSeconds: number;
  /** 写入口 id（如 `POST /init/confirm`）——**谁写**。 */
  readonly source: string;
  /** 谁（使用者／宿主／系统）——**据何写**的那一侧。 */
  readonly actor: TraceActor;
  /** 本处**上一次**的链指纹（首条＝`GENESIS_CHAIN_HEAD`）。 */
  readonly prevFingerprint: string;
  /** 本条链指纹 `h_n = fnv1a64(canonicalize({…本条M, prev: h_{n-1}}))`（§2-①）。 */
  readonly entryHash: string;
}

/** 留痕账本（不可变式：每次返回**新数组**，旧数组一字不动）。 */
export type TimeTraceLedger = readonly TimeTraceEntry[];

/** **只增锚点**的载体（`lastAppliedAnchorAt` 只增；`entryCount`／`chainHead` 是"照镜子"读数）。 */
export interface TimeTraceState {
  /** 已应用的**最大**时刻（真实 epoch 秒）——**只增不减**；倒流时**原样保留**，不回拨。 */
  readonly lastAppliedAnchorAt: number;
  /** 账本条数（≥0；"只增计数器"§2-②的读数；**变小＝确定回滚**，由 `detectRollback` 指名）。 */
  readonly entryCount: number;
  /** 链头（末条的 `entryHash`；空账本＝`GENESIS_CHAIN_HEAD`）。 */
  readonly chainHead: string;
}

/** 回滚**判定**（**只指名、不惩罚**；§2 三招各自对应一种 `kind`）。 */
export interface RollbackVerdict {
  /** 未发现回滚。 */
  readonly rolledBack: boolean;
  /** 命中的判据（`none` 时其余字段为 `null`）。 */
  readonly kind:
    | 'none'
    | 'chain-break'
    | 'time-rewind'
    | 'count-rewind'
    | 'anchor-beyond-chain'
    | 'chain-head-mismatch';
  /** 命中的**位置**（第几条，0 基；`none` 时 `null`）。 */
  readonly atEntry: number | null;
  /** 按判据该是什么（`none` 时 `null`）。 */
  readonly expected: string | null;
  /** 盘上／账上实际是什么（`none` 时 `null`）。 */
  readonly found: string | null;
}

/** 空账本（链头＝创世链头）。 */
export function emptyTraceLedger(): TimeTraceLedger {
  return [];
}

/** 从零建锚点载体。**起始锚点必须合法**（不发明 0 充当"没有时刻"，`time-rollback-design.md` §1 口径）。 */
export function createTraceState(initialAnchorAt: number): TimeTraceState {
  assertValidAt(initialAnchorAt);
  return { lastAppliedAnchorAt: initialAnchorAt, entryCount: 0, chainHead: GENESIS_CHAIN_HEAD };
}

function assertValidAt(atEpochSeconds: number): void {
  if (!Number.isFinite(atEpochSeconds) || atEpochSeconds <= 0) {
    throw new Error(`时刻非法（必须是有限正数）：${String(atEpochSeconds)} —— 不发明时刻`);
  }
}

/** 时刻的链指纹：`h_n = fnv1a64(canonicalize({at, source, actor, prev}))`（§2-①逐字）。 */
export function entryHashOf(
  hash: TraceHasher,
  input: { readonly atEpochSeconds: number; readonly source: string; readonly actor: TraceActor },
  prevFingerprint: string,
): string {
  return `fnv1a64:${hash.hashBody(
    hash.canonicalize({
      atEpochSeconds: input.atEpochSeconds,
      source: input.source,
      actor: input.actor,
      prev: prevFingerprint,
    }),
  )}`;
}

/** 追加一条留痕（**只增**：返回新数组，输入数组一字不动）。 */
export function appendTrace(
  hash: TraceHasher,
  ledger: TimeTraceLedger,
  input: { readonly atEpochSeconds: number; readonly source: string; readonly actor: TraceActor },
): { readonly ledger: TimeTraceLedger; readonly entry: TimeTraceEntry } {
  assertValidAt(input.atEpochSeconds);
  if (input.source === '') throw new Error('写入口 id 不得为空（处处留痕：必须说明谁写）');
  const previous = ledger.length === 0 ? GENESIS_CHAIN_HEAD : (ledger[ledger.length - 1] as TimeTraceEntry).entryHash;
  const entry: TimeTraceEntry = {
    atEpochSeconds: input.atEpochSeconds,
    source: input.source,
    actor: input.actor,
    prevFingerprint: previous,
    entryHash: entryHashOf(hash, input, previous),
  };
  return { ledger: [...ledger, entry], entry };
}

/** 把锚点推进到该时刻——**只增不减**：倒流时**原样返回**（不推进、不回拨），异常由 `detectRollback` 指名。 */
export function advanceAnchor(state: TimeTraceState, atEpochSeconds: number): TimeTraceState {
  assertValidAt(atEpochSeconds);
  if (atEpochSeconds <= state.lastAppliedAnchorAt) return state;
  return { ...state, lastAppliedAnchorAt: atEpochSeconds };
}

/** 追一条留痕并同步锚点／条数／链头（调用方一步一步来也可，本函数是那三步的合并版）。 */
export function appendAndAdvance(
  hash: TraceHasher,
  ledger: TimeTraceLedger,
  state: TimeTraceState,
  input: { readonly atEpochSeconds: number; readonly source: string; readonly actor: TraceActor },
): { readonly ledger: TimeTraceLedger; readonly state: TimeTraceState } {
  const appended = appendTrace(hash, ledger, input);
  const advanced = advanceAnchor(state, input.atEpochSeconds);
  return {
    ledger: appended.ledger,
    state: { ...advanced, entryCount: appended.ledger.length, chainHead: appended.entry.entryHash },
  };
}

const NO_ROLLBACK: RollbackVerdict = { rolledBack: false, kind: 'none', atEntry: null, expected: null, found: null };

/**
 * 回滚判定（§2 三招；**只指名、不惩罚、不自动修复**）。
 * 顺序＝① 链断 → ② 时刻回退 → ③ 计数回退 → ④ **链头对不上** → ⑤ 锚在链外（盘被回滚到锚之前）。
 *
 * ⚠️ **顺序是判据的一部分**（`impl-time-trace` 实跑所见，记在报告里）：④ 必须**早于** ⑤。
 * 理由：任何**真**回滚都会同时把"链上最大时刻"拖到锚点之前（⑤ 的判据），若 ⑤ 先跑，
 * ④ 就永远轮不到 ⇒ "账条数没变而链头对不上"这种**局部篡改**会被误报成"整个被回滚到锚之前"
 * （两种处置不同，§2-②）。④ 直接比 `state.chainHead` ↔ 链上末条，是不依赖时刻的**直接完整性核对**。
 */
export function detectRollback(hash: TraceHasher, ledger: TimeTraceLedger, state: TimeTraceState): RollbackVerdict {
  const broken = firstChainBreak(hash, ledger);
  if (broken !== null) return broken;
  const rewound = firstTimeRewind(ledger);
  if (rewound !== null) return rewound;
  if (state.entryCount > ledger.length) {
    return {
      rolledBack: true,
      kind: 'count-rewind',
      atEntry: ledger.length,
      expected: `账条数 ≥ ${String(state.entryCount)}（只增计数器不回退）`,
      found: String(ledger.length),
    };
  }
  const head = ledger.length === 0 ? GENESIS_CHAIN_HEAD : (ledger[ledger.length - 1] as TimeTraceEntry).entryHash;
  if (head !== state.chainHead) {
    return { rolledBack: true, kind: 'chain-head-mismatch', atEntry: ledger.length - 1, expected: state.chainHead, found: head };
  }
  const lastAt = ledger.length === 0 ? 0 : (ledger[ledger.length - 1] as TimeTraceEntry).atEpochSeconds;
  if (lastAt < state.lastAppliedAnchorAt) {
    return {
      rolledBack: true,
      kind: 'anchor-beyond-chain',
      atEntry: ledger.length,
      expected: `链上最大时刻 ≥ 锚点 ${String(state.lastAppliedAnchorAt)}`,
      found: String(lastAt),
    };
  }
  return NO_ROLLBACK;
}

/** 从链头顺序重算，逐步比 `entryHash`（§2-①「怎么检测」逐字：链在第 k 条断 ⇒ 指名第 k 条之后）。 */
function firstChainBreak(hash: TraceHasher, ledger: TimeTraceLedger): RollbackVerdict | null {
  let previous = GENESIS_CHAIN_HEAD;
  for (let index = 0; index < ledger.length; index += 1) {
    const entry = ledger[index] as TimeTraceEntry;
    const expected = entryHashOf(hash, entry, previous);
    if (entry.entryHash !== expected || entry.prevFingerprint !== previous) {
      return {
        rolledBack: true,
        kind: 'chain-break',
        atEntry: index,
        expected,
        found: entry.entryHash,
      };
    }
    previous = entry.entryHash;
  }
  return null;
}

/** 时刻回退：某条 `at` 小于它**前一条**（铁则 4：倒流不得静默）。 */
function firstTimeRewind(ledger: TimeTraceLedger): RollbackVerdict | null {
  for (let index = 1; index < ledger.length; index += 1) {
    const previous = (ledger[index - 1] as TimeTraceEntry).atEpochSeconds;
    const current = (ledger[index] as TimeTraceEntry).atEpochSeconds;
    if (current < previous) {
      return {
        rolledBack: true,
        kind: 'time-rewind',
        atEntry: index,
        expected: `≥ ${String(previous)}（时刻只增）`,
        found: String(current),
      };
    }
  }
  return null;
}
