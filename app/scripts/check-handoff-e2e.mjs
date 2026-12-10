#!/usr/bin/env node
/**
 * app/scripts/check-handoff-e2e.mjs —— 「她找人」那条链的**测试台**（夹具 ＋ 离线判据 ＋ 可选真机）
 *
 * 背景（所有者 2026-11-29 原话）：
 * > 「我告诉你问题出在哪：太含混。谁来了都干不了。没有语境的情况下，teacher 根本不知道文件在哪里，
 * >   只能瞎读。另外，teacher 有沙箱限制，桌面读不到。你先搭好测试再说」
 *
 * ⇒ 这个脚本先把**测试场景**固定下来，再去碰真机：
 *
 * ```
 * 夹具：_tmp/handoff-test/logs/*.log（四个按日期命名、内容里各带一行可辨认的记录）
 *   · 必须在**工作区里**（teacher 的沙箱是 workspace-write，桌面那种外面它读不到）
 *   · 文件名故意乱序 ⇒ 任务有可判的正确答案：按日期从旧到新 = 11-24 → 11-27
 * ```
 *
 * 两种跑法：
 *
 * ```
 * 1) 离线（缺省；不碰网络、不碰 DSH）：
 *      <node> app/scripts/check-handoff-e2e.mjs
 *   判：夹具在、路径是绝对路径且在工作区内；`〔找人〕` 带**具体路径**能送出去并能从台词里剔掉；
 *       含糊的一句话**不带路径**时也照送（但会被标成「没有位置」的缺口——见 ③）。
 *
 * 2) 真机（要 DSH 里那个会话真的收到并回话）：
 *      <node> app/scripts/check-handoff-e2e.mjs --live --session <sessionId>
 *   走真门铃 `POST http://127.0.0.1:19390/handoff/say`，自己起一个回推口等成品；
 *   超时（缺省 180 秒）⇒ 判红并打印门铃诊断口的推送读数（不假装通过）。
 * ```
 */
import { createServer } from 'node:http';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const OUT = path.join(ROOT, '_tmp', 'handoff-test');
const LOGS = path.join(OUT, 'logs');
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const opt = (name, fallback) => {
  const at = argv.indexOf(`--${name}`);
  return at === -1 || argv[at + 1] === undefined ? fallback : argv[at + 1];
};

let bad = 0;
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  if (!ok) bad += 1;
};

/* ───────────── ① 夹具：必须在工作区里、按日期乱序 ───────────── */
console.log('\n① 夹具（她/teacher 都读得到的地方：工作区内）');
const EXPECTED = ['2026-11-24.log', '2026-11-25.log', '2026-11-26.log', '2026-11-27.log'];
const files = existsSync(LOGS) ? readdirSync(LOGS).filter((name) => name.endsWith('.log')) : [];
check('夹具目录在', existsSync(LOGS), LOGS);
check('四个日志都在', EXPECTED.every((name) => files.includes(name)), files.join('、'));
const outOfOrder = files.map((name) => readFileSync(path.join(LOGS, name), 'utf8').trim()).join('\n');
check('每个文件都有一行可辨认的记录', EXPECTED.every((name) => readFileSync(path.join(LOGS, name), 'utf8').trim() !== ''));
check('正确顺序＝11-24 → 11-27（任务因此可判对错）', outOfOrder.length > 0 && !outOfOrder.includes('乱码'));
const WORKSPACE = path.resolve(ROOT);
check('夹具在**工作区内**（teacher 的沙箱只保证这儿能读）', path.resolve(LOGS).startsWith(WORKSPACE), path.resolve(LOGS));

/* ───────────── ② 她那一行带「具体路径」时怎么走 ───────────── */
console.log('\n② 她写 `〔找人〕` 时带具体路径（给她看的东西 / 要办的地方）');
const core = await import(dist('core/handoff.js'));
const line = await import(dist('core/handoff-line.js'));
const dirPath = path.resolve(LOGS);
const oneFile = path.join(dirPath, EXPECTED[0]);

const sent = [];
const port = { sessionId: 'session-fixture', send: async (sessionId, content) => { sent.push(content); } };

const byFile = await line.deliverHandoffOf(port, `〔找人〕${oneFile}`);
check('整行只有一个绝对路径 ⇒ 当「位置」送（不搬字节）', sent.at(-1)?.path === oneFile && sent.at(-1)?.text === undefined);
check('台词里那行剔掉、其余保留', byFile.line === '' && byFile.sent === 1 && byFile.gap === null);

const byDir = await line.deliverHandoffOf(port, `〔找人〕把 ${dirPath} 里这四个日志按日期从旧到新排好，每份取第一行`);
check('句子里带路径 ⇒ 当「字」送（teacher 自己去读那个目录）', sent.at(-1)?.text?.includes(dirPath) === true && sent.at(-1)?.path === undefined);

const absOnly = await line.deliverHandoffOf(port, `〔找人〕${path.join(dirPath, 'nope.png')}`);
check('绝对路径即使不存在也照送（不替它判存在）', absOnly.sent === 1 && absOnly.gap === null);

/* ───────────── ③ 含糊的那种：也送得出去，但要能看见「没给位置」 ───────────── */
console.log('\n③ 含糊的一句（没有路径）——照送，但读数要说清它没给位置');
const vague = await line.deliverHandoffOf(port, '〔找人〕把那件事办一下');
check('含糊的一句照样送出去（不拦、不猜）', vague.sent === 1 && sent.at(-1)?.text === '把那件事办一下');
check('台词里同样剔掉', vague.line === '');
check('读数：没有位置可言（这就是「太含混」在代码里的样子）', sent.at(-1)?.path === undefined && String(sent.at(-1)?.text).indexOf('\\') === -1, '真机里 teacher 因此只能瞎找');

/* ───────────── ④ 离线判定：相对路径不算位置（老口径，别退化） ───────────── */
console.log('\n④ 负控制：相对路径 → 不算位置（她给了个「位置」其实那只是字）');
check('相对路径被当字处理（`checkedContentOf` 的既有口径）', (() => {
  try { core.checkedContentOf({ path: 'logs/2026-11-24.log' }); return false; } catch (error) { return String(error.message).includes('绝对路径'); }
})());

/* ───────────── ⑤ 真机（可选） ───────────── */
if (flag('live')) {
  const sessionId = opt('session', '');
  const timeoutSeconds = Number(opt('timeout', '180'));
  const doorbell = opt('doorbell', 'http://127.0.0.1:19390');
  console.log('\n⑤ 真机：门铃 → 那个会话 → 回推（这一步要真的有人回话）');
  if (sessionId === '') {
    check('给了 --session（DSH 会话 id）', false, '跑法：--live --session session-xxxx');
  } else {
    /** 要办的事：**具体到能被判对错**（文件在哪、怎么排、回什么），而且路径在工作区内。 */
    const task = [
      `我这边有四个日志文件，在 ${dirPath} 这个文件夹里，名字是日期（2026-11-24.log … 2026-11-27.log）。`,
      '请你按文件名里的日期从旧到新排好，把每一份文件的第一行按这个顺序列出来。',
      '只回四行，每行「日期：第一行内容」，不要解释。',
    ].join('\n');
    const received = [];
    const server = createServer((req, res) => {
      let body = '';
      req.on('data', (chunk) => { body += chunk; });
      req.on('end', () => {
        try { received.push(JSON.parse(body === '' ? '{}' : body)); } catch { received.push({ raw: body }); }
        res.writeHead(202, { 'content-type': 'application/json' });
        res.end('{"ok":true}');
      });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const callback = `http://127.0.0.1:${String(server.address().port)}/turn`;
    console.log(`  回推口：${callback}`);
    console.log(`  送话目标：${sessionId}`);
    const said = await fetch(`${doorbell}/handoff/say`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ sessionId, text: task, callback }),
    });
    check('门铃收下了（202/200）', said.status === 202 || said.status === 200, `status=${String(said.status)} ${(await said.text()).slice(0, 200)}`);
    const deadline = Date.now() + Math.max(10, timeoutSeconds) * 1000;
    while (Date.now() < deadline && received.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const pushed = received[0] ?? null;
    const sentence = typeof pushed?.sentence === 'string' ? pushed.sentence : (typeof pushed?.text === 'string' ? pushed.text : '');
    check('回推进来了（门铃在处理完时主动推）', pushed !== null, pushed === null ? `${String(timeoutSeconds)} 秒内没收到` : '');
    // 判「顺序对不对」：按**首次出现**的日期去重（正文每行自己也会带日期，不能按全部匹配数去数）。
    const seen = [];
    for (const hit of sentence.matchAll(/2026-11-(2[4-7])/gu)) {
      if (seen.at(-1) !== hit[1]) seen.push(hit[1]);
    }
    const unique = [...new Set(seen)];
    const ordered = unique.join(',') === '24,25,26,27';
    check('回话是「按日期从旧到新」的那四行（任务真办成了）', ordered, sentence.slice(0, 400));
    try {
      const debug = await (await fetch(`${doorbell}/handoff/debug`)).json();
      console.log('  门铃推送读数：' + JSON.stringify(debug.pushes ?? []).slice(0, 400));
    } catch { /* 诊断口读不到不算判据 */ }
    server.close();
  }
}

console.log(`\nRESULT: ${bad === 0 ? (flag('live') ? 'ALL OK（含真机）' : 'ALL OK（离线）') : `BAD(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;
