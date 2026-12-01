/**
 * core/world/prng.ts —— **确定性伪随机**(世界是纯函数:同一 `seed` ＋ 同一 tick 序列 ⇒ 同一产出)
 *
 * 出处:`team/spec-stage4.md` §2.3(离线可精确重放;**零容差、逐字节**)、§3 第 2 条(种子 → 世界的映射)。
 *
 * ★ **不含任何真实随机**:不读时钟、不读环境、不用 `Math.random`。
 *   种子 → FNV-1a 32 位 → xorshift32 状态;**全部为整数位运算**,跨进程/跨平台一致。
 */
/** 由字符串种子派生 32 位初值(FNV-1a 32)。 */
export declare function seedToState(seed: string): number;
/** 确定性随机流。 */
export interface Prng {
    /** 下一个 32 位无符号整数。 */
    next(): number;
    /** 下一个 [0,1) 的浮点(由 32 位整数换算,**确定性**)。 */
    nextFloat(): number;
}
/** 造一个确定性随机流。 */
export declare function createPrng(seed: string): Prng;
