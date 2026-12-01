/**
 * core/prompt/budget.ts —— **模型档位 ＋ 三处额度**（U1 统一调用层第 1 件）
 *
 * ## 出处（数值一个字不是本件定的）
 * 《提示词口径（原规格文件已删，以此处与 kinds.ts 为准）》 §3.6「三处额度」表：
 * | 额度 | 本地 | 云端 | 名单外 |
 * |---|---|---|---|
 * | `inputBudgetChars`（材料总字数上限） | 1600 | 6000 | 1600＋记 gaps |
 * | `reserveChars`（留给输出） | 400 | 1200 | 400 |
 * | `maxReplyChars`（输出硬上限） | 150 | 400 | 150 |
 * 唯一事实源＝`app/data/model-limits.json`：**本件只读、不写死任何数字**，缺键即点名抛错（不补默认）。
 *
 * ## 文档未载的两处，照实标（不自定）
 * 1. **云端模型名册未载**：§3.6 只写「云端路由」，没给模型名 ⇒
 *    - `models` 里登记的（本地两例，§3.5 表逐字）按名册判档；
 *    - **云端须由调用方显式声明档位**（`resolveLimits(table, model, 'cloud')`）；
 *    - 名册外且未声明 ⇒ **按本地档 ＋ `gaps` 记型号**（§3.6 原文「名单外按本地并记 gaps」）。
 * 2. **`maxReplyChars` 两处冲突**：§3.5 表写本地 60／云端 200，§3.6 表写本地 150／云端 400。
 *    本件取 **§3.6**（任务简报同值）；§3.5 那一处**待订正**，已登记在本单报告，团队不代裁。
 *
 * ## 纯函数纪律
 * 只读一个 JSON 文件，不写盘、不取 `Date.now()`、不含可求值副作用。
 */
import { readFileSync } from 'node:fs';

/** 档位表文件（仓根相对写法，与 `CREED_CAP_FILE` 同形）。 */
export const MODEL_LIMITS_FILE = 'app/data/model-limits.json';
/** 档位二分；**第三「档」＝名单外**由 `resolveLimits` 派生（按本地档＋gaps），不单列。 */
export type ModelTier = 'local' | 'cloud';
export const MODEL_TIERS: readonly ModelTier[] = ['local', 'cloud'];

/** 一档的三处额度（字段名逐字取 §3.6 表）。 */
export interface TierLimits {
  readonly label: string;
  readonly examples: readonly string[];
  readonly inputBudgetChars: number;
  readonly reserveChars: number;
  readonly maxReplyChars: number;
}

/** 整张档位表。 */
export interface ModelLimitsTable {
  readonly file: string;
  readonly fallback: ModelTier;
  readonly tiers: Readonly<Record<ModelTier, TierLimits>>;
  /** 模型名（小写）→ 档位；名单外不在此表。 */
  readonly models: Readonly<Record<string, ModelTier>>;
}

/** 一次解析的结果（`gaps` 非空＝这一档不是名册给的）。 */
export interface ResolvedLimits {
  readonly model: string;
  readonly tier: ModelTier;
  /** 档位由调用方显式声明（云端唯一来路）。 */
  readonly declared: boolean;
  /** 模型名在 `models` 名册里。 */
  readonly known: boolean;
  readonly limits: TierLimits;
  readonly gaps: readonly string[];
}

const bagOf = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

/** 取一个**正整数**额度；缺键／非正整数 ⇒ 点名抛错（不补默认值）。 */
function positiveInt(bag: Record<string, unknown>, key: string, where: string): number {
  const value = bag[key];
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new Error(`[prompt] 额度缺依据：${where} 的 ${key} 必须是正整数，实得 ${JSON.stringify(value) ?? 'undefined'}`);
  }
  return value;
}

const textOf = (bag: Record<string, unknown>, key: string, where: string): string => {
  const value = bag[key];
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`[prompt] 档位表缺文本：${where} 的 ${key}`);
  return value;
};

/** 读一档（三处额度全要，缺一即抛）。 */
function tierOf(root: Record<string, unknown>, tier: ModelTier, file: string): TierLimits {
  const bag = bagOf(root[tier]);
  if (bag === null) throw new Error(`[prompt] 档位表缺档：${file} 的 tiers.${tier}`);
  const where = `${file} 的 tiers.${tier}`;
  const examples = bag['examples'];
  if (!Array.isArray(examples) || examples.some((item) => typeof item !== 'string')) {
    throw new Error(`[prompt] 档位表 examples 不是字符串数组：${where}`);
  }
  return Object.freeze({
    label: textOf(bag, 'label', where),
    examples: Object.freeze([...(examples as string[])]),
    inputBudgetChars: positiveInt(bag, 'inputBudgetChars', where),
    reserveChars: positiveInt(bag, 'reserveChars', where),
    maxReplyChars: positiveInt(bag, 'maxReplyChars', where),
  });
}

/** 读 `models`（值必须是合法档位；空表合法——那样每个模型都得显式声明档位）。 */
function modelsOf(root: Record<string, unknown>, file: string): Readonly<Record<string, ModelTier>> {
  const bag = bagOf(root['models']);
  if (bag === null) throw new Error(`[prompt] 档位表缺 models 对象：${file}`);
  const out: Record<string, ModelTier> = {};
  for (const [name, tier] of Object.entries(bag)) {
    if (tier !== 'local' && tier !== 'cloud') throw new Error(`[prompt] 档位表 models.${name} 不是合法档位：${JSON.stringify(tier)}`);
    if (name.trim() === '') throw new Error(`[prompt] 档位表 models 里有空模型名：${file}`);
    out[name.toLowerCase()] = tier;
  }
  return Object.freeze(out);
}

/** 读整张档位表。缺档／缺键／类型不对 ⇒ 抛（`[prompt]` 起头，点名文件与键）。 */
export function loadModelLimits(file: string = MODEL_LIMITS_FILE): ModelLimitsTable {
  const root = bagOf(JSON.parse(readFileSync(file, 'utf8')));
  if (root === null) throw new Error(`[prompt] 档位表不是 JSON 对象：${file}`);
  const fallback = root['fallbackTier'];
  if (fallback !== 'local' && fallback !== 'cloud') throw new Error(`[prompt] 档位表 fallbackTier 不合法：${JSON.stringify(fallback)}`);
  const tiersRoot = bagOf(root['tiers']);
  if (tiersRoot === null) throw new Error(`[prompt] 档位表缺 tiers 对象：${file}`);
  return Object.freeze({
    file,
    fallback,
    tiers: Object.freeze({ local: tierOf(tiersRoot, 'local', file), cloud: tierOf(tiersRoot, 'cloud', file) }),
    models: modelsOf(root, file),
  });
}

const describe = (limits: TierLimits): string =>
  `inputBudgetChars=${String(limits.inputBudgetChars)}／reserveChars=${String(limits.reserveChars)}／maxReplyChars=${String(limits.maxReplyChars)}`;

/**
 * 模型名 → 档位与额度。三条路（顺序固定）：
 * 1. 调用方**显式声明**档位（云端唯一来路；名册与声明不一致时以声明为准并记 gap）；
 * 2. 名册命中 ⇒ 该档；
 * 3. 名册外 ⇒ `fallback` 档 ＋ **gap 记型号**（§3.6「名单外按本地并记 gaps」）。
 */
export function resolveLimits(table: ModelLimitsTable, model: string, declaredTier?: ModelTier): ResolvedLimits {
  const name = model.trim();
  if (name === '') throw new Error(`[prompt] 模型名为空：判不出档位（不按本地顶）`);
  const known = table.models[name.toLowerCase()];
  if (declaredTier !== undefined) {
    const gaps = known !== undefined && known !== declaredTier
      ? [`模型 ${name} 名册登记为 ${known}，调用方声明 ${declaredTier} ⇒ 以声明为准（名册与声明不一致，登记待核）`]
      : [];
    return Object.freeze({ model: name, tier: declaredTier, declared: true, known: known !== undefined, limits: table.tiers[declaredTier], gaps: Object.freeze(gaps) });
  }
  if (known !== undefined) {
    return Object.freeze({ model: name, tier: known, declared: false, known: true, limits: table.tiers[known], gaps: Object.freeze([]) });
  }
  const limits = table.tiers[table.fallback];
  const gap = `模型 ${name} 不在档位表 ${table.file} 的 models 里（名单外）⇒ 按 ${table.fallback} 档：${describe(limits)}`;
  return Object.freeze({ model: name, tier: table.fallback, declared: false, known: false, limits, gaps: Object.freeze([gap]) });
}
