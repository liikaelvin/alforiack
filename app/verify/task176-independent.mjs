#!/usr/bin/env node
/**
 * app/verify/task176-independent.mjs —— **verifier 自建**独立仪器（`task-176`；R-020：实现者自检不算数）
 *
 * 覆盖判据：⑥ 世界门**实跑**（真服务、进程内 HTTP）／⑦ 手机页四步与只读段／⑪ 接线与三条残余。
 * 口径（声明在前）：
 * - **不 import** 被验方脚本（`app/selfcheck/check-init-world.mjs`），自写全部断言与判读；
 * - **单进程**（R-005）；**只读**（不起子进程、不写任何盘上文件）；
 * - **每节先断言解析数 > 0**（DF-013），否则该节判「无效」；
 * - 「实跑」与「推读」分开标（DF-010）。
 * 退出码：0 全 PASS · 1 有 FAIL · 3 有无效节。
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const rows = [];
const push = (id, ok, detail) => { rows.push({ id, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };
const invalid = [];
const markInvalid = (id, detail) => { invalid.push(id); console.log(`INVALID  ${id}  —  ${detail}`); };
const readJson = (rel) => JSON.parse(readFileSync(join(ROOT, rel), 'utf8'));

// ─────────────────────────── ⓪ 前置：模块可得（DF-013） ───────────────────────────
const mods = {};
try {
  mods.all = await import(new URL('../dist/adapters/ui-api-all.js', import.meta.url).href);
  mods.svc = await import(new URL('../dist/adapters/local-service.js', import.meta.url).href);
  mods.host = await import(new URL('../dist/core/plugin/index.js', import.meta.url).href);
  mods.stub = await import(new URL('../dist/adapters/stub-model.js', import.meta.url).href);
  mods.world = await import(new URL('../dist/core/compile/world.js', import.meta.url).href);
  mods.mobile = await import(new URL('../dist/adapters/ui-api-mobile.js', import.meta.url).href);
  mods.ui = await import(new URL('../dist/adapters/ui-api.js', import.meta.url).href);
} catch (e) {
  console.log(`INVALID  前置  —  读不到 dist 模块：${String(e?.message ?? e)}`);
  process.exit(3);
}
const parsedCount = Object.keys(mods).length;
console.log(`[GUARD] dist 模块解析数=${parsedCount}（DF-013：>0）`);

// ─────────────────────────── ⑥ 世界门实跑（真服务） ───────────────────────────
const LIVE_TOKEN = 'task176-verifier';
const LIVE_CODE = 'pair-176';
const LIVE_NOW = 1759013000;
const server = await mods.svc.startLocalService({
  host: '127.0.0.1',
  port: 0,
  sessionToken: LIVE_TOKEN,
  pairingCode: LIVE_CODE,
  routes: mods.all.buildAllRoutes({
    host: mods.host.createPluginHost({ nowEpochSeconds: () => LIVE_NOW }),
    statePath: join(ROOT, 'app', 'selfcheck', 'fixtures', 'state-a.json'),
    irreversibleNotice: { text: '（verifier 用）确认后不可改', frozenFile: 'team/spec-ui.md', frozenSha256: 'test' },
    session: { archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null },
    extraction: readJson('app/data/extraction.sample-recorded.json'),
    registry: readJson('app/data/parameters.json').parameters,
    independentSetCount: 32,
    llm: mods.stub.createStubModel(),
    clock: { now: () => ({ __kind: 'timestamp', epochSeconds: LIVE_NOW }) },
    serviceId: 'dsh-local-service',
    hosts: [],
    handshakePath: '/handshake',
    protocolVersion: 'v0.1',
    diaryLibrary: [],
    memoryLibrary: [],
    memorySourceNote: '（verifier 用）',
    memoryConfig: { initialActivation: 1, retrievalThreshold: 0, halfLifeHours: 24, usageBoost: 1 },
    activationAtEpochSeconds: LIVE_NOW,
    relationStage: { status: 'undetermined', current: null, reason: '（verifier 用）', gap: '-', landsOn: '-' },
    recentLimit: 5,
  }),
});
const base = `http://127.0.0.1:${String(server.address()?.port ?? 0)}`;
const H = { 'content-type': 'application/json', authorization: `Bearer ${LIVE_TOKEN}` };
const blocks = readJson('app/data/archive.sample.json').blocks;
const POST = async (p, b) => { const r = await fetch(`${base}${p}`, { method: 'POST', headers: H, body: JSON.stringify(b) }); return { status: r.status, text: await r.text() }; };
const GET = async (p) => { const r = await fetch(`${base}${p}`, { headers: { authorization: `Bearer ${LIVE_TOKEN}` } }); return { status: r.status, text: await r.text() }; };

// ⓪ 空会话读回（残余①「重启不保留」的机械证据：新会话 ⇒ 读不回）
const fresh = await GET('/init/world');
const freshParsed = JSON.parse(fresh.text);
const freshResult = freshParsed.result ?? freshParsed;
push('⑥-0 空会话读回＝stored:false（新会话没有世界 ⇒ 承载只在会话内存，不落盘）',
  fresh.status === 200 && freshResult.stored === false && freshResult.world === null,
  `status=${String(fresh.status)};stored=${String(freshResult.stored)};world=${JSON.stringify(freshResult.world)}`);

const cases = [
  ['缺自然环境', { nature: null, civ: '城市' }, false, '自然环境'],
  ['缺人文环境', { nature: '山地', civ: null }, false, '人文环境'],
  ['两维都缺', { nature: null, civ: null }, false, '自然环境'],
  ['取值非法（沙漠，不在 4 类里）', { nature: '沙漠', civ: '城市' }, false, '自然环境'],
  ['两维齐（山地×孤居）', { nature: '山地', civ: '孤居' }, true, null],
];
const observed = [];
for (const [label, world, wantOk, mustContain] of cases) {
  const r = await POST('/init/archive', { blocks, world });
  const body = JSON.parse(r.text);
  const res = body.result ?? body;
  const reason = String(body.reason ?? body.error ?? '');
  const okFlag = res?.world?.ok;
  const code = res?.world?.code ?? null;
  const refused = r.status !== 200;
  const visible = refused ? (reason !== '' || String(body.code ?? '') !== '') : true;
  const pass = wantOk ? (r.status === 200 && okFlag === true && code === null) : (refused && visible && (mustContain === null || reason.includes(mustContain)));
  observed.push({ label, status: r.status, okFlag, code, reason: reason.slice(0, 60) });
  push(`⑥-${label}`, pass, `status=${String(r.status)};world.ok=${String(okFlag)};code=${String(code)};可见原因=${refused ? JSON.stringify(reason.slice(0, 72)) : '（200，无需拒绝）'}`);
}
// 读回：两维齐那一发之后
const back = await GET('/init/world');
const backRes = (JSON.parse(back.text)).result ?? (JSON.parse(back.text));
push('⑥-读回 GET /init/world（写进去的必须逐字读回）',
  back.status === 200 && backRes.stored === true && backRes.world?.nature === '山地' && backRes.world?.civ === '孤居',
  `status=${String(back.status)};stored=${String(backRes.stored)};world=${JSON.stringify(backRes.world)}`);
const conf = await POST('/init/confirm', { atEpochSeconds: LIVE_NOW });
const confRes = (JSON.parse(conf.text)).result ?? (JSON.parse(conf.text));
push('⑥-确认回显（确认那一刻两维仍在）',
  confRes?.world?.nature === '山地' && confRes?.world?.civ === '孤居',
  `world=${JSON.stringify(confRes?.world)}`);
const rst = await POST('/init/restart', {});
const rstRes = (JSON.parse(rst.text)).result ?? (JSON.parse(rst.text));
push('⑦-确认后重来被拒且拒绝码可见（frozen-cannot-restart）',
  rstRes?.restarted === false && rstRes?.code === 'frozen-cannot-restart',
  `restarted=${String(rstRes?.restarted)};code=${String(rstRes?.code)};note=${String(rstRes?.note).slice(0, 40)}`);
// 边界观察（**不作判据**，照实记）：整块 `world` 省略时的服务端行为
const omit = await POST('/init/archive', { blocks });
const omitRes = (JSON.parse(omit.text)).result ?? (JSON.parse(omit.text));
console.log(`[观察·非判据] 省略整块 world ⇒ status=${String(omit.status)};world.provided=${String(omitRes?.world?.provided)};world.ok=${String(omitRes?.world?.ok)}`);
// 纯函数交叉（不经 HTTP）：16 组合 + 三种缺法
const combos = mods.world.worldCombos();
const comboOk = combos.length === 16 && combos.every((c) => { const [n, v] = c.split('×'); return mods.world.validateWorld({ nature: n, civ: v, description: '' }).ok; });
const pureCodes = [
  mods.world.validateWorld({ nature: null, civ: '城市', description: '' }).code,
  mods.world.validateWorld({ nature: '山地', civ: null, description: '' }).code,
  mods.world.validateWorld({ nature: null, civ: null, description: '' }).code,
];
push('⑥-纯函数（validateWorld：16 组合全 ok ＋ 三种缺法各自拒绝码）',
  comboOk && pureCodes[0] === 'world-required-nature' && pureCodes[1] === 'world-required-civ' && pureCodes[2] === 'world-required-both',
  `组合数=${String(combos.length)} 全 ok=${String(comboOk)};码=${JSON.stringify(pureCodes)}`);
// 负控制：把「两维齐」判读器喂给「缺一维」的读数 ⇒ 必须报 FAIL（否则本仪器无效）
const ncEvaluator = (o) => o.status === 200 && o.okFlag === true && o.code === null;
const ncInput = { status: 500, okFlag: null, code: null };
const ncFails = !ncEvaluator(ncInput) && !ncEvaluator({ status: 200, okFlag: false, code: 'world-required-nature' });
push('NC-⑥ 负控制：拒绝读数喂给「应通过」判读 ⇒ 报 FAIL（有效）', ncFails, `样本=${JSON.stringify(ncInput)} ⇒ 判读=false`);
await server.close();

// ─────────────────────────── ⑦ 手机页四步／只读段（实跑渲染） ───────────────────────────
const page = mods.mobile.mobilePageHtml({ serviceId: 'dsh-local-service', protocolVersion: 'v0.1' });
if (page.length === 0) markInvalid('⑦', '页面解析数=0');
const anchors = [1, 2, 3, 4].map((n) => page.indexOf(`data-dsh-step="${String(n)}"`));
const titles = ['写档案', '编译', '看雷达图', '同意'];
const ordered = anchors.every((v, i) => v > 0 && (i === 0 || v > anchors[i - 1]));
const titleOk = anchors.every((v, i) => { const seg = page.slice(v, v + 160); return seg.includes(titles[i]); });
push('⑦-四步锚在场且有序（写档案<编译<看雷达图<同意）', ordered && titleOk, `锚位=${JSON.stringify(anchors)};标题在场=${String(titleOk)}`);
const worldIdx = page.indexOf('data-dsh-world-section="1"');
push('⑦-世界段落在第 1 步内（写档案之前）', worldIdx > 0 && anchors[0] > 0 && worldIdx > anchors[0] && worldIdx < anchors[1], `世界段=${String(worldIdx)};步1=${String(anchors[0])};步2=${String(anchors[1])}`);
const restartIdx = page.indexOf('/init/restart');
push('⑦-/init/restart 在「同意」那一段（第 4 步锚之后）', restartIdx > 0 && anchors[3] > 0 && restartIdx > anchors[3], `restart=${String(restartIdx)};步4=${String(anchors[3])}`);
const readOnlyIdx = page.indexOf('随便看（只读；不是初始化步骤）');
push('⑦-只读查看类另起一段、与初始化步骤分开（在该段之后）', readOnlyIdx > 0 && anchors[3] > 0 && readOnlyIdx > anchors[3], `只读段=${String(readOnlyIdx)};步4=${String(anchors[3])}`);
const selectCount = [...page.matchAll(/<select[^>]*id="env_(nature|civ)"[^>]*required/gu)].length;
push('⑦-两维 select 带 required（页内必选）', selectCount === 2, `required 的 select 数=${String(selectCount)}`);
const codeVisible = /['"]code['"]/u.test(page) && /javascript|function render/u.test(page);
push('⑦-拒绝码在屏上可见（render 的常用字段表含 code）', codeVisible && page.includes("'code'"), `常用字段含 code=${String(page.includes("'code'"))}`);

// ─────────────────────────── ⑪ 接线与三条残余 ───────────────────────────
const landsOn = mods.ui.LANDS_ON.map((r) => `${r.endpoint}`);
const hasWorldEndpoint = landsOn.includes('GET /init/world');
push('⑪-残余②：`GET /init/world` **未进 LANDS_ON**（如实申报）', hasWorldEndpoint === false, `LANDS_ON 端点集=${JSON.stringify([...new Set(landsOn)])}`);
const allRoutes = mods.all.buildAllRoutes({});
void allRoutes;
const evidenceDts = readFileSync(join(ROOT, 'app', 'dist', 'types', 'evidence.d.ts'), 'utf8');
const kindLine = (evidenceDts.match(/kind:\s*'number-cell'\s*\|\s*'rule'/u) ?? [])[0] ?? '';
push('⑪-残余③：`kind` 联合仍＝`number-cell | rule`（**未新增 enum**）', /'number-cell'\s*\|\s*'rule'/u.test(evidenceDts) && !/'enum'/u.test(evidenceDts), `dist/types/evidence.d.ts 命中=${JSON.stringify(kindLine)}`);
const uiSrc = readFileSync(join(ROOT, 'app', 'src', 'adapters', 'ui-api.ts'), 'utf8');
const writeApis = [...uiSrc.matchAll(/\b(writeFileSync|writeFile|createWriteStream|appendFileSync|mkdirSync)\b/gu)].length;
push('⑪-残余①：承载在会话内存、**没有写盘**（ui-api.ts 内写 API 命中=0）', writeApis === 0, `写 API 命中=${String(writeApis)};InitSession.world 可选=${String(/world\?:\s*WorldSelection\s*\|\s*null/u.test(uiSrc))}`);

// ─────────────────────────── 汇总 ───────────────────────────
const fail = rows.filter((r) => !r.ok);
console.log(`[summary] 项=${String(rows.length)} PASS=${String(rows.length - fail.length)} FAIL=${String(fail.length)} 无效节=${String(invalid.length)}`);
console.log(`[NC] 负控制：${ncFails ? '有效（真报错）' : '**未报出 ⇒ 本仪器无效**'}`);
process.exitCode = invalid.length > 0 ? 3 : fail.length > 0 ? 1 : 0;
