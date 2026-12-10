/**
 * core/cognition/self-view.ts —— 〔R69〕「她怎么看自己」：认知层 `self` 槽位 → **一行**人话（纯函数、零 I/O）
 *
 * ## 出处（口径不在本件）
 * - `team/spec-her-tools.md:34-41`：「查认知层」返回 `self: "她怎么看自己"`；
 * - `team/spec-cognition-todo.md:53`：第 2 层「**主观身份认同**：她认为自己是／怎么看待这段关系（可一念改）」；
 * - 本单简报：「进提示词：与「你的基本档案」并列一行，形如「你觉得自己是…」（不给数字、不给维名）」；
 *   「空 ⇒ 整行不渲染（不写"未填"）」。
 *
 * ## 它做什么
 * 把 `app/runtime/cognition.json` 的 `slots.self`（`CognitionStatement[]`）逐条经
 * `identity-current.ts:readCurrentIdentity` 的**只读投影**取出原文（本件是那个读口的**第一个调用点**：
 * H109 写出后一直是 0 调用点），再拼成两样：
 * - `self`＝`"A；B；C"`（原文逐字，不改写、不摘要；空槽 ⇒ `null`）；
 * - `line`＝`"你觉得自己是：A；B；C。"`（提示词里那一行；空槽 ⇒ `null` ⇒ **整行不渲染**）。
 *
 * ## 纪律
 * - **不造内容**：没有自我认知就是 `null`，不写「未填」「暂无」；不给数字、不给维名（本件一个数字都不加）；
 * - **不按 id 猜**：槽位里有几条就说几条（顺序＝文件顺序）；
 * - **形状坏了就抛并点名**（`identity-current.ts` 的既有口径：id 非非空串／text 空／槽位不是数组）；
 * - **纯函数**：不读盘、不取时钟；返回值冻结。
 */
import type { CognitionStatement } from '../../types/cognition.js';
import type { CognitionState } from './index.js';
import { readCurrentIdentity } from './identity-current.js';

/** 读出来的两样：整份 `self` 原文串 ＋ 提示词那一行（空槽 ⇒ 都是 `null`）。 */
export interface SelfViewReading {
  /** 逐条原文用「；」连接（`null`＝槽位空，**不是**「读不到」）。 */
  readonly self: string | null;
  /** 提示词那一行（`null` ⇒ 整行不渲染）。 */
  readonly line: string | null;
  /** 本轮取用的条目 id（读数／对账用）。 */
  readonly ids: readonly string[];
}

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[cognition:self-view] ${message}`);
}

/** 槽位条目形状：`{id,text,mutability,basis}`（`readCurrentIdentity` 只认 `id`／`text`／`mutability`，`basis` 补齐状态形状）。 */
function entriesOf(raw: unknown): readonly CognitionStatement[] {
  if (!Array.isArray(raw)) fail(`self 槽位须为数组：${JSON.stringify(raw)}`);
  return raw.map((row, index) => {
    if (typeof row !== 'object' || row === null) fail(`self[${String(index)}] 不是对象：${JSON.stringify(row)}`);
    const record = row as Record<string, unknown>;
    if (typeof record['id'] !== 'string' || record['id'].trim() === '') fail(`self[${String(index)}].id 须为非空串：${JSON.stringify(record['id'])}`);
    return row as CognitionStatement;
  });
}

/**
 * **组「她怎么看自己」**：`self` 槽位 → `{self, line, ids}`。
 *
 * 每条都过 `readCurrentIdentity`（只读投影，不解析内容、不判可变性档）；一条都没有 ⇒ `{self:null,line:null,ids:[]}`。
 */
export function selfViewOfStatements(raw: unknown): SelfViewReading {
  const statements = entriesOf(raw);
  if (statements.length === 0) return Object.freeze({ self: null, line: null, ids: Object.freeze([]) });
  // 认知层状态的**只读**持有者（交集与当前引用为空：本件不读它们，只借 identity-current 的只读投影）。
  const state: CognitionState = { statements, selections: [], current: {} };
  const texts: string[] = [];
  const ids: string[] = [];
  for (const statement of statements) {
    const identity = readCurrentIdentity(state, statement.id);
    texts.push(identity.text);
    ids.push(identity.id);
  }
  const self = texts.join('；');
  return Object.freeze({ self, line: `你觉得自己是：${self}。`, ids: Object.freeze(ids) });
}
