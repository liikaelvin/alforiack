/**
 * core/memory/creed-recommend.ts —— 〔H316〕**推荐：从征兆那一段提一句断言（模型口注入，核心零 I/O）**
 *
 * ## 口径
 * `team/spec-creed-induction.md` §二②「推荐**只读征兆那一段的摘要**，提一句断言（提不出就答没有）」
 * ＋ §四 断言的形式约束（防金句病）：
 * ```
 * ① 能判对错（陈述句，不是描述）
 * ② 不出现具体日期／数字／专名（那是事实，不是断言）
 * ③ ≤25 字
 * ④ 不与桩的问句重复（复述不是归纳）
 * ```
 * **不设「几条事实才能推荐」的门槛**（所有者：「一句话深信不疑是能做到的」）：本件只判断言的**形式**，
 * 不看该桩下有几条事实，也不看票数——票数归 `creed-elect.ts` 与 `creed-store.ts`。
 *
 * ## 三种结果（读数里 `status`）
 * ```
 * claim    断言合格 ⇒ 交给选举
 * none     模型答空串 ⇒ 「没有断言」是合法答案（规格 §二「两种合法答案」之一），不重试、不记猜想
 * blocked  模型给了断言但形式不合格，带错重下 maxAttempts 次仍不合格 ⇒ 不立、不猜，读数里逐条给 blockedAt
 * ```
 * `blocked` 与 `none` 分开记：把「被约束拦下」混成「没有断言」是静默（那会让「断言写不成」这件事看不见）。
 *
 * ## 形式约束的判法（逐条可核；参数在 `app/data/creed.json:params.claimForm`）
 * | 条 | 判法 | 已知边界 |
 * |---|---|---|
 * | ① | 结尾是陈述标点（无 `？` `?`），且句内含**判断词表**里的词（`judgmentWords`，团队构造） | 判断词表是代理判据；「他是好人」靠「是」过，纯描写句靠词表拦 |
 * | ② | 命中 `datePattern`／`numberPattern`／注入的 `properNouns` 任一 ⇒ 拦，并把命中片段写进 `blockedAt` | 专名只认调用方注入的表（表外的专名拦不住） |
 * | ③ | 码点长度 ≤ `claimMaxChars`（25） | 标点计入长度（规格只说「≤25 字」） |
 * | ④ | 与桩的问句的字二元组包含度 ≥ `duplicateOverlap`（0.5）⇒ 拦 | 阈值与 H284 事实校验同档 |
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`askModel`／提示词正文／参数全由调用方注入。
 * - 提示词正文来自 `prompts/creed-recommend.v1.md`（装载口在适配层），本件不内联一份规则。
 * - 不重试成瘾：总次数 ≤ `maxAttempts`（默认 2：首次＋带错重下 1 次），仍不合格就报 `blocked`。
 */

import { bigramsOf } from './theme-of-event.js';

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 一次模型调用的请求（**本件造请求、调用方执行**：网络与密钥都在调用方）。 */
export interface CreedAskRequest {
  /** 推荐还是选举（调用方靠它分派日志／预算；本件两处各填各的）。 */
  readonly stage: 'recommend' | 'elect';
  readonly prompt: string;
  readonly promptVersion: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  /** 第几次（1 起）。 */
  readonly attempt: number;
}

/** 模型口（注入）：返回模型原文，解析与校验归本件。 */
export type CreedAskModel = (request: CreedAskRequest) => Promise<string> | string;

/** 断言的形式约束参数（`app/data/creed.json:params.claimForm`）。 */
export interface ClaimFormLimits {
  readonly claimMaxChars: number;
  readonly judgmentWords: readonly string[];
  /** 日期词的正则源串。 */
  readonly datePattern: string;
  /** 数字／中文数字＋量词的正则源串。 */
  readonly numberPattern: string;
  /** 专名表（调用方注入；空数组＝这一类不判，**不是**「没有专名」）。 */
  readonly properNouns: readonly string[];
  /** ④ 的重叠阈值（字二元组包含度）。 */
  readonly duplicateOverlap: number;
  /** 该桩的问句（§四④ 的比对对象）。 */
  readonly pegQuestion: string;
}

/** 一次形式判定的读数。 */
export interface ClaimFormReading {
  readonly ok: boolean;
  /** 拦下的条目（`①`…`④` 前缀，附原文片段）；`ok` 时为空数组。 */
  readonly blockedAt: readonly string[];
  /** 码点长度（③ 的读数）。 */
  readonly chars: number;
}

/** 补：`Array.from` 数码点（不按 UTF-16 单元数，免得 emoji 之类把长度算错）。 */
function codePointsOf(text: string): readonly string[] {
  return Array.from(text);
}

/** 断言与桩问句的字二元组包含度（`|bg(claim) ∩ bg(question)| / |bg(claim)|`）。 */
function overlapWith(claim: string, question: string): number {
  const claimGrams = bigramsOf(claim);
  if (claimGrams.size === 0) return 0;
  const questionGrams = bigramsOf(question);
  let shared = 0;
  for (const gram of claimGrams) if (questionGrams.has(gram)) shared += 1;
  return shared / claimGrams.size;
}

/**
 * **判断言的形式**（纯函数，四条逐条判；不判内容对错——那要靠选举）。
 *
 * @throws 入参形状不对／正则源串非法 ⇒ 抛并点名（坏参数不静默当「通过」）。
 */
export function checkClaimForm(claim: string, limits: ClaimFormLimits): ClaimFormReading {
  if (typeof claim !== 'string') fail(`checkClaimForm.claim 须为字符串：${JSON.stringify(claim)}`);
  if (!isRecord(limits)) fail(`checkClaimForm.limits 须为对象：${JSON.stringify(limits)}`);
  if (!Number.isInteger(limits.claimMaxChars) || limits.claimMaxChars < 1) {
    fail(`limits.claimMaxChars 须为 ≥1 的整数：${JSON.stringify(limits.claimMaxChars)}`);
  }
  if (!Array.isArray(limits.judgmentWords) || limits.judgmentWords.length === 0) fail('limits.judgmentWords 须为非空数组');
  if (!Array.isArray(limits.properNouns)) fail(`limits.properNouns 须为数组：${JSON.stringify(limits.properNouns)}`);
  if (typeof limits.pegQuestion !== 'string') fail('limits.pegQuestion 须为字符串');

  const text = claim.trim();
  const chars = codePointsOf(text);
  const blockedAt: string[] = [];

  // ① 陈述句：句末没有问号，且句内有判断词（代理判据，见文件头表格）。
  if (/[？?]/u.test(text)) blockedAt.push(`① 陈述句：含问号`);
  if (!limits.judgmentWords.some((word) => text.includes(word))) {
    blockedAt.push('① 陈述句：句内没有判断词（判断词表见 app/data/creed.json:claimForm.judgmentWords）');
  }

  // ② 不出现具体日期／数字／专名。
  for (const [name, source] of [['日期', limits.datePattern], ['数字', limits.numberPattern]] as const) {
    let re: RegExp;
    try {
      re = new RegExp(source);
    } catch (error) {
      fail(`limits.${name === '日期' ? 'datePattern' : 'numberPattern'} 不是合法正则：${error instanceof Error ? error.message : String(error)}`);
    }
    const matched = re.exec(text);
    if (matched !== null) blockedAt.push(`② ${name}：「${matched[0]}」`);
  }
  for (const name of limits.properNouns) {
    if (name !== '' && text.includes(name)) blockedAt.push(`② 专名：「${name}」`);
  }

  // ③ ≤25 字。
  if (chars.length > limits.claimMaxChars) blockedAt.push(`③ 长度：${String(chars.length)} 字 > ${String(limits.claimMaxChars)}`);

  // ④ 不与桩的问句重复。
  const overlap = overlapWith(text, limits.pegQuestion);
  if (overlap >= limits.duplicateOverlap) {
    blockedAt.push(`④ 重复桩问句：字二元组包含度 ${overlap.toFixed(3)} ≥ ${String(limits.duplicateOverlap)}`);
  }

  return Object.freeze({ ok: blockedAt.length === 0, blockedAt: Object.freeze(blockedAt), chars: chars.length });
}

/** 推荐的可调参数（`app/data/creed.json:params.recommend`）。 */
export interface RecommendParams {
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  readonly maxAttempts: number;
  readonly promptVersion: string;
}

/** 推荐那一段（**只这一段**；`texts` 是逐句原文，供事实校验与读数）。 */
export interface RecommendEntry {
  readonly segmentId: string;
  /** 条目 id（`topic-store.ts:entryIdOf` 的派生键；有就拼进提示词，便于对账，没有就不拼）。 */
  readonly entryId?: string;
  readonly summary: string;
  readonly texts: readonly string[];
}

/** 推荐的注入项（**核心不读文件、不发请求**）。 */
export interface RecommendDeps {
  readonly askModel: CreedAskModel;
  /** `prompts/creed-recommend.v1.md` 正文（逐字）。 */
  readonly promptBody: string;
  /** 征兆那段（规格 §二②「只读征兆那一段的摘要」）。 */
  readonly entry: RecommendEntry;
  /** 该桩的问句（桩表 `topic`；§四④ 的比对对象，也拼进提示词的【乙】）。 */
  readonly pegQuestion: string;
  readonly claimForm: ClaimFormLimits;
  readonly params: RecommendParams;
}

/** 推荐的读数。 */
export interface RecommendReading {
  readonly status: 'claim' | 'none' | 'blocked';
  /** 合格的断言；`none`／`blocked` 时为 `null`。 */
  readonly claim: string | null;
  readonly attempts: number;
  /** 每次尝试的模型原文（留档，便于复核）。 */
  readonly raw: readonly string[];
  /** 每次尝试的形式判定（与 `raw` 同序）。 */
  readonly forms: readonly ClaimFormReading[];
  /** 最后一次的拦截条目（`claim`／`none` 时为空数组）。 */
  readonly blockedAt: readonly string[];
}

/** 拼【乙】段（只放征兆那一段的摘要与原文；不拼历史事实——那是选举的事）。 */
export function buildRecommendPrompt(deps: { readonly promptBody: string; readonly entry: RecommendEntry; readonly pegQuestion: string; readonly attempt: number; readonly errors: readonly string[] }): string {
  const parts = [
    deps.promptBody,
    '',
    '本次输入',
    `这件事的问句：${deps.pegQuestion}`,
    `【甲】征兆这一段（段落编号 ${deps.entry.segmentId}${deps.entry.entryId === undefined ? '' : `，条目 ${deps.entry.entryId}`}）：`,
    deps.entry.summary,
    '【乙】这一段的原文：',
    ...deps.entry.texts.map((text, index) => `${String(index + 1)}. ${text}`),
  ];
  if (deps.errors.length > 0) {
    parts.push(`上一次回复没通过形式校验：${deps.errors.join('；')}。请按规则重给一句断言，只回一行 JSON。`);
  }
  return parts.join('\n');
}

/** 宽容解析：从一个可能带代码块的字串里取 `{...}` 并读 `claim`。 */
function parseClaim(reply: string): { readonly claim: string } {
  const text = reply.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) fail(`推荐回复里没有 JSON 对象：${JSON.stringify(text.slice(0, 200))}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    fail(`推荐回复不是合法 JSON：${error instanceof Error ? error.message : String(error)}｜原文 ${JSON.stringify(text.slice(0, 200))}`);
  }
  if (!isRecord(parsed)) fail(`推荐回复须为 JSON 对象：${JSON.stringify(parsed)}`);
  const claim = parsed.claim;
  if (typeof claim !== 'string') fail(`推荐回复缺字符串 claim：${JSON.stringify(claim)}`);
  return { claim };
}

/**
 * **推荐**（纯函数＋注入）：拼提示词 → `askModel` → 解析 → 形式校验 → 不合格带错重下（≤`maxAttempts`）。
 *
 * 空串 ⇒ `status:'none'`（合法答案，不重试）；全部尝试都被形式约束拦下 ⇒ `status:'blocked'`（逐条给 blockedAt）。
 * 回复不是 JSON／缺 `claim` 键 ⇒ 抛（口径错与「断言不合格」不是一回事，混在一起就看不见了）。
 */
export async function recommendClaim(deps: RecommendDeps): Promise<RecommendReading> {
  if (!isRecord(deps)) fail(`recommendClaim 入参须为对象：${JSON.stringify(deps)}`);
  if (typeof deps.askModel !== 'function') fail('缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）');
  if (typeof deps.promptBody !== 'string' || deps.promptBody.trim() === '') fail('缺注入 promptBody（prompts/creed-recommend.v1.md 正文）');
  const params = deps.params;
  if (!isRecord(params)) fail(`缺注入 params：${JSON.stringify(params)}`);
  if (!Number.isInteger(params.maxAttempts) || params.maxAttempts < 1) {
    fail(`params.maxAttempts 须为 ≥1 的整数：${JSON.stringify(params.maxAttempts)}`);
  }
  if (!isRecord(deps.entry) || typeof deps.entry.segmentId !== 'string' || typeof deps.entry.summary !== 'string'
    || !Array.isArray(deps.entry.texts)) {
    fail(`缺注入 entry（{segmentId, summary, texts}）：${JSON.stringify(deps.entry)}`);
  }

  const raw: string[] = [];
  const forms: ClaimFormReading[] = [];
  let errors: readonly string[] = [];
  for (let attempt = 1; attempt <= params.maxAttempts; attempt += 1) {
    const prompt = buildRecommendPrompt({
      promptBody: deps.promptBody,
      entry: deps.entry,
      pegQuestion: deps.pegQuestion,
      attempt,
      errors,
    });
    const reply = await deps.askModel(Object.freeze({
      stage: 'recommend' as const,
      prompt,
      promptVersion: params.promptVersion,
      maxTokens: params.maxTokens,
      temperature: params.temperature,
      reasoningEffort: params.reasoningEffort,
      attempt,
    }));
    if (typeof reply !== 'string') fail(`askModel 须返回字符串：${JSON.stringify(reply)}`);
    raw.push(reply);
    const parsed = parseClaim(reply);
    const claim = parsed.claim.trim();
    if (claim === '') {
      return Object.freeze({
        status: 'none' as const, claim: null, attempts: attempt,
        raw: Object.freeze([...raw]), forms: Object.freeze([...forms]), blockedAt: Object.freeze([]),
      });
    }
    const form = checkClaimForm(claim, deps.claimForm);
    forms.push(form);
    if (form.ok) {
      return Object.freeze({
        status: 'claim' as const, claim, attempts: attempt,
        raw: Object.freeze([...raw]), forms: Object.freeze([...forms]), blockedAt: Object.freeze([]),
      });
    }
    errors = form.blockedAt;
  }
  return Object.freeze({
    status: 'blocked' as const, claim: null, attempts: params.maxAttempts,
    raw: Object.freeze([...raw]), forms: Object.freeze([...forms]), blockedAt: Object.freeze([...errors]),
  });
}
