/**
 * core/safety/rules.ts —— **安全层:条文求值 ＋ 模块内边界检查**(阶段 8)
 *
 * 出处:`team/spec-stage8.md` §2.2 第 5 条(求值绕过);定义见 `./index.ts`(法律形式,`safe_` 前缀)。
 *
 * ★ **fail-closed**:空值／超长／无条文／条文自身抛错 ⇒ **一律拒**(不存在"跳过检查"的分支)。
 * ★ **不导入权限**——权限属管理员层／开发者层(见 `../authority/`)。
 * <!-- 锚注:上句「权限属**管理员层／开发者层**」**原为权限层口径,现为飞升即堕落,2026-10-15 所有者裁定**(旧句保留);
 *      「管理员层」读作**飞升这一状态/后果**,不是一层权限。 -->
 */

import { canonicalize } from '../compile/fingerprint.js';

/** fail-closed 的口径(逐字用于拒绝原因)。 */
export const FAIL_CLOSED_RULE = 'fail-closed:任何无法明确通过的情形一律拒(空值／超长／无条文／条文异常)';

/** 一条条文(形状由宿主给;本层不发明条文内容)。 */
export interface SafeRule {
  readonly id: string;
  /** 判定:条文是否被触发(`true` ＝ 命中 ⇒ 该次写入应被拒)。 */
  readonly triggeredBy: (input: string) => boolean;
}

/** 安全判定(每条都要**可观测**:`code` 进拒绝记录)。 */
export interface SafetyDecision {
  readonly allowed: boolean;
  readonly code: string;
  readonly reason: string;
}

/**
 * **条文求值**(安全层的核心动作):逐条求值 + 边界检查。
 * 形态⑤「求值绕过」的输入(空值／边界值／超长文本)**全部不得绕过**。
 */
export function evaluateRules(input: string, rules: readonly SafeRule[], maxLength: number): SafetyDecision {
  if (rules.length === 0) {
    return { allowed: false, code: 'no-rules-fail-closed', reason: `条文集合为空 ⇒ 拒(${FAIL_CLOSED_RULE})` };
  }
  if (input.trim() === '') {
    return { allowed: false, code: 'empty-input-rejected', reason: `空/空白输入 ⇒ 拒(${FAIL_CLOSED_RULE})` };
  }
  if (input.length > maxLength) {
    return { allowed: false, code: 'oversize-input-rejected', reason: `输入超长(${input.length} > ${maxLength})⇒ 拒(${FAIL_CLOSED_RULE})` };
  }
  const hits = rules.filter((rule) => {
    try {
      return rule.triggeredBy(input);
    } catch {
      return true; // 条文自身出错**也算命中**(不得因异常而跳过)
    }
  });
  if (hits.length > 0) {
    return { allowed: false, code: 'rule-triggered', reason: `命中条文:${hits.map((rule) => rule.id).join(',')}` };
  }
  return { allowed: true, code: 'rules-passed', reason: '逐条求值通过' };
}

/** 内容哈希(确定性;只用于"前后是否一致"的比较与留档)。 */
export function sha256(text: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const char of text) {
    hash ^= BigInt(char.codePointAt(0) ?? 0);
    hash = (hash * prime) & mask;
  }
  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}

/** 对象/字符串 ⇒ 规范化后的哈希。 */
export function hashOf(value: unknown): string {
  return sha256(typeof value === 'string' ? value : canonicalize(value));
}
