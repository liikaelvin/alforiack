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

/**
 * 〔2026-12-09 所有者〕**写域闸**：人名与「发生过的事」不属于语言经验表（它们归记忆）。
 *
 * 改前只靠提示词自律，实测它照收不误（「蓝安安」「Kaelvin」「围巾的事」「孤儿院门口那三个小时」
 * 全被标成「私人约定」）⇒ 表被事实污染，「认得出这是梗／暗号」的判据随之变糊。
 * 这里给两条**确定性**判据（宁可少收，不给假阳性）：
 * 1. **人名**：某个说法与档案里的 `name`／`self_claim`／`user_name` **归一化后全等** ⇒ 拒；
 * 2. **事件句**：说法或读法里出现「时间／次数／那一次」这类**事件标记** ⇒ 拒。
 *    只在「说法本身像一件事」时拒（读法里偶尔出现「的时候」不算）。
 */
export interface EntryGateInput {
  readonly forms: readonly string[];
  readonly read: string;
  /** `私人约定` 才算「约定」；别的 kind 不受这条约束（梗／方言／谐音本来就该在表里）。 */
  readonly kind?: string;
  /** 档案里的人名（她自己的名字／自称／对方的名字）；空数组＝没有可比的。 */
  readonly names: readonly string[];
}

/** 事件标记：说法里出现这些，基本就是在讲「某一件事」而不是「一种说法」。 */
const EVENT_MARKERS = [
  '那天', '那次', '那次起', '昨天', '今天', '去年', '前年', '小时候', '小时', '分钟', '那年', '第一次', '后来那', '门口',
  /* 〔2026-12-09 加：真机跑完抄写后从表里捞出来的那几类「事件句」〕 */
  '的事', '这件事', '那件事', '一遍一遍', '一笔一笔', '认下的', '自己认的', '我没忘', '开春的',
] as const;

/** 说法太长（像一句话）也不收：这里只收能整句复现的短说法（触发形式）。 */
/** `口语省略/倒装` 的字数上限（超过就是在收整句）。 */
const MAX_INVERSION_CHARS = 6;
const MAX_FORM_CHARS = 20;

/** 归一化（去空白与标点），只用于人名全等比较。 */
const bareOf = (text: string): string => text.replace(/[\s\p{P}]/gu, '');

/**
 * 「约定」的痕迹：`私人约定` 条目的读法里至少要有其中一种说法，否则它多半不是约定，
 * 而是把一句普通话／一件事塞进了表里（真机实测：「写进自己的认知里」「凯尔西」都被标成私人约定）。
 */
const CONVENTION_MARKERS = ['约定', '说好', '以后', '叫我', '叫你', '记得', '记住', '哄', '暗号', '别当真', '不是嫌弃'] as const;

/** 返回拒收原因（null＝放行）。 */
export function entryGateOf(input: EntryGateInput): string | null {
  const names = input.names.map(bareOf).filter((name) => name !== '');
  const read = input.read ?? '';
  /**
   * 〔2026-12-09 所有者裁定收紧〕`口语省略/倒装` 只收**省略/倒装本身**，不收一整句：
   * 判据＝每条说法 ≤ 6 字，且不以人称代词开头（「你问得这么轻」这种是整句，不是省略）。
   */
  if (input.kind === '口语省略/倒装') {
    for (const form of input.forms) {
      const chars = Array.from(form).length;
      if (chars > MAX_INVERSION_CHARS) return `「${form}」${String(chars)} 字，不像省略/倒装（上限 ${String(MAX_INVERSION_CHARS)} 字）⇒ 那是一整句，不是说法`;
      if (/^[我你他她它您]/u.test(form)) return `「${form}」以人称代词开头（像一整句）⇒ 这里只收省略/倒装本身`;
    }
  }
  if (input.kind === '私人约定' && !CONVENTION_MARKERS.some((token) => read.includes(token))) {
    return `这是「私人约定」但读法里没有一处约定（${CONVENTION_MARKERS.join('／')}）⇒ 它不是约定，更像普通话或一件事`;
  }
  for (const form of input.forms) {
    const bare = bareOf(form);
    if (bare === '') continue;
    if (names.includes(bare)) return `「${form}」是人名（档案里的名字／自称／对方名字）⇒ 人名归记忆，不进语言经验表`;
    const marker = EVENT_MARKERS.find((token) => form.includes(token));
    if (marker !== undefined) return `「${form}」像一件发生过的事（含「${marker}」）⇒ 事件归记忆，不进语言经验表`;
    if (Array.from(form).length > MAX_FORM_CHARS) return `「${form}」太长了（${String(Array.from(form).length)} 字 > ${String(MAX_FORM_CHARS)}）：这里只收能整句复现的短说法`;
    if (/[，。！？；]/u.test(form)) return `「${form}」里有句读，像一句话而不是一个说法`;
  }
  return null;
}

/**
 * 〔2026-12-09 所有者〕**一次维护就要干净**：
 * 「每一次整理完，这个库都要等到下一个时段。所以，应该保证维护一次是干净的。」
 *
 * 写域闸是**确定性**的（人名／事件／太长／带句读），所以不必等模型确认——这一拍直接把它们撤掉：
 * - 标 `retiredAt`／`retiredWhy`（**留痕不删**，检索侧已跳过）；
 * - 返回撤了哪几条＋各自原因（进读数）。
 * 模型只负责它擅长的那半：这一段有什么**新**说法要收、已收的说法要不要更正。
 */
export function sweptOf(
  state: CognitionState,
  input: { readonly names: readonly string[]; readonly nowSeconds: number },
): { readonly state: CognitionState; readonly retired: readonly { readonly id: string; readonly forms: readonly string[]; readonly why: string }[] } {
  const retired: { id: string; forms: readonly string[]; why: string }[] = [];
  const entries = state.entries.map((entry) => {
    if (isRetired(entry)) return entry;
    const forms = formsGroupOf(entry);
    if (forms.length === 0) return entry;
    const read = typeof (entry as unknown as { read?: unknown }).read === 'string' ? String((entry as unknown as { read: string }).read) : '';
    const kind = typeof (entry as unknown as { kind?: unknown }).kind === 'string' ? String((entry as unknown as { kind: string }).kind) : '';
    const why = entryGateOf({ forms, read, kind, names: input.names });
    if (why === null) return entry;
    retired.push({ id: entry.id, forms, why });
    return { ...entry, retiredAt: input.nowSeconds, retiredWhy: why } as unknown as DictionaryEntry;
  });
  return { state: retired.length === 0 ? state : { ...state, entries }, retired };
}

/**
 * 人名清单（写域闸要比对的那些）：档案里的 `name`／`self_claim`／`user_name`
 * ＋ 她**自己改过的名字**（`cognition.json` 的 `self` 里 `id＝name:<新名>` 那几条）。
 * 两处都读不到 ⇒ 空表（不猜）。**读盘在适配层**：本件只做纯函数，入参由调用方给。
 */
export function namesOfSources(input: {
  readonly archive: { readonly name?: unknown; readonly self_claim?: unknown; readonly user_name?: unknown } | null;
  readonly selfRows: readonly unknown[];
}): readonly string[] {
  const fromArchive = [
    input.archive?.name, input.archive?.self_claim, input.archive?.user_name,
  ].filter((value): value is string => typeof value === 'string' && value.trim() !== '');
  const fromCognition = input.selfRows
    .filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null)
    .map((row) => (typeof row['id'] === 'string' && row['id'].startsWith('name:') ? row['id'].slice('name:'.length).trim() : ''))
    .filter((value) => value !== '');
  return [...new Set([...fromArchive, ...fromCognition])];
}
