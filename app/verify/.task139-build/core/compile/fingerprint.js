/**
 * core/compile/fingerprint.ts —— **确定性指纹**(口径见 spec §3「指纹口径」)
 *
 * 要求(可读 spec §3):对象＝**29 项数值 ＋ 三块文本 ＋ 证据集合**;
 * **不规定算法**,只要求**确定性**与**敏感**。
 *
 * 实现选择(零依赖,不引任何包):
 * - **规范化序列化**:对象键排序、数字用 `String(n)`(并对 `-0` 显式写成 `-0`)、
 *   数组按原序 —— 于是「同样的内容、不同的键插入顺序」得到**同一个**待哈希串;
 * - **FNV-1a 64**(BigInt 实现)滚动哈希,输出 16 位十六进制。
 *
 * ⚠️ **这不是密码学哈希**:只保证确定性与敏感性。若要求抗碰撞强度,应改用密码学哈希
 *    (需引依赖或允许 `node:crypto`),那属权限问题,已列为待确认。
 */
const FNV_OFFSET_BASIS = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const MASK_64 = 0xffffffffffffffffn;
/** FNV-1a 64:逐**码点**滚动(中文按码点,不按 UTF-8 字节,保证跨平台一致)。 */
export function fnv1a64(text) {
    let hash = FNV_OFFSET_BASIS;
    for (let i = 0; i < text.length; i += 1) {
        const code = text.codePointAt(i);
        if (code === undefined) {
            continue;
        }
        hash ^= BigInt(code);
        hash = (hash * FNV_PRIME) & MASK_64;
        if (code > 0xffff) {
            i += 1; // 代理对:低位已含在码点里
        }
    }
    return hash.toString(16).padStart(16, '0');
}
/** 数字的稳定文本形式(含 `-0`;`NaN`/`±Infinity` 显式写出,不落进 JSON 的 `null`)。 */
export function canonicalNumber(value) {
    if (Number.isNaN(value))
        return 'NaN';
    if (value === Number.POSITIVE_INFINITY)
        return 'Infinity';
    if (value === Number.NEGATIVE_INFINITY)
        return '-Infinity';
    if (Object.is(value, -0))
        return '-0';
    return String(value);
}
/**
 * **规范化序列化**:与键插入顺序无关、与空白无关、与平台无关。
 * 只接受 JSON 可表达的值 ＋ 上述数字形式;其余类型显式报错,不静默糊过去。
 */
export function canonicalize(value) {
    if (value === null)
        return 'null';
    switch (typeof value) {
        case 'boolean':
            return value ? 'true' : 'false';
        case 'number':
            return canonicalNumber(value);
        case 'string':
            return JSON.stringify(value);
        case 'undefined':
            return 'undefined';
        default:
            break;
    }
    if (Array.isArray(value)) {
        return `[${value.map((item) => canonicalize(item)).join(',')}]`;
    }
    if (typeof value === 'object') {
        const entries = Object.entries(value).sort((left, right) => left[0] < right[0] ? -1 : left[0] > right[0] ? 1 : 0);
        const parts = entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalize(item)}`);
        return `{${parts.join(',')}}`;
    }
    throw new Error(`规范化序列化不支持的类型:${typeof value}`);
}
/** 产出级指纹:`fnv1a64:<16 位十六进制>`。 */
export function fingerprintOf(value) {
    return `fnv1a64:${fnv1a64(canonicalize(value))}`;
}
