/**
 * core/world/miss-world17.ts —— 「未见211·世界(第十七组)」三条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§2.3.1 L154；§7.1 L591；§9.7 L911。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §2.3.1 L154:感知层只读世界侧 —— 情绪不读,记忆不读,日记不读 ────────────
export const PERCEPTION_READS_WORLD_ONLY_RULE = '情绪不读,记忆不读,日记不读。';

// ── B §7.1 L591:潮汐／月相不改数值 —— 世界不是对情绪的遥控器 ─────────────────
export const WORLD_NOT_EMOTION_REMOTE_RULE = '如果潮汐也去改数值,那"世界"就变成了一整套对情绪的遥控器,';

// ── C §9.7 L911:那道过滤器(次元壁)不是角色 —— 没有名字、没有形象 ─────────────
export const FILTER_IS_NOT_A_CHARACTER_RULE = '它不是一个角色:没有名字、没有形象、也不进入她的世界。';

/** 感知层**只读世界侧**(L154) ⇒ 说它「读情绪」／「读日记」真抛;正例原样返回。 */
export function assertPerceptionReadsWorldOnly(claim: string): string {
  const residue = claim.replaceAll(PERCEPTION_READS_WORLD_ONLY_RULE, '');
  for (const bad of ['读情绪', '读记忆', '读日记']) {
    if (residue.includes(bad)) {
      throw new Error(`情绪不读,记忆不读,日记不读。(世界系统.md L154):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 潮汐**不改数值**(L591) ⇒ 说它「潮汐改数值」／「用潮汐调情绪」真抛;正例原样返回。 */
export function assertWorldNotEmotionRemote(claim: string): string {
  const residue = claim.replaceAll(WORLD_NOT_EMOTION_REMOTE_RULE, '');
  for (const bad of ['潮汐改数值', '用潮汐调情绪']) {
    if (residue.includes(bad)) {
      throw new Error(`如果潮汐也去改数值,那"世界"就变成了一整套对情绪的遥控器,(世界系统.md L591):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 那道过滤器**不是角色**(L911) ⇒ 说它「是一个角色」／「给它起名」真抛;正例原样返回。 */
export function assertFilterIsNotACharacter(claim: string): string {
  const residue = claim.replaceAll(FILTER_IS_NOT_A_CHARACTER_RULE, '');
  for (const bad of ['它是一个角色', '给它起名']) {
    if (residue.includes(bad)) {
      throw new Error(`它不是一个角色:没有名字、没有形象、也不进入她的世界。(世界系统.md L911):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}
