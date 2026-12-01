/**
 * core/plugin/layer-capabilities.ts —— **逐层能力档位表**（`task-133`；洞③落代码）
 *
 * ## 依据
 * `team/spec-plugin-permissions.md` **§7.1**（第 74–78 行）把五层"能请求什么"定成**档位**：
 * **层语义＝有据**、**档位＝团队构造**；同件 **§7.3 第 93 行**另有一条要紧的区分：
 * **层档位不是第二道过滤**——**被层档位拦下的请求**（＝「**这不归插件管**」）与
 * **被次元壁拒绝的请求**（＝「**这不能在这里发生**」）**语义不同，不得混**。
 *
 * ## 本文件是什么
 * **纯常量 ＋ 纯查询**（没有 IO、没有定时器、不 import 插件）：
 * - `LAYER_REQUEST_KINDS`：**请求种类词表**（团队构造）；
 * - `LAYER_CAPABILITIES`：**每层允许的请求种类**（**照 §7.1 的档位格**，**不是新增权限**）；
 * - `capabilityOf(layer, requestKind)`：**是否在档位内**（宿主在 `emit` 路径上用它）。
 *
 * ## 边界（照实）
 * - 本表**只管"插件能不能请求这件事"**；**不替她做判断**（拒绝语义＝"这不归插件管"）；
 * - **不改既有导出语义**：本文件是**追加**的常量/函数；`api-surface.ts` 的 `PluginEmission` **未动**；
 * - 请求种类是**可选字段**（`EmissionIntake.requestKind?`）⇒ **未给种类时按既有路径走**（向后兼容）。
 */
import type { PluginLayer } from './api-surface.js';
/** **请求种类词表**（团队构造；与 `spec-plugin-permissions.md` §7.1 的档位格一一对应）。 */
export declare const LAYER_REQUEST_KINDS: readonly string[];
/**
 * **每层允许的请求种类**（照 `spec-plugin-permissions.md` **§7.1 第 74–78 行**的档位格）。
 * 读法：**表达层＝只呈报**／**记忆层＝可请求写入**／**日记层＝可请求写入**／
 * **世界层＝可请求写入但仅限"她是谁"的面**／**感知层＝只可"让她可能注意到"**。
 */
export declare const LAYER_CAPABILITIES: Readonly<Record<PluginLayer, readonly string[]>>;
/** 档位内的层数（**机检 ① 用**；当前＝5）。 */
export declare const LAYER_CAPABILITY_COUNT = 5;
/** **拒绝码**（**可见**拒绝，语义＝"这不归插件管"；与次元壁的拒绝码**分开**）。 */
export declare const NOT_YOUR_LAYER_CODE = "not-your-layer";
/** 某层允许的请求种类（未知层 ⇒ 空数组，**不猜**）。 */
export declare function allowedRequestKinds(layer: string): readonly string[];
/** **该请求是否在这一层的档位内**（`requestKind` 未给 ⇒ 视为"不适用"，返回 `true`＝向后兼容）。 */
export declare function capabilityOf(layer: string, requestKind: string | undefined): boolean;
