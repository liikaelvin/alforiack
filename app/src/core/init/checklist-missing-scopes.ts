/**
 * core/init/checklist-missing-scopes.ts —— §一「为什么需要这张清单」：**三样没被初始化的东西 ＋ 起点命题**
 *
 * 出处（原样句）：`初始化清单.md` L12「> ### `角色初始化` 现在只初始化「**她是一个什么样的人**」,」／
 * L13「> ### 没有初始化「**她活在什么地方**」「**从什么时候开始**」「**之前发生过什么**」。」／
 * L15「**证据:全库「初始化」出现 300 多次,而 `世界系统` 里 —— 零。**」／
 * L19「> | 持久化 | **只需一行锚点**:`(段序号 k₀, 起始小时 h₀, 天气 w₀)` |」／
 * L21「**—— 而 `k₀ / h₀ / w₀` 从哪来,没人管。**」／L23「**而这为什么是"大头":**」／
 * L25「> **它决定了她的"今天"有没有"昨天"。**」／L26「> **而「她的今天是否依赖于昨天」—— 正是本项目的核心命题之二。**」／
 * L27「> **一份没有起点的状态,就是一个伪装成连续性的快照。**」。
 * 状态如实登记：IL 行只列 L35 起的清单总表，L10–L30 的**诊断面**无独立行 ⇒ 本件如实标为**补格**；
 * 锚点三元组的**取值链**归 `world-anchor-triple.ts`／`world-seed.ts`（他单写域：只读、不导入），本件只落**"缺哪三样"与"起点命题"**。
 * 口径：L15 的 `300 多次` 与 `零` 只作**文字登记**，本件**不做计数、不做数值断言**。
 * **不是写入口**：无 I/O、无 import、不落盘。
 */

/** L12 逐字：现在**只**初始化了什么。 */
export const ONLY_SELF_IS_INITIALIZED = '角色初始化 现在只初始化「她是一个什么样的人」';

/** L13 逐字：三样**没有**被初始化的东西（关闭集；不多不少）。 */
export const MISSING_INIT_SCOPES = ['她活在什么地方', '从什么时候开始', '之前发生过什么'] as const;
export type MissingInitScope = (typeof MISSING_INIT_SCOPES)[number];

/** L19 逐字：世界系统只写的那一行锚点。 */
export const WORLD_SYSTEM_ONLY_SAYS = '只需一行锚点:(段序号 k₀, 起始小时 h₀, 天气 w₀)';

/** L21 逐字：而锚点从哪来没人管。 */
export const ANCHOR_ORIGIN_UNOWNED = '而 `k₀ / h₀ / w₀` 从哪来,没人管。';

/** L25 逐字：起点决定了什么。 */
export const START_DECIDES_HER_TODAY = '它决定了她的"今天"有没有"昨天"。';
/** L26 逐字：那个核心命题。 */
export const CORE_THESIS_TWO = '「她的今天是否依赖于昨天」—— 正是本项目的核心命题之二。';
/** L27 逐字：没有起点的状态＝伪装的快照。 */
export const STATELESS_IS_FAKE_SNAPSHOT = '一份没有起点的状态,就是一个伪装成连续性的快照。';

/** 断言：§一 的缺项清单就是 L13 那三样。多一样／少一样／改字 ⇒ **真抛**（本件不自增缺项）。 */
export function assertMissingScopes(scopes: readonly string[]): readonly MissingInitScope[] {
  if (!Array.isArray(scopes)) {
    throw new Error('缺项清单须是数组：初始化清单.md L13');
  }
  const got = scopes.join('｜');
  const want = MISSING_INIT_SCOPES.join('｜');
  if (got !== want) {
    throw new Error(`§一 只登记三样缺项「${want}」：初始化清单.md L13，收到「${got}」`);
  }
  return MISSING_INIT_SCOPES;
}

/**
 * 断言：不许把"没有起点的状态"当成连续性（L27）。入参＝实现方是否按连续状态处理 ⇒ **真抛**。
 */
export function assertStartIsRequired(treatedAsContinuous: boolean): string {
  if (treatedAsContinuous) {
    throw new Error(`${STATELESS_IS_FAKE_SNAPSHOT} ⇒ 初始化必须先有起点：初始化清单.md L27`);
  }
  return START_DECIDES_HER_TODAY;
}
