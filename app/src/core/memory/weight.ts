/**
 * core/memory/weight.ts —— **回忆权重的唯一实现**（§3 落库式；叶子模块，零 import、零 IO）
 *
 * ## 为什么单列一个文件
 * 权重式原本只在 `core/memory/compress.ts:115`（写侧落库时算）。读侧总装
 * （`core/memory/inject.ts`）在 H54 起也要用它：`初始化清单.md` §5.2 裁定「初始记忆的情绪指纹
 * **第一次被想起时**才算，用**她此刻**的情绪」⇒ 读侧要按同一条式子现算 `weight`。
 * 若读侧直接 `import compress.js`，会形成 `inject → compress → prompt/index → prompt/render → inject`
 * 的**模块环**（`prompt/render.ts:29` 就 import 了 `memory/inject.js` 的段头）。
 * ⇒ 把式子与三个系数放进这个**叶子模块**，写侧 `compress.ts` 与读侧 `inject.ts` 都从这里取，
 * **同一式子仍然只有一处实现**（不是复制一份）。
 *
 * ## 数值出处（一字未改，逐字来自 `compress.ts` 原注释与 `记忆系统.md` §3）
 * `0.30 + 0.50·arousal + 0.40·shock`，钳到 `[0,1]`（上界 1.2 ⇒ 必须钳）。
 */

/** §3 落库公式系数（文档原数）。 */
export const WEIGHT_BASE = 0.3, WEIGHT_AROUSAL = 0.5, WEIGHT_SHOCK = 0.4;

/** §3 权重式：`0.30+0.50·arousal+0.40·shock`，钳 0–1（上界 1.2 ⇒ 必须钳）。 */
export const weightOf = (arousal: number, shock: boolean): number => Math.min(1, Math.max(0, WEIGHT_BASE + WEIGHT_AROUSAL * arousal + WEIGHT_SHOCK * (shock ? 1 : 0)));
