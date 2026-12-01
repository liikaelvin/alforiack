/**
 * core/numeric/io-defaults.ts —— 数值层**唯一的读盘口**（D1「消除模块自身 I/O」）
 *
 * ## 为什么单独一件
 * D1 之前，数值层有两条**自己读盘**的边：
 * - `numeric/appraisal-emotion.ts` 的 `loadEmotionKernelCoefficients()`（读 `app/data/eval-emo-coefficients.json`）；
 * - `numeric/distance.ts` 的模块级 `FIFTH_PAIR_ROWS = loadFifthPairRows()`（读 `app/data/resting-weights.json`，
 *   **import 期**即发生 IO —— 谁 import 谁付代价）。
 * 两者都改成**入参注入**：数据（已解析的对象／原文文本）由装配层（main）给。
 *
 * 本件只做一件事：把「怎么从磁盘取文本」这件事**收进一个显式函数**，供**旧调用方**在迁移前取默认值；
 * **数值逻辑一律不在这里**（没有解析、没有校验、没有默认值）。handler 路径**不经过本件**——
 * `numeric/handlers/**` 与 `memory/handlers/**` 只吃注入值，故 handler 调用期读盘 **0 次**。
 *
 * ## 边界
 * - 路径**一律由调用方给**（本件不写任何路径常量，不猜工作目录）；
 * - 读不到即**原样抛**（不吞、不回退到内置值）；
 * - 新代码**不应**再 import 本件：注入完成的地方（main／入口）把值传下去即可。
 */
import { readFileSync } from 'node:fs';

/** 取文本的最小端口：`(路径) => 文件原文`。main 注入实现，数值层只认这个形状。 */
export type TextReader = (path: string) => string;

/** 旧调用方（`core/pipeline.ts`、`core/loop/l4-turn.ts`、`numeric/emotion-round.ts`）的默认读者。
 *  ⚠️ 迁完即可删；本批不动那些调用点（不在 D1 写域），故留作默认值，**不进 handler 路径**。 */
export const defaultTextReader: TextReader = (path) => readFileSync(path, 'utf8');
