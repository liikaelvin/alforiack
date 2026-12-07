/**
 * cli/ui-shell-view.ts —— PC 端本地窗口壳的**窗口视图 HTML**（自 `cli/ui-shell.ts` 按职责分出；纯函数，无副作用）
 *
 * 拆分口径（`fix-lines`，400 行红线）：**页面拼装**从壳里搬出来成 `renderViewHtml(view)`；
 * 壳把实跑出来的读数（世界门、接线、必答项、插件清单…）当参数传进来。
 * 输出与拆分前**逐字节相同**：本文件只做字符串拼接，不读文件、不联网、不改任何状态。
 * ⚠️ 首行标签顺序即页面顺序；`check-ui-line.mjs` 的原样锚（`装了什么看得见（D2／U-07`、`本页**不放退出按钮**`…）
 * 仍落在 `cli/ui-shell.ts` 里（那里是**数据**），本文件只负责**渲染**。
 */

import { READ_ACTIONS, WRITE_ACTIONS } from '../adapters/ui-api.js';
import { initStepHeading } from '../adapters/ui-api-form-fragments.js';
import { INIT_STEP_LABELS } from '../core/compile/world.js';

/** 必答项（V1–V8）的一行。 */
export interface RequiredItem {
  readonly id: string;
  readonly what: string;
  readonly reading: unknown;
}

/** 世界门的三条拒绝读数（形状＝`core/compile/world.js` 的 `WorldValidation` 判定的**子集**：只读 code/message）。 */
interface WorldRefusal {
  readonly code: string | null;
  readonly message: string | null;
}

/** 界面上四类（C3）的一行。 */
interface CategoryItem {
  readonly key: string;
  readonly name: string;
  readonly content: string;
  readonly landsOn: string;
}

/** 渲染窗口视图所需的**全部**读数（都由壳跑出来，本文件不自己取数）。 */
export interface ViewInput {
  readonly worldSection: string;
  readonly worldMissingBoth: WorldRefusal;
  readonly worldMissingNature: WorldRefusal;
  readonly worldMissingCiv: WorldRefusal;
  readonly worldComplete: { readonly ok: boolean };
  readonly worldWriteStatus: number;
  readonly worldRefusedStatus: number;
  readonly worldMissingCivRefusedStatus: number;
  readonly worldNatureReadBack: string | undefined;
  readonly worldCivReadBack: string | undefined;
  readonly worldNatureAtConfirm: string | undefined;
  readonly compiledFingerprint: unknown;
  readonly radarResult: Record<string, unknown>;
  readonly requiredItems: readonly RequiredItem[];
  readonly noticeText: unknown;
  readonly restartAfterConfirmCode: string | null;
  readonly pluginsStatus: number;
  readonly installedList: readonly Record<string, unknown>[] | null;
  readonly categories: readonly CategoryItem[];
}

/** 页面主体（改写前 `ui-shell.ts` 里那段 `viewHtml` 数组拼接的**逐字迁移**）。 */
export function renderViewHtml(view: ViewInput): string {
  return [
    '<!doctype html><meta charset="utf-8"><title>她 · 初始化</title>',
    '<h1>她 · 初始化（PC 端本地窗口壳）</h1>',
    `<h2>初始化四步（顺序照 C7：${INIT_STEP_LABELS.join(' → ')}）</h2>`,
    initStepHeading(1, '角色 ＋ 世界'),
    view.worldSection,
    '<p>世界门（**实跑** `core/compile/world.js` 的校验）：',
    `两维都没挑 ⇒ <strong>${String(view.worldMissingBoth.code)}</strong>；只缺自然环境 ⇒ <strong>${String(view.worldMissingNature.code)}</strong>；`,
    `只缺人文环境 ⇒ <strong>${String(view.worldMissingCiv.code)}</strong>；两维齐 ⇒ ok=${String(view.worldComplete.ok)}。</p>`,
    // `task-172`：**接线读数**（页上也看得见：写没写进去、读回是不是它）
    `<p>世界接线（实跑）：写档案带 world ⇒ status=${String(view.worldWriteStatus)}；` +
      `缺自然环境（服务端）⇒ status=${String(view.worldRefusedStatus)}；缺人文环境（服务端）⇒ status=${String(view.worldMissingCivRefusedStatus)}；` +
      `<strong>GET /init/world 读回</strong>＝${String(view.worldNatureReadBack ?? '(未落)')} × ${String(view.worldCivReadBack ?? '(未落)')}；` +
      `确认时回显＝${String(view.worldNatureAtConfirm ?? '(无)')}。</p>`,
    initStepHeading(2),
    `<p>POST /init/compile（本地程序；不改她）—— 指纹 ${String(view.compiledFingerprint ?? '(缺)')}</p>`,
    initStepHeading(3),
    `<h2>图</h2>${String(view.radarResult['figure'] === undefined ? '(缺)' : (view.radarResult['figure'] as { svg?: string }).svg ?? '(缺)')}`,
    `<h2>数据</h2><pre>${String(JSON.stringify((view.radarResult['data'] as Record<string, unknown> | undefined)?.['groups'] ?? []).slice(0, 1200))}</pre>`,
    `<h2>描述</h2><p>${String(view.radarResult['description'] ?? '(缺)')}</p>`,
    initStepHeading(4),
    '<h2>必答项</h2><ul>',
    ...view.requiredItems.map((item) => `<li>${item.id} ${item.what}：${String(JSON.stringify(item.reading)).slice(0, 200)}</li>`),
    '</ul>',
    `<p><strong>${String(view.noticeText ?? '(缺)')}</strong></p>`,
    `<!-- 重来入口：POST /init/restart（确认前可重来；确认后拒绝 ${String(view.restartAfterConfirmCode ?? '?')}） -->`,
    '<button>同意（确认后不可改）</button> <button>重来（确认前；确认后会被拒）</button>',
    // `task-164`：**只读查看类与初始化步骤结构分开**（"随便看"另起一段，**不是四步之一**）。
    '<h2>随便看（只读；不是初始化步骤）</h2>',
    '<ul>',
    ...READ_ACTIONS.map((action) => `<li>${action}（只读；界面无写入口）</li>`),
    '</ul>',
    // ★ 【impl-ui · 改动①】C3 四类清单（**只读呈现**；类别名照抄 `team/spec-ui.md` §2.2）
    '<h2>界面四类（C3：界面上只有这四类；类别名照抄 `team/spec-ui.md` §2.2）</h2>',
    '<ul>',
    ...view.categories.map((item) => `<li data-dsh-category="${item.key}">第${item.key}类 ${item.name}：${item.content}｜code-lands-on: ${item.landsOn}</li>`),
    '</ul>',
    // ★ 【impl-ui · 改动③】退出／退潮＝**UI 动作**（读面陈述；本页**不放**按钮 ⇒ 不发任何 POST）
    '<h2>退出／退潮（UI 动作，不是角色机制）</h2>',
    '<p>这是**读面陈述**：`点击退出` 属**本地壳动作**，不改她的任何状态。本页**不放退出按钮**（放了就要一条新写入口）',
    `⇒ 本页只列出**既有**写入口：${WRITE_ACTIONS.map((action) => `\`${action}\``).join('、')}。`,
    '**再新增写入口须另裁**（依据 `team/spec-ui.md` L23 的口径 ＋ `team/spec-ui.md` L427 装上去的东西只能扩充她「注意到」什么）。</p>',
    // ★ 【impl-ui · 改动②】装了什么看得见（读 `GET /plugins` 的结果；读不到 ⇒ 如实写）
    '<h2>装了什么看得见（D2／U-07：读 `GET /plugins`）</h2>',
    `<p>状态＝${String(view.pluginsStatus)}；装着的模块＝` + installedInline(view.installedList) + '</p>',
  ].join('\n');
}

/** 插件清单的**页内一行**（读不到 ⇒ 如实写「(读不到)」；**不发明条目**）。 */
function installedInline(list: readonly Record<string, unknown>[] | null): string {
  if (list === null) return '<strong>(读不到)</strong>（读回失败或形状不符 ⇒ **不发明条目**）';
  if (list.length === 0) return '<strong>(0 条)</strong>';
  return list.map((item) => `<code>${String(item['id'])}</code>（enabled=${String(item['enabled'])}；layer=${String(item['declaredLayer'])}）`).join('、');
}
