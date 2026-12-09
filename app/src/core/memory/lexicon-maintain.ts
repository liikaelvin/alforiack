/**
 * core/memory/lexicon-maintain.ts —— 语言经验表的**维护动作**（改／撤），纯函数、零 I/O
 *
 * 所有者 2026-12-09：维护＝**能读、能改已有内容**；给工具走**请求式**，真正的改动在代码这边。
 * 原来只有 `propose_entry`（新建）与 `propose_revision`（给同一说法追加读法）——
 * forms 写错了改不了、条目过时了删不掉，只进不出，不叫维护。
 *
 * 本件只做两个新动作的**纯计算**（落盘仍由 `adapters/scribe-wire.ts` 的 apply 走唯一写口）：
 * - {@link correctionOf}：按「表里已有的说法」定位条目 ⇒ 换掉触发形式组（forms）与/或更正 read；
 *   更正因为是**留痕**动作：旧读法进 `readings` 历史（沿革只追加，不覆盖）。
 * - {@link retireOf}：把条目标成 `retiredAt`／`retiredWhy`（**不删**，文件里仍在），
 *   检索侧（`cognition-store.lookup`）跳过已撤条目 ⇒ 撤了就真不认了，但留痕可查。
 */
import type { CognitionState } from '../cognition-store.js';
import type { DictionaryEntry } from '../cognition-dictionary.js';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const fail = (message: string): never => {
  throw new Error(`[lexicon-maintain] ${message}`);
};

const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** 条目里可作定位的「说法」整组（triggers.form ∪ forms）。 */
export function formsGroupOf(entry: DictionaryEntry): readonly string[] {
  const out: string[] = [];
  const triggers = Array.isArray(entry.triggers) ? entry.triggers : [];
  for (const trigger of triggers) if (isRecord(trigger)) out.push(textOf(trigger['form']));
  const forms = Array.isArray((entry as unknown as Record<string, unknown>)['forms'])
    ? ((entry as unknown as Record<string, unknown>)['forms'] as unknown[]) : [];
  for (const form of forms) out.push(textOf(form));
  return out.filter((form) => form !== '');
}

/** 条目是否已撤（检索侧按这个跳过）。 */
export const isRetired = (entry: unknown): boolean =>
  isRecord(entry) && typeof entry['retiredAt'] === 'number' && Number.isFinite(entry['retiredAt']);

/** 按说法定位条目（归一化全等的现有实现由调用方给 `finder`，本件不复制那套匹配）。 */
export type Finder = (state: CognitionState, form: string) => { readonly entry: DictionaryEntry } | null;

/** 一条更正请求的入参。 */
export interface CorrectionInput {
  /** 定位用：表里已有的一个说法。 */
  readonly form: string;
  /** 要换成的触发形式组（缺 ⇒ 不动 forms）。 */
  readonly forms?: readonly string[];
  /** 更正后的读法（缺 ⇒ 不动 read；给了就追加进沿革并镜像到 read）。 */
  readonly read?: string;
  /** 依据（哪一句／为什么错），进沿革的 basis。 */
  readonly basis?: string;
  readonly nowSeconds: number;
}

const norm = (text: string): string => text.replace(/\s+/gu, '');

/**
 * **更正**：换 forms 与/或 read。旧读法不丢（进 readings 末尾之前的那一段历史），`read` 镜像最新。
 * 触发强度：新旧形式里同名的沿用原强度，新增的记 `strong`（不发明更多档位）。
 */
export function correctionOf(
  state: CognitionState,
  input: CorrectionInput,
  finder: Finder,
): { readonly state: CognitionState; readonly entry: DictionaryEntry; readonly before: { readonly forms: readonly string[]; readonly read: string } } {
  const form = textOf(input.form);
  if (form === '') fail('propose_correction 缺 form（要指出表里已有的哪个说法）');
  const found = finder(state, form);
  if (found === null) throw new Error(`[lexicon-maintain] propose_correction 定位不到「${form}」：表里没有这个说法（要新建走 propose_entry）`);
  const entry = found.entry;
  const before = { forms: formsGroupOf(entry), read: textOf(entry.read) };

  let nextEntry: DictionaryEntry = entry;
  if (input.forms !== undefined) {
    const wanted = input.forms.map(textOf).filter((item) => item !== '');
    if (wanted.length === 0) fail('propose_correction 的 forms 全空（至少一条非空）');
    const oldRows = Array.isArray(entry.triggers) ? entry.triggers as readonly Record<string, unknown>[] : [];
    const strengthOf = (candidate: string): 'strong' | 'weak' => {
      const found = oldRows.find((row) => norm(textOf(row['form'])) === norm(candidate));
      return found !== undefined && textOf(found['strength']) === 'weak' ? 'weak' : 'strong';
    };
    nextEntry = {
      ...nextEntry,
      triggers: wanted.map((candidate) => ({ form: candidate, strength: strengthOf(candidate) })),
      forms: wanted,
    } as unknown as DictionaryEntry;
  }
  const read = textOf(input.read);
  if (read !== '') {
    const history = Array.isArray(entry.readings) ? entry.readings as readonly unknown[] : [];
    const basis = textOf(input.basis);
    nextEntry = {
      ...nextEntry,
      read,
      readings: [...history, { read, ...(basis === '' ? {} : { basis }), at: input.nowSeconds, correction: true }],
    } as unknown as DictionaryEntry;
  }
  if (nextEntry === entry) fail('propose_correction 既没给 forms 也没给 read（没有要改的东西）');
  const entries = state.entries.map((row) => (row.id === entry.id ? nextEntry : row));
  return { state: { ...state, entries }, entry: nextEntry, before };
}

/** 一条作废请求的入参。 */
export interface RetireInput {
  readonly form: string;
  readonly why?: string;
  readonly nowSeconds: number;
}

/** **作废**：标 `retiredAt`／`retiredWhy`，**不删**（留痕）；检索侧跳过它。 */
export function retireOf(
  state: CognitionState,
  input: RetireInput,
  finder: Finder,
): { readonly state: CognitionState; readonly entry: DictionaryEntry } {
  const form = textOf(input.form);
  if (form === '') fail('propose_retire 缺 form（要指出表里已有的哪个说法）');
  const found = finder(state, form);
  if (found === null) throw new Error(`[lexicon-maintain] propose_retire 定位不到「${form}」：表里没有这个说法`);
  const entry = found.entry;
  if (isRetired(entry)) fail(`「${form}」这条已经撤过了（不重复撤）`);
  const why = textOf(input.why);
  const nextEntry = {
    ...entry,
    retiredAt: input.nowSeconds,
    ...(why === '' ? {} : { retiredWhy: why }),
  } as unknown as DictionaryEntry;
  const entries = state.entries.map((row) => (row.id === entry.id ? nextEntry : row));
  return { state: { ...state, entries }, entry: nextEntry };
}

/** 从请求 payload 归一成 `CorrectionInput`（缺什么就不给什么；form 必填由 `correctionOf` 把关）。 */
export function correctionInputOf(payload: Readonly<Record<string, unknown>>, nowSeconds: number): CorrectionInput {
  const forms = Array.isArray(payload['forms']) ? (payload['forms'] as unknown[]).map((row) => String(row)) : undefined;
  const read = typeof payload['read'] === 'string' ? payload['read'] : undefined;
  const basis = typeof payload['basis'] === 'string' ? payload['basis'] : undefined;
  return {
    form: String(payload['form'] ?? ''),
    ...(forms === undefined ? {} : { forms }),
    ...(read === undefined ? {} : { read }),
    ...(basis === undefined ? {} : { basis }),
    nowSeconds,
  };
}

/** 从请求 payload 归一成 `RetireInput`。 */
export function retireInputOf(payload: Readonly<Record<string, unknown>>, nowSeconds: number): RetireInput {
  const why = typeof payload['why'] === 'string' ? payload['why'] : undefined;
  return { form: String(payload['form'] ?? ''), ...(why === undefined ? {} : { why }), nowSeconds };
}
