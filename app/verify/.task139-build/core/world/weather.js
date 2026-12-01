/**
 * core/world/weather.ts —— **天气抽取**(种子 ＋ 权重;**确定性**)
 *
 * 出处:`team/spec-stage4.md` §3 第 1／2 条:锚点含「**种子映射**」与「**天气权重**」;
 * 「随机事件**每小时**独立由种子抽取」。
 *
 * ⚠️ **权重数值＝世界预设库内容 ⇒ 已挂起**(spec §8.2:触发＝接入真实锚点时)。
 *   ⇒ 权重**一律由调用方传入**(夹具测试输入),代码内**没有任何默认权重**;
 *   权重表为空 ⇒ **直接抛错**(R9:先断言条数 > 0,不真空通过)。
 */
/** 按累计权重选一个天气;**权重表为空即抛错**(R9)。 */
export function selectWeather(uniform, weights) {
    if (weights.length === 0) {
        throw new Error('天气权重表为空 —— 拒绝继续(R9:世界预设库数值已挂起,权重须由调用方传入)');
    }
    const total = weights.reduce((acc, entry) => acc + entry.weight, 0);
    if (!(total > 0)) {
        throw new Error(`天气权重合计必须为正,收到 ${total}`);
    }
    let threshold = uniform * total;
    for (const entry of weights) {
        threshold -= entry.weight;
        if (threshold < 0) {
            return entry.name;
        }
    }
    return weights[weights.length - 1].name;
}
