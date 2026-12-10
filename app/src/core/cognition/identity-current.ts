/**
 * core/cognition/identity-current.ts —— 〔H109·im〕**当前身份只取认知层**（第 2 层的读口；只读件）
 *
 * ## 口径（不在本件）
 * - `team/spec-cognition-todo.md:53`：第 2 层「**主观身份认同**：她认为自己是／**怎么看待这段关系**（可一念改）」。
 *   所有者裁定（本单简报）：「关系／身份属**记忆的一部分**，**独占一个条目**」⇒ 关系＝第 2 层另一条
 *   `CognitionStatement`，**不新增类型、不加分类字段**（同件 `:8-9`「认知层不分类」）。
 * - `team/spec-cognition.md:44`「对记忆侧**只暴露** `MemoryReadView{get,ids}`」＋§3 权限表「记忆管生死，认知管选用」。
 *
 * ## 本件只做一件事
 * `readCurrentIdentity(state, id)`：**只读** `state.statements`，按 id 取当前值（`{id,text,mutability}`）。
 * - **不按档筛选**：`objective`／`belief`／`stance` 都可读（写入判据仍只在 `writeSubjectiveIdentity`／`guard.ts`，
 *   本件不复制第二份）；
 * - **不读记忆、不解析内容**：本文件对 `memory`／`subconscious`／`adapters`／`node:fs` 的 import 数为 **0**
 *   （连类型 import 也不引用）⇒ 判据②「当前值只取认知层」在**结构上**成立，不靠调用纪律；
 * - **不返回 `null` 冒充「没有身份」**：`id` 非非空串／查无此条 ⇒ **抛并点名**（空态不是结论）；
 * - **纯读**：不改入参、不写盘、不取时钟；返回值冻结。
 *
 * ## 未决（如实申报，不越界补）
 * - 历史版（旧版）落在记忆侧（心云细节），本件**结构上读不到**它，也不提供「查历史」的读口：
 *   `spec-cognition.md` §3 未载历史版的读取权限口径 ⇒ 由调用方按记忆侧读口取（见 `h109-identity-memory.md`）。
 */
import type { Mutability } from '../../types/cognition.js';
import type { CognitionState } from './index.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[cognition] ${message}`);
}

/**
 * **当前身份值**（第 2 层一条陈述的只读投影）。
 *
 * - `text`：原文（**逐字**，不摘要、不改写）；
 * - `mutability`：该条目的可变性档（原样回交，本件不判、不改）。
 */
export interface CurrentIdentity {
  /** 条目的稳定 id（与认知层 `CognitionStatement.id` 同值）。 */
  readonly id: string;
  /** 当前原文（**逐字**取自认知层；不是记忆侧的任何历史版）。 */
  readonly text: string;
  /** 可变性档（`objective`／`belief`／`stance`；本件不筛选）。 */
  readonly mutability: Mutability;
}

/**
 * **读当前身份值**（只读；只取认知层 `state.statements`）。
 *
 * - `id` 非非空串 ⇒ 抛并点名；
 * - `state.statements` 不是数组 ⇒ 抛并点名（不把坏状态当空库）；
 * - 查无此条 ⇒ 抛并点名（**不返回 `null`**：空态会被下游误读成「她没有身份」）；
 * - 命中 ⇒ 返冻结副本 `{id,text,mutability}`（不解析 `text`、不算任何数值）。
 */
export function readCurrentIdentity(state: CognitionState, id: unknown): CurrentIdentity {
  if (typeof id !== 'string' || id.trim() === '') {
    fail(`当前身份 id 须为非空串：${JSON.stringify(id)}`);
  }
  if (state === null || typeof state !== 'object' || !Array.isArray((state as CognitionState).statements)) {
    fail(`认知层状态缺 statements 数组：${JSON.stringify(state)}`);
  }
  const statement = state.statements.find((item) => item !== null && typeof item === 'object' && item.id === id);
  if (statement === undefined) {
    fail(`当前身份 ${JSON.stringify(id)} 不在认知层 statements 里（本件不读记忆侧、不拿空值顶）`);
  }
  if (typeof statement.text !== 'string' || statement.text === '') {
    fail(`当前身份 ${JSON.stringify(id)} 的 text 须为非空串：${JSON.stringify(statement.text)}`);
  }
  return Object.freeze({ id: statement.id, text: statement.text, mutability: statement.mutability });
}
