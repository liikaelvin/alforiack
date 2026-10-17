/**
 * adapters/ui-api-mobile-boot.ts —— **手机页 §⑥ 段构件**（`fix-lines2`：从 `ui-api-mobile.ts` **逐行搬出**，一字未改）。
 *
 * 职责切分：`ui-api-mobile.ts` 只留路由／常量／①–⑤ 段构件与拼接顺序；本文件只放**页内动作与启动自检**那一段。
 * 函数体、模板字面量与拼接顺序一字未动 ⇒ `mobilePageHtml()` 的输出逐字节同构（改前／改后已比对）。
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
  step('/turn', { sentence: sentence, deadlineEpochSeconds: Math.floor(Date.now() / 1000) });
}

function demoBlocks() {
  return { trait: '她待人格外亲近，愿意先迈出一步。', identity: '她叫小安。', notice_whitelist: ['称呼'], address_terms: ['小安'] };
}

setStat('页面已加载（还没配对）');
log('页面已加载；配对前不会发任何请求');
</script>
</body>
</html>
`;

/** §⑥ pair／step／read／talk ＋ 启动自检。 */
export { mobilePageScriptActionsAndBoot };
