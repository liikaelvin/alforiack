/**
 * adapters/expectation-chain-projection.ts —— 〔cutover〕**期待链 → 旧反馈台账的单向投影**
 *
 * 所有者口径（2026-12-02）：「承诺兑现渴望就是期待链……我只规定了怎么产生，原来的反馈依旧适用」。
 * ⇒ 生产只剩新链（`expectation-chains.json`）；旧 `expectations.json` 不再由“识别原话/摘要”写，
 *   只作为**只读投影**喂给 `expectation-wire.ts` 的兑现/信任/渴望反馈与 idle/blank 读口。
 *
 * 投影规则（不再自己识别、不再自己结账）：
 * - `open`     → `pending`
 * - `closed`   → `fulfilled`（`fulfilledAt = closedAt`）
 * - `abandoned`→ `missed`
 * - 已经有终态（fulfilled/missed）的记录保留终态，不被 open 覆盖；
 * - `dueAt` 取链的 `expiresAt`（30 天），`what` 取首个段点的事件，`family` 取主题。
 *
 * 本件只写 `expectations.json`；不写链、不调模型、不读 peg/index。
 */
import { dirname, join } from 'node:path';
import { readContinuationChains, loadContinuationParams } from './expectation-continuation-wire.js';
import { EXPECTATION_STORE_FILE, readExpectationStore, writeExpectationStore } from './expectation-wire.js';
import type { ExpectationRecord, ExpectationState } from '../core/memory/expectation-window.js';
import type { ExpectationChain } from '../core/memory/expectation-chain.js';

const MAX_WHAT_CHARS = 200;

const whatOf = (chain: ExpectationChain): string => {
  const event = chain.points[0]?.event ?? chain.topic;
  return event.length <= MAX_WHAT_CHARS ? event : event.slice(0, MAX_WHAT_CHARS);
};

const stateOf = (chain: ExpectationChain): ExpectationState => {
  if (chain.status === 'closed') return 'fulfilled';
  if (chain.status === 'abandoned') return 'missed';
  return 'pending';
};

const recordOf = (chain: ExpectationChain): ExpectationRecord => {
  const point = chain.points[0];
  if (point === undefined) throw new Error(`[expectation-projection] 链没有段点：${JSON.stringify(chain.id)}`);
  const state = stateOf(chain);
  return Object.freeze({
    id: chain.id,
    what: whatOf(chain),
    at: point.at * 1000,
    dueAt: chain.expiresAt * 1000,
    state,
    fulfilledAt: chain.closedAt === null ? null : chain.closedAt * 1000,
    matchedBy: null,
    source: '原话' as const,
    kind: 'explicit' as const,
    weight: 1,
    family: chain.topic,
    hits: 1,
  });
};

/** 把链文件投影到旧反馈台账（幂等；只写这一份文件）。 */
export function syncExpectationProjection(input: {
  readonly at: number;
  readonly chainFile?: string;
  readonly storeFile?: string;
  readonly paramsFile?: string;
}): { readonly records: number; readonly written: boolean } {
  if (!Number.isFinite(input.at)) throw new Error(`[expectation-projection] at 须为有限数：${JSON.stringify(input.at)}`);
  const params = loadContinuationParams(input.paramsFile);
  const chains = readContinuationChains(params, input.chainFile).chains;
  const storeFile = input.storeFile
    ?? (input.chainFile === undefined ? EXPECTATION_STORE_FILE : join(dirname(input.chainFile), 'expectations.json'));
  const previous = readExpectationStore(storeFile);
  const previousById = new Map(previous.map((record) => [record.id, record]));
  const records = chains.map((chain) => {
    const old = previousById.get(chain.id);
    if (old !== undefined && (old.state === 'fulfilled' || old.state === 'missed')) return old;
    return recordOf(chain);
  });
  writeExpectationStore(storeFile, records, input.at);
  return Object.freeze({ records: records.length, written: true });
}
