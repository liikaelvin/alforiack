/**
 * core/memory/expectation-window.ts —— 〔R60〕**期待链（纯函数，零 I/O）**：识别 → 兑现判定 → 渴望两阶段
 *
 * ## 出处（逐条对上）
 * - `team/spec-longing-origin.md` §二「驱动源 ＝ 情绪滑动窗口统计……『窗口里亲近被满足的比例』」；
 *   §四「渴望 持续被满足 ⇒ 承诺感 ↑，渴望 ↑」「持续未被满足 ⇒ 渴望 ↓（习得性无助）」；
 *   §四注「**抗议 → 绝望的两阶段反应**：短期未被满足 ⇒ 渴望升高（她还想要）；长期未被满足 ⇒ 渴望崩溃
 *   （她不再要了）。**这个形状必须在实现里保留，不能写成单调递增**。」
 * - 本单 ①「定义一次期待：她表达了想让他做什么／等他回什么 ⇒ 记一条期待（含到期时刻）」；
 *   ②「兑现判定：到期前他做了 ⇒ 满足；没做 ⇒ 未满足（写进窗口样本）」；
 *   ③「渴望＝窗口里『被满足比例』的函数（两阶段，不许写成单调）」
 * - `team/spec-forgetting-ddl.md` §二（时间分档 1 小时／一个时段／5 天／30 天）——到期窗口的档位取自这里。
 *
 * ## 三段（各自是纯函数）
 * ```
 * detectExpectations(text, at, config, source)   一段文本 ⇒ 零到多条期待 {what, at, dueAt, kind, weight}
 * detectPromises(sentence, at, config)          他那句话里的承诺性措辞 ⇒ 零到多条**明示**期待（〔R87〕）
 * judgeFulfillment(record, acts, now, config)    一条期待 ＋ 他之后的话 ⇒ pending｜fulfilled｜missed
 * trustSettlementOf(before, after, config)      结账：兑现 ⇒ 信任微升；失约 ⇒ 按分量降（〔R87〕）
 * longingOf(records, config, now)                窗口里「被满足比例／悬着比例」＋ 连续未兑现次数 ⇒ 渴望（两阶段）
 * ```
 *
 * ## 两阶段形状（**本件唯一的形状，写死为算式；参数全部来自数据件**）
 * ```
 * s ＝ 最近连续兑现次数      m ＝ 最近连续未兑现次数（二者至多一个非零）
 * satRamp(s)  ＝ s / (s + 2)                     （饱和：1→0.333、2→0.5、3→0.6 …）
 * ratio       ＝ 窗口内被满足比例（spec-longing-origin §二 的那个量）
 * satTerm     ＝ gainSatisfied × (half·satRamp(s) + (1−half)·ratio)
 * protestArg  ＝ max(m / protestSpan, 悬着比例)   〔R87〕悬着的也算「还在等」＝渴望的来源
 * protest     ＝ min(1, protestArg)               （1..protestSpan 次：越等越想要 ⇒ 升）
 * despair(m)  ＝ clamp((m − protestSpan) / despairSpan, 0, 1)（protestSpan 之后：崩溃 ⇒ 降）
 * value       ＝ clamp(floor, ceil, base ＋ satTerm ＋ gainProtest·protest − lossDespair·despair)
 * ```
 * 顶点落在 `m = protestSpan`；`m > protestSpan` 起 `lossDespair > gainProtest` 使曲线**转降** ⇒ 非单调。
 * 三态读数 `phase`：`satisfied`（m=0 且 s>0）／`protest`（1 ≤ m ≤ protestSpan）／`despair`（m > protestSpan）。
 *
 * ## 〔B-38〕这九个参数（＋另外十个）**不再是人人都一样**（`docs/proposal/expectation.md`）
 *
 * 所有者标准：「绝不能让一个人固化成某个固定的样子；凡是涉及因人而异的，都要换成函数，变成派生量。」
 * 于是 19 个数改成 **锚 × 「中点＝1」的乘子**（`derivedParamsOf`；锚只在 `app/data/expectation.json` 的
 * `base`／`shape` 段，**代码里一格默认值都没有**）：
 * ```
 * 判   fulfillOverlap  ← 信任／焦虑（两股反向把门槛往下压）
 * 曲线 base           ← 关系位置（亲密／承诺／回避）＝静息值；gainSatisfied ← 反应性（易感度／恢复／焦虑）＝边际效应
 *      （DECISIONS #71：两者自变量集合不同，拆开「底噪高增益低」与「增益高底噪低」两类人）
 *      gainProtest ← 焦虑；lossDespair ＝ gainProtest × despairGain（倍率，因子 ≥1.5）⇒ 恒 > gainProtest
 *      protestSpan／despairSpan／floor／ceil／satisfiedHalfWeight 按方案（中点逐位＝改前的值）
 * 量   habitCount／explicitBase／WordStep／RepeatStep／implicitFloor／Ceil ← 承诺／信任／尽责／焦虑
 * 价   σ＝missedLossImplicit ← 易感度；missedLossExplicit＝σ·ρ（ρ←承诺／尽责／焦虑）；fulfillGain＝σ·锚比值
 * ```
 * 八根人格轴由 `ExpectationAxes` 注入（**缺一根 ⇒ 抛并点名**，不按 0.5 顶）；
 * 中位人（`i=c=t=0.5、anx=avo=v=r=k=0.5`）下 19 个数**逐个等于改前的值**（`_tmp/b38/mid.md` 两列＋sha）。
 * 三道闸（装载时对常量比一次）改成**逐点断言**（`derivedParamsOf` 末尾；报错带这个人的轴值）；
 * `lossDespair` 是**倍率语义**（最大值 1.21875），在 `longingOf` 里钳到 [0,1] 再乘绝望段。
 *
 * ## 〔R87〕**期待链两种**（明示承诺／隐形惯例）＋ 兑现/失约 ⇒ 信任
 *
 * 所有者裁定（`team/DECISIONS-xinyun.md` #42，逐字见该处）：「信任应是长期的。渴望是哪里来的？」
 * 「信任渴望的基线仍然走原通道，但是波动方式和另外四维度不一样：这两个维度的波动被期待链影响。
 * 渴望就是没被收的期待。但是信任要看结果：哪些是被满足的，哪些是属于失约，食言的。」
 * 「答案是丙。她默认想要不是无厘头的，来自于隐形的承诺。承诺不止表面的一层，这就是所谓承诺的分量。所以期待链两种。」
 *
 * 两型（`kind`）与分量（`weight`，0..1；曲线全在 `app/data/expectation.json:params.kind`）：
 * ```
 * explicit  说出口的：他那句话带承诺性措辞（`params.promiseWords`）⇒ 分量按措辞强度（命中词数）＋同一承诺第几次
 * implicit  不必再说的：她自己的期待重复到第 `habitCount` 次 ⇒ 升格成惯例，分量随次数长（地板 `implicitFloor`、顶 `implicitCeil`）
 * ```
 * 结账（`trustSettlementOf`；系数在 `params.trust`）：
 * ```
 * pending→fulfilled  ⇒ 信任 += weight × fulfillGain                 （微升）
 * pending→missed     ⇒ 信任 −= weight × missedLoss[kind]            （明示重、隐形轻）
 * 仍 pending（悬着） ⇒ 信任 Δ = 0（只动渴望）
 * ```
 * 渴望（`longingOf`）：形状**一个字不改**（仍是抗议→绝望两阶段），只把输入补齐成
 * 「悬着比例 ＋ 连续未兑现次数」（本单 ④）：`protest = min(1, max(m／protestSpan, pendingRatio))`。
 * 于是「只悬着（未到期）」⇒ 渴望升、信任不动（验收③）。
 *
 * ## 纪律
 * - 纯函数：不读文件／环境／时钟／随机；`now`／`at` 一律由调用方给；入参不动，返回冻结新对象。
 * - 不兜底：config 缺项／坏形状 ⇒ 抛并点名（不静默当「没有期待」）。
 * - **没有样本 ⇒ 报「无可算输入」，不是 0**（`longingOf` 返回 `{status:'missing', reason}`；
 *   〔R87〕悬着的记录也算样本 ⇒ 只悬着时**有值**，不再报 missing）。
 * - **信任的基线不在这里动**：本件只交**位移量**（一条染色），基座仍只由升核改（验收⑦）。
 * - **两条路不许重复计入同一现象**：单次行为对信任的推动已由乙方案从 `#39 表`清空（只留「退」）；
 *   期待结论（兑现／失约）只走本件 ⇒ 同一件事不会既算「行为推动」又算「期待结账」。
 * - 不判「他为什么没做」、不改感情别的维：本件只出**渴望**这一维的输入值。
 */

function fail(message: string): never {
  throw new Error(`[memory] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 期待的来源（从哪儿识别出来的：摘要／她那句话的原文）。 */
export const EXPECTATION_SOURCES = Object.freeze(['摘要', '原话'] as const);
export type ExpectationSource = (typeof EXPECTATION_SOURCES)[number];

/** 一条期待的兑现状态（三态；`pending` 是还没到期也没兑现）。 */
export const EXPECTATION_STATES = Object.freeze(['pending', 'fulfilled', 'missed'] as const);
export type ExpectationState = (typeof EXPECTATION_STATES)[number];

/** 〔R87〕期待的两型（说出口的／不必再说的惯例）。 */
export const EXPECTATION_KINDS = Object.freeze(['explicit', 'implicit'] as const);
export type ExpectationKind = (typeof EXPECTATION_KINDS)[number];

/** 一条期待（落库形状；`id` 由 `at` ＋ 段内序号派生，同一批文本重算得同一个 id）。 */
export interface ExpectationRecord {
  readonly id: string;
  /** 她想要的那件事（原文片段；≤ `maxWhatChars` 字）。 */
  readonly what: string;
  /** 说出这件事的时刻（epoch 毫秒）。 */
  readonly at: number;
  /** 到期时刻（epoch 毫秒；`at + 窗口秒 × 1000`）。 */
  readonly dueAt: number;
  readonly state: ExpectationState;
  /** 兑现时刻（`fulfilled` 才有）。 */
  readonly fulfilledAt: number | null;
  /** 兑现时命中的他那一句（留档用；`pending`／`missed` 为 `null`）。 */
  readonly matchedBy: string | null;
  readonly source: ExpectationSource;
  /**
   * 〔R87〕**两型**：`explicit`＝说出口的（他那句话带承诺性措辞；或她自己的期待还没成惯例）；
   * `implicit`＝不必再说的惯例（同一期待第 `habitCount` 次起，升格后不再回落）。
   */
  readonly kind: ExpectationKind;
  /** 〔R87〕**分量** 0..1：结账时乘在这个数上（明示按措辞强度，隐形按惯例次数；曲线在 `params.kind`）。 */
  readonly weight: number;
  /** 〔R87〕惯例计数的**归一化键**（同一件事的期待落同一个 key：去空白／标点后的原文）。 */
  readonly family: string;
  /** 〔R87〕同类期待第几次出现（1 起；`habitCount` 是升格门槛）。 */
  readonly hits: number;
}

/** 他这一轮说的话（兑现判定的输入；`at`＝epoch 毫秒）。 */
export interface ActLine {
  readonly at: number;
  readonly text: string;
}

/** 到期窗口词（词 → 秒）。 */
export interface DueWord {
  readonly word: string;
  readonly seconds: number;
}

/** 渴望的两阶段参数（`app/data/expectation.json:params.longing`）。 */
export interface LongingParams {
  readonly base: number;
  readonly gainSatisfied: number;
  readonly gainProtest: number;
  readonly lossDespair: number;
  readonly protestSpan: number;
  readonly despairSpan: number;
  readonly floor: number;
  readonly ceil: number;
  readonly windowSamples: number;
  readonly satisfiedHalfWeight: number;
}

/** 〔R87〕两型的分量曲线（`app/data/expectation.json:params.kind`；团队构造·待确认）。 */
export interface ExpectationKindParams {
  /** 同一期待第几次出现起算「惯例」（升 `implicit`）。 */
  readonly habitCount: number;
  /** 明示分量的基座。 */
  readonly explicitBase: number;
  /** 每多命中一个承诺词，分量加多少。 */
  readonly explicitWordStep: number;
  /** 同一条明示期待第 n 次，分量加多少。 */
  readonly explicitRepeatStep: number;
  /** 升格那一刻（第 N 次）的隐形分量地板。 */
  readonly implicitFloor: number;
  /** 隐形分量天花板。 */
  readonly implicitCeil: number;
}

/** 〔R87〕结账曲线（`app/data/expectation.json:params.trust`；团队构造·待确认）。 */
export interface TrustParams {
  /** 兑现 ⇒ 信任 += weight × 本系数（微升）。 */
  readonly fulfillGain: number;
  /** 明示失约 ⇒ 信任 −= weight × 本系数（重）。 */
  readonly missedLossExplicit: number;
  /** 隐形失约 ⇒ 信任 −= weight × 本系数（轻）。 */
  readonly missedLossImplicit: number;
}

/**
 * 〔B-38〕**19 个派生量的形状说明书**（数据件里每一格的 `shape` 段 ＋ 兄弟 `bounds`）。
 *
 * 每个数都拆成两半：
 * - `base`＝**锚**（中点值；＝改前那个数，中位人逐位不动 ⇒ 有可核性）。算式里它作乘数出现；
 * - `formula`／`derivedFrom`／`bounds`＝**由哪条人格轴派生、界在哪**（人读＋机验）。
 * 缺这一段 ⇒ 装载口抛并点名（不许代码里留默认值、不许拿 0.5 顶）。
 */
export interface ShapeSpec {
  /** 键名（`longing.base` 这种点号路径；报错与读数都用它点名）。 */
  readonly key: string;
  /** 锚＝中点值（＝改前数据件里的那个数）。 */
  readonly base: number;
  /** 界（由算式在全域上扫出，不是手写；两端极值）。 */
  readonly bounds: readonly [number, number];
  /** 人读式子（与代码同形）。 */
  readonly formula: string;
  /** 由哪些**人格轴**派生（数据件的参数 id，不是自造名字）。 */
  readonly derivedFrom: readonly string[];
  /** 这个数的来路（本单全为「团队构造值」）。 */
  readonly constructor: string;
  /** 中点值（须与 `base` 逐位相同；装载口比对，不一致即抛）。 */
  readonly midpointValue: number;
}

/** 〔B-38〕19 个派生量的键（组 A 清单；缺一个 ⇒ 装载口抛并点名）。 */
export const EXPECTATION_SHAPE_KEYS = Object.freeze([
  'fulfillOverlap',
  'longing.base', 'longing.gainSatisfied', 'longing.gainProtest', 'longing.lossDespair',
  'longing.protestSpan', 'longing.despairSpan', 'longing.floor', 'longing.ceil', 'longing.satisfiedHalfWeight',
  'kind.habitCount', 'kind.explicitBase', 'kind.explicitWordStep', 'kind.explicitRepeatStep',
  'kind.implicitFloor', 'kind.implicitCeil',
  'trust.fulfillGain', 'trust.missedLossExplicit', 'trust.missedLossImplicit',
] as const);
/** 〔B-38〕形状键的类型。 */
export type ExpectationShapeKey = (typeof EXPECTATION_SHAPE_KEYS)[number];

/**
 * 〔B-38〕**人格轴输入**（八项；全部来自既有人格参数，本件不发明轴）。
 *
 * | 字段 | 数据件 id | 量程 | 从哪儿读 |
 * |---|---|---|---|
 * | `intimacy` | `aff_intimacy` | [-1,1] | 断面 `character.affection` |
 * | `commitment` | `aff_commitment` | [-1,1] | 同上 |
 * | `trust` | `aff_trust` | [-1,1] | 同上 |
 * | `attachmentAnxiety`(`anx`) | `aff_attach_anx` | [0,1] | 同上 |
 * | `attachmentAvoidance`(`avo`) | `aff_attach_avo` | [0,1] | 同上 |
 * | `volatility`(`v`) | `per_volatility`（P1） | [0,1] | 断面 `initParams.personaAxes.P1` |
 * | `recovery`(`r`) | `per_recovery`（P2） | [0,1] | 同上 `P2` |
 * | `conscientiousness`(`k`) | `per_conscientiousness`（P4） | [0,1] | 同上 `P4` |
 *
 * **缺一项 ⇒ 抛并点名**（`requireExpectationAxes`）：不按 0.5 顶、不退回池化值。
 */
export interface ExpectationAxes {
  readonly intimacy: number;
  readonly commitment: number;
  readonly trust: number;
  readonly attachmentAnxiety: number;
  readonly attachmentAvoidance: number;
  readonly volatility: number;
  readonly recovery: number;
  readonly conscientiousness: number;
}

/** 〔B-38〕八根轴的规范名＋量程（校验与报错共用一份）。 */
export const EXPECTATION_AXIS_SPECS = Object.freeze([
  { key: 'intimacy', source: 'aff_intimacy', low: -1, high: 1 },
  { key: 'commitment', source: 'aff_commitment', low: -1, high: 1 },
  { key: 'trust', source: 'aff_trust', low: -1, high: 1 },
  { key: 'attachmentAnxiety', source: 'aff_attach_anx', low: 0, high: 1 },
  { key: 'attachmentAvoidance', source: 'aff_attach_avo', low: 0, high: 1 },
  { key: 'volatility', source: 'per_volatility', low: 0, high: 1 },
  { key: 'recovery', source: 'per_recovery', low: 0, high: 1 },
  { key: 'conscientiousness', source: 'per_conscientiousness', low: 0, high: 1 },
] as const);

/** 期待链的全部参数（`app/data/expectation.json` 的 params 段）。 */
export interface ExpectationConfig {
  readonly wantWords: readonly string[];
  readonly dueWords: readonly DueWord[];
  readonly defaultDueSeconds: number;
  readonly maxWhatChars: number;
  /** 〔B-38〕锚（中点值）；真正参与判定的数由 `fulfillOverlapOf(axes, config)` 现算。 */
  readonly fulfillOverlap: number;
  /** 〔B-38〕锚（中点值）；真正参与判定的九个形状参数由 `longingParamsOf(axes, config)` 现算。 */
  readonly longing: LongingParams;
  /** 〔R87〕他那句话的承诺性措辞。 */
  readonly promiseWords: readonly string[];
  /** 〔R87〕两型的分量曲线（〔B-38〕起是**锚**，实际值由 `kindParamsOf` 现算）。 */
  readonly kind: ExpectationKindParams;
  /** 〔R87〕结账曲线（〔B-38〕起是**锚**，实际值由 `trustParamsOf` 现算）。 */
  readonly trust: TrustParams;
  /** 〔B-38〕19 个派生量的形状说明书（缺键 ⇒ 抛并点名；锚与它逐位比对）。 */
  readonly shapes: Readonly<Record<ExpectationShapeKey, ShapeSpec>>;
}

/* ───────────────────────── 校验（坏 config／坏入参一律抛，不兜底） ───────────────────────── */

function requireFinite(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${path} 须为有限数：${JSON.stringify(value)}`);
  return value;
}

function requireWords(value: unknown, path: string): readonly string[] {
  if (!Array.isArray(value) || value.length === 0) fail(`${path} 须为非空字符串数组：${JSON.stringify(value)}`);
  const out: string[] = [];
  value.forEach((word, index) => {
    if (typeof word !== 'string' || word === '') fail(`${path}[${String(index)}] 须为非空串：${JSON.stringify(word)}`);
    out.push(word);
  });
  return Object.freeze(out);
}

/** 校验并按值冻结一份 config（`longing` 走同一套；坏值不静默当默认值）。 */
export function requireExpectationConfig(raw: ExpectationConfig): ExpectationConfig {
  if (!isRecord(raw)) fail(`config 缺或非对象：${JSON.stringify(raw)}`);
  const wantWords = requireWords(raw.wantWords, 'config.wantWords');
  if (!Array.isArray(raw.dueWords) || raw.dueWords.length === 0) fail('config.dueWords 须为非空数组');
  const dueWords: DueWord[] = raw.dueWords.map((row, index) => {
    if (!isRecord(row) || typeof row.word !== 'string' || row.word === '') {
      fail(`config.dueWords[${String(index)}] 须为 {word, seconds}`);
    }
    const seconds = requireFinite(row.seconds, `config.dueWords[${String(index)}].seconds`);
    if (seconds <= 0) fail(`config.dueWords[${String(index)}].seconds 须 > 0：${JSON.stringify(seconds)}`);
    return Object.freeze({ word: row.word, seconds });
  });
  const defaultDueSeconds = requireFinite(raw.defaultDueSeconds, 'config.defaultDueSeconds');
  if (defaultDueSeconds <= 0) fail(`config.defaultDueSeconds 须 > 0：${JSON.stringify(defaultDueSeconds)}`);
  const maxWhatChars = requireFinite(raw.maxWhatChars, 'config.maxWhatChars');
  if (!Number.isInteger(maxWhatChars) || maxWhatChars < 1) fail(`config.maxWhatChars 须为 ≥1 的整数：${JSON.stringify(maxWhatChars)}`);
  const fulfillOverlap = requireFinite(raw.fulfillOverlap, 'config.fulfillOverlap');
  if (fulfillOverlap < 0 || fulfillOverlap > 1) fail(`config.fulfillOverlap 须在 0..1：${JSON.stringify(fulfillOverlap)}`);
  if (!isRecord(raw.longing)) fail(`config.longing 缺或非对象：${JSON.stringify(raw.longing)}`);
  const l = raw.longing;
  const longing: LongingParams = Object.freeze({
    base: requireFinite(l.base, 'config.longing.base'),
    gainSatisfied: requireFinite(l.gainSatisfied, 'config.longing.gainSatisfied'),
    gainProtest: requireFinite(l.gainProtest, 'config.longing.gainProtest'),
    lossDespair: requireFinite(l.lossDespair, 'config.longing.lossDespair'),
    protestSpan: requireFinite(l.protestSpan, 'config.longing.protestSpan'),
    despairSpan: requireFinite(l.despairSpan, 'config.longing.despairSpan'),
    floor: requireFinite(l.floor, 'config.longing.floor'),
    ceil: requireFinite(l.ceil, 'config.longing.ceil'),
    windowSamples: requireFinite(l.windowSamples, 'config.longing.windowSamples'),
    satisfiedHalfWeight: requireFinite(l.satisfiedHalfWeight, 'config.longing.satisfiedHalfWeight'),
  });
  if (longing.protestSpan < 1) fail(`config.longing.protestSpan 须 ≥1：${JSON.stringify(longing.protestSpan)}`);
  if (longing.despairSpan < 1) fail(`config.longing.despairSpan 须 ≥1：${JSON.stringify(longing.despairSpan)}`);
  if (!Number.isInteger(longing.windowSamples) || longing.windowSamples < 1) {
    fail(`config.longing.windowSamples 须为 ≥1 的整数：${JSON.stringify(longing.windowSamples)}`);
  }
  if (longing.floor > longing.ceil) fail(`config.longing.floor 须 ≤ ceil：${JSON.stringify([longing.floor, longing.ceil])}`);
  if (longing.satisfiedHalfWeight < 0 || longing.satisfiedHalfWeight > 1) {
    fail(`config.longing.satisfiedHalfWeight 须在 0..1：${JSON.stringify(longing.satisfiedHalfWeight)}`);
  }
  // 〔R87〕承诺性措辞词表 ＋ 两型曲线 ＋ 结账曲线（缺一项 ⇒ 抛，不静默当「没有明示期待」「失约不降」）。
  const promiseWords = requireWords(raw.promiseWords, 'config.promiseWords');
  if (!isRecord(raw.kind)) fail(`config.kind 缺或非对象：${JSON.stringify(raw.kind)}`);
  const k = raw.kind;
  const kind: ExpectationKindParams = Object.freeze({
    habitCount: requireFinite(k.habitCount, 'config.kind.habitCount'),
    explicitBase: requireFinite(k.explicitBase, 'config.kind.explicitBase'),
    explicitWordStep: requireFinite(k.explicitWordStep, 'config.kind.explicitWordStep'),
    explicitRepeatStep: requireFinite(k.explicitRepeatStep, 'config.kind.explicitRepeatStep'),
    implicitFloor: requireFinite(k.implicitFloor, 'config.kind.implicitFloor'),
    implicitCeil: requireFinite(k.implicitCeil, 'config.kind.implicitCeil'),
  });
  if (!Number.isInteger(kind.habitCount) || kind.habitCount < 1) {
    fail(`config.kind.habitCount 须为 ≥1 的整数：${JSON.stringify(kind.habitCount)}`);
  }
  for (const [key, value] of [['explicitBase', kind.explicitBase], ['implicitFloor', kind.implicitFloor], ['implicitCeil', kind.implicitCeil]] as const) {
    if (value < 0 || value > 1) fail(`config.kind.${key} 须在 0..1：${JSON.stringify(value)}`);
  }
  if (kind.implicitFloor > kind.implicitCeil) fail(`config.kind.implicitFloor 须 ≤ implicitCeil：${JSON.stringify([kind.implicitFloor, kind.implicitCeil])}`);
  if (kind.explicitWordStep < 0 || kind.explicitRepeatStep < 0) fail('config.kind 的两条步长须 ≥0（分量只往上长）');
  if (!isRecord(raw.trust)) fail(`config.trust 缺或非对象：${JSON.stringify(raw.trust)}`);
  const t = raw.trust;
  const trust: TrustParams = Object.freeze({
    fulfillGain: requireFinite(t.fulfillGain, 'config.trust.fulfillGain'),
    missedLossExplicit: requireFinite(t.missedLossExplicit, 'config.trust.missedLossExplicit'),
    missedLossImplicit: requireFinite(t.missedLossImplicit, 'config.trust.missedLossImplicit'),
  });
  if (trust.fulfillGain <= 0) fail(`config.trust.fulfillGain 须 > 0（兑现要微升，不许写成 0）：${JSON.stringify(trust.fulfillGain)}`);
  for (const [key, value] of [['missedLossExplicit', trust.missedLossExplicit], ['missedLossImplicit', trust.missedLossImplicit]] as const) {
    if (value <= 0) fail(`config.trust.${key} 须 > 0（失约要降，不许写成 0）：${JSON.stringify(value)}`);
    // 验收②：兑现的升幅必须**小于**同分量失约的降幅（两条失约系数都要大于兑现增益）。
    if (trust.fulfillGain >= value) {
      fail(`config.trust.${key}（${String(value)}）须 > fulfillGain（${String(trust.fulfillGain)}）：兑现的升幅必须小于失约的降幅（R87 验收②）`);
    }
  }
  if (!(trust.missedLossExplicit > trust.missedLossImplicit)) {
    fail(`config.trust.missedLossExplicit（${String(trust.missedLossExplicit)}）须 > missedLossImplicit（${String(trust.missedLossImplicit)}）：明示重、隐形轻（DECISIONS #42）`);
  }
  // 〔B-38〕19 个派生量的形状段：缺一个 ⇒ 抛并点名；锚（中点值）与数值格逐位比对。
  const shapes = requireShapes(raw.shapes, { fulfillOverlap, longing, kind, trust });
  return Object.freeze({
    wantWords, dueWords: Object.freeze(dueWords), defaultDueSeconds, maxWhatChars, fulfillOverlap, longing,
    promiseWords, kind, trust, shapes,
  });
}

/** 每个形状键要跟哪一格数值比对（锚＝中点值，两处不一致即抛）。 */
const SHAPE_ANCHOR_OF: Readonly<Record<ExpectationShapeKey, (input: {
  readonly fulfillOverlap: number;
  readonly longing: LongingParams;
  readonly kind: ExpectationKindParams;
  readonly trust: TrustParams;
}) => number>> = Object.freeze({
  'fulfillOverlap': (input) => input.fulfillOverlap,
  'longing.base': (input) => input.longing.base,
  'longing.gainSatisfied': (input) => input.longing.gainSatisfied,
  'longing.gainProtest': (input) => input.longing.gainProtest,
  'longing.lossDespair': (input) => input.longing.lossDespair,
  'longing.protestSpan': (input) => input.longing.protestSpan,
  'longing.despairSpan': (input) => input.longing.despairSpan,
  'longing.floor': (input) => input.longing.floor,
  'longing.ceil': (input) => input.longing.ceil,
  'longing.satisfiedHalfWeight': (input) => input.longing.satisfiedHalfWeight,
  'kind.habitCount': (input) => input.kind.habitCount,
  'kind.explicitBase': (input) => input.kind.explicitBase,
  'kind.explicitWordStep': (input) => input.kind.explicitWordStep,
  'kind.explicitRepeatStep': (input) => input.kind.explicitRepeatStep,
  'kind.implicitFloor': (input) => input.kind.implicitFloor,
  'kind.implicitCeil': (input) => input.kind.implicitCeil,
  'trust.fulfillGain': (input) => input.trust.fulfillGain,
  'trust.missedLossExplicit': (input) => input.trust.missedLossExplicit,
  'trust.missedLossImplicit': (input) => input.trust.missedLossImplicit,
});

/**
 * 〔B-38〕**校验 19 个形状段**（缺键／坏形状／锚不一致 ⇒ 抛并点名）。
 * 这一道闸的存在理由：`base` 是函数的锚，锚一旦与数据件里的数值格分家，就没有「中点＝今天」这条可核性。
 */
function requireShapes(
  raw: unknown,
  anchors: { readonly fulfillOverlap: number; readonly longing: LongingParams; readonly kind: ExpectationKindParams; readonly trust: TrustParams },
): Readonly<Record<ExpectationShapeKey, ShapeSpec>> {
  if (!isRecord(raw)) {
    fail(`config.shapes 缺或非对象（〔B-38〕19 个派生量每一格都要 {base, shape, bounds}；缺段不许在代码里留默认值）：${JSON.stringify(raw)}`);
  }
  const out: Partial<Record<ExpectationShapeKey, ShapeSpec>> = {};
  for (const key of EXPECTATION_SHAPE_KEYS) {
    const row = raw[key];
    if (!isRecord(row)) fail(`config.shapes['${key}'] 缺（这一格的形状说明书没有 ⇒ 抛，不按默认值顶）`);
    const anchor = SHAPE_ANCHOR_OF[key](anchors);
    const base = requireFinite(row['base'], `config.shapes['${key}'].base`);
    const midpointValue = requireFinite(row['midpointValue'], `config.shapes['${key}'].midpointValue`);
    if (base !== anchor) fail(`config.shapes['${key}'].base（${String(base)}）须与数值格（${String(anchor)}）逐位相同：锚就是中点值`);
    if (midpointValue !== base) fail(`config.shapes['${key}'].midpointValue（${String(midpointValue)}）须与 base（${String(base)}）逐位相同`);
    const boundsRaw = row['bounds'];
    if (!Array.isArray(boundsRaw) || boundsRaw.length !== 2) fail(`config.shapes['${key}'].bounds 须为 [低, 高]：${JSON.stringify(boundsRaw)}`);
    const low = requireFinite(boundsRaw[0], `config.shapes['${key}'].bounds[0]`);
    const high = requireFinite(boundsRaw[1], `config.shapes['${key}'].bounds[1]`);
    if (!(low <= high)) fail(`config.shapes['${key}'].bounds 须 低 ≤ 高：${JSON.stringify([low, high])}`);
    if (base < low || base > high) fail(`config.shapes['${key}'] 的锚 ${String(base)} 不在界 [${String(low)}, ${String(high)}] 里`);
    const formula = row['formula'];
    if (typeof formula !== 'string' || formula.trim() === '') fail(`config.shapes['${key}'].formula 须为非空串（人读式子）`);
    const derivedFromRaw = row['derivedFrom'];
    if (!Array.isArray(derivedFromRaw) || derivedFromRaw.length === 0) fail(`config.shapes['${key}'].derivedFrom 须为非空数组（由哪条人格轴派生）：${JSON.stringify(derivedFromRaw)}`);
    const derivedFrom = derivedFromRaw.map((item: unknown, index: number) => {
      if (typeof item !== 'string' || item === '') fail(`config.shapes['${key}'].derivedFrom[${String(index)}] 须为非空串`);
      return item;
    });
    const constructorRaw = row['constructor'];
    if (typeof constructorRaw !== 'string' || !constructorRaw.includes('团队构造值')) {
      fail(`config.shapes['${key}'].constructor 须标「团队构造值」：${JSON.stringify(constructorRaw)}`);
    }
    out[key] = Object.freeze({ key, base, bounds: Object.freeze([low, high]) as readonly [number, number], formula, derivedFrom: Object.freeze(derivedFrom), constructor: constructorRaw, midpointValue });
  }
  return Object.freeze(out as Record<ExpectationShapeKey, ShapeSpec>);
}

/* ═════════════ 〔B-38〕人格轴 ⇒ 19 个派生量（算式只在这里；锚只在数据件） ═════════════ */

/**
 * ## 〔B-38〕为什么这 19 个数是函数
 *
 * 所有者标准：「数可以有，但绝不能让一个人固化成某个固定的样子；凡是涉及因人而异的，都要换成函数，
 * 变成派生量。」于是每个系数拆成 **锚 × 若干「中点＝1」的乘子**（`docs/proposal/expectation.md` §0.2 元规则）：
 * ```
 * M(x) = 0.75 + 0.5·x   ∈ [0.75, 1.25]，x=0.5 时恰为 1    "强拉"
 * N(x) = 0.85 + 0.3·x   ∈ [0.85, 1.15]，x=0.5 时恰为 1    "弱拉"
 * ```
 * 锚从数据件的 `base` 读（**代码里一格默认值都没有**）；所以**全轴取中点（c=t=i=0.5、anx=avo=v=r=k=0.5）
 * ⇒ 19 个数逐个等于改前的值**（`_tmp/b38/mid.md` 两列逐位对照＋sha）。
 *
 * 分层（哪一层因人而异、由谁拉）：
 * ```
 * 判  fulfillOverlap  ← t（信任↓⇒更硬的证据）、anx（焦虑⇒放宽）            〔反向两股〕
 * 曲线 base           ← 亲密／承诺／avo＝**关系位置**（静息值：没新事件时停在哪儿）
 *      gainSatisfied  ← 易感度／恢复速度／anx＝**反应性**（边际效应：一次好对待推多快）
 *      gainProtest    ← anx（抗议段油门）；lossDespair ← gainProtest × despairGain（倍率语义，因子 ≥1.5）
 *      protestSpan／despairSpan／floor／ceil／satisfiedHalfWeight 按方案
 * 量  habitCount／explicitBase／WordStep／RepeatStep／implicitFloor／Ceil ← c／t／k／anx
 * 价  missedLossImplicit＝σ←v（音量）；missedLossExplicit＝σ·ρ（ρ←c,k,anx）；fulfillGain＝σ·(锚比值)
 * ```
 * `DECISIONS #71`：`base` 与 `gainSatisfied` **不许同形状**——一个读关系位置、一个读反应性，
 * 拆开「底噪高但增益低」（老夫老妻型）与「增益高但底噪低」（回避＋高易感）。
 */

const clampUnit = (low: number, high: number, value: number): number => Math.min(high, Math.max(low, value));

/** 「强拉」乘子：∈[0.75, 1.25]，x=0.5 时**恰为 1**（中点不动）。 */
const strongPull = (x: number): number => 0.75 + 0.5 * x;
/** 「弱拉」乘子：∈[0.85, 1.15]，x=0.5 时**恰为 1**。 */
const weakPull = (x: number): number => 0.85 + 0.3 * x;
/** 四舍五入到整数（.5 向上；`roundHalfUp(x) = floor(x + 0.5)`，方案 §4.3 同一口径）。 */
const roundHalfUp = (x: number): number => Math.floor(x + 0.5);
/** 感情维 [-1,1] → [0,1]（`c=(承诺+1)/2`，`t=(信任+1)/2`，`i=(亲密+1)/2`；方案 §0.1）。 */
const toUnit = (x: number): number => (x + 1) / 2;

/**
 * **校验八根人格轴**：缺一项／非数／越界 ⇒ 抛并点名（不按 0.5 顶、不退回池化值）。
 * @throws 任何一项不合格 —— 报错里点名**哪一根轴、对应哪个人格参数 id**。
 */
export function requireExpectationAxes(raw: ExpectationAxes): ExpectationAxes {
  if (!isRecord(raw)) fail(`axes 缺或非对象（〔B-38〕期待链的 19 个数由人格轴派生，缺轴不许按 0.5 顶）：${JSON.stringify(raw)}`);
  const problems: string[] = [];
  const out: Record<string, number> = {};
  for (const spec of EXPECTATION_AXIS_SPECS) {
    const value = raw[spec.key as keyof ExpectationAxes];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      problems.push(`${spec.key}（${spec.source}）缺或非有限数：${JSON.stringify(value)}`);
      continue;
    }
    if (value < spec.low || value > spec.high) {
      problems.push(`${spec.key}（${spec.source}）须在 [${String(spec.low)}, ${String(spec.high)}]：${JSON.stringify(value)}`);
      continue;
    }
    out[spec.key] = value;
  }
  if (problems.length > 0) fail(`人格轴缺 ${String(problems.length)} 项 ⇒ 算不出派生量（不按 0.5 顶）：${problems.join('；')}`);
  return Object.freeze(out as unknown as ExpectationAxes);
}

/** 〔B-38〕一次求值给出的**全部派生量**（19 个数 ＋ 中间量 `despairGain`／`rho`）。 */
export interface ExpectationDerived {
  readonly fulfillOverlap: number;
  readonly longing: LongingParams;
  readonly kind: ExpectationKindParams;
  readonly trust: TrustParams;
  /** 绝望倍率（无量纲，∈[1.5, 2.7857]）：`lossDespair / gainProtest`。 */
  readonly despairGain: number;
  /** 明示/隐形比（ρ，∈[1.125, 5.2083]）：`missedLossExplicit / missedLossImplicit`。 */
  readonly rho: number;
  /** 消费点用的绝望系数（`lossDespair` 钳到 [0,1]；`§4.3` 取舍 3）。 */
  readonly lossDespairEffective: number;
}

/**
 * **19 个派生量一次算出来**（纯函数；锚全在 `config.shapes`／数值格，代码里没有默认值）。
 *
 * @throws 轴缺一项／越界，或某个人的三道闸不成立 —— 抛并点名，**报错带上这个人的轴值**（`§6.2`）。
 */
export function derivedParamsOf(axesRaw: ExpectationAxes, config: ExpectationConfig): ExpectationDerived {
  const cfg = requireExpectationConfig(config);
  const axes = requireExpectationAxes(axesRaw);
  const s = cfg.shapes;
  const i = toUnit(axes.intimacy);
  const c = toUnit(axes.commitment);
  const t = toUnit(axes.trust);
  const anx = axes.attachmentAnxiety;
  const avo = axes.attachmentAvoidance;
  const v = axes.volatility;
  const r = axes.recovery;
  const k = axes.conscientiousness;

  // ── ① 判（#1）：信任与焦虑**反向**两股，把「要多少证据才算兑现」的尺子往下压 ──
  const fulfillOverlap = clampUnit(0.15, 0.50, s['fulfillOverlap'].base + 0.10 * (0.5 - t) + 0.10 * (0.5 - anx));

  // ── ② 曲线（#2–#10）：底噪读**关系位置**、满足增益读**反应性**（DECISIONS #71） ──
  const base = s['longing.base'].base * weakPull(i) * weakPull(c) * strongPull(1 - avo);
  const gainSatisfied = s['longing.gainSatisfied'].base * strongPull(v) * strongPull(1 - r) * strongPull(anx);
  const gainProtest = s['longing.gainProtest'].base * strongPull(anx);
  // 倍率语义（取舍 3）：despairGain＝1.5+(9/7)·avo ∈[1.5, 2.7857]，**无量纲**；
  // 写成 `锚 × M(anx) × (despairGain/g0)` 是为了让中点**逐位**回到锚（0.35×2.142857… 在浮点上差一位）。
  const despairGainMid = 1.5 + (9 / 7) * 0.5;
  const despairGain = 1.5 + (9 / 7) * avo;
  const lossDespair = s['longing.lossDespair'].base * strongPull(anx) * (despairGain / despairGainMid);
  const lossDespairEffective = clampUnit(0, 1, lossDespair);
  const protestSpan = clampUnit(1, 6, roundHalfUp(s['longing.protestSpan'].base + 5 * (anx - 0.5)));
  const despairSpan = clampUnit(1, 6, roundHalfUp(s['longing.despairSpan'].base + 5 * (0.5 - avo)));
  const floor = s['longing.floor'].base * (1.5 - avo);
  const ceil = s['longing.ceil'].base * (0.95 + 0.10 * anx);
  const satisfiedHalfWeight = clampUnit(0.05, 0.95, s['longing.satisfiedHalfWeight'].base + 0.3 * (anx - 0.5) - 0.3 * (r - 0.5));
  const longing: LongingParams = Object.freeze({
    base, gainSatisfied, gainProtest, lossDespair, protestSpan, despairSpan, floor, ceil,
    windowSamples: cfg.longing.windowSamples, satisfiedHalfWeight,
  });

  // ── ③ 量（#11–#16）：一句话说出口在她心里值多少份量 ──
  const habitCount = clampUnit(2, 6, roundHalfUp(s['kind.habitCount'].base + 5 * (0.5 - anx) + 2 * (k - 0.5)));
  const explicitBase = s['kind.explicitBase'].base * weakPull(c) * weakPull(k);
  const explicitWordStep = s['kind.explicitWordStep'].base * weakPull(c);
  const explicitRepeatStep = s['kind.explicitRepeatStep'].base * strongPull(1 - t);
  const implicitFloor = s['kind.implicitFloor'].base * weakPull(anx);
  const implicitCeil = s['kind.implicitCeil'].base * (0.95 + 0.10 * anx);
  const kind: ExpectationKindParams = Object.freeze({
    habitCount, explicitBase, explicitWordStep, explicitRepeatStep, implicitFloor, implicitCeil,
  });

  // ── ④ 价（#17–#19）：一条比例尺（ρ）＋ 一个总音量（σ）──
  const missedLossImplicit = s['trust.missedLossImplicit'].base * strongPull(v);
  const rho = (s['trust.missedLossExplicit'].base / s['trust.missedLossImplicit'].base) * strongPull(c) * strongPull(k) / strongPull(anx);
  const missedLossExplicit = missedLossImplicit * rho;
  const fulfillGain = (s['trust.fulfillGain'].base / s['trust.missedLossImplicit'].base) * missedLossImplicit;
  const trust: TrustParams = Object.freeze({ fulfillGain, missedLossExplicit, missedLossImplicit });

  // §6.2 三道闸改成**逐点断言**：报错要带上这个人的轴值，否则两个数对不上人。
  const whoAxes = `轴值 ${JSON.stringify({ c, t, anx, avo, v, r, k })}`;
  if (!(fulfillGain < missedLossImplicit)) {
    fail(`逐人闸（R87 验收②）：fulfillGain（${String(fulfillGain)}）须 < missedLossImplicit（${String(missedLossImplicit)}）；${whoAxes}`);
  }
  if (!(fulfillGain < missedLossExplicit)) {
    fail(`逐人闸（R87 验收②）：fulfillGain（${String(fulfillGain)}）须 < missedLossExplicit（${String(missedLossExplicit)}）；${whoAxes}`);
  }
  if (!(missedLossExplicit > missedLossImplicit)) {
    fail(`逐人闸（DECISIONS #42 明示重、隐形轻）：missedLossExplicit（${String(missedLossExplicit)}）须 > missedLossImplicit（${String(missedLossImplicit)}）；${whoAxes}`);
  }
  if (!(lossDespair > gainProtest)) {
    fail(`逐人闸（spec-longing-origin §四注：两阶段形状）：lossDespair（${String(lossDespair)}）须 > gainProtest（${String(gainProtest)}）；${whoAxes}`);
  }
  return Object.freeze({
    fulfillOverlap, longing, kind, trust, despairGain, rho, lossDespairEffective,
  });
}

/** 〔B-38〕#1：这个人要求「多实的证据才算他做到了」。 */
export function fulfillOverlapOf(axes: ExpectationAxes, config: ExpectationConfig): number {
  return derivedParamsOf(axes, config).fulfillOverlap;
}

/** 〔B-38〕#2–#10：这个人的渴望两阶段九参数（含不派生的 `windowSamples`）。 */
export function longingParamsOf(axes: ExpectationAxes, config: ExpectationConfig): LongingParams {
  return derivedParamsOf(axes, config).longing;
}

/** 〔B-38〕#11–#16：这个人的两型分量曲线六参数。 */
export function kindParamsOf(axes: ExpectationAxes, config: ExpectationConfig): ExpectationKindParams {
  return derivedParamsOf(axes, config).kind;
}

/** 〔B-38〕#17–#19：这个人的结账三系数。 */
export function trustParamsOf(axes: ExpectationAxes, config: ExpectationConfig): TrustParams {
  return derivedParamsOf(axes, config).trust;
}

/* ───────────────────────── ① 识别：一段文本 ⇒ 期待 ───────────────────────── */

/** 把一段文本切成分句（句号／问号／叹号／分号／换行；逗号不切：一条期待常带逗号）。 */
export function clausesOf(text: string): readonly string[] {
  if (typeof text !== 'string') fail(`clausesOf 入参须为字符串：${JSON.stringify(text)}`);
  return Object.freeze(text
    .split(/[。！？!?；;\n]/u)
    .map((part) => part.trim())
    .filter((part) => part !== ''));
}

/** 一条分句里命中的到期词里**最晚**那个（＝这条期待最晚该兑现的时点）；一个都没命中 ⇒ `null`。 */
export function dueSecondsOf(text: string, config: ExpectationConfig): { readonly seconds: number; readonly word: string | null } {
  let best: { seconds: number; word: string } | null = null;
  for (const row of config.dueWords) {
    if (!text.includes(row.word)) continue;
    if (best === null || row.seconds > best.seconds) best = { seconds: row.seconds, word: row.word };
  }
  return best === null
    ? { seconds: config.defaultDueSeconds, word: null }
    : Object.freeze({ seconds: best.seconds, word: best.word });
}

/* ───────────────────────── ① 识别：一段文本 ⇒ 期待 ───────────────────────── */

/* ── 〔R87〕两型的**分量曲线**（公式只在这里；参数全在 `app/data/expectation.json:params.kind`） ── */

/** 惯例计数的归一化键：去空白与标点后的原文（同一件事的两种说法只有一字不差才归一类——不猜近义）。 */
export function familyOf(what: string): string {
  return what.replace(/[\s，。、！？；：,.!?;:（）()「」“”"'…—-]/gu, '');
}

/** 明示分量：措辞强度（命中承诺词数）＋ 同一条明示第几次。封顶 1。（〔B-38〕六参数由 `axes` 现算） */
export function explicitWeightOf(matchedWords: number, hits: number, config: ExpectationConfig, axes: ExpectationAxes): number {
  if (!Number.isInteger(matchedWords) || matchedWords < 1) fail(`explicitWeightOf.matchedWords 须为 ≥1 的整数：${JSON.stringify(matchedWords)}`);
  if (!Number.isInteger(hits) || hits < 1) fail(`explicitWeightOf.hits 须为 ≥1 的整数：${JSON.stringify(hits)}`);
  const k = kindParamsOf(axes, config);
  const raw = k.explicitBase + k.explicitWordStep * (matchedWords - 1) + k.explicitRepeatStep * (hits - 1);
  return Math.min(1, Math.max(0, raw));
}

/**
 * 隐形分量：惯例次数 `hits`（≥ `habitCount`）⇒ 地板 ＋ (顶−地板)·(1 − 1/(hits−N+2))。
 * 单调递增：`hits=N` 是 地板＋半边，之后逐次逼近天花板（永不到顶 ⇒ 惯例不是铁律）。
 */
export function implicitWeightOf(hits: number, config: ExpectationConfig, axes: ExpectationAxes): number {
  if (!Number.isInteger(hits) || hits < 1) fail(`implicitWeightOf.hits 须为 ≥1 的整数：${JSON.stringify(hits)}`);
  const k = kindParamsOf(axes, config);
  if (hits < k.habitCount) fail(`implicitWeightOf.hits=${String(hits)} 小于升格门槛 habitCount=${String(k.habitCount)}（未升格的期待按明示算）`);
  const span = hits - k.habitCount + 2;
  return k.implicitFloor + (k.implicitCeil - k.implicitFloor) * (1 - 1 / span);
}

/** 一条期待该用哪一型、多重的分量（`hits`＝同类第几次；明示还看命中词数）。 */
export function kindAndWeightOf(input: {
  /** 是否由「他那句话的承诺性措辞」而来（⇒ 明示；承诺每次都说出口，不因重复改型）。 */
  readonly promise: boolean;
  /** 命中承诺词数（`promise:false` 时传 1：她那一句话本身就是「说出口」）。 */
  readonly matchedWords: number;
  readonly hits: number;
}, config: ExpectationConfig, axes: ExpectationAxes): { readonly kind: ExpectationKind; readonly weight: number } {
  const k = kindParamsOf(axes, config);
  if (input.promise) return Object.freeze({ kind: 'explicit' as const, weight: explicitWeightOf(input.matchedWords, input.hits, config, axes) });
  if (input.hits >= k.habitCount) return Object.freeze({ kind: 'implicit' as const, weight: implicitWeightOf(input.hits, config, axes) });
  return Object.freeze({ kind: 'explicit' as const, weight: explicitWeightOf(1, input.hits, config, axes) });
}

/**
 * **识别期待**（纯函数）：一段文本（她那句话的原文／整理出来的摘要）⇒ 零到多条期待。
 *
 * 判据（可核）：分句里**至少命中一个 `wantWords` 词** ⇒ 算一条期待；`what` ＝该分句去掉首尾空白、截到
 * `maxWhatChars` 字；到期时刻 ＝ `at` ＋「命中的最晚时间词」的秒数（一个都没命中 ⇒ `defaultDueSeconds`）。
 * `id` ＝ `${at}-${序号}`（同一段文本、同一个 `at` 重算得同一批 id ⇒ 落库可幂等）。
 *
 * 〔R87〕`kind`／`weight`／`hits`：她自己的期待先按**明示**记（说出口了），同类累计到 `habitCount` 次
 * ⇒ 升 `implicit`（不必再说出口的惯例），之后每次再长一点分量。`history` ＝台账里同类已有次数
 * （由装载层从台账现算；纯函数不读盘）。**同一批文本内部的重复也计数**（一条一条往上加）。
 * 〔B-38〕`axes`＝八根人格轴（必填；六参数由它现算，缺轴抛并点名）。
 */
export function detectExpectations(
  text: string,
  at: number,
  config: ExpectationConfig,
  axes: ExpectationAxes,
  options: {
    readonly source?: ExpectationSource;
    readonly idPrefix?: string;
    /** 同类已有次数（`familyOf(what)` ⇒ 次数）；缺省＝空表（全新台账）。 */
    readonly history?: Readonly<Record<string, number>>;
  } = {},
): readonly ExpectationRecord[] {
  const cfg = requireExpectationConfig(config);
  const persona = requireExpectationAxes(axes);
  if (typeof text !== 'string') fail(`detectExpectations.text 须为字符串：${JSON.stringify(text)}`);
  const atMs = requireFinite(at, 'detectExpectations.at');
  const source = options.source ?? '原话';
  if (!(EXPECTATION_SOURCES as readonly string[]).includes(source)) fail(`detectExpectations.source 须取自 ${EXPECTATION_SOURCES.join('／')}：${JSON.stringify(source)}`);
  const history: Record<string, number> = { ...(options.history ?? {}) };
  const out: ExpectationRecord[] = [];
  const clauses = clausesOf(text);
  clauses.forEach((clause, index) => {
    const hit = cfg.wantWords.find((word) => clause.includes(word));
    if (hit === undefined) return;
    const what = clause.length > cfg.maxWhatChars ? clause.slice(0, cfg.maxWhatChars) : clause;
    const due = dueSecondsOf(clause, cfg);
    const family = familyOf(what);
    const hits = (history[family] ?? 0) + 1;
    history[family] = hits;
    const { kind, weight } = kindAndWeightOf({ promise: false, matchedWords: 1, hits }, cfg, persona);
    out.push(Object.freeze({
      id: `${options.idPrefix ?? String(atMs)}-${String(index + 1)}`,
      what,
      at: atMs,
      dueAt: atMs + due.seconds * 1000,
      state: 'pending' as const,
      fulfilledAt: null,
      matchedBy: null,
      source,
      kind,
      weight,
      family,
      hits,
    }));
  });
  return Object.freeze(out);
}

/**
 * 〔R87〕**识别明示承诺**（纯函数）：**他那句话**里带承诺性措辞的分句 ⇒ 零到多条 `kind:'explicit'` 期待。
 *
 * 判据：分句命中至少一个 `promiseWords` 词 ⇒ 一条明示期待；分量按命中词数（措辞越明确越重）＋同类第几次。
 * 到期时刻与 `detectExpectations` 同一口径（命中的最晚时间词；没有 ⇒ `defaultDueSeconds`）。
 * 与她的期待分开记（`family` 前缀 `承诺:`）：一件事「他说会做」与「她想让他做」是两条账，不互相顶。
 */
export function detectPromises(
  sentence: string,
  at: number,
  config: ExpectationConfig,
  axes: ExpectationAxes,
  options: { readonly idPrefix?: string; readonly history?: Readonly<Record<string, number>> } = {},
): readonly ExpectationRecord[] {
  const cfg = requireExpectationConfig(config);
  const persona = requireExpectationAxes(axes);
  if (typeof sentence !== 'string') fail(`detectPromises.sentence 须为字符串：${JSON.stringify(sentence)}`);
  const atMs = requireFinite(at, 'detectPromises.at');
  const history: Record<string, number> = { ...(options.history ?? {}) };
  const out: ExpectationRecord[] = [];
  clausesOf(sentence).forEach((clause, index) => {
    const matched = cfg.promiseWords.filter((word) => clause.includes(word));
    if (matched.length === 0) return;
    const what = clause.length > cfg.maxWhatChars ? clause.slice(0, cfg.maxWhatChars) : clause;
    const due = dueSecondsOf(clause, cfg);
    const family = `承诺:${familyOf(what)}`;
    const hits = (history[family] ?? 0) + 1;
    history[family] = hits;
    const { kind, weight } = kindAndWeightOf({ promise: true, matchedWords: matched.length, hits }, cfg, persona);
    out.push(Object.freeze({
      id: `${options.idPrefix ?? String(atMs)}-p${String(index + 1)}`,
      what,
      at: atMs,
      dueAt: atMs + due.seconds * 1000,
      state: 'pending' as const,
      fulfilledAt: null,
      matchedBy: null,
      source: '原话' as const,
      kind,
      weight,
      family,
      hits,
    }));
  });
  return Object.freeze(out);
}


/* ───────────────────────── ② 兑现判定 ───────────────────────── */

/** 字二元组集合（中文按两个字一组；去掉空白）。 */
function bigramsOf(text: string): Set<string> {
  const clean = text.replace(/\s+/gu, '');
  const out = new Set<string>();
  for (let index = 0; index + 1 < clean.length; index += 1) out.add(clean.slice(index, index + 2));
  return out;
}

/** 包含度：`what` 的二元组里有多大比例出现在 `act` 里（0..1）。 */
export function overlapOf(what: string, act: string): number {
  const want = bigramsOf(what);
  if (want.size === 0) return act.includes(what) ? 1 : 0;
  const have = bigramsOf(act);
  let hit = 0;
  for (const gram of want) if (have.has(gram)) hit += 1;
  return hit / want.size;
}

/**
 * **兑现判定**（纯函数）：一条期待 ＋ 他这一轮之后说的话 ＋ now ⇒ 新状态。
 *
 * ```
 * ① 已有定论（fulfilled／missed）⇒ 原样回（不翻旧账）
 * ② 在 [at, dueAt] 里的一句话与 what 的字二元组包含度 ≥ fulfillOverlap ⇒ fulfilled（记 fulfilledAt／matchedBy）
 * ③ now > dueAt 且没有命中 ⇒ missed
 * ④ 其余 ⇒ pending
 * ```
 * 「他做了」的判定**只在本件**：不改 `core/expectation-relapse.ts`（那是「落空 ⇒ 关系向度推动量」的另一条链）。
 */
export function judgeFulfillment(
  record: ExpectationRecord,
  acts: readonly ActLine[],
  now: number,
  config: ExpectationConfig,
  axes: ExpectationAxes,
): ExpectationRecord {
  const cfg = requireExpectationConfig(config);
  const threshold = fulfillOverlapOf(axes, cfg);
  if (!isRecord(record)) fail(`judgeFulfillment.record 须为对象：${JSON.stringify(record)}`);
  if (!Array.isArray(acts)) fail('judgeFulfillment.acts 须为数组');
  const nowMs = requireFinite(now, 'judgeFulfillment.now');
  if (record.state !== 'pending') return record;
  for (const act of acts) {
    const actAt = requireFinite(act.at, 'judgeFulfillment.acts[].at');
    if (actAt < record.at || actAt > record.dueAt) continue;
    if (overlapOf(record.what, act.text) < threshold) continue;
    return Object.freeze({ ...record, state: 'fulfilled' as const, fulfilledAt: actAt, matchedBy: act.text });
  }
  if (nowMs > record.dueAt) return Object.freeze({ ...record, state: 'missed' as const });
  return record;
}

/* ───────────────────────── ③ 渴望（两阶段） ───────────────────────── */

/** 渴望读数（三态；`missing` ⇒ 没有可算输入，**不是 0**）。 */
export interface LongingReading {
  readonly status: 'resolved' | 'missing';
  /** 渴望值（0..1）；`missing` ⇒ `null`（不按 0 顶）。 */
  readonly value: number | null;
  readonly phase: 'satisfied' | 'protest' | 'despair' | null;
  /** 最近连续兑现次数。 */
  readonly satisfiedStreak: number;
  /** 最近连续未兑现次数（顶点段与绝望段都靠它）。 */
  readonly missedStreak: number;
  /** 窗口内被满足比例；`missing` ⇒ `null`。 */
  readonly satisfiedRatio: number | null;
  /** 〔R87〕窗口内**悬着**（`pending`）的比例：没被收的期待 ＝ 渴望的另一个输入。`missing` ⇒ `null`。 */
  readonly pendingRatio: number | null;
  /** 窗口里参与计算的样本条数（〔R87〕起含悬着的）。 */
  readonly samples: number;
  /** 一句话理由（含算式各项的读数，便于手工复算）。 */
  readonly why: string;
  /** 〔B-38〕这个人手上实际生效的九参数（派生量的读数；便于逐人复算与对照）。`missing` ⇒ `null`。 */
  readonly shape: {
    readonly base: number;
    readonly gainSatisfied: number;
    readonly gainProtest: number;
    readonly lossDespair: number;
    readonly lossDespairEffective: number;
    readonly despairGain: number;
    readonly protestSpan: number;
    readonly despairSpan: number;
    readonly floor: number;
    readonly ceil: number;
    readonly satisfiedHalfWeight: number;
  } | null;
}

/** 窗口取最近 `windowSamples` 条**已有定论**的期待（按 `at` 升序）。 */
export function windowSamplesOf(records: readonly ExpectationRecord[], config: ExpectationConfig): readonly ExpectationRecord[] {
  const cfg = requireExpectationConfig(config);
  const settled = records
    .filter((record) => record.state === 'fulfilled' || record.state === 'missed')
    .slice()
    .sort((left, right) => left.at - right.at);
  return Object.freeze(settled.slice(Math.max(0, settled.length - cfg.longing.windowSamples)));
}

/**
 * 〔R87〕**渴望的窗口**：最近 `windowSamples` 条期待，**含悬着的**（`pending` 也算样本）。
 * 由来：所有者「渴望就是没被收的期待」⇒ 悬着本身就在抬渴望；只悬着时不再报 `missing`。
 */
export function longingWindowOf(records: readonly ExpectationRecord[], config: ExpectationConfig): readonly ExpectationRecord[] {
  const cfg = requireExpectationConfig(config);
  const all = records.slice().sort((left, right) => left.at - right.at);
  return Object.freeze(all.slice(Math.max(0, all.length - cfg.longing.windowSamples)));
}

const clamp = (low: number, high: number, value: number): number => Math.min(high, Math.max(low, value));

/**
 * **渴望**（纯函数）：窗口里「被满足比例」＋「悬着比例」＋ 连续未兑现次数 ⇒ 两阶段值。
 *
 * 〔R87〕形状一字未改（仍是抗议 → 绝望）；只把输入按本单 ④ 补齐：
 * `protest = min(1, max(m / protestSpan, pendingRatio))` —— 悬着的期待越多，越「还在等」（渴望 ↑），
 * 但 `m > protestSpan` 之后 `lossDespair` 照旧把曲线压下去（长期未兑现 ⇒ 渴望降，验收⑤）。
 *
 * @returns `status:'missing'` 时 `value:null`（窗口里一条期待都没有 ⇒ **无可算输入，不是 0**）。
 * @throws 入参形状不对／config 缺项 —— 抛并点名。
 */
export function longingOf(records: readonly ExpectationRecord[], config: ExpectationConfig, axes: ExpectationAxes): LongingReading {
  const cfg = requireExpectationConfig(config);
  // 〔B-38〕九参数在**函数入口算一次**（算式内一行不改）：底噪／增益／跨度／地板顶全由此人决定。
  const derived = derivedParamsOf(axes, cfg);
  const p = derived.longing;
  if (!Array.isArray(records)) fail('longingOf.records 须为数组');
  const window = longingWindowOf(records, cfg);
  if (window.length === 0) {
    return Object.freeze({
      status: 'missing' as const, value: null, phase: null, satisfiedStreak: 0, missedStreak: 0,
      satisfiedRatio: null, pendingRatio: null, samples: 0,
      why: `窗口里一条期待都没有（samples=0）⇒ 无可算输入（不按 0 顶、不拿别的维冒充）`,
      shape: null,
    });
  }
  let satisfiedStreak = 0;
  let missedStreak = 0;
  for (let index = window.length - 1; index >= 0; index -= 1) {
    const state = window[index].state;
    if (state === 'fulfilled') { if (missedStreak > 0) break; satisfiedStreak += 1; continue; }
    if (state === 'missed') { if (satisfiedStreak > 0) break; missedStreak += 1; continue; }
  }
  const satisfiedCount = window.filter((record) => record.state === 'fulfilled').length;
  const missedCount = window.filter((record) => record.state === 'missed').length;
  const pendingCount = window.filter((record) => record.state === 'pending').length;
  const settled = satisfiedCount + missedCount;
  const satisfiedRatio = settled === 0 ? 0 : satisfiedCount / settled;
  const pendingRatio = pendingCount / window.length;
  const satRamp = satisfiedStreak / (satisfiedStreak + 2);
  const satTerm = p.gainSatisfied * (p.satisfiedHalfWeight * satRamp + (1 - p.satisfiedHalfWeight) * satisfiedRatio);
  const protestArg = Math.max(missedStreak / p.protestSpan, pendingRatio);
  const protest = Math.min(1, protestArg);
  const despair = clamp(0, 1, (missedStreak - p.protestSpan) / p.despairSpan);
  // 〔B-38〕取舍 3：`lossDespair` 是**倍率语义**（`gainProtest × despairGain`，最大值可达 1.2188），
  //   在消费点钳到 [0,1] 再乘绝望段 ⇒ 「崩得比升得狠」由倍率表达，感情维的值不越界（中位人 0.75 不变）。
  const lossCoef = derived.lossDespairEffective;
  const raw = p.base + satTerm + p.gainProtest * protest - lossCoef * despair;
  const value = clamp(p.floor, p.ceil, raw);
  const phase = missedStreak > p.protestSpan
    ? 'despair' as const
    : missedStreak > 0 || pendingCount > 0 ? 'protest' as const : 'satisfied' as const;
  const why = [
    `samples=${String(window.length)}（窗口 ${String(p.windowSamples)} 条，含悬着的 ${String(pendingCount)} 条）`,
    `满足比例=${satisfiedRatio.toFixed(4)}（${String(satisfiedCount)}/${String(settled)} 条已定论）`,
    `悬着比例=${pendingRatio.toFixed(4)}（${String(pendingCount)}/${String(window.length)}）`,
    `连续兑现 s=${String(satisfiedStreak)}（satRamp=${satRamp.toFixed(4)}）`,
    `连续未兑现 m=${String(missedStreak)}（抗议输入=max(m/span, 悬着比例)=${protestArg.toFixed(4)} ⇒ 抗议=${protest.toFixed(4)}、绝望=${despair.toFixed(4)}）`,
    `派生形状（此人）=base ${p.base.toFixed(6)}／gainSat ${p.gainSatisfied.toFixed(6)}／gainPro ${p.gainProtest.toFixed(6)}／lossDes ${p.lossDespair.toFixed(6)}（消费点钳后 ${lossCoef.toFixed(6)}，倍率 ${derived.despairGain.toFixed(4)}）／protestSpan ${String(p.protestSpan)}／despairSpan ${String(p.despairSpan)}／floor ${p.floor.toFixed(6)}／ceil ${p.ceil.toFixed(6)}／half ${p.satisfiedHalfWeight.toFixed(6)}`,
    `base ${p.base.toFixed(4)} + 满足 ${satTerm.toFixed(4)} + 抗议 ${(p.gainProtest * protest).toFixed(4)} − 绝望 ${(lossCoef * despair).toFixed(4)} = ${raw.toFixed(4)}`,
    value === raw ? '未夹值' : `夹到 [${String(p.floor)}, ${String(p.ceil)}] ⇒ ${value.toFixed(4)}`,
    `阶段=${phase}`,
  ].join('；');
  const shape = Object.freeze({
    base: p.base, gainSatisfied: p.gainSatisfied, gainProtest: p.gainProtest,
    lossDespair: p.lossDespair, lossDespairEffective: lossCoef, despairGain: derived.despairGain,
    protestSpan: p.protestSpan, despairSpan: p.despairSpan, floor: p.floor, ceil: p.ceil,
    satisfiedHalfWeight: p.satisfiedHalfWeight,
  });
  return Object.freeze({
    status: 'resolved' as const, value, phase, satisfiedStreak, missedStreak, satisfiedRatio, pendingRatio,
    samples: window.length, why, shape,
  });
}

/* ───────────────────────── ④ 〔R87〕结账：期待结果 ⇒ 信任位移 ───────────────────────── */

/** 一条结账（哪条期待、什么结果、分量多少、贡献了多少信任位移）。 */
export interface TrustSettlementItem {
  readonly id: string;
  readonly what: string;
  readonly kind: ExpectationKind;
  readonly weight: number;
  readonly state: 'fulfilled' | 'missed';
  /** 这一条对信任的贡献（有符号；兑现为正、失约为负）。 */
  readonly contribution: number;
  /** 一句话依据（系数从参数件来，便于手工复算）。 */
  readonly why: string;
}

/** 一次结账的读数（`delta` 是**位移**，不是基线：基线只由升核改）。 */
export interface TrustSettlementReading {
  readonly applied: boolean;
  /** 有符号的信任位移（感情维单位）；没有新的定论 ⇒ `0` 且 `applied:false`。 */
  readonly delta: number;
  readonly items: readonly TrustSettlementItem[];
  /** 账本自留统计（兑现比例；不依赖记忆）。 */
  readonly stats: {
    readonly fulfilled: number;
    readonly missed: number;
    readonly settled: number;
    readonly pending: number;
    readonly fulfilledRatio: number | null;
  };
  readonly why: string;
}

const settledStates = (state: ExpectationState): state is 'fulfilled' | 'missed' => state === 'fulfilled' || state === 'missed';

/**
 * 〔R87〕**结账 ⇒ 信任位移**（纯函数）：比对「判之前／判之后」两份台账，只看**这一轮新定论**的记录。
 *
 * ```
 * pending → fulfilled  ⇒ delta += weight × trust.fulfillGain          （微升）
 * pending → missed     ⇒ delta -= weight × trust.missedLoss[kind]     （明示重、隐形轻）
 * 仍 pending（悬着）   ⇒ 不计（信任 Δ=0：只动渴望）
 * ```
 * **为什么这样分**：所有者「信任要看结果：哪些是被满足的，哪些是属于失约，食言的」＋
 * 「两个维度的波动被期待链影响」⇒ 信任只在**结账**时动；悬着时不动（验收③）。
 * 单次行为对信任的推动已由乙方案从 `#39 表`清空（只留「退」）⇒ 同一现象不重复计入。
 *
 * @returns `applied:false` ＝ 这一轮没有新定论（`delta:0`，不是「失约没降」）。
 */
export function trustSettlementOf(
  before: readonly ExpectationRecord[],
  after: readonly ExpectationRecord[],
  config: ExpectationConfig,
  axes: ExpectationAxes,
): TrustSettlementReading {
  const cfg = requireExpectationConfig(config);
  // 〔B-38〕三系数由此人现算（σ 读易感度、ρ 读承诺／尽责／焦虑；三道闸在派生处逐点断言）。
  const coefficients = trustParamsOf(axes, cfg);
  if (!Array.isArray(before) || !Array.isArray(after)) fail('trustSettlementOf 的 before／after 须为数组');
  const prev = new Map(before.map((record) => [record.id, record.state]));
  const items: TrustSettlementItem[] = [];
  let delta = 0;
  for (const record of after) {
    if (!settledStates(record.state)) continue;
    const was = prev.get(record.id);
    if (was === 'fulfilled' || was === 'missed') continue; // 早有定论 ⇒ 不翻旧账
    const coefficient = record.state === 'fulfilled'
      ? coefficients.fulfillGain
      : record.kind === 'implicit' ? coefficients.missedLossImplicit : coefficients.missedLossExplicit;
    const sign = record.state === 'fulfilled' ? 1 : -1;
    const contribution = sign * record.weight * coefficient;
    delta += contribution;
    items.push(Object.freeze({
      id: record.id,
      what: record.what,
      kind: record.kind,
      weight: record.weight,
      state: record.state,
      contribution,
      why: `${record.state === 'fulfilled' ? '兑现' : '失约'}（${record.kind}）× 分量 ${record.weight.toFixed(4)} × 系数 ${String(coefficient)} = ${contribution >= 0 ? '+' : ''}${contribution.toFixed(6)}`,
    }));
  }
  const fulfilled = after.filter((record) => record.state === 'fulfilled').length;
  const missed = after.filter((record) => record.state === 'missed').length;
  const pending = after.filter((record) => record.state === 'pending').length;
  const settled = fulfilled + missed;
  const stats = Object.freeze({
    fulfilled, missed, settled, pending,
    fulfilledRatio: settled === 0 ? null : fulfilled / settled,
  });
  const why = items.length === 0
    ? `这一轮没有新的定论（累计兑现 ${String(fulfilled)}／失约 ${String(missed)}／仍悬着 ${String(pending)} 条）⇒ 信任这一轮不动（Δ=0；不是「失约不降」）`
    : `新定论 ${String(items.length)} 条（兑现 ${String(items.filter((item) => item.state === 'fulfilled').length)}／失约 ${String(items.filter((item) => item.state === 'missed').length)}）⇒ 信任位移 ${delta >= 0 ? '+' : ''}${delta.toFixed(6)}；悬着的不计入（只动渴望）`;
  return Object.freeze({ applied: items.length > 0, delta: items.length === 0 ? 0 : delta, items: Object.freeze(items), stats, why });
}

