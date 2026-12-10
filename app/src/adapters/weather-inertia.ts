/**
 * adapters/weather-inertia.ts —— **断网回退的惯性**：固定 7×7 转移矩阵（马尔可夫链）＋ 矩阵可达性恢复
 *
 * ## 所有者裁定（本件的口径来源，逐条落在这里）
 * 1. **断网回退用固定的一套马尔可夫转移矩阵**（7×7，"团队构造·保底用，不追求精确"）；
 * 2. **初始态＝最后一次真实天气**；
 * 3. **恢复判据＝矩阵可达性**（〔H76〕裁定，废掉「连续 K 次」）：抓到的现实天气从**当前链格**出发
 *    在矩阵里**正常可达**（`p(现实|当前)` 非 0 且不低于极小阈值）⇒ **同一拍直接切** `source=现实`；
 *    概率极低（低于阈值）⇒ 沿矩阵**最短路径分几步过渡**，每拍推进一跳，走到「现实已直接可达」时切回。
 *    稳态／冷启动**直落现实**（不缓冲）这条**不变**。
 *
 * ## 数值归属（**不自定数值的申报**）
 * - **{@link WEATHER_TRANSITION_MATRIX} 与 {@link RECOVERY_DIRECT_MIN_PERCENT} 在本仓与文档里都没有原文依据**
 *   （`世界系统.md` L454–460 只有**静态概率** `35/25/15/10/5/5/5`，`core/world/weather.ts:32` 同值；
 *   仓内没有转移矩阵、也没有「极低」的门槛）⇒ 二者是 **团队构造·文档未载·保底**，全仓**只此一处**
 *   （不得散写），**待所有者裁定**：所有者给出确定矩阵／阈值后原样覆盖本件两处即可，调用方零改动。
 * - 构造约束（判据会核，不是建议）：每行和恰 100、所有元素 ≥0、对角线 >0 且 ≥40（惯性）、
 *   任一行不得只有一项非零（非退化）；阈值 ∈ (0,100] 的整数。
 * - **〔H76〕恢复判据里的「连续 K 次」常数已废**（裁定原话：删掉它）：`pending.count` 改义为
 *   `pending.remaining`（还需几步），状态件版本升 `wx-inertia/2`（旧件读侧如实说「没有」，按记录重推）。
 * - 「分几步」的上限**不是自定数值**：BFS 只在七个名字上走（结构上界＝`WEATHER_NAMES.length`）；
 *   七格走遍仍无通路 ⇒ 不死锁，退回**直落现实**，读数 `reason` 写明「矩阵无通路·保底直落」。
 *
 * ## 为什么 PRNG 的域是 `'wx-markov'`（不是 `'wx'`）
 * `core/world/prng.ts:76` 的 `createPrngForStep(seed, step, domain)` 把 `(seed, step, domain)` 合成键；
 * `w₀` 用的是 `(seed, 0, 'wx')`（`core/world/weather.ts:100`）⇒ 若本件也用 `'wx'`，`step=0` 会与 `w₀`
 * **同键同值**，两条不相干的随机面被绑成一条。故本件用另一域 {@link MARKOV_PRNG_DOMAIN}。
 *
 * ## 落点（兄弟件，不是锚点的第四个字段）
 * 惯性状态落 `<cacheRoot>/wx-inertia.json`（与 `wx-reality.json` 同目录）；**不进** {@link WxRecord}
 * （H74 判据对记录做逐字比较，加键即红），也**不进**锚点三元组（`core/init/world-anchor-triple.ts:33`
 * 的 `assertAnchorShape` 对第四个键真抛）。
 *
 * ## 读／写口径
 * - 读侧**永不抛**：缺件／坏 JSON／形状不合法 ⇒ `{present:false, state:null, reason}`（如实说"没有"）；
 * - 写侧原子（`core/cache/atomic.ts:62`），失败**真抛**，由调用方接成读数的 `writeError`；
 * - 不读时钟、不用 `Math.random`、不写 `statePath`、不 import `core/modules/**`。
 */

import { readJsonFile, writeJsonAtomic } from '../core/cache/atomic.js';
import { createPrngForStep } from '../core/shared/prng.js';
import { WEATHER_NAMES, WEATHER_PERCENT_SUM, type WeatherName } from '../core/shared/weather.js';

/** 惯性状态件的版本号（写盘件自描述；读侧认不得就如实说"没有"）。〔H76〕`/1`→`/2`：`pending.count`→`pending.remaining`。 */
export const INERTIA_STATE_VERSION = 'wx-inertia/2' as const;

/** 惯性状态文件名（落在调用方给的 `cacheRoot` 下；**全仓只此一处**）。 */
export const INERTIA_STATE_FILE = 'wx-inertia.json' as const;

/** 马尔可夫链的 PRNG 域（与 `w₀` 的 `'wx'` **不同域**，理由见文件头）。 */
export const MARKOV_PRNG_DOMAIN = 'wx-markov' as const;

/**
 * **直接切回的阈值**（单位＝百分比，与矩阵同刻度）：`p(现实|当前) ≥ 此值` ⇒ **同一拍直接切**；
 * 低于此值（矩阵里最小的一档＝1）⇒ 沿矩阵**最短路径分几步过渡**。
 *
 * ★ **团队构造·文档未载·保底**：所有者只裁「概率为 0 或极低的才分几步过渡」，**没给数**；
 *   而本矩阵 **49/49 元素全部 >0**（最小 1、最大 52），「0」这一支不存在 ⇒ 退化成这个门槛。
 *   取 `2`＝把矩阵里那 5 个 1% 转移（晴→雪／晴→风暴／多云→风暴／雨→雪／雾→风暴）算「极低」。
 *   **待所有者裁定**；全仓只此一处赋值，调用方零改动。
 */
export const RECOVERY_DIRECT_MIN_PERCENT = 2;

/**
 * **7×7 天气转移矩阵**（行＝当前天气，列＝下一格天气；单位＝百分比，每行和恰 100）。
 *
 * ★ **团队构造·文档未载·保底，不追求精确**（所有者裁定原文：「断网回退用固定的一套马尔可夫转移矩阵，
 *   7×7，团队构造·保底用，不追求精确」）。构造取「自保持为主（对角线 45–52）＋邻近天气次之」
 *   —— 惯性来自对角线，不是来自任何资产数值。**不要**把它读成 `世界系统.md` 的静态概率表
 *   （那张表是 `w₀` 的权重，不是转移）。
 */
export const WEATHER_TRANSITION_MATRIX: Readonly<Record<WeatherName, Readonly<Record<WeatherName, number>>>> = {
  晴: { 晴: 50, 多云: 30, 阴: 10, 雨: 5, 雾: 3, 雪: 1, 风暴: 1 },
  多云: { 多云: 45, 晴: 20, 阴: 15, 雨: 12, 雾: 5, 雪: 2, 风暴: 1 },
  雨: { 雨: 50, 多云: 22, 阴: 12, 雾: 8, 晴: 4, 风暴: 3, 雪: 1 },
  雾: { 雾: 52, 多云: 20, 阴: 12, 晴: 6, 雨: 6, 雪: 3, 风暴: 1 },
  雪: { 雪: 48, 阴: 18, 多云: 14, 雾: 10, 晴: 6, 雨: 2, 风暴: 2 },
  风暴: { 风暴: 45, 雨: 20, 阴: 15, 多云: 10, 雾: 5, 晴: 3, 雪: 2 },
  阴: { 阴: 50, 多云: 20, 雨: 12, 雾: 8, 晴: 5, 雪: 3, 风暴: 2 },
};

/** 一个时刻的**观测态**（链的格子／现实的一抓；`weather` 是七名之一）。 */
export interface InertiaWeatherPoint {
  readonly weather: WeatherName;
  readonly observedAt: number;
}

/** 链上的一格：`step=0` ＝初始态（不推进过）；此后每个离线刷新 +1。 */
export interface InertiaChain {
  readonly weather: WeatherName;
  readonly step: number;
}

/** 分步过渡的一拍：**要走到哪一种**现实天气、**还需几步**（`remaining≥1`）。 */
export interface InertiaPending {
  readonly weather: WeatherName;
  readonly remaining: number;
}

/** 惯性状态（落 `wx-inertia.json`；**不是** `WxRecord`，也不进锚点三元组）。 */
export interface InertiaState {
  readonly version: string;
  /** 上一拍**对外生效**的模式：`现实`＝抓得到；`推算`＝走链。 */
  readonly mode: '现实' | '推算';
  /** 最后一次**真实**天气（链的起点；没有就是 `null`，不猜）。 */
  readonly lastReal: InertiaWeatherPoint | null;
  /** 当前链格；`null` ＝还没有链（稳态／从未断网）。 */
  readonly chain: InertiaChain | null;
  /** 分步过渡进度；`null` ＝没有在过渡。 */
  readonly pending: InertiaPending | null;
}

/** 读侧结论：**有没有读到一份合法状态**（`present:false` 时 `reason` 必须可读）。 */
export interface InertiaStateRead {
  readonly present: boolean;
  readonly state: InertiaState | null;
  readonly path: string;
  readonly reason: string | null;
}

/** 状态件路径（`cacheRoot` 原样拼接；不在这里定默认根）。 */
export function inertiaStatePath(cacheRoot: string): string {
  return `${cacheRoot}/${INERTIA_STATE_FILE}`;
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isWeatherName(value: unknown): value is WeatherName {
  return typeof value === 'string' && (WEATHER_NAMES as readonly string[]).includes(value);
}

/**
 * **矩阵自检**（判据与首用时都跑）：7×7、行和恰 100、元素 ≥0、对角线 >0 且 ≥40、无退化行、
 * 键集合与 `WEATHER_NAMES` 逐字一致。不合法**真抛**（不兜底）。
 */
export function assertMatrixShape(): void {
  const rows = Object.keys(WEATHER_TRANSITION_MATRIX);
  const canon = WEATHER_NAMES.join('|');
  if (rows.length !== WEATHER_NAMES.length) {
    throw new Error(`转移矩阵必须是 ${String(WEATHER_NAMES.length)}×${String(WEATHER_NAMES.length)}，收到 ${String(rows.length)} 行`);
  }
  if (rows.join('|') !== canon) {
    throw new Error(`转移矩阵的行名/顺序必须逐字为 ${canon}，收到 ${rows.join('|')}`);
  }
  for (const from of WEATHER_NAMES) {
    const row = WEATHER_TRANSITION_MATRIX[from];
    const cols = Object.keys(row);
    if (cols.length !== WEATHER_NAMES.length || WEATHER_NAMES.some((name) => !cols.includes(name))) {
      throw new Error(`转移矩阵第「${from}」行的列集合必须逐字为 ${canon}，收到 ${cols.join('|')}`);
    }
    let sum = 0;
    let nonZero = 0;
    for (const to of WEATHER_NAMES) {
      const weight = row[to];
      if (typeof weight !== 'number' || !Number.isFinite(weight) || weight < 0) {
        throw new Error(`转移矩阵「${from}→${to}」不是非负有限数：${String(weight)}`);
      }
      sum += weight;
      if (weight > 0) nonZero += 1;
    }
    if (sum !== WEATHER_PERCENT_SUM) {
      throw new Error(`转移矩阵第「${from}」行和必须是 ${String(WEATHER_PERCENT_SUM)}，收到 ${String(sum)}`);
    }
    const diag = row[from];
    if (!(diag > 0) || diag < 40) {
      throw new Error(`转移矩阵对角线「${from}→${from}」必须 ≥40（惯性），收到 ${String(diag)}`);
    }
    if (nonZero < 2) {
      throw new Error(`转移矩阵第「${from}」行只有一项非零（退化）`);
    }
  }
  if (!Number.isInteger(RECOVERY_DIRECT_MIN_PERCENT)
    || RECOVERY_DIRECT_MIN_PERCENT <= 0
    || RECOVERY_DIRECT_MIN_PERCENT > WEATHER_PERCENT_SUM) {
    throw new Error(`直接切回阈值必须是 (0,${String(WEATHER_PERCENT_SUM)}] 内的整数（团队构造约束），收到 ${String(RECOVERY_DIRECT_MIN_PERCENT)}`);
  }
}

/** 一次自检的记忆位（首用时核一次；矩阵是编译期常量，不需要每拍都扫 49 格）。 */
let shapeChecked = false;

function ensureShape(): void {
  if (shapeChecked) return;
  assertMatrixShape();
  shapeChecked = true;
}

/** `p(现实|当前)` 的**百分比刻度**读数（与矩阵同刻度；名字不在七名内**真抛**）。 */
export function transitionPercentOf(from: WeatherName, to: WeatherName): number {
  const row = WEATHER_TRANSITION_MATRIX[from];
  if (row === undefined) throw new Error(`当前天气不在七名之内：${String(from)}`);
  const weight = row[to];
  if (weight === undefined) throw new Error(`下一格天气不在七名之内：${String(to)}`);
  return weight;
}

/** **直接可达**：`p(现实|当前)` 非 0 且不低于 {@link RECOVERY_DIRECT_MIN_PERCENT}。 */
export function isDirectReachable(from: WeatherName, to: WeatherName): boolean {
  ensureShape();
  return transitionPercentOf(from, to) >= RECOVERY_DIRECT_MIN_PERCENT;
}

/** 一步过渡的计划：`steps`＝最少几跳走到现实；`hop`＝**这一拍**要落的格子；`direct`＝1 跳直达。 */
export interface RecoveryPlan {
  readonly steps: number;
  readonly hop: WeatherName | null;
  readonly direct: boolean;
}

/**
 * **分步过渡计划**（纯函数，只读矩阵）：
 * - `from===to` ⇒ `{steps:1, hop:to, direct:true}`（自环必 ≥40，直接切）；
 * - 直接可达 ⇒ `{steps:1, hop:to, direct:true}`；
 * - 否则**BFS** 在「直接可达」边上找最短路径 ⇒ `{steps:L, hop:<第一跳>, direct:false}`；
 * - 走遍七个名字仍无通路 ⇒ `null`（调用方不死锁，退回直落现实）。
 */
export function recoveryPlanOf(from: WeatherName, to: WeatherName): RecoveryPlan | null {
  ensureShape();
  transitionPercentOf(from, to); // 名字校验（不在七名内真抛）
  if (from === to) return { steps: 1, hop: to, direct: true };
  if (isDirectReachable(from, to)) return { steps: 1, hop: to, direct: true };
  // BFS：节点＝七名，边＝直接可达；只在结构上界（七格）内走，不引入新的「最大步数」常量
  const firstHop = new Map<WeatherName, WeatherName>();
  const seen = new Set<WeatherName>([from]);
  let frontier: WeatherName[] = [from];
  for (let depth = 1; depth < WEATHER_NAMES.length; depth += 1) {
    const next: WeatherName[] = [];
    for (const node of frontier) {
      for (const candidate of WEATHER_NAMES) {
        if (seen.has(candidate)) continue;
        if (!isDirectReachable(node, candidate)) continue;
        firstHop.set(candidate, firstHop.get(node) ?? candidate);
        if (candidate === to) {
          return { steps: depth, hop: firstHop.get(candidate) ?? candidate, direct: false };
        }
        seen.add(candidate);
        next.push(candidate);
      }
    }
    frontier = next;
  }
  return null;
}

/**
 * **选点**：给出当前天气与一个 `uniform ∈ [0,1)`，按当前行的累计权重取下一格。
 * 与 {@link uniformForStep} **分开**（判据要能用两条代码路径独立复算，避免同义反复）。
 * `uniform` 越界（∉[0,1)，含 `NaN`／非有限数）**真抛**；`current` 不在七名内**真抛**。
 */
export function pickNextWeather(current: WeatherName, uniform: number): WeatherName {
  ensureShape();
  if (typeof uniform !== 'number' || !Number.isFinite(uniform) || uniform < 0 || uniform >= 1) {
    throw new Error(`uniform 必须在 [0,1) 内，收到 ${String(uniform)}`);
  }
  const row = WEATHER_TRANSITION_MATRIX[current];
  if (row === undefined) throw new Error(`当前天气不在七名之内：${String(current)}`);
  let threshold = uniform * WEATHER_PERCENT_SUM;
  for (const name of WEATHER_NAMES) {
    threshold -= row[name];
    if (threshold < 0) return name;
  }
  return WEATHER_NAMES[WEATHER_NAMES.length - 1];
}

/** **取数**：`(seed, step)` 决定这一格用哪个 `uniform`（确定性；不读时钟、不用 `Math.random`）。 */
export function uniformForStep(seed: string, step: number): number {
  return createPrngForStep(seed, step, MARKOV_PRNG_DOMAIN).nextFloat();
}

/**
 * **初始态**：以最后一次真实天气为链起点（所有者裁定）。
 * - `lastReal` 有 ⇒ `mode='现实'`、`chain=null`（还没进推算）；
 * - 没有 `lastReal` 但有种子天气 ⇒ 把它记为**初始态**（`chain={weather, step:0}`），
 *   由 {@link applyOffline} 的「首格不推进」口径把它当第一格读数；
 * - 两者都没有 ⇒ `chain=null`（读数如实 `weather:null`，**不猜**）。
 */
export function initialStateOf(lastReal: InertiaWeatherPoint | null, seedWeather: WeatherName | null): InertiaState {
  if (lastReal !== null) {
    return { version: INERTIA_STATE_VERSION, mode: '现实', lastReal, chain: null, pending: null };
  }
  const anchor = seedWeather === null ? null : { weather: seedWeather, step: 0 };
  return { version: INERTIA_STATE_VERSION, mode: '现实', lastReal: null, chain: anchor, pending: null };
}

/**
 * **离线推进一格**（口径 A）。
 * - 刚进入推算（`mode!=='推算'` 或 `chain===null`）⇒ **不推进**：初始态本身当第一格读数（`step=0`）；
 *   初始态＝`lastReal.weather`，没有就用 `chain.weather`（＝种子天气）作初始态；都没有 ⇒ `chain=null`；
 * - 已在推算 ⇒ 推进 1 步：`uniform=uniformForStep(seed, step+1)`、`pickNextWeather(chain.weather, …)`。
 *
 * 进入推算时会清掉 `pending`（分步过渡只在「推算→现实」这一次跃迁上有意义）。
 */
export function applyOffline(state: InertiaState, seed: string): InertiaState {
  ensureShape();
  const entering = state.mode !== '推算' || state.chain === null;
  if (entering) {
    const anchor = state.lastReal?.weather ?? state.chain?.weather ?? null;
    if (anchor === null) {
      return { ...state, version: INERTIA_STATE_VERSION, mode: '推算', chain: null, pending: null };
    }
    return { ...state, version: INERTIA_STATE_VERSION, mode: '推算', chain: { weather: anchor, step: 0 }, pending: null };
  }
  const step = state.chain.step + 1;
  const weather = pickNextWeather(state.chain.weather, uniformForStep(seed, step));
  return { ...state, version: INERTIA_STATE_VERSION, mode: '推算', chain: { weather, step }, pending: null };
}

/** 一次吸收的结论：新状态、是否切回现实、分步计划、是否走了「无通路保底」。 */
export interface InertiaAbsorbResult {
  readonly state: InertiaState;
  readonly recovered: boolean;
  /** 分步过渡的进度（`recovered:false` 时非空）；直接切／落地时为 `null`。 */
  readonly plan: RecoveryPlan | null;
  /** 矩阵从当前格走不到现实（七格全试过）⇒ 保底直落现实，读数要写明。 */
  readonly fallback: boolean;
}

/**
 * **吸收一次真抓**（口径 B，矩阵可达性）。
 * - 不在推算态（冷启动／稳态）⇒ **直接落地现实**（`recovered:true`；冷启动不许过渡——这条〔H76〕保留）；
 * - 在推算态 ⇒ 从**当前链格**读矩阵：
 *   `p(现实|当前) ≥ RECOVERY_DIRECT_MIN_PERCENT`（含同格自环）⇒ **同一拍直接切**
 *   （`recovered:true`、`mode='现实'`、`lastReal` 更新、`chain=null`、`pending=null`）；
 *   概率极低 ⇒ 取 **BFS 最短路径的第一跳**落链（`chain={hop, step+1}`、`pending={weather, remaining:steps-1}`），
 *   读数继续给链上天气、`recovered:false`；下一拍照样重算（现实天气变了就按新型位重算，不误切、不死锁）；
 *   `recoveryPlanOf` 为 `null`（无通路）⇒ `fallback:true` ＋ 直落现实。
 */
export function absorbRealFetch(state: InertiaState, real: InertiaWeatherPoint): InertiaAbsorbResult {
  ensureShape();
  const land = (fallback: boolean): InertiaAbsorbResult => ({
    state: { version: INERTIA_STATE_VERSION, mode: '现实', lastReal: real, chain: null, pending: null },
    recovered: true,
    plan: null,
    fallback,
  });
  if (state.mode !== '推算') return land(false);
  const current = state.chain?.weather ?? state.lastReal?.weather ?? null;
  if (current === null) return land(false); // 没有可走的起点：如实直落，不猜
  const plan = recoveryPlanOf(current, real.weather);
  if (plan === null) return land(true);
  if (plan.direct) return land(false);
  const hop = plan.hop ?? real.weather;
  return {
    state: {
      version: INERTIA_STATE_VERSION,
      mode: '推算',
      lastReal: state.lastReal,
      chain: { weather: hop, step: (state.chain?.step ?? 0) + 1 },
      pending: { weather: real.weather, remaining: plan.steps - 1 },
    },
    recovered: false,
    plan,
    fallback: false,
  };
}

/** 分步过渡的可读文案（`null` ＝不在过渡）；与读数里的 `recovery` **同源**。 */
export function convergenceNoteOf(state: InertiaState): string | null {
  if (state.mode !== '推算' || state.pending === null) return null;
  return `分步过渡：还需 ${String(state.pending.remaining)} 步切回现实（目标=${state.pending.weather}）`;
}

/** 校验一份状态（读盘侧用；不合法**真抛**，由读侧翻成 `present:false` ＋原因）。 */
export function assertInertiaState(value: unknown): InertiaState {
  if (!isRecord(value)) throw new Error('惯性状态不是 JSON 对象');
  if (value['version'] !== INERTIA_STATE_VERSION) {
    throw new Error(`版本不是 ${INERTIA_STATE_VERSION}：${String(value['version'])}`);
  }
  const mode = value['mode'];
  if (mode !== '现实' && mode !== '推算') throw new Error(`mode 必须是 现实／推算，收到 ${String(mode)}`);
  const point = (raw: unknown, label: string): InertiaWeatherPoint | null => {
    if (raw === null) return null;
    if (!isRecord(raw)) throw new Error(`${label} 既不是 null 也不是对象`);
    if (!isWeatherName(raw['weather'])) throw new Error(`${label}.weather 不在七名之内：${String(raw['weather'])}`);
    const observedAt = raw['observedAt'];
    if (typeof observedAt !== 'number' || !Number.isInteger(observedAt)) {
      throw new Error(`${label}.observedAt 不是整数秒：${String(observedAt)}`);
    }
    return { weather: raw['weather'], observedAt };
  };
  const chainRaw = value['chain'];
  let chain: InertiaChain | null = null;
  if (chainRaw !== null) {
    if (!isRecord(chainRaw)) throw new Error('chain 既不是 null 也不是对象');
    if (!isWeatherName(chainRaw['weather'])) throw new Error(`chain.weather 不在七名之内：${String(chainRaw['weather'])}`);
    const step = chainRaw['step'];
    if (typeof step !== 'number' || !Number.isInteger(step) || step < 0) {
      throw new Error(`chain.step 必须是 ≥0 的整数：${String(step)}`);
    }
    chain = { weather: chainRaw['weather'], step };
  }
  const pendingRaw = value['pending'];
  let pending: InertiaPending | null = null;
  if (pendingRaw !== null) {
    if (!isRecord(pendingRaw)) throw new Error('pending 既不是 null 也不是对象');
    if (!isWeatherName(pendingRaw['weather'])) throw new Error(`pending.weather 不在七名之内：${String(pendingRaw['weather'])}`);
    const remaining = pendingRaw['remaining'];
    if (typeof remaining !== 'number' || !Number.isInteger(remaining) || remaining < 1) {
      throw new Error(`pending.remaining 必须是 ≥1 的整数：${String(remaining)}`);
    }
    pending = { weather: pendingRaw['weather'], remaining };
  }
  return { version: INERTIA_STATE_VERSION, mode, lastReal: point(value['lastReal'], 'lastReal'), chain, pending };
}

/** 读回一份状态。**永不抛**：缺件 ⇒「还没有」；坏件 ⇒「有文件但不是一份合法状态」＋原因。 */
export function readInertiaState(cacheRoot: string): InertiaStateRead {
  const path = inertiaStatePath(cacheRoot);
  let raw: unknown;
  try {
    raw = readJsonFile(path);
  } catch (error) {
    return { present: false, state: null, path, reason: `不是合法 JSON：${describe(error)}` };
  }
  if (raw === null) return { present: false, state: null, path, reason: '惯性状态文件还不存在（还没断过网）' };
  try {
    return { present: true, state: assertInertiaState(raw), path, reason: null };
  } catch (error) {
    return { present: false, state: null, path, reason: `形状不合法：${describe(error)}` };
  }
}

/** 写一份状态（原子写；回读逐字校验由 `writeJsonAtomic` 做）。写侧失败**真抛**。 */
export function writeInertiaState(cacheRoot: string, state: InertiaState): { readonly path: string; readonly chars: number; readonly verified: boolean } {
  ensureShape();
  return writeJsonAtomic(inertiaStatePath(cacheRoot), state);
}
