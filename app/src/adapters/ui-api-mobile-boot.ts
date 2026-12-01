/**
 * adapters/ui-api-mobile-boot.ts —— **手机页 §⑥ 段构件**（`fix-lines2`：从 `ui-api-mobile.ts` **逐行搬出**，一字未改）。
 *
 * 职责切分：`ui-api-mobile.ts` 只留路由／常量／①–⑤ 段构件与拼接顺序；本文件只放**页内动作与启动自检**那一段。
 * 函数体、模板字面量与拼接顺序一字未动 ⇒ `mobilePageHtml()` 的输出逐字节同构（改前／改后已比对）。
 *
 * ## `rate-wire`（R-031：改前 → 改后）
 * - **改前**：页内**没有任何"重新聚焦"信号**（`focus` 0 命中）⇒ 主动表达率只能在别的时机算。
 * - **改后**：页末挂**一个 `focus` 监听**——页面重新获得焦点时打一次 `GET /proactive`
 *   （**只算数、不调模型**；配对前不发）。这是"页面重新聚焦"这个**事件**的唯一来源，**不是定时器／不轮询**。
 */
const mobilePageScriptActionsAndBoot = (): string => `
function pair() {
  var code = document.getElementById('code').value;
  if (!code) { showError('先填配对码'); return; }
  setStat('配对中…');
  api('/handshake', { method: 'POST', headers: { 'content-type': 'application/json', 'x-pairing-code': code }, body: '{}' }).then(function (result) {
    if (result.status === 200 && result.body && result.body.result && result.body.result.sessionToken) {
      token = result.body.result.sessionToken;
      setStat('已配对');
      log('配对成功');
      hbBeat('enter');
      loadAbsence();   /* ★ B-24：配对后读一次「你不在的时候」（空 ⇒ 区块不渲染） */
    } else {
      showError('配对失败：' + JSON.stringify(result.body).slice(0, 160));
    }
  });
}

function step(path, body, targetId) {
  if (token === null) { showError('还没配对'); return; }
  setStat('执行 ' + path + ' …');
  api(path, { method: 'POST', body: JSON.stringify(body) }).then(function (result) {
    if (result.status === 200) { setStat('完成 ' + path); }
    render(path, result.body && result.body.result !== undefined ? result.body.result : result.body, targetId);
    /* ★ B-24：对话一轮结束后重读「你不在的时候」（她这一轮里的动作会进痕迹） */
    if (result.status === 200 && path === '/turn') { loadAbsence(); }
  });
}

function read(path, title, targetId) {
  if (token === null) { showError('还没配对'); return; }
  setStat('读取 ' + path + ' …');
  api(path, { method: 'GET' }).then(function (result) {
    if (result.status === 200) { setStat('已读取 ' + path); }
    render(title, result.body && result.body.result !== undefined ? result.body.result : result.body, targetId);
  });
}

function talk() {
  if (token === null) { showError('还没配对'); return; }
  var sentence = document.getElementById('say').value;
  if (!sentence) { showError('先写一句'); return; }
  // ★ 2026-10-16 裁定「所有时间严格与现实同步」：截止时刻由【本机墙钟】给（同页「确认」按钮的
  //   Math.floor(Date.now()/1000) 口径）；服务端不再自造 60 秒，也不发明默认值。
  var body = { sentence: sentence, deadlineEpochSeconds: Math.floor(Date.now() / 1000) };
  // ★ U5：两样**只有调用方知道**的入参（种子＝初始化清单.md L78「用户填,或随机」；窗口轮数＝
  //   参数清单.md L167 只给「N = 20–30」区间）。**填了才发**（服务端据它喂世界／窗口步＝段 12 与
  //   turn-feed 的窗口步）；**没填就不发**（服务端如实记"缺什么"，不发明默认值）。
  var seed = fieldValue('world-seed');
  if (seed !== null) { body.world = { seed: seed }; }
  var rounds = fieldValue('window-rounds');
  if (rounds !== null) { body.window = { windowRounds: Number(rounds) }; }
  step('/turn', body);
}

function fieldValue(id) {
  var el = document.getElementById(id);
  return el === null || el.value === '' ? null : el.value;
}

function demoBlocks() {
  return { trait: '她待人格外亲近，愿意先迈出一步。', identity: '她叫小安。', notice_whitelist: ['称呼'], address_terms: ['小安'] };
}

setStat('页面已加载（还没配对）');
log('页面已加载；配对前不会发任何请求');
// rate-wire：「页面重新聚焦」事件 —— 每次重新获得焦点才刷新一次主动表达率（无定时器、不轮询、不调模型）。
window.addEventListener('focus', function () {
  if (token !== null) { read('/proactive', '主动表达率'); }
  /* ★ B-24：重新聚焦时也读一次「你不在的时候」（同一事件，不加定时器、不轮询） */
  if (token !== null) { loadAbsence(); }
});
// w-hb：心跳档循环 —— **只在页面可见时跳**；不可见即停（清定时器、不发请求）；恢复可见立即结算一次。
// 间隔不用页内常数：服务端按 nextIntervalMs(唤醒, 率, 配置) 算好放进 heartbeat.intervalMs，页面照着排下一拍。
// 结算与判断在服务端（纯算）；只有「真有 proactive_cross」那一次才调模型 —— 页面只负责按时打这一枪。
// 〔H39·FA〕命名与入口（如实交代，不是「已收敛」）：
// 1. hbTimer／hbArm 是**页面节拍**（setTimeout 排下一拍），不是服务端定时器：服务端没有自走定时器
//    （core 层 setInterval／setTimeout 命中 0），日历档（jobs.timer：日切／生日／欠账）只在有信号
//    打到 main 时才被 beforeSignal 拉起来。
// 2. 它打的是 GET /heartbeat，也就是 adapters/ui-api-all.ts 的 SECOND_EXECUTOR_ROUTES 登记的那条**第二执行器**
//    （不经 main、无 seq）。改打 GET /tick（main 入口）需要先把「入口结算＋开口队列」搬进 main，
//    属写域外 ⇒ **待归属**（见报告 app/reports/h39-FA.md 第 ② 节 1／7 条）。本页不假装那条已经通了。
var hbTimer = null;
function hbClear() {
  if (hbTimer !== null) { clearTimeout(hbTimer); hbTimer = null; }
}
function hbArm(ms) {
  hbClear();
  hbTimer = setTimeout(function () { hbBeat('fire'); }, ms);
}
function hbBeat(trigger) {
  if (token === null) { hbClear(); return; }
  if (document.visibilityState !== 'visible') { hbClear(); return; }
  var url = '/heartbeat?visible=1&trigger=' + trigger + '&deadlineEpochSeconds=' + Math.floor(Date.now() / 1000);
  api(url, { method: 'GET' }).then(function (result) {
    var res = result.body && result.body.result;
    if (!res || !res.heartbeat) { hbClear(); return; }
    var lines = (res.beat && res.beat.delivered) || [];
    for (var i = 0; i < lines.length; i += 1) {
      log('她说｜' + (lines[i].memoryId || '—') + '｜' + lines[i].at + '｜' + lines[i].text);
    }
    if (res.beat && res.beat.note) { log('心跳：' + res.beat.note); }
    if (res.heartbeat.armed && res.heartbeat.intervalMs !== null && document.visibilityState === 'visible') {
      hbArm(res.heartbeat.intervalMs);
    } else {
      hbClear();
    }
  });
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'visible') { hbBeat('enter'); } else { hbClear(); }
});
</script>
</body>
</html>
`;

/** §⑥ pair／step／read／talk ＋ 启动自检。 */
export { mobilePageScriptActionsAndBoot };
