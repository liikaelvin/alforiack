#!/usr/bin/env node
/**
 * app/selfcheck/check-ui-line.mjs —— **UI 线「能做的三条」机检**（`impl-ui`；单进程）
 *
 * 覆盖 `app/reports/impl-ui-line.md` 的三条**只读呈现**改动（都落在 `app/src/cli/ui-shell.ts`）。
 * 判据分两层：**① 源文件原样锚**（改动确实在源里，改前该锚 0 命中）；**② 跑一次真实的壳**
 * （`node app/dist/cli/ui-shell.js`）读它**实际产出的 HTML 与读数 JSON**。
 * ⚠️ 加载口径：**不用 `dist` 命令跑 `.ts`** —— 实测 Node v24.21.0 直跑本壳报
 *   `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`（构造函数参数属性等），故先 `tsc` 重建 `app/dist`（本脚本不代跑构建）
 *   并按 **mtime：`dist` 必须不早于 `src`** 当场核（防"验到旧产物而真空通过"）。
 *
 * 三条：① 界面四类（C3）页上有 **照抄** `team/spec-ui.md` §2.2 的四类锚 `data-dsh-category` ×4；
 *      ② 装了什么看得见（D2／U-07）页上**逐项**列出 `GET /plugins` 的实际条目（id＋enabled）；
 *      ③ 退出／退潮＝**UI 动作**（读面陈述），且 **`WRITE_ACTIONS` 仍恰 5 条**、无 exit 类动作。
 *
 * 负控制（3 条，都必须**真报错**）：在**改后的文本**上按改动反向造违例，再拿**同一条判据**求值。
 *  ①' 去掉四类渲染行 ⇒ 四类锚必须消失；②' 去掉「装了什么」渲染行 ⇒ 条目锚必须消失；
 *  ③' 往 `WRITE_ACTIONS` 塞一条 `/exit` ⇒ 不再是恰 5 条。三条均带**探针自检**（原样锚存在 ＋ 未变异必通过）。
 *
 * 运行：`node app/selfcheck/check-ui-line.mjs`
 * 退出码：0 全通过 · 1 有断言不通过 · 2 前置条件不满足。
 * ⚠️ 含写操作（临时变体）＋ `child_process` ⇒ `check-all` 按既有口径**跳过**它，按 R-005 **单跑**取读数。
 */

import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** 工作区根（壳按**相对路径**读 `app/data/**` ⇒ 必须以工作区根为 cwd 跑，不是 `app/`）。 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SHELL_TS = fileURLToPath(new URL('../src/cli/ui-shell.ts', import.meta.url));
/** `fix-lines`（400 行红线）：三条改动的**渲染行**按职责搬去了 `cli/ui-shell-view.ts`（同目录）。
 *  ⇒ 原样锚的**文本面**＝壳 ＋ 视图渲染件（**同一个仓库里的同一段渲染行**，判据本身不变）。 */
const SHELL_VIEW_TS = fileURLToPath(new URL('../src/cli/ui-shell-view.ts', import.meta.url));
const UI_TS = fileURLToPath(new URL('../src/adapters/ui-api.ts', import.meta.url));
const SHELL_JS = fileURLToPath(new URL('../dist/cli/ui-shell.js', import.meta.url));
const TMP = fileURLToPath(new URL('../../../_tmp/impl-ui/check-ui-line/', import.meta.url));
const NODE = process.execPath;

let shellText;
let viewText;
let uiText;
try {
  shellText = readFileSync(SHELL_TS, 'utf8');
  viewText = readFileSync(SHELL_VIEW_TS, 'utf8');
  uiText = readFileSync(UI_TS, 'utf8');
} catch (error) {
  console.error(`[ui-line] 前置条件不满足：读不到源文件（${String(error instanceof Error ? error.message : error)}）`);
  process.exit(2);
}
const fingerprint = createHash('sha256').update(shellText).update(viewText).update(uiText).digest('hex').slice(0, 16);

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

/** 从源里摘一段（含首尾锚）；摘不到返回 `''`（不静默跳过）。 */
const sliceBetween = (text, from, to) => {
  const start = text.indexOf(from);
  const end = start === -1 ? -1 : text.indexOf(to, start);
  return start === -1 || end === -1 ? '' : text.slice(start, end);
};
/** 判据纯函数（正控与负控**共用同一条**；`r` ＝ { html, record }）。 */
const verdicts = {
  /** ① 四类锚：页上 4/4 整条（`data-dsh-category` ＋ 名称照抄 ＋ `code-lands-on`）＋ 读数 JSON 记 4 条。 */
  fourCategories: (r) => {
    const wants = [
      ['一', '对话'],
      ['二', '创造角色'],
      ['三', '她自己的东西'],
      ['四', '可选装的'],
    ];
    const rows = wants.map(([key, name]) => r.html.includes(`data-dsh-category="${key}"`) && r.html.includes(`第${key}类 ${name}：`) && r.html.includes('｜code-lands-on: '));
    const recordOk = Array.isArray(r.record?.uiFourCategories?.items) && r.record.uiFourCategories.items.length === 4 && r.record.uiFourCategories.markersPresent === true;
    return { ok: rows.every(Boolean) && recordOk, detail: `整条 4/4＝${String(rows.every(Boolean))}（每条＝锚＋名称＋code-lands-on）；读数 4 条＝${String(recordOk)}` };
  },
  /** ② 条目锚：页上逐个出现 `<code>id</code>` ＋ `（enabled=`，条数＝读数条数。 */
  pluginsListed: (r) => {
    const list = Array.isArray(r.record?.pluginsView?.list) ? r.record.pluginsView.list : null;
    const perItem = list !== null && list.length > 0 && list.every((item) => r.html.includes(`<code>${String(item?.['id'])}</code>`) && r.html.includes(`（enabled=${String(item?.['enabled'])}`));
    return { ok: perItem && r.record?.pluginsView?.renderedInViewHtml === true, detail: `读数 ${String(list === null ? 'null' : list.length)} 条；逐项在场=${String(perItem)}；页上该段=${String(r.record?.pluginsView?.renderedInViewHtml)}` };
  },
  /** ③ 退出陈述 ＋ 写入口恰 5 条且无 exit 类。 */
  exitPerUI: (r) => {
    const list = (r.uiText ?? uiText).match(/export const WRITE_ACTIONS: readonly string\[\] = \[([^\]]*)\]/u)?.[1] ?? '';
    const writes = list.split(',').map((s) => s.trim()).filter(Boolean);
    const exitIn = writes.some((a) => /exit|quit/u.test(a));
    const stated = r.html.includes('退出／退潮（UI 动作，不是角色机制）') && r.html.includes('本页**不放退出按钮**');
    return { ok: stated && writes.length === 5 && !exitIn, detail: `陈述在场=${String(stated)}；写入口 ${String(writes.length)} 条；含 exit 类=${String(exitIn)}` };
  },
};

try {
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  // ─────────── 前置：产物不早于源（防验到旧 dist） ───────────
  let fresh = false;
  let freshDetail = '';
  try {
    const s = statSync(SHELL_TS).mtimeMs;
    const j = statSync(SHELL_JS).mtimeMs;
    fresh = j >= s;
    freshDetail = `src=${new Date(s).toISOString()}；dist=${new Date(j).toISOString()}；dist 不早于 src=${String(fresh)}`;
  } catch (error) {
    freshDetail = `读 mtime 失败（先 tsc -p app/tsconfig.json 重建 dist）：${String(error instanceof Error ? error.message : error)}`;
  }
  check('前置：`app/dist/cli/ui-shell.js` 存在且不早于源（未验旧产物）', fresh, freshDetail);

  // ─────────── 跑一次真实的壳，读它实际写出的页面与读数 ───────────
  const outDir = `${TMP}out-real/`;
  const run = spawnSync(NODE, [SHELL_JS, '--out-dir', outDir], { cwd: ROOT, encoding: 'utf8' });
  let record = null;
  let html = '';
  try {
    record = JSON.parse(readFileSync(`${outDir}ui-shell-session.json`, 'utf8'));
  } catch { /* 留 null */ }
  try {
    html = readFileSync(`${outDir}ui-shell-view.html`, 'utf8');
  } catch { /* 留 '' */ }
  const real = { html, record, uiText };
  check(
    '前置：壳实跑成功（exit 0 ＋ 产出页面与读数 JSON）',
    run.status === 0 && record !== null && html.length > 0,
    `exit=${String(run.status)}；页面=${String(html.length)} 字节；stdout 尾＝${(run.stdout ?? '').trim().slice(-100)}；stderr 尾＝${(run.stderr ?? '').trim().slice(-120)}`,
  );

  // ─────────── 三条正控 ───────────
  const heads = ['界面四类（C3', '装了什么看得见（D2／U-07', '退出／退潮（UI 动作'].map((h) => html.includes(h));
  check('三条改动在页上各有可见段落（改前：三处 0 命中）', heads.every(Boolean), `段落在场＝${JSON.stringify(heads)}`);

  const v1 = verdicts.fourCategories(real);
  check('改动① 页上出现 C3 四类（名称照抄 `team/spec-ui.md` §2.2；4/4 锚）', v1.ok, v1.detail);
  const v2 = verdicts.pluginsListed(real);
  check('改动② 页上逐项列出 `GET /plugins` 的实际条目（id＋enabled）', v2.ok, v2.detail);
  const v3 = verdicts.exitPerUI(real);
  check('改动③ 页上陈述「退出＝UI 动作」，且 `WRITE_ACTIONS` 仍恰 5 条／无 exit 类', v3.ok, v3.detail);

  // ─────────── 负控件（从**改后文本**造违例，用同一条判据求值） ───────────
  // ①'：去掉「四类渲染行」⇒ 四类锚必须消失。
  const catRender = sliceBetween(viewText, '    ...view.categories.map(', '</li>`),');
  check("负控制①'自检 探针前提成立：四类渲染行原样锚存在（能造出'改前'页）", catRender.includes('data-dsh-category'), `渲染行=${String(catRender.length)} 字符`);
  // ②'：去掉「装了什么」渲染行 ⇒ 条目锚必须消失。
  //  `fix-lines`（400 行红线）：条目行现在分两处（渲染行 ＋ 页内一行帮手 `installedInline`）⇒ 锚**分别**在场即成立。
  const plugRender = sliceBetween(viewText, "    '<h2>装了什么看得见（D2／U-07", "'</p>',");
  check("负控制②'自检 探针前提成立：装了什么渲染行原样锚存在", viewText.includes('installedList') && viewText.includes('enabled='), `渲染行=${String(plugRender.length)} 字符（＋页内一行帮手在场=${String(viewText.includes('enabled='))}）`);
  // ③'：塞一条 `/exit` ⇒ 写入口不再恰 5 条。
  const exitLine = "export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];";
  check("负控制③'自检 探针前提成立：`WRITE_ACTIONS` 原样行存在", uiText.includes(exitLine), `含原样行=${String(uiText.includes(exitLine))}`);
  check('负控制自检 未变异的三条判据必须**全通过**（否则负控无对照）', v1.ok && v2.ok && v3.ok, `①${String(v1.ok)}／②${String(v2.ok)}／③${String(v3.ok)}`);

  // ①' 求值：把**四类那一段**整段摘掉（页面行 ＋ 源里的 `name:` 行都摘）⇒ 两个子判据都必须落空。
  const mut1Html = html
    .split('\n')
    .filter((line) => !line.includes('data-dsh-category=') && !line.includes('|code-lands-on:'))
    .join('\n');
  const n1 = verdicts.fourCategories({ ...real, html: mut1Html, record: { ...record, uiFourCategories: { items: [], markersPresent: false } } });
  check(
    "负控制①' 去掉四类渲染行 ⇒ 四类锚必须消失（改动① 这条判据确实会失败）",
    n1.ok === false && mut1Html !== html,
    `变异后页面已变=${String(mut1Html !== html)}；①判据 =${String(n1.ok)}（false＝真报错）；${n1.detail}`,
  );
  // ②' 求值：把页面里 id 锚行摘掉（＝"改前"页只有栏目名、无条目）。
  const mut2Html = html
    .split('\n')
    .filter((line) => !line.includes('<code>'))
    .join('\n');
  const n2 = verdicts.pluginsListed({ ...real, html: mut2Html, record: { ...record, pluginsView: { ...record?.pluginsView, renderedInViewHtml: false } } });
  check(
    "负控制②' 去掉逐项条目锚 ⇒ 该判据必须失败（改动② 确实抓得住「看不见」）",
    n2.ok === false && mut2Html !== html,
    `变异后页面已变=${String(mut2Html !== html)}；②判据 =${String(n2.ok)}（false＝真报错）；${n2.detail}`,
  );
  // ③' 求值：塞一条 `/exit` 进 `WRITE_ACTIONS`。
  const withExit = uiText.replace(exitLine, exitLine.replace("'POST /turn']", "'POST /turn', 'POST /exit']"));
  const n3 = verdicts.exitPerUI({ ...real, uiText: withExit });
  check(
    "负控制③' 塞一条 `/exit` 进 `WRITE_ACTIONS` ⇒ 「仍恰 5 条」必须失败",
    n3.ok === false && withExit !== uiText,
    `变异文本已变=${String(withExit !== uiText)}；③判据 =${String(n3.ok)}（false＝真报错）；${n3.detail}`,
  );

  // ─────────── 落点核：三条改动的**落点文件**只此两处（壳 ＋ 其视图渲染件） ───────────
  const onlyHere = ['UI_FOUR_CATEGORIES', 'data-dsh-category', '装了什么看得见（D2／U-07', '本页**不放退出按钮**'].map((anchor) => shellText.includes(anchor) || viewText.includes(anchor));
  check('三条改动的原样锚都落在 `app/src/cli/ui-shell.ts`（＋其视图渲染件 `ui-shell-view.ts`；只读呈现，未碰路由）', onlyHere.every(Boolean), `锚在场 4/4＝${String(onlyHere.every(Boolean))}`);
} finally {
  rmSync(TMP, { recursive: true, force: true });
}

const failed = results.filter((row) => !row.ok);
for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} · ${row.name}\n        ${row.detail}`);
console.log(`[ui-line] 源指纹=${fingerprint}；${String(results.length - failed.length)}/${String(results.length)} 通过；失败 ${String(failed.length)}`);
process.exitCode = failed.length === 0 ? 0 : 1;
