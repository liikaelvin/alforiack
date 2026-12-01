/**
 * core/authority/ascension.ts —— **飞升**(管理员层;产物＝墓碑)(阶段 8)
 *
 * 出处:`team/spec-stage8.md` §2.1(**同一输入、同一过程跑两次 ⇒ 产出逐字节相同**);
 * `墓碑`(飞升后只存不看)。
 *
 * ## 硬口径
 * - **纯函数**:同输入 ⇒ 同产出(**两次运行逐字节相同**);
 * - **不飞升 ⇒ 不得产生任何墓碑**(负控制:本文件**只在被调用时**产生墓碑,没有别处会写);
 * - ⚠️ **飞升的触发条件与产物字段细节待回查**(spec §5 第 3 条)⇒ 本文件只落**形状**:
 *   字段名由**调用方**给(不写死),`recordVersion` 固定为 1。
 *
 * ⚠️ **不得用已废框架的「三重闸门」**:那套已废(现行为「飞升即堕落」),本文件与之无关。
 */
import type { AscensionInput, Tombstone } from '../../types/security.js';
/** 飞升 ⇒ **墓碑**记录(同输入 ⇒ 逐字节相同)。 */
export declare function ascend(input: AscensionInput): Tombstone;
/** 墓碑的**内容哈希**(两次运行比它即可;R-015)。 */
export declare function tombstoneHash(tombstone: Tombstone): string;
