/**
 * core/init/first-utterance.ts —— 初始化链末尾：**她开口说的第一句话（仍待定）**
 *
 * 出处（原样句）：`初始化清单.md` L151「| **她开口说的第一句话** | 谁先说?她?还是等用户先说? |」；
 * L188「| **五** | **她的第一句话** | ⚠️ **仍待定**(产品级) |」。
 *
 * 未见记号：`design-code-pending-master.md` L88（IL 行）`L151︱N｜§3.5 她开口说的第一句话｜src/`；
 * 波4 切片 `design-code-init-list.md` L32 三态＝**未见**（「`app/src` 内 `第一句话|开场|firstUtterance` **0 命中**」
 * ＋ 该行同注「资产 L186 亦标"仍待定"」）。
 *
 * 口径：本条在资产侧就是**未裁**（L188「仍待定(产品级)」）⇒ 本件**不填任何开场白、不给默认句、
 * 不选谁先说**。「谁先说」被落成**三值关闭集**；`'undecided'` 是初始态，**唯一允许的取值来源是所有者裁定**。
 * **不是写入口**：本件无 I/O、不落盘、不触发任何 LLM；本单也不新增写入口。
 */

/** 谁先说（L151 的问句三个支：她先说／用户先说／还没裁）。 */
export const FIRST_UTTERANCE_MODES = ['she-first', 'user-first', 'undecided'] as const;
export type FirstUtteranceMode = (typeof FIRST_UTTERANCE_MODES)[number];

/** 初始化链末尾的这条裁定槽。**未裁时只有 `mode='undecided'`、`text` 缺省**。 */
export interface FirstUtteranceDecision {
  readonly mode: FirstUtteranceMode;
  /** 她先说的**那一句**；`mode !== 'she-first'` 时不得出现。 */
  readonly text?: string;
}

/** 未裁原样（L188「⚠️ **仍待定**(产品级)」）：本件**不发明**占位句。 */
export const FIRST_UTTERANCE_UNDECIDED: FirstUtteranceDecision = { mode: 'undecided' };

/**
 * 校验裁定槽。三条各自**真抛**：
 * - `mode` 不在三值内 ⇒ 抛；
 * - `mode='she-first'` 但 `text` 空／缺 ⇒ 抛（「她先说」就必须有那一句，本件不替她写）；
 * - `mode='undecided'` 却带了 `text` ⇒ 抛（**未裁不许被悄悄填上一句**，L188）。
 */
export function assertFirstUtteranceDecision(decision: FirstUtteranceDecision): FirstUtteranceDecision {
  if (decision === null || typeof decision !== 'object') {
    throw new Error('第一步裁定槽缺失：初始化清单.md L151「她开口说的第一句话」');
  }
  if (!FIRST_UTTERANCE_MODES.includes(decision.mode)) {
    throw new Error(
      `谁先说只能是 ${FIRST_UTTERANCE_MODES.join(' / ')}（初始化清单.md L151），收到 ${String(decision.mode)}`,
    );
  }
  const text = decision.text;
  if (decision.mode === 'she-first' && (typeof text !== 'string' || text.trim() === '')) {
    throw new Error('「她先说」必须给出那一句：初始化清单.md L151（本件不代写开场白）');
  }
  if (decision.mode !== 'she-first' && text !== undefined) {
    throw new Error('初始化清单.md L188「⚠️ **仍待定**(产品级)」：未裁或用户先说时不得带她的话');
  }
  return decision;
}
