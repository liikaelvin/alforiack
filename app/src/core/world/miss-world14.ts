/**
 * core/world/miss-world14.ts —— 「未见211·世界(第十四组)」三条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§3.1 L327／L335；§6.3 L548–L549；§9.1 L673／L675–L676。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §3.1 L327／L335:tick 是缓存刷新,世界可被重算 ─────────────────────────
export const CACHE_REFRESH_NOT_ADVANCE_RULE = 'tick 是缓存刷新,不是状态推进';
export const WORLD_RECOMPUTABLE_RULE = '任何时刻的世界状态都可以被重新算出,不需要一路上有人守着。';

// ── B §6.3 L548–L549:时间感知归感知层;世界只维护「现在几点」──────────────
export const TIME_PERCEPTION_OWNER_RULE = '注意这一层是感知层的职责,不是世界系统的。';
export const WORLD_CLOCK_ONLY_RULE = '世界系统只维护"现在几点";"她感觉过了多久"由感知层算';

// ── C §9.1 L673／L675–L676:唯一入口才放得下过滤器,才可审计 ────────────────
export const UNIQUE_FILTER_SITE_RULE = '只有当它是唯一的,它才是一个可以放过滤器的位置。';
export const AUDITABLE_SINGLE_ENTRY_RULE = '一处入口 + 一组条文 = 可审计。';
export const MULTI_ENTRY_COST_RULE = '三处入口 = 每加一条规则都要重新找一遍口子。';

/** tick 是**缓存刷新**(L327) ⇒ 自陈「状态推进」真抛;正例(含判据原句的另一半)放行。 */
export function assertCacheRefreshNotAdvance(claim: string): string {
  const residue = claim.replaceAll(CACHE_REFRESH_NOT_ADVANCE_RULE, '');
  if (residue.includes('状态推进')) {
    throw new Error(`tick 是缓存刷新,不是状态推进(世界系统.md L327):「${claim}」把它说成了状态推进`);
  }
  return claim;
}

/** 主观时长是感知层的职责(L548–L549) ⇒ 把它记在世界侧真抛。 */
export function assertNotWorldDuty(duty: string): void {
  if (duty.includes('她感觉过了多久')) {
    throw new Error('时间感知是感知层的职责,不是世界系统的(世界系统.md L548–L549):世界只维护"现在几点"');
  }
}

/** 唯一入口才放得下过滤器(L673／L675–L676) ⇒ 不是恰一条 ⇒ 真抛;返回那一条。 */
export function soleEntry(entries: readonly string[]): string {
  const [first, ...rest] = entries;
  if (first === undefined || rest.length > 0) {
    throw new Error('只有当它是唯一的,它才是一个可以放过滤器的位置(世界系统.md L673／L675–L676)');
  }
  return first;
}
