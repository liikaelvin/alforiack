/**
 * core/injection.ts —— **注入 / 断面组装**(核心侧)
 *
 * 出处:`team/spec-stage1.md` §1(一句话进来 → 注入 → 一次模型调用 → 一句话出去)、
 * §3(最小新增①:注入 / 断面组装,核心侧)、§2(注入表达六维有效、注入情绪无效)。
 *
 * **纯函数**:无 IO、无定时器、无轮次计数;同一输入 ⇒ 同一输出。
 */

import { renderExpression } from './expression.js';
import type { ArchiveInput, Injection, InjectionSections, StateInput } from '../types/injection.js';

/**
 * 组装注入内容。
 *
 * - `archive` 断面:人设文本;
 * - `expression` 断面:**唯一**随状态变化的断面 —— 渲染交给 `./expression.js` 的
 *   正式键名有序表(L-19:只出「编号＋名称＝数值」,不出解释文字);
 * - `constraint` 断面:同一约束;
 * - `state.emotion`:**不参与渲染**,只被记进 `excluded`(spec §2:注入情绪无效)。
 */
export function assembleInjection(
  archive: ArchiveInput,
  state: StateInput,
  constraint: string,
): Injection {
  const sections: InjectionSections = {
    archive: ['档案(人设):', archive.persona].join('\n'),
    expression: renderExpression(state.expression),
    constraint: ['约束:', constraint].join('\n'),
  };

  const excluded: string[] = [];
  if (state.emotion !== undefined) {
    excluded.push('emotion');
  }

  const text = [sections.archive, sections.expression, sections.constraint].join('\n\n');
  return { sections, excluded, text };
}
