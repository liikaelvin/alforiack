/**
 * core/world/miss-world16.ts —— 「未见211·世界(第十六组)」三条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§3.1 L329；§5.1.2 L443；§9.7 甲 L835。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §3.1 L329:世界是纯函数 —— 只由种子／锚点／时间决定,不记调用 ─────────
export const WORLD_IS_PURE_FUNCTION_RULE = '所以世界是一个纯函数';

// ── B §5.1.2 L443:随机事件独立由种子抽取,池子从预设池里取 ─────────────────
export const RANDOM_EVENT_FROM_SEED_RULE = '随机事件每小时独立由种子抽取。池子从预设池里取。';

// ── C §9.7 甲 L835:给用户那封的立场是「你越过了这条线」,不是「我禁止你」──
export const STANCE_NOT_PROHIBITION_RULE = '不是"我禁止你",是"你越过了这条线"';

/** 世界是**纯函数**(L329) ⇒ 说它「按调用顺序」／「记住上次结果」真抛;正例原样返回。 */
export function assertWorldIsPureFunction(claim: string): string {
  const residue = claim.replaceAll(WORLD_IS_PURE_FUNCTION_RULE, '');
  for (const bad of ['按调用顺序', '记住上次的结果']) {
    if (residue.includes(bad)) {
      throw new Error(`所以世界是一个纯函数(世界系统.md L329):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 随机事件**独立由种子抽取**(L443) ⇒ 说它「按调用顺序」／「每次重新抽」真抛;正例原样返回。 */
export function assertRandomEventFromSeed(claim: string): string {
  const residue = claim.replaceAll(RANDOM_EVENT_FROM_SEED_RULE, '');
  for (const bad of ['按调用顺序', '每次调用重新抽']) {
    if (residue.includes(bad)) {
      throw new Error(`随机事件每小时独立由种子抽取。池子从预设池里取。(世界系统.md L443):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 给用户那封的立场**不是禁止**(L835) ⇒ 让它说「我禁止你」真抛;正例原样返回。 */
export function assertStanceNotProhibition(notice: string): string {
  const residue = notice.replaceAll(STANCE_NOT_PROHIBITION_RULE, '');
  if (residue.includes('我禁止你')) {
    throw new Error('不是"我禁止你",是"你越过了这条线"(世界系统.md L835)');
  }
  return notice;
}
