/**
 * core/derive/snapshot-view.ts —— **断面派生视图**：由「输入＋状态」现算 53 条派生字段（B1）
 *
 * ## 口径（依据 `app/reports/d6-init-audit.md` §8／§8b，逐条照搬，**不新增任何数值**）
 * - 派生＝由别的量算出、不是输入。断面里 **53 条可丢后重算**（26 预设值＋9 静息值＋6 感情基线＋5 表达＋5 世界＋`gaps`＋`pending`）；
 *   唯一不可重算的 `character.memory.count`（输入 prose 不在断面）**不在**本视图内。
 * - 本件**不重写任何算式**：逐族调用现成出口 —— `presetOf(bits)`／`restingOf(bits)`（经 `emotionInitOfBits`）／
 *   `affectionBaseSeedOf(bits)`／`expressionBaselineFrom(...)`／`shapeOf(nature,civ)`／`worldBriefOf(...)`；
 *   `bits` 只来自 `classId`（8 轴极性逐字拼接：`app/data/preset-axis.json:axes` 实测 8 根 S1–S8；`preset-gen.ts:bitsToNorm` 反解）。
 * - 视图**只吃输入与状态**：`classId`／世界四项（nature／civ／seed／seedSource）／`at`／`turn`／情绪当前值／感情当前值
 *   （`character.memory.count` 与死档案六项是输入，但**不参与**这 53 条的现算）。
 * - 缺依据即**抛**（不默认、不以 0／0.5 冒充）：`classId` 缺失或非 10 轴极性、世界四项缺一、`at` 缺失、
 *   表达驱动源缺键 —— 全部由被调出口原样抛。
 *
 * ## 与 `cli/init-first.ts` 的关系（如实标，不写成「无影响」）
 * `gaps`／`pending` 的**文本模板**逐字复制自 `cli/init-first.ts:173/192-196`、`pendingOf`／`gapsOf`（该三处未导出、本单写域不含 `cli/**`）。
 * 两份模板必须同步：模板一改，`_tmp/b1/compare.mjs` 的 22＋4 条逐字对账会红（不在本件自证范围）。
 * `本轮 copied=` 这个读数**不在**断面输入清单里 ⇒ 按状态推出：**当前值逐项等于初值**（以条目对拍，与键序无关）
 * ＝「初始化那一次拷贝还没被后来的回合覆盖」。turn>0 且当前值已移动时该读数会变 —— 属**已知**的推读口径，见报告 §未决。
 */
import { emotionInitOfBits, EMOTION_RESTING_FIELD, AFFECTION_BASE_FIELD, affectionBaseSeedOf } from '../init/snapshot-emotion.js';
import { AFFECTION_DIM_PREFIX } from '../memory/creed-growth.js';
import { initialEmotion } from '../init/initial-emotion.js';
import { presetOf, type Pole, type PresetValue } from '../init/preset-gen.js';
import { shapeOf } from '../perception/world-shape.js';
import { worldBriefOf } from '../shared/context-brief.js';
import type { WeatherWeight } from '../shared/weather.js';
import { expressionBaselineFrom, type ExpressionBaselineDeps } from './expression-baseline.js';
// `R2`：`character.derived`（VAD 三量）也是派生 ⇒ 读侧由**情绪当前值**现算。算式／值域／权重／负载全部调现成件，
// 本件不写一行数值：权重＝`compile/derived-current.ts:CONSTRUCTED_PN_WEIGHTS`（团队构造·可调，与 s3 同一份），
// 负载＋唤醒基线＝`app/data/vad-loads.json`（经 `core/numeric/vad-loads.ts:readVadLoads`，与 s3 同一份）。
import { ambivalenceOf, arousalWithBaseline, mass, NEGATIVE_DIMENSIONS, POSITIVE_DIMENSIONS, valenceOf } from '../numeric/vad.js';
import { CONSTRUCTED_PN_WEIGHTS } from '../compile/derived-current.js';
import { readVadLoads, type VadLoads } from '../numeric/vad-loads.js';

/** 现算的**全部**输入与状态（B1 瘦身后的断面只剩这些＋两处常量 `schema`／`preset.version`）。 */
export interface SnapshotViewInputs {
  /** 输入：10 轴极性逐字拼接（`LLRRRRRLLL`）。 */
  readonly classId: string;
  /** 输入：初始化时刻（epoch 秒，时钟读数）。`world.daypart`／`section` 要它。 */
  readonly at: number | null;
  /** 状态：回合号（本视图**不用**它算任何派生；留给消费侧与记录）。 */
  readonly turn: number | null;
  /** 状态：情绪当前值（9 维）／感情当前值（6 维）。只用于 `gaps` 里的 `copied` 读数与维数。 */
  readonly character?: {
    readonly archive?: Readonly<Record<string, string>>;
    readonly emotion?: Readonly<Record<string, number>>;
    readonly affection?: Readonly<Record<string, number>>;
    readonly memory?: { readonly count?: number };
  };
  /** 输入：世界四项（两维标签＋种子＋种子来源）。 */
  readonly world: {
    readonly nature?: string;
    readonly civ?: string;
    readonly seed?: string;
    readonly seedSource?: string;
  };
  /**
   * 〔R68〕**落盘的感情基座**（断面顶层 `initParams.affectionBase`，R50 的块）。
   * 给了就用它当 `character.affectionBase`（升核／换核回写后的那一份）；不给 ⇒ 按 `classId` 现算
   * （`affectionBaseSeedOf(bits)`，旧断面／初始化当次的口径）。
   * 为什么要有这一格：底色由成长改（`R68` 只对 `ascension`／`core-swap` 放行），若视图永远按 `classId`
   * 现算，写回去的基座下一轮就被视图盖掉 ⇒ 「升核等于白算」原样复发。
   */
  readonly initParamsAffectionBase?: Readonly<Record<string, number>>;
}

/** 现算结果：**53 条派生**按断面路径分组（`character.memory.count` 与 `preset.version` 等输入/常量不在内）。 */
export interface SnapshotView {
  /** 26 条：`preset.values`（25 数值＋1 档位名 `aff_drift_band`）。 */
  readonly preset: { readonly values: Readonly<Record<string, PresetValue>> };
  readonly character: {
    /** **十维**：`character.emotionResting`（＝`emotionInitOfBits(bits)` 的静息值；R44 起＝`restingOf(bits)` 九维＋端点表第十维 `emo_relief`）。 */
    readonly emotionResting: Readonly<Record<string, number>>;
    /** 6 条：`character.affectionBase`（＝`affectionBaseOf(bits)`）。 */
    readonly affectionBase: Readonly<Record<string, number>>;
    /** 5 条：`character.expression`（五标量／档名；句长是区间，断面收不下 ⇒ 只进 `gaps`，同初始化口径）。 */
    readonly expression: Readonly<Record<string, number | string>>;
    /** 3 条：`character.derived`（VAD 三量：`valence`／`ambivalence`／`arousal`；由**情绪当前值**现算，
     *  算不出的量**不出现**（不按 0 顶）——见 `derivedOfValues`）。 */
    readonly derived: Readonly<Record<string, number>>;
  };
  readonly world: {
    /** 1 条：`world.weather`（种子＋权重 ⇒ `initialWeather`）。 */
    readonly weather: string;
    /** 1 条：`world.daypart`（`at` ⇒ `daypartOf`）。 */
    readonly daypart: string;
    /** 1 条：`world.section`（一行环境文本）。 */
    readonly section: string;
    /** 1 条：`world.description`（两维 ⇒ 组合格「它像哪」）。 */
    readonly description: string;
    /** 1 条：`world.weatherWeights`（两维 ⇒ 七项权重）。 */
    readonly weatherWeights: readonly WeatherWeight[];
  };
  /** 1 条：初始化缺项／口径说明（22 条文本）。 */
  readonly gaps: readonly string[];
  /** 1 条：待定项（4 条文本）。 */
  readonly pending: readonly string[];
}

/** 表达基线的可选注入（自测／被 main 调用时免读盘）＋ `R2` 的 VAD 负载表注入（同一下发口径）。 */
export interface SnapshotViewDeps extends ExpressionBaselineDeps {
  /** `character.derived` 现算要的负载表（`loads`＋唤醒基线）；缺省⇒读 `app/data/vad-loads.json`（与 s3 同一份）。 */
  readonly vadLoads?: VadLoads;
}

/**
 * `R2`：`character.derived`（VAD 三量）**现算**——由**情绪当前值**（状态）＋负载表＋P/N 权重算，不再落盘。
 * - 算式全部调 `numeric/vad.ts` 的现成出口（`mass`／`valenceOf`／`ambivalenceOf`／`arousalWithBaseline`），
 *   与 s3 一行不差（同一批函数、同一份数据件）；
 * - **算不出的量不写**（`undetermined` ⇒ 该键不出现，不按 0 顶、不以 0.5 冒充）；
 * - 没有情绪当前值（`character.emotion` 缺）⇒ 空块（不从静息值冒充当前值）。
 */
function derivedOfValues(emotion: Readonly<Record<string, number>> | undefined, loads: VadLoads): Record<string, number> {
  const out: Record<string, number> = {};
  if (emotion === undefined) return out;
  const positive = mass(POSITIVE_DIMENSIONS, emotion, CONSTRUCTED_PN_WEIGHTS);
  const negative = mass(NEGATIVE_DIMENSIONS, emotion, CONSTRUCTED_PN_WEIGHTS);
  if (positive.status === 'resolved' && negative.status === 'resolved') {
    out['valence'] = valenceOf(positive.value, negative.value).value;
    out['ambivalence'] = ambivalenceOf(positive.value, negative.value).value;
  }
  const arousal = arousalWithBaseline(emotion, loads.loads, loads.resting);
  if (arousal.status === 'resolved') out['arousal'] = arousal.value;
  return out;
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const dedupe = (list: readonly string[]): string[] => [...new Set(list)];

/** 条目对拍（与键序无关）：用来判「当前值是否仍等于初值」⇒ `gaps` 里的 `copied` 读数。 */
function sameEntries(a: Readonly<Record<string, number>>, b: Readonly<Record<string, number>> | undefined): boolean {
  if (b === undefined) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => b[key] === a[key]);
}

/** 断面 `character.expression` 的落盘形态（与 `cli/init-first.ts:expressionDocOf` 同一组键）。 */
const expressionDocOf = (profile: { readonly actionDensity: number; readonly metaphorTemperature: number; readonly selfDisclosure: number; readonly initiative: number; readonly addressForm: string }): Record<string, number | string> => ({
  actionDensity: profile.actionDensity, metaphorTemperature: profile.metaphorTemperature,
  selfDisclosure: profile.selfDisclosure, initiative: profile.initiative, addressForm: profile.addressForm,
});

/** 初始化那一刻**推不出**的项：只登记名字＋理由（与 `cli/init-first.ts:pendingOf` 逐字同模板）。 */
const pendingOf = (expressionPending: readonly string[], presetPending: readonly string[]): string[] => dedupe([
  ...expressionPending,
  ...presetPending.map((id) => `preset.${id}：预设待裁项（team/spec-preset-gen.md §2 末）⇒ 不给值、不以 0／0.5 冒充`),
]);

/** 与初始化同一条的固定缺项（`cli/init-first.ts:gapsOf` 逐字）＋每条待定的「待定｜」行。 */
const gapsOf = (pending: readonly string[]): string[] => [
  'character.derived：s3 三量（emo_valence／emo_ambivalence／emo_arousal）**不落断面**（s3 的算子在初始化那一刻没有评价六维输入；本件只按**静息侧**同口径值算 VAD 当作表达基线的驱动源，不冒充 s3 产出）',
  'character.appraisal：评价六维要模型看本轮输入（s5）⇒ 初始化不代拟',
  'character.state_flags：熔断闸（circuit_breaker）无初始化值依据 ⇒ 不写 false 冒充',
  'character.memory.recent：条数上限未载（沿用既有口径只写 count）',
  'gates.wall：初始化不过次元墙 ⇒ 无 verdict（不写「不拦」冒充）',
  ...pending.map((item) => `待定｜${item}`),
];

/** 世界四项：缺／非字符串 ⇒ **抛**（不猜、不默认；`shapeOf` 另按库内标签再判一次）。 */
function worldInputsOf(world: SnapshotViewInputs['world'], key: 'nature' | 'civ' | 'seed' | 'seedSource'): string {
  const value = world[key];
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`[derive/snapshot-view] 断面世界输入缺 ${key}：派生视图无从算起（不默认）`);
  return value;
}

/**
 * 〔R68〕**落盘基座的校验**：断面顶层 `initParams.affectionBase` 逐维必须是感情维（`aff_` 前缀）的有限数。
 * 坏块**不静默当「没有基座」**（那会让视图悄悄回落到 `classId` 现算，把成长写回的那一份吞掉），一律抛并点名。
 */
function assertPersistedBase(raw: Readonly<Record<string, number>>): Readonly<Record<string, number>> {
  const dims = Object.keys(raw);
  if (dims.length === 0) throw new Error('[derive/snapshot-view] initParams.affectionBase 是空块：坏块不静默当「没有基座」（不回落 classId 现算）');
  const out: Record<string, number> = {};
  for (const dim of dims) {
    if (!dim.startsWith(AFFECTION_DIM_PREFIX)) {
      throw new Error(`[derive/snapshot-view] initParams.affectionBase.${dim} 不是感情维（须 ${AFFECTION_DIM_PREFIX} 前缀；情绪维是此刻，不进基座）`);
    }
    if (!isFiniteNumber(raw[dim])) throw new Error(`[derive/snapshot-view] initParams.affectionBase.${dim} 不是有限数：${String(raw[dim])}`);
    out[dim] = raw[dim] as number;
  }
  return Object.freeze(out);
}

/**
 * **现算断面派生视图**：`classId` ＋ 世界四项 ＋ `at` ＋ 状态 ⇒ 53 条派生。
 * 纯函数（唯一可选 I/O＝VAD 唤醒基线，可经 `deps.vadRestingArousal` 注入）；同输入必得逐字同输出。
 */
export function deriveSnapshotView(inputs: SnapshotViewInputs, deps: SnapshotViewDeps = {}): SnapshotView {
  if (typeof inputs.classId !== 'string' || inputs.classId.trim() === '') {
    throw new Error('[derive/snapshot-view] 缺 classId：预设／静息／感情基线／表达都无从现算（不默认某一类）');
  }
  if (!isFiniteNumber(inputs.at)) {
    throw new Error(`[derive/snapshot-view] 缺 at（epoch 秒）：world.daypart／section 无从现算（不默认时段），收到 ${String(inputs.at)}`);
  }
  const bits = [...inputs.classId] as Pole[];
  const nature = worldInputsOf(inputs.world, 'nature'), civ = worldInputsOf(inputs.world, 'civ');
  const seed = worldInputsOf(inputs.world, 'seed');
  const preset = presetOf(bits);
  const init = emotionInitOfBits(bits);
  // 〔R68〕**基座来源**：盘上有 `initParams.affectionBase`（R50 落盘的、成长回写过的那一份）就用它；
  //   没有（旧断面／初始化当次）⇒ 仍按 `classId` 现算（同一句算式 `affectionBaseSeedOf(bits)`，不另写一份）。
  const persistedBase = inputs.initParamsAffectionBase;
  const affectionBase = persistedBase === undefined ? affectionBaseSeedOf(bits) : assertPersistedBase(persistedBase);
  // `R2`：负载表只读一次——表达基线只要唤醒基线，`character.derived` 要 `loads`＋基线，同一份文件。
  const vadLoads = deps.vadLoads ?? readVadLoads();
  const baseline = expressionBaselineFrom(preset.values, init.base, deps.vadRestingArousal === undefined ? { vadRestingArousal: vadLoads.resting } : deps);
  const derived = derivedOfValues(inputs.character?.emotion, vadLoads);
  const pending = pendingOf(baseline.pending, preset.pending);
  const shape = shapeOf(nature, civ);
  const brief = worldBriefOf({ nature: shape.nature, civ: shape.civ, seed, atEpochSeconds: inputs.at, weatherWeights: shape.weatherWeights });
  const currentEmotion = inputs.character?.emotion, currentAffection = inputs.character?.affection;
  const emotionCopied = sameEntries(init.base, currentEmotion), affectionCopied = sameEntries(affectionBase, currentAffection);
  const emotionCopiedDims = currentEmotion === undefined ? init.base : currentEmotion;
  const affectionCopiedDims = currentAffection === undefined ? affectionBase : currentAffection;
  const gaps = dedupe([
    // ① `confirmDraft` 那一版初值说明里留下的待定维（初始化只剔掉「断面由草稿确认提升写入」与「情绪初值（确认时）」两条前缀）。
    ...initialEmotion(preset.values, preset.pending).gaps,
    // ② 初始化总装的四条现行口径说明（逐字照 `cli/init-first.ts`）。
    `情绪初值（${init.version}）：character.${EMOTION_RESTING_FIELD}（静息值·来源 ${String(init.restingVersion)}·带内）${String(Object.keys(init.base).length)} 维＋character.emotion（当前值·初始化拷贝一次·本轮 copied=${String(emotionCopied)}）${String(Object.keys(emotionCopiedDims).length)} 维；待定 ${String(init.pending.length)} 维不给值`,
    `感情两份值：character.${AFFECTION_BASE_FIELD}（不变${persistedBase === undefined ? '' : `·来源＝顶层 initParams.affectionBase（成长回写过的那一份，R68）`}）${String(Object.keys(affectionBase).length)} 维＋character.affection（当前·本轮 copied=${String(affectionCopied)}）${String(Object.keys(affectionCopiedDims).length)} 维`,
    `表达基线（真算）：character.expression 由 deriveExpressionBaseline 产出 5 项（驱动源＝静息侧：情绪静息值＋VAD 量＋感情基线；w_{D,k} 未载 ⇒ 等分权重，团队构造·可调）；称呼＝${baseline.profile.addressForm}（${baseline.addressRoute.reason}）`,
    `character.expression.句长：区间 [${String(baseline.profile.sentenceLength.min)}, ${String(baseline.profile.sentenceLength.max)}] **不落断面**（§二 expression 块只收数值/档名，区间无落位；宽度未载 ⇒ 两端同值）`,
    // ③ 两份值自身的缺项说明（`copyOnce` 那条「拷贝一次」＋静息来源）。
    ...init.gaps,
    // ④ 表达基线缺项（w_{D,k}／未计入的驱动／称呼阈值／中点取界）。
    ...baseline.gaps,
    // ⑤ 固定五行＋每条待定的「待定｜」行。
    ...gapsOf(pending),
  ]);
  return {
    preset: { values: preset.values },
    character: { emotionResting: init.base, affectionBase, expression: expressionDocOf(baseline.profile), derived },
    world: { weather: brief.weather, daypart: brief.daypart, section: brief.section, description: shape.description, weatherWeights: shape.weatherWeights },
    gaps,
    pending,
  };
}
