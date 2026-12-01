/**
 * core/memory/schema.ts —— **记忆的单一尺子**（现行数据结构：`app/data/memory-schema.json`）
 *
 * ## 尺子只留一套（X1 收口）
 * 出处：`team/spec-memory.md` §2（唯一尺子）／§2.1（小抄 9 格：8 格 ＋ `tokens[]`）／
 *   §2.2（回忆 12 格 ＋ 演化占位 7 项）／§2.3（词元取前 8）。
 * B2 遗留（B2 自陈的「两套尺子」）：本文件当时是**追加**落笔（「上部九字段表一字未改，末尾追加」）⇒
 *   同一文件里并存两套字段表，且**没写哪套权威**。
 * X1 处置：**旧九字段表整段删除**（它是资产 `记忆系统.md` L204–216 的登记表，不是现行数据结构），
 *   本文件只留 `app/data/memory-schema.json` 这一套；格数／界／枚举**全部从该 JSON 读**。
 * 防再追加：`loadMemorySchema()` 里跑 `assertFieldTablesExclusive()` —— 旧表一旦被追加回来
 *   （旧表行数 > 0）而现行尺子也在 ⇒ **抛错**。
 *
 * ## 数值纪律（R9）
 * 本文件**不写任何界**（min／max／maxLength／minItems／maxItems／pattern／enum 的取值）：一律从 JSON 读；
 * 文档未载的界在 JSON 里是 `null`／`gap`，校验器**见 null 就不查**（不补默认界）。
 * 三个格数 8／12／7 是 §2.1／§2.2 的**文档原数**，不是标定值。
 *
 * ## 旧表符号（只为编译兼容，零行、取行即抛）
 * `field-hosts.ts`／`field-contract.ts` 仍 import 旧表的两个符号，而这两件不在本单写域 ⇒
 * 此处保留**同名符号但零行**：任何按旧表做的判定都必须改读 `loadMemorySchema()`（已单列未决项）。
 */

import { readFileSync } from 'node:fs';

/**
 * @deprecated 旧「记忆碎片」字段表已整段删除（X1）。此处只留**符号名**给 `field-hosts.ts`／
 * `field-contract.ts` 编译，**恒为零行**；按旧表做的判定一律须改读 `loadMemorySchema()`。
 */
export const MEMORY_FRAGMENT_FIELD_NAMES: readonly string[] = [];

/**
 * @deprecated 旧表已删 ⇒ 没有行可取（取行即抛，不返回空行顶替）。
 * 现行字段名请走 `blockFieldNames(loadMemorySchema().blocks.<key>)`。
 */
export function fieldRowOf(field: string): never {
  throw new Error(
    `旧字段表已删（X1：只留一套尺子）——「${field}」没有行可取；现行字段名见 loadMemorySchema() 的 blocks`,
  );
}

/* ══════════════════════════════════════════════════════════════════════════
 * 一 · 单一尺子断言（防旧表被追加回来）
 *
 * 口径（本单硬要求）：**两套字段表同时存在 ⇒ 抛错**。
 * 检查点放在 `loadMemorySchema()`（atom.ts／compress.ts 等现行写入／校验路径都会经过它），
 * 因此旧表一旦被追加回来，现行路径**当场报错**，不会静默按「两套尺子」跑下去。
 * ⚠️ 已知边界：本断言只认旧表那一组符号的行数；若有人**换名**再追加第二张表，这里看不到
 *   （已列为本单未决项，不自证「已杜绝」）。
 */

/** 旧表一被追加回来就要报的错（消息里点名处置口径，不写「无影响」之类断言）。 */
export function assertFieldTablesExclusive(legacyRowCount: number, rulerBlockCount: number): void {
  if (legacyRowCount > 0 && rulerBlockCount > 0) {
    throw new Error(
      `两套尺子并存:旧字段表有 ${String(legacyRowCount)} 行、现行尺子有 ${String(rulerBlockCount)} 块 —— ` +
        '只许留一套（旧表整段不得追加回来；现行尺子＝app/data/memory-schema.json）',
    );
  }
}

/* ══════════════════════════════════════════════════════════════════════════
 * 二 · 尺子读取与校验（唯一尺子：`app/data/memory-schema.json`）
 *
 * 出处：`team/spec-memory.md` §2.1（小抄 9 格：8 格 ＋ `tokens[]`）／§2.2（回忆 12 格＋演化占位 7 项）／§2.3（tokens 前 8 个）。
 * 本段**只做校验，不产生数据**：缺字段／越界／多余字段一律**抛错并点名**（不静默取默认值）。
 *
 * 数值纪律：所有界（min／max／maxLength／minItems／maxItems／enum）**一律从 JSON 读**，
 * 本文件不写任何阈值常量；文档未载的界在 JSON 里是 `null`／`gap`，校验器**见 null 就不查**（不补默认界）。
 */

/** 尺子文件（与仓内既有 `app/data/*.json` 读法一致：相对仓根）。 */
export const MEMORY_SCHEMA_FILE = 'app/data/memory-schema.json';

/** 三个块的键（＝`blocks` 下的键名）。 */
export type SchemaBlockKey = 'slip' | 'recall' | 'evolution';

/** `team/spec-memory.md` §2.1 的格数（文档原数，不是标定值）：小抄 9 格＝这 8 格 ＋ 附加格 `tokens[]`。 */
export const SLIP_FIELD_COUNT = 8;
/** `team/spec-memory.md` §2.2 的格数（文档原数）。 */
export const RECALL_FIELD_COUNT = 12;
/** `team/spec-memory.md` §2.2 的演化占位项数（forgetting／activation／recallCount／firstAt／lastAt／occurrences／tier）。 */
export const EVOLUTION_FIELD_COUNT = 7;

/** 字段类型（尺子里的 `type` 取值域）。 */
export type SchemaFieldType = 'string' | 'integer' | 'number' | 'boolean' | 'object' | 'array';

/** 闭区间；任一端为 `null` ＝该端不设界（文档未载）。 */
export interface SchemaRange {
  readonly min: number | null;
  readonly max: number | null;
}

/** 一个格的尺子。 */
export interface SchemaField {
  readonly name: string;
  readonly type: SchemaFieldType;
  readonly required: boolean;
  readonly range?: SchemaRange | null;
  readonly pattern?: string | null;
  readonly maxLength?: number | null;
  readonly minItems?: number | null;
  readonly maxItems?: number | null;
  readonly enum?: readonly string[] | null;
  readonly items?: { readonly type: SchemaFieldType };
  readonly fields?: readonly SchemaField[];
  readonly note?: string;
  readonly gap?: string;
}

/** 一块（小抄／回忆／演化占位）。 */
export interface SchemaBlock {
  readonly label: string;
  readonly fieldCount: number;
  readonly source: string;
  readonly fields: readonly SchemaField[];
  /** §2.x 用「＋」附在格数之后的附加格（现为 `tokens[]`）。 */
  readonly attached?: readonly SchemaField[];
  readonly optional?: boolean;
}

/** 尺子整体。 */
export interface MemorySchema {
  readonly schema: string;
  readonly source: string;
  readonly blocks: {
    readonly slip: SchemaBlock;
    readonly recall: SchemaBlock;
    readonly evolution: SchemaBlock;
  };
}

const FIELD_TYPES: readonly SchemaFieldType[] = ['string', 'integer', 'number', 'boolean', 'object', 'array'];

function asRecord(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`尺子形状错:${where} 必须是对象`);
  }
  return value as Record<string, unknown>;
}

function needString(obj: Record<string, unknown>, key: string, where: string): string {
  const v = obj[key];
  if (typeof v !== 'string' || v.length === 0) throw new Error(`尺子形状错:${where}.${key} 缺字符串`);
  return v;
}

/** 可空数字（`null`／缺省 ⇒ `null`＝不设界）。 */
function optNumber(obj: Record<string, unknown>, key: string): number | null {
  const v = obj[key];
  if (v === undefined || v === null) return null;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`尺子形状错:${key} 必须数字或 null`);
  return v;
}

function optInt(obj: Record<string, unknown>, key: string): number | null {
  const v = obj[key];
  if (v === undefined || v === null) return null;
  if (!Number.isInteger(v) || (v as number) < 0) throw new Error(`尺子形状错:${key} 必须非负整数或 null`);
  return v as number;
}

function parseRange(obj: Record<string, unknown>): SchemaRange | null {
  const raw = obj['range'];
  if (raw === undefined || raw === null) return null;
  const r = asRecord(raw, 'range');
  return { min: optNumber(r, 'min'), max: optNumber(r, 'max') };
}

function parseField(raw: unknown, where: string): SchemaField {
  const obj = asRecord(raw, where);
  const name = needString(obj, 'name', where);
  const at = `${where}「${name}」`;
  const type = needString(obj, 'type', at) as SchemaFieldType;
  if (!FIELD_TYPES.includes(type)) throw new Error(`尺子形状错:${at} 的 type 不在取值域:${type}`);
  if (typeof obj['required'] !== 'boolean') throw new Error(`尺子形状错:${at} 缺 required(bool)`);
  const enumRaw = obj['enum'];
  let enumValues: readonly string[] | null = null;
  if (Array.isArray(enumRaw)) {
    enumValues = enumRaw.map((v) => {
      if (typeof v !== 'string') throw new Error(`尺子形状错:${at} 的 enum 含非字符串`);
      return v;
    });
  }
  const fieldsRaw = obj['fields'];
  let subFields: readonly SchemaField[] | undefined;
  if (fieldsRaw !== undefined) {
    if (!Array.isArray(fieldsRaw) || fieldsRaw.length === 0) throw new Error(`尺子形状错:${at} 的 fields 必须非空数组`);
    subFields = fieldsRaw.map((f) => parseField(f, `${at}.`));
  }
  const itemsRaw = obj['items'];
  let items: { readonly type: SchemaFieldType } | undefined;
  if (itemsRaw !== undefined) {
    const it = asRecord(itemsRaw, `${at}.items`);
    const itType = needString(it, 'type', `${at}.items`) as SchemaFieldType;
    if (!FIELD_TYPES.includes(itType)) throw new Error(`尺子形状错:${at}.items 的 type 不在取值域:${itType}`);
    items = { type: itType };
  }
  const field: SchemaField = {
    name,
    type,
    required: obj['required'] as boolean,
    range: parseRange(obj),
    pattern: typeof obj['pattern'] === 'string' ? obj['pattern'] : null,
    maxLength: optInt(obj, 'maxLength'),
    minItems: optInt(obj, 'minItems'),
    maxItems: optInt(obj, 'maxItems'),
    enum: enumValues,
    ...(items === undefined ? {} : { items }),
    ...(subFields === undefined ? {} : { fields: subFields }),
    ...(typeof obj['note'] === 'string' ? { note: obj['note'] } : {}),
    ...(typeof obj['gap'] === 'string' ? { gap: obj['gap'] } : {}),
  };
  if (type === 'object' && subFields === undefined) throw new Error(`尺子形状错:${at} 是 object 但缺 fields`);
  if (type === 'array' && items === undefined) throw new Error(`尺子形状错:${at} 是 array 但缺 items`);
  return field;
}

function parseBlock(raw: unknown, where: string): SchemaBlock {
  const obj = asRecord(raw, where);
  const label = needString(obj, 'label', where);
  const source = needString(obj, 'source', where);
  const countRaw = obj['fieldCount'];
  if (!Number.isInteger(countRaw)) throw new Error(`尺子形状错:${where}.fieldCount 必须是整数`);
  const fieldsRaw = obj['fields'];
  if (!Array.isArray(fieldsRaw) || fieldsRaw.length === 0) throw new Error(`尺子形状错:${where}.fields 必须非空数组`);
  const fields = fieldsRaw.map((f, i) => parseField(f, `${where}/${String(i)}`));
  const attachedRaw = obj['attached'];
  let attached: readonly SchemaField[] | undefined;
  if (attachedRaw !== undefined) {
    if (!Array.isArray(attachedRaw) || attachedRaw.length === 0) throw new Error(`尺子形状错:${where}.attached 必须非空数组`);
    attached = attachedRaw.map((f, i) => parseField(f, `${where}(附加)/${String(i)}`));
  }
  return {
    label,
    fieldCount: countRaw as number,
    source,
    fields,
    ...(attached === undefined ? {} : { attached }),
    ...(typeof obj['optional'] === 'boolean' ? { optional: obj['optional'] } : {}),
  };
}

/**
 * 读尺子。**缺文件／形状不符即抛**（不兜底、不补默认尺子）。
 * 同时自检两件：① **单一尺子**——旧字段表若被追加回来（行数 > 0）而同一次读取又拿到现行尺子
 * ⇒ `assertFieldTablesExclusive` 抛错；② 声明的 `fieldCount` 必须等于实际格数，且三块格数
 * 必须等于 §2.1／§2.2 的文档原数。
 */
export function loadMemorySchema(file: string = MEMORY_SCHEMA_FILE): MemorySchema {
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const obj = asRecord(raw, file);
  const blocksRaw = asRecord(obj['blocks'], `${file}.blocks`);
  const slip = parseBlock(blocksRaw['slip'], `${file}.blocks.slip`);
  const recall = parseBlock(blocksRaw['recall'], `${file}.blocks.recall`);
  const evolution = parseBlock(blocksRaw['evolution'], `${file}.blocks.evolution`);
  const schema: MemorySchema = {
    schema: needString(obj, 'schema', file),
    source: needString(obj, 'source', file),
    blocks: { slip, recall, evolution },
  };
  assertFieldTablesExclusive(MEMORY_FRAGMENT_FIELD_NAMES.length, Object.keys(schema.blocks).length);
  assertSchemaShape(schema, file);
  return schema;
}

/** 尺子自检（格数＝文档原数；名字不得重复）。 */
export function assertSchemaShape(schema: MemorySchema, where: string = MEMORY_SCHEMA_FILE): void {
  const expect: readonly { readonly key: SchemaBlockKey; readonly n: number }[] = [
    { key: 'slip', n: SLIP_FIELD_COUNT },
    { key: 'recall', n: RECALL_FIELD_COUNT },
    { key: 'evolution', n: EVOLUTION_FIELD_COUNT },
  ];
  for (const { key, n } of expect) {
    const block = schema.blocks[key];
    if (block.fields.length !== n) {
      throw new Error(`尺子格数不符:${where} 的 blocks.${key}.fields 实读 ${String(block.fields.length)} 格，§2 只载 ${String(n)} 格`);
    }
    if (block.fieldCount !== n) {
      throw new Error(`尺子格数不符:${where} 的 blocks.${key}.fieldCount 声明为 ${String(block.fieldCount)}，§2 只载 ${String(n)} 格`);
    }
    const names = block.fields.map((f) => f.name).concat((block.attached ?? []).map((f) => f.name));
    const dup = names.filter((name, i) => names.indexOf(name) !== i);
    if (dup.length > 0) throw new Error(`尺子形状错:${where} 的 blocks.${key} 有重名格:${dup.join(',')}`);
  }
}

/** 一格里允许出现的全部键名（必填格 ＋ 附加格）。 */
export function blockFieldNames(block: SchemaBlock): string[] {
  return block.fields.map((f) => f.name).concat((block.attached ?? []).map((f) => f.name));
}

/** block 键 → 中文块名（错误信息用；取自尺子的 `label` 更有辨识度，但抛错时可能还没读到尺子 ⇒ 用固定名）。 */
function blockLabel(key: SchemaBlockKey): string {
  if (key === 'slip') return '小抄';
  if (key === 'recall') return '回忆';
  return '演化占位';
}

function typeOk(value: unknown, type: SchemaFieldType): boolean {
  if (type === 'string') return typeof value === 'string';
  if (type === 'boolean') return typeof value === 'boolean';
  if (type === 'integer') return typeof value === 'number' && Number.isInteger(value);
  if (type === 'number') return typeof value === 'number' && Number.isFinite(value);
  if (type === 'array') return Array.isArray(value);
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function codePointLength(text: string): number {
  return Array.from(text).length;
}

/** 单个值的校验；任何不合 ⇒ **抛错并点名到格**。 */
function checkValue(field: SchemaField, value: unknown, path: string): void {
  if (!typeOk(value, field.type)) {
    throw new Error(`类型错:${path} 应为 ${field.type}，实得 ${Array.isArray(value) ? 'array' : typeof value}`);
  }
  if (field.type === 'string') {
    const text = value as string;
    if (field.pattern !== null && field.pattern !== undefined) {
      if (!new RegExp(field.pattern, 'u').test(text)) {
        throw new Error(`格式错:${path}=「${text}」不匹配 ${field.pattern}`);
      }
    }
    if (field.maxLength !== null && field.maxLength !== undefined && codePointLength(text) > field.maxLength) {
      throw new Error(`越界:${path} 长度 ${String(codePointLength(text))} > 上限 ${String(field.maxLength)}`);
    }
    if (field.enum !== null && field.enum !== undefined && !field.enum.includes(text)) {
      throw new Error(`越界:${path}=「${text}」不在取值域 [${field.enum.join('|')}]`);
    }
    return;
  }
  if (field.type === 'number' || field.type === 'integer') {
    const num = value as number;
    if (field.range !== null && field.range !== undefined) {
      const { min, max } = field.range;
      if (min !== null && num < min) throw new Error(`越界:${path}=${String(num)} < 下界 ${String(min)}`);
      if (max !== null && num > max) throw new Error(`越界:${path}=${String(num)} > 上界 ${String(max)}`);
    }
    return;
  }
  if (field.type === 'array') {
    const arr = value as readonly unknown[];
    if (field.minItems !== null && field.minItems !== undefined && arr.length < field.minItems) {
      throw new Error(`越界:${path} 条数 ${String(arr.length)} < 下限 ${String(field.minItems)}`);
    }
    if (field.maxItems !== null && field.maxItems !== undefined && arr.length > field.maxItems) {
      throw new Error(`越界:${path} 条数 ${String(arr.length)} > 上限 ${String(field.maxItems)}`);
    }
    const itemType = field.items?.type ?? 'string';
    arr.forEach((item, i) => {
      if (!typeOk(item, itemType)) {
        throw new Error(`类型错:${path}[${String(i)}] 应为 ${itemType}，实得 ${typeof item}`);
      }
      if (itemType === 'string' && (item as string).length === 0) {
        throw new Error(`类型错:${path}[${String(i)}] 是空字符串(空项不许占位)`);
      }
    });
    return;
  }
  if (field.type === 'object') {
    checkObject(field.fields ?? [], value as Record<string, unknown>, path);
  }
}

/** 对象格的递归校验：缺字段／多余字段／子格不合 ⇒ 抛错点名。 */
function checkObject(fields: readonly SchemaField[], value: Record<string, unknown>, path: string): void {
  const allowed = fields.map((f) => f.name);
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) {
      throw new Error(`多余字段:${path}.${key}（该格只载 [${allowed.join('|')}]）`);
    }
  }
  for (const field of fields) {
    const present = Object.prototype.hasOwnProperty.call(value, field.name);
    if (!present) {
      if (field.required) throw new Error(`缺字段:${path}.${field.name}`);
      continue;
    }
    checkValue(field, value[field.name], `${path}.${field.name}`);
  }
}

/**
 * 校验一条记录属于某一块。
 *
 * - **缺字段** ⇒ `缺字段:<块>.<格>`；
 * - **越界** ⇒ `越界:<块>.<格>…`（区间／长度／条数／枚举）；
 * - **多余字段** ⇒ `多余字段:<块>.<格>…`；
 * - 演化占位的七项 `required=false`：**缺席合法**，出现即照尺子校验（缺席≠0，不补默认值）。
 *
 * 返回原对象（已通过校验），便于链式使用。
 */
export function validateBlockRecord(
  schema: MemorySchema,
  key: SchemaBlockKey,
  value: unknown,
): Record<string, unknown> {
  const block = schema.blocks[key];
  const rec = asRecord(value, `${blockLabel(key)}记录`);
  const path = `${blockLabel(key)}(${key})`;
  // 附加格（`＋ tokens[]`）与格内字段同权：一起进同一次「缺／多／越界」检查，
  // 否则附加格会被误判成「多余字段」。
  checkObject(block.fields.concat(block.attached ?? []), rec, path);
  return rec;
}

/** 校验一条小抄（§2.1 的小抄 9 格：8 格 ＋ `tokens`）。 */
export function validateSlip(value: unknown, schema: MemorySchema = loadMemorySchema()): Record<string, unknown> {
  return validateBlockRecord(schema, 'slip', value);
}

/** 校验一条回忆（§2.2 的 12 格 ＋ tokens）。 */
export function validateRecall(value: unknown, schema: MemorySchema = loadMemorySchema()): Record<string, unknown> {
  return validateBlockRecord(schema, 'recall', value);
}

/** 校验演化占位（七项皆可缺席；不许出现尺子外的键）。 */
export function validateEvolution(
  value: unknown,
  schema: MemorySchema = loadMemorySchema(),
): Record<string, unknown> {
  return validateBlockRecord(schema, 'evolution', value);
}

/**
 * 批量校验一组记录：任一条不合 ⇒ 抛错并带序号（**不跳过坏条**、不收集后静默继续）。
 */
export function validateAll(
  schema: MemorySchema,
  key: SchemaBlockKey,
  values: readonly unknown[],
): Record<string, unknown>[] {
  return values.map((value, i) => {
    try {
      return validateBlockRecord(schema, key, value);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`第 ${String(i)} 条:${message}`);
    }
  });
}
