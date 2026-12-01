/**
 * core/safety/rules.ts —— **安全层:条文求值 ＋ 模块内边界检查**(阶段 8)
 *
 * 出处:`team/spec-stage8.md` §2.2 第 5 条(求值绕过);定义见 `./index.ts`(法律形式,`safe_` 前缀)。
 *
 * ★ **fail-closed**:空值／超长／无条文／条文自身抛错 ⇒ **一律拒**(不存在"跳过检查"的分支)。
 * ★ **不导入权限**——权限属管理员层／开发者层(见 `../authority/`)。
 */
import { canonicalize } from '../compile/fingerprint.js';
/** fail-closed 的口径(逐字用于拒绝原因)。 */
export const FAIL_CLOSED_RULE = 'fail-closed:任何无法明确通过的情形一律拒(空值／超长／无条文／条文异常)';
/**
 * **条文求值**(安全层的核心动作):逐条求值 + 边界检查。
 * 形态⑤「求值绕过」的输入(空值／边界值／超长文本)**全部不得绕过**。
 */
export function evaluateRules(input, rules, maxLength) {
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
        }
        catch {
            return true; // 条文自身出错**也算命中**(不得因异常而跳过)
        }
    });
    if (hits.length > 0) {
        return { allowed: false, code: 'rule-triggered', reason: `命中条文:${hits.map((rule) => rule.id).join(',')}` };
    }
    return { allowed: true, code: 'rules-passed', reason: '逐条求值通过' };
}
/** 内容哈希(确定性;只用于"前后是否一致"的比较与留档)。 */
export function sha256(text) {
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
export function hashOf(value) {
    return sha256(typeof value === 'string' ? value : canonicalize(value));
}
