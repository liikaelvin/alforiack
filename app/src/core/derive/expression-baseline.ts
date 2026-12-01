/**
 * core/derive/expression-baseline.ts —— **表达基线的现算入口**（B1 派生视图用；纯搬口径，不新增数值）
 *
 * 口径出处（逐项与 `cli/init-first.ts` 的私有 `baselineOf` 同一条，**不是新算法**）：
 * - 驱动源＝**静息侧**读数：情绪静息值（`preset-gen:restingOf(bits)` 的产出）＋其 VAD 三量
 *   （`emo_valence`／`emo_ambivalence` 由 `mass` ＋ `CONSTRUCTED_PN_WEIGHTS` 算；`emo_arousal` 取
 *   `app/data/vad-loads.json` 的 `_meta.baseline.arousal_resting`）＋感情**预设**六维 `aff_*`（**不是** `affectionBase`；
 *   `app/reports/d6-init-audit.md` §6 R2 已记该驱动源错位，本件**照现状搬，不改口径**）；
 * - 两趟：先算自我暴露，再把它回填成句长的驱动 `exp_self_disclosure`；
 * - `w_{D,k}` 未载 ⇒ `weights: null`（等分权重，由 `expression-derivation.ts` 的构造式给）。
 *
 * 为什么此处另写一份：`cli/init-first.ts:baselineOf` **未导出**，且本单写域不含 `cli/**`
 * ⇒ 只能同口径搬写到 `core/derive/**`。两份若漂移，`_tmp/b1/compare.mjs` 的逐字对账会立刻红。
 * 纯函数（除缺省读 VAD 数据件外无 I/O；`vadRestingArousal` 可注入 ⇒ 自测与被 main 调用时无需读盘）。
 */
import { readVadLoads } from '../../adapters/vad-loads.js';
import { CONSTRUCTED_PN_WEIGHTS } from '../compile/derived-current.js';
import { emotionStrengthOf, expressionBaselineOf, type ExpressionBaselineResult } from '../expression-derivation.js';
import { mass, NEGATIVE_DIMENSIONS, POSITIVE_DIMENSIONS } from '../numeric/vad.js';
import type { PresetValue } from '../init/preset-gen.js';

/** 现算依赖：VAD 唤醒基线（`_meta.baseline.arousal_resting`）。缺省⇒读同一数据件；显式给⇒零读盘。 */
export interface ExpressionBaselineDeps {
  readonly vadRestingArousal?: number;
}

/** `values` 里某前缀的**数值**项（与 `cli/init-first.ts:numeric` 同一取数口径；档位形如 `aff_drift_band` 天然排除）。 */
function numericOf(values: Readonly<Record<string, PresetValue>>, prefix: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [id, value] of Object.entries(values)) if (id.startsWith(prefix) && typeof value === 'number') out[id] = value;
  return out;
}

/**
 * **表达基线现算**：`presetValues`（预设 26 值）＋`resting`（情绪静息 9 维）⇒ 五标量＋句长区间＋gaps＋pending。
 * 缺驱动源（效价质量算不出／缺键）⇒ **抛**（`mass` 的 undetermined 在此转成抛错，不默认、不按 0 顶）。
 */
export function expressionBaselineFrom(
  presetValues: Readonly<Record<string, PresetValue>>,
  resting: Readonly<Record<string, number>>,
  deps: ExpressionBaselineDeps = {},
): ExpressionBaselineResult {
  const restingArousal = deps.vadRestingArousal ?? readVadLoads().resting;
  if (typeof restingArousal !== 'number' || !Number.isFinite(restingArousal)) {
    throw new Error(`[derive/expression-baseline] VAD 唤醒基线不是有限数：${String(restingArousal)}（缺项报错，不默认）`);
  }
  const positive = mass(POSITIVE_DIMENSIONS, resting, CONSTRUCTED_PN_WEIGHTS);
  const negative = mass(NEGATIVE_DIMENSIONS, resting, CONSTRUCTED_PN_WEIGHTS);
  if (positive.status === 'undetermined') throw new Error(`表达基线驱动源缺：效价正向质量算不出（${positive.reason}）——不默认`);
  if (negative.status === 'undetermined') throw new Error(`表达基线驱动源缺：效价负向质量算不出（${negative.reason}）——不默认`);
  const upstream: Record<string, number> = {
    ...numericOf(presetValues, 'aff_'), ...resting,
    emo_valence: positive.value - negative.value, emo_ambivalence: Math.min(positive.value, negative.value), emo_arousal: restingArousal,
  };
  const first = expressionBaselineOf({ weights: null, upstream, emotionStrength: emotionStrengthOf(upstream) });
  const filled: Record<string, number> = { ...upstream, exp_self_disclosure: first.profile.selfDisclosure };
  return expressionBaselineOf({ weights: null, upstream: filled, emotionStrength: emotionStrengthOf(filled) });
}
