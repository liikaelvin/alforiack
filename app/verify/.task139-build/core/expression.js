/**
 * core/expression.ts —— **表达六维的正式键名与顺序**(渲染侧的唯一来源)
 *
 * 出处:`变量定义` §3.1–§3.6;键名与顺序经 Lead 任务单 task-22 / L-19 转达。
 *
 * ## ★ 注入形态(L-19)
 * 只输出「**编号＋名称＝数值**」六行(**顺序即下表顺序**);
 * **不携带任何定性解释**,也**不出现「高/低」这类标签**。
 * ⇒ 渲染函数只做字符串拼接,没有任何判断数值含义的分支。
 *
 * ## ★ 形状对齐(task-22 要点 3)
 * 每维带一个 `kind`:`interval`(句长·两端)/ `scalar`(四个标量)/ `selector`(称呼·三选一)。
 * 渲染方式各不相同 —— 它们**不是同一种数**。
 */
/**
 * **正式键名与顺序的唯一来源**(六个维度,顺序即数组顺序)。
 * 出处:`变量定义` §3.1–§3.6。改动这里即改动整个注入形态。
 */
export const EXPRESSION_DIMENSIONS = [
    {
        index: 1,
        name: '句长',
        kind: 'interval',
        render: (p) => `[${String(p.sentenceLength.min)}, ${String(p.sentenceLength.max)}]`,
    },
    { index: 2, name: '动作密度', kind: 'scalar', render: (p) => String(p.actionDensity) },
    { index: 3, name: '比喻温度', kind: 'scalar', render: (p) => String(p.metaphorTemperature) },
    { index: 4, name: '自我暴露', kind: 'scalar', render: (p) => String(p.selfDisclosure) },
    { index: 5, name: '主动', kind: 'scalar', render: (p) => String(p.initiative) },
    { index: 6, name: '称呼', kind: 'selector', render: (p) => String(p.addressForm) },
];
/** 维度个数(校验用:必须是六维)。 */
export const EXPRESSION_DIMENSION_COUNT = EXPRESSION_DIMENSIONS.length;
/** 状态断面第一行:块名(不是对数值含义的解释)。 */
export const EXPRESSION_BLOCK_LABEL = '表达六维:';
/**
 * 把表达六维渲染成注入里的状态断面。
 *
 * 输出形如:
 * ```
 * 表达六维:
 * 1 句长=[0.2, 0.4]
 * 2 动作密度=0.4
 * …
 * 6 称呼=1
 * ```
 */
export function renderExpression(profile) {
    const lines = EXPRESSION_DIMENSIONS.map((dimension) => `${dimension.index} ${dimension.name}=${dimension.render(profile)}`);
    return [EXPRESSION_BLOCK_LABEL, ...lines].join('\n');
}
