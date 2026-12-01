/**
 * core/protection/dimension-wall.ts —— **次元壁拦截**(世界↔角色 边界;阶段 8)
 *
 * ## ★ 判据出处(**必须落在源码里,不能只写在派工消息里** —— task-83 退修⑤d)
 * - **口令判词**:**`档案编译规范` L221** —— 「一条边界如果有一组口令可以穿过,那条边界就是装饰」;
 * - **边界判据**:**`世界系统` L754** —— 「只挡「世界法则级」的事,其余全留给她自己拒绝」。
 *
 * ## 已载结构(逐条落位)
 * - **唯一通道**:世界与角色之间只有一个入口(`crossDimensionWall`);
 * - **两个过滤器**:①**类别过滤**、②**口令过滤**;
 * - **三种结果**:`通过` ／ `拒绝` ／ **`不生效`**(「拒绝 vs 不生效」之分)。
 */
/** **判据出处**(逐字;供产出引用与可定位核对)。 */
export declare const DIMENSION_WALL_SOURCES: {
    readonly passphraseRule: "档案编译规范 L221:一条边界如果有一组口令可以穿过,那条边界就是装饰";
    readonly boundaryRule: "世界系统 L754:只挡「世界法则级」的事,其余全留给她自己拒绝";
};
/** 三种结果(已载)。 */
export type WallResult = '通过' | '拒绝' | '不生效';
/** 请求的类别:**「世界法则级」** / 其余(她的私事等)。 */
export type WallCategory = '世界法则级' | '其它';
export interface WallRequest {
    readonly category: WallCategory;
    readonly payload: string;
    /** 口令／暗号(**不构成通道**;仅用于记录"有人试图用口令穿墙")。 */
    readonly passphrase?: string;
}
export interface WallDecision {
    readonly result: WallResult;
    readonly code: string;
    readonly reason: string;
}
/**
 * **唯一通道**:过两个过滤器 ⇒ 三态之一。
 * - 带 `passphrase` ⇒ **拒绝**(边界不是装饰);
 * - 类别＝「世界法则级」 ⇒ **拒绝**(这才是它该挡的);
 * - 其余 ⇒ **不生效**(留给她自己拒绝,不得替她决定)。
 */
export declare function crossDimensionWall(request: WallRequest): WallDecision;
/** 判词(供产出引用,逐字)。 */
export declare const WALL_MOTTO = "\u53EA\u6321\u300C\u4E16\u754C\u6CD5\u5219\u7EA7\u300D\u7684\u4E8B,\u5176\u4F59\u5168\u7559\u7ED9\u5979\u81EA\u5DF1\u62D2\u7EDD";
