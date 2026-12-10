/**
 * core/shell/presentation.ts —— **产品壳:只呈现不操作**(P1)＋ **档案冻结**(P2)
 *
 * ## P1 界面只呈现不操作
 * ⇒ 本模块**只导出纯读函数**;返回的 `Presentation` 里**没有任何动作入口**
 *   (没有回调、没有 setter)。**机检**:本模块的导出名里**不得出现** `set`/`write`/`edit`/`mutate` 一类前缀。
 *
 * ## P2 档案冻结、无"再改"
 * ⇒ 档案**只读**:本模块**不导出任何写入口**;留档记"前后哈希"(R-015 口径:真 SHA-256 由适配层算)。
 *   **机检**:`ARCHIVE_WRITE_PATHS = []`(核心没有任何写档案的路径)。
 */

import { renderExpression } from '../expression.js';
import type { ExpressionProfile } from '../../types/expression.js';
import type { Presentation, PresentationItem } from '../../types/shell.js';

/**
 * **核心中"能写档案"的路径全表**。
 * ⇒ P2 判据:**本表必须为空**(档案冻结、无"再改")。
 */
export const ARCHIVE_WRITE_PATHS: readonly string[] = [];

/** 把状态断面呈现成界面描述(**纯读**;不返回任何动作)。 */
export function presentExpression(profile: ExpressionProfile): Presentation {
  const items: PresentationItem[] = renderExpression(profile)
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => ({ label: line.split('=')[0] ?? line, value: line.split('=').slice(1).join('=') }));
  return { kind: 'presentation-only', title: '表达六维(只读呈现)', items };
}

/** 呈现项的标签清单(便于机检"呈现的是同一批维")。 */
export function presentedLabels(presentation: Presentation): readonly string[] {
  return presentation.items.map((item) => item.label);
}
