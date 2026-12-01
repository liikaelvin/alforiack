/**
 * core/cognition/index.ts —— **认知层三接口**（H78；不接链）
 *
 * 口径：`team/spec-cognition.md` §3 权限表 ＋ §6 冻结契约。
 * - `readCognition`：**读**（独有条目 ＋ 交集引用 ＋ 当前引用；返深拷贝，不改状态）；
 * - `writeCognitionUnique`：**只写独有部分**（交集条目／客观档 ⇒ 抛，闸门在 `guard.ts`）；
 * - `selectCurrent`：**只切"当前"引用**（＝"选用"；不碰记忆实体，不碰条目内容）。
 * 加一个只读派生 `resolveCurrent`：**读穿**记忆取字 —— 它既不给交集任何副本，也不给写入口。
 *
 * ★ 「记忆管生死」是**签名级**事实：本文件全篇只收 `MemoryReadView`（`get`／`ids`），
 *   **没有** store／update／delete 入口（§3）。
 * ★ **不接链**：不写盘、不读盘、无全局状态；`app/src` 内除本目录三件外无引用（判据 C5）。
 * ★ 纯函数：一律返新状态，不改入参（判据 C1 用指纹证明记忆侧没被碰）。
 */
import type {
  CognitionCurrent,
  CognitionSelection,
  CognitionStatement,
  MemoryReadView,
} from '../../types/cognition.js';
import {
  assertKnownMemory,
  assertUniqueWritable,
  CognitionRefusal,
  COG_REFUSE_BELIEF_SLOW_CHANGE,
  COG_REFUSE_INTERSECTION_WRITE,
  COG_REFUSE_OBJECTIVE_WRITE,
  COG_REFUSE_UNKNOWN_MEMORY,
  findStatement,
  isIntersectionEntry,
} from './guard.js';

/** 拒绝码与闸门异常一并从本入口导出（调用方按码分流，不按文案匹配）。 */
export {
  CognitionRefusal,
  COG_REFUSE_BELIEF_SLOW_CHANGE,
  COG_REFUSE_INTERSECTION_WRITE,
  COG_REFUSE_OBJECTIVE_WRITE,
  COG_REFUSE_UNKNOWN_MEMORY,
};

/**
 * 认知层**内存态**（本单无持久化：不接链 ⇒ 状态由调用方持有、由本件纯函数派生）。
 * 交集条目的内容**不在这里**——只在这里的 `selections` 引用里。
 */
export interface CognitionState extends CognitionCurrent {
  /** 独有部分（规矩／模板／立场）。 */
  readonly statements: readonly CognitionStatement[];
  /** 交集引用（概念点／细节；无内容字段，§2）。 */
  readonly selections: readonly CognitionSelection[];
  /** 当前引用：槽位 → `CognitionSelection.id`（"选用"，§3）。 */
  readonly current: Readonly<Record<string, string>>;
}

/** 读出来的样子（与状态同形；深拷贝 ⇒ 调用方改不到状态）。 */
export type CognitionReading = CognitionState;

/** 读穿一条当前引用后的结果：`text` 现场取自记忆侧，认知侧不保存。 */
export interface CurrentResolution {
  readonly slot: string;
  readonly selectionId: string;
  readonly memoryId: string;
  readonly role: 'concept' | 'detail';
  readonly text: string;
}

const copyStatements = (statements: readonly CognitionStatement[]): CognitionStatement[] =>
  statements.map((statement) => ({ ...statement, basis: [...statement.basis] }));

const copySelections = (selections: readonly CognitionSelection[]): CognitionSelection[] =>
  selections.map((selection) => ({ ...selection }));

/**
 * **读**认知层：返深拷贝（`statements`／`selections`／`current`），不暴露内部引用。
 * 不读记忆、不解析内容 —— 内容由 `resolveCurrent` 现取（§2「只存一份」）。
 */
export function readCognition(state: CognitionState): CognitionReading {
  return {
    statements: copyStatements(state.statements),
    selections: copySelections(state.selections),
    current: { ...state.current },
  };
}

/**
 * **写独有部分**（规矩／模板／立场）：按 id 覆盖或新增一条陈述，返新状态。
 *
 * 门槛（任一命中 ⇒ 抛 `CognitionRefusal` 并点名条目 id）：
 * ① id 属交集条目 ⇒ `COG-REFUSE-INTERSECTION-WRITE`；② `objective` ⇒ `COG-REFUSE-OBJECTIVE-WRITE`；
 * ③ `belief` 缺／不递增 `basisVersion` ⇒ `COG-REFUSE-BELIEF-SLOW-CHANGE`。
 * 记忆侧**不可达**：本函数不收 `MemoryReadView`，只校验 `basis` 引用的形状（字符串非空）。
 */
export function writeCognitionUnique(state: CognitionState, entry: CognitionStatement): CognitionState {
  assertUniqueWritable(entry, { selections: state.selections, statements: state.statements });
  assertBasisShape(entry);
  const statements = copyStatements(state.statements);
  const index = statements.findIndex((statement) => statement.id === entry.id);
  const written: CognitionStatement = { ...entry, basis: [...entry.basis] };
  if (index >= 0) statements[index] = written;
  else statements.push(written);
  return { statements, selections: copySelections(state.selections), current: { ...state.current } };
}

/** `basis` 只能是记忆 id 的**引用列表**：每项必须是非空字符串，不许塞内容。 */
function assertBasisShape(entry: CognitionStatement): void {
  if (!Array.isArray(entry.basis)) {
    throw new CognitionRefusal(COG_REFUSE_UNKNOWN_MEMORY, entry.id, 'basis 必须是记忆 id 的引用列表');
  }
  for (const ref of entry.basis) {
    if (typeof ref !== 'string' || ref.length === 0) {
      throw new CognitionRefusal(COG_REFUSE_UNKNOWN_MEMORY, entry.id, 'basis 含空的记忆 id 引用');
    }
  }
}

/**
 * **切"当前"引用**（＝"选用"）：把 `slot` 指向某条交集条目，返新状态。
 *
 * - 不存在的 `selectionId` ⇒ 抛 `COG-REFUSE-UNKNOWN-MEMORY` 并点名（不静默落空槽）；
 * - 给了 `view` 时，该条目引用的记忆 id 必须存在 ⇒ 否则同码抛错并点名；
 * - **只改 `current`**：`statements`／`selections` 逐字照旧（判据 C1 的"切前切后记忆指纹相同"）。
 */
export function selectCurrent(
  state: CognitionState,
  slot: string,
  selectionId: string,
  view?: MemoryReadView,
): CognitionState {
  const selection = state.selections.find((item) => item.id === selectionId);
  if (selection === undefined) {
    throw new CognitionRefusal(
      COG_REFUSE_UNKNOWN_MEMORY,
      selectionId,
      `当前引用只能指向已存在的交集条目；槽位 ${slot} 的候选不存在（spec §3）`,
    );
  }
  if (view !== undefined) assertKnownMemory(view, selection.memoryId, selectionId);
  return {
    statements: copyStatements(state.statements),
    selections: copySelections(state.selections),
    current: { ...state.current, [slot]: selectionId },
  };
}

/**
 * **读穿**：按槽位取"当前"引用，再经记忆只读视图**现取**内容（认知侧无副本）。
 *
 * 槽位未设 ⇒ `null`（不兜底造条目）；当前引用查无此交集条目 ⇒ 抛 `COG-REFUSE-UNKNOWN-MEMORY`；
 * 记忆侧查无此文 ⇒ 抛 `COG-REFUSE-UNKNOWN-MEMORY`（记忆管生死，认知侧不替它编内容）。
 */
export function resolveCurrent(state: CognitionState, view: MemoryReadView, slot: string): CurrentResolution | null {
  const selectionId = state.current[slot];
  if (selectionId === undefined) return null;
  const selection = state.selections.find((item) => item.id === selectionId);
  if (selection === undefined) {
    throw new CognitionRefusal(COG_REFUSE_UNKNOWN_MEMORY, selectionId, `槽位 ${slot} 的当前引用不在交集表里`);
  }
  const entity = view.get(selection.memoryId);
  if (entity === null) {
    throw new CognitionRefusal(COG_REFUSE_UNKNOWN_MEMORY, selectionId, `记忆 id ${selection.memoryId} 查无此文`);
  }
  return { slot, selectionId, memoryId: selection.memoryId, role: selection.role, text: entity.text };
}

/** 交集判定的再导出（供判据件/调用方只读判断，勿在此另立一套）。 */
export { findStatement, isIntersectionEntry };
