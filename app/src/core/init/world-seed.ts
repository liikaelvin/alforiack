/**
 * core/init/world-seed.ts —— 初始化链**起点**：种子是**用户填的初始化输入**（空 ⇒ 随机，随机值**记下来**）
 *
 * 出处（原样句）：`初始化清单.md` L78「| **种子** | 用户填,或随机。**同一个种子必须得到同一个世界** |」；
 * L73 代码块「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」；
 * `team/CLOSED-LOOP.md` 环 L1 产出栏「种子（**空⇒随机**）」、断言 ③「种子空⇒有确定随机值」。
 *
 * 口径（本件只落**形状**，不落数值）：
 * - 来源两选一（L78「用户填,或随机」）：`user-entered`／`random`。
 * - **空种子不是错误**：用户没填（空白串）⇒ 走「或随机」那一支，取一个随机种子并**原样记进返回值**；
 *   此后同一次建档一律用**记下来的那个值**派生 ⇒ 可复现（L78「同一个种子必须得到同一个世界」）。
 * - 非空 ⇒ 原样采用，不裁剪、不改写；派生只交给 `core/world/prng.ts` 的既有入口。
 * - **种子取什么格式、熵从哪来 —— 不由本件发明**：熵源由平台 `globalThis.crypto.randomUUID` 提供
 *   （无编译期依赖、无 `Math.random`、本件不含任何数值常量），也可由调用方注入（测试／适配层）。
 *
 * ## 订正（针对 `app/selfcheck/check-miss-init2.mjs` 的 N1「空种子值⇒报错」）
 * N1 依据的是本件**旧版** `assertWorldSeed` 的自设口径，不是资产：L78 只写「用户填,**或随机**」，
 * 全库没有「种子空 ⇒ 报错」的原文；与 `team/CLOSED-LOOP.md`「空⇒随机」相反的是**旧实现**。
 * 本件据此订正：**空 ⇒ 随机并记录**（`resolveWorldSeed`）；`assertWorldSeed` 只再校验**已解析**的种子
 * （解析后必非空），故 N1 现在断言的是「已解析种子不得为空」，不再是产品规则。
 * 判据侧（`app/selfcheck/check-miss-init2.mjs` 的 N1）属他单写域，本件**不改**，只在此标订正。
 *
 * **不是写入口**：本件无文件 I/O、不落盘；"记下来"＝随返回值交给调用方持久化。
 */

/** 种子来源（L78「用户填,或随机」＝两个来源，别无第三）。 */
export const SEED_SOURCES = ['user-entered', 'random'] as const;
export type SeedSource = (typeof SEED_SOURCES)[number];

/** 初始化输入里的种子槽（L73 链的**起点**）。 */
export interface WorldSeedInput {
  /** 来源（L78 两选一）。 */
  readonly source: SeedSource;
  /** 种子原样字符串；**空串／空白串＝用户没填**，由 {@link resolveWorldSeed} 补随机值。 */
  readonly value: string;
}

/** 解析后的种子：`value` **一定非空**，是这次建档**记下来**的那个种子（用户填的 或 随机抽到的）。 */
export interface ResolvedWorldSeed {
  /** 来源：用户没填而抽了随机值 ⇒ 记 `random`（L78 两个来源之一）。 */
  readonly source: SeedSource;
  /** 记下来的种子值（非空）；之后所有派生都只用它。 */
  readonly value: string;
  /** 是否由本件抽的（`false`＝用户填的原样值）。 */
  readonly generated: boolean;
}

/** 熵源：返回一个随机种子字符串（平台默认用 CSPRNG；测试／适配层可注入）。 */
export type SeedEntropy = () => string;

/** 平台熵源（`globalThis.crypto.randomUUID`）——**无编译期依赖**；不可用 ⇒ `null`（由调用方报错）。 */
function platformEntropy(): string | null {
  const platform = globalThis as { crypto?: { randomUUID?: () => string } };
  const uuid = platform.crypto?.randomUUID;
  return typeof uuid === 'function' ? uuid.call(platform.crypto) : null;
}

/** 来源校验（L78 两选一）；`source` 表外 ⇒ **真抛**。 */
function assertSource(input: WorldSeedInput | null | undefined): asserts input is WorldSeedInput {
  if (input === null || typeof input !== 'object') {
    throw new Error('初始化链起点缺种子槽：初始化清单.md L78「**种子** | 用户填,或随机。」');
  }
  if (!SEED_SOURCES.includes(input.source)) {
    throw new Error(`种子来源必须是 ${SEED_SOURCES.join(' / ')} 之一（初始化清单.md L78），收到 ${String(input.source)}`);
  }
}

/**
 * **解析种子**（产品入口）：`value` 非空 ⇒ 原样采用；空白 ⇒ 抽一个随机种子并**记进返回值**。
 * 调用方把返回的 `value` 持久化；同一次建档的后续步骤一律用这一个值 ⇒ 「同一个种子，同一个世界」。
 * 缺点：`value` 不是字符串（连空都没有），或熵源不可用／给出空白 ⇒ **真抛**（不静默造值）。
 */
export function resolveWorldSeed(input: WorldSeedInput, entropy?: SeedEntropy): ResolvedWorldSeed {
  assertSource(input);
  if (typeof input.value !== 'string') {
    throw new Error(`种子值必须是字符串（空串＝用户没填，由本件补随机值）：初始化清单.md L78，收到 ${typeof input.value}`);
  }
  if (input.value.trim() !== '') {
    return { source: input.source, value: input.value, generated: false };
  }
  const drawn = entropy ? entropy() : platformEntropy();
  if (drawn === null) {
    throw new Error('空种子须补随机值，但本环境没有可用熵源（globalThis.crypto.randomUUID）；请由调用方注入种子：初始化清单.md L78「用户填,或随机」');
  }
  if (typeof drawn !== 'string' || drawn.trim() === '') {
    throw new Error(`熵源必须给出非空种子字符串：初始化清单.md L78「用户填,或随机」，收到 ${String(drawn)}`);
  }
  return { source: 'random', value: drawn, generated: true };
}

/**
 * 〔H52〕**同一份「用户没填 ⇒ 抽随机」判定，只此一处**：入参只是 `POST /init/archive` 带来的种子原文
 * （`undefined`／`null`／空串／空白串 ⇒ 走「或随机」；非空 ⇒ 原样采用）。
 *
 * 为什么要有这一条：确认那一刻有**两个**落盘点要同一个种子——断面 `world.seed`（`init-snapshot-complete.ts`）
 * 与状态文件 `world.seed`（`world-persist.ts`）。此前两边各判一次「空不空」：断面抽到随机值，状态文件落 `''`
 * ⇒ `/turn` 的日记保险库（`adapters/diary-vault.ts`）拿 `''` 判「缺种子」当场抛（现场读数见
 * `app/reports/h52-mainline.md` §1）。把判定收进本函数，两处只**消费**同一个 {@link ResolvedWorldSeed}。
 */
export function resolveWorldSeedFromText(value: string | null | undefined, entropy?: SeedEntropy): ResolvedWorldSeed {
  const text = typeof value === 'string' ? value : '';
  return resolveWorldSeed({ source: text.trim() === '' ? 'random' : 'user-entered', value: text }, entropy);
}

/**
 * 校验**已解析**的种子。缺 `source`／`source` 表外／`value` 空 ⇒ **真抛**。
 * （空白值属**用户输入层**的「没填」，走 {@link resolveWorldSeed}；本函数只收解析结果。）
 */
export function assertWorldSeed(input: WorldSeedInput): WorldSeedInput {
  assertSource(input);
  if (typeof input.value !== 'string' || input.value.trim() === '') {
    throw new Error('已解析的种子不得为空：先经 resolveWorldSeed 补随机值，再落 L78「同一个种子必须得到同一个世界」');
  }
  return input;
}

/**
 * 可复现判据的**一半**：两个**已解析**种子是不是同一个（L78「同一个种子必须得到同一个世界」）。
 * 只比「同一个种子」，**不生成世界**。
 */
export function sameSeed(a: WorldSeedInput, b: WorldSeedInput): boolean {
  return assertWorldSeed(a).value === assertWorldSeed(b).value;
}
