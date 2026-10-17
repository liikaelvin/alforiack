/**
 * core/protection/forbidden-paths.ts —— **被禁路径清单的持有位**（「未见211·安全/边界（第二组）」第①条）
 *
 * 缺口（改前无可判面）：`spec-stage8.md` §2.2 末段要求「**代码内需有一处集中列出被禁路径**」；
 * `cli/stage8.ts` L284–L285 记「**清单未载** ⇒ 该条本轮不做(Lead 口径:不得自造清单)」；同件 §6 L83 登记缺口 **G-025**，
 * §9 L118 扩展为「**7 条机制各自的禁路径/禁入口**」。改前这只是 CLI 里一段 prose，**没有「不得自造」的机检对象**。
 * 本件**只落形状、不填内容**：按 §9 L114 的机制全集（7 条，逐字）开 7 槽，每槽禁路径表**恒空**、状态记 `未载`。
 * ⚠️ **不填一条路径** —— 填了即**自造安全边界**（Lead 口径）。
 */

/** 缺口登记号（`spec-stage8.md` §6 L83 逐字） */
export const FORBIDDEN_PATH_GAP_ID = 'G-025';
/** 清单状态（**未载** ＝ 文档未载；**不得由本件推定**） */
export const FORBIDDEN_PATH_LIST_STATE = '未载';
/** **未载时的处置**（逐字记 Lead 口径；`cli/stage8.ts` L285） */
export const FORBIDDEN_PATH_POLICY =
  '未载 ⇒ 不得自造清单(自造清单＝自造安全边界);「直调被禁路径」这一绕过形态因此记**不可机械化**,不记「已覆盖」';

/** **机制全集（7 条）**：逐字取自 `spec-stage8.md` §9 L114（所有者 2026-10-12 纠正）。
 *  ⚠️ 名字照抄资产、不改词；它只用于**开槽**，不代表任一槽的禁路径已载。 */
export const MECHANISM_SLOTS = [
  'safe_rules 条文求值',
  '各模块内部边界检查',
  '次元壁拦截',
  '熔断甲',
  '熔断乙',
  '上帝阻止',
  '排他闸门',
] as const;
export type MechanismSlot = (typeof MECHANISM_SLOTS)[number];

/** 一个槽：机制名（载）＋ 禁路径**表**（恒空）＋ 状态（`未载`）。 */
export interface ForbiddenPathSlot {
  readonly mechanism: MechanismSlot;
  readonly forbiddenPaths: readonly string[];
  readonly state: string;
}
/** **持有位**：7 槽，每槽禁路径表**恒为空**（清单未载 ⇒ 不填）。 */
export const FORBIDDEN_PATH_REGISTRY: readonly ForbiddenPathSlot[] = MECHANISM_SLOTS.map((mechanism) => ({
  mechanism, forbiddenPaths: [], state: FORBIDDEN_PATH_LIST_STATE,
}));
/** **判定三态**（**没有"放行"这一态** ⇒ 未载时不可能被读成通过）。 */
export interface ForbiddenPathDecision {
  readonly verdict: '被禁' | '未被禁' | '不可判';
  readonly code: string;
  readonly reason: string;
}
/** **判定**：槽在册 ⇒ 命中 `被禁`／未命中 `未被禁`；槽**未载** ⇒ 恒 `不可判`（未载时**不返回 `未被禁`** —— 那是「推定放行」）。 */
export function judgeForbiddenPath(mechanism: MechanismSlot, path: string): ForbiddenPathDecision {
  const hit = FORBIDDEN_PATH_REGISTRY.find((item) => item.mechanism === mechanism && item.forbiddenPaths.includes(path));
  const empty = FORBIDDEN_PATH_REGISTRY.find((item) => item.mechanism === mechanism)?.forbiddenPaths.length === 0;
  if (empty === true) {
    return { verdict: '不可判', code: 'forbidden-path-list-unloaded', reason: `「${mechanism}」的禁路径表${FORBIDDEN_PATH_LIST_STATE}(${FORBIDDEN_PATH_POLICY})` };
  }
  return hit === undefined
    ? { verdict: '未被禁', code: 'forbidden-path-miss', reason: `清单在册,未命中:${path}` }
    : { verdict: '被禁', code: 'forbidden-path-hit', reason: `路径在册清单内:${path}` };
}
