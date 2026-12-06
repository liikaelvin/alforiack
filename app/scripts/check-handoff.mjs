#!/usr/bin/env node
/**
 * app/scripts/check-handoff.mjs —— 三方交接：形状 ／ 只送不等 ／ 回推进来 的自检（离线、确定性、带负控制）
 *
 * 跑法：先 tsc，再 `node app/scripts/check-handoff.mjs`
 *
 * 判的是 `app/dist/core/handoff.js` 与 `app/dist/adapters/{handoff-session,handoff-doorbell}.js`：
 *   ① 档案 → 会话 id（没配 ⇒ null）
 *   ② 送过去的东西＝**字 或 位置，二选一**；相对路径／两个都给／都不给 ⇒ 抛并点名
 *   ③ 门铃适配器：POST /handoff/say，202 就完事（**不等回话**）；非 202 ⇒ 抛
 *   ④ 对面推回来的东西变成一条消息：字 ⇒ 前缀＋正文（太长落文件）；位置 ⇒ 只给路径、不读不搬
 *   ⑤ 通道缺口 ⇒ 抛 handoff-transport-missing（不假装送到）
 *   ⑥〔T2 收口〕出话层（唯一那条路）执行：送一条、剔掉那行、失败只记 gap（旁路已删）
 */
const ROOT = new URL('../../', import.meta.url);
import fs from 'node:fs';
import path from 'node:path';
const core = await import(new URL('app/dist/core/handoff.js', ROOT).href);
const wire = await import(new URL('app/dist/adapters/handoff-session.js', ROOT).href);
const doorbell = await import(new URL('app/dist/adapters/handoff-doorbell.js', ROOT).href);

let bad = 0;
const check = (name, ok, detail = '') => { console.log(`  ${ok ? 'OK ' : 'RED'} ${name}${detail === '' ? '' : `｜${detail}`}`); if (!ok) bad += 1; };
const throwsWith = (fn, needle) => { try { fn(); return false; } catch (error) { return String(error?.message ?? error).includes(needle); } };

const INDEX = { schema: 'xinyun-archives/v1', current: 'a-1', list: [{ id: 'a-1', name: '她', handoffSessionId: 'session-abc' }, { id: 'a-2', name: '她 2' }] };

console.log('\n① 档案 → 会话 id');
check('配了的取到', core.handoffSessionIdOf(INDEX, 'a-1') === 'session-abc');
check('没配 ⇒ null', core.handoffSessionIdOf(INDEX, 'a-2') === null);
check('负控制：索引不是对象 ⇒ 抛', throwsWith(() => core.handoffSessionIdOf(null, 'a-1'), '不是对象'));

console.log('\n② 送过去的是「字 或 位置」，二选一');
check('给字 ⇒ 通过', core.checkedContentOf({ text: '帮我看这个' }).text === '帮我看这个');
check('给绝对路径 ⇒ 通过', core.checkedContentOf({ path: 'C:/tmp/a.png' }).path === 'C:/tmp/a.png');
check('两个都给 ⇒ 抛', throwsWith(() => core.checkedContentOf({ text: 'x', path: 'C:/tmp/a.png' }), '只能给一个'));
check('都不给 ⇒ 抛', throwsWith(() => core.checkedContentOf({}), '至少给一个'));
check('相对路径 ⇒ 抛（两边各自去读，相对路径没意义）', throwsWith(() => core.checkedContentOf({ path: 'tmp/a.png' }), '必须是绝对路径'));
check('空串不算给了', throwsWith(() => core.checkedContentOf({ text: '   ' }), '至少给一个'));
check('没配会话的档案 ⇒ relayOf 抛', throwsWith(() => core.relayOf({ sessionId: '  ', content: { text: 'x' } }), '没有指定会话'));

console.log('\n③ 门铃适配器：只送不等');
{
  const calls = [];
  const send = doorbell.createDoorbellSend({
    baseUrl: 'http://127.0.0.1:19390/',
    token: 'tok',
    post: async (request) => { calls.push(request); return { status: 202, body: '{"accepted":true}' }; },
    get: async () => { throw new Error('不该再去"取"回话（推的模式）'); },
  });
  const started = Date.now();
  await send('session-abc', { text: '帮我把日志排好' });
  check('202 就返回，不等（<200ms）', Date.now() - started < 200);
  check('打的是 POST /handoff/say', calls[0]?.url === 'http://127.0.0.1:19390/handoff/say');
  check('body 只带字', JSON.parse(calls[0].body).sessionId === 'session-abc' && JSON.parse(calls[0].body).text === '帮我把日志排好' && JSON.parse(calls[0].body).path === undefined);
  check('带 Bearer token', calls[0].headers.authorization === 'Bearer tok');

  const pathOnly = doorbell.createDoorbellSend({ baseUrl: 'http://127.0.0.1:19390', post: async (r) => { calls.push(r); return { status: 202, body: '{}' }; }, get: async () => { throw new Error('不该取'); } });
  await pathOnly('session-abc', { path: 'C:/tmp/a.png' });
  check('body 只带位置', JSON.parse(calls.at(-1).body).path === 'C:/tmp/a.png' && JSON.parse(calls.at(-1).body).text === undefined);

  const rejected = doorbell.createDoorbellSend({ baseUrl: 'http://127.0.0.1:19390', post: async () => ({ status: 400, body: '{"code":"content-invalid"}' }), get: async () => { throw new Error('不该取'); } });
  check('非 202 ⇒ 抛（不假装送到）', await rejected('s', { text: 'x' }).then(() => false, (error) => String(error.message).includes('门铃拒收')));
}

console.log('\n④ 推回来的东西 → 一条消息');
check('字 ⇒ 前缀＋正文', String(core.handoffInboundMessageOf({ text: '弄好了' })?.content).startsWith(core.HANDOFF_REPLY_PREFIX));
check('位置 ⇒ 只给路径（不读不搬）', String(core.handoffInboundMessageOf({ path: 'C:/tmp/out.png' })?.content).includes('C:/tmp/out.png'));
const long = core.handoffInboundMessageOf({ text: '一'.repeat(1300) }, () => 'app/runtime/handoff/x.md');
check('太长 ⇒ 落文件、消息里给路径', String(long?.content).includes('app/runtime/handoff/x.md'));
check('负控制：太长又没给写入器 ⇒ 抛', throwsWith(() => core.handoffInboundMessageOf({ text: '一'.repeat(1300) }), '没有给落文件的写入器'));

console.log('\n⑤ 通道缺口');
check('没给通道 ⇒ 抛 handoff-transport-missing', throwsWith(() => wire.handoffSendOf(undefined), wire.HANDOFF_TRANSPORT_MISSING));
check('relayHandoff 没通道 ⇒ 抛（不当成送到了）', await wire.relayHandoff(undefined, { sessionId: 's', content: { text: 'x' } }).then(() => false, (error) => String(error.message).includes(wire.HANDOFF_TRANSPORT_MISSING)));


console.log('\n⑥ 她的台词里那一行（〔找人〕）怎么被读出来');
const req = await import(new URL('app/dist/core/handoff-request.js', ROOT).href);
const parsed = req.parseHandoffLines('今天有点累。\n〔找人〕帮我把桌面上的日志按日期排好\n〔找人〕D:/tmp/a.png\n〔找人〕   \n〔找人〕tmp/相对.png\n随便一句');
check('解出三条（字＋绝对路径＋按字处理的相对路径）', parsed.requests.length === 3);
check('第一条是字', parsed.requests[0]?.content.text === '帮我把桌面上的日志按日期排好');
check('第二条是位置', parsed.requests[1]?.content.path === 'D:/tmp/a.png');
check('空正文进 rejected（带原因）；相对路径按字处理不猜', parsed.rejected.length === 1 && parsed.rejected[0].reason.includes('空的') && parsed.requests.length === 3 && parsed.requests[2].content.text === 'tmp/相对.png');
check('剔掉找人那几行、其余逐字保留', req.withoutHandoffLines('今天有点累。\n〔找人〕x\n随便一句') === '今天有点累。\n随便一句');
check('负控制：没有标记 ⇒ 0 条', req.parseHandoffLines('今天有点累。').requests.length === 0);
console.log('\n⑦ 装配：档案索引 → 门铃端口（每轮现读；三次"不给"都如实说）');
{
  const wirePort = await import(new URL('app/dist/adapters/handoff-wire.js', ROOT).href);
  const calls = [];
  const post = async (request) => { calls.push(request); return { status: 202, body: '{"accepted":true}' }; };
  const readFile = () => JSON.stringify(INDEX);

  const ok = wirePort.handoffWireOf({ readFile, post, get: async () => { throw new Error('不该取'); } });
  check('索引在且配了会话 ⇒ 给出端口', ok.port !== null && ok.gap === null);
  check('会话 id 取自当前档案', ok.port?.sessionId === 'session-abc');
  await ok.port.send(ok.port.sessionId, { text: '帮我把日志排好' });
  check('端口送话 → POST /handoff/say，body 带同一个 sessionId', calls[0]?.url === 'http://127.0.0.1:19390/handoff/say' && JSON.parse(calls[0].body).sessionId === 'session-abc');
  {
    const framed = JSON.parse(calls[0].body).text;
    check('给「字」时带一圈人话（转述开头＋回话方式）', String(framed).startsWith(core.HANDOFF_RELAY_PREFIX) && String(framed).includes('帮我把日志排好') && String(framed).endsWith(core.HANDOFF_RELAY_TAIL));
  }

  const missing = wirePort.handoffWireOf({ readFile: () => { throw new Error('ENOENT'); }, post, get: async () => ({ status: 200, body: '{}' }) });
  check('索引不在 ⇒ 不给端口（不猜一个会话）', missing.port === null && String(missing.gap).includes('档案索引读不到'));

  const noSession = wirePort.handoffWireOf({ readFile: () => JSON.stringify({ ...INDEX, current: 'a-2' }), post, get: async () => ({ status: 200, body: '{}' }) });
  check('当前档案没配会话 ⇒ 不给端口（缺口点名 a-2）', noSession.port === null && String(noSession.gap).includes('a-2') && String(noSession.gap).includes('没有指定会话'));

  const broken = wirePort.handoffWireOf({ readFile: () => '{ 不是 JSON', post, get: async () => ({ status: 200, body: '{}' }) });
  check('索引不是合法 JSON ⇒ 不给端口、给原因、不抛', broken.port === null && String(broken.gap).includes('不是合法 JSON'));

  const lines = [];
  check('负控制：disabled ⇒ 一个端口都不给', wirePort.handoffPortOf({ disabled: true, readFile, post }, (line) => { lines.push(line); }) === null && lines.length === 0);
  check('缺口会写一行读数（交调用方打）', (() => { const seen = []; wirePort.handoffPortOf({ readFile: () => { throw new Error('ENOENT'); }, post }, (line) => { seen.push(line); }); return seen.length === 1 && seen[0].startsWith('handoff:'); })());
}

console.log('\n⑧ 出话层执行：她的 `〔找人〕` 那行被送出去、并从台词里剔掉（`core/reply.ts`；〔T2 收口〕旁路已删，这里测唯一那条出话路）');
{
  const reply = await import(new URL('app/dist/core/reply.js', ROOT).href);
  const expr = await import(new URL('app/dist/core/expression-derivation.js', ROOT).href);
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
    sentence: '今天有点累。', constraint: '只输出台词',
  };
  const ENV = { model: 'handoff-fixture-model', clock: { nowMilliseconds: () => 1700000000000 }, writer: () => {} };
  /** 出话一次：台词由桩给，端口/缺口都从外面给。 */
  const speak = async (answer, extra = {}) => {
    const llm = { async complete() { return answer; } };
    const out = await reply.composeReplyFromReadings(READINGS(), llm, TURN, { prompts: ENV, expression: { restingLevels: LEVELS, prevLevels: LEVELS }, ...extra });
    return out;
  };

  const sent = [];
  const port = { sessionId: 'session-abc', send: async (sessionId, content) => { sent.push({ sessionId, content }); } };
  const one = await speak('今天有点累。\n〔找人〕把那件事办一下', { handoff: port });
  check('送出去一条（同一个会话）', sent.length === 1 && sent[0].sessionId === 'session-abc' && sent[0].content.text === '把那件事办一下');
  check('台词里那行被剔掉，其余逐字保留', one.text === '今天有点累。', one.text);
  check('读数 used 里带 handoff（这一轮真送了出去）', one.used.includes('handoff'), one.used);

  const pathOne = await speak('〔找人〕D:/tmp/a.png', { handoff: port });
  check('给位置也送（abs path 当位置，不当字）', sent.at(-1)?.content.path === 'D:/tmp/a.png' && pathOne.text === '', pathOne.text);

  const flakySent = [];
  const failing = await speak('〔找人〕办一下', { handoff: { sessionId: 's', send: async () => { flakySent.push(1); throw new Error('门铃拒收（HTTP 401）'); } } });
  check('送失败 ⇒ 如实记缺口、这一轮照旧（不 500）', String(failing.gaps.find((row) => row.startsWith('handoff:')) ?? '').includes('401'), failing.gaps);

  const unplugged = await speak('〔找人〕办一下');
  check('负控制：没给通道 ⇒ 不认那行（当普通台词，不静默丢内容）', unplugged.text === '〔找人〕办一下' && !unplugged.used.includes('handoff'), unplugged.text);

  // 提示词：通道在 ⇒ 多一段教她怎么写；通道不在 ⇒ 不加（"没有假装能找人"的闸）；判据段一直在。
  const withPort = await speak('好。', { handoff: port });
  const withoutPort = await speak('好。');
  const systemOf = (out) => out.request?.system ?? '';
  check('通道在 ⇒ system 里教了「〔找人〕」怎么写（否则她不可能凭空写对）',
    systemOf(withPort).includes('〔找人〕') && systemOf(withPort).includes('不念给用户听'));
  check('负控制：通道不在 ⇒ 那一段一个字都没有', !systemOf(withoutPort).includes('不念给用户听'));
  check('判据段（推理 vs 编造）两条路都在（B3：judge 段保留）',
    systemOf(withoutPort).includes('说往事之前，先分清「推理」和「编造」') && systemOf(withPort).includes('说往事之前，先分清「推理」和「编造」'));
}

console.log('\n⑨ 每档案指定会话的写入口（启动器那一格；产品只读它）');
{
  const archive = await import(new URL('product/desktop/archive-index.mjs', ROOT).href);
  const before = JSON.parse(JSON.stringify(INDEX));
  const set = archive.withHandoffSessionId(before, 'a-2', '  session-new  ');
  check('配上了（去空白）', set.list.find((item) => item.id === 'a-2')?.handoffSessionId === 'session-new');
  check('别的档案一个字不动', JSON.stringify(set.list.find((item) => item.id === 'a-1')) === JSON.stringify(before.list[0]));
  check('不改入参（纯函数）', before.list.find((item) => item.id === 'a-2')?.handoffSessionId === undefined);
  const cleared = archive.withHandoffSessionId(set, 'a-2', '   ');
  const clearedRow = cleared.list.find((item) => item.id === 'a-2');
  check('留空 ⇒ 删掉那个字段（不存空串）', clearedRow?.handoffSessionId === undefined && !Object.prototype.hasOwnProperty.call(clearedRow, 'handoffSessionId'));
  check('负控制：没有这个档案 ⇒ 抛（不静默当存上了）', throwsWith(() => archive.withHandoffSessionId(before, 'a-9', 'x'), '没有这个档案'));
  check('读那一格：配了取到、没配 null', archive.handoffSessionIdOfItem({ handoffSessionId: 's-1' }) === 's-1' && archive.handoffSessionIdOfItem({}) === null);
}

console.log('\n⑩ 「她找谁」的候选：从 DSH 会话元数据里挑（按名字，不抄 id）');
{
  const dsh = await import(new URL('product/desktop/dsh-sessions.mjs', ROOT).href);
  const sample = (title, last, blank) => JSON.stringify({
    record: {
      identity: { createdAt: 1000 },
      rows: { title: { val: title }, sessionListMetadata: { val: { lastPromptAt: last, blank } } },
    },
  });
  const one = dsh.parseSessionRecord(sample('teacher', 5000, false));
  check('读出标题与最后说话时刻', one.title === 'teacher' && one.lastPromptAt === 5000 && one.blank === false);
  check('空壳会话标出来（blank）', dsh.parseSessionRecord(sample('', null, true)).blank === true);
  check('形状不认识 ⇒ null（不猜）', dsh.parseSessionRecord('不是 JSON') === null && dsh.parseSessionRecord('{"x":1}') === null);

  // 临时目录放工作区里（`os.tmpdir()` 在本机沙箱下会 EPERM；`_tmp/**` 是本仓既定的临时区）
  const tmp = path.join(process.cwd(), '_tmp', `check-handoff-sessions-${String(process.pid)}`);
  fs.mkdirSync(tmp, { recursive: true });
  try {
    fs.writeFileSync(path.join(tmp, 'session-a.json'), sample('甲', 3000, false));
    fs.writeFileSync(path.join(tmp, 'session-b.json'), sample('乙', 9000, false));
    fs.writeFileSync(path.join(tmp, 'session-c.json'), sample('', null, true));
    fs.writeFileSync(path.join(tmp, 'garbage.json'), 'nope');
    const rows = dsh.readRecentSessions({ dir: tmp, limit: 5 });
    check('按最后说话倒序、跳过空壳与坏文件', rows.length === 2 && rows[0].id === 'session-b' && rows[1].id === 'session-a');
    check('limit 生效', dsh.readRecentSessions({ dir: tmp, limit: 1 }).length === 1);
    check('存在性校验（绑定前挡错 id）', dsh.sessionKnownOf('session-a', tmp) === true && dsh.sessionKnownOf('session-zzz', tmp) === false);
    check('按 id 取标题', dsh.sessionTitleOf('session-a', tmp) === '甲' && dsh.sessionTitleOf('session-zzz', tmp) === '');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

console.log('\n⑪ 三条出话路共用的一格（`core/handoff-line.ts`）：送＋剔＋流式时藏住');
{
  const line = await import(new URL('app/dist/core/handoff-line.js', ROOT).href);
  const sent = [];
  const port = { sessionId: 'session-abc', send: async (sessionId, content) => { sent.push({ sessionId, content }); } };

  const one = await line.deliverHandoffOf(port, '今天有点累。\n〔找人〕把那件事办一下');
  check('送一条、台词里那行被剔掉', sent.length === 1 && one.sent === 1 && one.line === '今天有点累。' && one.gap === null);
  const many = await line.deliverHandoffOf(port, '〔找人〕A\n〔找人〕D:/tmp/b.png');
  check('一轮最多送 1 条（所有者 2026-11-29 定）：只送第一条', many.sent === 1 && sent.at(-1).content.text === 'A' && many.line === '', JSON.stringify(sent.at(-1)?.content ?? {}));
  check('多出来的那行进 gap 说清（不静默丢）', String(many.gap).includes('最多送 1 条') && String(many.gap).includes('没送'));
  const none = await line.deliverHandoffOf(undefined, '〔找人〕A');
  check('负控制：没端口 ⇒ 一个字都不动（不解析）', none.sent === 0 && none.line === '〔找人〕A' && none.gap === null);
  const badBody = await line.deliverHandoffOf(port, '〔找人〕   \n随便一句');
  check('解不出来的行进 gap，台词照旧去行', badBody.sent === 0 && badBody.line === '随便一句' && String(badBody.gap).includes('空的'));
  let attempt = 0;
  const flaky = { sessionId: 's', send: async () => { attempt += 1; throw new Error('门铃拒收（HTTP 401）'); } };
  const failing = await line.deliverHandoffOf(flaky, '〔找人〕A\n〔找人〕B');
  check('送失败 ⇒ 记 gap（不假装送到）', failing.sent === 0 && String(failing.gap).includes('401'));

  const out = [];
  const filter = line.handoffDeltaFilterOf((delta) => { out.push(delta); });
  ['今天', '有点累。\n〔找', '人〕把那件事办一下\n', '好'].forEach((piece) => { filter.push(piece); });
  filter.flush();
  check('流式：标记行一个字都不放出去', out.join('') === '今天有点累。\n好');
  check('流式：被吞掉的行留了原文（读数）', filter.dropped().length === 1 && filter.dropped()[0].includes('把那件事办一下'));

  const plain = [];
  const plainFilter = line.handoffDeltaFilterOf((delta) => { plain.push(delta); });
  ['〔轻', '轻叹了口气〕'].forEach((piece) => { plainFilter.push(piece); });
  plainFilter.flush();
  check('负控制：不是标记行 ⇒ 原样放行（不误杀括号旁白）', plain.join('') === '〔轻轻叹了口气〕');
}

console.log('\n⑫ 群聊第三个角色：等待状态 ＋ 教师那一行');
{
  const pending = await import(new URL('app/dist/adapters/handoff-pending.js', ROOT).href);
  const logWire = await import(new URL('app/dist/adapters/chat-log-wire.js', ROOT).href);
  const file = path.join(process.cwd(), '_tmp', 'check-handoff-pending.json');
  fs.rmSync(file, { force: true });

  check('没在等人 ⇒ 读出来是 null（不是错）', pending.readHandoffPending(file) === null);
  pending.writeHandoffPending({ sessionId: 'session-abc', atEpochSeconds: 1700000000 }, file);
  const read = pending.readHandoffPending(file);
  check('写进去能读回来', read?.sessionId === 'session-abc' && read?.atEpochSeconds === 1700000000);
  pending.clearHandoffPending(file);
  check('清掉之后又不在（回推到达就该清）', pending.readHandoffPending(file) === null);
  fs.writeFileSync(file, '{ 坏 JSON', 'utf8');
  check('负控制：文件坏 ⇒ null（不抛、不瞎猜）', pending.readHandoffPending(file) === null);
  fs.rmSync(file, { force: true });

  // 超时保底（所有者 2026-11-29 定：等满 180 秒 ⇒ 报一次 handoffExpired 并把状态清掉）
  const fresh = { sessionId: 's', atEpochSeconds: 1000 };
  check('没到 180 秒 ⇒ 不算过期', pending.handoffPendingExpiredOf(fresh, 1000 + 179) === false);
  check('满 180 秒 ⇒ 过期', pending.handoffPendingExpiredOf(fresh, 1000 + 180) === true);
  check('负控制：没有 pending ⇒ 永不过期', pending.handoffPendingExpiredOf(null, 999999) === false);

  // 聊天记录：teacher 是第三个角色（不是 user 的别名）
  const logFile = path.join(process.cwd(), '_tmp', 'check-handoff-chatlog.json');
  fs.rmSync(logFile, { force: true });
  logWire.appendChatLines({ at: 1700000000, teacher: '四个日志按日期排好了', her: ['好，那就是全文了。'], file: logFile });
  const lines = logWire.readChatLines({ file: logFile }).lines;
  check('教师那一行记成 teacher（不是 user）', lines[0]?.who === 'teacher' && lines[0]?.text === '四个日志按日期排好了');
  check('她的回话照旧记成 her', lines[1]?.who === 'her');
  check('负控制：坏行（who=别的）会被丢并进 gaps', (() => {
    fs.writeFileSync(logFile, JSON.stringify({ schema: logWire.CHAT_LOG_SCHEMA, lines: [{ at: 1, who: 'robot', text: 'x' }] }), 'utf8');
    const bad = logWire.readChatLines({ file: logFile });
    return bad.lines.length === 0 && bad.gaps.length === 1;
  })());
  fs.rmSync(logFile, { force: true });
}

console.log(`\nRESULT: ${bad === 0 ? 'ALL OK' : `BAD(${String(bad)})`}`);
process.exitCode = bad === 0 ? 0 : 1;


