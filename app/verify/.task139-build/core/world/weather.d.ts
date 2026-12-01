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
/** 一个天气类别及其权重(权重值由调用方给)。 */
export interface WeatherWeight {
    readonly name: string;
    readonly weight: number;
}
/** 按累计权重选一个天气;**权重表为空即抛错**(R9)。 */
export declare function selectWeather(uniform: number, weights: readonly WeatherWeight[]): string;
