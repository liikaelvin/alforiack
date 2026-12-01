/**
 * core/memory/append-only.ts —— 〔H325〕**追加即定稿（append-only）：纠正只能新增**
 *
 * 所有者裁定（逐字）：「已经整理过就别动了。比特币区块链听过吗」——历史不可改写，纠正只能追加一条新记录，
 * 指向旧的条目身份；被纠正的那条**一个字都不改**（摘要、桩、`at`、`ties` 全留原样）。
 *
 * 本件的边界（H325 只到这一步，**不接产品调用点**）：
 * - 只提供 `appendCorrection()` 与纠正记录的**形状**（`TidyCorrection`）＋校验；
 * - 不读盘、不写盘、不读时钟（`at` 由调用方给）；纯进纯出，与 `topic-store.ts` 同一口径；
 * - **留给谁调**：① 未来的「纠正」入口（人说「刚才那条记错了」时的写入口）应在 `topic-store.ts:toDiskShape`／
 *   `fromDiskShape` 扩一栏 `corrections` 之后，把本函数返回的库交给 `writeTopicStore`；
 *   ② 在那之前，`corrections` 只在内存里存在——`toDiskShape` 不写这一栏，所以**不要**在还没扩 schema 时
 *   把本函数的结果直接落盘（会被无声丢弃）；③ 检索／摘要投影若要显示「已被纠正」，读 `correctionsOf(store)`。
 *
 * 为什么纠正不能就地改：库的 sha256 是「整理过就别动」的唯一凭据（见 `app/reports/h325-append-only.md`
 * 的三跑 sha 对照表）。就地改一个字段 ⇒ 一次重跑就能改变历史，凭据随之归零；追加一条记录不动历史，
 * 库的既有字节因此可复算、可对照。
 */
import { tidyEntryIdentityOf, tidyStoreIdentities } from './topic-agent.js';
import type { TidyStore } from './topic-agent.js';

/** 一条纠正记录（**只带这四样**：指向谁、为什么、什么时候、这是什么）。 */
export interface TidyCorrection {
  readonly kind: 'correction';
  /** 被纠正的旧条目身份键（`topic-agent.ts:tidyEntryIdentityOf`；必须在库里真实存在）。 */
  readonly targetIdentity: string;
  /** 纠正理由（人话；非空）。 */
  readonly reason: string;
  /** 追加这条记录的时刻（epoch 毫秒；本件不读时钟，由调用方给）。 */
  readonly at: number;
}

/** 能挂纠正记录的库：话题库（三池）＋ 可选的 `corrections`（缺省＝没有纠正记录）。 */
export interface TidyStoreWithCorrections extends TidyStore {
  readonly corrections?: readonly TidyCorrection[];
}

/** `appendCorrection()` 的入参（形状即 `TidyCorrection` 去掉 `kind`）。 */
export interface AppendCorrectionRequest {
  readonly targetIdentity: string;
  readonly reason: string;
  readonly at: number;
}

function fail(message: string): never {
  throw new Error(`append-only: ${message}`);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requireText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

/** 库里的纠正记录（缺字段 ⇒ 空表；形状不对 ⇒ 抛，不猜）。 */
export function correctionsOf(store: TidyStore | TidyStoreWithCorrections | unknown): readonly TidyCorrection[] {
  if (!isRecord(store)) fail(`correctionsOf.store 须为库：${JSON.stringify(store)}`);
  const raw = store.corrections;
  if (raw === undefined) return Object.freeze([] as TidyCorrection[]);
  if (!Array.isArray(raw)) fail(`correctionsOf.store.corrections 须为数组：${JSON.stringify(raw)}`);
  return Object.freeze(raw.map((item, index) => {
    const where = `corrections[${String(index)}]`;
    if (!isRecord(item)) fail(`${where} 须为对象：${JSON.stringify(item)}`);
    if (item.kind !== 'correction') fail(`${where}.kind 须为 'correction'：${JSON.stringify(item.kind)}`);
    if (typeof item.at !== 'number' || !Number.isFinite(item.at)) fail(`${where}.at 须为有限数：${JSON.stringify(item.at)}`);
    return Object.freeze({
      kind: 'correction' as const,
      targetIdentity: requireText(item.targetIdentity, `${where}.targetIdentity`),
      reason: requireText(item.reason, `${where}.reason`),
      at: item.at,
    });
  }));
}

/** 库里是否有这个身份（桩条目／未成条池／太泛池任一处；校验纠正的指向用）。 */
export function identityExists(store: TidyStore | TidyStoreWithCorrections, identity: string): boolean {
  const wanted = requireText(identity, 'identityExists.identity');
  return tidyStoreIdentities(store as TidyStore).has(wanted);
}

/**
 * 身份键的**往返复核**：把 `段#尾` 拆回（段, 句序号／句群键）再交给 `tidyEntryIdentityOf` 重算一次。
 * 三种合法形态都覆盖：`A#1#3,4`（句序号）、`A#1#群19,20`（旧待定池迁移来的太泛项）、`A#1#`（只知道段）。
 * 拆不出来 ⇒ 返回空串（调用方据此报错，不猜）。
 */
function roundTripIdentity(identity: string): string {
  const cut = identity.lastIndexOf('#');
  if (cut <= 0) return '';
  const segmentId = identity.slice(0, cut);
  const tail = identity.slice(cut + 1);
  if (segmentId.trim() === '' || /\s/.test(segmentId)) return '';
  if (tail === '') return tidyEntryIdentityOf({ segmentId, sentences: [] });
  if (/^\d+(,\d+)*$/.test(tail)) {
    const sentences = tail.split(',').map(Number);
    if (sentences.some((seq) => !Number.isInteger(seq) || seq < 1)) return '';
    return tidyEntryIdentityOf({ segmentId, sentences });
  }
  if (tail.startsWith('群') && tail.length > 1) {
    return tidyEntryIdentityOf({ segmentId, sentences: [], groupKey: tail.slice(1) });
  }
  return '';
}

/**
 * **追加一条纠正记录**（append-only 的唯一写入口）：
 * ```
 * 旧条目：一字不动（不进这个函数的作用范围——本函数只往库上挂一条新记录）
 * 新记录：{ kind:'correction', targetIdentity, reason, at }   ← 只有这四样
 * 校验：  targetIdentity 必须真实存在（不存在 ⇒ 抛，不建悬空指针）
 * ```
 * 返回新库（入参不动）与这条记录本身；同一身份可以被纠正多次（每次各追加一条，历史按顺序留着）。
 */
export function appendCorrection(
  store: TidyStore | TidyStoreWithCorrections,
  request: AppendCorrectionRequest,
): { readonly store: TidyStoreWithCorrections; readonly correction: TidyCorrection } {
  if (!isRecord(store) || !Array.isArray(store.pegs)) fail(`appendCorrection.store 须为库：${JSON.stringify(store)}`);
  if (!isRecord(request)) fail(`appendCorrection.request 须为对象：${JSON.stringify(request)}`);
  const targetIdentity = requireText(request.targetIdentity, 'appendCorrection.targetIdentity');
  const reason = requireText(request.reason, 'appendCorrection.reason');
  if (typeof request.at !== 'number' || !Number.isFinite(request.at)) {
    fail(`appendCorrection.at 须为有限数：${JSON.stringify(request.at)}`);
  }
  // 身份键的**形状**先复核一遍（三种形态：`段#句序号,…`／`段#群<groupKey>`／`段#`；与 `tidyEntryIdentityOf` 往返一致），
  // 再问库里有没有——形状都不对就不用问库，免得拿一段乱码去配一条不相干的旧条目。
  const identityKeyOk = roundTripIdentity(targetIdentity) === targetIdentity;
  if (!identityKeyOk) fail(`appendCorrection.targetIdentity 不是合法的条目身份键（A#1#3,4 这种）：${JSON.stringify(targetIdentity)}`);
  if (!tidyStoreIdentities(store).has(targetIdentity)) {
    fail(`appendCorrection.targetIdentity 在库里不存在（不建悬空指针）：${JSON.stringify(targetIdentity)}`);
  }
  const before = correctionsOf(store);
  const correction: TidyCorrection = Object.freeze({
    kind: 'correction' as const,
    targetIdentity,
    reason,
    at: request.at,
  });
  return Object.freeze({
    store: Object.freeze({ ...store, corrections: Object.freeze([...before, correction]) }) as TidyStoreWithCorrections,
    correction,
  });
}
