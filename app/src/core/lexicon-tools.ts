/**
 * core/lexicon-tools.ts —— 〔R67〕**「查说法」「记说法」两件工具的唯一实现口**（纯函数，零 I/O）
 *
 * 口径：`team/spec-cognition-layer.md`（认知层＝她的语言经验：一个表述 → 它该怎么被认）
 * ＋ `team/spec-tool-gateway.md` §一（默认拒绝／要什么给什么／**写＝请求：目标＋新值＋期望回执**）§四（写前一律先校验）。
 *
 * ## 它是什么 / 不是什么
 * - **是**：`core/cognition-store.ts` 那套纯函数（`normalize`／`lookup`／`patch`）**外面那一层工具语义**——
 *   「说法 → 命中条目（类别／读法／强弱／有效期）」和「说法 ＋ 读法 ＋ 强弱 ＋ 类别 → 一条 upsert」。
 * - **不是**：读写盘（盘上那一份在 `adapters/lexicon-store.ts`）、不是第二个存储（表只有一张，
 *   产品内置条目与她记的条目**同一个 `CognitionState`**）、不调模型。
 *
 * ## 纪律（逐条，对应简报）
 * 1. **只认八类**（`COGNITION_KINDS`，`cognition-store.ts` 的既有清单，本件不自立第二套）；
 * 2. **类别可省**，但只在这个意义上可省：说法已在表里（归一化精确命中同一条目）⇒ **沿用该条目的类别**；
 *    表里没有又不是八类之一 ⇒ **拒收并点名**（不猜、不默认某一类）；
 * 3. **私人约定必须带 `audience`**（只对某段关系成立）；非私人约定给了 `audience` ⇒ 也拒收
 *    （`cognition-store.ts:assertEntry` 不许普通条目冒充私人约定）；
 * 4. **强弱只认 `strong`／`weak`**，认不出 ⇒ **拒收**（**不许默认弱**——那会把「强」静默降级成只 hint）；
 * 5. **覆盖式**：同 key（＝同一个说法走同一条 id）再记一次 ⇒ `patch` 替换旧的，层里不并存（`cognition-store.ts:patch`）；
 * 6. **写＝请求**：入参是「哪个说法 ＋ 新值」，**不是**整包；回执只给 `{ok, id, before, after}` 这一档
 *    （形状见 `adapters/lexicon-store.ts`；本件只产 receipt 的内容部分）。
 *
 * ## 有效期
 * `CognitionEntry` 的既有形状（spec §三）**没有**有效期字段 ⇒ 命中视图的 `validUntil` 恒 `null`，
 * 并同时给 `validity: 'none'`（＝「这条不过期／表里根本没有这个字段」，不是「过期时间未知」）。
 * 不编一个日期填上去。
 */
import {
  COGNITION_KINDS, TRIGGER_STRENGTHS, lookup as cognitionLookup, normalize,
} from './cognition-store.js';
import type {
  CognitionEntry, CognitionHitBy, CognitionKind, CognitionState, TriggerStrength,
} from './cognition-store.js';

/** 两件工具的机读名与中文名（提示词与仪器都读这一份，禁两处各写一遍）。 */
export const LEXICON_TOOL_NAMES = Object.freeze({ query: '查说法', remember: '记说法' } as const);
export type LexiconToolId = keyof typeof LEXICON_TOOL_NAMES;

/** 「查说法」的入参（逐字＝简报：`{说法}`；`audience` 只对私人约定有意义）。 */
export interface LexiconQueryInput {
  readonly 说法: string;
  /** 关系归属（私人约定必需；不给 ⇒ 一条私人约定都不参与，与 `lookup` 同口径）。 */
  readonly audience?: string;
}

/** 命中一条的读法视图（类别／读法／强弱／有效期——简报逐项）。 */
export interface LexiconHitView {
  readonly id: string;
  readonly kind: CognitionKind;
  readonly read: string;
  readonly strength: TriggerStrength;
  /** 命中的那个触发形式（原样）。 */
  readonly form: string;
  readonly hitBy: CognitionHitBy;
  /** 有效期：条目形状没有这个字段 ⇒ 恒 `null`（见文件头「有效期」）。 */
  readonly validUntil: number | null;
  readonly validity: 'none';
  /** 私人约定的归属（非私人约定不出现这一格）。 */
  readonly privateWith?: string;
}

/** 「查说法」的返回：命中 ⇒ `hits` 非空；未命中 ⇒ `empty:true` ＋ **原因**（不编条目）。 */
export type LexiconQueryResult =
  | { readonly ok: true; readonly 说法: string; readonly hits: readonly LexiconHitView[]; readonly empty: false }
  | { readonly ok: true; readonly 说法: string; readonly hits: readonly []; readonly empty: true; readonly emptyReason: string };

/** 「记说法」的入参（逐字＝简报：`{说法, 读法, 强弱, 类别?}`；`audience` 只对私人约定有意义）。 */
export interface LexiconRememberInput {
  readonly 说法: string;
  readonly 读法: string;
  readonly 强弱: string;
  readonly 类别?: string;
  readonly audience?: string;
}

/** 校验不过的回执（系统语域：技术词，不写人话——`spec-tool-gateway.md` §七）。 */
export interface LexiconReject {
  readonly ok: false;
  readonly reason: string;
  readonly detail: string;
}

/** 校验通过、还没落盘的一条（`patch` 的入参 ＋ 沿用登记）。 */
export interface LexiconRememberPlan {
  readonly ok: true;
  readonly id: string;
  readonly entry: CognitionEntry;
  /** 表里已有同 id 的条目（这次是覆盖，不是新增）。 */
  readonly overwritten: boolean;
  /** 本次**沿用**了旧条目的哪些字段（`kind`／`tags`／`triggers(其它形式)`／`effect.emotion`）；新增条目为空数组。 */
  readonly inherited: readonly string[];
}

export type LexiconPlanResult = LexiconRememberPlan | LexiconReject;

const reject = (reason: string, detail: string): LexiconReject => ({ ok: false, reason, detail });

/** 说法 → 条目标识（同一说法恒同一 id ⇒ 「再记同 key」必然覆盖而不是并存）。 */
export function lexiconIdOf(说法: string): string {
  return `lex|${normalize(说法)}`;
}

/** 表里与这个说法**归一化精确**同形的条目（不看通配／前缀：那条路是检索，不是「同一个 key」）。 */
function exactEntryOf(state: CognitionState, 说法: string): CognitionEntry | undefined {
  const want = normalize(说法);
  if (want === '') return undefined;
  return state.entries.find((entry) => entry.triggers.some((trigger) => normalize(trigger.form, true) === want));
}

/* ───────────────────────── 工具一：查说法 ───────────────────────── */

/**
 * **查说法**：给一个说法 ⇒ 命中条目（类别／读法／强弱／有效期）。
 *
 * 检索本身**不在这里重写**：直接调 `cognition-store.ts:lookup`（三级：精确 → 通配／前缀 → 未命中，
 * 私人约定按 `audience` 挡）。本件只把 `CognitionHit` 翻成工具视图，并把「空」的原因写成人能读的一句。
 */
export function queryLexeme(state: CognitionState, input: LexiconQueryInput): LexiconQueryResult {
  const 说法 = typeof input.说法 === 'string' ? input.说法 : '';
  const hit = cognitionLookup(state, 说法, input.audience === undefined ? undefined : { audience: input.audience });
  if (hit.status === 'miss') {
    const tail = hit.privateSkipped.length === 0
      ? ''
      : `；另有 ${String(hit.privateSkipped.length)} 条私人约定（${hit.privateSkipped.join('／')}）因关系不符被挡掉（私人约定不外推）`;
    return { ok: true, 说法, hits: [], empty: true, emptyReason: `${hit.reason}${tail}` };
  }
  const view: LexiconHitView = {
    id: hit.entry.id,
    kind: hit.entry.kind,
    read: hit.entry.read,
    strength: hit.strength,
    form: hit.form,
    hitBy: hit.hitBy,
    validUntil: null,
    validity: 'none',
    ...(hit.entry.privateWith === undefined ? {} : { privateWith: hit.entry.privateWith }),
  };
  return { ok: true, 说法, hits: [view], empty: false };
}

/* ───────────────────────── 工具二：记说法 ───────────────────────── */

/**
 * **记说法**（**不落盘**：校验 ＋ 组出要 `patch` 的那一条）：入参 `{说法, 读法, 强弱, 类别?, audience?}`。
 *
 * 逐条校验（任一不过 ⇒ `{ok:false, reason, detail}`，**不写、不猜、不默认**）：
 * - `说法`／`读法` 非空；
 * - `强弱` ∈ `{strong, weak}`（认不出 ⇒ 拒收，**不许默认弱**）；
 * - `类别` 给了 ⇒ 必须在八类清单里（点名越界的那个值）；没给 ⇒ 只允许「表里已有同形条目」时沿用它的类别，
 *   否则拒收并点名（八类全列）；
 * - `类别='私人约定'`（或沿用的旧条目是私人约定）⇒ **必须给 `audience`**；
 *   反之 `audience` 给了但类别不是私人约定 ⇒ 拒收（普通条目不许冒充私人约定）。
 */
export function planLexemeRecord(
  state: CognitionState,
  input: LexiconRememberInput,
  options: { readonly writtenAt: number },
): LexiconPlanResult {
  const 说法 = typeof input.说法 === 'string' ? input.说法.trim() : '';
  const 读法 = typeof input.读法 === 'string' ? input.读法.trim() : '';
  const 强弱 = typeof input.强弱 === 'string' ? input.强弱.trim() : '';
  if (说法 === '') return reject('target-empty', '说法为空：写请求必须给「改哪个说法」（不许整包写）');
  if (normalize(说法) === '') return reject('target-empty', `说法「${说法}」归一化后没有字符（只有标点／空白）⇒ 检索时永不命中`);
  if (读法 === '') return reject('read-empty', '读法为空：必须写「他这么说时是什么意思／该怎么接」');
  if (!(TRIGGER_STRENGTHS as readonly string[]).includes(强弱)) {
    return reject('strength-invalid', `强弱「${强弱}」不在 strong／weak（认不出就拒收，不许默认弱）`);
  }
  const existing = exactEntryOf(state, 说法);
  const givenKind = typeof input.类别 === 'string' ? input.类别.trim() : undefined;
  if (givenKind !== undefined && !(COGNITION_KINDS as readonly string[]).includes(givenKind)) {
    return reject('kind-unknown', `类别「${givenKind}」不在八类内（${COGNITION_KINDS.join('／')}）`);
  }
  const kind = (givenKind ?? existing?.kind) as CognitionKind | undefined;
  if (kind === undefined) {
    return reject('kind-required', `表里没有「${说法}」这条，类别也没给 ⇒ 无法归类（八类之一：${COGNITION_KINDS.join('／')}）`);
  }
  const audience = typeof input.audience === 'string' ? input.audience.trim() : undefined;
  if (kind === '私人约定' && (audience === undefined || audience === '')) {
    return reject('audience-required', `类别是私人约定但没给 audience：私人约定只对某段关系成立（条目 ${lexiconIdOf(说法)}）`);
  }
  if (kind !== '私人约定' && audience !== undefined && audience !== '') {
    return reject('audience-not-allowed', `类别「${kind}」不是私人约定却给了 audience「${audience}」：普通条目不许冒充私人约定`);
  }

  // 触发形式：这个说法本身那条换成新的强弱；旧条目其它形式**照旧保留**（一条认知可挂多个触发形式）。
  const form = 说法;
  const wantNorm = normalize(form, true);
  const keptTriggers = (existing?.triggers ?? []).filter((trigger) => normalize(trigger.form, true) !== wantNorm);
  const triggers = [{ form, strength: 强弱 as TriggerStrength }, ...keptTriggers];
  // effect：**读法变了，风格就跟着变**（`style` 是「该怎么接」，由读法决定）⇒ 每次都落新的 `style: 读法`；
  // 旧条目里已经写好的**情绪推动量**（`effect.emotion`）照旧**沿用**（不把 d_joy 这种标定过的数清掉）。
  // 新增条目没有旧 emotion 可沿用 ⇒ 只落 `{style: 读法}`（只影响表达风格，推动量由 `pipeline.ts` 的样式分支压成 0），
  // **不编情绪数值**。
  const effect = existing?.effect.emotion === undefined
    ? { style: 读法 }
    : { emotion: existing.effect.emotion, style: 读法 };
  const inherited: string[] = [];
  if (existing !== undefined) {
    inherited.push('kind', 'triggers(其它形式)');
    if (existing.effect.emotion !== undefined) inherited.push('effect.emotion');
    if (existing.tags.length > 0) inherited.push('tags');
  }
  const entry: CognitionEntry = {
    id: existing?.id ?? lexiconIdOf(说法),
    kind,
    read: 读法,
    tags: existing?.tags ?? [],
    triggers,
    effect,
    source: 'model',
    writtenAt: options.writtenAt,
    ...(kind === '私人约定' ? { privateWith: audience as string } : {}),
  };
  return { ok: true, id: entry.id, entry, overwritten: existing !== undefined, inherited };
}

/* ───────────────────────── 工具声明（提示词用；唯一出处） ───────────────────────── */

/**
 * 两件工具在提示词里的**声明文本**（短、每条一行——`spec-her-tools.md` 总则）。
 * 只写「能做什么／入参／返回／查不到怎样」，不写「你应该去查」。
 *
 * ⚠️ 本单**不**把它塞进 `core/retrieval-round.ts:retrievalToolsDeclaration()`（那是既有的三件检索工具、
 * 走 `〔检索〕` 文本协议）。接线口留给下一单：接了才算「她真能调用」，本单只保证实现与读数在（见报告）。
 */
export function lexiconToolsDeclaration(): string {
  return [
    '=== 你能查／能记的说法 ===',
    `- ${LEXICON_TOOL_NAMES.query}（lexicon.query）：入参 {说法}；返回命中的条目：类别、读法、强弱、有效期（表里没有有效期字段 ⇒ null）`,
    `- ${LEXICON_TOOL_NAMES.remember}（lexicon.remember）：入参 {说法, 读法, 强弱, 类别?, audience?}；返回 {ok, id}`,
    `类别只认八类：${COGNITION_KINDS.join('／')}；私人约定必须带 audience（只对那段关系成立）。`,
    '查不到就如实返回空，不会替你编；记说法的同一个说法再记一次 ＝ 覆盖旧的（不并存）。',
  ].join('\n');
}
