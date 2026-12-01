/**
 * core/memory/creed-elect.ts —— 〔H316〕**选举：把该桩下的历史事实逐条投票（模型口注入，一次批量）**
 *
 * ## 口径
 * `team/spec-creed-induction.md` §二③「把**该桩下的历史事实**逐条投票：支持／反对／无关。征兆那一段也在其中，
 * 只算一票」——所以本件的输入是**该桩下的全部事实**（含征兆那段），不是只有征兆那段：
 * ```
 * 推荐只读征兆那一段（creed-recommend.ts）
 * 选举才读历史（本件）
 * ```
 * 一次调用批量出票（`"votes":[{"id","vote"}…]`），**每条事实都得给票**（规格逐字「必须每条都给」）。
 *
 * ## 票面与校验
 * ```
 * 支持 / 反对 / 无关   —— 三个票面（逐字取自规格）
 * 规律 / 某一次的事     —— 普适性（H317 追加：同一句断言说的是规律，还是某一次的事）
 * ① 每条事实恰好一票：漏一条、给两条、id 不在输入里 ⇒ 不合格
 * ② 票面只能是上面三个词（同义写法不归一，免得「赞同」这类自造票面悄悄通过）
 * ③ id 照抄事实编号：本件按输入顺序给每条事实编号 `f1…fn`，模型回的 id 必须落在其中
 * ④ 普适性字段 `generality` 每次回复都带，取值照抄「规律／某一次的事」；缺字段或取值非法 ⇒ 不合格
 * ```
 * 不合格 ⇒ 把不合格项原文写回下一次提示词（总次数 ≤ `params.maxAttempts`）；仍不合格 ⇒ **抛**并点名。
 * 为什么不静默当「无关」：选举是立不立信念的唯一判据，把错票洗成「无关」＝让一条信念凭错票立起来。
 * 普适性同理：它决定这条 creed 立不立（`creed-store.ts:applyElection`），洗成「规律」＝让一次具体的事冒充断言。
 *
 * ## 口径（H317 追加的「普适性」，逐条）
 * ```
 * 规律      ＝ 能复现、不依赖某一次的具体情形
 * 某一次的事 ＝ 指得出具体那一次
 * 它与逐票票面在**同一次调用**里落地（提示词加一问、输出加一个字段），不新增调用轮次。
 * ```
 *
 * ## 纪律
 * - 纯函数＋注入：不读文件／环境／时钟／随机；提示词正文与参数由调用方给。
 * - 计票不在这里：本件只交票（`votes`）；支持／反对的计数与落库归 `creed-store.ts`（§四「计票与落库」）。
 */

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 三个票面（规格逐字）。 */
export const CREED_VOTES = Object.freeze(['支持', '反对', '无关'] as const);
export type CreedVoteKind = (typeof CREED_VOTES)[number];

/** 一条待投票的事实（`entryId` 是话题库里条目的派生键，见 `topic-store.ts:entryIdOf`）。 */
export interface ElectFact {
  readonly entryId: string;
  readonly summary: string;
  readonly at: number;
}

/** 一票。 */
export interface CreedVote {
  readonly id: string;
  readonly vote: CreedVoteKind;
}

/**
 * 〔H317〕普适性的两个取值（逐字）：
 * ```
 * 规律      ＝ 能复现、不依赖某一次的具体情形
 * 某一次的事 ＝ 指得出具体那一次
 * ```
 * 它判的是**断言本身**（不是某条事实），所以每次选举只出一个值，与逐票票面同一次调用返回。
 */
export const CREED_GENERALITIES = Object.freeze(['规律', '某一次的事'] as const);
export type CreedGenerality = (typeof CREED_GENERALITIES)[number];

/** 选举的可调参数（`app/data/creed.json:params.elect`）。 */
export interface ElectParams {
  readonly maxTokens: number;
  readonly temperature: number;
  readonly reasoningEffort: string;
  readonly maxAttempts: number;
  readonly promptVersion: string;
}

/** 选举的注入项（**核心不读文件、不发请求**）。 */
export interface ElectDeps {
  readonly askModel: (request: {
    readonly stage: 'elect';
    readonly prompt: string;
    readonly promptVersion: string;
    readonly maxTokens: number;
    readonly temperature: number;
    readonly reasoningEffort: string;
    readonly attempt: number;
  }) => Promise<string> | string;
  /** `prompts/creed-elect.v1.md` 正文（逐字）。 */
  readonly promptBody: string;
  readonly peg: string;
  /** 待选的断言（推荐出来的那一句）。 */
  readonly claim: string;
  /** 该桩下的全部事实（含征兆那段；顺序即票面编号顺序）。 */
  readonly facts: readonly ElectFact[];
  readonly params: ElectParams;
}

/** 选举的读数。 */
export interface ElectReading {
  readonly votes: readonly CreedVote[];
  /** 断言本身的普适性判定（`规律` 才可能立住；`某一次的事` ⇒ 记「一次猜想」）。 */
  readonly generality: CreedGenerality;
  readonly attempts: number;
  /** 每次尝试的模型原文（留档）。 */
  readonly raw: readonly string[];
}

/** 事实的票面编号（`f1…fn`；模型照抄它，别去猜 entryId 的格式）。 */
export function factLabelOf(index: number): string {
  return `f${String(index + 1)}`;
}

/** 拼选举提示词：正文 ＋ 断言 ＋ 逐条事实（编号＋摘要）。 */
export function buildElectPrompt(deps: {
  readonly promptBody: string;
  readonly peg: string;
  readonly claim: string;
  readonly facts: readonly ElectFact[];
  readonly errors: readonly string[];
}): string {
  const parts = [
    deps.promptBody,
    '',
    '本次输入',
    `这件事的问句所属的桩：${deps.peg}`,
    `断言：${deps.claim}`,
    `【甲】这件事下面的事实（共 ${String(deps.facts.length)} 条，编号写在前面）：`,
    ...deps.facts.map((fact, index) => `${factLabelOf(index)}｜${fact.summary}`),
  ];
  if (deps.errors.length > 0) {
    parts.push(`上一次回复没通过校验：${deps.errors.join('；')}。请按规则重投一次，只回一行 JSON。`);
  }
  return parts.join('\n');
}

/** 宽容解析：取 `{...}` 并读 `generality` 与 `votes`。 */
function parseReply(reply: string): { readonly generality: unknown; readonly votes: readonly unknown[] } {
  const text = reply.trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) fail(`选举回复里没有 JSON 对象：${JSON.stringify(text.slice(0, 200))}`);
  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    fail(`选举回复不是合法 JSON：${error instanceof Error ? error.message : String(error)}｜原文 ${JSON.stringify(text.slice(0, 200))}`);
  }
  if (!isRecord(parsed)) fail(`选举回复须为 JSON 对象：${JSON.stringify(parsed)}`);
  if (!Array.isArray(parsed.votes)) fail(`选举回复缺数组 votes：${JSON.stringify(parsed.votes)}`);
  return { generality: parsed.generality, votes: parsed.votes };
}

/**
 * **校验普适性**（纯函数）：`generality` 必须存在且逐字取自 `规律／某一次的事`。
 * 返回 `{ ok, generality, errors }`——缺字段与取值非法分开点名（各自的补法不同）。
 */
export function validateGenerality(raw: unknown): {
  readonly ok: boolean;
  readonly generality: CreedGenerality | null;
  readonly errors: readonly string[];
} {
  const errors: string[] = [];
  if (raw === undefined) {
    errors.push(`缺字段 generality（取值取自 ${CREED_GENERALITIES.join('／')}：这句断言是一条规律，还是某一次的事）`);
    return Object.freeze({ ok: false, generality: null, errors: Object.freeze(errors) });
  }
  if (typeof raw !== 'string' || !(CREED_GENERALITIES as readonly string[]).includes(raw)) {
    errors.push(`generality 的取值取自 ${CREED_GENERALITIES.join('／')}：${JSON.stringify(raw)}`);
    return Object.freeze({ ok: false, generality: null, errors: Object.freeze(errors) });
  }
  return Object.freeze({ ok: true, generality: raw as CreedGenerality, errors: Object.freeze(errors) });
}

/**
 * **校验票面**（纯函数）：每条事实恰好一票、票面取自三个词、id 落在输入编号里。
 * 返回 `{ ok, votes, errors }`——`votes` 按事实顺序排好（与输入同序），`errors` 是逐条不合格原文。
 */
export function validateVotes(
  rawVotes: readonly unknown[],
  facts: readonly ElectFact[],
): { readonly ok: boolean; readonly votes: readonly CreedVote[]; readonly errors: readonly string[] } {
  if (!Array.isArray(rawVotes)) fail(`validateVotes 入参须为数组：${JSON.stringify(rawVotes)}`);
  if (!Array.isArray(facts) || facts.length === 0) fail(`validateVotes.facts 须为非空数组：${JSON.stringify(facts)}`);
  const errors: string[] = [];
  const byLabel = new Map<string, CreedVoteKind>();
  rawVotes.forEach((raw, index) => {
    if (!isRecord(raw)) {
      errors.push(`第 ${String(index + 1)} 票须为对象：${JSON.stringify(raw)}`);
      return;
    }
    const id = raw.id;
    const vote = raw.vote;
    if (typeof id !== 'string' || id === '') {
      errors.push(`第 ${String(index + 1)} 票缺 id：${JSON.stringify(raw)}`);
      return;
    }
    if (typeof vote !== 'string' || !(CREED_VOTES as readonly string[]).includes(vote)) {
      errors.push(`票 ${id} 的票面取自 ${CREED_VOTES.join('／')}：${JSON.stringify(vote)}`);
      return;
    }
    if (!facts.some((_fact, position) => factLabelOf(position) === id)) {
      errors.push(`票 ${id} 的 id 不在本次事实里（编号 f1…f${String(facts.length)}）`);
      return;
    }
    if (byLabel.has(id)) {
      errors.push(`票 ${id} 给了两次`);
      return;
    }
    byLabel.set(id, vote as CreedVoteKind);
  });
  const missing = facts
    .map((_fact, position) => factLabelOf(position))
    .filter((label) => !byLabel.has(label));
  if (missing.length > 0) errors.push(`漏票：${missing.join('、')}（每条事实各要一票）`);
  const votes: CreedVote[] = [];
  facts.forEach((fact, position) => {
    const vote = byLabel.get(factLabelOf(position));
    if (vote !== undefined) votes.push(Object.freeze({ id: fact.entryId, vote }));
  });
  return Object.freeze({ ok: errors.length === 0, votes: Object.freeze(votes), errors: Object.freeze(errors) });
}

/**
 * **选举**（纯函数＋注入）：拼提示词 → `askModel`（一次批量）→ 解析 → 校验 → 不合格带错重下（≤`maxAttempts`）。
 *
 * @throws 参数缺失／回复不是 JSON／全部尝试都过不了校验 —— 抛并点名（不静默当「无关」）。
 */
export async function electClaim(deps: ElectDeps): Promise<ElectReading> {
  if (!isRecord(deps)) fail(`electClaim 入参须为对象：${JSON.stringify(deps)}`);
  if (typeof deps.askModel !== 'function') fail('缺注入 askModel（模型调用由调用方注入；本件不自造规则版顶替）');
  if (typeof deps.promptBody !== 'string' || deps.promptBody.trim() === '') fail('缺注入 promptBody（prompts/creed-elect.v1.md 正文）');
  if (typeof deps.claim !== 'string' || deps.claim.trim() === '') fail(`electClaim.claim 须为非空串：${JSON.stringify(deps.claim)}`);
  if (!Array.isArray(deps.facts) || deps.facts.length === 0) fail('electClaim.facts 须为非空数组（该桩下的事实）');
  deps.facts.forEach((fact, index) => {
    if (!isRecord(fact) || typeof fact.entryId !== 'string' || fact.entryId === '' || typeof fact.summary !== 'string') {
      fail(`electClaim.facts[${String(index)}] 须为 {entryId, summary, at}`);
    }
  });
  const params = deps.params;
  if (!isRecord(params)) fail(`缺注入 params：${JSON.stringify(params)}`);
  if (!Number.isInteger(params.maxAttempts) || params.maxAttempts < 1) {
    fail(`params.maxAttempts 须为 ≥1 的整数：${JSON.stringify(params.maxAttempts)}`);
  }

  const raw: string[] = [];
  let errors: readonly string[] = [];
  for (let attempt = 1; attempt <= params.maxAttempts; attempt += 1) {
    const prompt = buildElectPrompt({
      promptBody: deps.promptBody,
      peg: deps.peg,
      claim: deps.claim,
      facts: deps.facts,
      errors,
    });
    const reply = await deps.askModel(Object.freeze({
      stage: 'elect' as const,
      prompt,
      promptVersion: params.promptVersion,
      maxTokens: params.maxTokens,
      temperature: params.temperature,
      reasoningEffort: params.reasoningEffort,
      attempt,
    }));
    if (typeof reply !== 'string') fail(`askModel 须返回字符串：${JSON.stringify(reply)}`);
    raw.push(reply);
    const replyParts = parseReply(reply);
    const checkedVotes = validateVotes(replyParts.votes, deps.facts);
    const checkedGenerality = validateGenerality(replyParts.generality);
    const checked = [...checkedGenerality.errors, ...checkedVotes.errors];
    if (checked.length === 0) {
      return Object.freeze({
        votes: checkedVotes.votes,
        generality: checkedGenerality.generality as CreedGenerality,
        attempts: attempt,
        raw: Object.freeze([...raw]),
      });
    }
    errors = Object.freeze(checked);
  }
  fail(`选举 ${String(params.maxAttempts)} 次都没通过校验：${errors.join('；')}`);
}
