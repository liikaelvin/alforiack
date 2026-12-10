/**
 * core/memory/offset-guardrails.ts —— **「谁给偏移」沿用初始化的那一套：三条护栏 ＋「同一个东西、同一套规矩」**
 * （资产 `记忆系统.md` L609–L618）
 *
 * ## 出处（原样句，逐字）
 * L609「### "谁给偏移"沿用初始化的那一套」
 * L613「| **有界** | 单条偏移不能顶穿任何一项 |」
 * L614「| **可校验** | 必须能**指回那件具体的事** |」
 * L615「| **可说"没有依据"** | 一件不够格的事,不该产生偏移 |」
 * L617「**这和初始化里的偏移是同一个东西、同一套规矩——不同的是时标。**」
 *
 * ## 本条补的是什么
 * 改前：`grep -rn -E "有界|可校验|不够格的事" app/src/core/memory` ⇒ 三护栏**无一份登记**（只 `growth-reversal.ts` 另有一处「指回」用于回退判据）
 *   ⇒ 核心记忆带来的偏移可以无界、可以指不回具体的事、可以乱给「没有依据」也不知道该谁说，**代码不报错**。
 *
 * ## 边界（不越权·时标不在本件）
 * L618「**初始化一次性给;核心记忆逐年给。**」已由 `time-ruling-block.ts` 按所有者裁定列入「不得作依据」⇒
 *   本件**不登记时标**、不出现该句、**不声明**初始化与核心记忆的时标差异；只登记 L613–L615 三护栏与 L617 的「同一套规矩」。
 *
 * ## 数值纪律（R9）
 * **不新增数值常量**：`609/613/614/615/617` 是**资产行号**；三护栏的文字是 L613–L615 原样。
 */

/** L611–L615 原样：三条护栏（`means` 逐字取表行右列；顺序照原文）。 */
export const OFFSET_GUARDRAILS = [
  { name: '有界', means: '单条偏移不能顶穿任何一项', line: 613 },
  { name: '可校验', means: '必须能指回那件具体的事', line: 614 },
  { name: '可说"没有依据"', means: '一件不够格的事,不该产生偏移', line: 615 },
] as const;

/** L617 原样：与初始化里的偏移是同一个东西、同一套规矩（时标一句不入本件，见文件头「边界」）。 */
export const OFFSET_SAME_RULES_AS_INIT = '这和初始化里的偏移是同一个东西、同一套规矩——不同的是时标';

/** 一次「偏移来源」的申报：点名了哪些护栏、该偏移能指回的具体证据。 */
export interface OffsetGuardrailSpec {
  readonly guardrails: readonly string[];
  readonly evidence: string;
}

/**
 * 偏移护栏的核对（L613–L615，**只判**）。
 * - 护栏名不在三项内（自造第四条／近义改写）⇒ **抛错**；
 * - 漏报护栏（三护栏没有全部在场）⇒ **抛错**（L617「同一套规矩」＝三护栏整组适用）；
 * - 申报了「可校验」却给不出具体证据（空串）⇒ **抛错**（L614「必须能指回那件具体的事」）。
 */
export function requireOffsetGuardrail(spec: OffsetGuardrailSpec): readonly string[] {
  for (const name of spec.guardrails) {
    if (!OFFSET_GUARDRAILS.some((row) => row.name === name)) {
      throw new Error(`偏移护栏只有 L613–L615 的三条(${OFFSET_GUARDRAILS.map((row) => row.name).join('／')});收到 ${JSON.stringify(name)}`);
    }
  }
  const missing = OFFSET_GUARDRAILS.filter((row) => !spec.guardrails.includes(row.name));
  if (missing.length > 0) {
    throw new Error(`L617「${OFFSET_SAME_RULES_AS_INIT}」:缺护栏 ${missing.map((row) => row.name).join('／')}(L613–L615 三条整组适用)`);
  }
  if (spec.evidence.trim() === '') {
    throw new Error('L614「必须能指回那件具体的事」:可校验的偏移不能给空证据');
  }
  return spec.guardrails;
}
