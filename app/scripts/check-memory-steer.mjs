/**
 * app/scripts/check-memory-steer.mjs —— 〔memory-v2·R10〕插队一句话（steer）自检
 *
 * 判据（每条都能单独红）：
 * 1. `core/steer.ts` 的队列语义：空串拒收、相邻重复只算一次、`drain` 取走即清、单次上限、非整数上限抛；
 * 2. `adapters/steer-bus.ts` 的窗口语义：同一时刻一个窗口（开新的先关旧的）、关窗后 push 一律 `no-window`、reset 干净；
 * 3. `core/retrieval-loop.ts` 的注入点：给了 `steer` ⇒ 原话作为 **user 消息**进同一条流的**下一次**调用，
 *    且 `steerInjected` 如实记；**没给 ⇒ 流里一个字都不多**（与改前逐字相同）；
 * 4. 负控制：把「插队」实现成「替换第一条用户消息」的假实现，必须与真实现在同一夹具上结论相反。
 *
 * 证据：`_tmp/memory-steer/readings.json`
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
/** dist 里的 ESM 模块要用 file:// URL 才能动态 import（Windows 上绝对路径直接 import 会报 c: 协议）。 */
const dist = (rel) => pathToFileURL(path.join(ROOT, 'app/dist', rel)).href;
const OUT = path.join(ROOT, '_tmp/memory-steer');

const steer = await import(dist('core/steer.js'));
const bus = await import(dist('adapters/steer-bus.js'));
const loop = await import(dist('core/retrieval-loop.js'));

const rows = [];
let failed = 0;
function check(id, ok, detail) {
  rows.push({ id, ok: ok === true, detail: detail === undefined ? null : detail });
  if (ok !== true) failed += 1;
  console.log(`${ok === true ? 'PASS' : 'FAIL'} ${id}${detail === undefined ? '' : ` ｜${JSON.stringify(detail).slice(0, 220)}`}`);
}

/* ── 1. 队列语义 ─────────────────────────────────────────────────────────── */
{
  const q = steer.createSteerQueue();
  check('T1 空串／非串拒收（不静默吞）', q.push('   ', 1) === false && q.push(null, 2) === false && q.push(42, 3) === false);
  check('T1 正常一条收下', q.push('  你刚才说的那个，再讲一遍  ', 4) === true);
  check('T1 相邻重复只算一次', q.push('你刚才说的那个，再讲一遍', 5) === true && q.reading().size === 1, q.reading());
  check('T1 不相邻的重复照收（可能是真的说两遍）',
    q.push('换个话题', 6) === true && q.push('你刚才说的那个，再讲一遍', 7) === true && q.reading().size === 3, q.reading());
  check('T1 drain 取走即清、且是原话', JSON.stringify(q.drain(2)) === JSON.stringify(['你刚才说的那个，再讲一遍', '换个话题']) && q.reading().size === 1,
    q.reading());
  check('T1 单次上限默认 3', (() => {
    const q2 = steer.createSteerQueue();
    for (const text of ['a', 'b', 'c', 'd']) q2.push(text, 1);
    return q2.drain().length === 3 && q2.reading().size === 1;
  })());
  check('T1 非整数上限 ⇒ 抛', (() => {
    try { steer.createSteerQueue().drain(1.5); return false; } catch { return true; }
  })());
}

/* ── 2. 窗口语义 ─────────────────────────────────────────────────────────── */
{
  bus.resetSteerBus();
  check('T2 没开窗口时 push ⇒ no-window', bus.pushSteer('喂', 1).reason === 'no-window');
  const first = bus.openSteerWindow();
  check('T2 开窗后 push 收下', bus.pushSteer('喂', 2).accepted === true && bus.steerWindowState().pending === 1, bus.steerWindowState());
  const second = bus.openSteerWindow();
  check('T2 再开一个窗口 ⇒ 旧窗口作废（push 收进新窗口）',
    bus.pushSteer('喂二', 3).windowId === second.id && first.id !== second.id, { first: first.id, second: second.id });
  check('T2 旧窗口 drain 一律空（已作废）', first.drain().length === 0);
  second.close();
  check('T2 关窗后 push ⇒ no-window', bus.pushSteer('喂三', 4).reason === 'no-window');
  bus.resetSteerBus();
  check('T2 reset 之后状态干净', bus.steerWindowState().open === false && bus.steerWindowState().pending === 0);
}

/* ── 3. 循环注入点 ───────────────────────────────────────────────────────── */
/** 一个两段的假模型：第一段要求检索，第二段给台词。 */
function loopInput(extra) {
  const prompts = [];
  return {
    prompts,
    input: {
      turn: 1,
      fixedPrompt: '（固定部分）',
      userMessage: '你还记得我们上次说的那件事吗',
      complete: async ({ phase, messages }) => {
        prompts.push({ phase, messages });
        if (phase === 'first') return JSON.stringify({ need: true, queries: ['那件事'], why: '想确认一下' });
        return '嗯，我记得。';
      },
      searchMemory: () => ({ hits: [{ id: 'm1', text: '上次说的那件事：周六一起去看展' }], note: null }),
      ...(extra === undefined ? {} : extra),
    },
  };
}
{
  const withSteer = loopInput({ steer: () => ['顺便问一句，你今晚有空吗'] });
  const result = await loop.runRetrievalLoop(withSteer.input);
  const after = withSteer.prompts.filter((row) => row.phase === 'after-retrieval');
  const lastMessages = after.length === 0 ? [] : after[after.length - 1].messages;
  check('T3 给了 steer ⇒ 原话作为 user 消息进了下一次调用',
    lastMessages.some((message) => message.role === 'user' && message.content === '顺便问一句，你今晚有空吗'), lastMessages);
  check('T3 读数里如实记 steerInjected', JSON.stringify(result.steerInjected) === JSON.stringify(['顺便问一句，你今晚有空吗']), result.steerInjected);
  check('T3 原话是**追加**，不是替换：他原来那句还在流里',
    lastMessages.some((message) => message.role === 'user' && message.content === '你还记得我们上次说的那件事吗'), lastMessages);

  const withoutSteer = loopInput();
  const plain = await loop.runRetrievalLoop(withoutSteer.input);
  const plainAfter = withoutSteer.prompts.filter((row) => row.phase === 'after-retrieval');
  const plainMessages = plainAfter.length === 0 ? [] : plainAfter[plainAfter.length - 1].messages;
  check('T3 **没给 steer ⇒ 流里一个字都不多**（与改前逐字相同）',
    plain.steerInjected.length === 0 && !plainMessages.some((message) => String(message.content).includes('顺便问一句')), plainMessages);
}

/* ── 4. 负控制：把「追加」写成「替换」的假实现必须露馅 ──────────────────── */
{
  const fake = loopInput({ steer: () => ['顺便问一句，你今晚有空吗'] });
  // 假实现：把「插队」当成「把第一条 user 消息替换掉」。
  const original = fake.input.complete;
  fake.input.complete = async (args) => {
    if (args.phase === 'after-retrieval') {
      const replaced = args.messages.map((message, index) => (index === 0 && message.role === 'user'
        ? { role: 'user', content: '顺便问一句，你今晚有空吗' }
        : message));
      return await original({ ...args, messages: replaced });
    }
    return await original(args);
  };
  const result = await loop.runRetrievalLoop(fake.input);
  const after = fake.prompts.filter((row) => row.phase === 'after-retrieval');
  const lastMessages = after.length === 0 ? [] : after[after.length - 1].messages;
  const replaced = !lastMessages.some((message) => message.content === '你还记得我们上次说的那件事吗');
  check('T4 负控制：替换式假实现会把他原来那句弄丢（真实现里它一直在）',
    replaced === true && result.steerInjected.length === 1, { replaced, messages: lastMessages.map((message) => message.content) });
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 R10 插队一句话（steer）自检读数',
  at: new Date().toISOString(),
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n插队自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
