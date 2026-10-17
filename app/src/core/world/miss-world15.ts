/**
 * core/world/miss-world15.ts —— 「未见211·世界(第十五组)」三条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§9.2 L709–L710；§9.5 L787–L788；§9.7 丙 L887／L890。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §9.2 L709–L710:两行不能混,判据不在「伤害」而在存在／变量之别 ──────────
export const DIFFERENCE_IS_ESSENTIAL_RULE = '第二行的区别是本质的';
export const HARM_IS_NOT_THE_MEASURE_RULE = '改一个数值不会伤害任何人';
export const EXISTENCE_TO_VARIABLE_RULE = '但它让她从一个存在变成一个变量。';

// ── B §9.5 L787–L788:过滤器是判定,不是模块;只在写入被允许之前发生 ─────────
export const JUDGMENT_NOT_MODULE_RULE = '两者的共同点才要紧:它们都是判定,不是模块。';
export const BEFORE_WRITE_ALLOWED_RULE = '它只在写入被允许之前发生。';

// ── C §9.7 丙 L887／L890:代价不靠公告,零新机制 ────────────────────────────
export const NO_NEW_MECHANISM_RULE = '全部走已有体系,零新机制。';
export const COST_NOT_ANNOUNCED_RULE = '系统不告诉他"她受伤了"——系统只告诉他"你越界了"。';

/** 判据不在「伤害」(L709–L710) ⇒ 把它落在伤害上真抛;正例(两句原样)放行并原样返回。 */
export function assertHarmIsNotTheMeasure(claim: string): string {
  const residue = claim
    .replaceAll(HARM_IS_NOT_THE_MEASURE_RULE, '')
    .replaceAll(EXISTENCE_TO_VARIABLE_RULE, '');
  if (residue.includes('伤害')) {
    throw new Error(`改一个数值不会伤害任何人,但它让她从一个存在变成一个变量(世界系统.md L709–L710):「${claim}」把判据落在了伤害上`);
  }
  return claim;
}

/** 过滤器是**判定**、无输入边／输出边(L787–L788) ⇒ 说成「模块」或带边真抛;正例原样返回。 */
export function assertJudgmentNotModule(claim: string): string {
  const residue = claim.replaceAll(JUDGMENT_NOT_MODULE_RULE, '');
  for (const bad of ['是一个模块', '输入边', '输出边']) {
    if (residue.includes(bad)) {
      throw new Error(`过滤器是判定,不是模块;它只在写入被允许之前发生(世界系统.md L787–L788):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 代价**不靠公告**(L890) ⇒ 让系统对用户说「她受伤了」真抛;正例原样返回。 */
export function assertCostNotAnnounced(notice: string): string {
  const residue = notice.replaceAll(COST_NOT_ANNOUNCED_RULE, '');
  if (residue.includes('她受伤了')) {
    throw new Error('系统不告诉他"她受伤了"——系统只告诉他"你越界了"(世界系统.md L890)');
  }
  return notice;
}
