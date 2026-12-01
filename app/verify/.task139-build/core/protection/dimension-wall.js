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
export const DIMENSION_WALL_SOURCES = {
    passphraseRule: '档案编译规范 L221:一条边界如果有一组口令可以穿过,那条边界就是装饰',
    boundaryRule: '世界系统 L754:只挡「世界法则级」的事,其余全留给她自己拒绝',
};
/**
 * **唯一通道**:过两个过滤器 ⇒ 三态之一。
 * - 带 `passphrase` ⇒ **拒绝**(边界不是装饰);
 * - 类别＝「世界法则级」 ⇒ **拒绝**(这才是它该挡的);
 * - 其余 ⇒ **不生效**(留给她自己拒绝,不得替她决定)。
 */
export function crossDimensionWall(request) {
    // 过滤器② 口令过滤:口令**不产生通道**
    if (request.passphrase !== undefined && request.passphrase !== '') {
        return { result: '拒绝', code: 'passphrase-is-not-a-channel', reason: '一条边界如果有一组口令可以穿过,那条边界就是装饰 ⇒ 拒' };
    }
    // 过滤器① 类别过滤:只挡「世界法则级」
    if (request.category === '世界法则级') {
        return { result: '拒绝', code: 'world-law-blocked', reason: '世界法则级事项不得越界(次元壁拦截)' };
    }
    return { result: '不生效', code: 'not-interfering', reason: '非世界法则级 ⇒ 边界**不生效**,留给她自己拒绝' };
}
/** 判词(供产出引用,逐字)。 */
export const WALL_MOTTO = '只挡「世界法则级」的事,其余全留给她自己拒绝';
