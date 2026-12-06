/**
 * core/init/preset-gen.ts —— 预设生成（`preset-gen/v4`）：库＝函数、不存表；**端点一律由参数区间给出**
 * 依据：`team/spec-preset-gen.md` ＋ 所有者 2026-10-17「式子端点从参数区间取，禁手写数值端点」；区间 ← `PARAM_RANGE_BANDS`（`parameters.json` 编译侧同源件，代码不复制区间数值）
 * 数据：`app/data/preset-axis.json`（装载读一次，函数体内无 I/O）；生成时自检（fail loud）：轴取端 ⇒ 值必须等于该参数区间 `min` 或 `max`（容差 `ENDPOINT_EPS`），不满足立即抛错点名（参数＋实际值＋期望端点）；曲线形状不同但端点一致**不报错**
 * `v3`：式子新增可选键 `scale`（0<scale≤1，缺省 1）＝对形状位缩放；`scale<1` ⇒ 该式子结构性取不到区间高端，端点自检改判 `min + scale·跨度`。系数只许逐字取规格给的，代码不新增任何手写数值。
 * `v3` 订正（`f-anger-roof`，所有者裁定「可以极端，但不要一出场就极端」）：`scale` 机制**保留但当前无式子使用**——`emo_anger` 已去掉 `scale:0.5`，回到与其余 8 个情绪维**同一形态**（线性·取向折叠·满极即区间端点）；「初值在中段」由断面层 γ（默认 0.5）给出，不由预设层压上限。
 * `v4`：预设值即**静息值**（人格参数、不变；初始化时被断面**拷贝一次**，之后不再相等）——由 `restingOf(bits)` 显式产出：`emo_*` 十维（按前缀枚举 `PARAM_RANGE_BANDS`，不写死条数）逐维**直接由轴映射**取 `参数min + t·(参数max−参数min)`，`t` 只来自极性组合的轴位 0／1 ⇒ **无任何中段压缩**（本件从无 γ：γ 是中段压缩，`v4` 起断面层不参与静息值，见 `app/src/core/init/snapshot-emotion.ts`）；无轴依据的维（`pending` 点名，如 `emo_surprise`）**不给值、不以 0／0.5 冒充**；`applyGain` 的「不偏＝区间中点」是**滑块**口径（`spec §3`），不参与静息值
 * `v5`（K2，依据 `team/spec-resting-weights.md`）：静息值改为**整套输入 → 加权组合 → 基础值**（不再是逐维轴直取）：29 项归一化位 `t_j` 全量算出，每维 `s_d = clamp(Σ_j w[d][j]·t_j / Σ_j |w[d][j]|, 0, 1)`，`静息_d = r·s_d`（有符号维 `r·(2s_d−1)`），`r`＝`app/data/resting-weights.json` 配置项。**归一化不许绕过**（分母恒为该行 `Σ|w|`）⇒ `s_d∈[0,1]` ⇒ 静息必落 `[0,r]`／`[−r,+r]`，与 `w` 取值无关（spec RW-5／RW-7）。`emo_surprise` 仍属 `pending`，矩阵里只有**候选行**，**不因此解除 pending**。
 * `v6`（R2，依据 `team/spec-resting-weights.md` §8 RW-10..RW-17，**订正 `v5` 的加性式**）：所有者实测「`emo_distance` 两组极性都算出 0 ⇒ 该维恒不动」——病根是加性负修正把分子拉成负、`clamp` 后静息恒 0（静默失效）。改**主项主导·乘性修正**：每行恰 1 条 `role=main`（`|w_m|≥0.5`），其余 `role=correction`（`|w_k|≤0.2`、`Σ|w_k|<|w_m|`）；`T_m = t_m (w_m>0) ｜ 1−t_m (w_m<0)`；`s_d = clamp(|w_m|·T_m·(1 + Σ_k (w_k/|w_m|)·(2·t_k−1)), 0, 1)`；`静息_d = r·s_d`（有符号维 `r·(2s_d−1)`，本批 n=0）。修正**只进乘性因子** ⇒ 因子 ∈ (1−Σ|w_k|/|w_m|, 1+Σ|w_k|/|w_m|) ⊂ (0,2) 恒正 ⇒ `s_d=0 ⇔ T_m=0`，**任何修正都不能把结果归零**（RW-13）；`r` 与 clamp 不变 ⇒ 带内形态仍为 `[0,r]`（RW-14）。`emo_surprise` 仍属 `pending`，候选行不解除。
 * **`v7`（Lead 手改·P1 补核）**：加静息下限 `r_min`（`RESTING_FLOOR`）。无符号维映射由 `r·s` 改为 `floor + (r−floor)·s`（=spec §5 附注 `r_min + (r−r_min)·s` 逐字形态），有符号维**不设下限**仍 `r·(2s−1)`；`s_d` 与 clamp 不变 ⇒ 值域 `[floor, r] ⊂ [0, r]`，带内形态（RW-14）不破；`s=0 ⇔ T_m=0`（RW-13）在 `s` 层不变，但**静息值层不再能区分 `s=0` 与极小 `s`**（下限使下端饱和，属该改动的既定代价）。**`0.02` 无 spec 依据**（spec §7 只把 `r_min` 列为可调项、未给数值）⇒ 见 `RESTING_FLOOR` 注释，待依据方给定并落 `app/data/resting-weights.json`；本条**不把该数值写成所有者裁定**。**（X2 订正，2026-10-23）该数已落 `app/data/resting-weights.json` 的 `rMin`（出处＝团队构造·可调），代码改读数据件、缺键即抛；数值 0.02 未变，配套 `_rMinNote` 就地标注出处。**
 * **`v8`（F1，run「感情基础值走加权组合（带 0.15–0.85）」）**：新增 `affectionBaseOf(bits)` —— 感情**基础值**（断面 `character.affectionBase` 的六维 `aff_*`）也走**整套输入 → 加权组合**（照 `v5`／`v6` 静息那套现成做法，不是点到点直取）。病根：六个基础值原本取的是预设端点（亲密／承诺／信任／渴望 = 1）⇒ 感情**只会往下掉**。
 *  形态逐字照 `team/spec-resting-weights.md` §8 RW-10..RW-17（主项主导 · 乘性修正 · 不归零）；矩阵＝`app/data/affection-weights.json`（6 行 × 29 列稀疏，每行 1 条 `role=main`（|w_m|≥0.5）＋1–3 条 `role=correction`（|w_k|≤0.2、Σ|w_k|<|w_m|），**每 term 挂依据** A-1／A-2／A-3）。带由数据件给：`band=0.85`、`floor=0.15`（**团队构造 · 可调**，不是所有者裁定）。
 *  落点：**有符号维**（该维区间下界 < 0，与 `restingOf` 同一把尺）`band·(2·s_d−1)`；**无符号维** `low + (floor + (band−floor)·s_d)·(high−low)`（区间 [0,1] 时即简报逐字形态；`aff_attach_anx`／`aff_attach_avo` 区间不是 [0,1] ⇒ 量纲换算照 RW-7「min + s·(max−min)」，否则基础值会跌出该维自己的区间）。
 *  **不顶天是结构性的**：每行另须 `|w_main| + Σ|w_correction| < 1` ⇒ `s_d` 严格在 (0,1) ⇒ clamp 上侧永不触发 ⇒ 基础值不取带端（否则乘性因子上界会把 s 顶到 clamp 端＝只是把「顶 ±1」换成「顶 ±0.85」）。归一化**不绕**：`t` 与 `s_d` 与静息**共用同一处代码**（`inputPositionsOf`／`weightedShare`），分母恒为该行 `Σ|w|`。
 *  与简报括注的差异（已上报，不自决）：简报写「有符号维（信任／承诺）」，但 `parameters.json` 里 `aff_intimacy` 区间同为 [−1,1] ⇒ 按数据判据一并走有符号分支。
 * **`S2`（本批·仅断言与输出，版本串仍 `preset-gen/v8`）**：`restingOf` 加两道**缺一即抛**的闸（见 `assertNoRestingPending`／`assertRestingComplete`）：
 *  ① `pending` 含 `emo_*` ⇒ 抛（点名维；待定维不给值 ⇒ 维必不齐，先抛点根因）；② 输出键集须**恰等于** `restingDimIds()`（`PARAM_RANGE_BANDS` 按 `emo_` 前缀取、**不写死条数**）⇒ 缺一维／多一维都抛。**不动任何权重、落点、带与数值**。
 * 未决（不自决，见 `app/reports/preset-guard.md`）：S1／S2 区间 `spec §1` 与 `parameters.json` 不一致，本件沿用 v1 取源（`PARAM_RANGE_BANDS`）不变
 */
import { readFileSync } from 'node:fs';
import { PARAM_RANGE_BANDS } from '../compile/param-ranges.js';
export const PRESET_GEN_VERSION = 'preset-gen/v8';
export const ENDPOINT_EPS = 1e-9; // 端点自检容差：只吸收 `low + s·(high−low)` 的浮点末位误差，不放宽口径
export type Pole = 'L' | 'R';
export type PresetValue = number | string;
export interface AxisRange { readonly low: number; readonly high: number }
export interface Preset { readonly values: Readonly<Record<string, PresetValue>>; readonly pending: readonly string[]; readonly classId: string; readonly version: string }
type PoleSpec = { readonly endpoint: 'min' | 'max' };
interface AxisRow { readonly id: string; readonly paramIds: readonly string[]; readonly poles: { readonly left: PoleSpec; readonly right: PoleSpec } }
interface FormulaRow { readonly paramId: string; readonly form: 'linear' | 'mean' | 'band'; readonly fromAxis: string | readonly string[]; readonly orientation: 'minToMax' | 'maxToMin'; readonly curve?: { readonly kind: 'pow'; readonly exp: number }; readonly weight?: readonly number[]; readonly scale?: number }
interface AxisData { readonly axes: readonly AxisRow[]; readonly formulas: readonly FormulaRow[]; readonly pending: readonly string[]; readonly _band: { readonly cutpoints: readonly number[] } }
const DATA = JSON.parse(readFileSync('app/data/preset-axis.json', 'utf8')) as AxisData;
/** 预设**实值条数**／**待定条数**：**不写死**，由数据件结构性算得（`spec-preset-gen.md` §2 的 26／3 只是当时读数）。
 *  实值＝各轴 `paramIds`（轴直取项）＋`formulas` 每条一个键（`formulaValue` 对数值形与档位形都恰产一个键）；
 *  待定＝`pending` 数组长度。`app/data/preset-axis.json` 是唯一事实源（RULES §0.1）⇒ 轴／式子／pending 增删时
 *  计数自动跟上，闸门不会拿旧条数拒真值（D1 A-1：`pending` 早由 3 项删为 2 项，代码还按 3 判）。 */
export const PRESET_VALUE_COUNT = DATA.axes.reduce((count, axis) => count + axis.paramIds.length, 0) + DATA.formulas.length;
export const PRESET_PENDING_COUNT = DATA.pending.length;
/** 轴 id 表（顺序＝`app/data/preset-axis.json:axes[]` 的原序；`classId` 的逐位轴名）。
 *  〔deps-fix〕原在 `adapters/init-preset.ts` 自己再解析一次同一份数据件；搬到这里 ⇒ 单一事实源，
 *  `adapters/init-preset.ts`（`AXIS_IDS`）与 `core/init/snapshot-selfcheck.ts` 都引用本常量。 */
export const PRESET_AXIS_IDS: readonly string[] = DATA.axes.map((axis) => axis.id);
const RANGES: ReadonlyMap<string, AxisRange> = new Map(PARAM_RANGE_BANDS.map((b) => [b.id, { low: b.low, high: b.high }]));
const HANDWRITTEN_KEYS = ['a', 'b', 'from', 'to'] as const; // v1 手写端点字段：式子只认 v4 七键，出现即违约
const FORMS = ['linear', 'mean', 'band'] as const, ORIENTS = ['minToMax', 'maxToMin'] as const; // v3 契约枚举
const scaleOf = (formula: FormulaRow): number => { const scale = formula.scale ?? 1; if (!Number.isFinite(scale) || !(scale > 0) || scale > 1) throw new Error(`[preset-gen] 式子「${formula.paramId}」scale ${String(scale)} 越出 (0,1]（缺省＝1）`); return scale; };
const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const rangeOf = (paramId: string): AxisRange => { const range = RANGES.get(paramId); if (range === undefined) throw new Error(`[preset-gen] 参数「${paramId}」无数值区间（PARAM_RANGE_BANDS 未载）`); return range; };
const normOf = (paramId: string, value: PresetValue | undefined): number => { if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`[preset-gen] 参数「${paramId}」不是有限数值：${String(value)}`); const { low, high } = rangeOf(paramId); return (value - low) / (high - low); };
export function neutralOf(range: AxisRange): number { return (range.low + range.high) / 2; } // 「不偏」＝区间中点（spec §3）
/** 自检核心（fail loud）：`ends`＝各源轴**折向后**的形状位。各源同向取端（全等且 ∈{0,1}）⇒ 值必须等于该参数区间 min，或 `top`（＝scale，缺省 1）给出的一端 `min + top·(max−min)`，不等即抛错点名（参数＋实际值＋期望端点）；源不同向 ⇒ 值为区间内部点，本就不判端点（形状不同不算错）。 */
export function assertEndpointAligned(paramId: string, actual: number, ends: readonly number[], range: AxisRange, top = 1): void {
  const s = ends[0];
  if (!ends.every((e) => Math.abs(e - s) <= ENDPOINT_EPS)) return;
  const atMin = Math.abs(s) <= ENDPOINT_EPS, atMax = Math.abs(s - 1) <= ENDPOINT_EPS;
  if (!atMin && !atMax) return; // 轴未取端（如偏移到区间中点附近）⇒ 值是内部点，不作端点断言
  const expected = atMin ? range.low : range.low + top * (range.high - range.low);
  if (Math.abs(actual - expected) > ENDPOINT_EPS) throw new Error(`[preset-gen:endpoint] 参数「${paramId}」端点不对齐：实际 ${actual}，期望 ${expected}（区间 [${range.low},${range.high}] 的 ${atMin ? 'min' : `max×scale ${top}`}，容差 ${ENDPOINT_EPS}）`);
}
/** 形状位 `s` 与各源折向后形状位 `ends`（`orientation` → `curve` → `form` 折叠；端点必为 0 或 1）。 */
function shapeOf(formula: FormulaRow, norm: Readonly<Record<string, number>>): { readonly s: number; readonly ends: readonly number[] } {
  const sources = typeof formula.fromAxis === 'string' ? [formula.fromAxis] : formula.fromAxis;
  if (sources.length === 0) throw new Error(`[preset-gen] 式子「${formula.paramId}」无来源轴`);
  if (formula.form !== 'mean' && sources.length !== 1) throw new Error(`[preset-gen] 式子「${formula.paramId}」形状 ${formula.form} 只能单源（现 ${sources.length} 源）`);
  const ends = sources.map((axisId) => {
    const t = norm[axisId];
    if (t === undefined || !(t >= 0 && t <= 1)) throw new Error(`[preset-gen] 式子「${formula.paramId}」来源轴「${axisId}」轴位非法：${String(t)}`);
    const moved = formula.orientation === 'maxToMin' ? 1 - t : t;
    if (formula.curve === undefined) return moved;
    if (formula.curve.kind !== 'pow') throw new Error(`[preset-gen] 式子「${formula.paramId}」曲线形状未知：「${String(formula.curve.kind)}」`);
    return moved ** formula.curve.exp;
  });
  const weights = formula.weight ?? ends.map(() => 1);
  if (weights.length !== ends.length) throw new Error(`[preset-gen] 式子「${formula.paramId}」权重数 ${weights.length} ≠ 源数 ${ends.length}`);
  const total = weights.reduce((acc, w) => acc + w, 0); if (!(total > 0)) throw new Error(`[preset-gen] 式子「${formula.paramId}」权重和 ${total} 不可归一`);
  return { s: ends.reduce((acc, e, i) => acc + weights[i] * e, 0) / total, ends };
}
/** 一条式子的值：数值形＝`参数min + scale·s·(参数max−参数min)`（端点结构性来自区间，不许手写；`scale` 缺省 1）；档位形只出档名、无区间。 */
function formulaValue(formula: FormulaRow, norm: Readonly<Record<string, number>>): PresetValue {
  const { s, ends } = shapeOf(formula, norm);
  if (formula.form === 'band') {
    const cuts = DATA._band.cutpoints;
    if (cuts.length < 2) throw new Error(`[preset-gen] 档位「${formula.paramId}」切点不足（_band.cutpoints）`);
    return s < cuts[0] ? 'high' : s < cuts[1] ? 'mid' : 'low';
  }
  if (!(s >= -ENDPOINT_EPS && s <= 1 + ENDPOINT_EPS)) throw new Error(`[preset-gen] 式子「${formula.paramId}」形状位 s=${s} 越出 [0,1]`);
  const scale = scaleOf(formula);
  const range = rangeOf(formula.paramId); const value = range.low + clamp01(scale * s) * (range.high - range.low);
  assertEndpointAligned(formula.paramId, value, ends, range, scale);
  return value;
}
/** 轴腿与式子腿同一把尺：轴直取项取端时同样过端点自检。 */
function valuesFrom(norm: Readonly<Record<string, number>>): Record<string, PresetValue> {
  const values: Record<string, PresetValue> = {};
  for (const axis of DATA.axes) {
    const t = norm[axis.id]; if (t === undefined) throw new Error(`[preset-gen] 轴「${axis.id}」无轴位`);
    for (const paramId of axis.paramIds) {
      const range = rangeOf(paramId), value = range.low + clamp01(t) * (range.high - range.low);
      assertEndpointAligned(paramId, value, [t], range); values[paramId] = value;
    }
  }
  for (const formula of DATA.formulas) values[formula.paramId] = formulaValue(formula, norm);
  return values;
}
/** 〔H259〕存量 `classId` 的**位数**（`axes[]` 由 S1–S10 减为 S1–S8；迁移只按位截断，见 `migrateLegacyBits`）。 */
const LEGACY_AXIS_COUNT = 10;
/**
 * 〔H259·四层拆分〕**存量 `classId` 的 10→8 位迁移**：`axes[]` 由 S1–S10 减为 S1–S8。
 *
 * 存量断面（`app/runtime/snapshot.json` 等）存的是 10 位极性串：前 8 位恰好是 S1–S8、与现在的轴表**逐位对齐**；
 * 后 2 位（原 S9 称呼门槛／S10 换称呼随情绪）已迁到表达层（E3／E4，不再按极性串给值）⇒ **按位截断**即可，
 * 不重排、不补位。**只接受两种长度**：现轴数、或 10 位存量；其它长度仍抛错点名（不静默容错、不按 0.5 顶）。
 */
export function migrateLegacyBits(bits: readonly Pole[]): readonly Pole[] {
  if (bits.length === DATA.axes.length) return bits;
  if (bits.length === LEGACY_AXIS_COUNT && DATA.axes.length < LEGACY_AXIS_COUNT) return bits.slice(0, DATA.axes.length);
  throw new Error(`[preset-gen] bits 长度 ${bits.length} ≠ 轴数 ${DATA.axes.length}（只兼容 ${String(LEGACY_AXIS_COUNT)} 位存量 classId：前 ${String(DATA.axes.length)} 位＝S1–S${String(DATA.axes.length)}，后两位已迁表达层）`);
}
/** 极性组合 ⇒ 每轴轴位（`.endpoint='max'` 的极取 1，另一极取 0）。 */
function bitsToNorm(bits: readonly Pole[]): Record<string, number> {
  const migrated = migrateLegacyBits(bits);
  const norm: Record<string, number> = {};
  DATA.axes.forEach((axis, index) => {
    const bit = migrated[index]; if (bit !== 'L' && bit !== 'R') throw new Error(`[preset-gen] 轴「${axis.id}」极性非法：「${String(bit)}」`);
    norm[axis.id] = (bit === 'R' ? axis.poles.right : axis.poles.left).endpoint === 'max' ? 1 : 0;
  });
  return norm;
}
/** 预设＝极性组合：每轴取满极 ⇒ 有值项 ＋ pending（不给值、不以 0／0.5 冒充）。生成路径内含端点自检。
 *  `classId` 回写**迁移后的位数**（10 位存量输入 ⇒ 输出 8 位，下一次落盘即完成迁移）。 */
export function presetOf(bits: readonly Pole[]): Preset {
  const migrated = migrateLegacyBits(bits);
  return { values: valuesFrom(bitsToNorm(migrated)), pending: DATA.pending, classId: migrated.join(''), version: PRESET_GEN_VERSION };
}
/** 静息值维前缀（情绪十维；按前缀取维、不写死条数）＋这些维的区间/待定口径取自 `PARAM_RANGE_BANDS`／`preset-axis.pending`。 */
export const RESTING_PREFIX = 'emo_';
/** 感情基础值维前缀（`aff_*` 六维；按前缀＋“有数值区间”取维，不写死 id 清单——`aff_drift_band` 虽同前缀但属档位型、不在 `PARAM_RANGE_BANDS`）。 */
export const AFFECTION_PREFIX = 'aff_';
/** 静息值产出：逐维**整套输入加权组合**（无 γ、无中段压缩）＋待定维（只记名、不代拟）＋版本。 */
export interface Resting { readonly resting: Readonly<Record<string, number>>; readonly pending: readonly string[]; readonly version: string }
/** 权重矩阵（`app/data/resting-weights.json`）：10 行（静息维）× 29 列稀疏；`r`＝带宽（配置项，可调）。 */
interface WeightTerm { readonly column: string; readonly w: number; readonly basis: readonly string[]; readonly role: 'main' | 'correction' }
interface WeightRow { readonly d: string; readonly terms: readonly WeightTerm[]; readonly status?: string }
interface WeightData { readonly r: number; readonly rMin: number; readonly rows: readonly WeightRow[] }
const WEIGHT_BASIS: readonly string[] = ['B-1', 'B-2', 'B-3', 'B-4', 'B-5', 'B-6']; // spec §2 依据表：无标签或表外标签即红
const WEIGHTS = JSON.parse(readFileSync('app/data/resting-weights.json', 'utf8')) as WeightData;
export const RESTING_BAND = WEIGHTS.r, RESTING_WEIGHTS = WEIGHTS.rows; // 只读导出：判据脚本读同一份数据、不复制数字
/** `v7` 静息下限 `r_min`：任何无符号静息维不得恰好为 0（“很少”不等于“完全没有”）。
 *  **形态**取自 `team/spec-resting-weights.md` §5 附注（`r_min + (r−r_min)·s`）＋ §7 把「是否加下界项 `r_min`」列为**可调项**；
 *  **数值归数据件**：`app/data/resting-weights.json` 的 `rMin`（RULES §0.1 单一事实源，代码不新增手写数值）。
 *  出处＝**团队构造·可调**——spec 只声明该项可调、未给数值（RW-17 的 `>0.02` 是 C6 占比判据阈值，不是下限值）；
 *  该键缺失／非有限数 ⇒ **装载即抛**（不回车到任何默认值，D1 A-2）。 */
export const RESTING_FLOOR = ((): number => {
  const floor: unknown = WEIGHTS.rMin;
  if (typeof floor !== 'number' || !Number.isFinite(floor)) throw new Error(`[preset-gen:resting] resting-weights.json 缺 rMin（静息下限只许由数据件给，代码不写数值）`);
  return floor;
})();
/** 单维份额（v6／RW-11 乘性式；静息与感情基础值**共用**这一处，谁都不许另写归一化）：
 *  `T_m = t_m`（`w_m>0`）或 `1−t_m`（`w_m<0`）；
 *  `s_d = clamp(|w_m|·T_m·(1 + Σ_k (w_k/|w_m|)·(2·t_k−1)), 0, 1)` —— 修正项**只进乘性因子**、不进加性分子。
 *  硬口径数值（`|w_m|≥0.5`、`|w_k|≤0.2`、`Σ|w_k|<|w_m|`）逐字取自 spec RW-12（所有者口径，非本件自定）；`basisTags`＝该矩阵自己的依据表。 */
function weightedShare(row: WeightRow, t: Readonly<Record<string, number>>, basisTags: readonly string[]): number {
  if (row.terms.length < 2 || row.terms.length > 4) throw new Error(`[preset-gen:weight] 维「${row.d}」非零项 ${row.terms.length} 条，越出 2–4（spec RW-3）`);
  const mains = row.terms.filter((x) => x.role === 'main');
  if (mains.length !== 1) throw new Error(`[preset-gen:weight] 维「${row.d}」role=main 恰须 1 条（现 ${mains.length} 条，spec RW-10）`);
  const main = mains[0], mainAbs = Math.abs(main.w);
  if (!Number.isFinite(mainAbs) || !(mainAbs >= 0.5)) throw new Error(`[preset-gen:weight] 「${row.d}」主项 |w_m|=${String(mainAbs)} < 0.5（spec RW-12）`);
  let sumCorr = 0, factor = 1, mainSlot: number | undefined;
  for (const term of row.terms) {
    if (term.column === row.d) throw new Error(`[preset-gen:weight] 维「${row.d}」含自反列（禁环，spec RW-4③）`);
    if (!Number.isFinite(term.w) || term.w === 0) throw new Error(`[preset-gen:weight] 「${row.d}·${term.column}」权重非有限数或为 0：${String(term.w)}`);
    if (!term.basis.some((b) => basisTags.includes(b))) throw new Error(`[preset-gen:weight] 「${row.d}·${term.column}」无依据标签（实为 ${term.basis.join('／')}；表内 ${basisTags.join('／')}）`);
    const slot = t[term.column];
    if (slot === undefined) throw new Error(`[preset-gen:weight] 「${row.d}·${term.column}」不在整套输入内或无区间（range=null 列不得载荷）`);
    if (term === main) { mainSlot = slot; continue; }
    if (term.role !== 'correction') throw new Error(`[preset-gen:weight] 「${row.d}·${term.column}」role 未知：「${String(term.role)}」（spec RW-10）`);
    if (!(Math.abs(term.w) <= 0.2)) throw new Error(`[preset-gen:weight] 「${row.d}·${term.column}」修正 |w_k|=${String(Math.abs(term.w))} > 0.2（spec RW-12）`);
    sumCorr += Math.abs(term.w);
    factor += (term.w / mainAbs) * (2 * slot - 1); // 乘性修正：t 相对中位 0.5 的偏离，量级 ≤ |w_k|/|w_m|
  }
  if (!(sumCorr < mainAbs)) throw new Error(`[preset-gen:weight] 「${row.d}」Σ|w_k|=${String(sumCorr)} ≥ 主项 ${String(mainAbs)}（主项不主导，spec RW-12）`);
  if (!(factor > 0)) throw new Error(`[preset-gen:weight] 「${row.d}」乘性因子 ${String(factor)} ≤ 0（越出 RW-13 的 (0,2) 界）`);
  if (mainSlot === undefined) throw new Error(`[preset-gen:weight] 「${row.d}」主项无轴位`);
  const tm = main.w > 0 ? mainSlot : 1 - mainSlot;
  return clamp01(mainAbs * tm * factor); // clamp 仍承重（上侧：|w_m|·因子 >1 时切 1），但不参与「归零」
}
/** **整套输入**的唯一出处（`v8` 抽出来给静息与感情基础值共用，防任一侧另写一份归一化＝绕过分母）：
 *  列 id → 归一化位 `t = (x−min)/(max−min)`，区间唯一来源 `PARAM_RANGE_BANDS`；无值／无区间的列不进表（`range=null` 不得载荷）。 */
function inputPositionsOf(values: Readonly<Record<string, PresetValue>>): Record<string, number> {
  const t: Record<string, number> = {};
  for (const band of PARAM_RANGE_BANDS) { const v = values[band.id]; if (typeof v === 'number' && Number.isFinite(v)) t[band.id] = normOf(band.id, v); }
  return t;
}
/** 静息维**全集**：`PARAM_RANGE_BANDS` 里带 `emo_` 前缀的维（口径＝`team/spec-resting-weights.md` RW-2 的「10 个 `emo_*`」；
 *  本件**按前缀取、不写死条数** ⇒ 数据侧几维、断言就要求几维，不在代码里新增手写计数）。 */
export function restingDimIds(): readonly string[] {
  return PARAM_RANGE_BANDS.filter((band) => band.id.startsWith(RESTING_PREFIX)).map((band) => band.id);
}
/** **维齐断言（缺一即抛）**：`resting` 的键集须**恰等于**静息维全集 —— 少一维（某维被跳过／无行）与多一维**同样抛**，抛错点名差异维。
 *  独立成导出函数只是为了负控制能单独打；`restingOf` 主路径必经此闸（不是可选自检）。 */
export function assertRestingComplete(resting: Readonly<Record<string, number>>, dims: readonly string[] = restingDimIds()): void {
  const missing = dims.filter((id) => resting[id] === undefined);
  const extra = Object.keys(resting).filter((id) => !dims.includes(id));
  if (missing.length === 0 && extra.length === 0) return;
  throw new Error(`[preset-gen:resting] 静息维不齐：应 ${String(dims.length)} 维、实 ${String(Object.keys(resting).length)} 维${missing.length > 0 ? `，缺「${missing.join('、')}」` : ''}${extra.length > 0 ? `，多「${extra.join('、')}」` : ''} —— 缺一即抛（不许少一维静默放行）`);
}
/** **`pending` 不得含静息维**（除所有者再裁）：待定维不给值 ⇒ 维必不齐；此处提前抛、点名根因（补行照 RW-10..RW-17，非本件放行）。 */
export function assertNoRestingPending(pending: readonly string[]): void {
  const bad = pending.filter((id) => id.startsWith(RESTING_PREFIX));
  if (bad.length === 0) return;
  throw new Error(`[preset-gen:resting] pending 含静息维「${bad.join('、')}」—— 待定维不给值 ⇒ 静息维不齐（缺一即抛；须先补权重行，除所有者再裁）`);
}
/** 静息值＝**人格参数**（不变；初始化时被断面拷贝一次）：整套输入（29 项归一化位）→ 加权组合 → 基础值；
 *  `pending` 点名维不填数（不以 0／0.5 冒充），既非待定又无矩阵行的维 ⇒ **抛错**（缺项不默认）。
 *  **S2 两道闸（缺一即抛）**：①`pending` 含 `emo_*` ⇒ 抛（`assertNoRestingPending`，先抛点根因）；
 *  ②输出键集须恰等于 `restingDimIds()`（`assertRestingComplete`）⇒ 缺一维／多一维都抛。 */
export function restingOf(bits: readonly Pole[]): Resting {
  const values = valuesFrom(bitsToNorm(bits)), r = RESTING_BAND;
  if (!Number.isFinite(r) || !(r > 0) || r > 1) throw new Error(`[preset-gen:resting] 带宽 r=${String(r)} 越出 (0,1]（resting-weights.json）`);
  assertNoRestingPending(DATA.pending); // 先判根因：pending 里有静息维 ⇒ 下面必然少一维
  const t = inputPositionsOf(values); // 整套输入：列 id → 归一化位 t（与感情基础值同一处产物）
  const resting: Record<string, number> = {}, held: string[] = [];
  for (const band of PARAM_RANGE_BANDS) {
    if (!band.id.startsWith(RESTING_PREFIX)) continue;
    if (DATA.pending.includes(band.id)) { held.push(band.id); continue; }
    const row = WEIGHTS.rows.find((x) => x.d === band.id);
    if (row === undefined) throw new Error(`[preset-gen:resting] 静息维「${band.id}」在权重矩阵里无行（缺项不默认）`);
    const s = weightedShare(row, t, WEIGHT_BASIS);
    // `v7` 静息下限：**“很少”≠“完全没有”**（所有者实测：线性 clamp 把负值压成 0，出现大量恒零静息）。
    // 无符号维映射到 `[floor, r]`；有符号维仍 `r·(2s−1)`（负值合法，不设下限）。
    //`floor ≥ r` 不许静默吞（`Math.min` 会把整维压成常数 `r`、失去变化）⇒ 抛错点名。
    const floor = RESTING_FLOOR;
    if (!(Number.isFinite(floor) && floor > 0 && floor < r)) throw new Error(`[preset-gen:resting] 静息下限 ${String(floor)} 不在 (0, r=${String(r)}) 内（floor ≥ r 会使无符号维静息恒等于 r、静默失去变化）`);
    resting[band.id] = band.low < 0 ? r * (2 * s - 1) : floor + (r - floor) * s;
  }
  for (const row of WEIGHTS.rows) if (resting[row.d] === undefined && !held.includes(row.d)) throw new Error(`[preset-gen:resting] 矩阵行「${row.d}」不是静息维、也不在 pending`);
  assertRestingComplete(resting); // 十维齐：输出键集须恰等于静息维全集（缺一／多一都抛）
  return { resting, pending: held, version: PRESET_GEN_VERSION };
}
/** 感情基础值产出（`v8`）：六维 `aff_*` 的**基础值**（不变量；断面字段 `character.affectionBase`）＋版本。
 *  〔H254〕`missing`：矩阵行**无 `role=main`**（数据件自注「无 main ⇒ 是否补主项不代定值」）的维 —— 该维不出值、逐条点名，
 *  **不编权重、不按 0／0.5 顶**。改前这种行会让整份产出抛错（六维一个都拿不到，产品视图随之整块抛）。 */
export interface AffectionBase { readonly base: Readonly<Record<string, number>>; readonly missing: readonly { readonly id: string; readonly why: string }[]; readonly version: string }
/** 感情基础值权重矩阵（`app/data/affection-weights.json`）：6 行（感情维 `aff_*`）× 29 列稀疏；
 *  `band`／`floor`＝带（**团队构造 · 可调**，数值归数据件、代码不复制）；`basis`＝该矩阵自己的依据表（A-1／A-2／A-3）。 */
interface AffectionWeightBasis { readonly [tag: string]: string }
interface AffectionWeightData { readonly version: string; readonly band: number; readonly floor: number; readonly basis: AffectionWeightBasis; readonly rows: readonly WeightRow[] }
const AFFECTION_WEIGHTS = JSON.parse(readFileSync('app/data/affection-weights.json', 'utf8')) as AffectionWeightData;
/** 只读导出：判据脚本读同一份数据、不复制数字。 */
export const AFFECTION_BAND = AFFECTION_WEIGHTS.band, AFFECTION_FLOOR = AFFECTION_WEIGHTS.floor, AFFECTION_WEIGHT_ROWS = AFFECTION_WEIGHTS.rows;
/** 感情**基础值**（`v8`）：整套输入（29 项归一化位，与 `restingOf` **同一处产出**）→ 加权组合 → 基础值。
 *  - 份额 `s_d` 与静息**共用** `weightedShare`（分母恒为该行 `Σ|w|`，不许绕过）；
 *  - 落点：**有符号维**（该维区间下界 < 0）`band·(2·s−1)`；**无符号维** `low + (floor + (band−floor)·s)·(high−low)`
 *    （区间 [0,1] ⇒ 简报逐字形态；区间不是 [0,1] 的 `aff_attach_*` ⇒ 量纲换算照 RW-7，否则基础值会跌出该维自己的区间）；
 *  - **不顶天**（结构性）：另加一条 `|w_m| + Σ|w_k| < 1` ⇒ `s` 严格在 (0,1) ⇒ clamp 上侧永不触发（见数据件 `_noTopOut`）；
 *  - 落点仍须**严格在区间内部**（触到 `min`／`max` 即抛）：那正是「基础值顶天 ⇒ 感情只会往下掉」的病根。 */
export function affectionBaseOf(bits: readonly Pole[]): AffectionBase {
  const values = valuesFrom(bitsToNorm(bits)), t = inputPositionsOf(values);
  const { band, floor } = AFFECTION_WEIGHTS;
  if (!Number.isFinite(band) || !(band > 0) || band >= 1) throw new Error(`[preset-gen:affection] 带上界 band=${String(band)} 须在 (0,1) 内（≥1 等于把端点搬进来，顶天不解决）`);
  if (!Number.isFinite(floor) || !(floor > 0) || !(floor < band)) throw new Error(`[preset-gen:affection] 带下界 floor=${String(floor)} 须在 (0, band=${String(band)}) 内`);
  const basisTags = Object.keys(AFFECTION_WEIGHTS.basis);
  const base: Record<string, number> = {};
  const missing: { id: string; why: string }[] = [];
  for (const bandRow of PARAM_RANGE_BANDS) {
    if (!bandRow.id.startsWith(AFFECTION_PREFIX)) continue; // 维集按前缀取（`aff_drift_band` 不在 PARAM_RANGE_BANDS ⇒ 天然排除）
    const row = AFFECTION_WEIGHTS.rows.find((x) => x.d === bandRow.id);
    if (row === undefined) throw new Error(`[preset-gen:affection] 感情维「${bandRow.id}」在权重矩阵里无行（缺项不默认）`);
    const mainTerm = row.terms.find((x) => x.role === 'main');
    if (mainTerm === undefined) {
      // 〔H254〕**行无 main ⇒ 该维不出值、点名**（改前此处抛错 ⇒ 六维一个都拿不到，产品派生视图整块抛）。
      // 不补主项、不按 0／0.5 顶：缺的是「哪一列、方向、量级」的依据（数据件 `rows[].basisNote` 已登记为下游待定）。
      missing.push({ id: bandRow.id, why: `权重行无 role=main（现 ${String(row.terms.length)} 条全为 correction）⇒ 主项主导式算不出份额；补主项需「哪一列／方向／量级」的依据，本件不编` });
      continue;
    }
    const mainAbs = Math.abs(mainTerm.w);
    const sumCorr = row.terms.filter((x) => x.role === 'correction').reduce((acc, x) => acc + Math.abs(x.w), 0);
    if (!(mainAbs + sumCorr < 1)) throw new Error(`[preset-gen:affection] 「${bandRow.id}」|w_m|+Σ|w_k|=${String(mainAbs + sumCorr)} ≥ 1 ⇒ 乘性因子上界会把份额顶到 clamp 端（＝把「顶 ±1」换成「顶 ±band」），不满足「不顶天」`);
    const s = weightedShare(row, t, basisTags);
    const value = bandRow.low < 0 ? band * (2 * s - 1) : bandRow.low + (floor + (band - floor) * s) * (bandRow.high - bandRow.low);
    if (!(value > bandRow.low && value < bandRow.high)) throw new Error(`[preset-gen:affection] 「${bandRow.id}」基础值 ${String(value)} 触到区间端点 [${bandRow.low},${bandRow.high}]（顶天/贴底 ⇒ 感情只能单向漂移）`);
    base[bandRow.id] = value;
  }
  for (const row of AFFECTION_WEIGHTS.rows) if (base[row.d] === undefined && !missing.some((m) => m.id === row.d)) throw new Error(`[preset-gen:affection] 矩阵行「${row.d}」不是感情维（不在 PARAM_RANGE_BANDS 且带 ${AFFECTION_PREFIX} 前缀）`);
  return { base, missing, version: PRESET_GEN_VERSION };
}
/** 生成时自检入口（可重跑）：式子形状／键即查 ＋ 全极性网格 `2^轴数` 逐条走真实生成路径，任一条端点不对齐即抛错点名。 */
export function auditEndpointAlignment(): { readonly params: number; readonly combos: number; readonly checked: number } {
  DATA.formulas.forEach((f) => { if (FORMS.indexOf(f.form) < 0) throw new Error(`[preset-gen:endpoint] 式子「${f.paramId}」形状「${String(f.form)}」不在 v3 契约 ${FORMS.join('／')} 内`); if (ORIENTS.indexOf(f.orientation) < 0) throw new Error(`[preset-gen:endpoint] 式子「${f.paramId}」取向「${String(f.orientation)}」不在 ${ORIENTS.join('／')} 内`); for (const key of HANDWRITTEN_KEYS) if (Object.prototype.hasOwnProperty.call(f, key)) throw new Error(`[preset-gen:endpoint] 式子「${f.paramId}」带手写端点字段「${key}」——端点只许从参数区间取（minOf／maxOf）`); scaleOf(f); });
  const axisCount = DATA.axes.length;
  const params = DATA.axes.reduce((acc, a) => acc + a.paramIds.length, 0) + DATA.formulas.filter((f) => f.form !== 'band').length;
  let combos = 0, checked = 0;
  for (let mask = 0; mask < 2 ** axisCount; mask += 1) {
    const bits = DATA.axes.map((_, index): Pole => ((mask >> index) & 1) === 1 ? 'R' : 'L');
    checked += Object.keys(valuesFrom(bitsToNorm(bits))).length; combos += 1;
  }
  return { params, combos, checked };
}
export const ENDPOINT_AUDIT = auditEndpointAlignment(); // 装载即自检：不过就**不许生成**（fail loud，不静默降级）
/** 无极偏移：方向锁在预设一侧；|gain|＝1 取端点、0 退区间中点、>1 钳端点；**越零 ⇒ 抛错（不钳）**。 */
export function applyGain(values: Readonly<Record<string, PresetValue>>, gains: Readonly<Record<string, number>>, bits: readonly Pole[]): Record<string, PresetValue> {
  const migrated = migrateLegacyBits(bits); // 〔H259〕10 位存量 classId：只取前 8 位（S1–S8）后按原口径算
  const norm = bitsToNorm(migrated);
  DATA.axes.forEach((axis, index) => {
    const outward = (migrated[index] === 'R' ? axis.poles.right : axis.poles.left).endpoint === 'max' ? 1 : -1;
    const gain = gains[axis.id] ?? 0;
    if (!Number.isFinite(gain)) throw new Error(`[preset-gen] 轴「${axis.id}」增益非有限数：${String(gain)}`);
    if (gain * outward < 0) throw new Error(`[preset-gen] 轴「${axis.id}」增益 ${String(gain)} 越零：预设侧 ${migrated[index]} 只能朝退回中点方向偏移`);
    const base = normOf(axis.paramIds[0], values[axis.paramIds[0]]);
    if ((migrated[index] === 'R' && base < 0.5) || (migrated[index] === 'L' && base > 0.5)) throw new Error(`[preset-gen] 轴「${axis.id}」输入值不在预设 ${migrated[index]} 侧（归一化轴位 ${String(base)}）`);
    norm[axis.id] = 0.5 + (base - 0.5) * Math.min(1, Math.abs(gain));
  });
  return valuesFrom(norm);
}
