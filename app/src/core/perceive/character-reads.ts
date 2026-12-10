/**
 * core/perceive/character-reads.ts —— 感知层「读角色状态**只有两项**」的只读面
 *
 * 出处(逐字,行号指向原句所在行;空行／别句一律判错):
 * - `世界系统.md` **L137**「## 2.3.1 它读角色状态的**只有两项**」
 * - `世界系统.md` **L143**「| **感情四维**(焦虑 / 渴望 / 承诺 / 回避) | 折算**主观时长** |」
 * - `世界系统.md` **L144**「| **注意力焦点** `cache_attention` | 决定**她注意到什么** |」
 * - `世界系统.md` **L106**「**它只读两样东西:时钟 + 世界状态。**」
 *
 * 本件只落**结构**:两项的名字、上下界、以及「只读不写」的口径。
 * **不发明第三项**、**不取任何数值**、**不新造 id**——感情四维 id 一律从既有权威表现取。
 */

import { AUTHORITATIVE_IDS } from '../id-authority.js';

/** 感知层读角色状态**只有两类**。 */
export type CharacterReadKind = 'affection-four' | 'attention-focus';

/** 一条只读面登记。 */
export interface CharacterRead {
  readonly kind: CharacterReadKind;
  readonly ids: readonly string[];
  /** 依据位点（文件＋行号），供核验回查。 */
  readonly asset: string;
}

/** 感知不成立的读数（不是静默兜底）。 */
export class PerceptionReadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PerceptionReadError';
  }
}

/** 按**中文名**从既有权威 id 表现取 id（表里没有就真抛，不瞎编）。 */
function authoritativeId(name: string): string {
  const row = AUTHORITATIVE_IDS.find((entry) => entry.name === name);
  if (row === undefined) throw new PerceptionReadError(`权威 id 表里没有「${name}」`);
  return row.id;
}

/** 感情四维（焦虑／渴望／承诺／回避）——四个 id **全部来自权威表**。 */
export const AFFECTION_FOUR_IDS: readonly string[] = [
  authoritativeId('依恋焦虑'),
  authoritativeId('渴望'),
  authoritativeId('承诺感'),
  authoritativeId('依恋回避'),
];

/** 读角色状态的**全部**只读面：**恰两项**（资产 L143／L144）。 */
export const PERCEPT_CHARACTER_READS: readonly CharacterRead[] = [
  { kind: 'affection-four', ids: AFFECTION_FOUR_IDS, asset: '世界系统.md L143' },
  { kind: 'attention-focus', ids: ['cache_attention'], asset: '世界系统.md L144' },
];

/** 感知层**不写**角色状态（「只读」面本身为零写）。 */
export const PERCEPT_CHARACTER_WRITES: readonly string[] = [];

/**
 * 双向断言：**上界**（不得多读——恰两项）＋**下界**（两项都在）＋只读（零写面）。
 * 返回只读面条数；任一不满足即抛 `PerceptionReadError`。
 */
export function assertCharacterReads(reads: readonly CharacterRead[] = PERCEPT_CHARACTER_READS): number {
  const kinds = reads.map((read) => read.kind);
  const has = (kind: CharacterReadKind): boolean => kinds.includes(kind);
  if (reads.length !== 2 || kinds.length !== 2) {
    throw new PerceptionReadError(`上界破：读角色状态必须恰两项，实际 ${String(reads.length)} 项`);
  }
  if (!has('affection-four') || !has('attention-focus')) {
    throw new PerceptionReadError(`下界破：缺「感情四维」或「注意力焦点」，实际 [${kinds.join(',')}]`);
  }
  const four = reads.find((read) => read.kind === 'affection-four');
  if (four === undefined || four.ids.length !== 4) {
    throw new PerceptionReadError(`感情四维必须恰 4 个 id，实际 ${String(four?.ids.length ?? 0)}`);
  }
  for (const id of four.ids) {
    if (!AUTHORITATIVE_IDS.some((entry) => entry.id === id)) {
      throw new PerceptionReadError(`感情四维 id「${id}」不在权威 id 表内`);
    }
  }
  if (PERCEPT_CHARACTER_WRITES.length !== 0) {
    throw new PerceptionReadError(`只读面破了：写面 ${String(PERCEPT_CHARACTER_WRITES.length)} 条`);
  }
  return reads.length;
}
