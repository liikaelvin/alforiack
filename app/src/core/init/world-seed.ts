/**
 * core/init/world-seed.ts —— 初始化链**起点**：种子是**用户填的初始化输入**
 *
 * 出处（原样句）：`初始化清单.md` L78「| **种子** | 用户填,或随机。**同一个种子必须得到同一个世界** |」；
 * L73 代码块「用户填种子（或随机） ──▶ 预设库 ──▶ 世界配置 ──▶ 锚点 (k₀, h₀, w₀)」。
 *
 * 未见记号：`design-code-pending-master.md` L87（IL 行）`L78︱N｜§3.2 种子是用户填的初始化输入｜/`（落点栏 `/`）；
 * 波4 切片 `design-code-init-list.md` L20 三态＝**未见**（「`ui-api-mobile.ts`／`ui-api-mobile-form.ts` 内 `seed` **0 命中**」）。
 *
 * 口径：本件只落**形状与必填性**（「用户填，或随机」＝两个来源；「可复现」＝由种子决定）。
 * **种子取什么值、随机怎么抽、prng 怎么用 —— 一律不由本件定**：`value` 是**字符串原样**，直接交给
 * `core/world/prng.ts` 的既有入口；本件**不含任何数值常量、不生成任何随机数**。
 * **不是写入口**：本件无 I/O、不落盘、不接收 HTTP；写入仍只走既有 5 条（`adapters/ui-api.ts:97`）。
 */

/** 种子来源（L78「用户填,或随机」＝两个来源，别无第三）。 */
export const SEED_SOURCES = ['user-entered', 'random'] as const;
export type SeedSource = (typeof SEED_SOURCES)[number];

/** 初始化输入里的种子槽（L73 链的**起点**）。 */
export interface WorldSeedInput {
  /** 来源（L78 两选一）。 */
  readonly source: SeedSource;
  /** 种子原样字符串 —— **取值由用户给或由随机给，本件不产生**。 */
  readonly value: string;
}

/**
 * 校验种子输入。缺 `source`／`value`，`source` 不在两来源内，或 `value` 是空白
 * ⇒ **真抛**（L78 的「必须」，不是建议）。
 */
export function assertWorldSeed(input: WorldSeedInput): WorldSeedInput {
  if (input === null || typeof input !== 'object') {
    throw new Error('初始化链起点缺种子槽：初始化清单.md L78「**种子** | 用户填,或随机。」');
  }
  if (!SEED_SOURCES.includes(input.source)) {
    throw new Error(`种子来源必须是 ${SEED_SOURCES.join(' / ')} 之一（初始化清单.md L78），收到 ${String(input.source)}`);
  }
  if (typeof input.value !== 'string' || input.value.trim() === '') {
    throw new Error('种子值不得为空：初始化清单.md L78「用户填,或随机」（空白串不等于填了）');
  }
  return input;
}

/**
 * 可复现判据的**一半**：两个输入是不是**同一个种子**（L78「同一个种子必须得到同一个世界」）。
 * 本函数只比「同一个种子」，**不生成世界**（那条链的落点在 `core/world/**`，不属本单）。
 */
export function sameSeed(a: WorldSeedInput, b: WorldSeedInput): boolean {
  return assertWorldSeed(a).value === assertWorldSeed(b).value;
}
