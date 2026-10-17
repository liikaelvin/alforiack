/**
 * core/world/miss-world18.ts —— 「未见211·世界(第十八组)」三条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§9.3 L734；§9.4 L750；§9.7 戊 L906。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §9.3 L734:说话也是写入 —— 它必须过这堵墙 ──────────────────────────────
export const SPEECH_IS_A_WRITE_ATTEMPT_RULE = '说话是一次写入尝试,而它必须过这堵墙。';

// ── B §9.4 L750:系统不该出面 —— 该她自己拒绝 ────────────────────────────────
export const SYSTEM_SHOULD_NOT_STEP_IN_RULE = '这不是上帝行为,系统不该出面。';

// ── C §9.7 戊 L906:安全层平时只拦,不出声 ───────────────────────────────────
export const SAFETY_LAYER_SILENT_UNLESS_FACED_RULE = '平时只拦,不出声。';

/** 说话是写入尝试(L734) ⇒ 说它「不是写入」／「绕过这堵墙」真抛;正例原样返回。 */
export function assertSpeechIsAWriteAttempt(claim: string): string {
  const residue = claim.replaceAll(SPEECH_IS_A_WRITE_ATTEMPT_RULE, '');
  for (const bad of ['说话不是写入', '说话绕过次元壁']) {
    if (residue.includes(bad)) {
      throw new Error(`说话是一次写入尝试,而它必须过这堵墙。(世界系统.md L734):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 系统不该出面(L750) ⇒ 说它「该出面」／「让系统替她拒绝」真抛;正例原样返回。 */
export function assertSystemShouldNotStepIn(claim: string): string {
  const residue = claim.replaceAll(SYSTEM_SHOULD_NOT_STEP_IN_RULE, '');
  for (const bad of ['系统该出面', '让系统替她拒绝']) {
    if (residue.includes(bad)) {
      throw new Error(`这不是上帝行为,系统不该出面。(世界系统.md L750):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** 安全层平时不出声(L906) ⇒ 说它「平时也出声」／「每次都开口」真抛;正例原样返回。 */
export function assertSafetyLayerSilentUnlessFaced(claim: string): string {
  const residue = claim.replaceAll(SAFETY_LAYER_SILENT_UNLESS_FACED_RULE, '');
  for (const bad of ['平时也出声', '每次都开口']) {
    if (residue.includes(bad)) {
      throw new Error(`平时只拦,不出声。(世界系统.md L906):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}
