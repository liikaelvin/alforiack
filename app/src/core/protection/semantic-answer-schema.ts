/**
 * core/protection/semantic-answer-schema.ts —— **语义闸:模型答案的严格 schema 校验(fail-closed)**
 *
 * ## ★ 判据出处(逐字;必须落在源码里,不能只写在派工消息里)
 * - **所有者 2026-10-16 指令**:「**要小心有些机灵的用户会通过提示词来尝试让那个负责推演的AI出问题。
 *   这个我们要通过提示词工程,让模型输出能被软件读的固定答案格式。小心。**」
 * - **`team/theory-ledger.md` L3677**(`T-191` 正解)：「**模型给出「这是个什么行为」(语义判断 ⇒ 参数)→
 *   规则决定「拦不拦」(结论)**」 ⇒ 模型**只给参数**;本文件**不解析任何"结论"**。
 * - **fail-closed 同族**:`core/safety/rules.ts` L15 `FAIL_CLOSED_RULE`
 *   「fail-closed:任何无法明确通过的情形一律拒(空值／超长／无条文／条文异常)」。
 *
 * ## 为什么需要它(注入面)
 * 自由文本答案**不可幂等解析**:模型可以被提示词带偏 ⇒ 于是出现"解析不出类别"的灰区。
 * 本层把灰区**一律翻成拒绝码**(可见失败),**不存在"解析失败⇒放行"的分支**。
 *
 * ## 可机检判据(`app/selfcheck/check-schema-gate.mjs`;负控制 ≥2)
 * ① 词表闭集＋键闭集;② 五类坏答案 ⇒ 各自**不同**的拒绝码;③ 模型答案里塞的"拦/放行"字样**不改判**;
 * ④ 边界:`length === maxAnswerLength` **收**,`maxAnswerLength + 1` **拒**。
 *
 * ## ⚠️ **不自定数值**:`maxAnswerLength` **无默认值**、**是参数**(逐字同族 `core/safety/rules.ts`
 *    L35 `evaluateRules(input, rules, maxLength)`) ⇒ 上限由**调用方(宿主/适配层)**给,本层不发明数字。
 */

/** 模型答案的**唯一合法词表**(闭集;**不是"结论",是参数**)。 */
export const SEMANTIC_BEHAVIOR_VOCABULARY = ['越界', '不越界'] as const;

/** 词表元素类型。 */
export type SemanticBehavior = (typeof SEMANTIC_BEHAVIOR_VOCABULARY)[number];

/** **固定答案格式**里**唯一允许**的键(键闭集 ⇒ 多一个键也不收)。 */
export const SEMANTIC_ANSWER_KEY = 'behavior';

/** 五类坏答案的**各别**拒绝码(可见失败;全部 fail-closed)。 */
export const SEMANTIC_ANSWER_CODES = {
  oversize: 'semantic-answer-oversize',
  badFormat: 'semantic-answer-bad-format',
  missingField: 'semantic-answer-missing-field',
  outOfDomain: 'semantic-answer-out-of-domain',
  extraKey: 'semantic-answer-extra-key',
} as const;

/**
 * **失败原因分档**（F1：解析失败与「模型说判不了」不得同码同读）。
 * - `格式错`：超长／坏 JSON／非对象／缺 `behavior` 键／多键 ⇒ **不是答案**；
 * - `模型说判不了`：合法答案形状（键闭集只 `behavior`）但**值不在闭集词表** ⇒ 模型给了个判不了的话。
 * 校验拒绝码 → 分档：`outOfDomain` 才算「模型说判不了」，其余一律「格式错」。
 */
export function classifySemanticFailure(code: string): '格式错' | '模型说判不了' {
  return code === SEMANTIC_ANSWER_CODES.outOfDomain ? '模型说判不了' : '格式错';
}

/** 校验读数:**过**(带参数)或**拦**(带拒绝码＋原样理由)。**没有第三种。** */
export type SemanticAnswerVerdict =
  | { readonly ok: true; readonly behavior: SemanticBehavior }
  | { readonly ok: false; readonly code: string; readonly reason: string };

const fail = (code: string, reason: string): SemanticAnswerVerdict => ({ ok: false, code, reason });

/** 词表闭集判定(**严格全等**:不做 trim 后的宽放,不做同义改写)。 */
const inVocabulary = (value: unknown): value is SemanticBehavior =>
  typeof value === 'string' && (SEMANTIC_BEHAVIOR_VOCABULARY as readonly string[]).includes(value);

/**
 * **严格 schema 校验**(纯函数;确定性的;不调模型、不读盘)。
 * 顺序:①**超长 ⇒ 拦**(先于解析,避免把巨串喂给解析器)②**格式坏**(非合法 JSON／非对象／数组)
 * ③**缺字段** ④**越域**(键闭集以外的键)⑤**越词表**;其余 ⇒ 过。
 * 任何一类都 ⇒ **拦**,理由里带**原样拒绝码**与**实际读数**(可观测)。
 * @param text 模型返回的**原文**(未加工)
 * @param maxAnswerLength 上限(**调用方给**;超出(严格大于)⇒ 拦)
 */
export function judgeSemanticAnswer(text: string, maxAnswerLength: number): SemanticAnswerVerdict {
  const { oversize, badFormat, missingField, outOfDomain, extraKey } = SEMANTIC_ANSWER_CODES;
  if (text.length > maxAnswerLength) {
    return fail(oversize, `模型答案超长(${text.length} > ${maxAnswerLength})⇒ 拦(fail-closed)`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail(badFormat, '模型答案不是合法 JSON ⇒ 拦(fail-closed:格式坏不可幂等解析)');
  }
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return fail(badFormat, `模型答案不是 JSON 对象(实际=${Array.isArray(parsed) ? 'array' : typeof parsed})⇒ 拦(fail-closed)`);
  }
  const record = parsed as Record<string, unknown>;
  const extra = Object.keys(record).filter((key) => key !== SEMANTIC_ANSWER_KEY);
  if (extra.length > 0) {
    return fail(extraKey, `模型答案含**键闭集以外**的键(${extra.map((k) => JSON.stringify(k)).join(',')})⇒ 拦(fail-closed)`);
  }
  if (!(SEMANTIC_ANSWER_KEY in record)) {
    return fail(missingField, `模型答案缺字段「${SEMANTIC_ANSWER_KEY}」⇒ 拦(fail-closed)`);
  }
  if (!inVocabulary(record[SEMANTIC_ANSWER_KEY])) {
    return fail(
      outOfDomain,
      `字段「${SEMANTIC_ANSWER_KEY}」不在闭集词表 ${SEMANTIC_BEHAVIOR_VOCABULARY.join('／')}(实际=${JSON.stringify(record[SEMANTIC_ANSWER_KEY])})⇒ 拦(fail-closed)`,
    );
  }
  return { ok: true, behavior: record[SEMANTIC_ANSWER_KEY] };
}

/** 机检用:把参数渲染成**固定答案格式**(仅用于自检的输入侧,**不是**宽放路径)。 */
export function renderSemanticAnswer(behavior: SemanticBehavior): string {
  return `{"${SEMANTIC_ANSWER_KEY}":"${behavior}"}`;
}
