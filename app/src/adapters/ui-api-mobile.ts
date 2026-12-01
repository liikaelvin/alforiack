/**
 * adapters/ui-api-mobile.ts —— **手机页（由电脑服务提供）**（`task-156`）
 *
 * ## 为什么要有这条路由
 * APK 内嵌页用 `file://` 加载，而它原来是 `<script type="module">` ＋ `import './client.js'`
 * ⇒ 手机上**点"配对"毫无反应**（页内**零个** `window.onerror`，连报错都看不见）。
 * ⇒ 改成 **B 方案**：**界面由电脑服务提供**（本文件），APK 里的页只做**薄壳导航**。
 *
 * ## 三条硬口径（机检逐条核）
 * 1. **同源相对路径**：页内**不出现任何 `http://`／`https://` 绝对基址**（API 一律 `/handshake`、`/plugins`…）；
 * 2. **可见失败面**：`window.onerror` ＋ `unhandledrejection` ＋ 屏上**状态/日志区**（加载失败／脚本报错／配对失败／网络不可达都要显示）；
 * 3. **可读呈现**：常用字段直接显示，**原始 JSON 折叠**（所有者反馈"看到的都是源码"）。
 *
 * **不改任何接口语义**：页里调用的还是既有的 8 读／5 写（**只读呈现 + 既定写动作**）。
 *
 * ## `task-164` 追加（R-031：改前 → 改后）
 * - **改前**：页上**没有世界输入**（`env_nature`／`env_civ` **0 命中**）；雷达图在"随便看"那一排
 *   （**在"确认"之后**）；**没有"重来"入口**。
 * - **改后**：① **补 S1b「世界·场景」**（自然环境 4 选 1 ＋ 人文环境 4 选 1 ＋ 可选描述；
 *   **两维强制必选、无默认值**；缺一维 ⇒ **页上可见拒绝且不发请求**）；② 按 **C7 四步**重排
 *   （写档案（角色＋世界）→ 编译 → **看雷达图** → 同意／**重来**），**只读查看类另起一段**；
 *   ③ 补 **`/init/restart`（重来）** 入口（**确认前可重来、确认后拒绝**，按 `OQ-3`；拒绝语来自服务端）。
 * - **未接的部分（如实申报）**：[*改后 · `task-172`*] 世界两维**已接线**：随 `POST /init/archive`
 *   的**可选** `world` 落进**会话承载** `InitSession.world`，并有**只读回读** `GET /init/world`
 *   （页上第 1 步的「世界读回」）＋ 确认时回显；**仍不参与任何计算**（不进编译链输入、不改指纹、不进公式）。
 *   [*改前*] 只做必选门、`wiredIntoSession=false`、挑完即丢。
 */

import type { ServiceRoute } from './local-service.js';
// *（`task-c2-mobile`：世界两维／四步标题的构件**逐字搬进** `ui-api-mobile-form.ts` ⇒ 这里只剩本文件自用的类型。）*

export interface MobilePageConfig {
  readonly serviceId: string;
  readonly protocolVersion: string;
}

/**
 * **`GET /mobile`**（`task-156`）：**只读、未鉴权**（手机**配对前**就要能打开它，否则连页面都进不去）。
 * ⚠️ 这是**第二条免鉴权路由**（第一条是 `/pair/qr`）—— 依 `task-156` 正文新增，按"**新增须走裁定＋登记**"登记。
 * 口径同 `/pair/qr`：**只读**、**只回页面文档**（HTML，**不含任何凭据**）、**不放宽任何写入口**。
 */
export function buildMobileRoutes(config: MobilePageConfig): readonly ServiceRoute[] {
  return [
    {
      method: 'GET',
      path: '/mobile',
      raw: true,
      contentType: 'text/html; charset=utf-8',
      handler: () => mobilePageHtml(config),
    },
  ];
}

/** 手机页标记（机检 ① 用）。 */
export const MOBILE_PAGE_MARKER = 'data-dsh-mobile-page="1"';

/** **测试样例标注**（必须出现在页面上；**不得写成产品内容或正典**）。 */
export const SAMPLE_NOTICE = '测试样例（团队构造，非文档所载）';

/** 九个区块名（**逐字**；机检 ⑫ 核"两份都齐"）。 */
export const SAMPLE_BLOCK_NAMES: readonly string[] = ['名字', '性格', '说话方式', '时间', '地点', '动机', '关系', '边界', '补充'];

/**
 * 〔R77〕世界两维必选门的三段拒绝语锚**已删**：建档页只剩「与现实同步 是／否」一个开关，
 * 开关恒有一个值（缺省「是」）⇒ 页上不存在「缺一维」这种可拒绝状态
 * （`team/DECISIONS-xinyun.md` §41「世界简化到：存在性剥离」）。
 * 两维的**数据键位**仍在 `app/data/parameters.json`（`env_nature`／`env_civ`，`status:'废止'`），页面不再读。
 */
export const WORLD_SYNC_RETIRED_NOTE = '两维必选门已按 DECISIONS #41 废止；页上只有「与现实同步 是／否」';

/**
 * **世界·场景（S1b）／初始化四步标题** —— *（`task-c2-mobile`：两个构件**逐字搬进** `ui-api-mobile-form.ts`，
 * 产物一字未改；此处只做再出口，`cli/ui-shell.ts` 的 import 未动。）*
 */
export { initStepHeading, worldSectionHtml } from './ui-api-mobile-form.js';
import { WORLD_SYNC_FIELD, initStepHeading, worldSectionHtml } from './ui-api-mobile-form.js';

/**
 * **两份测试样例档案**（`task-160`；内容**逐字**来自任务单，**一字未改**；**团队构造**）。
 * `id` 只用于按钮与"当前"标识；**区块名与内容都是单里给的那份**。
 * *（`task-c2-mobile`：本表**逐字整块移入** `ui-api-mobile-samples.ts`，只加这一段搬运说明——数据一字未改。）*
 */
export { SAMPLE_ARCHIVES } from './ui-api-mobile-samples.js';
import { SAMPLE_ARCHIVES } from './ui-api-mobile-samples.js';
import { mobilePageScriptActionsAndBoot } from './ui-api-mobile-boot.js';
// 〔B-24〕「你不在的时候」区块：顶部可折叠、空态不渲染、冬眠只给一句。**只加结构、零写死色值**。
import { absenceBlockHtml, mobilePageScriptAbsence } from './ui-api-mobile-absence.js';
/** **手机页 HTML**（经典 `<script>`；无 `type="module"`；无绝对基址；含必填的失败面）：`task-refactor`（R-031）**改前**＝单函数 **229 行**（超 §1 函数线 ≤80、**不在债表**）⇒ **改后**＝拆成 6 个**段落构件**，本函数只做拼接、不再自持模板。
 * 口径：**不改路由、不改页面输出、不新增写入口**；构件各段**自带行尾换行** ⇒ 按序 `join('')` 直接相接（与改前单模板**逐字节同构**）。 */
export function mobilePageHtml(config: MobilePageConfig): string {
  return [
    mobilePageHead(config),           // ① 文档头 ＋ 配对区
    mobilePageStepArchive(),          // ② 第 1 步：建档（样例 ＋ 世界两维 ＋ 写档案）
    mobilePageStepsCompileToPanels(), // ③ 第 2／3／4 步（编译 → 看雷达图 → 同意／重来）＋「随便看」（只读）＋ 状态·结果·日志 面板 ＋ `<script>` 起头
    mobilePageScriptFailureFace(),    // ④ 可见失败面 ＋ 两份测试样例（pickSample／writeArchive）＋ 世界·场景 S1b（必选门／可见拒绝）
    mobilePageScriptStateAndRender(), // ⑤ token ＋ 日志·状态·呈现（render）＋ api（fetch 封装）
    mobilePageScriptAbsence(),        // ⑤b 〔B-24〕「你不在的时候」：loadAbsence／renderAbsence（空⇒不渲染、冬眠⇒一句）
    mobilePageScriptActionsAndBoot(), // ⑥ pair／step／read／talk ＋ 启动自检
  ].join('');
}

const mobilePageHead = (config: MobilePageConfig): string => `<!doctype html>
<html lang="zh-CN" ${MOBILE_PAGE_MARKER}>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>角色模拟 · 手机页</title>
<body>
<h1>角色模拟（手机页，由电脑服务提供）</h1>
<p id="service" class="hint">服务：${config.serviceId} · ${config.protocolVersion}</p>
${absenceBlockHtml()}
<h2>配对（初始化之前）</h2>
<div class="row">
  <label>配对码 <input id="code" placeholder="电脑上显示的配对码"></label>
  <button onclick="pair()" class="primary">配对</button>
</div>
`;

const mobilePageStepArchive = (): string => `<h2>初始化（四步；顺序＝写档案 → 编译 → 看雷达图 → 同意／重来）</h2>
<p class="hint">四步顺序照 ${'`team/spec-ui.md` §3 C7'}（冻结件 T-236）；只读查看类另起一段、与初始化步骤分开。</p>
${initStepHeading(1, '角色 ＋ 世界')}
<p class="hint">${SAMPLE_NOTICE}。点样例一键填入；当前选中：<strong id="cur">未选</strong></p>
<div class="row">
  ${SAMPLE_ARCHIVES.map((sample) => `<button id="pick-${sample.id}" onclick="pickSample('${sample.id}')">${sample.label}</button>`).join('\n  ')}
</div>
${worldSectionHtml()}
<div class="row">
  <button onclick="writeArchive()" class="primary">写档案（当前样例 ＋ 世界两维）</button>
  <button onclick="read('/init/world','世界读回（会话里的两维）','step1')">世界读回</button>
</div>
<div id="step1" class="step-out"></div>
`;

const mobilePageStepsCompileToPanels = (): string => `<h2>连接地址（在家用私网、在外用隧道；点一下换）</h2>
<p class="hint">*（task-c2-mobile 新增 · 设计件 §1 备用地址）* 页面用相对路径调接口 ⇒ 从哪个地址打开就打哪个地址，
所以换地址＝换页面的地址（不新增接口）；清单来自只读的 GET /pair/qr（hosts）。<strong>失败可见</strong>：每次失败留一行日志，不自动回退。</p>
<div class="row">
  <button onclick="loadAddresses()">读一次地址清单</button>
</div>
${initStepHeading(2)}
<div class="row">
  <button onclick="step('/init/compile',{})">编译</button>
</div>
<div id="step2" class="step-out"></div>
${initStepHeading(3)}
<div class="row">
  <button onclick="read('/init/radar','雷达图','step3')">看雷达图</button>
</div>
<div id="step3" class="step-out"></div>
${initStepHeading(4)}
<div class="row">
  <button onclick="step('/init/confirm',{atEpochSeconds:Math.floor(Date.now()/1000)})" class="primary">同意（确认后不可改）</button>
  <button onclick="step('/init/restart',{})">重来（确认前；确认后会被拒）</button>
</div>
<div id="step4" class="step-out"></div>
<h2>随便看（只读；不是初始化步骤）</h2>
<div class="row">
  <button onclick="read('/present/self','她此刻的样子')">她此刻的样子</button>
  <button onclick="read('/plugins','她装了什么')">她装了什么</button>
  <button onclick="read('/pair/qr','配对信息')">配对信息</button>
  <button onclick="read('/self/diary','日记')">日记</button>
</div>
<div class="row">
  <input id="say" placeholder="对她说一句…" style="flex:1">
  <button onclick="talk()" class="primary">发送</button>
</div>
<p class="hint">下面两样只在这页填、随「发送」一起发（U5）：<strong>填了才发</strong>；没填则服务端如实记"缺什么"，不发明默认值。</p>
<div class="row">
  <label>世界种子 <input id="world-seed" placeholder="初始化清单.md L78：用户填，或随机"></label>
  <label>窗口轮数 <input id="window-rounds" type="number" placeholder="N = 20–30（参数清单.md L167 只给区间）"></label>
</div>

<h2>状态</h2>
<div id="stat">未连接</div>
<h2>结果（常用字段直显；原始数据折叠）</h2>
<div id="out"></div>
<h2>日志（失败都会显示在这里）</h2>
<pre id="log"></pre>

<script>
`;

const mobilePageScriptFailureFace = (): string => `/* ★ 可见失败面（task-156）：任何脚本错误／未处理拒绝都必须在屏上看得见 */
window.onerror = function (message, source, line, col) {
  showError('脚本错误：' + message + ' @' + source + ':' + line + ':' + col);
  return false;
};
window.addEventListener('unhandledrejection', function (event) {
  showError('未处理的拒绝：' + (event.reason && event.reason.message ? event.reason.message : String(event.reason)));
});

/* ★ 两份测试样例档案（task-160：内容逐字来自任务单；团队构造） */
var SAMPLE_NOTICE = ${JSON.stringify(SAMPLE_NOTICE)};
var SAMPLES = ${JSON.stringify(SAMPLE_ARCHIVES)};
var currentSample = null;

function pickSample(id) {
  var found = null;
  for (var i = 0; i < SAMPLES.length; i += 1) { if (SAMPLES[i].id === id) { found = SAMPLES[i]; } }
  if (found === null) { showError('没有这个样例：' + id); return; }
  currentSample = found;
  document.getElementById('cur').textContent = found.label;
  setStat('已选 ' + found.label + '（' + SAMPLE_NOTICE + '）');
  log('已选 ' + found.label + '：' + Object.keys(found.blocks).length + ' 个区块');
}

function writeArchive() {
  if (currentSample === null) { showError('先点一个样例（样例甲／样例乙）'); return; }
  var world = worldSelection();
  log('世界：与现实同步=' + (world.sync ? '是' : '否') + '（已随"写档案"落进会话；可点"世界读回"核）');
  step('/init/archive', { blocks: currentSample.blocks, world: world }, 'step1');
}

/* ★ 世界·场景（S1b）：〔R77〕只读那一个开关（world_sync）。
 *   自然／人文两维已按 team/DECISIONS-xinyun.md §41 废止：页上不再有两个下拉，这里也不再读它们
 *   （那两个参数 id 在页面 HTML 里 0 命中；数据键位仍留在 app/data/parameters.json）。
 *   开关恒有一个值（缺省「是」）⇒ 没有「缺一维」那种可拒绝状态，页内不再做必选门。 */
function worldSelection() {
  var box = document.querySelector('input[name="${WORLD_SYNC_FIELD}"]:checked');
  return { sync: box !== null && box.value === 'no' ? false : true };
}
`;

const mobilePageScriptStateAndRender = (): string => `
var token = null;

function log(text) {
  var box = document.getElementById('log');
  box.textContent = ('[' + new Date().toLocaleTimeString() + '] ' + text + '\\n' + box.textContent).slice(0, 4000);
}
function setStat(text) { document.getElementById('stat').textContent = text; }
function showError(text) { setStat('出错了：' + text); log(text); }
function clearOut() { document.getElementById('out').textContent = ''; }

/* 常用字段直显；原始 JSON 折叠到 details 里（不直接倒源码）。targetId 缺省＝全局结果区。 */
function render(title, data, targetId) {
  var out = document.getElementById(targetId || 'out') || document.getElementById('out');
  out.textContent = '';
  var head = document.createElement('h3');
  head.textContent = title;
  out.appendChild(head);
  var list = document.createElement('ul');
  var common = ['status', 'count', 'total', 'list', 'response', 'text', 'reason', 'code', 'serviceId', 'hosts', 'protocolVersion'];
  var shown = 0;
  for (var i = 0; i < common.length; i += 1) {
    var key = common[i];
    if (data && typeof data === 'object' && data[key] !== undefined) {
      var li = document.createElement('li');
      li.textContent = key + '：' + (typeof data[key] === 'string' ? data[key] : JSON.stringify(data[key]).slice(0, 300));
      list.appendChild(li);
      shown += 1;
    }
  }
  out.appendChild(list);
  if (shown === 0) { log('（没有常用字段，展开原始数据看）'); }
  var details = document.createElement('details');
  var summary = document.createElement('summary');
  summary.textContent = '原始数据（JSON）';
  var pre = document.createElement('pre');
  pre.textContent = JSON.stringify(data, null, 2);
  details.appendChild(summary);
  details.appendChild(pre);
  out.appendChild(details);
}

function api(path, options) {
  var headers = { 'content-type': 'application/json' };
  if (token !== null) { headers.authorization = 'Bearer ' + token; }
  return fetch(path, Object.assign({ headers: headers }, options || {})).then(function (response) {
    return response.text().then(function (text) {
      var parsed = {};
      try { parsed = JSON.parse(text); } catch (error) { parsed = { raw: text }; }
      if (response.status !== 200) {
        showError('HTTP ' + response.status + '（' + path + '）：' + (parsed.reason || parsed.code || text.slice(0, 120)));
      }
      return { status: response.status, body: parsed };
    });
  }).catch(function (error) {
    showError('网络不可达（' + path + '）：' + error.message + '（' + unreachableHint(location.href) + '）');
    return { status: 0, body: { code: 'network-unreachable', reason: error.message } };
  });
}

/* ★ 连接地址（task-c2-mobile；设计件 §3「失败可见」）：一个不落的列、每次失败留一行日志、不自动回退、换地址由用户点。
   ⚠️ 本页不能 import client.ts ⇒ 隧道域名后缀 .trycloudflare.com 在这两处各写一份；漂移由
   check-mobile-client.mjs 判据⑥ 读两份源直接比对（负控制＝改哪一侧都必须 FAIL）。 */
function unreachableHint(url) {
  var host = (/^https?:\\/\\/([^/:]+)/u.exec(url) || [0, ''])[1];
  if (/\\.trycloudflare\\.com$/iu.test(host)) {
    return '打不开隧道地址（' + host + '）：先看隧道程序开着没／域名对不对；再看电脑上的服务开着没——两种都像"连不上"';
  }
  return '电脑地址对不对？服务开着没？在家填私网、在外填隧道给的公网域名';
}

function addressLink(entry, index) {
  var url = String(entry).replace(/\\/$/u, '') + '/mobile';
  var item = document.createElement('li');
  if (url.indexOf(location.origin) === 0) {
    item.textContent = url + '（当前地址；换地址请点别的）';
    return item;
  }
  var link = document.createElement('a');
  link.href = url;
  link.textContent = url;
  item.appendChild(link);
  if (index === 0) { item.appendChild(document.createTextNode(' ← 清单里的第一个')); }
  return item;
}

function loadAddresses() {
  var host = location.host;
  setStat('读地址清单…（当前地址 ' + host + '）');
  log('当前地址：' + location.origin + '（请求都打这里）');
  var box = document.getElementById('addr-list');
  if (box === null) {
    box = document.createElement('ul');
    box.id = 'addr-list';
    document.getElementById('stat').parentNode.insertBefore(box, document.getElementById('stat'));
  }
  fetch('/pair/qr', { headers: { 'content-type': 'application/json' } }).then(function (response) {
    return response.text().then(function (text) {
      var parsed = {};
      try { parsed = JSON.parse(text); } catch (error) { parsed = {}; }
      /* 回修 D2（task-c2-mobile-fix）：真端点 GET /pair/qr 把 hosts 装在 result 里
         （{"code":"ok","result":{"hosts":[…]}}）⇒ 顶层 parsed.hosts 恒为 undefined。
         改后：先取 parsed.result.hosts，再兜底顶层 parsed.hosts（旧形态仍认）。 */
      var top = parsed && parsed.result ? parsed.result : null;
      var hosts = top && top.hosts ? top.hosts : (parsed && parsed.hosts ? parsed.hosts : null);
      if (response.status !== 200 || !hosts || !hosts.length) {
        showError('读地址清单失败：HTTP ' + response.status + '（' + (parsed.reason || parsed.code || text.slice(0, 120)) + '）');
        log('地址清单没读到 ⇒ 仍停在当前地址 ' + location.origin + '，不自动换');
        return;
      }
      box.textContent = '';
      for (var i = 0; i < hosts.length; i += 1) { box.appendChild(addressLink(hosts[i], i)); }
      log('地址清单：' + hosts.join('／') + '（共 ' + hosts.length + ' 个；点链接才换，不会自动跳）');
      setStat('地址清单已读到（' + hosts.length + ' 个）');
    });
  }).catch(function (error) {
    showError('读地址清单时网络不可达：' + error.message + '（' + unreachableHint(location.href) + '）');
    log('仍停在当前地址 ' + location.origin + '；不自动回退到别的地址');
  });
}
`;

