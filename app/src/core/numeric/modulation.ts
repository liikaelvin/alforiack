/**
 * core/numeric/modulation.ts —— 环境调制落点（调倾向，不调值）
 * 依据：世界系统.md §2.4 乙、§2.5；刺激与接口.md §2.1 A–E。
 *
 * 〔B-06〕**天气项整表废止**（`team/DECISIONS-xinyun.md` #54 ①②：天气不偏移她自己的情绪基线，
 * 她也不在那个天气里）⇒ §2.4 甲 的七行（`docs/origin/世界系统.md:179–185`）**一行都不再落档**：
 * 天气表里那九处数字（晴→评价、雨→衰减、雾→评价/阈值、雪/风暴/阴→表达）已从本件删除，
 * 废止前的落点原文留在 {@link ABOLISHED_WEATHER_ROWS}（**只作判定留档，没有数值通路**：
 * {@link modulationOf} 根本不读 `signal.weather`，「下雪的世界」与「晴的世界」档位逐键相同）。
 * 判据：`app/scripts/b06-modulation-judge.mjs`＋数据件 `app/data/modulation-table.json`（七行 status:'废止'）。
 *
 * 〔B-06〕**时段项（乙）保留、但幅度未载**：`DAYPART_STEPS` 的记号抄自 §2.4 乙（`:191–199`，原文只给
 * ↓↓／↓／↑／—— 记号，「一档＝多少」＝`参数清单.md` #39 幅度表）；幅度**全仓无来源**（`app/data` 里 0 条
 * `modulationAmplitude` 取值）⇒ 只产**档**，绝对幅度由调用方经 {@link ModAmplitude} 传入、**无默认值**；
 * 缺振幅的读数原文＝{@link AMPLITUDE_MISSING_READING}。未注意 ⇒ 档全零；纯函数；不 import 世界侧。
 * N＝clamp(1+round(主动性),1,3)；门槛＝clamp(0.5−0.2×唤醒,0.3,0.7)（团队构造·可调）。
 */
/** 七种天气（`世界标签库` L13：集合不许增删；运行时副本，供 {@link assertWeatherAbolished} 逐名对表）。 */
export const WEATHER_KINDS = ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'] as const;
export type WeatherKind = (typeof WEATHER_KINDS)[number];
export type DaypartKind = '凌晨' | '清晨' | '上午' | '中午' | '下午' | '傍晚' | '夜晚' | '深夜';
export const MOD_KEYS = [
  'appraisalPleasantness', 'appraisalAmbiguity', 'decayNegativeRate', 'baselineArousal', 'thresholdAmbiguity',
  'exprSentenceLength', 'exprActionDensity', 'exprSelfDisclosure', 'exprInitiative',
] as const;
export type ModKey = (typeof MOD_KEYS)[number];
/** 调制档：A 评价输入 2／C 衰减 1／B 唤醒基线 1／D 阈值 1／E 表达 4（称呼不可调）。 */
export type ModSteps = Readonly<Record<ModKey, number>>;
export type PartialSteps = Readonly<Partial<Record<ModKey, number>>>;
const ZERO_STEPS: ModSteps = {
  appraisalPleasantness: 0, appraisalAmbiguity: 0, decayNegativeRate: 0, baselineArousal: 0, thresholdAmbiguity: 0,
  exprSentenceLength: 0, exprActionDensity: 0, exprSelfDisclosure: 0, exprInitiative: 0,
};
function add(base: ModSteps, patch: PartialSteps): ModSteps {
  const out: Record<string, number> = { ...base };
  for (const key of MOD_KEYS) out[key] = base[key] + (patch[key] ?? 0);
  return out as ModSteps;
}
/** 一条**废止留档**：`was` 是废止前这张表给过的档（逐字抄，供对表用，**不是可计算数据**）。 */
export interface AbolishedWeatherRow {
  readonly weather: WeatherKind;
  /** 废止前落过的档（原文；`多云` 原本就无调制）。 */
  readonly was: string;
  /** 设计原文出处（`docs/origin/世界系统.md` §2.4 甲 行号）。 */
  readonly designAt: string;
  /** 裁定号（只有 #54：天气不碰她自己）。 */
  readonly ruling: '#54';
}
/**
 * 〔B-06〕§2.4 甲 七行的**废止留档**（`team/DECISIONS-xinyun.md` #54 ①②）。
 * 逐行原文：晴→评价输入偏移／雨→负面衰减速率／雾→评价输入＋模糊阈值／雪→动作密度＋句长／
 * 风暴→主动性／阴→自我暴露／多云→无调制。**这张表不参与任何计算**：{@link modulationOf} 不读它，
 * 只有 {@link assertWeatherAbolished} 拿它做「七个名字都判过、判定只有 #54、没夹带数值」的形状检查。
 */
export const ABOLISHED_WEATHER_ROWS: readonly AbolishedWeatherRow[] = [
  { weather: '晴', was: 'appraisalPleasantness +1（正向敏感度提升 → 评价输入偏移）', designAt: 'docs/origin/世界系统.md:179', ruling: '#54' },
  { weather: '雨', was: 'decayNegativeRate +1（负面衰减速率降低 → 改时间常数）', designAt: 'docs/origin/世界系统.md:180', ruling: '#54' },
  { weather: '雾', was: 'appraisalAmbiguity +1／thresholdAmbiguity −1（模糊信号敏感度 → 评价/阈值）', designAt: 'docs/origin/世界系统.md:181', ruling: '#54' },
  { weather: '雪', was: 'exprActionDensity −1／exprSentenceLength −1（动作密度、句长）', designAt: 'docs/origin/世界系统.md:182', ruling: '#54' },
  { weather: '风暴', was: 'exprInitiative −1（主动行为减少）', designAt: 'docs/origin/世界系统.md:183', ruling: '#54' },
  { weather: '阴', was: 'exprSelfDisclosure −1（自我暴露降低）', designAt: 'docs/origin/世界系统.md:184', ruling: '#54' },
  { weather: '多云', was: '无调制（资产原样：这一行本就是空的）', designAt: 'docs/origin/世界系统.md:185', ruling: '#54' },
];
/** 留档行允许的键（多一个键 ⇒ 抛：防有人把 `steps`／`patch` 之类的数值通路塞回天气）。 */
const WEATHER_ROW_KEYS = ['weather', 'was', 'designAt', 'ruling'] as const;
/** 〔B-06〕硬口径（`DECISIONS-xinyun.md` #54 ①②）：天气**整张表废止**，七个名字一个不许漏判。
 *  ① 七个天气名各登记一次（新增天气名 ⇒ 抛「没判过」）；② 判定只能是 `#54`；
 *  ③ 留档行不许带额外键（有人加 `steps` ⇒ 抛「数值通路」）。
 *  这是**形状检查**，不是计算：{@link modulationOf} 的档位里没有天气这一项，见 {@link ABOLISHED_WEATHER_ROWS}。
 *  形参可换（判据脚本拿它跑负控制：改坏一份副本必须抛，证明守卫是活的）。 */
export function assertWeatherAbolished(rows: readonly AbolishedWeatherRow[] = ABOLISHED_WEATHER_ROWS): void {
  const seen = rows.map((row) => row.weather);
  for (const weather of WEATHER_KINDS) {
    const hits = seen.filter((name) => name === weather).length;
    if (hits !== 1) throw new Error(`天气「${weather}」在废止留档里登记了 ${String(hits)} 次（应为 1）：新天气名必须先按 #54 判过（世界标签库 L13 集合不许增删）`);
  }
  for (const row of rows) {
    if (row.ruling !== '#54') throw new Error(`天气「${row.weather}」的判定写成 ${String(row.ruling)}：天气项只能按 DECISIONS-xinyun #54 废止`);
    const extra = Object.keys(row).filter((key) => !(WEATHER_ROW_KEYS as readonly string[]).includes(key));
    if (extra.length > 0) throw new Error(`天气「${row.weather}」的留档行多了键 ${extra.join('／')}：天气项已按 #54 整表废止 ⇒ 不许留数值通路（她不在那个天气里）`);
  }
}
/** §2.4 乙：时段→唤醒基线／句长／自我暴露；下午＝不调制。
 *
 * 〔B-06〕**保留**（时段是她的处境：她确实活在某个时段里，不是天气那种「她不在其中」）；
 * 但**幅度未载**：记号（↓↓−2／↓−1／↑+1）有，`一档＝多少`（`参数清单.md` #39）全仓无来源
 * ⇒ 只产档、不落值，读数原文 {@link AMPLITUDE_MISSING_READING}。 */
const DAYPART_STEPS: Readonly<Record<DaypartKind, PartialSteps>> = {
  凌晨: { baselineArousal: -2, exprSentenceLength: -1, exprSelfDisclosure: 1 },
  清晨: { baselineArousal: 1 }, 上午: { baselineArousal: 1 }, 中午: { baselineArousal: 1 }, 下午: {},
  傍晚: { baselineArousal: -1 }, 夜晚: { baselineArousal: -1 },
  深夜: { baselineArousal: -1, exprSentenceLength: -1, exprSelfDisclosure: 1 },
};
/** 角色断面（只取这两项；均为调用方给定的归一值）。 */
export interface PersonaSection { readonly initiative: number; readonly arousal: number; }
export interface AttentionWindow { readonly inferenceCount: number; readonly threshold: number; }
/** 断面系数（团队构造·可调；口径＝本任务硬口径 5）。 */
export const MODULATION_COEFFICIENTS = {
  attentionBase: 1, attentionSlope: 1, attentionMin: 1, attentionMax: 3,
  thresholdBase: 0.5, thresholdArousalSlope: 0.2, thresholdMin: 0.3, thresholdMax: 0.7,
} as const;
function clamp(value: number, low: number, high: number): number { return Math.min(high, Math.max(low, value)); }
function requireFinite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new Error(`${name} 必须是有限数，收到 ${String(value)}`);
}
/** N 与门槛：只由角色断面算（非世界、非情绪值）。 */
export function attentionWindowOf(section: PersonaSection): AttentionWindow {
  requireFinite(section.initiative, '主动性');
  requireFinite(section.arousal, '唤醒');
  const c = MODULATION_COEFFICIENTS;
  return {
    inferenceCount: clamp(c.attentionBase + c.attentionSlope * Math.round(section.initiative), c.attentionMin, c.attentionMax),
    threshold: clamp(c.thresholdBase - c.thresholdArousalSlope * section.arousal, c.thresholdMin, c.thresholdMax),
  };
}
export interface EnvSignal {
  /** 〔B-06〕**只作世界事实记录**（段里 `weather` 一栏照写世界给的名字）：不进档、不进落值（#54）。 */
  readonly weather: WeatherKind; readonly daypart: DaypartKind;
  /** 她是否注意到世界；false ⇒ 不调制（世界不影响她）。 */ readonly noticed: boolean;
}
export interface Modulation { readonly attention: AttentionWindow; readonly steps: ModSteps; }
/** 时段 ⇒ 调制档；**天气不参与**（〔B-06〕#54 整表废止，见 {@link ABOLISHED_WEATHER_ROWS}）。
 *  档位只随 `daypart` 变：同一时段的「下雪」与「晴」逐键相同。 */
export function modulationOf(signal: EnvSignal, section: PersonaSection): Modulation {
  assertWeatherAbolished();
  const daypart = DAYPART_STEPS[signal.daypart];
  if (!(WEATHER_KINDS as readonly string[]).includes(signal.weather)) throw new Error(`未知天气「${String(signal.weather)}」——七名集合不许增删（世界标签库 L13）`);
  if (daypart === undefined) throw new Error(`未知时段「${String(signal.daypart)}」——昼夜八段不许增删（世界系统 §6.2）`);
  const attention = attentionWindowOf(section);
  // **不读 `signal.weather`**：天气一行都不落档（#54）。谁把天气接回档位 ⇒ 判据脚本
  // `app/scripts/b06-modulation-judge.mjs` 的「七天气 × 八时段 ⇒ 档位只随时段变」当场红。
  if (!signal.noticed) return { attention, steps: { ...ZERO_STEPS } };
  return { attention, steps: add(ZERO_STEPS, daypart) };
}
/** 每一类落点的「一档＝多少」（资产未定 ⇒ 由调用方给；无默认值）。 */
export interface ModAmplitude { readonly appraisal: number; readonly negativeRate: number; readonly arousal: number; readonly ambiguityThreshold: number; readonly expression: number; }
/** 落到 A–E 的绝对量：改输入／速率／目标／门槛／表达，**不含任何情绪数值**。 */ export interface ModTargets {
  readonly appraisal: { readonly pleasantnessInput: number; readonly ambiguitySensitivity: number };
  readonly decay: { readonly negativeRateFactor: number }; readonly baseline: { readonly arousalDelta: number };
  readonly threshold: { readonly ambiguityDelta: number };
  readonly expression: { readonly sentenceLengthScale: number; readonly actionDensityDelta: number; readonly selfDisclosureDelta: number; readonly initiativeDelta: number };
}
/** 档 × 幅度 ⇒ 落点绝对量。幅度非负；负面衰减因子必须为正（不把速率调成 0/负）。 */
export function applyModulation(steps: ModSteps, amplitude: ModAmplitude): ModTargets {
  for (const [name, value] of Object.entries(amplitude)) {
    if (!Number.isFinite(value) || value < 0) throw new Error(`幅度 ${name} 必须为非负有限数，收到 ${String(value)}`);
  }
  const a = amplitude;
  const negativeRateFactor = 1 - steps.decayNegativeRate * a.negativeRate;
  if (!(negativeRateFactor > 0)) throw new Error(`负面衰减因子必须为正，收到 ${String(negativeRateFactor)}（幅度过大）`);
  return {
    appraisal: { pleasantnessInput: steps.appraisalPleasantness * a.appraisal, ambiguitySensitivity: steps.appraisalAmbiguity * a.appraisal },
    decay: { negativeRateFactor }, baseline: { arousalDelta: steps.baselineArousal * a.arousal },
    threshold: { ambiguityDelta: steps.thresholdAmbiguity * a.ambiguityThreshold },
    expression: { sentenceLengthScale: 1 + steps.exprSentenceLength * a.expression, actionDensityDelta: steps.exprActionDensity * a.expression,
      selfDisclosureDelta: steps.exprSelfDisclosure * a.expression, initiativeDelta: steps.exprInitiative * a.expression },
  };
}

/** ── 段落落盘（B2）：缓存 `modulation` 段 ─────────────────────────────────
 * 字段名照 `app/data/turn-cache-schema.json:stages[modulation]`；本件只装配、不算新数：
 * 档来自 {@link modulationOf}，落值来自 {@link applyModulation}，`landing`／`why` 由调用方按**实际落点**给。
 * null 一律带原因码（同回合 nulls 的 `modulation.<路径>` 条目）；该给而没给（missing）不写 null ⇒ 抛。
 * `applied`＝「真落值」：注意 ∧ `targets` 在场 ∧ `landing` 任一为 true（与三处落点不矛盾）。 */
/** 参数清单 #39 的「幅度表未载」：段里 `reason` 恒写这一句（未载事实，不是读数）。 */
export const AMPLITUDE_NOT_LOADED = '#39 幅度表未载';
/**
 * 〔R113〕缺振幅的**读数原文**（唯一一条字面量，产品回执照抄这一句）：幅度表未载 ⇒ 明写未载、不参与计算。
 * **它不是数值**：不许据此推 0，也不许拿它当「一档＝多少」的默认值（{@link applyModulation} 仍只收调用方给的数）。
 */
export const AMPLITUDE_MISSING_READING = '调制未载（缺振幅）';
export type ModNullCode = 'not_loaded' | 'not_applicable';
/** 一处 null 的原因码（`turn-cache-schema.json:nullEncoding.codeKeeper` 的条目形状）。 */
export interface ModNull { readonly code: ModNullCode; readonly why: string; readonly source?: string }
/** 落值位置：三处各一布尔（真落值 true／未落值 false）。 */
export interface ModulationLanding { readonly appraisal: boolean; readonly baseline: boolean; readonly expression: boolean }
/** 段输入：全部由调用方给（本件不补默认值）。`signal=null`＝未注意；`section=null` 只许与未注意同时出现。 */
export interface ModulationSegmentInput {
  readonly signal: EnvSignal | null; readonly section: PersonaSection | null;
  readonly amplitude: ModAmplitude | null; readonly targets: ModTargets | null;
  readonly landing: ModulationLanding; readonly why: string | null;
  /** 段外缺输入（s4 缺的项；空／缺＝不适用）。非空 ⇒ 抛（schema `modulation.note`：整轮按 missing 抛，不许写 null 顶）。 */
  readonly missingInputs?: readonly string[];
}
/** 缓存 `modulation` 段。`steps`＝九键档（未注意全 0）；`shift`／`rise`＝`thresholdShape` 的扁平镜像（#37／#38）。 */
export interface ModulationSegment {
  readonly noticed: boolean; readonly weather: WeatherKind | null; readonly daypart: DaypartKind | null;
  readonly steps: ModSteps; readonly amplitude: ModAmplitude | null; readonly targets: ModTargets | null;
  readonly landing: ModulationLanding; readonly shift: null; readonly rise: null;
  readonly thresholdShape: { readonly shift: null; readonly rise: null; readonly steps: null };
  readonly attention: AttentionWindow | null; readonly why: string | null; readonly reason: string | null; readonly applied: boolean;
}
/** 段＋同回合 null 条目（键＝点号路径、`modulation.` 开头；由落盘方并入顶层 `nulls`）。 */
export interface ModulationSegmentOut { readonly segment: ModulationSegment; readonly nulls: Readonly<Record<string, ModNull>> }

export function modulationSegmentOf(input: ModulationSegmentInput): ModulationSegmentOut {
  // 段外输入缺（s4 感知／世界形状／锚点）：missing 一律抛，**不合成「未注意」**（schema `modulation.note`）。
  const lacking = input.missingInputs ?? [];
  if (lacking.length > 0) throw new Error(`感知输入缺（${lacking.join('；')}）⇒ 整轮按 missing 抛（turn-cache-schema.json:modulation.note：不许写 null 顶）`);
  const signal = input.signal;
  const noticed = signal !== null && signal.noticed;
  if (signal !== null && input.section === null) throw new Error('感知断面缺（section=null）⇒ N／门槛判不了：按 missing 抛，不写 null 顶');
  // 〔R113〕负控制（**硬口径**）：缺振幅 ⇒ 不许有落值。`targets` 只有在「一档＝多少」已知时才算得出；
  // 振幅 `null` 却拿到 `targets`，那只可能是有人拿 0（或别处凑的数）顶了幅度 ⇒ 当场抛，不静默按 0 参与。
  if (input.amplitude === null && input.targets !== null) {
    throw new Error(`${AMPLITUDE_MISSING_READING}：amplitude=null 却给了 targets ⇒ 不许按 0 参与计算（零值不是「一档＝多少」的合法来源；档可以照算，落值不许）`);
  }
  const steps: ModSteps = signal === null || input.section === null ? { ...ZERO_STEPS } : modulationOf(signal, input.section).steps;
  const attention = noticed && input.section !== null ? attentionWindowOf(input.section) : null;
  const nulls: Record<string, ModNull> = {};
  const noNotice = '未注意世界 ⇒ 本轮不涉及（档全 0；false≠null）';
  if (!noticed) {
    nulls['modulation.weather'] = { code: 'not_applicable', why: noNotice };
    nulls['modulation.daypart'] = { code: 'not_applicable', why: noNotice };
    nulls['modulation.attention'] = { code: 'not_applicable', why: noNotice };
  }
  if (input.amplitude === null) nulls['modulation.amplitude'] = { code: 'not_loaded', why: AMPLITUDE_NOT_LOADED, source: '参数清单 #39' };
  if (input.targets === null) nulls['modulation.targets'] = input.amplitude === null
    ? { code: 'not_loaded', why: `${AMPLITUDE_NOT_LOADED} ⇒ 只产档、不落值`, source: '参数清单 #39' }
    : { code: 'not_applicable', why: noNotice };
  const shapeShift: ModNull = { code: 'not_loaded', why: '阈值调制形状未载（函数型入参，JSON 装不下）', source: '参数清单 #37' };
  const shapeRise: ModNull = { code: 'not_loaded', why: '回避上移未载（对象含函数，JSON 装不下）', source: '参数清单 #38' };
  nulls['modulation.thresholdShape.shift'] = shapeShift; nulls['modulation.thresholdShape.rise'] = shapeRise;
  nulls['modulation.thresholdShape.steps'] = { code: 'not_loaded', why: AMPLITUDE_NOT_LOADED, source: '参数清单 #39' };
  nulls['modulation.shift'] = shapeShift; nulls['modulation.rise'] = shapeRise;
  if (input.why === null) nulls['modulation.why'] = { code: 'not_applicable', why: '本轮无缺失原因（已落值或本不涉及「解释缺什么」）' };
  // `reason` 只在「幅度表未载」时有话；幅度已给 ⇒ null，但**必须带码**（硬口径 1）。
  const reason = input.amplitude === null ? AMPLITUDE_NOT_LOADED : null;
  if (reason === null) nulls['modulation.reason'] = { code: 'not_applicable', why: '幅度已给 ⇒ 无「幅度表未载」这一事实' };
  const anyLanded = input.landing.appraisal || input.landing.baseline || input.landing.expression;
  return { segment: {
    noticed, weather: noticed && signal !== null ? signal.weather : null, daypart: noticed && signal !== null ? signal.daypart : null,
    steps, amplitude: input.amplitude, targets: input.targets, landing: input.landing, shift: null, rise: null,
    thresholdShape: { shift: null, rise: null, steps: null }, attention, why: input.why,
    reason, applied: noticed && input.targets !== null && anyLanded,
  }, nulls };
}

/** 本轮调制**生效面**的只读读数（一处出口：`/turn` 回执、自验探针都照抄它，不各写一份口径）。 */
export interface ModulationLoadReading {
  /** 幅度表在不在。`false` ＝**未载**（不是「幅度＝0」：零幅度也能落值，未载连落值都没有）。 */
  readonly loaded: boolean;
  /** 未载时的**明写**（{@link AMPLITUDE_MISSING_READING}）；已载 ⇒ `null`（没有「未载」这一事实）。 */
  readonly reading: string | null;
  /** 本轮有没有真落值（`applied` 原样；未载 ⇒ 恒 `false`）。 */
  readonly applied: boolean;
  /** 段里的未载事实（`#39 幅度表未载`）；已载 ⇒ `null`。 */
  readonly reason: string | null;
  /** 段里的缺失原因原话（`why`；已载 ⇒ 通常 `null`）。 */
  readonly why: string | null;
}
/** `modulation` 段 ⇒ 生效面读数（纯函数；不补默认值、不算数）。 */
export function modulationLoadOf(segment: ModulationSegment): ModulationLoadReading {
  const loaded = segment.amplitude !== null;
  return {
    loaded, reading: loaded ? null : AMPLITUDE_MISSING_READING,
    applied: loaded && segment.applied, reason: segment.reason, why: segment.why,
  };
}
