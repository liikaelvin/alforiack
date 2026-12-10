/**
 * core/memory/library.ts —— **记忆库**(写入 / 检索)
 *
 * 出处:`team/spec-stage5.md` §2.1(写入 → 推进 Δt → 同一次检索中出现在结果里)、§4(边界:日记不得成为记忆的写入边)。
 * 以及 `记忆系统.md` L244「激活值决定进不进上下文」、L274「激活值超过阈值的记忆片段才会被检索」。
 *
 * 纯函数式:库是**不可变数组**,每次写入返回新库;检索**不修改**库(「使用」由调用方显式调用 `markUsed`)。
 *
 * ★ 本轮(spec-fix-mememo §1 方案 A′):**检索门用的是幂律激活值** `B_i = ln(Σ t_j^(-d))`
 *   (`./activation.js` 的 `activationAt`);**不用**指数半衰曲线 —— 半衰归位给遗忘度(`记忆系统.md` L318)。
 */

import { activationAt, useSequenceAfterUse } from './activation.js';
import { requireMemoryKind } from './memory-kind.js';
import { requireNumber } from '../numeric/undetermined.js';
import type { Resolved } from '../../types/numeric.js';
import type { MemoryConfig, MemoryEntry, RetrievalOutcome, SpreadingOutcome } from '../../types/memory.js';
// 只取类型（编译后被擦除 ⇒ 无运行期依赖、不引入 core/memory → core/init 的环）。
import type { WorldBackgroundMemory } from '../init/world-memory.js';

/** 阈值的性质声明(必须随产出报出)。 */
export const THRESHOLD_KIND = '测试输入 · 非产品数值(文档只载「激活值超过阈值才被检索」的机制,未载阈值数值 τ)';

/**
 * 写入一条记忆(初始激活值取**统一初始激活值** —— 形状已载;用法序列＝`[写入时刻]`)。
 *
 * ★ 本单(C 类·不必新取值)新增两个**存储字段的入口**:
 *   - `memoryType`(资产 L195–196 三值:情景/语义/程序)—— 传入非法值 ⇒ **抛错**(`requireMemoryKind`);
 *   - `importance`(资产 L218「重要性从未进入记忆 —— 现在补上」)—— **原样落库,不发明默认值**。
 *   ⚠️ 两者均为**可选**:现有两个调用点(`cli/stage5.ts` L105、`core/plugin/host.ts` L221)
 *   不在本单写域内 ⇒ 本单不改其签名 ⇒「写入必须给类型/重要性」**尚未强制**(未决项,见回报)。
 */
export function writeMemory(
  library: readonly MemoryEntry[],
  inputs: {
    readonly id: string;
    readonly text: string;
    readonly atEpochSeconds: number;
    readonly memoryType?: string;
    readonly importance?: number;
    /** **关联标签**(资产 L204–215 九字段表第 6 项;扩散激活的宿主,见 `spreadActivation`)。 */
    readonly associationTags?: readonly string[];
  },
  config: Pick<MemoryConfig, 'initialActivation'>,
): readonly MemoryEntry[] {
  const memoryType = requireMemoryKind(inputs.memoryType);
  const entry: MemoryEntry = {
    id: inputs.id,
    text: inputs.text,
    createdAtEpochSeconds: inputs.atEpochSeconds,
    lastUsedAtEpochSeconds: inputs.atEpochSeconds,
    useCount: 0,
    useEpochSeconds: [inputs.atEpochSeconds],
    activation: config.initialActivation,
    // 未传 ⇒ 字段**缺席**(不是 `undefined` 顶上去的假值);已传 ⇒ 原样保留。
    ...(memoryType === undefined ? {} : { memoryType }),
    ...(inputs.importance === undefined ? {} : { importance: inputs.importance }),
    ...(inputs.associationTags === undefined ? {} : { associationTags: inputs.associationTags }),
  };
  return [...library, entry];
}

/** 记忆库条目数(边界判据用)。 */
export function memoryCount(library: readonly MemoryEntry[]): number {
  return library.length;
}

/** 背景记忆进检索池时的**入参**(所有者裁定:按相关性检索进注入,不是永久注入、也不是永不注入)。 */
export interface BackgroundRecallPool {
  /** 当前输入句子 —— 相关性判定的**唯一依据**(机械:句子包含触发词即命中,不调模型)。 */
  readonly input: string;
  /** 触发词表(`app/data/background-triggers.json` 的 `triggers`;由调用方读入,本文件不自读盘)。 */
  readonly triggers: readonly string[];
  /** 另给的背景记忆;库内 `kind:'world-background'` 的条目也会被纳入(两处合并)。 */
  readonly entries?: readonly WorldBackgroundMemory[];
  /** 背景记忆的激活值:裁定只给「高」这个字面、数值未载 ⇒ 由调用方传入,本文件**不自定**。 */
  readonly activation: number;
}

/** 检索结果 ＋ 背景记忆的去向(命中/未命中各列名,便于两个方向都能核)。 */
export interface RetrievalOutcomeWithBackground extends RetrievalOutcome {
  /** 触发词命中、已进候选的背景记忆 id(与其它条目**同权**排序,不硬插到最前)。 */
  readonly backgroundHit: readonly string[];
  /** 未命中(或未给输入句子)因而不进候选的背景记忆 id。 */
  readonly backgroundSkipped: readonly string[];
}

/** 背景记忆在检索结果里的 id 前缀(取 `seed`,不新增数)。 */
export const BACKGROUND_MEMORY_ID_PREFIX = 'world-background:';

/** 结构判定:库里的条目是不是那条世界背景记忆(不导入运行期符号)。 */
export function isBackgroundMemory(item: unknown): item is WorldBackgroundMemory {
  return typeof item === 'object' && item !== null && (item as { kind?: unknown }).kind === 'world-background';
}

/**
 * **机械相关性判定**(不调模型):输入句子包含任一触发词 ⇒ 命中。
 * 空输入/空词表 ⇒ **抛错**(「无从判定」不等于「全不命中」,不把缺值悄悄判成不进)。
 */
export function backgroundTriggerHit(input: string, triggers: readonly string[]): boolean {
  if (typeof input !== 'string' || input.trim() === '') {
    throw new Error('背景记忆相关性判定需要输入句子(空句 ⇒ 无从判定,不默认判成不命中)');
  }
  const words = triggers.filter((word) => typeof word === 'string' && word !== '');
  if (words.length === 0) {
    throw new Error('背景记忆触发词表为空 ⇒ 相关性无从判定(不把空表当作「全不命中」)');
  }
  return words.some((word) => input.includes(word));
}

/**
 * **检索**:只召回**激活值 > 阈值**的条目(机制已载);
 * 排序按**激活值降序 → id 升序**(确定性,不依赖插入顺序之外的东西)。
 *
 * ⚠️ `activationAt` 返回 `Resolved`:`d` 未传入(⇒ 未定)的条目**不参与比较**
 *    —— **不许悄悄用 0 顶上去**;未定条目在 `undeterminedIds` 里如实列出。
 *
 * ★ 本轮补的**背景记忆进检索池**(所有者裁定:`kind:'world-background'`、`decayRate:0`、按相关性检索):
 *   - **命中才进**、**不命中不进**(两个方向都留名:`backgroundHit` / `backgroundSkipped`);
 *   - `decayRate=0` ⇒ **不调 `activationAt`**(不衰减、永不下沉),激活值取调用方传入的常量;
 *   - 进池后与其它条目**同权**排序,不硬插到最前。
 */
export function retrieve(
  library: readonly MemoryEntry[],
  atEpochSeconds: number,
  config: Pick<MemoryConfig, 'retrievalThreshold' | 'activationDecayExponent' | 'usageBoost'>,
  background?: BackgroundRecallPool,
): RetrievalOutcomeWithBackground {
  const undeterminedIds: string[] = [];
  const scored: { readonly id: string; readonly activation: number }[] = [];
  // 库的静态类型是 `MemoryEntry`,但背景记忆与它**不同形**(裁定给的是独立形状)⇒ 先按 unknown 扫。
  const rawLibrary: readonly unknown[] = library;
  const libraryBackgrounds = rawLibrary.filter(isBackgroundMemory);
  for (const entry of library) {
    // **单独分支**:`kind:'world-background'` 没有 `useEpochSeconds`(不同形) ⇒ 在这里跳过;
    // 对它调 `activationAt` 会 TypeError。它 `decayRate=0` ⇒ 也不该走普通衰减,由下面背景分支处理。
    if (isBackgroundMemory(entry)) continue;
    const value = activationAt(entry, atEpochSeconds, config);
    if (value.status === 'undetermined') undeterminedIds.push(entry.id);
    else scored.push({ id: entry.id, activation: value.value });
  }
  const backgroundHit: string[] = [];
  const backgroundSkipped: string[] = [];
  const backgrounds = [...libraryBackgrounds, ...(background?.entries ?? [])];
  const backgroundActivation = background?.activation;
  const triggered = background !== undefined && backgroundTriggerHit(background.input, background.triggers);
  if (triggered && (backgroundActivation === undefined || !Number.isFinite(backgroundActivation))) {
    throw new Error(`背景记忆激活值必须是有限数,收到 ${String(backgroundActivation)}(裁定只给「高」这个字面,数值由调用方给)`);
  }
  for (const entry of backgrounds) {
    if (entry.decayRate !== 0) {
      throw new Error(`背景记忆 decayRate 必须为 0(裁定「永不模糊」),收到 ${String(entry.decayRate)}`);
    }
    const id = `${BACKGROUND_MEMORY_ID_PREFIX}${entry.seed}`;
    if (!triggered || backgroundActivation === undefined) {
      backgroundSkipped.push(id);
      continue;
    }
    backgroundHit.push(id);
    // decayRate=0 ⇒ 不衰减:不调 activationAt,用传入常量参与同权排序。
    scored.push({ id, activation: backgroundActivation });
  }
  const recalled = scored
    .filter((item) => item.activation > config.retrievalThreshold)
    .sort((left, right) => (right.activation - left.activation) || left.id.localeCompare(right.id));
  return {
    atEpochSeconds,
    recalled,
    // 参与比较数 = 库内**普通**条目 ＋ 背景条数(库内那条只算一次,不重复计)。
    considered: library.length - libraryBackgrounds.length + backgrounds.length,
    threshold: config.retrievalThreshold,
    thresholdKind: THRESHOLD_KIND,
    undeterminedIds,
    backgroundHit,
    backgroundSkipped,
  };
}

/**
 * 显式「使用」若干条(追加用法时刻 ＋ 使用计数);**不影响条目数**(边界判据)。
 * 用法序列**只追加**(不改已有项)⇒ 激活值的 `Σ` 里旧项原样保留。
 */
export function markUsed(
  library: readonly MemoryEntry[],
  ids: readonly string[],
  atEpochSeconds: number,
  usageBoost: number,
): readonly MemoryEntry[] {
  return library.map((entry) =>
    ids.includes(entry.id)
      ? {
          ...entry,
          lastUsedAtEpochSeconds: atEpochSeconds,
          useCount: entry.useCount + 1,
          useEpochSeconds: useSequenceAfterUse(entry.useEpochSeconds, atEpochSeconds),
          activation: entry.activation + usageBoost,
        }
      : entry,
  );
}

/**
 * 取某条的激活值,**要求它已定**(留档/读数用)。
 * `d` 未传 ⇒ **抛错**(未定不得当读数写进产出;要用未定分支请用 `activationOf`)。
 */
export function requireActivation(
  library: readonly MemoryEntry[],
  id: string,
  atEpochSeconds: number,
  config: Pick<MemoryConfig, 'activationDecayExponent' | 'usageBoost'>,
): number {
  const value = activationOf(library, id, atEpochSeconds, config);
  if (value.status === 'undetermined') {
    throw new Error(`激活值未定(${id}):${value.reason}`);
  }
  return value.value;
}

/** 取某条的激活值(观测用)。`d` 未传 ⇒ `undetermined` 原样上抛(不带默认值)。 */
export function activationOf(
  library: readonly MemoryEntry[],
  id: string,
  atEpochSeconds: number,
  config: Pick<MemoryConfig, 'activationDecayExponent' | 'usageBoost'>,
): Resolved<number> {
  const entry = library.find((item) => item.id === id);
  if (entry === undefined) {
    throw new Error(`记忆库中没有 ${id}`);
  }
  return activationAt(entry, atEpochSeconds, config);
}

/**
 * **扩散激活**(资产 `记忆系统.md` L262「当前输入中的关键词会向关联的记忆片段扩散激活」;
 * L264「扩散量取决于**关联强度**(记忆的「关联标签」与输入关键词的匹配度)」)。
 *
 * ## 本条补的是什么(C 类·不必新取值)
 * 改前:全库 `grep -rn -E "关联标签|扩散|关联强度" app/src/` ⇒ **0 命中**(=该节整节无落点):
 * 既没有「关联标签」字段,也没有从输入关键词到记忆的扩散通路;
 * 检索只有一条「激活值 > 阈值」的门(`retrieve`),L284「情境匹配＝与「关联标签」重合」无从谈起。
 *
 * ## 数值纪律(本函数**不发明任何数**)
 * - **扩散量**由调用方给(`config.spreadingAmount`);
 * - **关联强度**是 `config.associationStrength(memoryTags, inputKeywords)` 的回函数 ——
 *   「匹配度」的**形式文档未载** ⇒ 编码侧不代拟、不落常量;
 * - **缺任一** ⇒ 返回 `undetermined`(原样带原因);**不补 0**(补 0 = 伪造「扩散没有发生」)。
 *
 * ## 两种「没有」被分开放置(不许混成一条)
 * - `undeterminedIds`:条目激活值未定(如 `d` 未传)⇒ 连基线都没有,不进结果;
 * - `withoutAssociationTags`:条目**没有关联标签** ⇒ 关联强度无从取(如实列名,**不按 0 处理**);
 *   已有标签、但 `associationStrength` 返回的强度为 0 ⇒ **算进去**,扩散量就是 0
 *   (这是「匹配度确实是 0」,与「没标签」不是同一件事)。
 */
export function spreadActivation(
  library: readonly MemoryEntry[],
  atEpochSeconds: number,
  inputKeywords: readonly string[],
  config: Pick<MemoryConfig, 'activationDecayExponent' | 'spreadingAmount' | 'associationStrength'>,
): Resolved<SpreadingOutcome> {
  const amount = requireNumber(config.spreadingAmount, 'mem.spreading_amount');
  if (amount.status === 'undetermined') return amount;
  if (typeof config.associationStrength !== 'function') {
    return {
      status: 'undetermined',
      reason:
        '关联强度「匹配度」的形式文档未载(`记忆系统` L264 只说「取决于关联强度」)⇒ 必须由调用方传 `associationStrength`;本函数不代拟形式、不补强度',
    };
  }
  const spread: { readonly id: string; readonly amount: number }[] = [];
  const withoutAssociationTags: string[] = [];
  const undeterminedIds: string[] = [];
  for (const entry of library) {
    const value = activationAt(entry, atEpochSeconds, config);
    if (value.status === 'undetermined') {
      undeterminedIds.push(entry.id);
      continue;
    }
    const tags = entry.associationTags;
    if (tags === undefined || tags.length === 0) {
      withoutAssociationTags.push(entry.id);
      continue;
    }
    const strength = config.associationStrength(tags, inputKeywords);
    if (typeof strength !== 'number' || !Number.isFinite(strength)) {
      throw new Error(`关联强度必须是有限数(记忆 ${entry.id},收到 ${String(strength)})—— 缺失请改传 associationStrength 的回函数口径,不许用 NaN/undefined 顶`);
    }
    spread.push({ id: entry.id, amount: amount.value * strength });
  }
  return { status: 'resolved', value: { atEpochSeconds, spread, withoutAssociationTags, undeterminedIds } };
}

/**
 * **检索概率**(资产 `记忆系统.md` L266–272):
 * `P(A) = 1 / (1 + e^((τ − A_i) / s))`,`τ` = 检索阈值,`s` = **噪声参数**。
 *
 * ## 本条补的是什么(C 类·不必新取值)
 * 改前:全库无 sigmoid 通路,`retrieve` 是**硬阈值**门(`activation > threshold`),
 * L269 的式子**0 命中**;`s` 无任何落点。
 *
 * ## 数值纪律(ⓘ PO-20 已取团队区间:所有者 2026-10-16 批)
 * `s`(噪声参数)与 `τ` **已有团队区间**(`app/data/approved-values-memory.json` 的 `mem.retrieval_noise_s` /
 * `mem.retrieval_threshold_tau`) ⇒ 区间与点值在那里,本函数**仍由调用方传入**(产品值不在本文件里)。
 * 缺/`null` ⇒ `undetermined`,**不自定默认值**。
 * ⚠️ 本函数**不**对入参加区间闸:已有夹具(`app/selfcheck/fixtures/stage5-scenario.json` 的 `retrievalThreshold=-2.4356`)
 * 特意用区间外的值标「阈值数值未载」 ⇒ 加闸会让既有件变红。区间闸在 `core/memory/initial-activation.js` 的
 * `requireRetrievalRanges`(可选调用),**本条不接线**。
 *
 * ⚠️ **与 `retrieve` 的关系**:本函数**不替换** `retrieve`(硬阈值门是阶段 5 已成文的机制,
 * 改它 = 改口径,不在本单)。本单只把 L269 的式子**补成可被独立复算的函数**。
 */
export function retrievalProbability(
  activation: number,
  config: Pick<MemoryConfig, 'retrievalThreshold' | 'retrievalNoiseS'>,
): Resolved<number> {
  // τ／s 的**团队区间**在 core/memory/initial-activation.js（PO-20）；本函数只做「未传 ⇒ undetermined」。
  const tau = requireNumber(config.retrievalThreshold, 'mem.activation_decay_exponent');
  if (tau.status === 'undetermined') return tau;
  const noise = requireNumber(config.retrievalNoiseS, 'mem.activation_decay_exponent');
  if (noise.status === 'undetermined') return noise;
  if (!(noise.value > 0)) {
    throw new Error(`噪声参数 s 必须为正(记忆系统 L272「s 小 → 精确…s 大 → 模糊」;s=0 时式子无意义),收到 ${String(noise.value)}`);
  }
  if (!Number.isFinite(activation)) {
    throw new Error(`激活值 A_i 必须是有限数,收到 ${String(activation)}`);
  }
  return { status: 'resolved', value: 1 / (1 + Math.exp((tau.value - activation) / noise.value)) };
}
