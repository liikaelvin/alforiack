/**
 * core/init/persona-params.ts —— 〔R68〕**把落盘的人格轴位供成增益链要的那份 `personaParams`**
 *
 * ## 病根（R66 静态审查 A3／`pipeline.ts:1227`）
 * act 档的「增益」是两半：`D 性格 × E 关系`。关系那一半有补给（断面 `character.affection` 的当前值），
 * **性格那一半永远空**：`core/pipeline.ts:1234` 读 `deps.personaParams`，而它的唯一产出
 * （`core/init/runtime-params.ts:399 runtimeParamsOf`）在 `app/src` 里 **0 调用点** ⇒ 同一句话
 * 对冷淡型与黏人型推得一样多。
 *
 * ## 本件做什么（只做一次对照，不换算数值）
 * ```
 * initParams.personaAxes（`P1`…`P5` → 轴位 t∈[0,1]，R50 落盘的那一份）
 *   ⇒ { per_volatility, per_openness, per_conscientiousness, per_possessiveness, per_recovery }
 * ```
 * - **形状**：`core/act-modulate.ts:modulationOfAct` 吃的是 `Record<per_*, number>`，并按
 *   `parameters.json` 的区间把它归一成轴位 `t`。`per_*` 的区间就是 `[0,1]`（`app/data/parameters.json`）
 *   ⇒ **轴位 t 就是参数值**，本件不做任何换算（不缩放、不加偏移、不夹）。
 * - **对照表**只有一处产出：`core/init/persona-endpoints.ts:personalityAxisParamsOfPreset`（＝`preset-axis.json`）。
 * - **缺就报缺，不拿中性值顶**：某根轴没有轴位／不是有限数／越出 `[0,1]` ⇒ **不写这个 `per_*`**，
 *   逐条记进 `missing`（增益链那边会自己把它记成「参数 per_xxx 无值」，`gainByDim` 里该轴不参与）。
 * - 零 I/O、不读时钟：轴位由调用方给（入口从断面 `initParams` 读）。
 */
import { personalityAxisParamsOfPreset } from './persona-endpoints.js';

/** 轴 id → 参数 id 的对照（装载一次；来源 `preset-axis.json:personalityAxes[]`）。 */
export const PERSONALITY_AXIS_PARAMS: readonly { readonly axis: string; readonly param: string }[] = personalityAxisParamsOfPreset();

/** 一个没有供上的轴（写清为什么，不静默跳过）。 */
export interface PersonaParamMissing {
  readonly axis: string;
  readonly param: string;
  readonly why: string;
}

/** 供给读数：供上了几项、哪几项缺（缺项**不出现**在 `params` 里，不拿 0.5 顶）。 */
export interface PersonaParamsSupply {
  readonly params: Readonly<Record<string, number>>;
  readonly missing: readonly PersonaParamMissing[];
  /** 这一份是从哪儿来的（读数用）。 */
  readonly source: string;
}

/**
 * **轴位 ⇒ `personaParams`**（纯函数）。
 * @param personaAxes 断面 `initParams.personaAxes`（`P1`…`P5` → t）；`null` ⇒ 一项都不供、逐轴记缺。
 */
export function personaParamsOfInitAxes(
  personaAxes: Readonly<Record<string, number>> | null,
  source = 'initParams.personaAxes（断面顶层，R50 落盘的那一份）',
): PersonaParamsSupply {
  const params: Record<string, number> = {};
  const missing: PersonaParamMissing[] = [];
  for (const row of PERSONALITY_AXIS_PARAMS) {
    if (personaAxes === null) {
      missing.push(Object.freeze({ axis: row.axis, param: row.param, why: `${source} 没有（断面缺 initParams）⇒ 该轴不供（不拿中性值顶）` }));
      continue;
    }
    const raw = personaAxes[row.axis];
    if (raw === undefined) {
      missing.push(Object.freeze({ axis: row.axis, param: row.param, why: `${source} 里没有轴 ${row.axis}（缺就报缺，不拿中性值顶）` }));
      continue;
    }
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      missing.push(Object.freeze({ axis: row.axis, param: row.param, why: `${source}.${row.axis} 不是有限数：${String(raw)}（缺就报缺，不拿中性值顶）` }));
      continue;
    }
    if (raw < 0 || raw > 1) {
      missing.push(Object.freeze({ axis: row.axis, param: row.param, why: `${source}.${row.axis}=${String(raw)} 越出轴位 [0,1]（增益链按 parameters.json 区间归一，越界会被它抛；这里先如实不供，不夹）` }));
      continue;
    }
    params[row.param] = raw;
  }
  return Object.freeze({
    params: Object.freeze(params),
    missing: Object.freeze(missing),
    source,
  });
}
