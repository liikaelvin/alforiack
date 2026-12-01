/**
 * core/init/runtime-params.ts —— **初始化产出与注入**（H253·单 3；〔H259〕跟随四层拆分）：
 * 档案 → 全 **43 项**（`parameters.json` 现表；项数按数据件现算，不写死）→ 组装 `deps` 两格
 *
 * 生命周期纪律（简报逐字）：「初始化在 main 之前；main 不读文件、不做初始化的事」。
 * ⇒ 读盘只在本件（一次性装载，照 `core/init/act-data.ts:loadActData` 的既有先例）；
 *   `core/pipeline.ts` 与入口只收**装载好的产物**，不自己读文件、不内置默认值。
 *
 * ## 分工（三件，逐件可单跑）
 * 1. `loadInitParams(rootDir)` —— 装载数据件：`app/data/parameters.json`（全表清单／区间／枚举值）
 *    ＋ `app/data/preset-axis.json`（`personalityAxes` 五根 P 轴〔H259〕＋ `expressionAxes` 四根 E 轴）。**只读、不造数**。
 * 2. `compileProfile(data, 档案)` —— **`compile` 产出全表逐项**：每项一个 `CompiledItem`
 *    （`value` 有值或 `null`＋`why`）。有值的四个来源逐项标注：
 *    - `preset-axis`：既有生成器 `preset-gen:presetOf(bits)` 的 25 项（本件**不重写**其算式）；
 *    - `personality-axis`：P1–P5 五根性格轴 ⇒ 5 项 `per_*`（`t` 只取端点 0／1，值＝区间端点）；
 *    - `expression-axis`：〔H259〕E1–E4 四根表达轴 ⇒ 4 项 `exp_*`（同上取法；只装不消费）；
 *    - `world-enum`：世界两维 `env_nature`／`env_civ` ⇒ 用户在档案里**选的枚举串**（无出厂默认值）。
 *    **没有产出依据的项一律 `value:null` 并登记 `why`**（不按 0／0.5 冒充、不编数）。
 * 3. `runtimeParamsOf(data, compiled)` —— 组装 `deps.personaParams`（5 项 `per_*`；〔H259〕另出 `expressionParams` 4 项
 *    `exp_*`，只装不消费）与 `deps.dynamicsParams`（`persona` ＋ `axes`（＝P1–P5 轴位，本件称 `personaAxes`）＋ `resting`），
 *    并产出 **该角色的静息值（含人格端点修正）** 与 **感情基础值（同一式插值）** —— 见 H254 一段。
 *
 * ## H254／H256：静息／感情基础 = 基座 ＋ **人格端点表**（逐格独立系数）
 * 口径逐字照 run 简报／所有者裁定（「先把轴拉到极限…极端值对应极端值，中间值自然就可以算。用数学去完成。」）：
 * **H256 起**每格是**逐格独立系数** `a ∈ [−1,1]`（外加一句 `basis`），式子是
 * `rest_dim = base_dim · (1 + Σ_axis a[dim][axis] · (2·t_axis − 1))`，端点 `low = base·(1−a)`／`high = base·(1+a)`
 * 由公式导出（H254 的 v1 是「固定半跨的一对绝对端点」，同一根轴对不同维幅度被迫相同、且留了 null —— 已退役）。
 * 两张表在 `app/data/resting-persona.json`（P1–P5 × 10 情绪维）与 `app/data/affection-persona.json`（P1–P5 × 6 感情维）；
 * 算式只在 `core/init/persona-endpoints.ts` 一处，本件只**给 `t`（与 `restingOf` 同一把尺）＋传基座**。
 * 基座仍由既有两处产出给（`restingOf`／`affectionBaseOf`）：本件**不重写任何算式、不另存任何数值**。
 * 〔H259〕**P2（情绪回落）在两张表里整列 `a=0`**：它是 λ（时间常数），不是底色／基础值。
 *
 * ## 区间来源（为什么这里直接读 `parameters.json`，而不是 `PARAM_RANGE_BANDS`）
 * `PARAM_RANGE_BANDS` 是 `parameters.json` 的**编译侧同源件**，但只载 25 项（#17 `emo_relief` 与 #32–#38 七项
 * `per_*` 不在其中）。本单**不动** `core/compile/param-ranges.ts`——它的 `PARAM_RANGE_BANDS` 行号被
 * `adapters/ui-api.ts` 的 `LANDS_ON` 用**行号**钉住（`param-ranges.ts:52`，`check-local-service` ④ 逐行核），
 * 且改桶会让「26 项区间／3 项缺口／2 项枚举」的既有口径失真。
 * ⇒ 本件对**这 8 项**的区间直接取数据件该行 `range`（`parameters.json` 是唯一事实源，RULES §0.1）；
 *   既有 25 项仍由 `preset-gen:presetOf` 走 `PARAM_RANGE_BANDS`，**两条腿的区间数值同源**（都是 `parameters.json`）。
 *
 * ## 本件**不做**什么（如实登记）
 * - 不给任何权重（〔H254〕两张矩阵的 `pendingColumns` 与那 9 个空列**已删**：性格七项改由人格端点表（逐格系数）处理，
 *   世界两维是枚举、本就不进矩阵；矩阵列恢复为与 `parameters.json` 真正参与项对齐的 29 列）；
 * - 不定义世界枚举的裁判口径（枚举串逐字取 `parameters.json` 该行 `values`）；
 * - 不改 `emotion10.ts` 十维定义、不改 `preset-gen` 的既有算式与断言；
 * - 不把「档案里的 P 轴极性」写进任何持久化件（断面 schema 无该字段 ⇒ 属未决，见报告）。
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ENDPOINT_EPS, affectionBaseOf, presetOf, restingOf, type Pole, type PresetValue } from './preset-gen.js';
import { AFFECTION_PERSONA, RESTING_PERSONA, applyPersonaEndpoints, personaTableGaps } from './persona-endpoints.js';
import type { DynamicsParamsInput } from '../numeric/emotion-dynamics.js';

/** 本件版本（初始化产出与注入的产出口径标识）。 */
export const INIT_PARAMS_VERSION = 'runtime-params/v2';
/** 性格参数前缀（`per_*`：H259 起 P1–P5 五项；与 `parameters.json` 的「性格参数」组逐字一致）。 */
export const PERSONA_PREFIX = 'per_';
/** 〔H259〕表达参数前缀（`exp_*`：E1–E4 四项；只决定「显示多少」，不进 `personaParams`／动力学）。 */
export const EXPRESSION_PREFIX = 'exp_';

/** `app/data/parameters.json` 一行（本件只取用得到的字段；其余原样忽略、不复制）。 */
export interface InitParamRow {
  readonly index: number;
  readonly id: string;
  /** `null` ⇒ 该行无标定区间（`aff_drift_band`／`appr_asem_weight`／`appr_bias`／世界两维）。 */
  readonly range: readonly [number, number] | null;
  /** 枚举行的取值逐字（现只有世界两维）。 */
  readonly values?: readonly string[];
  readonly kind?: string;
}

/** 一根性格轴（`preset-axis.json:personalityAxes[]` 的本件取用面）。〔H259〕`expressionAxes[]`（E1–E4）同形，
 *  用同一套装载口（`axisRowsOf`）——表达层的轴位同样由**档案里的极性**给端点值，只是不进 act／动力学。 */
export interface PersonalityAxisRow {
  readonly id: string;
  readonly paramId: string;
  readonly poles: { readonly left: { readonly endpoint: 'min' | 'max' }; readonly right: { readonly endpoint: 'min' | 'max' } };
}
/** 表达层的一根轴（形状与 `PersonalityAxisRow` 逐字相同；分开命名只为读数时能分栏）。 */
export type ExpressionAxisRow = PersonalityAxisRow;

/** **初始化装载产物**（一次性读盘的结果）。 */
export interface InitParamsData {
  readonly root: string;
  /** `parameters.json` 全表，顺序＝`index` 1..N（逐位同名同序，与两张矩阵的 `columns` 同口径）。 */
  readonly rows: readonly InitParamRow[];
  /** P1–P5 性格轴（H259 起 5 根），顺序＝数据件顺序。 */
  readonly personalityAxes: readonly PersonalityAxisRow[];
  /** 〔H259〕E1–E4 表达轴，顺序＝数据件顺序（只决定「显示多少」；不进 act／动力学）。 */
  readonly expressionAxes: readonly ExpressionAxisRow[];
  /** `preset-axis.pending`（待裁名，原样带出；本件不据此造值也不删名）。 */
  readonly presetPending: readonly string[];
}

/** **档案**（本件入参）：十轴极性 ＋ 性格轴极性 ＋ 〔H259〕表达轴极性 ＋ 世界两维选择。
 *  ⚠️ 现仓内**没有**载 P 轴极性的持久化档案 schema（断面 `preset` 只有 `classId`）⇒ 本形状是**本单定义的入参契约**，
 *  由初始化侧给定；缺项一律登记待定、不按 0.5 顶。 */
export interface ProfileInput {
  /** 关系／底色轴极性（S1–S8；`preset-gen:presetOf(bits)` 的既有入参形态，如 `'LRLLRRLR'`）。 */
  readonly classId: string;
  /** P1–P5 极性（键＝轴 id）；缺 ⇒ 该轴登记待定。 */
  readonly persona?: Readonly<Record<string, Pole>>;
  /** 〔H259〕E1–E4 极性（键＝轴 id）；缺 ⇒ 该参数登记待定（表达层现无消费侧，见报告「本单没做的事」）。 */
  readonly expression?: Readonly<Record<string, Pole>>;
  /** 世界两维选择（键＝`env_nature`／`env_civ`，值须逐字∈该行 `values`）；缺 ⇒ 登记待定（无出厂默认值）。 */
  readonly world?: Readonly<Record<string, string>>;
}

/** 编译产出的**一项**：`value:null` ⇒ 无产出依据（原因在 `why`）。 */
export interface CompiledItem {
  readonly index: number;
  readonly id: string;
  readonly value: PresetValue | null;
  readonly source: 'preset-axis' | 'personality-axis' | 'expression-axis' | 'world-enum' | 'none';
  readonly why?: string;
}

/** **`compile` 的产出**：38 项逐项（顺序同 `parameters.json`）＋有值表＋待定表＋这回用的是哪份档案（`classId`）。 */
export interface CompiledProfile {
  readonly items: readonly CompiledItem[];
  readonly values: Readonly<Record<string, PresetValue>>;
  readonly pending: readonly { readonly id: string; readonly why: string }[];
  readonly count: number;
  /** 生成这 38 项用的十轴极性（`restingOf(bits)` 要它；不重读档案）。 */
  readonly classId: string;
  readonly version: string;
}

/** 组装出的两份注入物（逐字对应 `PipelineDeps.personaParams` / `PipelineDeps.dynamicsParams`）。 */
export interface InitRuntimeParams {
  /** 性格层 `per_*`（`PipelineDeps.personaParams`：act 档的人格调制取这一份；H259 起 5 项）。 */
  readonly personaParams: Readonly<Record<string, number>>;
  /** 〔H259〕表达层 `exp_*`（E1–E4）：**只装不消费**（现无表达层消费腿，见报告「本单没做的事」）。
   *  不进 `personaParams`／`dynamicsParams`：表达层只决定「显示多少」，不改内部十维。 */
  readonly expressionParams: Readonly<Record<string, number>>;
  /** 动力学入参：`persona`（5 项 `per_*`）＋ `axes`（P1–P5 轴位）＋ `resting`（静息十维，**含人格端点修正**）。 */
  readonly dynamicsParams: DynamicsParamsInput;
  /** P1–P5 的轴位 `t`（与 `restingOf` 同一把尺：`(x−min)/(max−min)`；档案只给端点 ⇒ 现为 0／1）。 */
  readonly personaAxes: Readonly<Record<string, number>>;
  /** **该角色的静息值（含人格端点修正）**：`restingOf` 的基座 × `(1 + Σ a·(2t−1))`（a 逐格独立，见 `persona-endpoints.ts`）。 */
  readonly resting: Readonly<Record<string, number>>;
  /** **感情基础值（含人格端点修正）**：`affectionBaseOf` 的基座 ＋ 同一式插值；无基座的维不出现（逐条记 `gaps`）。 */
  readonly affectionBase: Readonly<Record<string, number>>;
  /** 逐条如实登记：给不出的项、以及给出来但下游会判缺的项（不静默）。 */
  readonly gaps: readonly string[];
  readonly version: string;
}

/* ───────────────────────── 读盘（一次性）＋ 逐键点名 ───────────────────────── */

function fail(where: string, why: string): never {
  throw new Error(`runtime-params：${where} ⇒ ${why}`);
}

function readJsonOf(rootDir: string, file: string): unknown {
  const abs = path.join(rootDir, 'app', 'data', file);
  let text: string;
  try {
    text = readFileSync(abs, 'utf8');
  } catch (error) {
    fail(`读不到数据件 app/data/${file}`, `root=${rootDir}；${error instanceof Error ? error.message : String(error)}`);
  }
  try {
    return JSON.parse(text.replace(/^\uFEFF/u, '')) as unknown;
  } catch (error) {
    fail(`app/data/${file} 不是合法 JSON`, error instanceof Error ? error.message : String(error));
  }
}

function objectOf(value: unknown, where: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) fail(where, '应为对象');
  return value as Record<string, unknown>;
}

function arrayOf(value: unknown, where: string): readonly unknown[] {
  if (!Array.isArray(value)) fail(where, '应为数组');
  return value;
}

function stringOf(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(where, '应为非空字符串');
  return value;
}

/** 一行参数的 `range`：`null` 原样带出（未标定），两元数组校验两端为有限数且 `high > low`。 */
function rangeOf(raw: unknown, where: string): readonly [number, number] | null {
  if (raw === null) return null;
  const pair = arrayOf(raw, where);
  if (pair.length !== 2) fail(where, `应为 [min, max] 两元或 null（读到长度 ${String(pair.length)}）`);
  const [low, high] = pair as readonly [unknown, unknown];
  if (typeof low !== 'number' || !Number.isFinite(low) || typeof high !== 'number' || !Number.isFinite(high)) fail(where, '两端应为有限数');
  if (!(high > low)) fail(where, `区间须 high > low（读到 [${String(low)}, ${String(high)}]）`);
  return [low, high];
}

function rowsOf(rootDir: string): readonly InitParamRow[] {
  const o = objectOf(readJsonOf(rootDir, 'parameters.json'), 'app/data/parameters.json');
  const rows = arrayOf(o['parameters'], 'parameters.json:parameters').map((row, i) => {
    const where = `parameters.json:parameters[${String(i)}]`;
    const r = objectOf(row, where);
    const index = r['index'];
    if (typeof index !== 'number' || !Number.isInteger(index) || index !== i + 1) fail(`${where}.index`, `应为 ${String(i + 1)}（逐位同序）`);
    const valuesRaw = r['values'];
    return {
      index,
      id: stringOf(r['id'], `${where}.id`),
      range: rangeOf(r['range'] ?? null, `${where}.range`),
      ...(valuesRaw === undefined ? {} : { values: arrayOf(valuesRaw, `${where}.values`).map((v, k) => stringOf(v, `${where}.values[${String(k)}]`)) }),
      ...(typeof r['kind'] === 'string' ? { kind: r['kind'] } : {}),
    } satisfies InitParamRow;
  });
  const ids = rows.map((row) => row.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length > 0) fail('parameters.json:parameters[].id', `重复 id「${[...new Set(dup)].join('、')}」`);
  if (rows.length === 0) fail('parameters.json:parameters', '空数组');
  return rows;
}

/** 轴组装载口（〔H259〕性格层与表达层**同形同口径**，只有键名与 id 前缀不同）：
 *  id 形如 `<prefix><n>`、`paramId` 必须在清单里、两端 `endpoint` 只能是 `min`／`max`、该参须有区间、不许重参。 */
function axisRowsOf(
  rootDir: string,
  rows: readonly InitParamRow[],
  spec: { readonly key: 'personalityAxes' | 'expressionAxes'; readonly prefix: 'P' | 'E' },
): readonly PersonalityAxisRow[] {
  const o = objectOf(readJsonOf(rootDir, 'preset-axis.json'), 'app/data/preset-axis.json');
  const raw = arrayOf(o[spec.key], `preset-axis.json:${spec.key}`);
  const ranges = new Map(rows.map((row) => [row.id, row.range]));
  const pattern = new RegExp(`^${spec.prefix}\\d+$`, 'u');
  const axes = raw.map((entry, i) => {
    const where = `preset-axis.json:${spec.key}[${String(i)}]`;
    const a = objectOf(entry, where);
    const id = stringOf(a['id'], `${where}.id`);
    if (!pattern.test(id)) fail(`${where}.id`, `应为 ${spec.prefix}<n>（读到「${id}」）`);
    const paramId = stringOf(a['paramId'], `${where}.paramId`);
    const range = ranges.get(paramId);
    if (range === undefined) fail(`${where}.paramId`, `「${paramId}」不在 parameters.json 清单内`);
    if (range === null) fail(`${where}.paramId`, `「${paramId}」在 parameters.json 里 range=null ⇒ 端点无从取（不按 0/1 顶）`);
    const poles = objectOf(a['poles'], `${where}.poles`);
    const endpointOf = (side: 'left' | 'right'): 'min' | 'max' => {
      const pole = objectOf(poles[side], `${where}.poles.${side}`);
      const endpoint = pole['endpoint'];
      if (endpoint !== 'min' && endpoint !== 'max') fail(`${where}.poles.${side}.endpoint`, `应为 min／max（读到 ${String(endpoint)}）`);
      return endpoint;
    };
    return { id, paramId, poles: { left: { endpoint: endpointOf('left') }, right: { endpoint: endpointOf('right') } } };
  });
  const ids = axes.map((a) => a.id);
  const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
  if (dup.length > 0) fail(`preset-axis.json:${spec.key}[].id`, `重复轴 id「${[...new Set(dup)].join('、')}」`);
  const params = axes.map((a) => a.paramId);
  const dupParam = params.filter((id, i) => params.indexOf(id) !== i);
  if (dupParam.length > 0) fail(`preset-axis.json:${spec.key}[].paramId`, `同一参数挂在多根轴上「${[...new Set(dupParam)].join('、')}」`);
  return axes;
}

/** 性格层 P1–P5（旧签名保留，行为＝`axisRowsOf(…, 'personalityAxes')`）。 */
function personalityAxesOf(rootDir: string, rows: readonly InitParamRow[]): readonly PersonalityAxisRow[] {
  return axisRowsOf(rootDir, rows, { key: 'personalityAxes', prefix: 'P' });
}

function deepFreeze<T>(value: T): T {
  if (typeof value !== 'object' || value === null) return value;
  for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  return Object.freeze(value);
}

/**
 * 装载初始化数据件（**一次性**，main 之前）。
 * @param rootDir 工作区根（数据件按 `<rootDir>/app/data/<file>` 解析；不读 cwd、不读环境变量）
 * @throws 读不到／JSON 坏／形状不符（index 非逐位、重复 id、P 轴参数无区间…）⇒ 抛错点名，绝不回退默认值。
 */
export function loadInitParams(rootDir: string): InitParamsData {
  if (typeof rootDir !== 'string' || rootDir.length === 0) fail('loadInitParams(rootDir)', 'rootDir 应为非空字符串（工作区根）');
  const rows = rowsOf(rootDir);
  const personalityAxes = personalityAxesOf(rootDir, rows);
  const expressionAxes = axisRowsOf(rootDir, rows, { key: 'expressionAxes', prefix: 'E' });
  const presetO = objectOf(readJsonOf(rootDir, 'preset-axis.json'), 'app/data/preset-axis.json');
  const presetPending = arrayOf(presetO['pending'], 'preset-axis.json:pending').map((v, i) => stringOf(v, `preset-axis.json:pending[${String(i)}]`));
  return deepFreeze<InitParamsData>({ root: rootDir, rows, personalityAxes, expressionAxes, presetPending });
}

/* ───────────────────────── compile：38 项逐项 ───────────────────────── */

/** 无产出依据的逐项理由（只有这些 id 有专条；其余落到通用条）。**不写数值**。 */
const NO_SOURCE_WHY: Readonly<Record<string, string>> = {
  appr_asem_weight: '`preset-axis.pending` 点名（2 项待裁之一）；`range=null`，且它本身是一张矩阵（事件类别 × 情绪维度）、不是标量 ⇒ 无产出依据',
  appr_bias: '`preset-axis.pending` 点名（2 项待裁之一）；`range=null`，作用层是评价层（感情偏离量 × w 矩阵）⇒ 产出依据未载',
  emo_surprise: '`preset-axis` 里既无轴也无式子指向该维（H253 列对齐器的 C1 未引用清单），且**不在** `pending`（现仅 2 项）⇒ 无产出依据；不按 0／0.5 冒充',
  emo_relief: '同 `emo_surprise`：无轴／无式子（H206 加维后未接生成器），静息权重矩阵亦无行 ⇒ 无产出依据',
};

/** 性格轴的一个端点 ⇒ 该参数值：`t` 只取 0（左极）／1（右极），值＝区间端点（端点由数据件给，不手写数值）。 */
function personaValueOf(axis: PersonalityAxisRow, bit: Pole, range: readonly [number, number]): number {
  const pole = bit === 'R' ? axis.poles.right : axis.poles.left;
  const value = pole.endpoint === 'max' ? range[1] : range[0];
  const expected = pole.endpoint === 'max' ? range[1] : range[0];
  if (Math.abs(value - expected) > ENDPOINT_EPS) fail(`性格轴「${axis.id}」`, `端点值 ${String(value)} 与期望 ${String(expected)} 不一致`);
  return value;
}

/**
 * **`compile(档案)`：产出全部 38 项**（顺序＝`parameters.json` 的 `index` 1..N）。
 *
 * 有值来源三档（见文件头）：`preset-axis`（既有 `presetOf`）／`personality-axis`（P1–P7 端点）／
 * `world-enum`（档案里用户选的枚举串）。**其余项 `value:null` ＋ `why`**（不编数）。
 * 形状硬闸：产出的 id 集与顺序须与数据件清单**逐位一致**（少一项／多一项／错序都抛）。
 */
export function compileProfile(data: InitParamsData, profile: ProfileInput): CompiledProfile {
  const bits = profile.classId.split('') as Pole[];
  const preset = presetOf(bits);
  const byParam = new Map(data.rows.map((row) => [row.id, row]));
  const picked: Record<string, { readonly value: PresetValue; readonly source: CompiledItem['source'] }> = {};
  for (const [id, value] of Object.entries(preset.values)) {
    if (byParam.get(id) === undefined) fail(`presetOf 产出项「${id}」`, '不在 parameters.json 清单内（生成器与清单已漂移）');
    picked[id] = { value, source: 'preset-axis' };
  }
  // P 轴七项：档案给极性才给值；未给 ⇒ 落 `pending`（不按 0.5 顶）。
  const personaReasons: Record<string, string> = {};
  const personaBits = profile.persona ?? {};
  for (const key of Object.keys(personaBits)) {
    if (!data.personalityAxes.some((axis) => axis.id === key)) fail(`档案 persona.${key}`, `不是已登记的性格轴（数据件里 ${data.personalityAxes.map((a) => a.id).join('／')}）`);
  }
  for (const axis of data.personalityAxes) {
    const bit = personaBits[axis.id];
    if (bit === undefined) {
      personaReasons[axis.paramId] = `档案未给性格轴 ${axis.id} 的极性（本件不按 0.5 顶；P 轴极性的持久化来源尚未落，见报告「未决」）`;
      continue;
    }
    if (bit !== 'L' && bit !== 'R') fail(`档案 persona.${axis.id}`, `极性应为 L／R（读到「${String(bit)}」）`);
    const row = byParam.get(axis.paramId);
    if (row === undefined || row.range === null) fail(`档案 persona.${axis.id}`, `参数「${axis.paramId}」无区间（不按 0/1 顶）`);
    picked[axis.paramId] = { value: personaValueOf(axis, bit, row.range), source: 'personality-axis' };
  }
  // 〔H259〕表达轴 E1–E4：与性格轴同一套端点取法（t 只取端点），但**只进 `expressionParams`**，
  // 不进 act 的人格调制（D 矩阵没有表达轴的格）、不进动力学（β/λ 只挂 P1／P2）。
  const expressionReasons: Record<string, string> = {};
  const expressionBits = profile.expression ?? {};
  for (const key of Object.keys(expressionBits)) {
    if (!data.expressionAxes.some((axis) => axis.id === key)) fail(`档案 expression.${key}`, `不是已登记的表达轴（数据件里 ${data.expressionAxes.map((a) => a.id).join('／')}）`);
  }
  for (const axis of data.expressionAxes) {
    const bit = expressionBits[axis.id];
    if (bit === undefined) {
      expressionReasons[axis.paramId] = `档案未给表达轴 ${axis.id} 的极性（本件不按 0.5 顶；表达层的档案 schema 尚未落，见报告「未决」）`;
      continue;
    }
    if (bit !== 'L' && bit !== 'R') fail(`档案 expression.${axis.id}`, `极性应为 L／R（读到「${String(bit)}」）`);
    const row = byParam.get(axis.paramId);
    if (row === undefined || row.range === null) fail(`档案 expression.${axis.id}`, `参数「${axis.paramId}」无区间（不按 0/1 顶）`);
    picked[axis.paramId] = { value: personaValueOf(axis, bit, row.range), source: 'expression-axis' };
  }
  // 世界两维：档案给枚举串才给值（须逐字∈该行 values）；未给 ⇒ 待定（强制必选、无出厂默认值）。
  for (const key of Object.keys(profile.world ?? {})) {
    const row = byParam.get(key);
    if (row === undefined || row.values === undefined) fail(`档案 world.${key}`, `不是已登记的枚举参数（数据件里 ${data.rows.filter((r) => r.values !== undefined).map((r) => r.id).join('／')}）`);
  }
  const worldReasons: Record<string, string> = {};
  for (const row of data.rows) {
    if (row.values === undefined) continue;
    const chosen = profile.world?.[row.id];
    if (chosen === undefined) {
      worldReasons[row.id] = '世界枚举＝用户初始化时**选择**（`team/spec-world-params.md` §4：强制必选、无默认值）⇒ 档案未给即无值，本件不兜底';
      continue;
    }
    if (!row.values.includes(chosen)) fail(`档案 world.${row.id}`, `「${chosen}」不在取值 ${row.values.join('／')} 内`);
    picked[row.id] = { value: chosen, source: 'world-enum' };
  }
  // 逐项落位（顺序＝清单顺序）：有值写值，无值登记 why。
  const items = data.rows.map((row): CompiledItem => {
    const hit = picked[row.id];
    if (hit !== undefined) return { index: row.index, id: row.id, value: hit.value, source: hit.source };
    const why = personaReasons[row.id] ?? expressionReasons[row.id] ?? worldReasons[row.id] ?? NO_SOURCE_WHY[row.id]
      ?? `\`preset-axis\` 未引用该 id（无轴／无式子），\`pending\` 也不含它 ⇒ 产出依据未载；不编数`;
    return { index: row.index, id: row.id, value: null, source: 'none', why };
  });
  const values: Record<string, PresetValue> = {};
  const pending: { id: string; why: string }[] = [];
  for (const item of items) {
    if (item.value === null) pending.push({ id: item.id, why: item.why ?? '无产出依据' });
    else values[item.id] = item.value;
  }
  // 形状硬闸：逐位同序（id 与 index 都要对上）。`items` 是按 `data.rows` 逐行造的 ⇒ 「项数相等」是恒真式，
  // 真正的判据是**顺序**：清单被删行／换序时 index 立刻对不上（负控制 N4／N5 各打一条）。
  if (items.some((item, i) => item.id !== data.rows[i].id || item.index !== i + 1)) fail('compile', '产出顺序与 parameters.json 的 index 不逐位一致');
  return { items, values, pending, count: items.length, classId: profile.classId, version: INIT_PARAMS_VERSION };
}

/* ───────────────────────── 组装：personaParams ＋ dynamicsParams ───────────────────────── */

/**
 * 组装注入物：`deps.personaParams`（7 项 `per_*`）与 `deps.dynamicsParams`
 * （`persona`＝同一份 7 项、`axes`＝P1–P7 轴位〔本件变量名 `personaAxes`〕、`resting`＝静息值）。
 *
 * 缺项口径：7 项 `per_*` **缺一即抛**（act 档与动力学都要它们，缺了不按 0.5 顶）；
 * 静息值由 `preset-gen:restingOf(bits)` 给（**本件不重写算式**），它与动力学维集的差异（如 `emo_relief` 无静息行）
 * 如实写进 `gaps`，由下游 `pipeline` 记 `status='missing'` 并点名，不在本件补齐。
 */
export function runtimeParamsOf(data: InitParamsData, compiled: CompiledProfile): InitRuntimeParams {
  const personaParams: Record<string, number> = {};
  const expressionParams: Record<string, number> = {};
  const personaAxes: Record<string, number> = {};
  const gaps: string[] = [];
  for (const axis of data.personalityAxes) {
    const value = compiled.values[axis.paramId];
    const row = data.rows.find((r) => r.id === axis.paramId);
    if (typeof value !== 'number' || !Number.isFinite(value) || row === undefined || row.range === null) {
      const missing = compiled.pending.find((p) => p.id === axis.paramId);
      fail(`runtimeParams:${axis.paramId}`, `装配要 7 项 per_*，本项无值（${missing?.why ?? '编译产出里没有它'}）`);
    }
    personaParams[axis.paramId] = value;
    personaAxes[axis.id] = (value - row.range[0]) / (row.range[1] - row.range[0]); // 端点 ⇒ 0 或 1（区间由数据件给）
  }
  // 〔H259〕表达层四项：**缺 ⇒ 记缺口、不抛**（表达层现无消费侧；不给就不给，不按 0.5 顶）。
  for (const axis of data.expressionAxes) {
    const value = compiled.values[axis.paramId];
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      const missing = compiled.pending.find((p) => p.id === axis.paramId);
      gaps.push(`表达参数「${axis.paramId}」（${axis.id}）无值：${missing?.why ?? '编译产出里没有它'} ⇒ 不按 0.5 顶（表达层现无消费腿，见报告「本单没做的事」）`);
      continue;
    }
    expressionParams[axis.paramId] = value;
  }
  // 〔H254／H256〕静息／感情基础＝**基座 ＋ 人格端点表的逐格系数**（`base·(1 + Σ a·(2t−1))`）。
  // 基座仍只由既有两处产出给（`restingOf`／`affectionBaseOf`，本件不重写算式、不另存数值）；
  // 系数表只给**相对位移**（a 逐格独立），算式只在 `persona-endpoints.ts` 一处；越界由它夹住并逐维登记。
  const baseResting = restingOf(compiled.classId.split('') as Pole[]);
  const restingAdj = applyPersonaEndpoints(RESTING_PERSONA, baseResting.resting, personaAxes, '静息');
  const affection = affectionBaseOf(compiled.classId.split('') as Pole[]);
  const affectionAdj = applyPersonaEndpoints(AFFECTION_PERSONA, affection.base, personaAxes, '感情基础');
  for (const id of baseResting.pending) gaps.push(`静息维「${id}」无值（preset-axis.pending），resting 不含该维`);
  gaps.push(`静息 = restingOf 的基座 ${String(Object.keys(baseResting.resting).length)} 维 ＋ 端点表逐格系数 ⇒ ${String(Object.keys(restingAdj.values).length)} 维（`
    + `含 \`emo_relief\`：该维无矩阵基座，基座取表登记 baseFallback；缺维由下游 s6 按「静息水平缺维」点名，本件不补）`);
  gaps.push(...restingAdj.gaps, ...restingAdj.clamped.map((c) => `钳制｜${c}`));
  for (const miss of affection.missing) gaps.push(`感情基础「${miss.id}」无基座：${miss.why}`);
  gaps.push(`感情基础 = affectionBaseOf 的基座 ${String(Object.keys(affection.base).length)} 维 ＋ 端点表逐格系数 ⇒ ${String(Object.keys(affectionAdj.values).length)} 维`);
  gaps.push(...personaTableGaps(RESTING_PERSONA, '静息端点表'), ...personaTableGaps(AFFECTION_PERSONA, '感情端点表'));
  gaps.push(...affectionAdj.gaps, ...affectionAdj.clamped.map((c) => `钳制｜${c}`));
  return {
    personaParams,
    expressionParams,
    personaAxes,
    resting: restingAdj.values,
    affectionBase: affectionAdj.values,
    dynamicsParams: { persona: personaParams, axes: personaAxes, resting: restingAdj.values },
    gaps,
    version: INIT_PARAMS_VERSION,
  };
}
