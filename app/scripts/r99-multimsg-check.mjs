#!/usr/bin/env node
/**
 * app/scripts/r99-multimsg-check.mjs —— 〔R99〕连发：服务端拆条 ＋ 前端逐条呈现（一条命令，读数落 `_tmp/r99/`）
 *
 * ## 它证什么（逐条对简报的六条验收）
 * ① 同句跑两次出现「1 条」与「3 条」两种（条数由**模型**定：假模型按出话调用序号换答案，代码不按长度切）
 * ② `[[msg]]` 在正文里 grep ＝ 0（`response` 与 `messages` 两项分别数）
 * ③ 三条不同长度消息的 delay 线性且钳在 [min,max]（调服务端同一复算口 `adapters/chat-pacing.ts:typingDelayMs`）
 * ④ 页面一次呈现时序：占位 → 替换 → 下一占位（把 `team/ui/chat.html` 的 `<script>` 放进 vm ＋ 假 DOM 实跑，
 *    时间线按毫秒记录）
 * ⑤ 她发完前输入被拒（同一次呈现中再提交 ⇒ 页面拒收、不再发请求、输入框保持 disabled），发完解锁
 * ⑥ 3 条那轮：轮档 +1（`app/runtime/turns` 文件数 ＋ `readings.snapshot.turn` 差）、期待推进 +1（`expectations.jsonl`
 *    里 `step:"advance"` 行数）
 * 兼容：后端只给 `response`（没有 `messages`）⇒ 页面整段当一条（旧路径行为不变）
 *
 * ## 环境
 * - 模型口＝**确定性假模型**（不发网络、零费用）：壁的语义闸回 `{"behavior":"不越界"}`；出话按调用序号给
 *   1 条／3 条／1 条。条数差别来自**模型答案**，不是代码切分——②③⑥ 的读数因此可核。
 * - 一切写操作落在 `_tmp/r99/run/`（先删后建；只拷 `app/data`）⇒ 真实 `app/runtime/**` 一个字不写。
 *
 * 用法：`node app/scripts/r99-multimsg-check.mjs`（前置 `tsc -p app/tsconfig.build.json`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'r99');
const RUN = path.join(OUT, 'run');
const dist = (p) => new URL(`../dist/${p}`, import.meta.url).href;

let pass = 0;
let fail = 0;
const log = [];
const say = (text) => { console.log(text); log.push(text); };
const check = (name, ok, detail = '') => {
  if (ok) pass += 1; else fail += 1;
  say(`${ok ? 'PASS' : 'FAIL'} ${name}${detail === '' ? '' : `｜${detail}`}`);
  return ok;
};
const md = (name, rows) => fs.writeFileSync(path.join(OUT, name), `${rows.join('\n')}\n`, 'utf8');
const nowSec = () => Math.floor(Date.now() / 1000);

fs.rmSync(RUN, { recursive: true, force: true });
fs.mkdirSync(path.join(RUN, 'app'), { recursive: true });
fs.cpSync(path.join(ROOT, 'app', 'data'), path.join(RUN, 'app', 'data'), { recursive: true });
fs.mkdirSync(path.join(RUN, 'app', 'runtime'), { recursive: true });
fs.mkdirSync(OUT, { recursive: true });

/* ───────────────────────── 假模型（条数由它定） ───────────────────────── */

/** 同一句话的两次出话：第 1 次 1 条，第 2 次 3 条（带 `[[msg]]`），第 3 次 1 条。 */
const SPEECH_ANSWERS = [
  '嗯，我在听。',
  '嗯，我听着呢。\n[[msg]]\n今天风大，你别站在门口。\n[[msg]]\n进来吧，我给你留着灯。',
  '好。',
];
let speechCalls = 0;
const modelCalls = [];

function fakeModel() {
  return {
    async complete(request) {
      const system = String(request?.system ?? '');
      modelCalls.push(system);
      // 壁的语义闸（`core/protection/dimension-wall.ts`）：回它要的那一行 JSON。
      if (system.includes('越界') && system.includes('behavior')) return '{"behavior":"不越界"}';
      const answer = SPEECH_ANSWERS[Math.min(speechCalls, SPEECH_ANSWERS.length - 1)];
      speechCalls += 1;
      return answer;
    },
  };
}

/* ───────────────────────── 起服务（照 r59 的装配口径） ───────────────────────── */

async function boot(cwd) {
  process.chdir(cwd);
  const { buildAllRoutes } = await import(dist('adapters/ui-api-all.js'));
  const { startLocalService } = await import(dist('adapters/local-service.js'));
  const { createPluginHost } = await import(dist('core/plugin/index.js'));
  const { buildSelfConfig } = await import(dist('cli/ui-shell-self.js'));
  const { createHostHttpGet, createHostHttpPost } = await import(dist('adapters/http-post.js'));
  const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
  const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: nowSec() }) };
  const config = {
    host: createPluginHost({ nowEpochSeconds: nowSec }),
    statePath: 'app/data/prompt-demo-state-a.json',
    irreversibleNotice: {
      text: '初始化不可逆（R99 读数件桩）',
      frozenFile: 'team/ui/design-tokens.css',
      frozenSha256: 'fixture',
      frozenNote: 'R99 读数件：只为让服务起得来，不是产品文案',
    },
    extraction: readJson(path.join(cwd, 'app/data/extraction.sample-recorded.json')),
    registry: readJson(path.join(cwd, 'app/data/parameters.json')).parameters,
    independentSetCount: 32,
    session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null },
    llm: fakeModel(),
    clock,
    ...buildSelfConfig(readJson(path.join(cwd, 'app/data/stage5-run-a.json')), nowSec()),
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
  };
  const service = await startLocalService({
    host: '127.0.0.1', port: 0, sessionToken: 'sess-r99', pairingCode: 'pair-r99', routes: buildAllRoutes(config),
  });
  const base = `http://127.0.0.1:${String(service.address()?.port ?? 0)}`;
  const httpGet = createHostHttpGet();
  const httpPost = createHostHttpPost();
  const call = async (method, p, body) => {
    const res = method === 'GET'
      ? await httpGet(`${base}${p}`, { authorization: 'Bearer sess-r99' })
      : await httpPost({
        url: `${base}${p}`,
        headers: { 'content-type': 'application/json', authorization: 'Bearer sess-r99' },
        body: JSON.stringify(body ?? {}),
      });
    let parsed = null;
    try { parsed = JSON.parse(res.body); } catch { parsed = null; }
    return { status: res.status, body: parsed, text: String(res.body ?? '') };
  };
  return { call, close: () => service.close(), config };
}

async function initThree(call, cwd) {
  const archive = JSON.parse(fs.readFileSync(path.join(cwd, 'app/data/archive.sample.json'), 'utf8'));
  const body = {
    blocks: archive.blocks,
    world: { nature: '山地', civ: '孤居', seed: 'r99-seed-0001' },
    preset: { bits: 'RLRLLRLR' },
    archive: { name: '蓝安安', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼', user_gender: '其它', user_birth_month: '1998-07' },
    prose: '去年冬天，我在山上的哨所待了一个月。\n\n她每天傍晚在厨房煮面，等门外的风声停下来。',
  };
  const steps = {};
  for (const [name, p, payload] of [
    ['archive', '/init/archive', body], ['compile', '/init/compile', {}], ['confirm', '/init/confirm', { atEpochSeconds: nowSec() }],
  ]) {
    const res = await call('POST', p, payload);
    steps[name] = res.status;
  }
  return steps;
}

const countFiles = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((name) => name.endsWith('.json')).length : 0);
const countAdvance = (file) => (fs.existsSync(file)
  ? fs.readFileSync(file, 'utf8').split('\n').filter((line) => line.includes('"step":"advance"')).length
  : 0);

/* ───────────────────────── 服务端实跑 ───────────────────────── */

async function partServer() {
  const rows = ['# 〔R99〕服务端拆条读数（/turn 实跑；假模型）', ''];
  const server = await boot(RUN);
  try {
    const init = await initThree(server.call, RUN);
    rows.push(`- \`/init/*\` 三笔：\`${JSON.stringify(init)}\``);
    const sentence = '你在吗';
    const turnsDir = path.join(RUN, 'app', 'runtime', 'turns');
    const expFile = path.join(RUN, 'app', 'runtime', 'readings', 'expectations.jsonl');

    const turn1 = await server.call('POST', '/turn', { sentence, deadlineEpochSeconds: nowSec() + 120 });
    const r1 = turn1.body?.result ?? {};
    const m1 = Array.isArray(r1.messages) ? r1.messages : null;
    rows.push('');
    rows.push('## ① 同句第 1 次 ⇒ 1 条');
    rows.push('');
    rows.push(`- HTTP ${String(turn1.status)}；\`response\`＝\`${String(r1.response)}\``);
    rows.push(`- \`messages\`（${String(m1?.length)} 条）：\`${JSON.stringify(m1)}\``);
    check('① 同句第 1 次：`messages` 恰 1 条，与 `response` 逐字相同', turn1.status === 200 && m1 !== null && m1.length === 1 && m1[0] === r1.response, JSON.stringify(m1));

    // ② 正文里的记号数（第 1 轮）
    const markerCount = (text) => (String(text).match(/\[\[msg\]\]/gu) ?? []).length;
    const markers1 = (m1 ?? []).reduce((sum, item) => sum + markerCount(item), 0) + markerCount(r1.response);
    check('② 第 1 轮正文里 `[[msg]]` 出现 0 次', markers1 === 0, `messages+response 合计 ${String(markers1)} 次`);

    // 3 条那轮：轮档与期待计数在它前后取
    const turnsBefore = countFiles(turnsDir);
    const advanceBefore = countAdvance(expFile);
    const turnBefore = r1.readings?.snapshot?.turn?.after ?? null;

    const turn2 = await server.call('POST', '/turn', { sentence, deadlineEpochSeconds: nowSec() + 120 });
    const r2 = turn2.body?.result ?? {};
    const m2 = Array.isArray(r2.messages) ? r2.messages : null;
    const markers2 = (m2 ?? []).reduce((sum, item) => sum + markerCount(item), 0) + markerCount(r2.response);
    rows.push('');
    rows.push('## ① 同句第 2 次 ⇒ 3 条（条数由模型定，代码不按长度切）');
    rows.push('');
    rows.push(`- HTTP ${String(turn2.status)}；\`messages\`（${String(m2?.length)} 条）：`);
    (m2 ?? []).forEach((item, index) => rows.push(`  ${String(index + 1)}. \`${item}\``));
    rows.push(`- \`response\`（几条换行相接，记号不在正文里）：\`${JSON.stringify(r2.response)}\``);
    check('① 同句第 2 次：`messages` 恰 3 条（与第 1 次的 1 条不同）', turn2.status === 200 && m2 !== null && m2.length === 3, JSON.stringify(m2));
    check('② 第 2 轮正文里 `[[msg]]` 出现 0 次', markers2 === 0, `messages+response 合计 ${String(markers2)} 次`);

    // ③ 节奏：三条不同长度的 delay（服务端同一复算口）
    const pacingModule = await import(dist('adapters/chat-pacing.js'));
    const pacing = pacingModule.loadChatPacing(path.join(RUN, 'app/data/chat-pacing.json'));
    rows.push('');
    rows.push('## ③ 三条不同长度的 delay（线性＋钳位；公式 `clamp(baseMs + 字数×perCharMs, minMs, maxMs)`）');
    rows.push('');
    rows.push(`- 数据件：\`${JSON.stringify(pacing)}\``);
    rows.push('');
    rows.push('| 条 | 字数 | 原始值 base+字数×perChar | delay(ms) | 钳位 |');
    rows.push('|---|---|---|---|---|');
    const samples = ['嗯，我在听。', '今天风大，你别站在门口，进来吧。', '进来吧，' + '我给你留着灯。'.repeat(18)];
    const delays = samples.map((text, index) => {
      const chars = [...text].length;
      const raw = pacing.baseMs + chars * pacing.perCharMs;
      const delay = pacingModule.typingDelayMs(chars, pacing);
      const clamped = delay === raw ? '否' : delay === pacing.minMs ? `钳到 min=${String(pacing.minMs)}` : `钳到 max=${String(pacing.maxMs)}`;
      rows.push(`| ${String(index + 1)} | ${String(chars)} | ${String(raw)} | ${String(delay)} | ${clamped} |`);
      return { chars, raw, delay };
    });
    // 极短消息（2 字）另给一行读数，证明下界真被钳住：
    const tinyChars = 2;
    const tinyRaw = pacing.baseMs + tinyChars * pacing.perCharMs;
    const tinyDelay = pacingModule.typingDelayMs(tinyChars, pacing);
    rows.push(`| （下界例） | ${String(tinyChars)} | ${String(tinyRaw)} | ${String(tinyDelay)} | 钳到 min=${String(pacing.minMs)} |`);
    const inRange = delays.every((item) => item.delay >= pacing.minMs && item.delay <= pacing.maxMs)
      && tinyDelay === pacing.minMs;
    const ascending = delays[0].delay <= delays[1].delay && delays[1].delay <= delays[2].delay;
    const linear = delays[1].delay - delays[0].delay === (delays[1].chars - delays[0].chars) * pacing.perCharMs
      && delays[0].delay === delays[0].raw;
    check('③ delay 钳在 [min,max] 内（含 2 字那例钳到 min）', inRange, JSON.stringify([...delays, { chars: tinyChars, raw: tinyRaw, delay: tinyDelay }]));
    check('③ 未钳段严格线性：Δdelay＝Δ字数×perCharMs', ascending && linear,
      `Δdelay=${String(delays[1].delay - delays[0].delay)}，Δ字数×perChar=${String((delays[1].chars - delays[0].chars) * pacing.perCharMs)}`);
    check('③ 最长那条被 max 钳住', delays[2].delay === pacing.maxMs, `${String(delays[2].raw)} → ${String(delays[2].delay)}`);

    // 响应里的 pacing 与数据件一致
    check('③ `/turn` 响应带 `pacing`（与数据件逐字段相同）', JSON.stringify(r2.pacing) === JSON.stringify(JSON.parse(JSON.stringify(pacing))), JSON.stringify(r2.pacing));

    // ⑥ 一轮一次 turn / 期待推进一次
    const turnsAfter = countFiles(turnsDir);
    const advanceAfter = countAdvance(expFile);
    const turnAfter = r2.readings?.snapshot?.turn?.after ?? null;
    rows.push('');
    rows.push('## ⑥ 3 条那轮：轮档 1 条、期待推进 1 次');
    rows.push('');
    rows.push(`- 轮档文件数：${String(turnsBefore)} → ${String(turnsAfter)}（差 ${String(turnsAfter - turnsBefore)}）`);
    rows.push(`- \`readings.snapshot.turn.after\`：${String(turnBefore)} → ${String(turnAfter)}（差 ${String((turnAfter ?? 0) - (turnBefore ?? 0))}）`);
    rows.push(`- \`expectations.jsonl\` 的 \`step:"advance"\` 行：${String(advanceBefore)} → ${String(advanceAfter)}（差 ${String(advanceAfter - advanceBefore)}）`);
    check('⑥ 3 条那轮：轮档只加 1 件', turnsAfter - turnsBefore === 1, `${String(turnsBefore)}→${String(turnsAfter)}`);
    check('⑥ 3 条那轮：`snapshot.turn` 只前进 1', turnAfter !== null && turnBefore !== null && turnAfter - turnBefore === 1, `${String(turnBefore)}→${String(turnAfter)}`);
    check('⑥ 3 条那轮：期待推进只发生 1 次', advanceAfter - advanceBefore === 1, `${String(advanceBefore)}→${String(advanceAfter)}`);

    // 拆条规则本身的单元读数：上限合并、不按长度切（纪律两条）
    const splitModule = await import(dist('core/multi-message.js'));
    const many = Array.from({ length: 10 }, (_, index) => `第${String(index + 1)}句`);
    const merged = splitModule.splitMessages(many.join('[[msg]]'));
    const longOne = '嗯'.repeat(400);
    const longSplit = splitModule.splitMessages(longOne);
    check('上限：10 段合成 8 段，末尾 3 段并进第 8 段（换行相接、不丢字）',
      merged.length === 8 && merged[7] === '第8句\n第9句\n第10句', `长度 ${String(merged.length)}；末条 ${JSON.stringify(merged[7])}`);
    check('纪律：代码不按长度切（400 字无记号 ⇒ 仍 1 条）', longSplit.length === 1 && longSplit[0].length === 400, `长度 ${String(longSplit.length)}`);

    // ② 的 grep 面：把两轮的正文（messages 各条＋response）单独落一份，供 `grep -c` 复核。
    fs.writeFileSync(path.join(OUT, 'replies.txt'), [...(m1 ?? []), String(r1.response), ...(m2 ?? []), String(r2.response)].join('\n'), 'utf8');

    // 出话提示词里带没带约定（第 3 次出话之后取最后一份）
    const ruleHits = modelCalls.filter((system) => system.includes('[[msg]]')).length;
    check('步 1 提示词：说话提示词里带 `[[msg]]` 约定（本轮出话调用数＝' + String(speechCalls) + '）', ruleHits === speechCalls, `命中 ${String(ruleHits)}／${String(speechCalls)}`);
    rows.push('');
    rows.push('## 步 1 · 提示词里的分条约定（原文）');
    rows.push('');
    rows.push('```');
    rows.push(modelCalls.filter((system) => system.includes('[[msg]]')).slice(-1)[0]?.split('\n').slice(-6).join('\n') ?? '（未命中）');
    rows.push('```');

    md('server.md', rows);
  } finally {
    await server.close();
  }
}

/* ───────────────────────── 页面呈现（vm ＋ 假 DOM 实跑） ───────────────────────── */

function partPage() {
  const html = fs.readFileSync(path.join(ROOT, 'team', 'ui', 'chat.html'), 'utf8');
  const script = html.split('<script>')[1].split('</script>')[0];
  const timeline = [];
  const T0 = Date.now();
  let streamEl = null;

  const attachedToStream = (el) => {
    let node = el;
    for (let depth = 0; depth < 8 && node !== null; depth += 1) {
      if (node === streamEl) return true;
      node = node.parent;
    }
    return false;
  };

  // 一行的可读文本：系统行自己就带 textContent；气泡行的文本在子节点里（递归取）。
  const textOf = (el) => (el.textContent !== '' ? el.textContent : el.children.map(textOf).join(''));

  const makeEl = (id) => {
    const el = {
      id: id ?? '', tagName: '', className: '', parent: null, children: [],
      disabled: false, placeholder: '', value: '', scrollTop: 0,
      classList: {
        add(name) { el.className = `${el.className} ${name}`.trim(); },
        remove(name) { el.className = el.className.split(/\s+/).filter((item) => item && item !== name).join(' '); },
        contains(name) { return el.className.split(/\s+/).includes(name); },
      },
      appendChild(child) {
        child.parent = el;
        el.children.push(child);
        // 挂进对话流＝一次「新增一行」（她说的一条／占位／系统行，都在这里出现）。
        if (el === streamEl) timeline.push({ t: Date.now() - T0, kind: 'row', cls: child.className, text: textOf(child) });
        return child;
      },
      remove() { if (el.parent) { el.parent.children = el.parent.children.filter((item) => item !== el); el.parent = null; } },
      addEventListener(type, fn) { el.listeners = el.listeners ?? {}; el.listeners[type] = fn; },
    };
    let text = '';
    Object.defineProperty(el, 'textContent', {
      get() { return text; },
      set(value) {
        text = String(value);
        // 已挂在对话流里的气泡正文被改写＝一次「替换」（占位变正文就发生在这里）。
        if (attachedToStream(el)) timeline.push({ t: Date.now() - T0, kind: 'replace', cls: el.parent === null ? '' : el.parent.className, text });
      },
    });
    return el;
  };

  const stream = makeEl('stream');
  streamEl = stream;
  const ids = { stream, composer: makeEl('composer'), say: makeEl('say'), send: makeEl('send'), hint: makeEl('hint') };
  const document = {
    getElementById: (id) => ids[id] ?? makeEl(id),
    createElement: () => makeEl(''),
  };

  // 页面要挂的响应序列：先 3 条（含 pacing），再只有 response（兼容旧路径）。
  const responses = [
    {
      status: 200,
      body: JSON.stringify({
        result: {
          response: '嗯，我听着呢。\n今天风大，你别站在门口。\n进来吧，我给你留着灯。',
          messages: ['嗯，我听着呢。', '今天风大，你别站在门口。', '进来吧，我给你留着灯。'],
          pacing: { baseMs: 10, perCharMs: 8, minMs: 20, maxMs: 90 },
        },
      }),
    },
    { status: 200, body: JSON.stringify({ result: { response: '好。' } }) },
  ];
  const fetches = [];
  const fetch = async (url, options) => {
    if (url.endsWith('/init/state')) {
      return { status: 200, text: async () => JSON.stringify({ result: { confirmed: true } }) };
    }
    fetches.push(JSON.parse(options.body));
    const next = responses[Math.min(fetches.length - 1, responses.length - 1)];
    return { status: next.status, text: async () => next.body };
  };

  const context = vm.createContext({
    location: { search: '?api=http://127.0.0.1:8790&token=sess-r99' },
    document, fetch, URLSearchParams, setTimeout, clearTimeout, console,
  });
  vm.runInContext(script, context, { filename: 'chat.html#script' });

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const submit = () => ids.composer.listeners.submit({ preventDefault() {} });
  const typingRows = () => timeline.filter((event) => event.kind === 'row' && event.cls.includes('typing'));
  const replaced = () => timeline.filter((event) => event.kind === 'replace' && !event.cls.includes('typing'));

  return (async () => {
    const rows = ['# 〔R99〕页面逐条呈现读数（`team/ui/chat.html` 的 script 放进 vm ＋ 假 DOM 实跑）', ''];
    await sleep(20);
    check('⑤ 页面进入可说话态（`GET /init/state` ⇒ confirmed:true）', ids.say.disabled === false && ids.hint.textContent === '可以说话了', `disabled=${String(ids.say.disabled)} hint=${ids.hint.textContent}`);

    // ── ④／⑤ 第一次发言：3 条，逐条呈现 ──
    ids.say.value = '你在吗';
    submit();
    await sleep(15); // 请求已发出、第一条占位已出现
    const midInputDisabled = ids.say.disabled === true;
    const midTyping = typingRows().length;
    // 她还没发完时再提交一次 ⇒ 必须被拒收（不排队、不再发请求）
    const fetchesBeforeReject = fetches.length;
    ids.say.value = '插一句';
    submit();
    await sleep(5);
    const rejectNote = timeline.filter((event) => event.kind === 'row' && event.cls.includes('note') && String(event.text).includes('她还没说完')).slice(-1)[0] ?? null;
    const fetchesAfterReject = fetches.length;

    // 等整轮呈现结束（pacing ≤90ms×3 + 余量）
    for (let index = 0; index < 60 && ids.say.disabled; index += 1) await sleep(25);

    const typing = typingRows();
    const textEvents = replaced();
    rows.push('## ④ 一次呈现时序（时间线，毫秒＝相对页面启动）');
    rows.push('');
    rows.push('| t(ms) | 事件 | 气泡 | 文本 |');
    rows.push('|---|---|---|---|');
    for (const event of timeline.filter((item) => item.kind === 'row' || item.kind === 'replace')) {
      const label = event.kind === 'replace'
        ? '替换为该条'
        : event.cls.includes('typing') ? '占位'
          : event.cls.includes('note') ? '系统行'
            : event.cls.includes('me') ? '我说的' : '她的一条';
      rows.push(`| ${String(event.t)} | ${label} | \`${event.cls}\` | ${String(event.text).slice(0, 40)} |`);
    }
    rows.push('');
    const order = typing.length === 3 && textEvents.length === 3
      && timeline.indexOf(typing[0]) < timeline.indexOf(textEvents[0])
      && timeline.indexOf(textEvents[0]) < timeline.indexOf(typing[1])
      && timeline.indexOf(typing[1]) < timeline.indexOf(textEvents[1])
      && timeline.indexOf(textEvents[1]) < timeline.indexOf(typing[2])
      && timeline.indexOf(typing[2]) < timeline.indexOf(textEvents[2]);
    check('④ 时序＝占位→替换→下一占位（3 条各一次，占位不并发）', order,
      `占位 ${String(typing.length)} 次／替换 ${String(textEvents.length)} 次`);
    rows.push(`- 占位文本：${JSON.stringify(typing.map((event) => event.text))}`);
    rows.push(`- 逐条替换的正文：${JSON.stringify(textEvents.map((event) => event.text))}`);
    rows.push('');

    check('⑤ 她发完前输入框保持 disabled', midInputDisabled && midTyping >= 1, `disabled=${String(midInputDisabled)}；已出占位 ${String(midTyping)} 个`);
    check('⑤ 她发完前再提交被拒收（页面写明「她还没说完」且不再发请求）',
      rejectNote !== null && fetchesAfterReject === fetchesBeforeReject,
      `note=${rejectNote === null ? '（无）' : String(rejectNote.text).slice(0, 60)}；请求数 ${String(fetchesBeforeReject)}→${String(fetchesAfterReject)}`);
    check('⑤ 发完解锁：textarea 与发送键恢复可用、提示「可以说话了」',
      ids.say.disabled === false && ids.send.disabled === false && ids.hint.textContent === '可以说话了',
      `disabled=${String(ids.say.disabled)} hint=${ids.hint.textContent}`);
    check('④ 三条按顺序各成一个气泡（不是把整段塞进一个气泡）',
      textEvents.map((event) => event.text).join('|') === '嗯，我听着呢。|今天风大，你别站在门口。|进来吧，我给你留着灯。',
      JSON.stringify(textEvents.map((event) => event.text)));

    // 呈现时长与公式一致（±60ms 计时容差）
    const pacingModule = await import(dist('adapters/chat-pacing.js'));
    const pacing = { baseMs: 10, perCharMs: 8, minMs: 20, maxMs: 90 };
    const expected = ['嗯，我听着呢。', '今天风大，你别站在门口。', '进来吧，我给你留着灯。'].map((text) => pacingModule.typingDelayMs([...text].length, pacing));
    const measured = [];
    for (let index = 0; index < 3; index += 1) measured.push(textEvents[index].t - typing[index].t);
    rows.push(`- 期望时长（同一公式 ${JSON.stringify(pacing)}）：${JSON.stringify(expected)} ms；实测占位→替换：${JSON.stringify(measured)} ms`);
    rows.push('');
    check('③ 页面实测停留时长与公式一致（每条 ±60ms 容差）', measured.every((ms, index) => Math.abs(ms - expected[index]) <= 60), JSON.stringify(measured));

    // ── 兼容：只给 response（没有 messages）⇒ 整段一条 ──
    const beforeCompat = timeline.length;
    ids.say.value = '再说一句';
    submit();
    for (let index = 0; index < 40 && ids.say.disabled; index += 1) await sleep(25);
    const compatTexts = timeline.slice(beforeCompat).filter((event) => event.kind === 'replace').map((event) => event.text);
    check('兼容 旧路径：只给 `response` ⇒ 整段一条（换行原样保留）', compatTexts.length === 1 && compatTexts[0] === '好。', JSON.stringify(compatTexts));
    rows.push('## 兼容 · 旧路径（后端只给 `response`）');
    rows.push('');
    rows.push(`- 这一轮挂进对话流的气泡：${JSON.stringify(compatTexts)}（一条＝改前行为）`);
    rows.push('');

    md('page.md', rows);
  })();
}

/* ───────────────────────── main ───────────────────────── */

say(`# R99 连发实跑（cwd=${ROOT}）`);
say('');
await partServer();
await partPage();
say('');
for (const name of ['server.md', 'page.md']) say(`- 读数：\`_tmp/r99/${name}\`（${String(fs.statSync(path.join(OUT, name)).size)} 字节）`);
say('');
md('run.log', log);
say(fail === 0 ? `[R99 PASS] ${String(pass)} 项全绿` : `[R99 FAIL] ${String(fail)} 项红（共 ${String(pass + fail)} 项）`);
process.exit(fail === 0 ? 0 : 1);
