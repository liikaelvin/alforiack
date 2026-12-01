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
/** FNV-1a 64:逐**码点**滚动(中文按码点,不按 UTF-8 字节,保证跨平台一致)。 */
export declare function fnv1a64(text: string): string;
/** 数字的稳定文本形式(含 `-0`;`NaN`/`±Infinity` 显式写出,不落进 JSON 的 `null`)。 */
export declare function canonicalNumber(value: number): string;
/**
 * **规范化序列化**:与键插入顺序无关、与空白无关、与平台无关。
 * 只接受 JSON 可表达的值 ＋ 上述数字形式;其余类型显式报错,不静默糊过去。
 */
export declare function canonicalize(value: unknown): string;
/** 产出级指纹:`fnv1a64:<16 位十六进制>`。 */
export declare function fingerprintOf(value: unknown): string;
