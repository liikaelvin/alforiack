#!/usr/bin/env node
/**
 * check-mobile-samples.mjs —— `task-162` 独立复核仪器（verifier 自建）
 * ①两个样例按钮＋当前选中标识＋标注逐字 ②两份样例各 9 区块、名恰 9、内容逐字（对**我的硬编码期望**，不采自陈）
 * ③一键填入实跑：POST /init/archive ⇒ 200（两份各一次）⑤APK 分层 ⑥交叉核对六件同值
 * ⑦负控制：--drop-block=<名字> ⇒ ② FAIL；--change-notice=1 ⇒ ① FAIL
 * 单进程；不 spawn。用法：node check-mobile-samples.mjs [--drop-block=名字] [--change-notice=1]
 */
import { readFileSync, existsSync } from 'node:fs';
import { inflateRawSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import http from 'node:http';

const WS = 'C:/Users/lenovo/Documents/deepseek-harness/default-workspace';
const argv = process.argv.slice(2);
const opt = (k, d) => { const eq = argv.find((a) => a.startsWith(`--${k}=`)); if (eq !== undefined) return eq.slice(k.length + 3); const i = argv.indexOf(`--${k}`); const v = i === -1 ? undefined : argv[i + 1]; return v === undefined || v.startsWith('--') ? d : v; };
const DROP = opt('drop-block', '');
const CHANGE = opt('change-notice', '') === '1';
const out = [];
const push = (id, mark, detail) => out.push({ id, mark, detail });
const sha = (b) => createHash('sha256').update(b).digest('hex');

// ── 我的硬编码期望（照 Lead 冻结原文）──
const NOTICE = '测试样例（团队构造，非文档所载）';
const NAMES = ['名字', '性格', '说话方式', '时间', '地点', '动机', '关系', '边界', '补充'];
const EXP = {
  甲: { 名字: '林晚', 性格: '话少，习惯先听；对熟人会突然说很多。生气时不吵，会沉默很久。', 说话方式: '短句，常用"嗯""行""我想想"；很少用感叹号。', 时间: '三年前搬到这个城市，从那时起一个人住。', 地点: '城南一间朝北的小屋，窗台养一盆不死不活的绿萝。', 动机: '想有个人能记住她随口提过的小事。', 关系: '和你认识不到一个月，是你先开的口。', 边界: '不撒谎；不替别人做决定；被人追问私事会直接走开。', 补充: '晚上十一点后不太回消息，但会看见。' },
  乙: { 名字: '周野', 性格: '自来熟，情绪写在脸上；说错话会当场道歉。', 说话方式: '语速快，爱用问句和口语，偶尔冒一句方言。', 时间: '刚从外地回来，行李还没拆。', 地点: '老城区二楼，楼下是夜市，半夜也吵。', 动机: '想找个能一起吃饭的人，不是一起沉默的人。', 关系: '和你算朋友的朋友，见过两次面。', 边界: '不回"你为什么不理我"这种问题；不接受被规划。', 补充: '手机常静音，想起来才看；但看到会马上回。' },
};

const mod = await import(`file:///${WS}/app/dist/adapters/ui-api-mobile.js`);
const ui = await import(`file:///${WS}/app/dist/adapters/ui-api.js`);
const mb = await import(`file:///${WS}/app/dist/adapters/ui-api-mobile.js`);
const { startLocalService } = await import(`file:///${WS}/app/dist/adapters/local-service.js`);
const stub = new Proxy(function () { return stub; }, { get: () => stub, apply: () => stub, construct: () => stub });
const src = readFileSync(`${WS}/app/src/adapters/ui-api-mobile.ts`, 'utf8');

// 找到样例数组（导出里 value 为长度 2、元素含 blocks 的那个）
let samples = null;
for (const [k, v] of Object.entries(mod)) if (Array.isArray(v) && v.length === 2 && v.every((x) => x && typeof x === 'object' && x.blocks)) { samples = v; break; }
// ── ① 标注逐字 ＋ 两个按钮 ＋ 选中标识 ──
const noticeActual = CHANGE ? '(被改)' : (mod.SAMPLE_NOTICE ?? '');
const btnLabels = samples === null ? [] : samples.map((s) => String(s.label ?? ''));
const c1 = noticeActual === NOTICE && btnLabels.length === 2 && /一键填入/.test(src) && /id="cur"/.test(src) && /当前选中/.test(src);
push('① 两按钮＋选中标识＋标注逐字', c1 ? 'PASS' : 'FAIL', `SAMPLE_NOTICE=${JSON.stringify(noticeActual)}（期望 ${JSON.stringify(NOTICE)}）｜按钮标签（解析数=${String(btnLabels.length)}）=${JSON.stringify(btnLabels)}｜含"一键填入"=${/一键填入/.test(src)}／含 id="cur"＋"当前选中"=${/id="cur"/.test(src) && /当前选中/.test(src)}${CHANGE ? '（NC：改标注）' : ''}`);

// ── ② 两份样例逐字 ──
if (samples === null) push('② 样例', '无效', '未从实现导出中找到样例数组（解析数=0）');
else {
  const rows = []; let bad = 0;
  samples.forEach((s, i) => {
    const key = i === 0 ? '甲' : '乙';
    let blocks = s.blocks ?? {};
    if (DROP !== '') { blocks = { ...blocks }; delete blocks[DROP]; }
    const ks = Object.keys(blocks);
    const nameOk = ks.length === 9 && NAMES.every((n) => ks.includes(n));
    const diffs = NAMES.filter((n) => blocks[n] !== EXP[key][n]).map((n) => `${key}.${n}`);
    if (!nameOk || diffs.length > 0) bad += 1;
    rows.push(`${key}(${String(s.name ?? '')})：区块数=${String(ks.length)}／名齐=${String(nameOk)}／逐字不符=${JSON.stringify(diffs)}`);
  });
  push('② 两份样例各 9 区块、名恰 9、内容逐字一致', bad === 0 && samples.length === 2 ? 'PASS' : 'FAIL', `解析数=2｜${rows.join('｜')}${DROP ? `（NC：删区块 ${DROP}）` : ''}`);
}

// ── ③ 一键填入实跑（POST /init/archive ⇒ 200，两份各一次）──
let svc = null;
try {
  svc = await startLocalService({ host: '127.0.0.1', port: 0, sessionToken: 'tok-162', pairingCode: 'p', routes: [...ui.buildUiRoutes(stub), ...ui.buildWriteRoutes(stub), ...mb.buildMobileRoutes(stub)] });
  const port = svc.address().port;
  const post = (p, obj) => new Promise((res) => { const body = JSON.stringify(obj); const rq = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: { authorization: 'Bearer tok-162', 'content-type': 'application/json' } }, (rs) => { rs.resume(); rs.on('end', () => res(rs.statusCode)); }); rq.on('error', () => res(0)); rq.write(body); rq.end(); });
  const st = [];
  for (const s of (samples ?? [])) st.push(await post('/init/archive', { blocks: s.blocks }));
  push('③ 一键填入实跑：POST /init/archive ⇒ 200（两份）', st.length === 2 && st.every((x) => x === 200) ? 'PASS' : 'FAIL', `口径＝用**样例自身的 blocks** 真发 POST；解析数=${String(st.length)}；状态码=${JSON.stringify(st)}`);
} catch (e) { push('③ 运行', '无效', `异常：${String(e?.message ?? e)}`); } finally { if (svc !== null) await svc.close(); }

// ── ⑤ APK 分层 ──
const APK = `${WS}/phone/out/rolesim-v0-debug.apk`;
const b = readFileSync(APK);
const eocd = b.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
const n = b.readUInt16LE(eocd + 10); let q = b.readUInt32LE(eocd + 16); const es = [];
for (let i = 0; i < n; i += 1) { const m2 = b.readUInt16LE(q + 10); const cs = b.readUInt32LE(q + 20); const nl = b.readUInt16LE(q + 28); const lo = b.readUInt32LE(q + 42); es.push({ name: b.slice(q + 46, q + 46 + nl).toString('utf8'), method: m2, cs, lo }); q += 46 + nl + b.readUInt16LE(q + 30) + b.readUInt16LE(q + 32); }
const pay = es.filter((x) => !x.name.startsWith('META-INF/'));
const ex = (t) => { const nl = b.readUInt16LE(t.lo + 26); const xl = b.readUInt16LE(t.lo + 28); const s = t.lo + 30 + nl + xl; const raw = b.slice(s, s + t.cs); return t.method === 8 ? inflateRawSync(raw) : raw; };
const em = [];
for (const rel of ['client.js', 'transport-fetch.js']) { const t = es.find((x) => x.name === `assets/www/${rel}`); const d = `${WS}/app/dist/clients/mobile/${rel}`; const a = t && sha(ex(t)); const dk = existsSync(d) ? sha(readFileSync(d)) : '(缺)'; em.push(`${rel}:${a === dk ? '✓' : '✗'}`); }
push('⑤ APK 载荷恰 6／无 .bak／无反斜杠／内嵌一致／总 9', pay.length === 6 && es.length === 9 && !es.some((x) => x.name.endsWith('.bak')) && !es.some((x) => x.name.includes('\\')) && em.every((x) => x.endsWith('✓')) ? 'PASS' : 'FAIL', `总=${String(es.length)}／载荷=${String(pay.length)}（解析数）／.bak=${String(es.filter((x) => x.name.endsWith('.bak')).length)}／反斜杠=${String(es.filter((x) => x.name.includes('\\')).length)}｜${em.join('｜')}`);

// ── ⑥ 交叉核对六件 ──
const CROSS = { 'ui-api-all.ts': 'd3862ce2c61da484e', 'ui-api.ts': 'd19de15ac58e368b1', 'cli/ui-shell.ts': 'b1725a43c295d5fb1', 'cli/mobile-client-smoke.ts': 'b9eba23f6787153f7', 'cli/stage107.ts': 'db89ea045b3637a47', '../selfcheck/check-service-composition.mjs': 'f6a3093f700a21385' };
const cr = [];
for (const [rel, exp] of Object.entries(CROSS)) { const p = rel.startsWith('../') ? `${WS}/app/selfcheck/check-service-composition.mjs` : `${WS}/app/src/adapters/${rel.startsWith('cli/') ? '' : ''}${rel}`; const path = rel.startsWith('../') ? p : `${WS}/app/src/${rel.startsWith('cli/') ? rel : `adapters/${rel}`}`; const h = existsSync(path) ? sha(readFileSync(path)) : '(缺)'; cr.push(`${rel}:${h.startsWith(exp) ? '同值' : `**异值(${h.slice(0, 17)})**`}`); }
push('⑥ 交叉核对 task-161 六件未污染', cr.every((x) => x.includes('同值')) ? 'PASS' : 'FAIL', cr.join('｜'));

for (const r of out) console.log(`${r.mark}  ${r.id}  —  ${r.detail}`);
const fails = out.filter((r) => r.mark === 'FAIL').length; const inval = out.filter((r) => r.mark === '无效').length;
console.log(`[summary] 项=${String(out.length)} PASS=${String(out.filter((r) => r.mark === 'PASS').length)} FAIL=${String(fails)} 无效=${String(inval)}`);
process.exit(inval > 0 ? 3 : fails > 0 ? 1 : 0);
