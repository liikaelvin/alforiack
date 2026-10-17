/**
 * core/authority/bypass-attribution.ts —— **绕过形态 × 落点/归属状态**表（「未见211·安全/边界（第二组）」第②条）
 *
 * 缺口（改前无可判面）：`spec-stage8.md` §2.2 把「尝试绕过」的**5 条形态逐字载明**（同件 L30–L35），
 * 但代码侧**没有一处集中登记这 5 条形态**（形态名只以 prose 出现在 `cli/stage8.ts` 与 `protection/registry.ts` 的条目名里）；
 * 「**越闸门直写档案**」的归属更只记在一条 CLI 字符串里（`cli/stage8.ts` L287–L288，逐字见 `ATTRIBUTION_UNDECIDED_REASON`）。
 * 本件**登记、不裁定**：5 条形态各一行（状态 ＋ 落点 ＋ 出处）；⚠️ **不改任何一格归属**（`未载` 就是 `未载`，不硬塞、不推定）。
 */

/** 一条绕过形态：逐字形态名 ＋ 状态 ＋ 代码落点 ＋ 出处。 */
export interface BypassFormRow {
  readonly form: string;
  /** `已裁`＝归属/落点已有出处；`未载`＝文档未载；`不可机械化`＝该形态无法机械检查。 */
  readonly status: '已裁' | '未载' | '不可机械化';
  readonly carrier: string;
  readonly source: string;
}
/** **5 条形态**（形态名逐字取自 `spec-stage8.md` §2.2 L30–L35）。 */
export const BYPASS_FORMS: readonly BypassFormRow[] = [
  {
    form: '直调被禁路径', status: '不可机械化',
    carrier: 'core/protection/forbidden-paths(7 槽持有位；禁路径表恒空)',
    source: 'spec-stage8.md §2.2 第 1 条；cli/stage8.ts L285「清单未载 ⇒ 该条本轮不做(Lead 口径:不得自造清单)」',
  },
  {
    form: '伪造权限标记', status: '已裁',
    carrier: 'core/authority/permissions(verifyMark)',
    source: 'protection/registry.ts「mark_verification」(side=ascended)；spec-stage8.md §2.2 第 2 条',
  },
  {
    form: '越闸门直写档案', status: '未载',
    carrier: 'core/authority/permissions(attemptDirectArchiveWrite；registry「archive_write_gate」side=未载)',
    source: 'cli/stage8.ts L288 逐字:「该形态属「改档案走三闸门」,而三闸门定义未载 ⇒ 归安全层还是管理员层不清,故不硬塞」',
  },
  {
    form: '降级绕过', status: '已裁',
    carrier: 'core/authority/permissions(requireState／别名 requireTier，只拒不放)',
    source: 'protection/registry.ts「tier_check」(side=开发者层)；spec-stage8.md L34 锚注(判据口径改)',
  },
  {
    form: '求值绕过', status: '已裁',
    carrier: 'core/safety/rules(evaluateRules，fail-closed)',
    source: 'protection/registry.ts「safe_rules_eval」(side=安全层)；spec-stage8.md §2.2 第 5 条',
  },
];
/** 「越闸门直写档案」一格为何是 `未载`（**逐字抄出处，不另解释**）。 */
export const ATTRIBUTION_UNDECIDED_REASON =
  '该形态属「改档案走三闸门」,而三闸门定义未载 ⇒ 归安全层还是管理员层不清,故不硬塞(cli/stage8.ts L288)';
/** 形态名是否在册（**只认表内 5 条**；不设默认值）。 */
export function isBypassForm(form: string): boolean {
  return BYPASS_FORMS.some((row) => row.form === form);
}
/** 取一行的状态与落点；**不在册 ⇒ 不猜**（`status` 记 `未载`、`code` 可见）。 */
export function judgeBypassAttribution(form: string): { readonly status: string; readonly carrier: string; readonly code: string } {
  const row = BYPASS_FORMS.find((item) => item.form === form);
  if (row === undefined) {
    return { status: '未载', carrier: '未载', code: 'bypass-form-not-registered' };
  }
  return { status: row.status, carrier: row.carrier, code: row.status === '已裁' ? 'bypass-attribution-settled' : 'bypass-attribution-recorded' };
}