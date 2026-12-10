/**
 * core/protection/refusal-detail-seal.ts —— **角色面「细节不回显」的封条**（「未见211·安全/边界（第二组）」第③条）
 *
 * ## 缺口先写下（改前只有一处口径、没有一条守卫）
 * `team/spec-refusal-visibility.md` **§7 L51**（所有者原话逐字）「**她知道『刚才有件事被拒绝了』，但不知道内容**」；
 * 同件 **§7 L52**「**理由／细节／判据不回显给她**」；`team/spec-god-behavior.md` **§3 L25**「**不知道内容**（理由／细节不回显）」；
 * `世界系统.md` **L841–L843**：内容「**就这一句**」／含被拒内容「**不含**」／含触犯条目「**不含**」。
 * ⇒ 改前 `refusal-visibility.ts` 只管**信号这一串字**（`refusalSignalFrom` 只认那 4 个样本 ＋ 定死串），
 * **没有一件按「细节记录」逐字段核对整张角色面**（键闭集 ＋ 值回显）。
 *
 * ## 本件做什么
 * ① **角色面白名单**（键闭集）；② **细节键闭集**（与 `RefusalDetails` 同集）；③ `echoedDetails()` 报回显；
 * ④ `assertCharacterFaceClean()` **命中即抛**（不是返回 false ⇒ 调用方绕不过去）。
 * ⚠️ 本件**不改** `REFUSAL_SIGNAL_TEXT`／`REFUSAL_ONE_SENTENCE`（那是既有件定的逐字文案）。
 */

import type { RefusalDetails } from './refusal-visibility.js';

/** 角色面**白名单**（闭集；多一个键即越界）。 */
export const CHARACTER_FACE_KEYS = ['signal', 'oneSentence'] as const;
/** **细节键**闭集（与 `RefusalDetails` 同集；这些**一律不得**进角色面）。 */
export const DETAIL_KEYS = ['reason', 'code', 'payload'] as const;
/** 口径串（逐字出处见本件头注）。 */
export const DETAIL_ECHO_RULE =
  '细节不回显:角色面只含"有件事被拒了"这一事实;理由／细节／判据一律不进角色面(spec-refusal-visibility §7 L51／L52)';

/** 角色面（**只这两个键**）。 */
export interface CharacterFace {
  readonly signal: string;
  readonly oneSentence: string;
}
/** **回显检测**：把细节记录里**非空**字段值逐个在 `text` 里找；命中即报回该字段名（不抛，供留档与负控制看）。 */
export function echoedDetails(text: string, details: Partial<RefusalDetails>): readonly string[] {
  return DETAIL_KEYS.filter((key) => {
    const value = details[key];
    return typeof value === 'string' && value !== '' && text.includes(value);
  });
}

/** 角色面里**不在白名单**的键（多出来的键＝可能夹带细节）。 */
export function foreignFaceKeys(face: Readonly<Record<string, unknown>>): readonly string[] {
  return Object.keys(face).filter((key) => !(CHARACTER_FACE_KEYS as readonly string[]).includes(key));
}

/**
 * **封条**：键越界 或 任一细节值回显 ⇒ **抛**。
 * ⚠️ 抛错而非返回 false ⇒ 调用方**无法**把"没通过"当成"通过"继续走。
 */
export function assertCharacterFaceClean(face: Readonly<Record<string, unknown>>, details: Partial<RefusalDetails> = {}): CharacterFace {
  const foreign = foreignFaceKeys(face);
  if (foreign.length > 0) {
    throw new Error(`角色面只许 ${CHARACTER_FACE_KEYS.join('/')}（${DETAIL_ECHO_RULE}）;多出的键=${foreign.join(',')}`);
  }
  const text = CHARACTER_FACE_KEYS.map((key) => String(face[key] ?? '')).join('\n');
  const echoed = echoedDetails(text, details);
  if (echoed.length > 0) {
    throw new Error(`角色面回显了细节字段=${echoed.join(',')}（${DETAIL_ECHO_RULE}）`);
  }
  return { signal: String(face.signal ?? ''), oneSentence: String(face.oneSentence ?? '') };
}
