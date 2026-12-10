/**
 * core/numeric/affection-impulse.ts —— **#39 感情推动幅度表**的读取与换算（R71 建表；R83 重建为 7×6）
 *
 * ## 出处与现状
 * - `参数清单.md` #39「各维冲击的幅度表」：**此前只登记名字，表没写**（`affection-impact.ts:10` 自认「档宽未载 ⇒ 不换算」）。
 * - 表在 `app/data/affection-impulse.json`（`_meta.status`＝「团队构造·待所有者确认」）：
 *   **行＝评价层七行为**（与 `../act-judge.js:ACT_IDS` 逐字同 id：露／给／要／挡／攻／退／平，主语＝他（他的行为）），
 *   **列＝感情六维**，规模 7 × 6 ＝ **42 格**；逐格 `{ value: 数字｜null, basis: 一句依据 }`
 *   （`value: null` ＝ 该维**无依据**，`basis` 写明理由；**不按 0 顶**）。
 * - 〔R84〕**这张表改由心理学定符号**（所有者裁定：「没对上说明是错的。动力学理论来源于心理学或者常识。」）：
 *   先立「预期方向表」（七行为 × 六维＝42 格，逐格符号 +／−／0／? ＋一句心理依据），再拿它对齐 R83 的表：
 *   符号对不上就改（露×亲密由负改正、退×亲密由负改正、攻×亲密由「几乎不推」改为明确强负，另 5 处同理）；
 *   幅度按心理强度档给（极强≥0.020／强≥0.010／中≥0.005／弱>0），**不再由投影算式产生**，尺度上界仍锚在
 *   最强一格（＝情绪侧锚 `攻·重.d_anger` 的 1/10，沿用 R71）；档宽＝最强一格/3（#35，只作标注与单次上限）。
 *
 * ## 〔B-40〕档宽改**派生量**：`档宽_i ＝ Q_i ÷ capSteps`（DECISIONS #75／`docs/proposal/misc.md` §一）
 * - 数据件里的 `stepWidth` 从裸常数改成 `{base, shape:{formula, derivedFrom, constructor, midpointValue, gain, pendingSwitch}, bounds}`；
 *   **代码里没有一格默认值**（缺段／缺项 ⇒ 抛并点名），系数也全在数据件；
 * - 唯一自由度＝「她自己的量程上界 ÷ 3」：人格只经 `s_i`（易感度 v × 承诺 c）**携带一次**，档宽自己**不挂**人格乘子；
 * - **中位人逐位不动**：`v = c = 0.5 ⇒ s = 1 ⇒ 档宽 ＝ base ＝ 改前的 0.010677`（`midpointValue` 装载时逐位比对）；
 * - `cap_i ＝ capSteps × 档宽_i ＝ Q_i`（随人），不再挂标称常数 0.032031；
 * - **缺轴 ⇒ 抛**（{@link requireImpulseAxes}／{@link stepWidthOf}／{@link rangeTopOf}）：不按 0.5 顶；
 *   产品路径由入口两态化（`adapters/affection-impulse-wire.ts:impulseAxesOrGap`）——缺轴只让「她的档宽」这一格不出现。
 *   生成器：`app/scripts/r84-impulse-psych.mjs`（R83 的投影生成器已归档到 `_tmp/r84/attic/`，跑它会覆盖回旧口径）。
 *
 * ## 〔R83〕**没有映射层**
 * R71 曾把七行为折成四类事件（旧命名连同映射常量／数据键**整段删除**，来龙去脉写在数据件 `_meta.lineage` 那一句里），
 * `要` 当时还被标成「不登记」⇒ 一次索取对感情是**零影响**。所有者裁定「7行为为什么还要映射一遍？」⇒ 折类那一段删干净：
 * 行为 id 就是表的行键，`impulseOfAct` **直接查表**（见 `rows[act]`），不再有中间层、不再有「不登记」的行为。
 *
 * ## 本件只做三件事（不算新式）
 * 1. **校验**：表缺行／缺格／`basis` 为空／非有限数 ⇒ **抛并点名**（缺项不补、不按 0 顶）；
 * 2. **行为 ⇒ 行**：七行必须齐、行键＝行内 `act`＝`ACT_IDS` 逐字相同（缺一行 ⇒ 抛，不折类、不猜）；
 * 3. **行 ⇒ 逐维幅度**：`value × (本轮力度系数 ÷ 代表力度系数)`，再逐维钳到 `±capSteps × 档宽`（#35：单次最多 3 档）。
 *
 * ## 纪律
 * - **表里 `value: null` 的格 ⇒ 该维这一轮不落值**（并把该格的 `basis` 写进 `skipped`）；**整张表缺 ⇒ 整条腿不启用**（调用方给 `null`，不拿 0 顶）。
 * - 算式（回归腿／漂移腿／冲击位移）一行不改：这一条腿在 `affection-impact.ts` 里是**新加的一笔染色**，可有可无。
 */
import { ACT_IDS, type ActId } from '../act-judge.js';

/** 表的行键（＝评价层七行为，逐字同 `ACT_IDS`）。 */
export const IMPULSE_ACTS = ACT_IDS;
export type ImpulseAct = ActId;

/** 感情六维（`affection-impact.ts:AFFECTION_DIMENSIONS` 的同一串；此处只为校验不引算式）。 */
const SIX_DIMS = ['aff_intimacy', 'aff_commitment', 'aff_trust', 'aff_longing', 'aff_attach_anx', 'aff_attach_avo'] as const;

/** 一格（有依据或明确无依据的格）。 */
export interface ImpulseCell {
  /** 有符号幅度（感情维单位）；`null` ＝ 该维**无依据**（见 `basis`）。 */
  readonly value: number | null;
  /** 依据一行：投影项与净推动；无依据时写「为什么没有依据」。**不许为空串**。 */
  readonly basis: string;
}

/** 一行（一个行为）的一行。 */
export interface ImpulseRow {
  /** 行为 id（＝行键；与 `ACT_IDS` 逐字相同）。 */
  readonly act: ImpulseAct;
  /** 代表力度（`act·force` 里那个 force；本行的 `value` 是按它算的）。 */
  readonly force: string;
  readonly why: string;
  /** 六维；每格都是 `{ value, basis }`（`value: null` ＝ 无依据）。 */
  readonly dims: Readonly<Record<string, ImpulseCell>>;
}

// ── 〔B-40〕档宽＝**派生量**：`档宽_i ＝ 她自己的量程上界 Q_i ÷ capSteps` ──────────────────────
// 出处：`team/DECISIONS-xinyun.md` #75（所有者「定了。」）＋ `docs/proposal/misc.md` §一（方案定稿）。
// 两段话写死在这里，因为它们就是本段的判据：
// 1. **只许这一种因人而异的方式**：`stepWidth_i = Q_i ÷ capSteps`，档宽**自己不许再挂人格乘子**（通则 #72）。
//    人格只通过 `Q_i` 携带一次——`Q_i` 的增益 `s_i` 由「易感度 v（P1）」与「承诺 c＝(承诺+1)/2」两点给出；
//    v 不许再单独乘进档宽一次（`v` 的现职是死区／察觉阈值，`spec-window-lines.md:28-33`）。
// 2. **中位人逐位不动**：`v = c = 0.5 ⇒ s = 1 ⇒ 档宽 = base`，而数据件的 `base` 就是改前的 0.010677
//    （`shape.midpointValue` 必须与 `base` 逐位相同，装载时比对）。⇒ 全仓读数在中位人身上一个位都不动。

/** 〔B-40〕量程增益 `s_i` 的形状（系数在**数据件**里，本件一格默认数都没有）。 */
export interface ImpulseGainSpec {
  /** 人读式子（与 {@link rangeGainOf} 同形）。 */
  readonly formula: string;
  /** 形状出处（哪份文档／哪条审计条目给的这个式子）。 */
  readonly source: string;
  /** 易感度那一半：`a + b·v`。 */
  readonly volatility: { readonly base: number; readonly slope: number };
  /** 承诺那一半：`a + b·c`（`c`＝`(承诺 + 1) / 2`）。 */
  readonly commitment: { readonly base: number; readonly slope: number };
  /** 中点值（`v = c = 0.5` 时的 `s`；须恰为 1 ⇒ 中位人不动）。 */
  readonly midpoint: number;
  /** `s` 在全域上的界。 */
  readonly bounds: { readonly min: number; readonly max: number };
}

/** 〔B-40〕**待裁的切换**：`Q_i` 的底数取「标称锚」还是「表内实测最大格」。 */
export interface StepWidthPendingSwitch {
  /** 切换后的 `base`。 */
  readonly to: number;
  readonly formula: string;
  readonly why: string;
  readonly status: string;
}

/** 〔B-40〕档宽段：`{base, shape, bounds}`（`base`＝中位人锚点＝改前的数）。 */
export interface ImpulseStepWidth {
  /** 中位人的 1 档（＝改前的 0.010677；逐人档宽＝`base × s_i`）。 */
  readonly base: number;
  readonly shape: {
    /** 一律「团队构造值…」（不许冒充定稿）。 */
    readonly constructor: string;
    /** 人读式子（`stepWidth_i = Q_i ÷ capSteps`）。 */
    readonly formula: string;
    /** 由哪几根轴派生。 */
    readonly derivedFrom: readonly string[];
    /** 中点值；须与 `base` **逐位**相同。 */
    readonly midpointValue: number;
    readonly gain: ImpulseGainSpec;
    /** 本单不动数、只登记「何时切到表内实测最大格」的那一条。 */
    readonly pendingSwitch?: StepWidthPendingSwitch;
  };
  /** `base × s` 在全域上的界。 */
  readonly bounds: { readonly min: number; readonly max: number };
  readonly unit: string;
}

/**
 * 〔B-40〕**档宽的两根自变量**（缺一根 ⇒ 抛并点名，不按 0.5 顶）。
 * - `volatility`：易感度＝断面 `initParams.personaAxes.P1`（＝`per_volatility`），域 [0,1]；
 * - `commitment`：承诺＝感情维 `aff_commitment`，域 [-1,1]（`c = (承诺 + 1) / 2`，与
 *   `docs/proposal/misc.md` §0 的记号一致）。
 */
export interface ImpulseAxes {
  readonly volatility: number;
  readonly commitment: number;
}

/** 数据件（`app/data/affection-impulse.json`）。 */
export interface ImpulseTable {
  /** 〔B-40〕档宽段：`{base, shape, bounds}`（不再是一个裸常数）。 */
  readonly stepWidth: ImpulseStepWidth;
  /** #35：单次冲击最多几档。 */
  readonly capSteps: number;
  /** 力度系数（轻／中／重；与 `act-weights.json:forceFactor` 同一个数，由加载侧抄进来，本件不读盘）。 */
  readonly forceFactors: Readonly<Record<string, number>>;
  /** 七行（键＝行为 id）。 */
  readonly rows: Readonly<Record<string, ImpulseRow>>;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * 〔B-40〕**校验档宽段**（`{base, shape, bounds}`）：缺段／缺项／类型不对／`midpointValue` 与 `base` 不逐位相同
 * ⇒ **抛并点名**。**代码里没有一格默认值**：档宽不再允许「数据件没写就按某个常数顶」。
 */
function validateStepWidth(raw: unknown, where: string): ImpulseStepWidth {
  if (!isRecord(raw)) {
    throw new Error(`${where}：stepWidth 段不是对象（〔B-40〕档宽改派生量 ⇒ 须写 {base, shape:{formula, derivedFrom, constructor, midpointValue, gain}, bounds}；缺段抛、不按常数顶）`);
  }
  const base = raw['base'];
  if (!isFiniteNumber(base) || base <= 0) throw new Error(`${where}：stepWidth.base 不是正有限数：${String(base)}（档宽未载 ⇒ 整条腿不启用，不按 0 顶）`);
  const shapeRaw = raw['shape'];
  if (!isRecord(shapeRaw)) throw new Error(`${where}：stepWidth.shape 缺（要写 formula／derivedFrom／constructor／midpointValue／gain；缺段抛，本件不留默认值）`);
  const constructorRaw = shapeRaw['constructor'];
  if (typeof constructorRaw !== 'string' || !constructorRaw.includes('团队构造值')) {
    throw new Error(`${where}：stepWidth.shape.constructor＝${String(constructorRaw)}，没有标「团队构造值」（构造值不许冒充定稿）`);
  }
  const formula = shapeRaw['formula'];
  if (typeof formula !== 'string' || formula === '') throw new Error(`${where}：stepWidth.shape.formula 不是非空串（算式要写在数据件里，与代码同形）`);
  const derivedFromRaw = shapeRaw['derivedFrom'];
  if (!Array.isArray(derivedFromRaw) || derivedFromRaw.length === 0 || derivedFromRaw.some((row) => typeof row !== 'string' || row === '')) {
    throw new Error(`${where}：stepWidth.shape.derivedFrom 不是非空字符串数组（要点名由哪几根人格轴派生）`);
  }
  const midpointValue = shapeRaw['midpointValue'];
  if (!isFiniteNumber(midpointValue)) throw new Error(`${where}：stepWidth.shape.midpointValue 不是有限数：${String(midpointValue)}`);
  if (midpointValue !== base) {
    throw new Error(`${where}：stepWidth.shape.midpointValue（${String(midpointValue)}）与 stepWidth.base（${String(base)}）不逐位相同（中位人须一个位都不动）`);
  }
  const gainRaw = shapeRaw['gain'];
  if (!isRecord(gainRaw)) throw new Error(`${where}：stepWidth.shape.gain 缺（量程增益 s_i 的形状：系数在数据件里，本件不留默认值）`);
  const gainFormula = gainRaw['formula'];
  const gainSource = gainRaw['source'];
  if (typeof gainFormula !== 'string' || gainFormula === '') throw new Error(`${where}：stepWidth.shape.gain.formula 不是非空串`);
  if (typeof gainSource !== 'string' || gainSource === '') throw new Error(`${where}：stepWidth.shape.gain.source 不是非空串（增益式子要有出处）`);
  const half = (key: 'volatility' | 'commitment'): { base: number; slope: number } => {
    const row = gainRaw[key];
    if (!isRecord(row)) throw new Error(`${where}：stepWidth.shape.gain.${key} 缺（两根轴逐根写 {base, slope}）`);
    const a = row['base']; const b = row['slope'];
    if (!isFiniteNumber(a)) throw new Error(`${where}：stepWidth.shape.gain.${key}.base 不是有限数：${String(a)}`);
    if (!isFiniteNumber(b)) throw new Error(`${where}：stepWidth.shape.gain.${key}.slope 不是有限数：${String(b)}`);
    return { base: a, slope: b };
  };
  const volatility = half('volatility');
  const commitment = half('commitment');
  const gainMidpoint = gainRaw['midpoint'];
  if (!isFiniteNumber(gainMidpoint)) throw new Error(`${where}：stepWidth.shape.gain.midpoint 不是有限数：${String(gainMidpoint)}`);
  const gainBoundsRaw = gainRaw['bounds'];
  if (!isRecord(gainBoundsRaw)) throw new Error(`${where}：stepWidth.shape.gain.bounds 缺（写 {min, max}）`);
  const gainMin = gainBoundsRaw['min']; const gainMax = gainBoundsRaw['max'];
  if (!isFiniteNumber(gainMin) || !isFiniteNumber(gainMax) || !(gainMin > 0) || !(gainMax > gainMin)) {
    throw new Error(`${where}：stepWidth.shape.gain.bounds 不是 0 < min < max：${String(gainMin)}／${String(gainMax)}`);
  }
  const boundsRaw = raw['bounds'];
  if (!isRecord(boundsRaw)) throw new Error(`${where}：stepWidth.bounds 缺（写 {min, max}，＝base × gain.bounds）`);
  const low = boundsRaw['min']; const high = boundsRaw['max'];
  if (!isFiniteNumber(low) || !isFiniteNumber(high)) throw new Error(`${where}：stepWidth.bounds.{min,max} 不是有限数：${String(low)}／${String(high)}`);
  const unit = raw['unit'];
  if (typeof unit !== 'string' || unit === '') throw new Error(`${where}：stepWidth.unit 不是非空串`);
  // 自洽三查：`s` 在中点＝gain.midpoint；`base×s` 的两端＝bounds 的两端。都不许「数据件自己跟自己对不上」。
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a), Math.abs(b));
  const midpointByFormula = (volatility.base + volatility.slope * 0.5) * (commitment.base + commitment.slope * 0.5);
  if (!near(midpointByFormula, gainMidpoint)) {
    throw new Error(`${where}：stepWidth.shape.gain 的系数在 v=c=0.5 处算得 ${String(midpointByFormula)}，与 gain.midpoint（${String(gainMidpoint)}）不符（中位人须恰为 1 倍）`);
  }
  if (!near(base * gainMin, low) || !near(base * gainMax, high)) {
    throw new Error(`${where}：stepWidth.bounds（${String(low)}／${String(high)}）与 base × gain.bounds（${String(base * gainMin)}／${String(base * gainMax)}）不符`);
  }
  const pending = shapeRaw['pendingSwitch'];
  let pendingSwitch: StepWidthPendingSwitch | undefined;
  if (pending !== undefined) {
    if (!isRecord(pending)) throw new Error(`${where}：stepWidth.shape.pendingSwitch 不是对象`);
    const to = pending['to']; const pFormula = pending['formula']; const pWhy = pending['why']; const pStatus = pending['status'];
    if (!isFiniteNumber(to) || to <= 0) throw new Error(`${where}：stepWidth.shape.pendingSwitch.to 不是正有限数：${String(to)}`);
    if (typeof pFormula !== 'string' || pFormula === '') throw new Error(`${where}：stepWidth.shape.pendingSwitch.formula 不是非空串`);
    if (typeof pWhy !== 'string' || pWhy === '') throw new Error(`${where}：stepWidth.shape.pendingSwitch.why 不是非空串`);
    if (typeof pStatus !== 'string' || pStatus === '') throw new Error(`${where}：stepWidth.shape.pendingSwitch.status 不是非空串`);
    pendingSwitch = { to, formula: pFormula, why: pWhy, status: pStatus };
  }
  return {
    base,
    shape: {
      constructor: constructorRaw,
      formula,
      derivedFrom: derivedFromRaw.map((row) => String(row)),
      midpointValue,
      gain: { formula: gainFormula, source: gainSource, volatility, commitment, midpoint: gainMidpoint, bounds: { min: gainMin, max: gainMax } },
      ...(pendingSwitch === undefined ? {} : { pendingSwitch }),
    },
    bounds: { min: low, max: high },
    unit,
  };
}

/**
 * 〔B-40〕**校验并读回档宽的两根自变量**（缺一根／越界 ⇒ 抛并点名；**不按 0.5 顶**）。
 * 域：易感度 `v ∈ [0,1]`（轴位）；承诺 `∈ [-1,1]`（感情维的既有值域）。
 */
export function requireImpulseAxes(raw: unknown): ImpulseAxes {
  if (!isRecord(raw)) throw new Error('[affection-impulse] 档宽的轴不是对象（要 {volatility, commitment}；缺轴抛、不按 0.5 顶）');
  const volatility = raw['volatility'];
  if (!isFiniteNumber(volatility)) throw new Error(`[affection-impulse] 档宽缺自变量 volatility（易感度 P1／per_volatility）：${String(volatility)}（缺轴抛、不按 0.5 顶）`);
  if (volatility < 0 || volatility > 1) throw new Error(`[affection-impulse] 易感度越界：${String(volatility)} ∉ [0,1]（轴位口径）`);
  const commitment = raw['commitment'];
  if (!isFiniteNumber(commitment)) throw new Error(`[affection-impulse] 档宽缺自变量 commitment（感情维 aff_commitment）：${String(commitment)}（缺轴抛、不按 0.5 顶）`);
  if (commitment < -1 || commitment > 1) throw new Error(`[affection-impulse] 承诺越界：${String(commitment)} ∉ [-1,1]（感情维值域）`);
  return { volatility, commitment };
}

/** 承诺维 ⇒ 台阶记号 `c ＝ (承诺 + 1) / 2 ∈ [0,1]`（`misc.md` §0 的记号）。 */
export function commitmentScaleOf(commitment: number): number {
  if (!isFiniteNumber(commitment) || commitment < -1 || commitment > 1) {
    throw new Error(`[affection-impulse] 承诺越界：${String(commitment)} ∉ [-1,1]（不按 0 顶）`);
  }
  return (commitment + 1) / 2;
}

/**
 * 〔B-40〕**她自己的量程增益** `s_i`（纯函数；系数全从数据件读，代码里没有一格数）。
 *
 * `s(v, c) = (gv.base + gv.slope·v) · (gc.base + gc.slope·c)`，`c ＝ (承诺 + 1) / 2`。
 * `v = c = 0.5` 时恰为 1（装载时已比对过）；两端由 `shape.gain.bounds` 给（不信手写数）。
 */
export function rangeGainOf(table: ImpulseTable, axes: ImpulseAxes): number {
  const { volatility, commitment } = requireImpulseAxes(axes);
  const g = table.stepWidth.shape.gain;
  const c = commitmentScaleOf(commitment);
  return (g.volatility.base + g.volatility.slope * volatility) * (g.commitment.base + g.commitment.slope * c);
}

/** 〔B-40〕**她的一档**：`stepWidth_i ＝ base × s_i`（＝`Q_i ÷ capSteps`；中位人 `s=1` ⇒ 逐位等于 `base`）。 */
export function stepWidthOf(table: ImpulseTable, axes: ImpulseAxes): number {
  return table.stepWidth.base * rangeGainOf(table, axes);
}

/**
 * 〔B-40〕**她一轮能推到的最大绝对值** `Q_i`（＝她的档宽 × capSteps）。
 *
 * 与 `misc.md` §一 ④ 的式子逐字同形：`Q_i = max_{行为,力度,维}|cell·forceScale·s_i|`，
 * 而表内 `max|cell·forceScale| = capSteps × base`（＝3 × 中位人档宽）⇒ `Q_i = capSteps × stepWidth_i`。
 * **不许**把它叫 `endpoint`：矩阵腿的端点 `e` 仍原样取客观表那一格（#44「一个数不改」）。
 */
export function rangeTopOf(table: ImpulseTable, axes: ImpulseAxes): number {
  return table.capSteps * stepWidthOf(table, axes);
}

/** 〔B-40〕**她的 3 档帽** `cap_i ＝ Q_i`（随人；不再挂标称常数 0.032031）。同 {@link rangeTopOf}。 */
export function capOf(table: ImpulseTable, axes: ImpulseAxes): number {
  return rangeTopOf(table, axes);
}

/**
 * **校验并读回**一张幅度表（形状不对 ⇒ 抛并点名；**不补格、不按 0 顶**）。
 * @param where 报错时点名用的来源（数据件路径）
 */
export function validateImpulseTable(raw: unknown, where = 'app/data/affection-impulse.json'): ImpulseTable {
  if (!isRecord(raw)) throw new Error(`${where}：顶层不是对象`);
  const stepWidth = validateStepWidth(raw['stepWidth'], where);
  const meta = raw['_meta'];
  const capSteps = isRecord(meta) ? meta['capSteps'] : undefined;
  if (!isFiniteNumber(capSteps) || capSteps < 1) throw new Error(`${where}：_meta.capSteps 不是 ≥1 的有限数：${String(capSteps)}（#35 的上限未载）`);
  const forceFactors = isRecord(meta) ? meta['forceFactors'] : undefined;
  if (!isRecord(forceFactors)) throw new Error(`${where}：_meta.forceFactors 缺（力度系数要与 act-weights 同源；不代拟）`);
  const factors: Record<string, number> = {};
  for (const [key, value] of Object.entries(forceFactors)) {
    if (!isFiniteNumber(value) || value <= 0) throw new Error(`${where}：_meta.forceFactors.${key} 不是正有限数：${String(value)}`);
    factors[key] = value;
  }
  const rowsRaw = raw['rows'];
  if (!isRecord(rowsRaw)) throw new Error(`${where}：缺 rows 块（R83 起表的行＝七行为；旧的 events 折类块已删）`);
  const out: Record<string, ImpulseRow> = {};
  for (const act of ACT_IDS) {
    const row = rowsRaw[act];
    if (!isRecord(row)) throw new Error(`${where}：rows.${act} 缺（七行为必须齐；缺一行就不启用这条腿，不折类、不猜）`);
    if (row['act'] !== act) throw new Error(`${where}：rows.${act}.act＝${String(row['act'])}，与行键「${act}」不同（行键必须与 act-judge 的七行为逐字相同）`);
    const force = row['force'];
    const why = row['why'];
    if (typeof force !== 'string' || factors[force] === undefined) throw new Error(`${where}：rows.${act}.force＝${String(force)} 不是 _meta.forceFactors 里的力度`);
    if (typeof why !== 'string' || why === '') throw new Error(`${where}：rows.${act}.why 不是非空串`);
    const dimsRaw = row['dims'];
    if (!isRecord(dimsRaw)) throw new Error(`${where}：rows.${act}.dims 不是对象`);
    const dims: Record<string, ImpulseCell> = {};
    for (const dim of SIX_DIMS) {
      const cell = dimsRaw[dim];
      if (!isRecord(cell)) throw new Error(`${where}：rows.${act}.dims.${dim} 缺（42 格必须齐；无依据也要写成 {value:null, basis}，不许留空、不许拿 0 顶）`);
      const value = cell['value'];
      const basis = cell['basis'];
      if (value !== null && !isFiniteNumber(value)) throw new Error(`${where}：rows.${act}.dims.${dim}.value 既不是有限数也不是 null：${String(value)}`);
      if (typeof basis !== 'string' || basis === '') throw new Error(`${where}：rows.${act}.dims.${dim}.basis 为空（每格都要写依据；无依据也要写为什么）`);
      dims[dim] = { value: value === null ? null : value, basis };
    }
    const extra = Object.keys(dimsRaw).filter((dim) => !(SIX_DIMS as readonly string[]).includes(dim));
    if (extra.length > 0) throw new Error(`${where}：rows.${act}.dims 出现六维以外的键：${extra.join('／')}`);
    out[act] = { act, force, why, dims };
  }
  const extraRows = Object.keys(rowsRaw).filter((act) => !(ACT_IDS as readonly string[]).includes(act));
  if (extraRows.length > 0) throw new Error(`${where}：rows 出现七行为以外的行：${extraRows.join('／')}（不折类、不加类）`);
  return { stepWidth, capSteps, forceFactors: factors, rows: out };
}

/** 一行行为的换算读数（逐维：幅度、档数、是否被上限钳住）。 */
export interface ImpulseReading {
  /** 本轮行为（＝表里的行键）。 */
  readonly act: ImpulseAct;
  /** 代表力度（表里这一行按它算的）与本轮力度。 */
  readonly representativeForce: string;
  readonly force: string;
  /** 力度换算：本轮力度系数 ÷ 代表力度系数。 */
  readonly forceScale: number;
  /** 逐维幅度（有符号；维单位）。表里 `value: null` 的维**不出现**（缺依据不落值）。 */
  readonly perDim: Readonly<Record<string, number>>;
  /** 逐维档数（＝|幅度| ÷ **她的**档宽；钳之前的值也留着看是否顶到上限）。 */
  readonly steps: Readonly<Record<string, number>>;
  /** 被「最多 3 档」钳住的维。 */
  readonly capped: readonly string[];
  /** 不落值的维与原因（表里 `value: null` 的那一格的 `basis`）。 */
  readonly skipped: Readonly<Record<string, string>>;
  /** 〔B-40〕她的量程增益 `s_i`；**未给轴 ⇒ `null`**。 */
  readonly rangeGain: number | null;
  /** 〔B-40〕她的一档（`base × s_i`）；**未给轴 ⇒ `null`**（不按 `base` 冒充「她已经算过了」）。 */
  readonly stepWidth: number | null;
  /** 〔B-40〕她的 3 档帽 `cap_i ＝ Q_i`；**未给轴 ⇒ `null`**。 */
  readonly rangeTop: number | null;
  /** 〔B-40〕档数／档宽的口径一句话（未给轴时点名为什么是「中位人那一档」）。 */
  readonly stepWidthWhy: string;
  readonly why: string;
}

/**
 * **一个行为 ⇒ 逐感情维的推动幅度**（纯函数，读表；不读盘）。**直接查表**：行为 id 就是行键（R83：无映射层）。
 *
 * 〔B-40〕`axes` 给了 ⇒ 档数按**她自己的档宽**算（`stepWidth_i`），读数另带 `rangeGain`／`stepWidth`／`rangeTop`（＝`cap_i`）；
 * 不给 ⇒ 档数按中位人那一档（`base`）算、三格记 `null`（缺轴抛在 {@link requireImpulseAxes}／{@link stepWidthOf} 上，
 * 本函数**不替任何人编一根轴**）。**逐维幅度 `perDim` 两种情形都逐位相同**：`s_i` 乘进表值是另一单的事
 * （`docs/proposal/misc.md` §4.2 明令不许乘在 `:165`，那会让「端点＝客观表那一格」被偷偷改写）。
 *
 * @param table 已校验的表（{@link validateImpulseTable} 的产出）
 * @param act   本轮行为（`act-judge` 的 `judged.act`；七行为之一）
 * @param force 本轮力度（`judged.force`，键须在表的 `forceFactors` 里）
 * @param axes  〔B-40〕她的两根轴（易感度／承诺）；缺 ⇒ 档三格 `null`、`stepWidthWhy` 点名，**不抛**（产品路径不许因缺轴 500）
 */
export function impulseOfAct(table: ImpulseTable, act: string, force: string, axes?: ImpulseAxes | null): ImpulseReading {
  const row = table.rows[act];
  if (row === undefined) throw new Error(`[affection-impulse] 表里没有行为「${act}」这一行（七行为必须齐；缺行不启用，不按 0 顶）`);
  const actualFactor = table.forceFactors[force];
  if (!isFiniteNumber(actualFactor)) throw new Error(`[affection-impulse] 力度「${force}」不在表的 forceFactors 里（不代拟系数）`);
  const baseFactor = table.forceFactors[row.force];
  if (!isFiniteNumber(baseFactor)) throw new Error(`[affection-impulse] 行「${act}」的代表力度「${row.force}」不在 forceFactors 里（不代拟系数）`);
  const forceScale = actualFactor / baseFactor;
  // 〔B-40〕档宽不再是常数：给了轴 ⇒ 她的档宽／她的 3 档帽（`Q_i`）；没给 ⇒ 中位人那一档（`base`）。
  const herStepWidth = axes === undefined || axes === null ? null : stepWidthOf(table, axes);
  const herRangeGain = axes === undefined || axes === null ? null : rangeGainOf(table, axes);
  const herRangeTop = axes === undefined || axes === null ? null : rangeTopOf(table, axes);
  const stepWidth = herStepWidth ?? table.stepWidth.base;
  // 钳位口径：**客观幅度空间的 3 档帽**（3 × base，改前那个 0.032031 一个位不动）。理由写在报告里：
  // `s_i` 没乘进表值（§4.2 明令），若这里改用 `cap_i`，s<1 的人会被削平（s=0.48 时 0.031293 被削到 0.015375，削 51%）
  // ——正是方案 §4.2 判为「假不冲突」的那类错误。接 `s_i` 的那一单里，本行自然等于 `cap_i`，且按 `Q_i` 的定义永远不触发。
  const cap = table.capSteps * table.stepWidth.base;
  const perDim: Record<string, number> = {};
  const steps: Record<string, number> = {};
  const capped: string[] = [];
  const skipped: Record<string, string> = {};
  for (const [dim, cell] of Object.entries(row.dims)) {
    if (cell.value === null) { skipped[dim] = cell.basis; continue; }
    const raw = cell.value * forceScale;
    const clamped = Math.abs(raw) > cap ? Math.sign(raw) * cap : raw;
    if (Math.abs(raw) > cap) capped.push(dim);
    perDim[dim] = clamped;
    steps[dim] = Math.abs(raw) / stepWidth;
  }
  const stepWidthWhy = herStepWidth === null
    ? `档宽按中位人那一档 ${String(table.stepWidth.base)}（〔B-40〕缺易感度／承诺两根轴 ⇒ 她的档宽 ${'`'}stepWidth_i ＝ Q_i ÷ capSteps${'`'} 算不出来；缺轴不按 0.5 顶、也不拿中位人冒充她）`
    : `她的档宽 ${String(herStepWidth)}＝base ${String(table.stepWidth.base)} × s ${String(Number(herRangeGain?.toFixed(6)))}（＝Q_i ${String(Number(herRangeTop?.toFixed(9)))} ÷ ${String(table.capSteps)}）`;
  return {
    act: row.act,
    representativeForce: row.force,
    force,
    forceScale,
    perDim,
    steps,
    capped,
    skipped,
    rangeGain: herRangeGain,
    stepWidth: herStepWidth,
    rangeTop: herRangeTop,
    stepWidthWhy,
    why: `行为「${row.act}」（代表力度 ${row.force}）× 力度换算 ${String(Number(forceScale.toFixed(4)))} ⇒ ${String(Object.keys(perDim).length)} 维有幅度${Object.keys(skipped).length === 0 ? '' : `；${String(Object.keys(skipped).length)} 维不落值（表里是 null）`}；上限 ${String(table.capSteps)} 档＝${String(Number(cap.toFixed(6)))}${capped.length === 0 ? '' : `（钳住 ${capped.join('／')}）`}；${stepWidthWhy}`,
  };
}
