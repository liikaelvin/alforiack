/**
 * core/numeric/presence-distribution.ts —— **用户在场时段分布**（A-05：只有统计，没有映射式）
 *
 * ## 出处（逐条对行，`team/spec-clarity.md`）
 * - **L31–L36（§2.1）**：「通过和用户的**对话时段**来分析。也就是与用户同作息」「主体是一张
 *   『用户在场时段的分布』」——规格给的是**分布**这一形态，**没给**「分布 ⇒ 主体值」的映射式；
 * - `core/numeric/awareness.ts:110` 的登记项 `awareness.subject_distribution_mapping` 逐字写着
 *   「分布形态与映射式未载；本件**不统计、也不自造映射式**」——那条登记**原样保留**（本件不改 `awareness.ts`）；
 * - `core/numeric/undetermined.ts` 铁律 1「不得自造、不得填默认值、不得写占位数值」。
 *
 * ## 本件做什么／不做什么
 * - **做**：把「用户在场时刻（epoch 秒）样本」折成**日内 24 槽分布**＋读数（样本数／覆盖槽数／跨度）。
 *   纯函数：**不读钟、不读盘、无随机、无默认值**；样本与门槛**全部由调用方注入**。
 * - **不做**：**不把分布折成主体值**。映射式未载 ⇒ 本件没有任何「分布 ⇒ 主体值」的系数／权重／归一化到标量的
 *   常量（判据④：本件无该类常量，见报告 `app/reports/h104-fill-gaps.md`）。谁要主体值，仍走
 *   `AwarenessData.subject` 的注入面（`awareness.ts:110`）。
 * - **不做**：不给「最少要几天／多少样本才算数」的默认门槛。`minSamples` 由调用方注入；**缺 ⇒ 抛**。
 *
 * ## 数值纪律
 * 本件出现的两个常量 `SECONDS_PER_DAY`／`SECONDS_PER_SLOT` **是日历结构量**（一天 24 小时），
 * 不是可调参数；「24 槽」这个槽数由它们决定，也不由本件另设。除此之外**一个数都没有**。
 */

/** 一天的秒数（日历结构量；不是可调参数）。 */
export const SECONDS_PER_DAY = 86_400;
/** 一个槽的秒数（＝一小时；槽数＝`SECONDS_PER_DAY / SECONDS_PER_SLOT`）。 */
export const SECONDS_PER_SLOT = 3_600;
/** 日内槽数（＝24；结构量，由上面两个常量决定）。 */
export const PRESENCE_SLOT_COUNT = SECONDS_PER_DAY / SECONDS_PER_SLOT;

/** 统一抛法（同仓 numeric 风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[numeric] ${message}`);
}

const isFiniteNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 注入面：**样本与门槛都由调用方给**（本件没有默认值）。 */
export interface PresenceDistributionInput {
  /** 用户在场时刻（epoch 秒，有限**整数**、≥ 0）。空数组／非整数／负数／NaN ⇒ 抛。 */
  readonly samples: readonly number[];
  /**
   * 「样本够不够用来谈分布」的**门槛**（由调用方注入；本件不设默认）。
   * 样本数 < 门槛 ⇒ **抛并点名缺依据**（不编分布、不按「样本少也照样匀一匀」兜）。
   */
  readonly minSamples: number;
}

/** 分布读数（只读；`shares` 之和为 1——全零样本不可能出现，因为门槛 ≥ 1 且空样本即抛）。 */
export interface PresenceDistributionReading {
  /** 24 槽的样本计数（下标＝该槽起点的本地小时号：`floor((t mod 86400) / 3600)`）。 */
  readonly counts: readonly number[];
  /** 24 槽的占比（`counts[i] / sampleCount`）。 */
  readonly shares: readonly number[];
  /** 参与统计的样本数。 */
  readonly sampleCount: number;
  /** 有样本的槽数（0 < coveredSlots ≤ 24）。 */
  readonly coveredSlots: number;
  /** 样本跨度（秒；`max − min`；单样本 ⇒ 0）。 */
  readonly spanSeconds: number;
  /** 调用方注入的门槛（原样带回，供核验方复算「够不够」）。 */
  readonly minSamples: number;
}

/**
 * **在场时段分布**：`samples`（epoch 秒）→ 日内 24 槽计数与占比。
 *
 * 判据（任一不满足 ⇒ 抛，不兜底）：
 * 1. `samples` 必须是数组；**空数组 ⇒ 抛**（「没有数据」不是「分布均匀」，也不默认）；
 * 2. 样本数 < `minSamples` ⇒ 抛并点名缺依据（`presence.sample_threshold` 未定，必须注入）；
 * 3. 任一样本非有限数／非整数／负数 ⇒ 抛（epoch 秒没有小数与负值）；
 * 4. `minSamples` 缺失／非有限／非整数／< 1 ⇒ 抛（**本件不设默认门槛**）。
 *
 * 输出**只是分布**：本函数不返回任何单值主体量（映射式未载，见文件头）。
 */
export function presenceDistributionOf(input: unknown): PresenceDistributionReading {
  if (!isRecord(input)) fail(`在场时段分布输入不是对象：${JSON.stringify(input)}`);
  const rawSamples = input['samples'];
  if (!Array.isArray(rawSamples)) fail(`在场时段分布.samples 须为数组（epoch 秒）：${JSON.stringify(rawSamples)}`);
  const samples = rawSamples as readonly unknown[];
  if (samples.length === 0) {
    fail('在场时段分布无数据：samples 为空数组 ⇒ 缺依据（不编分布、不按「均匀」或任何默认形态顶；样本由调用方给）');
  }
  const minSamples = input['minSamples'];
  if (!isFiniteNumber(minSamples) || !Number.isInteger(minSamples) || minSamples < 1) {
    fail(`在场时段分布.minSamples 须为 ≥1 的整数（门槛由调用方注入，见 presence.sample_threshold；本件不设默认）：${JSON.stringify(minSamples)}`);
  }
  if (samples.length < minSamples) {
    fail(`在场时段分布样本不足：${String(samples.length)} < 门槛 ${String(minSamples)}（缺依据：不编分布；门槛来源见报告）`);
  }

  const counts = new Array<number>(PRESENCE_SLOT_COUNT).fill(0);
  let min = Number.POSITIVE_INFINITY;
  let max = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < samples.length; index += 1) {
    const value = samples[index];
    if (!isFiniteNumber(value) || !Number.isInteger(value) || value < 0) {
      fail(`在场时段分布.samples[${String(index)}] 须为 ≥0 的有限整数（epoch 秒）：${JSON.stringify(value)}`);
    }
    const slot = Math.floor((value % SECONDS_PER_DAY) / SECONDS_PER_SLOT);
    counts[slot] = (counts[slot] as number) + 1;
    if (value < min) min = value;
    if (value > max) max = value;
  }

  const sampleCount = samples.length;
  const shares = counts.map((count) => count / sampleCount);
  const coveredSlots = counts.filter((count) => count > 0).length;
  return Object.freeze({
    counts: Object.freeze(counts),
    shares: Object.freeze(shares),
    sampleCount,
    coveredSlots,
    spanSeconds: max - min,
    minSamples,
  });
}
