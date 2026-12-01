/**
 * core/cognition-dictionary.ts —— **认知层字典式条目 v2**（纯函数：形状／校验／沿革／派生）
 *
 * ## 它是什么（口径：`docs/cognition-writeback.md` v2 §〇／§七／§九）
 * - 一条 = **一组等价说法**（`forms`，等价说法的整组）＋ **几句沿革读法**（`readings[{read,basis,at}]`）
 *   ＋ `kind`（沿用 `core/cognition-store.ts:COGNITION_KINDS`，不自立第二套）＋ `triggers`；
 * - **沿革只追加**：同一词形再出现 ⇒ `revise` 往 `readings` 末尾追一条，旧读法逐字不动；
 * - **多说法并存、允许矛盾**：本件不做择一、不做冲突消解、不按 `read` 去重（所有者口径）；
 * - **赋义派生**：`assignedFormsOf` 取「私人约定／典故/文学／热梗」三类条目的**整组词形**，并把
 *   `{a|b}` 通配**展开成字面**——`tierOf` 对 form 做**全等**比较（`core/memory/token-two-tier.ts:634`），
 *   带 `{` 的词形永远不会命中，直接写进去等于"读数变正、档位不动"。
 *
 * ## 位置说明（必须如实登记的一处偏离）
 * 规格 v2 §一的要求是「抄写轮只写 `core/cognition-store.ts`，`core/cognition/**` 不碰」。
 * 本件落在 `core/cognition-dictionary.ts`（与 `cognition-store.ts` 同级）：规格 §一 要求**不碰 `core/cognition/**`**（H78 四层结构），
 * 与规格的位置口径不一致；本件因此**只做纯函数**（不读写盘、不建第二份存储、不 import
 * `core/cognition/index.ts` 的四层结构），v1 的 `CognitionEntry` 字段一字不改，`patch`／`lookup`／
 * `validateState` 的行为不受影响。落盘仍走既有唯一入口 `adapters/lexicon-store.ts`
 * （`app/runtime/cognition-lexicon.json`，seed 为 `app/data/cognition-seed.json`）。
 *
 * ## 为什么**不**往 `app/runtime/cognition.json` 加 `dictionary` 键
 * 该文件由 `adapters/init-render.ts:352-353` 用 `{schema:'cognition-store/v1', slots}` **整份**
 * `writeJsonAtomic` 重写，未知键会被下一次 init 擦掉（`adapters/cognition-side-store.ts:33-37` 同结论）
 * ⇒ 写进去也"永不成立"。真值口就是上面那一个 `cognition-lexicon.json`。
 *
 * ## 纪律
 * - 纯函数：不读盘、不写盘、不看时钟、不取随机数；入参不动，返回新对象；
 * - 不静默：形状坏了**抛并点名**（`认知层字典：…`），派生时跳过的词形逐条进 `skipped`（带原因）；
 * - 不编：`at` 由调用方给；本件不替任何条目补时间、补 basis、补读法。
 */

import {
  COGNITION_KINDS,
  EMOTION_PUSH_DIMS,
  TRIGGER_STRENGTHS,
  normalize,
  type CognitionEntry,
  type CognitionState,
  type CognitionTrigger,
} from './cognition-store.js';
import type { PersonalLexicon } from './memory/token-two-tier.js';

/** `read` 的字数上限（规格 v2 §四／§七：≤120 字）。 */
export const READING_READ_MAX_CHARS = 120;

/** 算「赋义词」的 kind（规格 v2 §五：私人约定／典故/文学／热梗）。 */
export const ASSIGNED_KINDS = ['私人约定', '典故/文学', '热梗'] as const;
export type AssignedKind = (typeof ASSIGNED_KINDS)[number];

/** 一条沿革读法（只追加，允许多条并存、允许互相矛盾）。 */
export interface CognitionReading {
  /** 他这么说时是什么意思、该怎么接（不写语义解释，spec §二）。 */
  readonly read: string;
  /** 依据（必须指向给定材料，非空）。 */
  readonly basis: string;
  /** 写入时刻（epoch 秒，由调用方给；本件不读钟）。 */
  readonly at: number;
}

/**
 * 字典式条目：v1 `CognitionEntry` 的**兼容扩展**——v1 字段逐字保留，
 * 新增 `forms?`（等价说法整组；缺省＝`triggers[].form` 的整组）与 `readings?`（沿革）。
 * v1 条目（seed 10 条）没有 `readings` ⇒ 装载与 `lookup` 一字不改。
 */
export interface DictionaryEntry extends CognitionEntry {
  readonly forms?: readonly string[];
  readonly readings?: readonly CognitionReading[];
}

function fail(message: string): never {
  throw new Error(`认知层字典：${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/* ────────────────────────────── 校验 ────────────────────────────── */

/**
 * **一条读法**的校验：`read` 非空、≤{@link READING_READ_MAX_CHARS} 字、**单行**（含 `\n`／`\r` 即拒）；
 * `basis` 非空；`at` 为有限非负数。坏了抛并点名（带 `where` 定位）。
 */
export function validateReading(value: unknown, where = '读法'): CognitionReading {
  if (!isRecord(value)) fail(`${where}不是对象（读到 ${JSON.stringify(value)}）`);
  const read = value['read'];
  if (typeof read !== 'string' || read.trim() === '') fail(`${where}的 read 为空（要写「他这么说时是什么意思」）`);
  if (/[\r\n]/u.test(read)) fail(`${where}的 read 含换行（read 只许单行，规格 v2 §四）`);
  const chars = [...read].length;
  if (chars > READING_READ_MAX_CHARS) {
    fail(`${where}的 read 有 ${String(chars)} 字，超过 ${String(READING_READ_MAX_CHARS)} 字上限`);
  }
  const basis = value['basis'];
  if (typeof basis !== 'string' || basis.trim() === '') fail(`${where}的 basis 为空（依据必须指向给定材料）`);
  const at = value['at'];
  if (typeof at !== 'number' || !Number.isFinite(at) || at < 0) fail(`${where}的 at 不是有限非负数（epoch 秒）`);
  return { read, basis, at };
}

/** 一条条的读法序列校验（缺省／空数组**不**在这里判——v1 兼容；新条目由 {@link planEntry} 要求至少一条）。 */
export function validateReadings(value: unknown, where = '沿革读法'): readonly CognitionReading[] {
  if (!Array.isArray(value)) fail(`${where}不是数组（读到 ${JSON.stringify(value)}）`);
  return value.map((item, index) => validateReading(item, `${where}[${String(index)}]`));
}

/**
 * **条目等价说法组**：`forms` 给了就用它，没给就用 `triggers[].form` 的整组（规格 §九「等价关系属于条目本身」）。
 * 只取形状，不做去重（去重在 {@link validateEntry} 里判红）。
 */
export function formsGroupOf(entry: Pick<DictionaryEntry, 'forms' | 'triggers'>): readonly string[] {
  if (entry.forms !== undefined) {
    if (!Array.isArray(entry.forms)) fail(`forms 不是数组（读到 ${JSON.stringify(entry.forms)}）`);
    return entry.forms;
  }
  if (!Array.isArray(entry.triggers)) fail('triggers 不是数组（也没有 forms 可替代）');
  return entry.triggers.map((trigger) => trigger.form);
}

function assertForms(entry: DictionaryEntry, where: string): void {
  if (entry.forms !== undefined && !Array.isArray(entry.forms)) fail(`${where}的 forms 不是数组`);
  const forms = formsGroupOf(entry);
  if (forms.length === 0) fail(`${where}没有任何说法（forms／triggers 至少一条）`);
  const seen = new Set<string>();
  for (const form of forms) {
    if (typeof form !== 'string' || form.trim() === '') fail(`${where}有空的说法`);
    if (seen.has(form)) fail(`${where}的说法「${form}」在组内完全重复（等价说法同组不许重复）`);
    seen.add(form);
  }
}

function assertEffect(entry: DictionaryEntry, where: string): void {
  const effect = entry.effect;
  if (!isRecord(effect)) fail(`${where}的 effect 不是对象`);
  let hasAny = false;
  const emotion = effect['emotion'];
  if (emotion !== undefined) {
    if (!isRecord(emotion)) fail(`${where}的 effect.emotion 不是对象`);
    for (const [dim, value] of Object.entries(emotion)) {
      if (!(EMOTION_PUSH_DIMS as readonly string[]).includes(dim)) {
        fail(`${where}的 effect.emotion 有未知维「${dim}」（只认 ${EMOTION_PUSH_DIMS.join('／')}）`);
      }
      if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${where}的 effect.emotion.${dim} 不是有限数`);
    }
    if (Object.keys(emotion).length > 0) hasAny = true;
  }
  const style = effect['style'];
  if (style !== undefined) {
    if (typeof style !== 'string') fail(`${where}的 effect.style 不是字符串`);
    if (style.trim() !== '') hasAny = true;
  }
  if (!hasAny) fail(`${where}的 effect 既没 emotion 也没 style（推不动也没风格，写了等于没写）`);
}

/**
 * **一条字典式条目**的校验（v1 字段＋v2 字段）：
 * `kind` ∈ `COGNITION_KINDS`；`id` 非空；`triggers` 非空且每条 `form` 非空、`strength ∈ strong|weak`；
 * `forms`／triggers 整组至少一条、组内**不许完全重复**；`effect.emotion` 的键 ∈ `EMOTION_PUSH_DIMS`；
 * `readings` 若给了则逐条过 {@link validateReading}（**不**要求必须有——v1 seed 没有沿革）。
 */
export function validateEntry(value: unknown, where = '条目'): DictionaryEntry {
  if (!isRecord(value)) fail(`${where}不是对象`);
  const entry = value as unknown as DictionaryEntry;
  if (typeof entry.id !== 'string' || entry.id.trim() === '') fail(`${where}的 id 必须是非空字符串`);
  if (!(COGNITION_KINDS as readonly string[]).includes(entry.kind)) {
    fail(`${where}的 kind「${String(entry.kind)}」不在清单内（${COGNITION_KINDS.join('／')}）`);
  }
  if (!Array.isArray(entry.triggers) || entry.triggers.length === 0) fail(`${where}没有触发形式（triggers 至少一条）`);
  for (const trigger of entry.triggers as readonly CognitionTrigger[]) {
    if (!isRecord(trigger)) fail(`${where}有非对象的触发形式`);
    if (typeof trigger.form !== 'string' || trigger.form.trim() === '') fail(`${where}有空触发形式`);
    if (!(TRIGGER_STRENGTHS as readonly string[]).includes(trigger.strength)) {
      fail(`${where}的触发形式「${trigger.form}」strength 非 strong／weak`);
    }
  }
  assertForms(entry, where);
  assertEffect(entry, where);
  if (entry.readings !== undefined) validateReadings(entry.readings, `${where}的 readings`);
  return entry;
}

/** 整层校验（id 唯一 ＋ 逐条 {@link validateEntry}），供装载／抄写轮收活前调用。 */
export function validateDictionary(entries: readonly unknown[], where = '认知层字典'): readonly DictionaryEntry[] {
  if (!Array.isArray(entries)) fail(`${where}不是数组`);
  const seen = new Set<string>();
  return entries.map((raw, index) => {
    const entry = validateEntry(raw, `${where}第 ${String(index + 1)} 条`);
    if (seen.has(entry.id)) fail(`${where}的 id「${entry.id}」出现两次（表以 id 为键，重复即坏）`);
    seen.add(entry.id);
    return entry;
  });
}

/**
 * **新条目的准入**（抄写轮 `propose_entry` 走这里）：在 {@link validateEntry} 之上再要求
 * **至少一条沿革读法**，并让 `read` 与**最新一条读法**一致（v2 条目 `read` 是镜像，避免两处说法打架）。
 * 返回同一对象（不改形状、不补字段）。
 */
export function planEntry(value: unknown, where = '新条目'): DictionaryEntry {
  const entry = validateEntry(value, where);
  if (!Array.isArray(entry.readings) || entry.readings.length === 0) fail(`${where}至少要一条沿革读法（readings）`);
  const latest = entry.readings[entry.readings.length - 1];
  if (entry.read !== latest.read) {
    fail(`${where}的 read 与最新一条 readings.read 不一致（v2 里 read 是最新读法的镜像）`);
  }
  return entry;
}

/* ────────────────────────────── 沿革：只追加 ────────────────────────────── */

/** `revise` 的入参：用 `id` 或 `form` 定位已有条目，追加一条读法。 */
export interface ReviseInput {
  readonly id?: string;
  readonly form?: string;
  readonly reading: unknown;
}

export interface ReviseResult {
  readonly state: CognitionState;
  readonly entry: DictionaryEntry;
  readonly index: number;
}

/**
 * 条目是否「说过」某个词形：等价说法整组里任一条，与目标词形**归一化后全等**，
 * 或两边展开通配后存在同一字面（`今晚月色真{美|好}` 能被 `今晚月色真好` 找到）。不做子串模糊匹配。
 */
function entryMatchesForm(entry: DictionaryEntry, form: string): boolean {
  const target = normalize(form, true);
  const targetAlts = expandWildcard(form);
  return formsGroupOf(entry).some((candidate) => {
    if (normalize(candidate, true) === target) return true;
    const candidateAlts = expandWildcard(candidate);
    if (!candidateAlts.ok || !targetAlts.ok) return false;
    return candidateAlts.alts.some((alt) => targetAlts.alts.includes(alt));
  });
}

/**
 * **沿革（维护，不是新增一条）**：找到同一条目 ⇒ `readings` 末尾追一条、`read` 更新为最新读法；
 * **旧读法逐字不动、不择一、不消解矛盾**。找不到目标 ⇒ 抛并点名（不静默新建一条）。
 */
export function revise(state: CognitionState, input: ReviseInput): ReviseResult {
  if (!isRecord(state) || !Array.isArray(state.entries)) fail('revise 的 state 不是 {entries:[…]}');
  if (!isRecord(input)) fail('revise 的入参不是对象');
  const id = typeof input.id === 'string' && input.id.trim() !== '' ? input.id : undefined;
  const form = typeof input.form === 'string' && input.form.trim() !== '' ? input.form : undefined;
  if (id === undefined && form === undefined) fail('revise 既没给 id 也没给 form（无法定位条目）');
  const reading = validateReading(input.reading, '追加的读法');
  const index = state.entries.findIndex((entry) => {
    const candidate = entry as DictionaryEntry;
    if (id !== undefined) return entry.id === id;
    return entryMatchesForm(candidate, form as string);
  });
  if (index < 0) {
    fail(`revise 找不到条目（${id !== undefined ? `id=「${id}」` : `form=「${String(form)}」`}）——不静默新建一条，请走新条目准入`);
  }
  const target = state.entries[index] as DictionaryEntry;
  const readings = [...(target.readings ?? []), reading];
  const next: DictionaryEntry = { ...target, read: reading.read, readings };
  const entries = [...state.entries];
  entries[index] = next;
  return { state: { entries }, entry: next, index };
}

/* ─────────────────────── 赋义词派生：展开成字面 ─────────────────────── */

/** 一个说法展开失败／不可用于全等比较时的登记（**不静默丢**）。 */
export interface AssignedFormSkip {
  readonly entryId: string;
  readonly form: string;
  readonly reason: string;
}

/** 派生读数：字面词形（稳定序、去重）＋被跳过的说法（逐条带原因）。 */
export interface AssignedFormsPlan {
  readonly forms: readonly string[];
  readonly skipped: readonly AssignedFormSkip[];
  /** 参与派生的条目数（kind 属于 {@link ASSIGNED_KINDS}）。 */
  readonly entries: number;
}

/**
 * `{a|b}` 展开（支持多个组；`*` **不展开**——`tierOf` 是全等比较，通配无法命中，整条丢弃并记原因）。
 * 展开结果可能重复（如两个组都产出同一字面），由调用方去重。
 */
function expandWildcard(form: string): { readonly ok: true; readonly alts: readonly string[] } | { readonly ok: false; readonly reason: string } {
  if (form.includes('*')) return { ok: false, reason: '含 * 通配，无法展开成字面（tierOf 是全等比较）⇒ 不收进赋义词' };
  const open = form.indexOf('{');
  if (open === -1) {
    if (form.includes('}')) return { ok: false, reason: '花括号不配对' };
    return { ok: true, alts: [form] };
  }
  const close = form.indexOf('}', open + 1);
  if (close === -1) return { ok: false, reason: '花括号没有闭合' };
  const head = form.slice(0, open);
  const body = form.slice(open + 1, close);
  const tail = form.slice(close + 1);
  if (body === '') return { ok: false, reason: '花括号里没有候选' };
  const rest = expandWildcard(tail);
  if (!rest.ok) return rest;
  const out: string[] = [];
  for (const alt of body.split('|')) {
    if (alt === '') return { ok: false, reason: '花括号里有空候选' };
    for (const suffix of rest.alts) out.push(`${head}${alt}${suffix}`);
  }
  return { ok: true, alts: out };
}

interface AssignedIndex {
  readonly forms: readonly string[];
  readonly evidence: ReadonlyMap<string, readonly string[]>;
  readonly skipped: readonly AssignedFormSkip[];
  readonly entries: number;
}

/** 派生本体：kind 过滤 → 整组说法 → 通配展开 → 去重（稳定序）＋逐词形收证据 id。 */
function assignedIndexOf(entries: readonly DictionaryEntry[]): AssignedIndex {
  if (!Array.isArray(entries)) fail('assignedFormsOf 的入参不是数组');
  const forms: string[] = [];
  const evidence = new Map<string, string[]>();
  const skipped: AssignedFormSkip[] = [];
  let counted = 0;
  for (const raw of entries) {
    const entry = raw as DictionaryEntry;
    if (!(ASSIGNED_KINDS as readonly string[]).includes(entry.kind)) continue;
    counted += 1;
    const entryId = typeof entry.id === 'string' && entry.id.trim() !== '' ? entry.id : '';
    let group: readonly string[];
    try {
      group = formsGroupOf(entry);
    } catch (error) {
      skipped.push({ entryId, form: '', reason: error instanceof Error ? error.message : String(error) });
      continue;
    }
    for (const form of group) {
      if (typeof form !== 'string' || form.trim() === '') {
        skipped.push({ entryId, form: String(form), reason: '说法为空' });
        continue;
      }
      const expanded = expandWildcard(form);
      if (!expanded.ok) {
        skipped.push({ entryId, form, reason: expanded.reason });
        continue;
      }
      for (const alt of expanded.alts) {
        if (!evidence.has(alt)) { evidence.set(alt, []); forms.push(alt); }
        if (entryId === '') {
          skipped.push({ entryId, form: alt, reason: '条目 id 为空 ⇒ 无法给 evidenceIds（不入赋义词表）' });
          continue;
        }
        const ids = evidence.get(alt) as string[];
        if (!ids.includes(entryId)) ids.push(entryId);
      }
    }
  }
  // id 为空的条目：字面已登记但没证据 ⇒ 撤掉（不留"无证据的赋义词"）。
  const usable = forms.filter((form) => (evidence.get(form) as string[]).length > 0);
  return { forms: usable, evidence, skipped, entries: counted };
}

/**
 * **赋义词派生**（规格 §五／§九）：`kind` 属于「私人约定／典故/文学／热梗」的条目 ⇒ 整组说法逐条展开成字面，
 * 去重、稳定序。**输出保证不含 `{`／`|`／`*`**（无法展开的逐条进 `skipped`，不静默丢）。
 */
export function assignedFormsOf(entries: readonly DictionaryEntry[]): readonly string[] {
  return assignedIndexOf(entries).forms;
}

/** 派生 ＋ 跳过登记（读数用；`assignedFormsOf` 是它的 `forms`）。 */
export function assignedFormsPlanOf(entries: readonly DictionaryEntry[]): AssignedFormsPlan {
  const index = assignedIndexOf(entries);
  return { forms: index.forms, skipped: index.skipped, entries: index.entries };
}

/**
 * **交给档位表的个性化库**（`core/memory/token-two-tier.ts:PersonalLexicon` 的形状，不自立第二套）：
 * `merged` 保持空（本件不写合并词），`assigned` ＝ `{form, evidenceIds}`，`evidenceIds` 非空（认知层条目 id）。
 *
 * 不校验冲突（同形既 merged 又 assigned）——那由 `makeTwoTierLexicon` 的既有断言抛并点名，本件不预先择一。
 */
export function personalOf(entries: readonly DictionaryEntry[]): PersonalLexicon {
  const index = assignedIndexOf(entries);
  const assigned = index.forms.map((form) => ({ form, evidenceIds: Object.freeze([...(index.evidence.get(form) as string[])]) }));
  return { merged: Object.freeze([]), assigned: Object.freeze(assigned) };
}
