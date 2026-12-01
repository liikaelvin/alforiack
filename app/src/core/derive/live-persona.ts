/**
 * core/derive/live-persona.ts —— **persona 的现算入口**（读侧不再读 `archive.persona` 这类派生串）
 *
 * ## 为什么有本件（断点 `f-turn500`，`app/reports/f-turn500.md` §0 B 段实跑取证）
 * `POST /turn` 的 500 抛在 `core/reply.ts:136-137`：`turn.archive.persona` 是 `undefined` ⇒ `persona.trim()`
 * 抛 `TypeError: Cannot read properties of undefined (reading 'trim')`。原因不是装配缺依赖，是**档案形状不同源**：
 * - `POST /init/archive` 把会话档案写成 **`{ blocks }`**（`adapters/ui-api.ts:326`，形状＝`types/archive.ts:ArchiveInput` 的 9 区块）；
 * - 而出话层原先读的 `persona` 是**初始化那一刻由六项表单字段编译出来的串**（`core/init/archive-form.ts:toDeadArchive`，
 *   字段表＝`app/data/archive-form.json`，6 项）；
 * - 六字段本身落在**断面** `character.archive`（`cli/init-first.ts` 的 `archive.fields`）／死档案 `dead-archive.json` 的 `fields`。
 * ⇒ 本件给**一个现算入口**：按档案实际形状现算 persona，不再依赖「某处事先拼好的串」。
 *
 * ## 口径（**不新增任何数值、不概括、不改写档案原文**）
 * - **六字段形状**（`{fields:{…}}` 或扁平 6 键）：逐字复用初始化那一次编译
 *   `core/init/archive-form.ts:toDeadArchive`（字段表/标签/校验只有那一个出口，本件不复制一份）；
 *   缺项／空值 ⇒ 抛**业务错误**并点名缺哪几项（不再让 `undefined.trim()` 抛 TypeError）。
 * - **9 区块形状**（`{ blocks }`，＝`POST /turn` 的真实入参）：逐块取正文（`core/compile/chain.ts:blockText`），
 *   按 **`REQUIRED_BLOCKS`＋`OPTIONAL_BLOCKS` 的顺序拼接**（块清单只有 `chain.ts` 那一个出口，本件不另写块表）；
 *   必需区块缺正文 ⇒ 抛业务错误点名缺哪个区块。**只拼接、不概括、不增删一字**。
 *   ⚠️ 「拼接顺序＝先必需后可选」是本件的**团队构造**（仓内没有『区块 → persona 文本模板』的规格），
 *   已在 `app/reports/f1-persona.md` 的「未决」里登记待裁；要改顺序只改 `chain.ts` 的块表，不动本件。
 * - 两形状都没有 ⇒ 抛业务错误，点名「缺 persona」＋六字段逐项＋必需区块逐项（一次点全，不让人猜）。
 * - **不读 `archive.persona`**：那正是本件要替换掉的派生串（`/turn` 的真实入参里根本没有它）。
 */
import { FORM_FIELDS, toDeadArchive } from '../init/archive-form.js';
import { OPTIONAL_BLOCKS, REQUIRED_BLOCKS, blockText } from '../compile/chain.js';
import type { ArchiveBlockId, ArchiveInput } from '../../types/archive.js';

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 六字段的键（**单一口径**＝`app/data/archive-form.json` 的 `fields`；本件不复制键名）。 */
export const PERSONA_SIX_FIELD_KEYS: readonly string[] = FORM_FIELDS.map((spec) => spec.key);

/** 区块拼接顺序（**单一口径**＝`core/compile/chain.ts` 的必需／可选块表）。 */
const BLOCK_ORDER: readonly ArchiveBlockId[] = [...REQUIRED_BLOCKS, ...OPTIONAL_BLOCKS];

/** 现算结果：文本 ＋ 用了哪种形状（自验/报告要的读数）＋ 该形状缺的项（空＝齐）。 */
export interface LivePersona {
  readonly persona: string;
  /** `six-fields`＝死档案六字段形状；`blocks`＝9 区块形状（`POST /turn` 的真实入参）。 */
  readonly source: 'six-fields' | 'blocks';
  readonly missing: readonly string[];
}

/** 六字段袋：`{fields:{…}}`（死档案）或扁平 6 键；都不是 ⇒ `null`（不猜、不兜空）。 */
function sixFieldBagOf(archive: Record<string, unknown>): Record<string, unknown> | null {
  const own = archive['fields'];
  if (isObj(own)) return own;
  return PERSONA_SIX_FIELD_KEYS.some((key) => typeof archive[key] === 'string') ? archive : null;
}

/** 缺项文案：`key（label）`——标签取自字段表，本件不自拟中文名。 */
const nameOfField = (key: string): string => {
  const spec = FORM_FIELDS.find((candidate) => candidate.key === key);
  return spec === undefined ? key : `${key}（${spec.label}）`;
};

/** 六字段形状 ⇒ persona（缺项/空值 ⇒ 抛业务错误点名；值合法时逐字复用 `toDeadArchive` 的编译）。 */
function personaOfSixFields(bag: Record<string, unknown>): LivePersona {
  // 选填字段（`required: false`，如"你的出生年月"）空着不算缺项 —— 与 `archive-form.ts` 的校验口径一致。
  // 否则会出现"表单允许留空、编译却说你不全"的分裂（B-45 实测：留空生日 ⇒ 每轮 /turn 都 500）。
  const missing = FORM_FIELDS.filter((spec) => {
    if (spec.required === false) return false;
    const value = bag[spec.key];
    return typeof value !== 'string' || value.trim() === '';
  }).map((spec) => nameOfField(spec.key));
  if (missing.length > 0) {
    throw new Error(`缺 persona：档案六字段不全 ⇒ 缺项 ${missing.join('、')}（档案由初始化六项必填表单编译；不代人设、不补默认值）`);
  }
  // 逐字复用初始化那一次的编译出口（字段表校验／标签／顺序都在 `archive-form.ts`，本件不重写一份）。
  const compiled = toDeadArchive(bag);
  return { persona: compiled.persona, source: 'six-fields', missing: [] };
}

/** 9 区块形状 ⇒ persona（必需区块缺正文 ⇒ 抛业务错误点名）。 */
function personaOfBlocks(blocks: Record<string, unknown>): LivePersona {
  const archive = { blocks } as unknown as ArchiveInput;
  const missing = REQUIRED_BLOCKS.filter((id) => blockText(archive, id).trim() === '')
    .map((id) => `区块 ${id}`);
  if (missing.length > 0) {
    throw new Error(`缺 persona：档案区块缺正文 ⇒ 缺项 ${missing.join('、')}（必需区块清单＝core/compile/chain.ts:REQUIRED_BLOCKS；不代人设、不补默认值）`);
  }
  const parts = BLOCK_ORDER.map((id) => blockText(archive, id).trim()).filter((text) => text !== '');
  return { persona: parts.join('\n'), source: 'blocks', missing: [] };
}

/**
 * **现算 persona**：`archive` 是出话层拿到的档案（两种真实形状之一）。
 * 齐 ⇒ 交回文本；空/缺 ⇒ **抛业务错误**（点名缺哪几项），绝不返回空串、绝不 `undefined.trim()`。
 */
export function personaOfArchive(archive: unknown): LivePersona {
  const bag = isObj(archive) ? archive : {};
  const six = sixFieldBagOf(bag);
  if (six !== null) {
    // 六字段形状优先：它是初始化时 persona 的唯一来路（`archive-form.ts:toDeadArchive`）。
    // 该形状在但字段不全时**不静默回落**到区块（同一份档案两个来源会打架）⇒ 直接按缺项抛。
    return personaOfSixFields(six);
  }
  const blocks = bag['blocks'];
  if (isObj(blocks)) return personaOfBlocks(blocks);
  const lack = [...PERSONA_SIX_FIELD_KEYS.map(nameOfField), ...REQUIRED_BLOCKS.map((id) => `区块 ${id}`)];
  throw new Error(`缺 persona：档案既没有六字段（fields）也没有区块（blocks）⇒ 缺项 ${lack.join('、')}（不代人设、不补默认值）`);
}
