#!/usr/bin/env node
/**
 * app/scripts/h126-scene-internal-check.mjs —— 〔H126·si〕「分情景收进心云（scopes 不再强制）」实现方自验仪器
 *
 * 跑法（先 tsc 出 `app/dist`；cwd＝工作区根）：
 *   <node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 *   <node> app/scripts/h126-scene-internal-check.mjs   # 末行 H126 SCENE INTERNAL CHECK PASS，exit 0
 *
 * 检查项（对应派单判据①②③＋纪律；**负控制必须真红**，否则仪器失真）：
 *   J1 判据①：不传 scopes 的 ingestSentence 成功；结果过 assertStore；标记／读数齐全（marksRole=inferred-breaks）。
 *   J2 判据②：五条夹具（同日同活动同天光，间隔 300/300/2460/跨日）：
 *      #1 开云；#2 #3 并入**同一朵**云（sceneId 逐字相同）；#4 间隔 41 分钟 ⇒ 新云；#5 跨日（**内部现算**，
 *      入参 dayBoundariesCrossed 传 0 以证明不靠入参）⇒ 新云。逐条打印 sceneId／rule／间隔秒读数。
 *   J2n 负控制：间隔 2399／2400 ⇒ 同云，2401 ⇒ 新云（阈值非恒断／恒不断）；词表换类 ⇒ 活动读数跟着变；
 *      跨日夹具改同一天 ⇒ 不因跨日断；〔H128·翻转〕活动变化（工作→吃饭，间隔 300）与天光变化
 *      （16:59→17:01，以及同文本 10:58→11:00 UTC＝本地 18:58→19:00）都 ⇒ **同云**（活动/天光降为读数：
 *      activityChanged／daypartChanged 照回传，不再断开）。
 *   J2s 既有判据保留：入参跨日／在线翻转／她睡过，在不传 scopes 的路径上仍各自断开（一条不删）。
 *   R1 旧路径回归：传了 scopes ⇒ sceneScope=null、marksRole=reading-only；41 分钟间隔与内部跨日**都不断**
 *      （旧调用方行为逐字照旧）；入参 dayBoundariesCrossed>0 仍断。
 *   R2 梦境读数（PLAN §6-Q1）：梦句（scopes=[]、同刻、首句 sleptSince）恰一朵云，scenes 0→1。
 *   J3 判据③：产品态旧库读回不抛；对**副本**末条再入库（不传 scopes）后旧 4 details／14 意群／旧云
 *      逐字不变（sha256 对账），新条正常挂接；产品态文件 sha256 前后相同（app/runtime 只读）。
 *   S  结构断言：scene-scope.ts 无 node:／时钟／随机／网络；常量集中一处（SCENE_GAP_SECONDS=40*60 ＋
 *      ACTIVITY_KEYWORDS）且带「团队构造·保底·待所有者裁」；ingest.ts 的 scopes 仍是**可选**（未删）。
 *   NEG 坏输入负控制：缺 text ⇒ 抛；空 text 推导 ⇒ 抛。
 *   X2〔H128〕wireTurnEnd／wireTurnEndWithReply 不传 scopes 不抛（内部推导生效、写盘成功）；
 *      负控制：scopes 传字符串／[1] ⇒ 照旧抛并点名。
 *
 * 夹具时刻（epoch 秒，UTC+8；已用 dist 的 daypart 预验落段）：本地日 20759 的 15:00＝1793602800（下午）。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const dist = (file) => pathToFileURL(path.join(ROOT, 'app', 'dist', file)).href;

for (const file of ['core/subconscious/ingest.js', 'core/subconscious/scene-scope.js',
  'core/subconscious/model.js', 'core/subconscious/state-file.js', 'core/subconscious/turn-write.js',
  'core/memory/growth.js', 'core/shared/daypart.js']) {
  if (!fs.existsSync(path.join(ROOT, 'app', 'dist', file))) {
    console.error(`缺产物 app/dist/${file}\n先跑：<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`);
    process.exit(1);
  }
}

const ingest = await import(dist('core/subconscious/ingest.js'));
const sceneScope = await import(dist('core/subconscious/scene-scope.js'));
const model = await import(dist('core/subconscious/model.js'));
const stateFile = await import(dist('core/subconscious/state-file.js'));
const turnWrite = await import(dist('core/subconscious/turn-write.js'));
const growth = await import(dist('core/memory/growth.js'));
const daypart = await import(dist('core/shared/daypart.js'));

const problems = [];
let checks = 0;
function check(name, ok, detail) {
  checks += 1;
  if (ok) { console.log(`PASS ${name}`); return; }
  problems.push(`${name} :: ${detail}`);
  console.log(`FAIL ${name} :: ${detail}`);
}
function thrown(fn) {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
}
const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const fp = (value) => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/* ───────── 夹具时刻（epoch 秒；墙钟已预验：全部「下午」，除注明外同一天） ───────── */
const DAY = 20759 * 86400; // 本地日 20759（UTC+8）
const T1 = DAY + 25200; // 15:00（下午）
const T2 = T1 + 300;
const T3 = T2 + 300;
const T4 = T3 + 2460; // 15:51（下午）：与 T3 间隔 41 分钟
const T5 = T1 + 86400; // 次日 15:00（下午）：跨日但同天光
const S1 = DAY + 21900; // 14:05（下午）：间隔边界序列起点
const D1 = DAY + 32340; // 16:59（下午）
const D2 = D1 + 120; // 17:01（傍晚）：同日跨段
const OLD_LAST_T = 1793520068; // 产品态旧库末条 t（16:01，下午；本地日 20758）
const PROBE_T = T1; // 旧库探测：次日 15:00 ⇒ 内部现算跨日
const WORK_TEXTS = ['我在改工作里的一段代码。', '这段代码还是今天的工作。', '工作笔记又记了一笔。', '把今天的工作收个尾。', '今天的工作到此为止。'];
const BASE = { speaker: '用户', onlineResumed: false, dayBoundariesCrossed: 0 };

console.log(`READ 夹具天光 daypart(T1)=${daypart.daypartOf(T1)} daypart(T4)=${daypart.daypartOf(T4)} daypart(T5)=${daypart.daypartOf(T5)} daypart(D2)=${daypart.daypartOf(D2)}`);

/* ───────── J1 判据①：不传 scopes 也能写入 ───────── */
let j1 = null;
const j1Error = thrown(() => {
  j1 = ingest.ingestSentence(model.createStore(), { sentenceId: 'h126-j1', text: WORK_TEXTS[0], t: T1, ...BASE });
});
check('J1 不传 scopes 写入不抛', j1Error === null, `抛了：${j1Error}`);
const j1Assert = thrown(() => model.assertStore(j1 === null ? null : j1.store));
check('J1 结果过 assertStore', j1 !== null && j1Assert === null, `assertStore 抛了：${j1Assert}`);
check('J1 sceneCreated=true 且 rule=no-previous', j1 !== null && j1.sceneCreated === true
  && j1.decision.rule === 'new-scene:no-previous' && j1.sceneId === 'scene:open:h126-j1',
  `rule=${j1 === null ? 'n/a' : j1.decision.rule} sceneId=${j1 === null ? 'n/a' : j1.sceneId}`);
check('J1 内部推读数齐全（天光/活动/标记）', j1 !== null && j1.decision.sceneScope !== null
  && j1.decision.sceneScope.daypart === '下午' && j1.decision.sceneScope.activity === '工作'
  && same(j1.decision.sceneScope.marks, ['活动=工作', '天光=下午']),
  `sceneScope=${j1 === null ? 'n/a' : JSON.stringify(j1.decision.sceneScope)}`);
check('J1 标记进既有通道（scene.marks＝意群.scopes＝推导标记）', j1 !== null
  && same(j1.scene.marks, ['活动=工作', '天光=下午'])
  && j1.senseGroups.every((group) => same(group.scopes, ['活动=工作', '天光=下午'])),
  `scene.marks=${j1 === null ? 'n/a' : JSON.stringify(j1.scene.marks)}`);
check('J1 marksRole=inferred-breaks（不静默）', j1 !== null && j1.decision.marksRole === 'inferred-breaks',
  `marksRole=${j1 === null ? 'n/a' : j1.decision.marksRole}`);
console.log(`READ J1 sceneId=${j1 === null ? 'n/a' : j1.sceneId} marks=${j1 === null ? 'n/a' : JSON.stringify(j1.scene.marks)} gap=${j1 === null ? 'n/a' : j1.decision.sceneScope.gapSeconds}`);

/* ───────── J2 判据②：五条夹具 ───────── */
let store = model.createStore();
const rs = [];
const rows = [
  ['h126-f1', WORK_TEXTS[0], T1],
  ['h126-f2', WORK_TEXTS[1], T2],
  ['h126-f3', WORK_TEXTS[2], T3],
  ['h126-f4', WORK_TEXTS[3], T4],
  ['h126-f5', WORK_TEXTS[4], T5],
];
for (const [id, text, t] of rows) {
  const result = ingest.ingestSentence(store, { sentenceId: id, text, t, ...BASE });
  rs.push(result);
  store = result.store;
  const scope = result.decision.sceneScope;
  console.log(`READ J2 #${String(rows.findIndex((row) => row[0] === id) + 1)} sceneId=${result.sceneId} rule=${result.decision.rule} gap=${scope === null ? 'n/a' : scope.gapSeconds} daypart=${scope === null ? 'n/a' : scope.daypart} activity=${scope === null ? 'n/a' : scope.activity}`);
}
check('J2 #1 开云', rs[0].sceneCreated === true && rs[0].decision.rule === 'new-scene:no-previous', `rule=${rs[0].decision.rule}`);
check('J2 #2 并入同云（sceneId 与 #1 逐字相同）', rs[1].sceneCreated === false && rs[1].sceneId === rs[0].sceneId
  && rs[1].decision.rule === 'join-scene' && rs[1].decision.sceneScope.gapSeconds === 300,
  `sceneId=${rs[1].sceneId} rule=${rs[1].decision.rule}`);
check('J2 #3 并入同云（间隔 5 分钟）', rs[2].sceneCreated === false && rs[2].sceneId === rs[0].sceneId
  && rs[2].decision.sceneScope.gapSeconds === 300, `sceneId=${rs[2].sceneId}`);
check('J2 #2/#3 不因跨日断（crossDay=false 读数）', rs[1].decision.sceneScope.crossDay === false
  && rs[2].decision.sceneScope.crossDay === false, '同日夹具却判跨日');
check('J2 #4 间隔 41 分钟 ⇒ 新云（rule=gap）', rs[3].sceneCreated === true && rs[3].decision.rule === 'new-scene:gap'
  && rs[3].sceneId === 'scene:gap:h126-f4' && rs[3].decision.sceneScope.gapSeconds === 2460
  && rs[3].decision.sceneScope.gapOverLimit === true && rs[3].decision.sceneScope.crossDay === false,
  `rule=${rs[3].decision.rule} gap=${rs[3].decision.sceneScope.gapSeconds}`);
check('J2 #5 跨日 ⇒ 新云（内部现算；入参传 0）', rs[4].sceneCreated === true && rs[4].decision.rule === 'new-scene:cross-day'
  && rs[4].sceneId === 'scene:cross-day:h126-f5' && rs[4].decision.sceneScope.crossDay === true
  && rs[4].decision.dayBoundariesCrossed === 0,
  `rule=${rs[4].decision.rule} crossDay=${rs[4].decision.sceneScope.crossDay} 入参=${rs[4].decision.dayBoundariesCrossed}`);
check('J2 五条同活动同天光（判据②夹具合法，D4）', rs.every((r) => r.decision.sceneScope.activity === '工作'
  && r.decision.sceneScope.daypart === '下午'),
  `activities=${JSON.stringify(rs.map((r) => r.decision.sceneScope.activity))}`);
check('J2 库里恰 3 朵云（#1/#4/#5）', store.scenes.length === 3, `scenes=${store.scenes.length}`);
check('J2 #1 的云含 #1–#3 三条', same(store.scenes[0].detailIds, ['h126-f1', 'h126-f2', 'h126-f3']),
  `detailIds=${JSON.stringify(store.scenes[0].detailIds)}`);

/* ───────── J2n-1 负控制：间隔边界 2399／2400／2401 ───────── */
let gStore = model.createStore();
const gaps = [];
for (const [id, t] of [['h126-g1', S1], ['h126-g2', S1 + 2399], ['h126-g3', S1 + 2399 + 2400], ['h126-g4', S1 + 2399 + 2400 + 2401]]) {
  const result = ingest.ingestSentence(gStore, { sentenceId: id, text: WORK_TEXTS[0], t, ...BASE });
  gaps.push(result);
  gStore = result.store;
}
check('J2n 2399 秒 ⇒ 同云（阈值非恒断）', gaps[1].sceneCreated === false && gaps[1].sceneId === gaps[0].sceneId,
  `rule=${gaps[1].decision.rule} gap=${gaps[1].decision.sceneScope.gapSeconds}`);
check('J2n 2400 秒整 ⇒ 同云（严格大于，Q3）', gaps[2].sceneCreated === false && gaps[2].sceneId === gaps[0].sceneId
  && gaps[2].decision.sceneScope.gapSeconds === 2400 && gaps[2].decision.sceneScope.gapOverLimit === false,
  `rule=${gaps[2].decision.rule} gap=${gaps[2].decision.sceneScope.gapSeconds}`);
check('J2n 2401 秒 ⇒ 新云（阈值非恒不断）', gaps[3].sceneCreated === true && gaps[3].decision.rule === 'new-scene:gap'
  && gaps[3].decision.sceneScope.gapSeconds === 2401, `rule=${gaps[3].decision.rule} gap=${gaps[3].decision.sceneScope.gapSeconds}`);
console.log(`READ J2n gap 序列 ${JSON.stringify(gaps.map((g) => [g.decision.sceneScope.gapSeconds, g.decision.rule]))}`);

/* ───────── J2n-2 负控制：词表换类 ⇒ 活动读数跟着变；〔H128·翻转〕活动变化 ⇒ 同云（降为读数） ───────── */
const activityCases = [
  ['我们吃饭吧。', '吃饭'],
  ['我出门买菜。', '出门'],
  ['我想休息一会儿。', '休息'],
  ['准备睡前洗漱。', '睡前'],
  ['今天没什么特别的事。', '其他'],
];
for (const [text, want] of activityCases) {
  const reading = sceneScope.inferSceneScope(text, T1, null);
  check(`J2n 词表 ${JSON.stringify(text)} ⇒ 活动=${want}`, reading.activity === want,
    `activity=${reading.activity}`);
}
let aStore = model.createStore();
const a1 = ingest.ingestSentence(aStore, { sentenceId: 'h126-a1', text: '我在处理工作的邮件。', t: T1, ...BASE });
const a2 = ingest.ingestSentence(a1.store, { sentenceId: 'h126-a2', text: '我们去吃饭吧。', t: T1 + 300, ...BASE });
check('J2n 活动变化（工作→吃饭，同天光同日，间隔 300 秒）⇒ 同云（rule=join-scene；H128 活动/天光降为读数）',
  a2.sceneCreated === false && a2.sceneId === a1.sceneId && a2.decision.rule === 'join-scene'
  && a2.decision.sceneScope.activityChanged === true && a2.decision.sceneScope.daypartChanged === false,
  `rule=${a2.decision.rule} activityChanged=${a2.decision.sceneScope.activityChanged}`);

/* ───────── J2n-3 负控制：〔H128·翻转〕同日跨段（16:59→17:01 与同文本 10:58→11:00 UTC）⇒ 同云 ───────── */
let dStore = model.createStore();
const d1 = ingest.ingestSentence(dStore, { sentenceId: 'h126-d1', text: WORK_TEXTS[0], t: D1, ...BASE });
const d2 = ingest.ingestSentence(d1.store, { sentenceId: 'h126-d2', text: WORK_TEXTS[1], t: D2, ...BASE });
check('J2n 天光变化（下午→傍晚，同日活动，间隔 120 秒）⇒ 同云（rule=join-scene；H128 活动/天光降为读数）',
  d2.sceneCreated === false && d2.sceneId === d1.sceneId && d2.decision.rule === 'join-scene'
  && d2.decision.sceneScope.daypartChanged === true && d2.decision.sceneScope.activityChanged === false
  && d2.decision.sceneScope.crossDay === false,
  `rule=${d2.decision.rule} daypartChanged=${d2.decision.sceneScope.daypartChanged}`);
console.log(`READ J2n 天光 ${d1.decision.sceneScope.daypart}→${d2.decision.sceneScope.daypart} gap=${d2.decision.sceneScope.gapSeconds} rule=${d2.decision.rule}`);
// 〔H128〕判据①原样夹具：**同文本**隔 120 秒跨天光（10:58→11:00 UTC＝本地 18:58 傍晚→19:00 夜晚）⇒ 同云＋读数照给。
const E1 = DAY + 39480; // 10:58 UTC＝本地 18:58（傍晚）
const E2 = E1 + 120; // 11:00 UTC＝本地 19:00（夜晚）：同日跨段，同文本
let eStore = model.createStore();
const e1 = ingest.ingestSentence(eStore, { sentenceId: 'h126-e1', text: '我在写代码。', t: E1, ...BASE });
const e2 = ingest.ingestSentence(e1.store, { sentenceId: 'h126-e2', text: '我在写代码。', t: E2, ...BASE });
check('J2n 同文本 120 秒跨天光（10:58→11:00 UTC，傍晚→夜晚）⇒ 同云（rule=join-scene）且读数照给',
  e2.sceneCreated === false && e2.sceneId === e1.sceneId && e2.decision.rule === 'join-scene'
  && e2.decision.sceneScope.daypartChanged === true && e2.decision.sceneScope.activityChanged === false
  && e2.decision.sceneScope.gapSeconds === 120,
  `rule=${e2.decision.rule} daypartChanged=${e2.decision.sceneScope.daypartChanged} gap=${e2.decision.sceneScope.gapSeconds}`);
console.log(`READ J2n 同文本跨天光 ${daypart.daypartOf(E1)}→${daypart.daypartOf(E2)} gap=${e2.decision.sceneScope.gapSeconds} rule=${e2.decision.rule}`);

/* ───────── J2s 既有判据保留（不传 scopes 的路径上） ───────── */
let xStore = model.createStore();
const x1 = ingest.ingestSentence(xStore, { sentenceId: 'h126-x1', text: WORK_TEXTS[0], t: T1, ...BASE });
const x2 = ingest.ingestSentence(x1.store, { sentenceId: 'h126-x2', text: WORK_TEXTS[1], t: T1 + 300, ...BASE, dayBoundariesCrossed: 1 });
check('J2s 入参跨日仍断（rule=cross-day，读数与内部来源分别点名）', x2.sceneCreated === true
  && x2.decision.rule === 'new-scene:cross-day' && x2.sceneId === 'scene:cross-day:h126-x2'
  && x2.decision.sceneScope.crossDay === false && x2.decision.dayBoundariesCrossed === 1,
  `rule=${x2.decision.rule} 内部crossDay=${x2.decision.sceneScope.crossDay} 入参=${x2.decision.dayBoundariesCrossed}`);
const x3 = ingest.ingestSentence(x2.store, { sentenceId: 'h126-x3', text: WORK_TEXTS[2], t: T1 + 600, ...BASE, onlineResumed: true });
check('J2s 在线翻转仍断（rule=online-resumed）', x3.sceneCreated === true
  && x3.decision.rule === 'new-scene:online-resumed' && x3.sceneId === 'scene:online-resumed:h126-x3',
  `rule=${x3.decision.rule}`);
const x4 = ingest.ingestSentence(x3.store, { sentenceId: 'h126-x4', text: WORK_TEXTS[3], t: T1 + 900, ...BASE, sleptSince: true });
check('J2s 她睡过仍断（rule=slept，梦境云）', x4.sceneCreated === true
  && x4.decision.rule === 'new-scene:slept' && x4.sceneId === 'scene:slept:h126-x4',
  `rule=${x4.decision.rule}`);

/* ───────── R1 旧路径回归：传了 scopes ⇒ 逐字照旧 ───────── */
const GIVEN = ['地点=山地', '聚落=孤居'];
let pStore = model.createStore();
const p1 = ingest.ingestSentence(pStore, { sentenceId: 'h126-p1', text: WORK_TEXTS[0], t: T1, ...BASE, scopes: GIVEN });
const p2 = ingest.ingestSentence(p1.store, { sentenceId: 'h126-p2', text: WORK_TEXTS[1], t: T1 + 3600, ...BASE, scopes: GIVEN });
const p3 = ingest.ingestSentence(p2.store, { sentenceId: 'h126-p3', text: WORK_TEXTS[2], t: T1 + 86400, ...BASE, scopes: GIVEN });
const p4 = ingest.ingestSentence(p3.store, { sentenceId: 'h126-p4', text: WORK_TEXTS[3], t: T1 + 86400 + 300, ...BASE, scopes: GIVEN, dayBoundariesCrossed: 1 });
check('R1 传 scopes ⇒ sceneScope=null（不静默也不瞎填）', p1.decision.sceneScope === null
  && p2.decision.sceneScope === null && p3.decision.sceneScope === null, 'sceneScope 应为 null');
check('R1 间隔 3600 秒（>40 分钟）不断（旧判据无间隔）', p2.sceneCreated === false
  && p2.decision.rule === 'join-scene' && p2.sceneId === p1.sceneId, `rule=${p2.decision.rule}`);
check('R1 次日同时刻不断（内部跨日不作用于旧路径）', p3.sceneCreated === false
  && p3.decision.rule === 'join-scene' && p3.sceneId === p1.sceneId, `rule=${p3.decision.rule}`);
check('R1 入参跨日在旧路径仍断', p4.sceneCreated === true && p4.decision.rule === 'new-scene:cross-day',
  `rule=${p4.decision.rule}`);
check('R1 marksRole=reading-only（H31 语义照旧）', p1.decision.marksRole === 'reading-only'
  && p4.decision.marksRole === 'reading-only', `marksRole=${p1.decision.marksRole}`);
check('R1 给的标记照旧进云（marks＝并集）', same(p1.scene.marks, GIVEN)
  && same(p3.scene.marks, GIVEN), `marks=${JSON.stringify(p3.scene.marks)}`);
console.log(`READ R1 旧路径 sceneId=${p1.sceneId} p2.rule=${p2.decision.rule} p3.rule=${p3.decision.rule} p4.rule=${p4.decision.rule}`);

/* ───────── R2 梦境读数（PLAN §6-Q1：梦句恰一朵云） ───────── */
// 先播一条现实句（产品梦境路径总有前置现实句；空库起梦首句会命中「无上一条」先于 sleptSince，与判据序一致）。
const DREAM_T = T1;
const dreamTexts = ['梦里我在山上工作。', '梦里我们在吃饭。', '梦里天黑了。']; // 故意三个不同活动词
let dreamStore = model.createStore();
const dreamSeed = ingest.ingestSentence(dreamStore, {
  sentenceId: '用户@dream-seed', text: '白天我们聊了很多。', t: DREAM_T - 300,
  speaker: '用户', scopes: ['地点=山地'], onlineResumed: false, dayBoundariesCrossed: 0,
});
dreamStore = dreamSeed.store;
const dreamBefore = dreamStore.scenes.length;
const dreamResults = dreamTexts.map((text, index) => {
  const result = ingest.ingestSentence(dreamStore, {
    sentenceId: `梦@${String(DREAM_T)}#${String(index + 1)}`,
    text,
    t: DREAM_T,
    speaker: '梦',
    scopes: [],
    onlineResumed: false,
    dayBoundariesCrossed: 0,
    sleptSince: index === 0,
    sceneIdPrefix: 'dream',
  });
  dreamStore = result.store;
  return result;
});
check('R2 梦恰一朵云（梦句净增 1，三句同 sceneId）', dreamStore.scenes.length - dreamBefore === 1
  && dreamResults.every((r) => r.sceneId === dreamResults[0].sceneId),
  `scenes=${dreamStore.scenes.length} ids=${JSON.stringify(dreamResults.map((r) => r.sceneId))}`);
check('R2 首句 sleptSince 开云、后两句并入', dreamResults[0].decision.rule === 'new-scene:slept'
  && dreamResults[0].sceneId === `dream:slept:梦@${String(DREAM_T)}#1`
  && dreamResults[1].sceneCreated === false && dreamResults[2].sceneCreated === false,
  `rules=${JSON.stringify(dreamResults.map((r) => r.decision.rule))}`);
check('R2 梦句走旧路径（scopes=[] 已给 ⇒ sceneScope=null，活动词不同也不分家）',
  dreamResults.every((r) => r.decision.sceneScope === null), '梦句不应触发内部推导');
console.log(`READ R2 dream scenesBefore=${String(dreamBefore)} scenesAfter=${String(dreamStore.scenes.length)} sceneId=${dreamResults[0].sceneId} gap恒=0（同刻）`);

/* ───────── J3 判据③：旧库（含 scopes）读取不变 ───────── */
/* 〔TASK-MODEL-REASONING·T2〕**受控临时夹具**：不再读 `app/runtime`（那是运行态，会随她聊天长大）。
   每次从零构造：空库 → 用同一 `ingest` 造两句"旧库"（时刻固定）→ 写成 JSON → 再读回当夹具。
   干净环境也 PASS；「旧条目 sha 不变＋只追加」断言照旧。 */
const TMPDIR = path.join(ROOT, '_tmp', 'h126');
fs.rmSync(TMPDIR, { recursive: true, force: true });
fs.mkdirSync(TMPDIR, { recursive: true });
const FIXTURE = path.join(TMPDIR, 'state.json');
const SEED_ROWS = [
  ['h126-old-1', '上午我们把昨天的活收尾了。', OLD_LAST_T - 3600],
  ['h126-old-2', '下午再对一遍就把表交了。', OLD_LAST_T],
];
const seedError = thrown(() => {
  let seedState = stateFile.emptyState();
  for (const [sentenceId, text, t] of SEED_ROWS) {
    const out = ingest.ingestSentence(seedState.store, { sentenceId, text, t, speaker: '用户', onlineResumed: false, dayBoundariesCrossed: 0 });
    seedState = stateFile.makeSubconsciousState({ ...seedState, store: out.store });
  }
  fs.writeFileSync(FIXTURE, stateFile.subconsciousStateText(seedState), 'utf8');
});
check('J3 受控夹具从零构造成功（不读 app/runtime）', seedError === null, `抛了：${seedError}`);
const fixtureShaBefore = sha256(FIXTURE);
let fixture = null;
const fixtureError = thrown(() => { fixture = stateFile.readSubconsciousState(FIXTURE); });
check('J3 受控夹具读回不抛', fixtureError === null && fixture !== null, `抛了：${fixtureError}`);
/* 〔TASK-CHECKER-HYGIENE〕**稳定期望**：不再钉死 `details=4／senseGroups=14`（那是某一份运行态的快照，
   运行态一长大就恒红）。改成"以夹具自身为基准"：条数、首云 id 都记录现值，再断言 ingest 不改旧条目、只追加。 */
const detailsBefore = fixture.store.details.length;
const groupsBefore = fixture.store.senseGroups.length;
const scenesBefore = fixture.store.scenes.length;
const scene0IdBefore = fixture.store.scenes[0] === undefined ? null : fixture.store.scenes[0].id;
check('J3 夹具是可用的旧库（details≥1／senseGroups≥1／scenes≥1）', detailsBefore >= 1 && groupsBefore >= 1 && scenesBefore >= 1,
  `details=${String(detailsBefore)} groups=${String(groupsBefore)} scenes=${String(scenesBefore)}`);
const before = {
  details: fp(fixture.store.details),
  groups: fp(fixture.store.senseGroups),
  scenes: fp(fixture.store.scenes),
  scene0: fp(fixture.store.scenes[0]),
  points: fp(fixture.store.points),
};
let probe = null;
const probeError = thrown(() => {
  probe = ingest.ingestSentence(fixture.store, {
    sentenceId: 'h126-old-probe',
    text: '我们把今天的工作收个尾。',
    t: PROBE_T,
    speaker: '用户',
    onlineResumed: false,
    dayBoundariesCrossed: 0,
  });
});
check('J3 对旧库末条再入库（不传 scopes）不抛', probeError === null, `抛了：${probeError}`);
check('J3 旧 details 逐字不变（sha256 对账）', probe !== null
  && fp(probe.store.details.slice(0, detailsBefore)) === before.details,
  `before=${before.details} after=${probe === null ? 'n/a' : fp(probe.store.details.slice(0, detailsBefore))}`);
check('J3 旧 senseGroups 逐字不变', probe !== null
  && fp(probe.store.senseGroups.slice(0, groupsBefore)) === before.groups, `before=${before.groups}`);
check('J3 旧云 id／marks／detailIds 逐字不变', probe !== null
  && fp(probe.store.scenes[0]) === before.scene0 && probe.store.scenes[0].id === scene0IdBefore,
  `scene0=${probe === null ? 'n/a' : JSON.stringify(probe.store.scenes[0])}`);
check('J3 points 未动', probe !== null && fp(probe.store.points) === before.points, 'points 变了');
check('J3 新条正常挂接（新云含探测条，rule=跨日〔内部现算〕）', probe !== null
  && probe.store.scenes.length === scenesBefore + 1 && probe.decision.rule === 'new-scene:cross-day'
  && probe.decision.sceneScope.crossDay === true && probe.sceneId === 'scene:cross-day:h126-old-probe'
  && probe.scene.detailIds.includes('h126-old-probe')
  && same(probe.scene.marks, ['活动=工作', '天光=下午']),
  `rule=${probe === null ? 'n/a' : probe.decision.rule} marks=${probe === null ? 'n/a' : JSON.stringify(probe.scene.marks)}`);
check('J3 details N→N+1、senseGroups M→M+K', probe !== null
  && probe.store.details.length === detailsBefore + 1
  && probe.store.senseGroups.length === groupsBefore + probe.senseGroups.length,
  `details=${probe === null ? 'n/a' : probe.store.details.length}（原 ${String(detailsBefore)}）groups=${probe === null ? 'n/a' : probe.store.senseGroups.length}（原 ${String(groupsBefore)} ＋ ${probe === null ? 'n/a' : String(probe.senseGroups.length)}）`);
check('J3 夹具文件 sha256 前后相同（只读）', sha256(FIXTURE) === fixtureShaBefore, '夹具被改动了');
console.log(`READ J3 旧库 detailsSha=${before.details} groupsSha=${before.groups} scene0Sha=${before.scene0}`);
console.log(`READ J3 探测 rule=${probe === null ? 'n/a' : probe.decision.rule} 末条t=${String(OLD_LAST_T)}→探测t=${String(PROBE_T)} 新云marks=${probe === null ? 'n/a' : JSON.stringify(probe.scene.marks)}`);

/* ───────── S 结构断言（纪律可机检） ───────── */
const sceneSrc = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', 'subconscious', 'scene-scope.ts'), 'utf8');
check('S scene-scope.ts 无 node:／时钟／随机／网络', !/node:|Date\.now|Math\.random|\bfetch\s*\(|\bprocess\./.test(sceneSrc),
  '源里出现了禁用依赖');
check('S 常量集中一处（SCENE_GAP_SECONDS=40*60）且带「团队构造·保底·待所有者裁」',
  sceneSrc.includes('SCENE_GAP_SECONDS = 40 * 60') && sceneSrc.includes('ACTIVITY_KEYWORDS')
  && sceneSrc.includes('团队构造·保底·待所有者裁'), '常量或标注缺失');
check('S dist 常量可读（SCENE_GAP_SECONDS===2400）', sceneScope.SCENE_GAP_SECONDS === 2400,
  `SCENE_GAP_SECONDS=${String(sceneScope.SCENE_GAP_SECONDS)}`);
const ingestSrc = fs.readFileSync(path.join(ROOT, 'app', 'src', 'core', 'subconscious', 'ingest.ts'), 'utf8');
check('S ingest.ts 的 scopes 仍是可选（未删，留待所有者）', /readonly scopes\?: readonly string\[\]/.test(ingestSrc),
  'scopes 不再是可选');
check('S 既有判据未删（onlineResumed／dayBoundariesCrossed／sleptSince 都在判定输入里）',
  ingestSrc.includes('onlineResumed') && ingestSrc.includes('dayBoundariesCrossed') && ingestSrc.includes('sleptSince'),
  '判据面缺项');

/* ───────── NEG 坏输入负控制（必须真红） ───────── */
const noText = thrown(() => ingest.ingestSentence(model.createStore(), {
  sentenceId: 'h126-neg-1', t: T1, speaker: '用户', onlineResumed: false, dayBoundariesCrossed: 0,
}));
check('NEG 缺 text ⇒ 抛', noText !== null, '没抛（空正文不该入库）');
const emptyText = thrown(() => sceneScope.inferSceneScope('', T1, null));
check('NEG 空 text 推导 ⇒ 抛并点名', emptyText !== null && emptyText.includes('非空串'), `未抛/未点名：${JSON.stringify(emptyText)}`);

/* ───────── X2〔H128〕wireTurnEnd／wireTurnEndWithReply 不传 scopes 不抛（调用面与可选口径对齐） ───────── */
// 仪器自装落盘口（`installSubconsciousIo`；本文件是仪器，允许用 node:fs 充当装配点写口）。
stateFile.installSubconsciousIo({
  writeMemoryState: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
    return { kind: 'memory', path: file, chars: text.length, seq: null };
  },
  appendWireLog: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, text);
    return { kind: 'wire-log', path: file, chars: text.length, seq: null };
  },
  appendShadowLog: (file, text) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, text);
    return { kind: 'shadow-log', path: file, chars: text.length, seq: null };
  },
});
const X2_STATE = path.join(TMPDIR, 'turn-x2-state.json');
if (fs.existsSync(X2_STATE)) fs.rmSync(X2_STATE);
const X2_NOW = T1;
const X2_GROWTH = growth.loadGrowthParams(); // growthParams 是必注入格（H33·A2），与 scopes 无关
let x2a = null;
const x2aError = thrown(() => {
  x2a = turnWrite.wireTurnEnd({
    stateFile: X2_STATE, now: X2_NOW,
    sentences: [{ text: '我在改工作里的一段代码。', speaker: '用户' }],
    interrupted: false, activatedThisRound: [], growthParams: X2_GROWTH,
  });
});
check('X2 wireTurnEnd 不传 scopes 不抛', x2aError === null, `抛了：${x2aError}`);
const x2StateRead = x2aError === null ? stateFile.readSubconsciousState(X2_STATE) : null;
check('X2 wireTurnEnd 写盘成功（state.json 可读回，details=1）', x2StateRead !== null
  && fs.existsSync(X2_STATE) && x2StateRead.store.details.length === 1,
  `exists=${String(fs.existsSync(X2_STATE))}`);
check('X2 不传 scopes ⇒ 内部推导生效（新云 marks＝活动/天光 读数）', x2StateRead !== null
  && x2StateRead.store.scenes.length === 1
  && same(x2StateRead.store.scenes[0].marks, ['活动=工作', '天光=下午']),
  `marks=${x2StateRead === null ? 'n/a' : JSON.stringify(x2StateRead.store.scenes[0].marks)}`);
let x2b = null;
const x2bError = thrown(() => {
  x2b = turnWrite.wireTurnEnd({
    stateFile: X2_STATE, now: X2_NOW + 300,
    sentences: [{ text: '我们去吃饭吧。', speaker: '用户' }],
    interrupted: false, activatedThisRound: [], growthParams: X2_GROWTH,
  });
});
check('X2 第二轮不传 scopes（活动换类、间隔 300）⇒ 并入同云（join-scene）', x2bError === null
  && x2b !== null && x2b.added.length === 1 && x2b.added[0].sceneCreated === false
  && x2b.added[0].decision === 'join-scene' && x2b.sceneCount === 1,
  `error=${JSON.stringify(x2bError)} decision=${x2b === null || x2b.added.length === 0 ? 'n/a' : x2b.added[0].decision} scenes=${x2b === null ? 'n/a' : x2b.sceneCount}`);
const X2_REPLY_STATE = path.join(TMPDIR, 'turn-x2-reply-state.json');
if (fs.existsSync(X2_REPLY_STATE)) fs.rmSync(X2_REPLY_STATE);
let x2c = null;
const x2cError = thrown(() => {
  x2c = turnWrite.wireTurnEndWithReply({
    stateFile: X2_REPLY_STATE, now: X2_NOW,
    userSentence: '我在改工作里的一段代码。', herWords: '好，你先忙。',
    interrupted: false, activatedThisRound: [], growthParams: X2_GROWTH,
  });
});
check('X2 wireTurnEndWithReply 不传 scopes 不抛（写盘成功）', x2cError === null
  && x2c !== null && fs.existsSync(X2_REPLY_STATE),
  `抛了：${JSON.stringify(x2cError)}`);
const x2negString = thrown(() => turnWrite.wireTurnEnd({
  stateFile: X2_STATE, now: X2_NOW, sentences: [], interrupted: false,
  activatedThisRound: [], growthParams: X2_GROWTH, scopes: '地点=山地',
}));
check('X2 负控制：scopes 传字符串仍抛并点名', x2negString !== null
  && x2negString.includes('回合末接线.scopes 须为数组'), `未抛/未点名：${JSON.stringify(x2negString)}`);
const x2negItem = thrown(() => turnWrite.wireTurnEnd({
  stateFile: X2_STATE, now: X2_NOW, sentences: [], interrupted: false,
  activatedThisRound: [], growthParams: X2_GROWTH, scopes: [1],
}));
check('X2 负控制：scopes=[1] 仍抛并点名', x2negItem !== null
  && x2negItem.includes('回合末接线.scopes[0]'), `未抛/未点名：${JSON.stringify(x2negItem)}`);
console.log(`READ X2 no-scopes rule=${x2a === null || x2a.added.length === 0 ? 'n/a' : x2a.added[0].decision} second=${x2b === null || x2b.added.length === 0 ? 'n/a' : x2b.added[0].decision} replyAdded=${x2c === null ? 'n/a' : String(x2c.added.length)}`);

if (problems.length > 0) {
  console.log(`\n**FAIL** ${problems.length} 项`);
  for (const problem of problems) console.log(` - ${problem}`);
  process.exit(1);
}
console.log(`\nH126 SCENE INTERNAL CHECK PASS checks=${checks}`);
