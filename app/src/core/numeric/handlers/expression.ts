/**
 * core/numeric/handlers/expression.ts —— **表达**模块的 `handle` 形态（D1：只包一层）
 *
 * ## 包了什么
 * ① 上游 → 六维：既有 `core/expression-derivation.ts:deriveExpressionProfile`（权重缺省＝等分、
 *    阈值缺省＝称呼沿用基线，均由该件自己判并记 `gaps`）；
 * ② 六维 → 注入形态：既有 `core/expression.ts:validateRenderedForm` ＋ `renderExpression`
 *    （一块名＋六行；驱动表泄漏、形状不符即抛）。
 * 本件**不重写算式、不加默认值**，只装配 + 交 `patch`。
 *
 * ## 读盘
 * **0**。基线／上游／权重／阈值全由 main 注入（`signal.payload.derivation`）。
 *
 * ## 编排
 * 不 emits：段间跳转归 main 的分派（A3）。
 */
import { deriveExpressionProfile, type ExpressionDerivationInput } from '../../expression-derivation.js';
import { renderExpression, validateRenderedForm } from '../../expression.js';
import type { HandlerContext, HandlerOutput, RegisteredModule } from '../../main.js';
import type { SignalId } from '../../events.js';
import { asRecord, requireField } from './payload.js';

/** 模块 id＝它的缓存片区名。 */
export const EXPRESSION_MODULE_ID = 'expression';
/** 只监听段 11（`PIPE_SEGMENTS` 的「表达」）。 */
export const EXPRESSION_SIGNALS: readonly SignalId[] = ['s11.expression'];

/** 表达：上游取值 → 六维 → 渲染形态。 */
export async function handleExpression(context: HandlerContext): Promise<HandlerOutput> {
  const { signal } = context;
  if (!EXPRESSION_SIGNALS.includes(signal.id)) {
    throw new Error(`${EXPRESSION_MODULE_ID}：只处理 ${EXPRESSION_SIGNALS.join('／')}，收到「${signal.id}」（不自认信号）`);
  }
  const derivation = asRecord(
    requireField(signal.payload, 'derivation', EXPRESSION_MODULE_ID), EXPRESSION_MODULE_ID, 'derivation',
  ) as unknown as ExpressionDerivationInput;
  const result = deriveExpressionProfile(derivation);
  validateRenderedForm(result.profile);
  const text = renderExpression(result.profile);
  return {
    patch: [{
      owner: EXPRESSION_MODULE_ID,
      data: {
        'expression.profile': { ...result.profile, sentenceLength: { ...result.profile.sentenceLength } },
        'expression.addressRoute': { ...result.addressRoute },
        'expression.text': text,
        'expression.gaps': [...result.gaps],
      },
    }],
    emits: [],
  };
}

/** 契约（`requires`／`provides` 是结构标签；值域归 A1）。 */
export const expressionModule: RegisteredModule = {
  id: EXPRESSION_MODULE_ID,
  on: EXPRESSION_SIGNALS,
  requires: ['expression.baseline', 'expression.upstream', 'expression.weights', 'expression.thresholds'],
  provides: ['expression.profile', 'expression.text'],
  handle: handleExpression,
};
