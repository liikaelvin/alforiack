/**
 * core/memory/creed-growth.ts —— 〔H319〕**成长：底色是重算出来的，不是累加上去的**（纯函数＋模型口注入）
 *
 * ## 口径（`team/spec-*` 未定稿，本单按派单逐条落）
 * ```
 * 评价时机  creed 升为核心的那一刻，一次模型调用；读数落 creed.affectionPush ＋ creed.growthWhy
 * 底色      affection = base ＋ Σ（当前有效信念的 affectionPush）   ← recomputeAffection，现算
 * 有效      status = 'standing' 且 id ∈ core.creedIds（只有核心信念推动底色）
 * 掉核心    从 core.creedIds 摘掉即可：这一条的推动自动消失，不需要回滚代码，也没有可退回的状态
 * ```
 *
 * ## 三条纪律（都能单独红）
 * - **只动感情与轴，不动情绪**：`aff_*` 六维是长期底色、13 根轴是人格层（R109）；`emo_*` 十维是「此刻」，
 *   归 `numeric/emotion-*`，本件不认识 `emo_` 前缀（传进来就抛，点名那个维）。
 * - **重算幂等**：同 base ＋ 同核心集 ＋ 同信念池 ⇒ 逐字同结果，连算两次不变（没有「已应用」标记，
 *   也没有 `growthAppliedAt` 这个字段）。
 * - **超上限报错、不截断**：`push` 任一分量 |值| > `params.growth.pushMaxAbs` ⇒ 抛；基座缺维 ⇒ 记进
 *   `skipped` 并逐维写原因（不按 0 顶、不静默吞）。
 *
 * ## 为什么不在这里读参数／读文件／读时钟
 * 与 `creed-recommend.ts`／`creed-elect.ts` 同纪律：提示词正文、六个维名、±上限、预算全部由调用方注入
 * （装载口 `adapters/creed-growth.ts`，参数件 `app/data/creed.json:params.growth`）。本件零 I/O、不读时钟。
 *
 * ## 〔R109〕成长的作用面扩到**全部初始化轴**（`team/DECISIONS-xinyun.md` #52）
 * ```
 * 轴值(axis) = 初始值(axis) ＋ Σ（当前有效核心记忆在该轴上的增量）     ← recomputeAxes
 * 有效      status = 'standing' 且 id ∈ core.creedIds（与底色同一条判据）
 * 失效即卸  摘掉／标 superseded ⇒ 该核心在各轴的增量全部消失 ⇒ 轴值回退（不是回滚，是重算）
 * ```
 * - **轴的键族**：`S1`…`S8`（关系／底色层）与 `P1`…`P5`（性格层），共 13 根；**具体 id 清单由装载口
 *   从 `app/data/preset-axis.json` 注入**（`GrowthParams.axisIds`／`AxisRecomputeOptions.axisIds`）——
 *   本件**不手抄**、也不猜（自造的轴 id 在装载期／重算期抛错点名）。
 * - **形状复用**：轴增量与底色 push 是**同一条记录**（`creed.affectionPush`，键＝感情维 `aff_*` 或
 *   13 轴 id 之一，值＝有符号增量）；**不建第二套存储**。两族键各归各的算式：
 *   `aff_*` 进 {@link recomputeAffection}（底色），轴 id 进 {@link recomputeAxes}（轴值）；
 *   各自遇到对方的键**跳过并写明原因**，不改写、不静默吞。
 * - **不夹区间**：轴值不截断（`−100…+100` 是初始化滑条的值域，不是本层的边界；超了宁可看得见）。
 * - **不加时间门槛**：立住／升核的条件一个字不改（归 `creed-store.ts`）；本层只看「此刻是否有效」。
 */

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 感情维的前缀（长期底色；情绪维是 `emo_`，本件按前缀把两类分开，不去猜维名清单）。 */
export const AFFECTION_DIM_PREFIX = 'aff_';

/**
 * 〔R109〕轴的键**形状**（`S1`…`S8`／`P1`…`P5`）：只用来判「这个键像轴」，**不是清单**。
 * 真清单只来自 `app/data/preset-axis.json`（由装载口注入），本件不手抄 13 个 id。
 */
export const AXIS_KEY_PATTERN = /^[SP][0-9]+$/u;

/** 这个键看起来是不是轴 id（形状判据；是否合法另由注入的 `axisIds` 判）。 */
export function isAxisKey(key: string): boolean {
  return AXIS_KEY_PATTERN.test(key);
}

/** 有效信念的状态（只有它推动底色；别的状态进了核心集也逐条列出「不推」）。 */
export const EFFECTIVE_CREED_STATUS = 'standing';

/** 一次成长评价的模型口（注入；网络与密钥都在调用方）。 */
export interface GrowthAskRequest {
  readonly stage: 'growth';
  readonly prompt: string;
  readonly promptVersion: string;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  /** 第几次（1 起）。 */
  readonly attempt: number;
}

/** 模型口（注入）：返回模型原文，解析与校验归本件。 */
export type GrowthAskModel = (request: GrowthAskRequest) => Promise<string> | string;

/** 成长评价的可调参数（`app/data/creed.json:params.growth`）。 */
export interface GrowthParams {
  /** 评价对象：感情六维（按 `app/data/parameters.json` 实际登记）。 */
  readonly dims: readonly string[];
  /**
   * 〔R109〕评价对象的**另一族**：初始化里的全部轴 id（`S1`…`S8`／`P1`…`P5`，共 13 根），
   * 由装载口从 `app/data/preset-axis.json` 读入（`axes[]` ＋ `personalityAxes[]`）。
   * **不给 ⇒ 轴键一律不收**（不猜、不拿形状宽的 `S*`／`P*` 顶替清单）。
   */
  readonly axisIds?: readonly string[];
  /** 一次评价对任一维／任一轴的影响上限（绝对值，派单口径 ±0.3；团队构造·可调）。 */
  readonly pushMaxAbs: number;
  /** 支撑事实条数的下限／上限（派单「3–5 条」）。 */
  readonly minFacts: number;
  readonly maxFacts: number;
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  readonly maxAttempts: number;
  readonly promptVersion: string;
}

/** 一条支撑事实（送进提示词的就是摘要；`entryId` 有就写，便于对账）。 */
export interface GrowthFact {
  readonly entryId?: string;
  readonly summary: string;
}

/** 该桩的一条落选猜想（`claim` ＋ 当时的票型）。 */
export interface GrowthGuessLine {
  readonly claim: string;
  readonly votes: readonly { readonly vote: string }[];
}

/** 该桩的一条被改写掉的旧断言（`creed.history` 的一段）。 */
export interface GrowthRewriteLine {
  readonly claim: string;
  readonly why: string;
}

/**
 * **该桩的历史**（成长评价的输入之一）：
 * ```
 * guesses   落选的猜想（claim ＋ 票型）—— 这条桩过去被否掉的那些说法
 * rewrites  被改写的旧断言（creed.history）—— 这条桩上换掉过的那些说法
 * ```
 * 目的：让「从不信到信」那段历史参与评价，而不是另设一本记账。
 */
export interface GrowthPegHistory {
  readonly guesses?: readonly GrowthGuessLine[];
  readonly rewrites?: readonly GrowthRewriteLine[];
}

/** 成长评价的读数。 */
export interface GrowthReading {
  /** 只含非零维；全为零 ⇒ 空对象（合法：这条信念不改变关系）。 */
  readonly push: Readonly<Record<string, number>>;
  readonly why: string;
  readonly attempts: number;
  /** 每次尝试的模型原文（留档）。 */
  readonly raw: readonly string[];
}

/** 票型一行：支持／反对／无关各自的票数（票面照 `creed-elect.ts:CREED_VOTES`）。 */
function tallyLineOf(votes: readonly { readonly vote: string }[]): string {
  const counts = ['支持', '反对', '无关'].map((kind) => `${kind} ${String(votes.filter((vote) => vote.vote === kind).length)}`);
  return `票型 ${counts.join('／')}`;
}

/** 该桩历史的提示词段落（逐条列；一条都没有时如实写「只有现在这一句说法」）。 */
function historyLinesOf(history: GrowthPegHistory | undefined): string[] {
  const guesses = history?.guesses ?? [];
  const rewrites = history?.rewrites ?? [];
  const lines = ['【乙】这条桩的历史（过去有过别的说法）：'];
  if (guesses.length === 0 && rewrites.length === 0) {
    lines.push('这条桩过去只有现在这一句说法（没有落选的猜想，也没有被改写的旧断言）。');
    return lines;
  }
  lines.push(`落选的猜想（共 ${String(guesses.length)} 条）：`);
  if (guesses.length === 0) lines.push('（没有落选的猜想）');
  guesses.forEach((guess, index) => {
    lines.push(`${String(index + 1)}. ${guess.claim}｜${tallyLineOf(guess.votes)}`);
  });
  lines.push(`被改写的旧断言（共 ${String(rewrites.length)} 条）：`);
  if (rewrites.length === 0) lines.push('（没有被改写的旧断言）');
  rewrites.forEach((rewrite, index) => {
    lines.push(`${String(index + 1)}. ${rewrite.claim}｜改写原因：${rewrite.why}`);
  });
  return lines;
}

/** 拼成长评价提示词：正文 ＋ 断言 ＋ 支撑事实 ＋ 该桩的问句 ＋ 该桩的历史。 */
export function buildGrowthPrompt(deps: {
  readonly promptBody: string;
  readonly claim: string;
  readonly peg: string;
  readonly pegQuestion: string;
  readonly facts: readonly GrowthFact[];
  readonly errors: readonly string[];
  readonly pegHistory?: GrowthPegHistory;
}): string {
  if (typeof deps.promptBody !== 'string' || deps.promptBody.trim() === '') fail('缺注入 promptBody（prompts/creed-growth.v1.md 正文）');
  const parts = [
    deps.promptBody,
    '',
    '本次输入',
    `这件事的问句：${deps.pegQuestion}`,
    `桩：${deps.peg}`,
    `断言：${deps.claim}`,
    `【甲】支撑这句断言的事实（共 ${String(deps.facts.length)} 条）：`,
    ...deps.facts.map((fact, index) => `${String(index + 1)}. ${fact.entryId === undefined ? '' : `${fact.entryId}｜`}${fact.summary}`),
    ...historyLinesOf(deps.pegHistory),
  ];
  if (deps.errors.length > 0) {
    parts.push(`上一次回复没通过校验：${deps.errors.join('；')}。请按规则重给一次，只回一行 JSON。`);
  }
  return parts.join('\n');
}

/** 一次成长评价读数的形状校验结果（`ok=false` 时 `errors` 是逐条不合格原文）。 */
export interface GrowthPushReading {
  readonly ok: boolean;
  readonly push: Readonly<Record<string, number>>;
  readonly why: string;
  readonly errors: readonly string[];
}

/**
 * **校验一次成长评价的读数**（纯函数）：
 * ```
 * ① push 段是对象；键＝注入的感情维（`aff_` 前缀）**或**注入的 13 轴 id（`S1`…`S8`／`P1`…`P5`）；
 *    别的键／自造的轴 id ⇒ 记不合格并点名
 * ② 每值有限数、|值| ≤ pushMaxAbs（超上限 ⇒ 记不合格，不截断——截断会让「模型给了 0.9」这件事看不见）
 * ③ 零值维不收（只给非零维）；全为零 ⇒ 空 push，合法
 * ④ why 是非空串一句话
 * ```
 * 〔R109〕键族**由"只 aff_"扩为"aff_ ＋ 任意初始化轴"**：两族共用同一条记录（不建第二套存储），
 * 值都是**有符号增量**（正＝加、负＝减）；轴的合法性只认注入的 `params.axisIds`，不认形状。
 * 不合格项写进 `errors`（供带错重下），形状级错误直接抛。
 */
export function validateGrowthPush(
  rawPush: unknown,
  rawWhy: unknown,
  params: Pick<GrowthParams, 'dims' | 'pushMaxAbs' | 'axisIds'>,
): GrowthPushReading {
  if (!isRecord(params)) fail(`validateGrowthPush.params 须为对象：${JSON.stringify(params)}`);
  if (!Array.isArray(params.dims) || params.dims.length === 0) fail('validateGrowthPush.params.dims 须为非空数组');
  if (typeof params.pushMaxAbs !== 'number' || !Number.isFinite(params.pushMaxAbs) || params.pushMaxAbs <= 0) {
    fail(`validateGrowthPush.params.pushMaxAbs 须为 >0 的有限数：${JSON.stringify(params.pushMaxAbs)}`);
  }
  const axisIds = params.axisIds ?? [];
  if (!Array.isArray(axisIds)) fail(`validateGrowthPush.params.axisIds 须为数组：${JSON.stringify(params.axisIds)}`);
  const errors: string[] = [];
  const push: Record<string, number> = {};
  if (!isRecord(rawPush)) {
    errors.push(`缺 push 段（须为「维名／轴 id → 数值」的对象）`);
  } else {
    for (const [dim, value] of Object.entries(rawPush)) {
      const isAffDim = params.dims.includes(dim);
      const isAxis = axisIds.includes(dim);
      if (!isAffDim && !isAxis) {
        if (isAxisKey(dim)) {
          errors.push(`push 的轴 id 须取自初始化轴表（app/data/preset-axis.json 的 ${axisIds.length === 0 ? '（未注入 axisIds）' : axisIds.join('／')}）：${JSON.stringify(dim)}不在其中`
            + '（不自造轴 id）');
        } else {
          errors.push(`push 的键取自感情维 ${params.dims.join('／')} 或轴 id ${axisIds.length === 0 ? '（未注入 axisIds）' : axisIds.join('／')}：${JSON.stringify(dim)}不在其中`
            + (dim.startsWith('emo_') ? '（emo_ 是此刻的情绪十维，成长只动长期底色与人格轴）' : ''));
        }
        continue;
      }
      if (isAffDim && !dim.startsWith(AFFECTION_DIM_PREFIX)) {
        errors.push(`push 的键须为感情维（aff_ 前缀）或轴 id：${JSON.stringify(dim)}`);
        continue;
      }
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push(`push.${dim} 须为有限数：${JSON.stringify(value)}`);
        continue;
      }
      if (Math.abs(value) > params.pushMaxAbs) {
        errors.push(`push.${dim}=${String(value)} 超单次上限 ±${String(params.pushMaxAbs)}（超了报错，不做截断）`);
        continue;
      }
      if (value !== 0) push[dim] = value;
    }
  }
  let why = '';
  if (typeof rawWhy !== 'string' || rawWhy.trim() === '') errors.push('缺 why（一句话说明这条信念为什么推动这几个维／轴）');
  else why = rawWhy.trim();
  return Object.freeze({ ok: errors.length === 0, push: Object.freeze(push), why, errors: Object.freeze(errors) });
}

/** 宽容解析：从一个可能带代码块的字串里取 `{...}` 并读 `push` 与 `why`。 */
function parseGrowthReply(reply: string): { readonly push: unknown; readonly why: unknown } {
  const text = reply.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) fail(`成长评价回复里没有 JSON 对象：${JSON.stringify(text.slice(0, 200))}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    fail(`成长评价回复不是合法 JSON：${error instanceof Error ? error.message : String(error)}｜原文 ${JSON.stringify(text.slice(0, 200))}`);
  }
  if (!isRecord(parsed)) fail(`成长评价回复须为 JSON 对象：${JSON.stringify(parsed)}`);
  return { push: parsed.push, why: parsed.why };
}

/** 成长评价的注入项（核心不读文件、不发请求）。 */
export interface GrowthDeps {
  readonly askModel: GrowthAskModel;
  /** `prompts/creed-growth.v1.md` 正文（逐字）。 */
  readonly promptBody: string;
  readonly claim: string;
  readonly peg: string;
  /** 该桩的问句（桩表 `topic`）。 */
  readonly pegQuestion: string;
  readonly facts: readonly GrowthFact[];
  /** 该桩的历史（落选的猜想＋被改写的旧断言）；给了就写进提示词，让「从不信到信」参与评价。 */
  readonly pegHistory?: GrowthPegHistory;
  readonly params: GrowthParams;
}

/**
 * **成长评价**（纯函数＋注入）：拼提示词 → `askModel` → 解析 → 校验 → 不合格带错重下（≤`maxAttempts`）。
 *
 * @throws 事实条数不在 `[minFacts, maxFacts]`／回复不是 JSON／全部尝试都过不了校验 —— 抛并点名。
 *   事实条数超上限时**只取前 maxFacts 条**（口径写清：多出来的事实不送进这次评价，不是静默截断读数）。
 */
export async function evaluateGrowth(deps: GrowthDeps): Promise<GrowthReading> {
  if (!isRecord(deps)) fail(`evaluateGrowth 入参须为对象：${JSON.stringify(deps)}`);
  if (typeof deps.askModel !== 'function') fail('缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）');
  if (typeof deps.promptBody !== 'string' || deps.promptBody.trim() === '') fail('缺注入 promptBody（prompts/creed-growth.v1.md 正文）');
  if (typeof deps.claim !== 'string' || deps.claim.trim() === '') fail(`evaluateGrowth.claim 须为非空串：${JSON.stringify(deps.claim)}`);
  if (typeof deps.pegQuestion !== 'string') fail(`evaluateGrowth.pegQuestion 须为字符串：${JSON.stringify(deps.pegQuestion)}`);
  const params = deps.params;
  if (!isRecord(params)) fail(`缺注入 params：${JSON.stringify(params)}`);
  if (!Number.isInteger(params.maxAttempts) || params.maxAttempts < 1) {
    fail(`params.maxAttempts 须为 ≥1 的整数：${JSON.stringify(params.maxAttempts)}`);
  }
  if (!Number.isInteger(params.minFacts) || !Number.isInteger(params.maxFacts) || params.minFacts < 1
    || params.maxFacts < params.minFacts) {
    fail(`params.minFacts／maxFacts 须为 ≥1 且 minFacts ≤ maxFacts：${JSON.stringify([params.minFacts, params.maxFacts])}`);
  }
  if (!Array.isArray(deps.facts)) fail(`evaluateGrowth.facts 须为数组：${JSON.stringify(deps.facts)}`);
  deps.facts.forEach((fact, index) => {
    if (!isRecord(fact) || typeof fact.summary !== 'string' || fact.summary.trim() === '') {
      fail(`evaluateGrowth.facts[${String(index)}] 须为 {summary}（摘要非空；entryId 可选）`);
    }
  });
  if (deps.facts.length < params.minFacts) {
    fail(`成长评价的支撑事实有 ${String(deps.facts.length)} 条 < 下限 ${String(params.minFacts)}（口径 3–5 条；不足时先攒事实，不拿空话评价）`);
  }
  const facts = deps.facts.slice(0, params.maxFacts);
  if (deps.pegHistory !== undefined) {
    const history: unknown = deps.pegHistory;
    if (!isRecord(history)) fail(`evaluateGrowth.pegHistory 须为对象：${JSON.stringify(history)}`);
    if (history.guesses !== undefined && !Array.isArray(history.guesses)) fail('pegHistory.guesses 须为数组');
    if (history.rewrites !== undefined && !Array.isArray(history.rewrites)) fail('pegHistory.rewrites 须为数组');
    for (const [index, guess] of (history.guesses ?? []).entries()) {
      if (!isRecord(guess) || typeof guess.claim !== 'string' || guess.claim.trim() === '' || !Array.isArray(guess.votes)) {
        fail(`pegHistory.guesses[${String(index)}] 须为 {claim, votes[]}：${JSON.stringify(guess)}`);
      }
    }
    for (const [index, rewrite] of (history.rewrites ?? []).entries()) {
      if (!isRecord(rewrite) || typeof rewrite.claim !== 'string' || rewrite.claim.trim() === '') {
        fail(`pegHistory.rewrites[${String(index)}] 须为 {claim, why}：${JSON.stringify(rewrite)}`);
      }
    }
  }

  const raw: string[] = [];
  let errors: readonly string[] = [];
  for (let attempt = 1; attempt <= params.maxAttempts; attempt += 1) {
    const prompt = buildGrowthPrompt({
      promptBody: deps.promptBody,
      claim: deps.claim.trim(),
      peg: deps.peg,
      pegQuestion: deps.pegQuestion,
      facts,
      errors,
      ...(deps.pegHistory === undefined ? {} : { pegHistory: deps.pegHistory }),
    });
    const reply = await deps.askModel(Object.freeze({
      stage: 'growth' as const,
      prompt,
      promptVersion: params.promptVersion,
      maxTokens: params.maxTokens,
      temperature: params.temperature,
      reasoningEffort: params.reasoningEffort,
      attempt,
    }));
    if (typeof reply !== 'string') fail(`askModel 须返回字符串：${JSON.stringify(reply)}`);
    raw.push(reply);
    const parsed = parseGrowthReply(reply);
    const checked = validateGrowthPush(parsed.push, parsed.why, params);
    if (checked.ok) {
      return Object.freeze({ push: checked.push, why: checked.why, attempts: attempt, raw: Object.freeze([...raw]) });
    }
    errors = checked.errors;
  }
  fail(`成长评价 ${String(params.maxAttempts)} 次都没通过校验：${errors.join('；')}`);
}

// ─────────────────────────────────────────────────────────────────────────────
// 底色重算（`affection = base ＋ Σ 当前有效信念的 push`）
// ─────────────────────────────────────────────────────────────────────────────

/** 重算认的信念形状（`CreedRecord` 结构上满足；只取重算用到的几格）。 */
export interface RecomputeCreed {
  readonly id: string;
  readonly status?: string;
  readonly affectionPush?: Readonly<Record<string, number>>;
}

/** 重算认的核心集（`topic-store.core` 的信念那一格）。 */
export interface RecomputeCore {
  readonly creedIds: readonly string[];
}

/** 一次重算的可选项（都可不给；给了就按它判）。 */
export interface RecomputeOptions {
  /** 单条信念任一分量的上限（绝对值）；超了 ⇒ 抛，不截断。 */
  readonly maxPushAbs?: number;
  /** 逐维区间（`parameters.json` 的 range）；给了就夹，并把夹住的维写进 `skipped`。 */
  readonly ranges?: Readonly<Record<string, readonly [number, number]>>;
}

/** 一条生效的推动（只含真正落到基座上的那几维）。 */
export interface AffectionContribution {
  readonly creedId: string;
  readonly push: Readonly<Record<string, number>>;
}

/** 一条没生效的推动（逐维写原因；整条不参与时 `dim` 为空串）。 */
export interface RecomputeSkip {
  readonly creedId: string;
  /** 未推动的那一维；整条信念不参与时为空串。 */
  readonly dim: string;
  readonly value: number;
  readonly why: string;
}

/** 重算读数：新底色 ＋ 谁推了多少 ＋ 谁没推／哪维没推（逐条写原因，不静默吞）。 */
export interface RecomputeReading {
  readonly affection: Readonly<Record<string, number>>;
  readonly contributions: readonly AffectionContribution[];
  readonly skipped: readonly RecomputeSkip[];
}

/**
 * **重算感情底色**（纯函数，零 I/O；同输入逐字同输出 ⇒ 连算两次结果相同）：
 * ```
 * affection[dim] = base[dim] ＋ Σ（有效信念的 push[dim]）
 * 有效 ＝ status = 'standing' 且 creed.id ∈ core.creedIds
 * ```
 * - **没有「已应用」标记**：不给状态位、不读时钟、不改入参；重算多少次都一样。核心集里少了谁，谁的推动就没了。
 * - 核心集引用不存在的信念 ⇒ **抛**（不补、不当作没推）；核心集里出现 `status ≠ 'standing'` 的信念 ⇒
 *   整条写进 `skipped`（写明状态），不静默跳过。
 * - 基座缺这一维（本产品断面 `aff_longing` 无基座）⇒ 该维写进 `skipped`，**不按 0 顶**。
 * - `push` 任一分量 |值| > `options.maxPushAbs` ⇒ **抛**（超了报错，不截断）；全 0 合法（空 push）。
 * - 〔R109〕`push` 里的**轴 id** 键（`S1`…`P5`）**不进这一层**：逐条写进 `skipped` 并说明「轴值归
 *   `recomputeAxes`」，底色照算（两族键共存于同一条记录，不互相打架）。
 */
export function recomputeAffection(
  base: Readonly<Record<string, number>>,
  core: RecomputeCore,
  creeds: readonly RecomputeCreed[],
  options: RecomputeOptions = {},
): RecomputeReading {
  if (!isRecord(base)) fail(`recomputeAffection.base 须为感情基座对象：${JSON.stringify(base)}`);
  if (!isRecord(core) || !Array.isArray(core.creedIds)) {
    fail(`recomputeAffection.core 须为 {creedIds}：${JSON.stringify(core)}`);
  }
  if (!Array.isArray(creeds)) fail(`recomputeAffection.creeds 须为数组：${JSON.stringify(creeds)}`);
  const { maxPushAbs, ranges } = options;
  if (maxPushAbs !== undefined && (typeof maxPushAbs !== 'number' || !Number.isFinite(maxPushAbs) || maxPushAbs <= 0)) {
    fail(`recomputeAffection.options.maxPushAbs 须为 >0 的有限数：${JSON.stringify(maxPushAbs)}`);
  }
  const affection: Record<string, number> = {};
  for (const [dim, value] of Object.entries(base)) {
    if (!dim.startsWith(AFFECTION_DIM_PREFIX)) {
      fail(`基座的键须为感情维（aff_ 前缀）：${JSON.stringify(dim)}（情绪十维是此刻，不进底色重算）`);
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) fail(`基座 ${dim} 须为有限数：${JSON.stringify(value)}`);
    affection[dim] = value;
  }
  const byId = new Map<string, RecomputeCreed>();
  for (const creed of creeds) {
    if (typeof creed !== 'object' || creed === null) fail(`recomputeAffection.creeds 的元素须为对象：${JSON.stringify(creed)}`);
    if (typeof creed.id !== 'string' || creed.id === '') fail(`recomputeAffection.creeds 的元素缺 id：${JSON.stringify(creed)}`);
    if (byId.has(creed.id)) fail(`信念池里有重复 id：${creed.id}`);
    byId.set(creed.id, creed);
  }
  const seen = new Set<string>();
  const contributions: AffectionContribution[] = [];
  const skipped: RecomputeSkip[] = [];
  for (const creedId of core.creedIds) {
    if (typeof creedId !== 'string' || creedId === '') fail(`core.creedIds 须为非空串：${JSON.stringify(creedId)}`);
    if (seen.has(creedId)) fail(`core.creedIds 里有重复 id：${creedId}`);
    seen.add(creedId);
    const creed = byId.get(creedId);
    if (creed === undefined) {
      fail(`核心集引用的信念不存在：core.creedIds＝${creedId}（不补、不当作没推）`);
    }
    if (creed.status !== EFFECTIVE_CREED_STATUS) {
      skipped.push({ creedId, dim: '', value: 0, why: `status=${String(creed.status)} ≠ ${EFFECTIVE_CREED_STATUS} ⇒ 这条信念此刻不推动底色（整条不计）` });
      continue;
    }
    const push = creed.affectionPush;
    if (push === undefined) {
      skipped.push({ creedId, dim: '', value: 0, why: '没有 affectionPush（这条信念还没做过成长评价）⇒ 整条不推动底色' });
      continue;
    }
    if (!isRecord(push)) fail(`信念 ${creedId} 的 affectionPush 须为对象：${JSON.stringify(push)}`);
    const counted: Record<string, number> = {};
    for (const [dim, value] of Object.entries(push)) {
      // 〔R109〕同一条 push 里可以带**轴 id**（`S1`…`P5`）：那是轴值的增量，归 `recomputeAxes`。
      //   这里**跳过并写明原因**（不改写记录、不静默吞），继续算感情底色。
      if (isAxisKey(dim)) {
        skipped.push({ creedId, dim, value, why: `轴增量（${dim}）不进感情底色：轴值由 recomputeAxes 现算；这一维不计` });
        continue;
      }
      if (!dim.startsWith(AFFECTION_DIM_PREFIX)) {
        fail(`affectionPush 的键须为感情维（aff_ 前缀）或轴 id（${AXIS_KEY_PATTERN.source}），${JSON.stringify(dim)} 属于别的层（情绪十维是此刻，本件不动）`);
      }
      if (typeof value !== 'number' || !Number.isFinite(value)) fail(`信念 ${creedId} 的 affectionPush.${dim} 须为有限数：${JSON.stringify(value)}`);
      if (maxPushAbs !== undefined && Math.abs(value) > maxPushAbs) {
        fail(`信念 ${creedId} 的 affectionPush.${dim}=${String(value)} 超单次上限 ±${String(maxPushAbs)}（超了报错，不截断）`);
      }
      if (value === 0) continue;
      const current = affection[dim];
      if (current === undefined) {
        skipped.push({ creedId, dim, value, why: `感情基座里没有 ${dim}（无基座 ⇒ 这一维推不动；不按 0 顶）` });
        continue;
      }
      const target = current + value;
      const range = ranges?.[dim];
      const clamped = range === undefined ? target : Math.min(range[1], Math.max(range[0], target));
      affection[dim] = clamped;
      counted[dim] = value;
      if (clamped !== target) {
        skipped.push({ creedId, dim, value, why: `区间 [${String(range?.[0])}, ${String(range?.[1])}] 夹住：base+Σ=${String(target)} 被夹到 ${String(clamped)}（记的推动量仍是 ${String(value)}）` });
      }
    }
    contributions.push({ creedId, push: Object.freeze(counted) });
  }
  return Object.freeze({
    affection: Object.freeze(affection),
    contributions: Object.freeze(contributions.map((item) => Object.freeze(item))),
    skipped: Object.freeze(skipped.map((item) => Object.freeze(item))),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔R68〕换核／升核时把底色**回写到基座**：移除旧核 push ＋ 加入新核 push
// ─────────────────────────────────────────────────────────────────────────────

/** 一次换核的两个核心集（`before`＝换之前，`after`＝换之后）。 */
export interface RebaseSwap {
  readonly before: readonly string[];
  readonly after: readonly string[];
}

/** 换核重算的读数：新底色 ＋ 逐条「移除了什么／加入了什么／谁没参与」。 */
export interface RebaseReading {
  /** 换核后的底色（＝previous − Σ旧核 push ＋ Σ新核 push，逐维按 `options.ranges` 夹）。 */
  readonly affection: Readonly<Record<string, number>>;
  /** 被**移除**的那部分推动（值是正的「减掉了多少」，便于对账；内部走的是负 push）。 */
  readonly removed: readonly AffectionContribution[];
  /** 被**加入**的那部分推动。 */
  readonly added: readonly AffectionContribution[];
  /** 两侧都没参与的条目／维（写原因，不静默吞）。 */
  readonly skipped: readonly RecomputeSkip[];
  /** 只在 `before`／只在 `after` 的信念 id（核对「移除了谁、加入了谁」）。 */
  readonly removedIds: readonly string[];
  readonly addedIds: readonly string[];
  /** 核心集没变（两侧 id 集合逐位相同）⇒ 底色一格不动。 */
  readonly noop: boolean;
}

/** 把一条信念的 push 逐维取负（「移除」＝喂给同一条式子的负 push）。 */
function negatedCreed(creed: RecomputeCreed): RecomputeCreed {
  const push = creed.affectionPush;
  if (push === undefined) return creed;
  const negated: Record<string, number> = {};
  for (const [dim, value] of Object.entries(push)) negated[dim] = -value;
  // **移除腿不看它此刻的 status**：`status` 说的是「它现在还算不算数」，而这里要还原的是
  // 「当初它加进基座的那一份」——被顶掉的旧核此刻已是 `superseded`，但它当初的 push 还在基座里，
  // 不减掉就会永久留在底色里（换一次核多留一份）。push 本身没变（成长评价只写一次，不改写）。
  return Object.freeze({ ...creed, status: EFFECTIVE_CREED_STATUS, affectionPush: Object.freeze(negated) });
}

/**
 * **〔R68〕换核／升核：底色回写到基座**（纯函数，零 I/O；同输入逐字同输出）。
 *
 * ```
 * affection = previous[dim]
 *           − Σ（旧核里有效信念的 push）      ① 移除旧核（喂负 push 给同一条式子）
 *           ＋ Σ（新核里有效信念的 push）      ② 加入新核
 * ```
 * - **只此一条式子**：①②两步各自调 {@link recomputeAffection}（不另写一份算术；校验／夹带／跳过原因全部继承）；
 * - **移除腿按「当初加进去的那一份」算**：旧核此刻可能已是 `superseded`（被面内选举顶掉），它的 push 却还在基座里
 *   ⇒ 这一腿**不看当前 status**，只按它留档的 `affectionPush` 逐维取负（没有 push 的照旧进 `skipped`）；
 * - **幂等**：`before` 与 `after` 的 id 集合相同 ⇒ 两步的 id 列表都是空、`affection` 逐位＝`previous`（`noop:true`）；
 * - **不按 0 顶**：基座缺某一维时，该维照旧进 `skipped`（与 `recomputeAffection` 同一句原因）；
 * - 核心集引用了池里没有的信念 ⇒ 抛（不补、不当作没推）。
 * @throws 基座／核心集／信念池形状坏，push 超 `maxPushAbs`，核心集引用不存在的信念
 */
export function rebaseAffection(
  previous: Readonly<Record<string, number>>,
  swap: RebaseSwap,
  creeds: readonly RecomputeCreed[],
  options: RecomputeOptions = {},
): RebaseReading {
  if (!isRecord(swap) || !Array.isArray(swap.before) || !Array.isArray(swap.after)) {
    fail(`rebaseAffection.swap 须为 {before, after} 两个 id 数组：${JSON.stringify(swap)}`);
  }
  const beforeSet = new Set(swap.before);
  const afterSet = new Set(swap.after);
  const removedIds = swap.before.filter((id) => !afterSet.has(id));
  const addedIds = swap.after.filter((id) => !beforeSet.has(id));
  const byId = new Map<string, RecomputeCreed>();
  for (const creed of creeds) {
    if (typeof creed === 'object' && creed !== null && typeof creed.id === 'string' && creed.id !== '') byId.set(creed.id, creed);
  }
  // ① 移除旧核：只把「只在 before 里」的几条按负 push 喂给同一条式子（形状校验仍在 recomputeAffection 里）。
  const removedCreeds = removedIds.map((id) => {
    const creed = byId.get(id);
    if (creed === undefined) fail(`rebaseAffection 旧核引用的信念不在池里：${id}（不补、不当作没推）`);
    return negatedCreed(creed);
  });
  const step1 = removedIds.length === 0 ? null : recomputeAffection(previous, { creedIds: removedIds }, removedCreeds, options);
  const midBase = step1 === null ? previous : step1.affection;
  // ② 加入新核
  const addedCreeds = addedIds.map((id) => byId.get(id)).filter((creed): creed is RecomputeCreed => creed !== undefined);
  const step2 = addedIds.length === 0 ? null : recomputeAffection(midBase, { creedIds: addedIds }, addedCreeds, options);
  const affection = step2 === null ? midBase : step2.affection;
  // 读数的 removed 取正数（「减掉了多少」），内部用的是负 push。
  const removed = (step1?.contributions ?? []).map((item) => {
    const positive: Record<string, number> = {};
    for (const [dim, value] of Object.entries(item.push)) positive[dim] = -value;
    return Object.freeze({ creedId: item.creedId, push: Object.freeze(positive) });
  });
  return Object.freeze({
    affection,
    removed: Object.freeze(removed),
    added: Object.freeze(step2?.contributions ?? []),
    skipped: Object.freeze([...(step1?.skipped ?? []), ...(step2?.skipped ?? [])]),
    removedIds: Object.freeze([...removedIds]),
    addedIds: Object.freeze([...addedIds]),
    noop: removedIds.length === 0 && addedIds.length === 0,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// 〔R109〕轴值重算（`轴值 = 初始值 ＋ Σ 当前有效信念在该轴上的增量`）
// ─────────────────────────────────────────────────────────────────────────────

/** 轴重算的注入项：**轴清单只从这里来**（`app/data/preset-axis.json`，由装载口读）。 */
export interface AxisRecomputeOptions {
  /** 13 根轴的 id（`S1`…`S8`／`P1`…`P5`，逐字来自 `preset-axis.json`）；缺／空 ⇒ 抛（不自造清单）。 */
  readonly axisIds: readonly string[];
  /** 单条信念任一分量的上限（绝对值）；超了 ⇒ 抛，不截断。 */
  readonly maxPushAbs?: number;
}

/** 一条生效的轴增量（只含真正落到轴上的那几个轴）。 */
export interface AxisContribution {
  readonly creedId: string;
  readonly push: Readonly<Record<string, number>>;
}

/** 轴重算读数：新轴值 ＋ 谁推了多少 ＋ 谁没推／哪根轴没推（逐条写原因，不静默吞）。 */
export interface AxisRecomputeReading {
  /** 当前值（13 轴逐根；键序＝注入的 `axisIds`）。 */
  readonly axes: Readonly<Record<string, number>>;
  readonly contributions: readonly AxisContribution[];
  readonly skipped: readonly RecomputeSkip[];
}

/** 校验注入的轴清单（非空、字符串、不重复）并确认形状像轴 id。 */
function axisListOf(options: AxisRecomputeOptions, where: string): readonly string[] {
  if (!isRecord(options)) fail(`${where}.options 须为对象：${JSON.stringify(options)}`);
  const { axisIds } = options;
  if (!Array.isArray(axisIds) || axisIds.length === 0) {
    fail(`${where} 缺注入 axisIds（13 根轴的 id 只来自 app/data/preset-axis.json；本件不自造清单）`);
  }
  const seen = new Set<string>();
  for (const id of axisIds) {
    if (typeof id !== 'string' || id === '') fail(`${where}.options.axisIds 的元素须为非空串：${JSON.stringify(id)}`);
    if (!isAxisKey(id)) fail(`${where}.options.axisIds 里的 ${JSON.stringify(id)} 不是轴 id 形状（S*／P*）——清单须逐字来自 preset-axis.json`);
    if (seen.has(id)) fail(`${where}.options.axisIds 里有重复轴 id：${id}`);
    seen.add(id);
  }
  return axisIds;
}

/** 校验初始值表（注入的几根轴必须逐根有有限数初始值；多出来的键不静默忽略）。 */
function initAxesOf(initAxes: Readonly<Record<string, number>>, axisIds: readonly string[], where: string): Record<string, number> {
  if (!isRecord(initAxes)) fail(`${where}.initAxes 须为「轴 id → 初始值」对象：${JSON.stringify(initAxes)}`);
  const out: Record<string, number> = {};
  for (const id of axisIds) {
    const value = initAxes[id];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      fail(`${where}.initAxes.${id} 须为有限数：${JSON.stringify(value)}（缺初始值报缺，不按 0 顶）`);
    }
    out[id] = value;
  }
  for (const key of Object.keys(initAxes)) {
    if (!axisIds.includes(key)) fail(`${where}.initAxes 里的 ${JSON.stringify(key)} 不在注入的轴表里（多出来的键不静默忽略）`);
  }
  return out;
}

/**
 * **重算 13 轴当前值**（纯函数，零 I/O；同输入逐字同输出 ⇒ 连算两次结果相同）：
 * ```
 * axes[axis] = initAxes[axis] ＋ Σ（有效信念在该轴的增量）
 * 有效 ＝ status = 'standing' 且 creed.id ∈ core.creedIds
 * ```
 * - **失效即卸**：核心集里少了谁（被 `superseded`／被换掉／被撤掉），谁的增量就不在了 ⇒ 轴值自然回退；
 *   没有「已应用」标记、没有回滚代码（与 {@link recomputeAffection} 同一条纪律）。
 * - **两族键各归各的**：`push` 里的 `aff_*` 键**不进这一层**（感情底色归 `recomputeAffection`），逐条写进
 *   `skipped` 并说明；轴 id 键才计。**自造轴 id**（形状像轴但不在注入清单里）⇒ **抛并点名**。
 * - `push` 任一分量 |值| > `options.maxPushAbs` ⇒ **抛**（超了报错，不截断）；全 0 合法（空 push）。
 * - **不夹区间**：`−100…+100` 是初始化滑条值域，不是本层边界（超了宁可看得见）。
 * @throws 缺轴清单／轴清单里有非轴形状或重复、初始值缺一根、核心集引用不存在的信念、自造轴 id、超上限
 */
export function recomputeAxes(
  initAxes: Readonly<Record<string, number>>,
  core: RecomputeCore,
  creeds: readonly RecomputeCreed[],
  options: AxisRecomputeOptions,
): AxisRecomputeReading {
  const axisIds = axisListOf(options, 'recomputeAxes');
  const { maxPushAbs } = options;
  if (maxPushAbs !== undefined && (typeof maxPushAbs !== 'number' || !Number.isFinite(maxPushAbs) || maxPushAbs <= 0)) {
    fail(`recomputeAxes.options.maxPushAbs 须为 >0 的有限数：${JSON.stringify(maxPushAbs)}`);
  }
  const axes = initAxesOf(initAxes, axisIds, 'recomputeAxes');
  if (!isRecord(core) || !Array.isArray(core.creedIds)) {
    fail(`recomputeAxes.core 须为 {creedIds}：${JSON.stringify(core)}`);
  }
  if (!Array.isArray(creeds)) fail(`recomputeAxes.creeds 须为数组：${JSON.stringify(creeds)}`);
  const byId = new Map<string, RecomputeCreed>();
  for (const creed of creeds) {
    if (typeof creed !== 'object' || creed === null) fail(`recomputeAxes.creeds 的元素须为对象：${JSON.stringify(creed)}`);
    if (typeof creed.id !== 'string' || creed.id === '') fail(`recomputeAxes.creeds 的元素缺 id：${JSON.stringify(creed)}`);
    if (byId.has(creed.id)) fail(`信念池里有重复 id：${creed.id}`);
    byId.set(creed.id, creed);
  }
  const seen = new Set<string>();
  const contributions: AxisContribution[] = [];
  const skipped: RecomputeSkip[] = [];
  for (const creedId of core.creedIds) {
    if (typeof creedId !== 'string' || creedId === '') fail(`core.creedIds 须为非空串：${JSON.stringify(creedId)}`);
    if (seen.has(creedId)) fail(`core.creedIds 里有重复 id：${creedId}`);
    seen.add(creedId);
    const creed = byId.get(creedId);
    if (creed === undefined) fail(`核心集引用的信念不存在：core.creedIds＝${creedId}（不补、不当作没推）`);
    if (creed.status !== EFFECTIVE_CREED_STATUS) {
      skipped.push({ creedId, dim: '', value: 0, why: `status=${String(creed.status)} ≠ ${EFFECTIVE_CREED_STATUS} ⇒ 这条信念此刻不动轴（整条不计；轴值回退到初始值＋其余核心）` });
      continue;
    }
    const push = creed.affectionPush;
    if (push === undefined) {
      skipped.push({ creedId, dim: '', value: 0, why: '没有 push 记录（这条信念还没做过成长评价）⇒ 整条不动轴' });
      continue;
    }
    if (!isRecord(push)) fail(`信念 ${creedId} 的 affectionPush 须为对象：${JSON.stringify(push)}`);
    const counted: Record<string, number> = {};
    for (const [axis, value] of Object.entries(push)) {
      if (typeof value !== 'number' || !Number.isFinite(value)) fail(`信念 ${creedId} 的 affectionPush.${axis} 须为有限数：${JSON.stringify(value)}`);
      if (!isAxisKey(axis)) {
        // `aff_*`（以及任何非轴键）不进这一层：底色归 recomputeAffection，这里只写原因。
        skipped.push({ creedId, dim: axis, value, why: `push 的 ${axis} 不是轴 id ⇒ 不进轴值（感情底色归 recomputeAffection）` });
        continue;
      }
      if (!axisIds.includes(axis)) {
        fail(`信念 ${creedId} 的 push 里有自造轴 id：${JSON.stringify(axis)} 不在初始化轴表（${axisIds.join('／')}；id 须取自 app/data/preset-axis.json）`);
      }
      if (maxPushAbs !== undefined && Math.abs(value) > maxPushAbs) {
        fail(`信念 ${creedId} 的 push.${axis}=${String(value)} 超单次上限 ±${String(maxPushAbs)}（超了报错，不截断）`);
      }
      if (value === 0) continue;
      axes[axis] = (axes[axis] as number) + value;
      counted[axis] = value;
    }
    contributions.push({ creedId, push: Object.freeze(counted) });
  }
  return Object.freeze({
    axes: Object.freeze(axes),
    contributions: Object.freeze(contributions.map((item) => Object.freeze(item))),
    skipped: Object.freeze(skipped.map((item) => Object.freeze(item))),
  });
}

/** 轴值的换核读数（与 {@link RebaseReading} 同形，只是作用面是 13 根轴）。 */
export interface AxisRebaseReading {
  /** 换核后的 13 轴当前值（＝previous − Σ旧核 ＋ Σ新核，**不夹**）。 */
  readonly axes: Readonly<Record<string, number>>;
  /** 被**移除**的那部分增量（值是正的「减掉了多少」，便于对账）。 */
  readonly removed: readonly AxisContribution[];
  readonly added: readonly AxisContribution[];
  readonly skipped: readonly RecomputeSkip[];
  readonly removedIds: readonly string[];
  readonly addedIds: readonly string[];
  /** 核心集没变（两侧 id 集合逐位相同）⇒ 轴值一格不动。 */
  readonly noop: boolean;
}

/**
 * **〔R109〕换核／升核：轴值回写**（纯函数，零 I/O；同输入逐字同输出）。
 *
 * ```
 * 轴值 = previous[axis]
 *      − Σ（旧核里信念在该轴的增量）     ① 移除旧核（喂负增量给同一条式子）
 *      ＋ Σ（新核里信念在该轴的增量）     ② 加入新核
 * ```
 * 与 {@link rebaseAffection} 同一条思路、同一份校验（①②两步各自调 {@link recomputeAxes}，不另写一份算术）；
 * **移除腿不看当前 status**（被顶掉的旧核已是 `superseded`，它当初加进去的那一份还要减掉，否则轴值会被顶高）。
 * @throws 形状坏、核心集引用不存在的信念、自造轴 id、超 `maxPushAbs`
 */
export function rebaseAxes(
  previous: Readonly<Record<string, number>>,
  swap: RebaseSwap,
  creeds: readonly RecomputeCreed[],
  options: AxisRecomputeOptions,
): AxisRebaseReading {
  if (!isRecord(swap) || !Array.isArray(swap.before) || !Array.isArray(swap.after)) {
    fail(`rebaseAxes.swap 须为 {before, after} 两个 id 数组：${JSON.stringify(swap)}`);
  }
  const beforeSet = new Set(swap.before);
  const afterSet = new Set(swap.after);
  const removedIds = swap.before.filter((id) => !afterSet.has(id));
  const addedIds = swap.after.filter((id) => !beforeSet.has(id));
  const byId = new Map<string, RecomputeCreed>();
  for (const creed of creeds) {
    if (typeof creed === 'object' && creed !== null && typeof creed.id === 'string' && creed.id !== '') byId.set(creed.id, creed);
  }
  const removedCreeds = removedIds.map((id) => {
    const creed = byId.get(id);
    if (creed === undefined) fail(`rebaseAxes 旧核引用的信念不在池里：${id}（不补、不当作没推）`);
    return negatedCreed(creed);
  });
  const step1 = removedIds.length === 0 ? null : recomputeAxes(previous, { creedIds: removedIds }, removedCreeds, options);
  const midAxes = step1 === null ? previous : step1.axes;
  const addedCreeds = addedIds.map((id) => byId.get(id)).filter((creed): creed is RecomputeCreed => creed !== undefined);
  const step2 = addedIds.length === 0 ? null : recomputeAxes(midAxes, { creedIds: addedIds }, addedCreeds, options);
  const axes = step2 === null ? midAxes : step2.axes;
  const removed = (step1?.contributions ?? []).map((item) => {
    const positive: Record<string, number> = {};
    for (const [axis, value] of Object.entries(item.push)) positive[axis] = -value;
    return Object.freeze({ creedId: item.creedId, push: Object.freeze(positive) });
  });
  return Object.freeze({
    axes,
    removed: Object.freeze(removed),
    added: Object.freeze(step2?.contributions ?? []),
    skipped: Object.freeze([...(step1?.skipped ?? []), ...(step2?.skipped ?? [])]),
    removedIds: Object.freeze([...removedIds]),
    addedIds: Object.freeze([...addedIds]),
    noop: removedIds.length === 0 && addedIds.length === 0,
  });
}
