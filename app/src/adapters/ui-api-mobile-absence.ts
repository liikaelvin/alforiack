/**
 * adapters/ui-api-mobile-absence.ts —— 手机页（**对话页**）顶部的「你不在的时候」区块（B-24）
 *
 * ## 口径（简报逐字）
 * ```
 * traces 非空 ⇒ 顶部可折叠区块「你不在的时候」，逐条按时间（人类可读时刻）
 * hibernate    ⇒ 文案不同（"很久没见"），不逐条铺开
 * 空           ⇒ **不渲染区块**
 * ```
 *
 * ## 三条纪律
 * 1. **空 ⇒ 不渲染**：区块默认 `hidden`，只有真读到非空 `traces` 才摘掉 `hidden`
 *    （`DECISIONS #62`：空跑的点不显示，界面上什么都不出现是对的）。
 * 2. **零写死色值**：本区块**只加结构**（`<details>`／`<ul>`／`<li>`／`<p class="hint">`），
 *    不写任何 `#rrggbb`／`rgb()`／`hsl()`／颜色名——配色归主题，不在这里定。
 * 3. **只读**：页内只 `GET /absence/traces`，不写盘、不改状态。
 *
 * ## 时刻怎么给人看
 * 每条用 `toLocaleString` 由**浏览器**按本机时区呈现（页面不自己换算时区、不拼死格式）。
 */

/** 区块的固定 id（页内脚本与自验读数都读它）。 */
export const ABSENCE_BLOCK_ID = 'absence';
export const ABSENCE_LIST_ID = 'absence-list';
export const ABSENCE_NOTE_ID = 'absence-note';
export const ABSENCE_SUMMARY_ID = 'absence-summary';

/** 区块标题（**逐字**来自 `#61`「界面上出现了这一段用户不在的时候角色的痕迹」）。 */
export const ABSENCE_TITLE = '你不在的时候';

/** 冬眠那一段的文案（**不逐条铺开**；「很久没见」是简报给的词）。 */
export const ABSENCE_HIBERNATE_TEXT = '很久没见。这一段空白按冬眠结算，就不一条条铺开了。';

/** 顶部区块的 HTML（默认 `hidden`：空态**不渲染**）。 */
export function absenceBlockHtml(): string {
  return `<details id="${ABSENCE_BLOCK_ID}" hidden>
  <summary id="${ABSENCE_SUMMARY_ID}">${ABSENCE_TITLE}</summary>
  <p id="${ABSENCE_NOTE_ID}" class="hint" hidden></p>
  <ul id="${ABSENCE_LIST_ID}"></ul>
</details>
`;
}

/**
 * 页内脚本那一段：`loadAbsence()`（读端点）＋ `renderAbsence()`（空⇒隐藏／冬眠⇒只给一句／否则逐条列）。
 * 由 `pair` 成功、页面重新聚焦、以及每一轮对话结束后调用（**不轮询、不定时器**）。
 */
export function mobilePageScriptAbsence(): string {
  return `
/* ★ B-24「你不在的时候」：读 GET /absence/traces ⇒ 顶部可折叠区块。
   空 ⇒ 区块不渲染（hidden）；hibernate ⇒ 只给一句「很久没见」、不逐条铺开。 */
function absenceHide() {
  var block = document.getElementById('${ABSENCE_BLOCK_ID}');
  if (block === null) { return; }
  block.hidden = true;
  var list = document.getElementById('${ABSENCE_LIST_ID}');
  if (list !== null) { list.textContent = ''; }
  var note = document.getElementById('${ABSENCE_NOTE_ID}');
  if (note !== null) { note.hidden = true; note.textContent = ''; }
}

function absenceWhen(at) {
  /* 时刻由浏览器按本机时区呈现（页面不自己换算、不拼死格式） */
  var when = new Date(at * 1000);
  return isNaN(when.getTime()) ? String(at) : when.toLocaleString();
}

function renderAbsence(data) {
  var block = document.getElementById('${ABSENCE_BLOCK_ID}');
  var list = document.getElementById('${ABSENCE_LIST_ID}');
  var note = document.getElementById('${ABSENCE_NOTE_ID}');
  var summary = document.getElementById('${ABSENCE_SUMMARY_ID}');
  if (block === null || list === null || note === null || summary === null) { return; }
  var traces = data && data.traces ? data.traces : [];
  if (!traces.length) { absenceHide(); return; }   /* 空 ⇒ 不渲染区块 */
  block.hidden = false;
  list.textContent = '';
  note.textContent = '';
  note.hidden = true;
  if (data.kind === 'hibernate') {
    /* 冬眠：文案不同、**不逐条铺开** */
    summary.textContent = '${ABSENCE_TITLE}（很久没见）';
    note.hidden = false;
    note.textContent = ${JSON.stringify(ABSENCE_HIBERNATE_TEXT)};
    return;
  }
  summary.textContent = '${ABSENCE_TITLE}（' + traces.length + ' 条）';
  for (var i = 0; i < traces.length; i += 1) {
    var row = traces[i];
    var item = document.createElement('li');
    item.textContent = absenceWhen(row.at) + '｜' + (row.text || '');
    list.appendChild(item);
  }
}

function loadAbsence() {
  if (token === null) { absenceHide(); return; }
  api('/absence/traces', { method: 'GET' }).then(function (result) {
    if (result.status !== 200) { absenceHide(); return; }
    renderAbsence(result.body && result.body.result !== undefined ? result.body.result : result.body);
  });
}
`;
}
