/**
 * core/init/world-memory.ts —— **世界（自然／人文）⇒ 一条特殊记忆**（纯函数，无 I/O）
 *
 * 口径（所有者裁定，本单唯一依据）：「**人文 → 一条特殊记忆**：`kind: 'world-background'`、
 * `decayRate: 0`（**永不模糊**）、**按相关性检索进注入**（不是永久注入、也不是永不注入）」；
 * 人文维**不碰天气权重** ⇒ 本件**不读也不改** `weatherWeights`。
 * 形状逐字取自裁定：`{kind, text, decayRate:0, activation:'高', recall:'按相关性'}`；
 * 另加 `seed`（入参原样留档＋幂等判等依据），不新增任何数。
 * `text` 只用 `WorldShape` 里**已存在**的字面（措辞对齐 `core/world/context-brief.ts` 的 `自然＝…／人文＝…`）。
 * 写入时刻＝初始化**确认**（{@link admitWorldBackground}）：重复确认**不重复写**；既有条目不同 ⇒ 真抛。
 * 本件不落盘、不接 HTTP、不新增写入口。
 */
import type { WorldShape } from '../perception/world-shape.js';

/** 裁定给的 `kind` 字面（不是 `MemoryKind` 三值之一：它是**特殊记忆**）。 */
export const WORLD_BACKGROUND_KIND = 'world-background';

/** 一条世界背景记忆（字段名逐字取自裁定；`seed` 为入参留档）。 */
export interface WorldBackgroundMemory {
  readonly kind: typeof WORLD_BACKGROUND_KIND;
  readonly text: string;
  /** `0` ＝ 永不模糊（裁定原话）。 */
  readonly decayRate: 0;
  readonly activation: '高';
  /** 不是激活值阈值门，是**按相关性**检索（裁定原话）。 */
  readonly recall: '按相关性';
  readonly seed: string;
}

function leak(message: string): never {
  throw new Error(`[world-memory] ${message}`);
}

/** 世界形状 ⇒ 一条背景记忆（同一 `shape` ＋ 同一 `seed` ⇒ 逐字同一条）。 */
export function worldBackgroundMemory(shape: WorldShape, seed: string): WorldBackgroundMemory {
  if (shape === null || typeof shape !== 'object') leak('缺世界形状：不补默认值（世界两维必填，世界标签库.md L264）');
  if (typeof shape.nature !== 'string' || shape.nature.trim() === '') leak('世界形状缺自然维：不补默认值');
  if (typeof shape.civ !== 'string' || shape.civ.trim() === '') leak('世界形状缺人文维：不补默认值');
  if (typeof shape.description !== 'string' || shape.description.trim() === '') leak('世界形状缺描述：不硬造（十六格逐格有描述）');
  if (typeof seed !== 'string' || seed.trim() === '') leak('缺种子：同一个种子必须得到同一个世界（初始化清单.md L78）');
  return {
    kind: WORLD_BACKGROUND_KIND,
    text: `自然＝${shape.nature}；人文＝${shape.civ}；${shape.description}`,
    decayRate: 0,
    activation: '高',
    recall: '按相关性',
    seed,
  };
}

function isWorldBackground(item: unknown): item is WorldBackgroundMemory {
  return typeof item === 'object' && item !== null && (item as { kind?: unknown }).kind === WORLD_BACKGROUND_KIND;
}

/** 库里那条背景记忆（没有 ⇒ `undefined`；多条 ⇒ 真抛）。 */
export function worldBackgroundOf(library: readonly unknown[]): WorldBackgroundMemory | undefined {
  const found = library.filter(isWorldBackground);
  if (found.length > 1) leak(`记忆库里有多条 ${WORLD_BACKGROUND_KIND}（${String(found.length)} 条）：只该有一条`);
  return found[0];
}

/** **初始化确认时写入记忆库**（幂等）：无 ⇒ 追加；已有一条且逐字相同 ⇒ 原样返回；不同 ⇒ 真抛（不覆盖、不追加）。 */
export function admitWorldBackground(library: readonly unknown[], entry: WorldBackgroundMemory): readonly unknown[] {
  const existing = worldBackgroundOf(library);
  if (existing === undefined) return [...library, entry];
  const same = existing.text === entry.text && existing.seed === entry.seed && existing.decayRate === entry.decayRate
    && existing.activation === entry.activation && existing.recall === entry.recall;
  if (!same) leak(`已有另一条 ${WORLD_BACKGROUND_KIND}（seed＝${existing.seed}）：不覆盖、不追加`);
  return library;
}
