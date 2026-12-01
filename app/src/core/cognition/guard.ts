/**
 * core/cognition/guard.ts —— **认知层写权限闸门**（H78；不接链）
 *
 * 口径：`team/spec-cognition.md` §3（权限表）＋ §4（三层可变性档）。
 * 所有者裁定：「**记忆管生死**（存、改、侵蚀、淘汰）／**认知管选用**（切换"当前"引用）」；
 * 「她可写＝认知层独有部分＋当前引用；**不可写**＝记忆实体与交集条目内容」。
 *
 * ★ 拒绝的形态沿用本仓 fail-closed 风格（`core/failclosed.ts:1-7`「不静默跳过、不按 0 顶、
 *   不用默认值补」）⇒ **抛错并点名条目 id**，不返回 `false`／空值。
 * ★ 本文件**不 import** `cli`／`adapters`／`selfcheck`／`verify`（`team/eng-standards.md` §1 红③）。
 * ★ 无数值常量、无默认值：一切门槛来自条目自身字段与既有条目（§4），本件不发明阈值。
 */
import type { CognitionSelection, CognitionStatement, MemoryReadView } from '../../types/cognition.js';

/** 拒绝码（逐字冻结，`team/spec-cognition.md` §6）：写交集条目 ⇒ 拒。 */
export const COG_REFUSE_INTERSECTION_WRITE = 'COG-REFUSE-INTERSECTION-WRITE';
/** 拒绝码（逐字冻结）：写 `objective` 客观档 ⇒ 拒（`术语表.md:432` 初始值只读）。 */
export const COG_REFUSE_OBJECTIVE_WRITE = 'COG-REFUSE-OBJECTIVE-WRITE';
/** 拒绝码（逐字冻结）：引用不存在的记忆 id ⇒ 拒。 */
export const COG_REFUSE_UNKNOWN_MEMORY = 'COG-REFUSE-UNKNOWN-MEMORY';
/**
 * 拒绝码（**本单新增**，非改名）：`belief` 档缺 `basisVersion` 或未严格递增 ⇒ 拒。
 *
 * ⚠️ 冻结契约（spec §6）只列了三个码，而 §4 要求"`belief` 违例必须抛" ⇒ 本单补第四码，
 *   已在 `spec-cognition.md` §6「契约缺项」登记，等 Lead 裁决字面（不改前三个）。
 */
export const COG_REFUSE_BELIEF_SLOW_CHANGE = 'COG-REFUSE-BELIEF-SLOW-CHANGE';
/**
 * 拒绝码（**H107·c4 新增**，非改名）：写「主意识主动缓存」时调用方**未获授权** ⇒ 拒。
 *
 * ⚠️ 冻结契约（`spec-cognition.md` §6）只列三个码；四层结构（`spec-cognition-todo.md:46-55`）
 *   第 3 层要求「模型调工具主动记住」⇒ 写入口必须能证明「谁在写」。此码**新增**，不改前四码；
 *   与 `COG-REFUSE-BELIEF-SLOW-CHANGE` 同样登记进报告「待裁」。字面待 Lead 裁决，不改前四个。
 */
export const COG_REFUSE_CACHE_UNAUTHORIZED = 'COG-REFUSE-CACHE-UNAUTHORIZED';

/** 闸门上下文：判定"这条 id 是不是交集条目"需要现有的交集引用表。 */
export interface CognitionGateContext {
  readonly selections: readonly CognitionSelection[];
  readonly statements: readonly CognitionStatement[];
}

/**
 * 认知层拒绝：**带码、带点名 id**。message 一律包含条目 id（判据要求"拒绝并点名"）。
 */
export class CognitionRefusal extends Error {
  /** 拒绝码（`COG-REFUSE-*`）。 */
  readonly code: string;
  /** 被拒的条目 id（或记忆 id）。 */
  readonly id: string;
  constructor(code: string, id: string, why: string) {
    super(`认知层拒绝（${code}）：条目 ${id} —— ${why}`);
    this.name = 'CognitionRefusal';
    this.code = code;
    this.id = id;
  }
}

/** 该 id 是否已在交集引用表里（＝写它就是写交集条目，§3 禁区）。 */
export function isIntersectionEntry(id: string, selections: readonly CognitionSelection[]): boolean {
  return selections.some((selection) => selection.id === id);
}

/** 取同名既有陈述（用于 `belief` 档比对 `basisVersion`；没有 ⇒ `undefined`）。 */
export function findStatement(id: string, statements: readonly CognitionStatement[]): CognitionStatement | undefined {
  return statements.find((statement) => statement.id === id);
}

/**
 * **独有条目写入门槛**（三条，顺序即优先级；任一命中 ⇒ 抛 `CognitionRefusal`）。
 *
 * 1. id 已在交集引用表 ⇒ `COG-REFUSE-INTERSECTION-WRITE`（交集内容归记忆层，§2／§3）；
 * 2. 档位 `objective` ⇒ `COG-REFUSE-OBJECTIVE-WRITE`（客观不可变，§4）；
 * 3. 档位 `belief` ⇒ 必须带 `basisVersion` 且严格大于既有值（慢改证据，§4；**团队构造**）。
 */
export function assertUniqueWritable(entry: CognitionStatement, ctx: CognitionGateContext): void {
  if (isIntersectionEntry(entry.id, ctx.selections)) {
    throw new CognitionRefusal(
      COG_REFUSE_INTERSECTION_WRITE,
      entry.id,
      '该 id 属交集条目（M∩C），其内容只存记忆侧一份；认知侧只可引用（spec §2／§3）',
    );
  }
  if (entry.mutability === 'objective') {
    throw new CognitionRefusal(
      COG_REFUSE_OBJECTIVE_WRITE,
      entry.id,
      '客观档不可变：初始值由档案给出且只读（术语表.md:432），认知侧不得写入（spec §4）',
    );
  }
  if (entry.mutability === 'belief') {
    assertBeliefSlowChange(entry, findStatement(entry.id, ctx.statements));
  }
}

/**
 * `belief` 档的**慢改证据**：`basisVersion` 必须存在且**严格递增**。
 *
 * 判据本身＝**【团队构造 · 文档未载】**（文档只给"初始只读／之后她能改"，无"慢"的定义），
 * 理由与待裁登记见 `spec-cognition.md` §4／§7-1。本件**不发明**时限／次数阈值。
 */
export function assertBeliefSlowChange(entry: CognitionStatement, previous: CognitionStatement | undefined): void {
  const next = entry.basisVersion;
  if (typeof next !== 'number' || !Number.isFinite(next)) {
    throw new CognitionRefusal(
      COG_REFUSE_BELIEF_SLOW_CHANGE,
      entry.id,
      '信念档必须带 basisVersion（慢改证据）；缺证据的写入不受理（spec §4）',
    );
  }
  if (previous === undefined) return;
  const before = previous.basisVersion;
  if (typeof before !== 'number' || !(next > before)) {
    throw new CognitionRefusal(
      COG_REFUSE_BELIEF_SLOW_CHANGE,
      entry.id,
      `信念档 basisVersion 必须严格递增：已有 ${String(before)}，本次 ${String(next)}（spec §4）`,
    );
  }
}

/** 记忆引用必须存在（不兜底、不造空条目）；不存在 ⇒ `COG-REFUSE-UNKNOWN-MEMORY` 并点名。 */
export function assertKnownMemory(view: MemoryReadView, memoryId: string, ownerId: string): void {
  if (view.get(memoryId) === null) {
    throw new CognitionRefusal(
      COG_REFUSE_UNKNOWN_MEMORY,
      ownerId,
      `引用的记忆 id ${memoryId} 不存在（记忆侧只读视图查无此文，spec §3）`,
    );
  }
}
