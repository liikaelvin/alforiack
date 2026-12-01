/**
 * core/id-authority.ts —— **权威 id 的集中映射**(task-67 / `team/id-authority.md`)
 *
 * ## 口径(该文件 §一／§三／§四)
 * - **23 项有权威 id**(出处:`变量列表` L56–65 / L101–106 / L137–142;`初始化清单` L315);
 * - **未载项不得推定**:称呼阈值另两条、依恋更新速率 3 项、时间感知 4 项
 *   ⇒ **保持自拟 ＋ 标「团队自造 · 文档未载」**;
 * - 代码内部标识符可保留,**但集中映射只此一处**。
 *
 * ## 写法对齐(§二)
 * `emo_*` 是**前缀约定且权威表给完整 id** ⇒ 情绪维一律用 **`emo_` ＋ 英文维名**
 * (如 `emo_joy`);此前的**中文维名式**情绪 id 已全部替换。
 */
/** 一条权威 id 登记。 */
export interface AuthoritativeId {
    readonly id: string;
    readonly name: string;
    readonly source: string;
}
/** **23 项有权威 id 的**(出处:`team/id-authority.md` §一)。 */
export declare const AUTHORITATIVE_IDS: readonly AuthoritativeId[];
/** **未载项**(不得推定;保持自拟并标注)。 */
export declare const SELF_INVENTED_IDS: readonly AuthoritativeId[];
/** 未载项的标注(逐项随数据一起出现)。 */
export declare const SELF_INVENTED_LABEL = "\u56E2\u961F\u81EA\u9020 \u00B7 \u6587\u6863\u672A\u8F7D";
