import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
/**
 * _check/sim.mjs —— 门铃离线自检（假会话控制器 ＋ 假产品入口；不碰真端口、不写真数据）
 *
 * 跑法：product/desktop/runtime/node.exe product/desktop/handoff-plugin/_check/sim.mjs
 *
 * 判的是「两边互通」那条约定：
 *   ① 送话：{sessionId, text} 与 {sessionId, path} 都能进；text+path 同时给／都不给 ⇒ 400
 *   ② 形状：走到 sessionController.prompt，一条 text、mode:'queue'；给 path 时那句话说清"自己去读"
 *   ③ 推回：这一轮 end 一到 ⇒ POST 到 callback，body 是 {sessionId, text}
 *   ④ 推失败：callback 不通 ⇒ 重试 3 次，读数里有失败原因（不静默）
 *   ⑤ 长回话：超过内联上限且有 handoffDir ⇒ 落文件、只推 {sessionId, path}
 *   ⑥ token／诊断口：无 token 401；诊断口不打印 token
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createServer } from 'node:http';

const ROOT = process.env.XINYUN_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const SPILL = join(ROOT, '_tmp/doorbell-spill');
const PORT = 19591;
rmSync(SPILL, { recursive: true, force: true });
mkdirSync(SPILL, { recursive: true });

let bad = 0;
const check = (name, ok, detail = '') => { console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`); if (!ok) bad += 1; };

// ── 假产品入口：收 callback ───────────────────────────────────────────────
const received = [];
const sink = createServer((req, res) => {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', () => { received.push(JSON.parse(body === '' ? '{}' : body)); res.writeHead(202); res.end('{}'); });
});
await new Promise((resolve) => sink.listen(19592, '127.0.0.1', resolve));
const CALLBACK = 'http://127.0.0.1:19592/message';

// ── 假会话 ────────────────────────────────────────────────────────────────
const prompted = [];
const handlers = {};
const ctx = {
  on(name, fn) { handlers[name] = fn; },
  sessionController: {
    async prompt(request) { prompted.push(request); return { accepted: true }; },
  },
};
// 2026-11-29 起，成品从 **durable 事件** 取（`session/event` 的 `assistant/message` ＋ `turn/end`），
// 不再听逐 token 的 `agent/assistant-stream`（那一个 end 可能在正文落盘之前就到，实测把成品丢了）。
const emitMessage = (sessionId, text) => handlers['session/event']({ id: sessionId }, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });
const emitTurnEnd = (sessionId) => handlers['session/event']({ id: sessionId }, { type: 'turn/end', data: {} });

const host = await import(new URL('../host.js', import.meta.url).href);
const handle = host.apply(ctx, { port: PORT, host: '127.0.0.1', token: 'tok', callback: CALLBACK, callbackToken: 'ck', handoffDir: SPILL });
await new Promise((resolve, reject) => { handle.server.listening ? resolve() : (handle.server.once('listening', resolve), handle.server.once('error', reject)); });
const base = `http://127.0.0.1:${PORT}`;
const auth = { authorization: 'Bearer tok', 'content-type': 'application/json' };
const say = (body) => fetch(`${base}/handoff/say`, { method: 'POST', headers: auth, body: JSON.stringify(body) });
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

console.log('\n① 送话：字 或 位置，二选一');
check('给 text ⇒ 202', (await say({ sessionId: 's1', text: '帮我看一下这个' })).status === 202);
check('给 path ⇒ 202', (await say({ sessionId: 's2', path: 'C:/tmp/a.png' })).status === 202);
check('text+path 同时给 ⇒ 400', (await say({ sessionId: 's3', text: 'x', path: 'C:/tmp/a.png' })).status === 400);
check('都不给 ⇒ 400', (await say({ sessionId: 's4' })).status === 400);
check('缺 sessionId ⇒ 400', (await say({ text: 'x' })).status === 400);

console.log('\n② 形状：一条 text、默认插队（steer）');
check('切到的是那个会话', prompted[0]?.sessionId === 's1' && prompted[1]?.sessionId === 's2');
check('与用户说话同形（一条 text）', prompted[0]?.content?.[0]?.type === 'text' && prompted[0]?.content?.[0]?.text === '帮我看一下这个');
check('默认插队发送（mode=steer，不排队等）', prompted[0]?.mode === 'steer');
check('给 path 时那句话说清"自己去读"', String(prompted[1]?.content?.[0]?.text).includes('C:/tmp/a.png') && String(prompted[1]?.content?.[0]?.text).includes('自己去读'));

console.log('\n③ 推回：这一轮结束（turn/end）且已有正文 ⇒ 就推');
emitMessage('s1', '看好了，两处要改');
emitTurnEnd('s1');
await wait(400);
check('callback 收到一条', received.length === 1);
check('推的是 {sessionId, text}', received[0]?.sessionId === 's1' && received[0]?.text === '看好了，两处要改');

console.log('\n③b 负控制：结束但这一轮没有正文 ⇒ 不推、槽留着（不把成品丢了）');
await say({ sessionId: 's10', text: 'x' });
const before10 = received.length;
emitTurnEnd('s10');
await wait(300);
check('没有正文不推', received.length === before10);
check('槽还开着（等下一轮）', handle.slots().get('s10')?.open === true);

console.log('\n④ 推失败：重试 3 次并留读数');
{
  // 第二个实例必须用自己的假 ctx，否则会覆盖第一个实例注册的流处理器（实测踩到）
  const handlers2 = {};
  const ctx2 = { on(name, fn) { handlers2[name] = fn; }, sessionController: ctx.sessionController };
  const emitMessage2 = (sessionId, text) => handlers2['session/event']({ id: sessionId }, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text }] } } });
  const emitTurnEnd2 = (sessionId) => handlers2['session/event']({ id: sessionId }, { type: 'turn/end', data: {} });
  const h2 = host.apply(ctx2, { port: 19593, host: '127.0.0.1', callback: 'http://127.0.0.1:19599/dead' });
  await new Promise((resolve) => { h2.server.listening ? resolve() : h2.server.once('listening', resolve); });
  await fetch('http://127.0.0.1:19593/handoff/say', { method: 'POST', headers: auth, body: JSON.stringify({ sessionId: 's9', text: 'x' }) });
  emitMessage2('s9', '答复');
  emitTurnEnd2('s9');
  await wait(2000);
  const failed = h2.pushes().filter((row) => row.ok === false);
  check('记了 3 次失败', failed.length === 3, `记了 ${String(failed.length)} 次`);
  check('失败带原因', typeof failed[0]?.reason === 'string' && failed[0].reason !== '');
  await new Promise((resolve) => h2.server.close(resolve));
}

console.log('\n④b 这一版 DSH 不认 steer ⇒ 退回 queue（并如实报用了哪个）');
{
  const seen = [];
  const handlers5 = {};
  const ctx5 = {
    on(name, fn) { handlers5[name] = fn; },
    sessionController: {
      async prompt(request) {
        seen.push(request.mode);
        if (request.mode === 'steer') throw new Error('steer-not-supported');
        return { accepted: true };
      },
    },
  };
  const h5 = host.apply(ctx5, { port: 19596, host: '127.0.0.1', callback: 'http://127.0.0.1:19599/dead' });
  await new Promise((resolve) => { h5.server.listening ? resolve() : h5.server.once('listening', resolve); });
  const said = await fetch('http://127.0.0.1:19596/handoff/say', { method: 'POST', headers: auth, body: JSON.stringify({ sessionId: 's12', text: 'x' }) });
  const saidBody = await said.json();
  check('steer 失败后仍收下（202）且 mode=queue', said.status === 202 && saidBody.mode === 'queue' && seen.join('>') === 'steer>queue');
  await new Promise((resolve) => h5.server.close(resolve));
}

console.log('\n⑤ 长回话：落文件、只推路径');
emitMessage('s2', '一'.repeat(1300));
emitTurnEnd('s2');
await wait(500);
const long = received.at(-1);
check('推的是路径不是正文', typeof long?.path === 'string' && long.text === undefined, long?.path ?? '');
check('文件真的存在且内容对', long?.path !== undefined && readFileSync(long.path, 'utf8').startsWith('一一一'));

console.log('\n⑥ token 与诊断口');
check('无 token ⇒ 401', (await fetch(`${base}/handoff/say`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId: 's1', text: 'x' }) })).status === 401);
const dbg = await (await fetch(`${base}/handoff/debug`, { headers: auth })).json();
check('诊断口只报"有没有 token"', dbg.tokenPresent === true && Object.values(dbg).every((v) => v !== 'tok'));
check('诊断口有推送读数', Array.isArray(dbg.pushes) && dbg.pushes.length > 0);

await new Promise((resolve) => handle.server.close(resolve));
await new Promise((resolve) => sink.close(resolve));

console.log('\n⑤b 推回去的 body 形状（turn：一句话，直接喂 /turn）');
check('simple 形状原样', JSON.stringify(host.shapeOf({ sessionId: 's', text: 'x' }, 'simple')) === JSON.stringify({ sessionId: 's', text: 'x' }));
check('turn 形状 = 一句 sentence ＋ deadline', host.shapeOf({ sessionId: 's', text: '弄好了' }, 'turn').sentence === '弄好了' && typeof host.shapeOf({ sessionId: 's', text: '弄好了' }, 'turn').deadlineEpochSeconds === 'number');
check('turn 形状给位置时带路径', String(host.shapeOf({ sessionId: 's', path: 'C:/tmp/a.png' }, 'turn').sentence).includes('C:/tmp/a.png'));
check('handoff 形状 = turn ＋ from:teacher（群聊第三个角色）', host.shapeOf({ sessionId: 's', text: '弄好了' }, 'handoff').from === 'teacher' && host.shapeOf({ sessionId: 's', text: '弄好了' }, 'handoff').sentence === '弄好了');
check('simple 形状不带 from', host.shapeOf({ sessionId: 's', text: 'x' }, 'simple').from === undefined);

console.log('\n⑤c token 从产品地址文件里取（每次启动都会变）');
const urlFile = join(ROOT, '_tmp/doorbell-url.txt');
writeFileSync(urlFile, 'http://127.0.0.1:8100/app.html?api=http%3A%2F%2F127.0.0.1%3A8100&token=local-abcd1234', 'utf8');
check('从地址文件里抠出 token', host.tokenFromUrlFile(urlFile) === 'local-abcd1234');
check('文件不在 ⇒ 空串（不猜）', host.tokenFromUrlFile(join(ROOT, '_tmp/nope.txt')) === '');
check('turn 形状带 deadlineEpochSeconds', typeof host.shapeOf({ sessionId: 's', text: 'x' }, 'turn').deadlineEpochSeconds === 'number');

console.log('\n⑤d 推回地址也从地址文件里现抠（端口/Token 每次启动都会变，不写死）');
{
  check('从地址文件里抠出后端基址', host.apiBaseFromUrlFile(urlFile) === 'http://127.0.0.1:8100');
  check('文件不在 ⇒ 空串（不猜）', host.apiBaseFromUrlFile(join(ROOT, '_tmp/nope.txt')) === '');

  // 第三个实例：**只给 callbackUrlFile**（不给 callback）⇒ 必须自己推出 `<api>/turn` 并真的推过去。
  // 这里用一个**自己的**假产品入口，避免把测试句子推进真产品的对话里（踩过一次）。
  const got3 = [];
  const sink3 = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => { got3.push({ url: req.url, body: JSON.parse(body === '' ? '{}' : body) }); res.writeHead(202); res.end('{}'); });
  });
  await new Promise((resolve) => sink3.listen(19595, '127.0.0.1', resolve));
  const urlFile3 = join(ROOT, '_tmp/doorbell-url3.txt');
  writeFileSync(urlFile3, 'http://127.0.0.1:8100/app.html?api=http%3A%2F%2F127.0.0.1%3A19595&token=local-xyz9', 'utf8');

  const handlers3 = {};
  const ctx3 = { on(name, fn) { handlers3[name] = fn; }, sessionController: ctx.sessionController };
  const h3 = host.apply(ctx3, { port: 19594, host: '127.0.0.1', callbackUrlFile: urlFile3, callbackBody: 'turn', callbackToken: 'ck3' });
  await new Promise((resolve) => { h3.server.listening ? resolve() : h3.server.once('listening', resolve); });
  await fetch('http://127.0.0.1:19594/handoff/say', { method: 'POST', headers: auth, body: JSON.stringify({ sessionId: 's11', text: 'x' }) });
  handlers3['session/event']({ id: 's11' }, { type: 'assistant/message', data: { message: { content: [{ type: 'text', text: '推给推导出来的地址' }] } } });
  handlers3['session/event']({ id: 's11' }, { type: 'turn/end', data: {} });
  await wait(800);
  check('推到地址文件给出的基址的 `/turn`（约定）', got3.length === 1 && got3[0].url === '/turn' && got3[0].body?.sentence === '推给推导出来的地址', JSON.stringify(got3[0] ?? {}).slice(0, 160));
  await new Promise((resolve) => h3.server.close(resolve));
  await new Promise((resolve) => sink3.close(resolve));
}
console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;



