/**
 * core/world/prng.ts —— **确定性伪随机**(世界是纯函数:同一 `seed` ＋ 同一 tick 序列 ⇒ 同一产出)
 *
 * 出处:`team/spec-stage4.md` §2.3(离线可精确重放;**零容差、逐字节**)、§3 第 2 条(种子 → 世界的映射)。
 *
 * ★ **不含任何真实随机**:不读时钟、不读环境、不用 `Math.random`。
 *   种子 → FNV-1a 32 位 → xorshift32 状态;**全部为整数位运算**,跨进程/跨平台一致。
 */
/** 由字符串种子派生 32 位初值(FNV-1a 32)。 */
export function seedToState(seed) {
    let hash = 0x811c9dc5;
    for (let i = 0; i < seed.length; i += 1) {
        const code = seed.codePointAt(i);
        if (code === undefined)
            continue;
        hash ^= code & 0xff;
        hash = Math.imul(hash, 0x01000193) >>> 0;
        if (code > 0xff) {
            hash ^= (code >>> 8) & 0xff;
            hash = Math.imul(hash, 0x01000193) >>> 0;
        }
    }
    return hash >>> 0;
}
/** 造一个确定性随机流。 */
export function createPrng(seed) {
    let state = seedToState(seed);
    if (state === 0) {
        state = 0x9e3779b9; // xorshift 不允许零状态(与"随机"无关,是算法前提)
    }
    const next = () => {
        state ^= (state << 13) >>> 0;
        state >>>= 0;
        state ^= state >>> 17;
        state ^= (state << 5) >>> 0;
        state >>>= 0;
        return state;
    };
    return {
        next,
        nextFloat: () => next() / 0x100000000,
    };
}
