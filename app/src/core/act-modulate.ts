/**
 * core/act-modulate.ts —— 行为推动量的**人格/关系调制**（D/E 两张矩阵）
 *
 * 数据件（〔H237·单 B〕**逐维**版）：
 *   `app/data/act-persona.json`（D：**〔H259〕4 性格轴 × 2 端 × 7 行为 × 8 情绪维**：P1 情绪波动／P3 开放／P4 尽责／P5 吃醋；
 *     旧 P2 爆↔隐、旧 P3 话量、旧 P7 宽恕三行已移除——前两者迁表达层 E1／E2，后者并入 P2-回落＋记忆）
 *   `app/data/act-relation.json`（E：6 关系轴 × 2 端 × 7 行为 × 8 情绪维）
 * 口径（逐字取自数据件 `_interp`）：**逐格**插值
 *   `c_d(t) = lowEnd[act][d] + t·(highEnd[act][d] − lowEnd[act][d])`；
 *   `t`＝该轴参数的归一化轴位（`(value−min)/(max−min)`，区间读 `app/data/parameters.json`）。
 *   **未出现的格＝1.0（无作用）**：该轴不治理该维，或该行为在该维本就不产生推动量
 *   （v1 一格系数会顺带放大噪声维；v2 只落在真有推动量的那几维）。
 * 语义：**逐维乘性增益**（不是「染色」——染色是加性、白加黑只会变灰）：
 *   `增益_d = 1 + Σ_轴(系数_d − 1)`；`最终推动量_d = clamp(基线_d × 增益_d, 矩阵口径界)`
 *   ⇒ 关系/人格可以把某一维的推动量放大到饱和（能到「黑」），这是加性染色做不到的。
 *   多轴**不连乘**（12 轴各 1.5 连乘 ⇒ 129 倍，没有意义）；按「这一维多推多少」逐维相加。
 *   **总闸自 H237 作废**：v1 把总乘子钳到 [0.3, 2.0]，v2 不设上限（极端就是极端）。
 *   仍保留的是**矩阵口径界**（推动维 ±1、惊讶 0…1）——那是数据口径，不是增益闸。
 *
 * ⚠️ 纪律：
 *  - 参数**缺值** ⇒ 该轴**跳过并登记** `skipped`（原因点名），**不按 0.5 顶、不静默略过**；
 *  - 轴位越界 ⇒ 抛错点名（参数不在区间内说明数据坏了，不 clamp 掩盖）；
 *  - 同一轴同一行为的两端**键集不一致** ⇒ 抛错点名（插值缺一端＝数据坏了）；
 *  - 出现未登记情绪维 ⇒ 抛错点名。
 *
 * 〔H238·单 P7 → H262 删〕**翻旧账旁路已删**（`rehashBoostOfAct`／`applyRehashBoost`／`RehashBoost` 类型
 * 与数据件的 `rehashModifier` 块一并移除）。所有者裁定：翻旧账由模型自己检索，软件不负责
 * ⇒ 本件只做「人格 × 关系逐维增益」，推动量的乘法只剩这一道。
 *
 * 〔H240·返工〕**中值中性**（不变量）：`per_forgiveness = 0.5` 必须与**完全不传** `per_forgiveness`
 * 逐字节同读数。落地方式是两处都改用 `coefficientAt`：
 *  - 声明了 `neutralAt: 0.5` 的轴／旁路表（H259 后数据件里已无；机制保留）走**净偏离式** `c(t) = 1 + (2t−1)·δ`，
 *    中点**精确**为 1.0（不靠浮点凑），端点仍＝数据件的 low／high；
 *  - 未声明的（现 D 表 4 根 P 轴、E 张关系轴）保持原线性式一格未改。
 * 装载时 `assertAxisFile` 校验「两端关于中性点对称」，不对称直接抛（不给读数留隐患）。
 *
 * 〔H242〕**模块顶层零 I/O**：三个数据件（`act-persona.json`／`act-relation.json`／`parameters.json`）改由
 * 初始化一侧一次性装载成 `ActData`（`core/init/act-data.ts:loadActData`），本件的入口多收一份 `ActData`。
 * `import` 本件不再读任何文件；缺 `ActData` ⇒ 抛错点名（不静默回退、不内置默认值）。
 * 中值中性的结构校验（原 `checkNeutralOf`，现名 `assertAxisFile`）改为**装载口调用**：判据与错误原文一字未改。
 *
 * 〔H259·四层拆分〕**轴清单跟随**：D 表的轴由 7 根重排为 4 根（P1 波动／P3 开放／P4 尽责／P5 吃醋）；
 * 旧 P2（爆↔隐）拆给 E1 表达层与 P2-回落（λ），旧 P3（话量）迁 E2 表达层，旧 P7（宽恕）并入 P2-回落＋记忆。
 * 本件**代码路径一字未改**（轴一律按数据件的 `axes[]` 走，不写死清单）。
 * 〔H262〕`rehashModifier` 块与它的读码（`rehashBoostOfAct`／`applyRehashBoost`）整块删除：数据件里已无该块，
 * 代码侧也不再保留「等将来再用」的空旁路。
 */
import { matrixRowOf } from './act-judge.js';
import type { ActAxis as Axis, ActAxisFile as AxisFile, ActData } from './init/act-data.js';

export const ACTS = ['露', '给', '要', '挡', '攻', '退', '平'] as const;
export type ActId = (typeof ACTS)[number];

/** 八情绪维（与 `act-weights.json` 行键、`emotion10.ts` 推动键同名）。 */
export const ACT_DIMS = ['d_joy', 'd_sadness', 'd_acceptance', 'd_disgust', 'd_fear', 'd_anger', 'd_relief', 'surprise'] as const;
export type ActDim = (typeof ACT_DIMS)[number];
const DIM_SET: ReadonlySet<string> = new Set<string>(ACT_DIMS);

/** 〔H242〕缺数据件 ⇒ 抛错点名（初始化侧没装 / 没往下传）。 */
function requireActData(data: ActData | undefined): ActData {
  if (data === undefined) {
    throw new Error('act-modulate：缺 ActData 数据件（app/data/act-persona.json／app/data/act-relation.json／app/data/parameters.json 未装载）⇒ 由初始化侧 loadActData(root) 装载后注入，本件不读盘、不内置默认值');
  }
  return data;
}

/**
 * 〔H240·返工〕**一格系数的轴内插值**（本件唯一调用点：D/E 矩阵的 `axisFactorsOf`；H262 之前还与旁路
 * `rehashBoostOfAct` 共用，那条旁路已删）。
 *
 *  - 未声明 `neutralAt`（现全部轴）⇒ **两端线性**：`c(t) = low + t·(high − low)`（H237／H238 原口径，一字未改）；
 *  - 声明了 `neutralAt = 0.5`（H259 后数据件里已无轴声明；旧 P7 用过）⇒ **净偏离式**：`c(t) = 1 + (2t − 1)·δ`、`δ = (high − low)/2`
 *    ⇒ `t = 0.5` 时 `2t−1` 精确为 0、`c = 1` **逐位**成立（与端值的浮点表示无关，不靠端值凑巧凑出 1）。
 *    端值仍按数据件写（`low = 1 − δ`、`high = 1 + δ`），装载时校验其对称性（见 `assertAxisFile`）。
 *
 * 语义差别只在「中值」：线性式在 `t = 0.5` 落 `(low+high)/2`（≠1 就会把「不传参数」与「传中点」掰成两种行为），
 * 净偏离式把中点钉死在中性 1.0。端点两端的行为**不变**（`t=0/1` 仍是 low／high，差 ≤1 ulp）。
 */
function coefficientAt(
  neutralAt: number | undefined,
  low: number,
  high: number,
  t: number,
  where: string,
): number {
  if (neutralAt === undefined) return low + t * (high - low);
  if (neutralAt !== 0.5) {
    throw new Error(`act-modulate：${where} 的 neutralAt=${String(neutralAt)} 不受支持（只支持 0.5 ＝参数区间中点；净偏离式 c(t)=1+(2t−1)·δ 只在 t=0.5 精确退化为 1）`);
  }
  const deviation = (high - low) / 2;
  return 1 + (2 * t - 1) * deviation;
}

/**
 * 〔H240·返工〕**中值中性**的结构校验：声明了 `neutralAt` 的轴，两端必须关于中性点对称
 * （`(low + high)/2 = 1`，即 `low + high = 2`，容差 1e-12）。不对称 ⇒ **装载即抛**（数据坏了不 clamp 掩盖，
 * 也不等读数对不上才发现）。未声明 `neutralAt` 的轴不在此列——它们不承诺中点中性。
 *
 * 〔H262〕原来紧跟其后的 `rehashModifier` 二段校验随 `rehash` 旁路一并删除。
 */
export function assertAxisFile(file: AxisFile, label: string): void {
  const tol = 1e-12;
  const symmetricAboutNeutral = (low: number, high: number): boolean => Math.abs(low + high - 2) <= tol;
  for (const axis of file.axes) {
    if (axis.composition !== undefined && axis.composition !== 'additive' && axis.composition !== 'multiplicative') {
      throw new Error(`act-modulate：${label} 轴 ${axis.id} 的 composition=${String(axis.composition)} 未登记（合法：additive／multiplicative）`);
    }
    if (axis.composition === 'multiplicative' && axis.neutralAt !== 0.5) {
      throw new Error(`act-modulate：${label} 轴 ${axis.id} 声明了 composition='multiplicative' 却没声明 neutralAt=0.5（连乘轴必须在参数中点逐位中性，否则中值不等于「不传参数」）`);
    }
    if (axis.neutralAt === undefined) continue;
    if (axis.neutralAt !== 0.5) {
      throw new Error(`act-modulate：${label} 轴 ${axis.id} 的 neutralAt=${String(axis.neutralAt)} 不受支持（只支持 0.5）`);
    }
    for (const act of new Set([...Object.keys(axis.lowEnd), ...Object.keys(axis.highEnd)])) {
      const lo = axis.lowEnd[act] ?? {};
      const hi = axis.highEnd[act] ?? {};
      for (const dim of Object.keys(lo)) {
        const h = hi[dim];
        if (typeof h !== 'number') continue;                       // 键集不一致由 axisFactorsOf 抛，这里不抢口径
        const l = lo[dim] as number;
        if (!symmetricAboutNeutral(l, h)) {
          throw new Error(`act-modulate：${label} 轴 ${axis.id} 行为「${act}」维「${dim}」两端 ${String(l)}／${String(h)} 不关于中性点 0.5 对称（low+high 应为 2）⇒ 中值不中性`);
        }
      }
    }
  }
}

export interface ModulationResult {
  /** **逐维增益**（键＝`ACT_DIMS`；未出现的维＝1.0）：>1 放大该维、<1 抑制。 */
  readonly gainByDim: Readonly<Record<string, number>>;
  /** 读数用：**主推维**（该行为基线推动量绝对值最大的那一维）的增益。 */
  readonly factor: number;
  /** 读数用：`factor − 1`。 */
  readonly gainExcess: number;
  /** 主推维名（全 0 行＝「平」⇒ null）。 */
  readonly dominantDim: string | null;
  readonly applied: readonly {
    readonly axis: string;
    readonly param: string;
    readonly t: number;
    /** 该轴在该行为上的逐维系数组（只列填了的格）。 */
    readonly factors: Readonly<Record<string, number>>;
  }[];
  /** 跳过的轴与原因（缺值 / 参数未登记）。 */
  readonly skipped: readonly { readonly axis: string; readonly param: string; readonly why: string }[];
}

/** 归一化轴位 t；参数缺值 ⇒ 不抛，交由调用方登记。 */
function axisPosition(param: string, values: Readonly<Record<string, number>>, data: ActData): { readonly t: number } | { readonly why: string } {
  const raw = values[param];
  if (raw === undefined) return { why: `参数 ${param} 无值` };
  if (!Number.isFinite(raw)) return { why: `参数 ${param} 非有限数` };
  const range = requireActData(data).ranges.get(param);
  if (range === undefined) return { why: `parameters.json 未登记 ${param}（无区间，无法归一）` };
  // ⚠️ `range === null`（`parameters.json` 里未标定区间的 5 行）⇒ 这里与改前**同一动作**：解构即抛、不 clamp 掩盖。
  const [lo, hi] = range as readonly [number, number];
  if (!(hi > lo)) return { why: `参数 ${param} 区间非法 [${String(lo)}, ${String(hi)}]` };
  const t = (raw - lo) / (hi - lo);
  if (t < -1e-9 || t > 1 + 1e-9) throw new Error(`act-modulate：${param} 的值 ${String(raw)} 越出区间 [${String(lo)}, ${String(hi)}]（不 clamp 掩盖）`);
  return { t: Math.min(1, Math.max(0, t)) };
}

/** 一个轴在该行为上的**逐维**系数（未填的维不出现；两端键集必须一致）。 */
function axisFactorsOf(axis: Axis, t: number, act: ActId): Readonly<Record<string, number>> {
  const lo = axis.lowEnd[act] ?? {};
  const hi = axis.highEnd[act] ?? {};
  const out: Record<string, number> = {};
  for (const d of Object.keys(lo)) {
    if (!(d in hi)) throw new Error(`act-modulate：轴 ${axis.id} 行为「${act}」维「${d}」只在 lowEnd 有值（两端键集不一致）`);
  }
  for (const d of Object.keys(hi)) {
    if (!(d in lo)) throw new Error(`act-modulate：轴 ${axis.id} 行为「${act}」维「${d}」只在 highEnd 有值（两端键集不一致）`);
    if (!DIM_SET.has(d)) throw new Error(`act-modulate：轴 ${axis.id} 出现未登记情绪维「${d}」（合法：${ACT_DIMS.join('/')}）`);
    const l = lo[d] as number;
    const h = hi[d] as number;
    if (!Number.isFinite(l) || !Number.isFinite(h)) throw new Error(`act-modulate：轴 ${axis.id} 行为「${act}」维「${d}」端值非有限数`);
    out[d] = coefficientAt(axis.neutralAt, l, h, t, `轴 ${axis.id} 行为「${act}」维「${d}」`);
  }
  return out;
}

/** 该行为的主推维＝基线推动量绝对值最大的那一维（全 0 行 =「平」⇒ null）。 */
function dominantDimOf(act: ActId, data: ActData): string | null {
  const row = matrixRowOf(act, data);
  let best: string | null = null;
  let bestAbs = 0;
  for (const [dim, v] of Object.entries(row)) {
    if (!DIM_SET.has(dim)) continue;
    const a = Math.abs(v);
    if (a > bestAbs) { bestAbs = a; best = dim; }
  }
  return bestAbs === 0 ? null : best;
}

/**
 * 计算调制。
 * @param personaValues 性格参数现值（`per_*`）；缺 ⇒ 对应轴跳过
 * @param relationValues 关系参数现值（`aff_*`）；缺 ⇒ 对应轴跳过
 */
export function modulationOfAct(
  act: ActId,
  personaValues: Readonly<Record<string, number>>,
  relationValues: Readonly<Record<string, number>>,
  data: ActData,
): ModulationResult {
  const loaded = requireActData(data);
  const applied: { axis: string; param: string; t: number; factors: Record<string, number> }[] = [];
  const skipped: { axis: string; param: string; why: string }[] = [];
  // **逐维增益口径**：每轴贡献「这一维多推多少」＝(c_d − 1)，逐维相加（不连乘，避免指数膨胀）。
  // ⚠️ 这不是「染色」：染色是加性、有天花板；增益是乘性、可把推动量放大到饱和。
  //
  // 〔H240·返工〕**唯一的连乘例外**：轴自己声明 `composition: 'multiplicative'`（H259 后数据件里已无轴声明）时，
  // 它的系数**不进这个求和**，而是在求和结果上**再乘一道**（`gain = (1+Σ(c−1)) × Π c`）。理由见数据件
  // 旧 `act-persona.json:axes[P7]._composition`（已随 H259 移除）：道歉是「整笔账销不销」，不是「多推多少」；
  // 机制保留给将来需要「整笔销账」的轴，D 表现有 4 根都是加和口径。
  // 逐维乘子在 `t = neutralAt` 时**精确**为 1.0 ⇒ 中值仍逐位中性（不变量不受影响）。
  const excessByDim: Record<string, number> = {};
  const productByDim: Record<string, number> = {};
  for (const [file, values] of [[loaded.persona, personaValues], [loaded.relation, relationValues]] as const) {
    for (const axis of file.axes) {
      const pos = axisPosition(axis.param, values, loaded);
      if ('why' in pos) {
        skipped.push({ axis: axis.id, param: axis.param, why: pos.why });
        continue;
      }
      const factors = axisFactorsOf(axis, pos.t, act);
      applied.push({ axis: axis.id, param: axis.param, t: pos.t, factors });
      if (axis.composition === 'multiplicative') {
        for (const [dim, c] of Object.entries(factors)) productByDim[dim] = (productByDim[dim] ?? 1) * c;
      } else {
        for (const [dim, c] of Object.entries(factors)) excessByDim[dim] = (excessByDim[dim] ?? 0) + (c - 1);
      }
    }
  }
  const gainByDim: Record<string, number> = {};
  for (const dim of ACT_DIMS) {
    // 乘子缺省 1.0 ＝不连乘（加和口径一字未改）；`× 1` 在 IEEE 下是恒等 ⇒ 声明了 `composition`
    // 的轴在 t=0.5（乘子精确 1.0）时与本单之前**逐位**同读数。
    gainByDim[dim] = (1 + (excessByDim[dim] ?? 0)) * (productByDim[dim] ?? 1);
  }
  const dominantDim = dominantDimOf(act, loaded);
  const factor = dominantDim === null ? 1 : (gainByDim[dominantDim] as number);
  return { gainByDim, factor, gainExcess: factor - 1, dominantDim, applied, skipped };
}

/** 最终推动量＝基线 × **逐维**增益（每维独立 clamp 到矩阵口径；可饱和）。 */
export function applyModulation(
  push: Readonly<Record<string, number>>,
  mod: ModulationResult,
): Readonly<Record<string, number>> {
  const out: Record<string, number> = {};
  for (const [dim, v] of Object.entries(push)) {
    const bounds = dim === 'surprise' ? [0, 1] : [-1, 1];
    const gain = mod.gainByDim[dim] ?? 1;           // 未列＝1.0（无作用），不按 0 顶
    const amplified = v * gain;                     // 乘性增益：允许被放大到口径界（能到「黑」）
    out[dim] = Math.min(bounds[1] as number, Math.max(bounds[0] as number, amplified));
  }
  return out;
}

/* 〔H262〕**翻旧账旁路整块删除**：`RehashBoost` 类型、`rehashBoostOfAct`、`applyRehashBoost` 都不在了。
 * 原先挂哪儿：数据件 `act-persona.json:rehashModifier`（H259 已删）＋ `pipeline.ts` 的 act 档
 * （`rehashOf` 判句、`rehash && act === '攻'` 时对推动量再乘一次）。
 * 现在没了，读数里也不再有 `actRehash` 那一格 ⇒ 攻的行为推动量只剩
 * 「矩阵行 × 力度 × 确定性 × 人格/关系逐维增益」这一条链路。*/
