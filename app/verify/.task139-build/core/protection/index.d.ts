/**
 * core/protection —— **保护类机制**(阶段 8;安全层＝**机制的集合**,融合在各模块中)
 *
 * ⚠️ 这里**不是**"一个层":本目录只放**跨模块共用的保护件**(登记表 ＋ 次元壁);
 * 其余保护机制**留在各自模块**(熔断在世界／情绪侧、条文求值在 `../safety/`)。
 *
 * 出处:`team/spec-stage8.md` §1／§2.2;所有者口径:安全层＝机制的集合。
 */
export { PROTECTION_MECHANISMS, REGISTRY_FIELD_NOTE, REGISTRY_NOTE } from './registry.js';
export type { CallsModel, ProtectionMechanism, Side } from './registry.js';
export { DIMENSION_WALL_SOURCES, WALL_MOTTO, crossDimensionWall } from './dimension-wall.js';
export type { WallCategory, WallDecision, WallRequest, WallResult } from './dimension-wall.js';
