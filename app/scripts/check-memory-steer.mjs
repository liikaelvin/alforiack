/**
 * app/scripts/check-memory-steer.mjs —— 〔memory-v2·R10〕插队一句话（steer）自检
 *
 * 判据（每条都能单独红）：
 * 1. `core/steer.ts` 的队列语义：空串拒收、相邻重复只算一次、`drain` 取走即清、单次上限、非整数上限抛；
 * 2. `adapters/steer-bus.ts` 的窗口语义：同一时刻一个窗口（开新的先关旧的）、关窗后 push 一律 `no-window`、reset 干净；
 * 3. 〔T2 收口〕`core/reply.ts` 的注入点（旁路退役后**只剩这一处**）：给了 `steer` ⇒ 原话作为 **user 消息**
 *    进这一次调用的消息流，且是**追加**（他原来那句还在），读数 `used` 里带 `steer`；
 *    **没给 ⇒ 流里一个字都不多**（与改前逐字相同）；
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
const reply = await import(dist('core/reply.js'));
const expr = await import(dist('core/expression-derivation.js'));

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

/* ── 3. 出话层注入点（`core/reply.ts:options.steer`） ─────────────────────── */
const SENTENCE = '你还记得我们上次说的那件事吗';
const STEER_LINE = '顺便问一句，你今晚有空吗';
const LEVELS = Object.fromEntries(['emo_joy', 'emo_sadness', 'emo_acceptance', 'emo_disgust', 'emo_fear', 'emo_anger', 'emo_surprise', 'emo_relief', 'emo_approach', 'emo_distance'].map((dim) => [dim, 0.5]));
const READINGS = () => ({
  s3: { status: 'produced', value: ['emo_valence', 'emo_ambivalence', 'emo_arousal'].map((id) => ({ id, status: 'computed', value: 0.1, reason: null })) },
  s6: { status: 'produced', value: { values: { emo_joy: 0.5, emo_sadness: 0.1 } } },
  s7: { status: 'produced', value: { step: { after: { aff_intimacy: 0.5, aff_commitment: 0.5, aff_trust: 0.5, aff_longing: 0.5, aff_attach_anx: 0.5, aff_attach_avo: 0.5 } } } },
  s11: { status: 'produced', value: { profile: expr.NEUTRAL_EXPRESSION_BASELINE } },
  s12: { status: 'produced', value: { section: '山里的清晨。' } },
  s14: { status: 'produced', value: { deadline: { __kind: 'timestamp', epochSeconds: 1700000600 } } },
});
const TURN = {
  archive: { blocks: { trait: '话不多。', identity: '蓝鲸娘。', address_terms: '主人', user: '程序员。', drive: '安静。', notice_whitelist: '尾鳍。' } },
  sentence: SENTENCE, constraint: '只输出台词',
};
const EXPRESSION = { restingLevels: LEVELS, prevLevels: LEVELS };
const PROMPT_ENV = { model: 'steer-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };

/** 出话一次，把真正送出去的 messages 记下来。 */
async function speak(extra) {
  const seen = [];
  const llm = { async complete(request) { seen.push({ messages: request.messages, system: request.system }); return '嗯，我记得。'; } };
  const out = await reply.composeReplyFromReadings(READINGS(), llm, TURN, {
    prompts: PROMPT_ENV, expression: EXPRESSION, ...extra,
  });
  return { seen, out };
}

{
  const withSteer = await speak({ steer: () => [STEER_LINE] });
  const messages = withSteer.seen[0]?.messages ?? [];
  check('T3 给了 steer ⇒ 原话作为 user 消息进了这次调用',
    messages.some((message) => message.role === 'user' && message.content === STEER_LINE), messages);
  check('T3 原话是**追加**，不是替换：他原来那句还在流里',
    messages.some((message) => message.role === 'user' && message.content === SENTENCE), messages.map((message) => message.content));
  check('T3 读数 used 里带 steer', withSteer.out.used.includes('steer'), withSteer.out.used);

  const withoutSteer = await speak({});
  const plain = withoutSteer.seen[0]?.messages ?? [];
  check('T3 **没给 steer ⇒ 流里一个字都不多**（与改前逐字相同）',
    !plain.some((message) => String(message.content).includes(STEER_LINE)) && !withoutSteer.out.used.includes('steer'), plain.map((message) => message.content));
}

/* ── 4. 负控制：把「追加」写成「替换」的假实现必须露馅 ──────────────────── */
{
  /** 判据尺（与真实现在同一夹具上跑，证明它会红）：他原来那句必须还在。 */
  const keepsOriginal = (messages) => messages.some((message) => message.content === SENTENCE);
  const real = (await speak({ steer: () => [STEER_LINE] })).seen[0]?.messages ?? [];
  const fake = real.map((message, index) => (index === 0 && message.role === 'user' ? { role: 'user', content: STEER_LINE } : message));
  check('T4 负控制：替换式假实现会把他原来那句弄丢（真实现里它一直在）',
    keepsOriginal(real) === true && keepsOriginal(fake) === false, { real: keepsOriginal(real), fake: keepsOriginal(fake) });
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify({
  what: 'memory-v2 R10 插队一句话（steer）自检读数〔T2 收口〕注入点改到 core/reply.ts',
  at: new Date().toISOString(),
  rows,
}, null, 2)}\n`, 'utf8');

const passed = rows.filter((row) => row.ok).length;
console.log(`\n插队自检：${String(passed)}/${String(rows.length)} PASS`);
console.log(`证据：${path.relative(ROOT, path.join(OUT, 'readings.json'))}`);
process.exit(failed === 0 ? 0 : 1);
