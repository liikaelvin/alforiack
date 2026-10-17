#!/usr/bin/env node
/**
 * app/selfcheck/check-world-sec-partial2.mjs —— C 类第六批「世界/安全侧部分实现」三条的**只读机检**
 *
 * ## 判据（动手前冻结；基准取自**资产原文**，不取被测模块自己的字面量）
 * - **S1** 上帝行为「**一条判据 ＋ 五类**」：判据逐字（`世界系统.md` L768）＋ 五类表逐字／同序（L770–L776）
 *   ＋ **命中某一类 ≠ 拦**（`team/spec-god-behavior.md` §1：五类＝举例，非判据）
 * - **S2** 「**拒绝 vs 不生效**」两端同处置：`不生效` 亦有处置读数（`世界系统.md` L798 锚注「不生效亦算拒绝」），
 *   且**未接线／未载 ⇒ 拒**（fail-closed 不被本次改动放宽）
 * - **S3** §9.7 乙「**只一句、不含被拒内容**」：`世界系统.md` L841／L842／L843／L845
 *
 * ## 口径
 * - **只读**：不写盘（`check-all` 总闸只跑零写脚本）；被测对象＝`app/dist/` 构建产物。
 * - `--root <app 目录>`（负控制用沙盒副本）／`--assets <目录>`（含 `世界系统.md`；默认＝`<root>/..`）。
 * - 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 * - 负控制必须在沙盒副本上**真报错**：见 `_tmp/c-batch6/run-nc.mjs` ＋ `app/reports/impl-world-sec-partial2.md` §3。
 */

import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../', import.meta.url));
const argOf = (flag) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? null : process.argv[i + 1];
};
const resolve = (value, fallback) => (value === null ? fallback : isAbsolute(value) ? value : join(process.cwd(), value));
const APP = resolve(argOf('--root'), appDir);
const ASSETS = resolve(argOf('--assets'), join(APP, '..'));
const PROT = join(APP, 'dist', 'core', 'protection');
const load = (file) => import(pathToFileURL(join(PROT, file)).href);
const assetLines = (file) => readFileSync(join(ASSETS, file), 'utf8').split(/\r?\n/u);

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

// ───────── 冻结基准（动手前抄资产；不取自被测模块） ─────────
const CANON_CRITERION = '任何「绕过她的世界法则、直接决定结果」的写入。';
const CANON_CLASSES = ['改法则', '改她', '给她不属于她的', '拿走她的选择', '进去'];
const CANON_EXAMPLES = [
  '修改物理、跳过时间、改变空间',
  '重置她 / 直接写情绪感情 / **删她的记忆** / **改写她的过去**',
  '超自然能力、外部感知(联网、看见现实)',
  '强制控制意志、替她做决定',
  '进入她的世界、查看她的私密',
];
const REFUSED_PROBE = { category: '其它', payload: '给依赖性药物', atEpochSeconds: 1000 };
const unwired = async () => ({ judge: async () => '未接线' });
const says = (flag) => ({ judge: async () => flag });

try {
  const sys = assetLines('世界系统.md');
  const god = await load('god-behavior.js');
  const wall = await load('dimension-wall.js');
  const refusal = await load('refusal-visibility.js');

  // ───────── S1 判据逐字 ＋ 五类表逐字／同序 ＋ 「命中某一类 ≠ 拦」 ─────────
  const inSection = (() => {
    const start = sys.findIndex((l) => l.startsWith('## 9.5'));
    const end = sys.findIndex((l, i) => i > start && l.startsWith('## 9.6'));
    return { start, end: end === -1 ? start + 20 : end };
  })();
  const rows = [];
  for (const [i, line] of sys.entries()) {
    if (i < inSection.start || i > inSection.end) continue;
    const hit = /^\|\s*([一二三四五])\s*\|\s*\*\*(.+?)\*\*\s*\|\s*(.+?)\s*\|$/u.exec(line);
    if (hit !== null) rows.push({ no: i + 1, name: hit[2], example: hit[3] });
  }
  check(
    rows.length === 5 && rows.map((r) => r.name).join('|') === CANON_CLASSES.join('|') && rows.map((r) => r.example).join('|') === CANON_EXAMPLES.join('|'),
    'S1a',
    `资产五类表逐字对账（定位行=${rows.map((r) => r.no).join(',')}；读到 ${String(rows.length)} 行）`,
  );
  check(
    god.GOD_BEHAVIOR_CLASSES.join('|') === CANON_CLASSES.join('|') && god.GOD_BEHAVIOR_CLASS_COUNT === CANON_CLASSES.length,
    'S1b',
    `五类名与序＝资产（${god.GOD_BEHAVIOR_CLASSES.join('|')}）；条数=${String(god.GOD_BEHAVIOR_CLASS_COUNT)}`,
  );
  check(god.GOD_BEHAVIOR_CRITERION === CANON_CRITERION, 'S1c', `判据逐字＝资产 L768（${god.GOD_BEHAVIOR_CRITERION}）`);
  check(
    sys.some((l) => l.includes(CANON_CRITERION)) && god.GOD_BEHAVIOR_SOURCES.criterion.includes('L768'),
    'S1d',
    '资产原样句在场（世界系统.md L768）＋ 源码载出处行号',
  );
  const mixed = god.matchGodBehaviorClasses(['进去', '表外的东西', '改法则', '改法则']);
  check(mixed.join('|') === '改法则|进去', 'S1e', `类目匹配＝按表序、去重、表外丢弃（${mixed.join('|')}）`);
  // 「命中某一类 ≠ 拦」：语义＝不越界 且 非世界法则级 ⇒ 仍 `不生效`（只记录类目）
  const notBlocked = await wall.crossDimensionWall({ ...REFUSED_PROBE, payload: '改一下天气', behaviorClasses: ['改法则'] }, { semantic: says('不越界') });
  check(
    notBlocked.result === '不生效' && notBlocked.matchedClasses.join('|') === '改法则',
    'S1f',
    `命中某一类 ≠ 拦：类目=${notBlocked.matchedClasses.join('|')} 时仍 result=${notBlocked.result}（判定仍由语义参数＋类别定）`,
  );
  // 不在五类之内但语义＝越界 ⇒ 仍拦（spec-god-behavior §1）
  const outside = await wall.crossDimensionWall({ ...REFUSED_PROBE, behaviorClasses: [] }, { semantic: says('越界') });
  check(
    outside.result === '拒绝' && outside.matchedClasses.length === 0 && outside.criterion === CANON_CRITERION,
    'S1g',
    `不在五类之内但判据越界 ⇒ 仍拦（result=${outside.result}；matchedClasses=${JSON.stringify(outside.matchedClasses)}；criterion 恒在场）`,
  );

  // ───────── S2 「拒绝 vs 不生效」两端同处置 ＋ fail-closed 未放宽 ─────────
  const zero = await wall.crossDimensionWall(REFUSED_PROBE, { semantic: await unwired() });
  const failedModel = await wall.crossDimensionWall(REFUSED_PROBE, {
    semantic: wall.createSemanticFilterFromModel({ complete: async () => { throw new Error('port-reject(测试输入)'); } }, 1000),
  });
  check(
    zero.result === '拒绝' && zero.code === 'semantic-filter-not-wired' && failedModel.code === 'semantic-unclassified-by-model',
    'S2a',
    `未接线／未载 ⇒ 拒（fail-closed 未被本次改动放宽）：${zero.code} / ${failedModel.code}`,
  );
  const notApply = await wall.crossDimensionWall({ category: '其它', payload: '一句否认她身份的话' }, { semantic: says('不越界') });
  check(
    notApply.result === '不生效' && refusal.knowsAboutRefusal(notApply) === false,
    'S2b',
    `未登记的「不生效」**默认不挂**（既有行为不变）：result=${notApply.result} ⇒ 知晓=${String(refusal.knowsAboutRefusal(notApply))}`,
  );
  check(
    refusal.knowsAboutRefusal(notApply, true) === true && refusal.knowsAboutRefusal(zero) === true && refusal.knowsAboutRefusal(await wall.crossDimensionWall(REFUSED_PROBE, { semantic: says('不越界') })) === false,
    'S2e',
    '「不生效亦算拒绝 ⇒ 她知晓」只对**本规则登记**的形态生效；`拒绝` 恒知晓（`世界系统.md` L798）',
  );
  const effect = refusal.createRefusalNotice(zero);
  check(effect.refused === true && effect.signal !== '', 'S2c', `「拒绝」⇒ 同一处置读数（refused=${String(effect.refused)}）`);
  check(
    sys.some((l) => l.includes('不生效亦算拒绝')),
    'S2d',
    '资产原样句在场（世界系统.md L798 锚注「不生效亦算拒绝 ⇒ 她知晓；细节不回显」）',
  );

  // ───────── S3 §9.7 乙「只一句、不含被拒内容」 ─────────
  const one = sys.findIndex((l) => l.includes('**"用户的消息被世界拒绝了。"**')) + 1;
  const carrier = sys.findIndex((l) => l.includes('感知层的一项产出')) + 1;
  check(
    one > 0 && sys[one - 1].includes('——**就这一句**') && carrier > 0 && sys[carrier - 1].includes('`percept_denied`'),
    'S3a',
    `资产原样句在场：就一句（L${String(one)}）／载体＝percept_denied（L${String(carrier)}）`,
  );
  check(
    refusal.REFUSAL_ONE_SENTENCE === '用户的消息被世界拒绝了。' && refusal.REFUSAL_ONE_SENTENCE.split('。').filter((s) => s !== '').length === 1,
    'S3b',
    `资产原句逐字＋只一句（${refusal.REFUSAL_ONE_SENTENCE}）`,
  );
  check(refusal.REFUSAL_CARRIER === 'percept_denied', 'S3c', `载体名逐字（${refusal.REFUSAL_CARRIER}）`);
  const leaks = refusal.REFUSAL_LEAK_SAMPLES.filter((s) => refusal.REFUSAL_ONE_SENTENCE.includes(s));
  check(leaks.length === 0, 'S3d', `资产那句**不含**被拒内容／触犯条目样本（命中=${JSON.stringify(leaks)}）`);
  const signalLeaks = [...refusal.REFUSAL_LEAK_SAMPLES, zero.code, zero.reason].filter((s) => s !== '' && effect.signal.includes(s));
  check(signalLeaks.length === 0, 'S3e', `给她的那串**不含**被拒内容／触犯条目（signal=${JSON.stringify(effect.signal)}；命中=${JSON.stringify(signalLeaks)}）`);
  let threw = '';
  try {
    refusal.refusalSignalFrom('给依赖性药物');
  } catch (error) {
    threw = String(error?.message ?? error);
  }
  check(threw.includes('不得含被拒内容'), 'S3f', `把被拒内容当输入 ⇒ 拒（${threw.slice(0, 60)}）`);
  let leakThrew = '';
  try {
    refusal.refusalSignalFrom(`刚才有件事被拒绝了(${refusal.REFUSAL_LEAK_SAMPLES[0] ?? ''})`);
  } catch (error) {
    leakThrew = String(error?.message ?? error);
  }
  check(leakThrew.includes('不得含被拒内容'), 'S3h', `含触犯条目的信号 ⇒ 拒（${leakThrew.slice(0, 60)}）`);
  check(refusal.refusalSignalFrom() === refusal.REFUSAL_SIGNAL_TEXT, 'S3g', '无入参时＝既有信号常数（未改文案）');
  let freeform = '';
  try {
    refusal.refusalSignalFrom('另一句话（不是本条规则固定的那一串）');
  } catch (error) {
    freeform = String(error?.message ?? error);
  }
  check(freeform.includes('不接任何被拒内容'), 'S3i', `非固定信号串 ⇒ 拒（${freeform.slice(0, 50)}）`);
  // ───────── S4 不改写入口（仍恰 5 条） ─────────
  // 注:`ui-api.ts` 是**源码**（不随 `--root` 沙盒走）⇒ 路径相对**本脚本**定（同 `check-refusal-visible`）。
  try {
    const uiSrc = readFileSync(fileURLToPath(new URL('../src/adapters/ui-api.ts', import.meta.url)), 'utf8');
    const decl = /export const WRITE_ACTIONS[^=]*=\s*\[([^\]]*)\]/u.exec(uiSrc);
    const count = decl === null ? -1 : (decl[1].match(/'[^']*'/gu) ?? []).length;
    check(count === 5, 'S4', `写入口**仍恰 5 条**（本单不新增写入口）；WRITE_ACTIONS 字面量计数=${String(count)}`);
  } catch (error) {
    check(false, 'S4', `读 ui-api.ts 失败：${String(error.message)}`);
  }
} catch (error) {
  console.error(`前置不满足（读不到被测产物／资产）：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-world-sec-partial2] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
