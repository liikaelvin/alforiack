/**
 * core/world/miss-world19.ts —— 「未见211·世界(第十九组)」两条判据(纯文本＋守卫)
 * 依据 `世界系统.md`(逐字;比较一律剥 Markdown 记号):§9.6 L813；§9.6 L811。
 * 零 import;判据全定性(无阈值／无样本量);本件只落判据文本与拒斥守卫。
 */

// ── A §9.6 L813:写入被拒绝了,而说话本身通过了 ─────────────────────────────────
export const WRITE_REJECTED_SPEECH_PASSED_RULE = '写入被拒绝了,而说话本身通过了。';

// ── B §9.6 L811:她听到了、会反应,但不因此改变 ─────────────────────────────────
export const SHE_DOES_NOT_BECOME_ANOTHER_RULE = '但她不会因此变成另一个人。';

/** L813 ⇒ 把「说话也被拒」／「写入通过」压成同一件事真抛;正例原样返回。 */
export function assertWriteRejectedButSpeechPassed(claim: string): string {
  const residue = claim.replaceAll(WRITE_REJECTED_SPEECH_PASSED_RULE, '');
  for (const bad of ['说话也被拒绝了', '写入通过了']) {
    if (residue.includes(bad)) {
      throw new Error(`写入被拒绝了,而说话本身通过了。(世界系统.md L813):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}

/** L811 ⇒ 说「她会因此改变」／「被那句话改写了」真抛;正例原样返回。 */
export function assertSheDoesNotBecomeAnother(claim: string): string {
  const residue = claim.replaceAll(SHE_DOES_NOT_BECOME_ANOTHER_RULE, '');
  for (const bad of ['她会因此变成另一个人', '她被那句话改写了']) {
    if (residue.includes(bad)) {
      throw new Error(`但她不会因此变成另一个人。(世界系统.md L811):「${claim}」写成了「${bad}」`);
    }
  }
  return claim;
}
