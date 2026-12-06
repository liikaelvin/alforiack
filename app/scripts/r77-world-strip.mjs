#!/usr/bin/env node
/**
 * app/scripts/r77-world-strip.mjs —— **R77 世界存在性剥离**的读数件（只读；不写产品路径）
 *
 * 判据（简报逐条）：
 * ① 同步=否：同一 seed 同一时段序列跑两次 ⇒ 天气序列逐位相同；换 seed ⇒ 变
 * ② 马尔可夫性：N=500 时段，相邻时段「天气相同」的比例 vs 独立抽样（平稳分布）——给两个数与倍数
 * ③ 同步=是：/turn 的世界行出现城市名与天气，`observedAt` 来自自家钟
 * ④ 同步=否：世界行不含任何地名（grep 城市名 0 次）
 * ⑤ 负控制：转移表缺行／概率不归一 ⇒ 装载期抛错点名（不许默认均分）
 * ⑥ 旧设定清除：产品提示词 grep「山地」「孤居」＝0
 * ⑦ 与 `adapters/weather-inertia.ts` 的 H75 矩阵逐格相同（同一组数值，不许两份真相）
 * ⑧ 建档页：`env_nature`／`env_civ` 0 命中、`world_sync` 两个单选
 *
 * 前置：`node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`（读 dist）。
 * 用法：`node app/scripts/r77-world-strip.mjs`；退出码 0＝全部判据通过，1＝有红。
 * 产出：`_tmp/r77/{markov,line,page,neg}.md`。
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dist = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;
const readJson = (file) => JSON.parse(readFileSync(join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const OUT = join(ROOT, '_tmp/r77');
mkdirSync(OUT, { recursive: true });

const rowsOut = [];
let failed = 0;
const check = (id, name, ok, detail) => {
  rowsOut.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 300)}`);
};

const {
  WEATHER_NAMES, weatherStaticWeights,
} = await import(dist('core/shared/weather.js'));
const {
  loadWeatherMarkov, stationaryDistribution, weatherAtStep, weatherSequenceAt, daypartStepOf, WEATHER_MARKOV_FILE, MARKOV_STATUS,
} = await import(dist('core/world/weather-markov.js'));
const { daypartOf, DAYPART_NAMES } = await import(dist('core/shared/daypart.js'));
const { worldLineOf } = await import(dist('core/perception/world-line.js'));
const { worldBriefOf } = await import(dist('core/shared/context-brief.js'));
const { renderL0 } = await import(dist('core/prompt/l0.js'));
const { worldSectionHtml } = await import(dist('adapters/ui-api-mobile-form.js'));
const { turnWorldLineOf } = await import(dist('adapters/world-line-of-turn.js'));
const { syncOnce } = await import(dist('adapters/weather-reality.js'));
const { runSnapshotTurn } = await import(dist('adapters/snapshot-entry.js'));
const { actDataOf } = await import(dist('adapters/entry-pipeline.js'));
const { impulseTableOf } = await import(dist('adapters/affection-impulse-wire.js'));

/* ───────────────────────── 表本身 ───────────────────────── */
const table = loadWeatherMarkov(join(ROOT, WEATHER_MARKOV_FILE));
const stationary = stationaryDistribution(table);
const MARKOV_POPULAR = WEATHER_NAMES.reduce((best, name) => (stationary[name] > stationary[best] ? name : best), WEATHER_NAMES[0]);

/* ⑦ 与 H75 矩阵逐格相同 */
const inertia = await import(dist('adapters/weather-inertia.js'));
const diffs = [];
for (const from of WEATHER_NAMES) for (const to of WEATHER_NAMES) {
  const a = table.rows[from][to];
  const b = inertia.WEATHER_TRANSITION_MATRIX[from][to];
  if (a !== b) diffs.push(`${from}→${to}: 数据件 ${String(a)} / H75 ${String(b)}`);
}
check('⑦', '数据件与 H75 惯性矩阵逐格相同', diffs.length === 0, diffs.length === 0 ? `49/49 格相同（${WEATHER_MARKOV_FILE}）` : diffs.join('；'));

/* ⑤ 负控制：坏件必须抛且点名 */
const badDir = join(OUT, 'bad');
mkdirSync(badDir, { recursive: true });
const base = readJson(WEATHER_MARKOV_FILE);
const badCases = [
  ['缺一行（删掉「雾」那行）', (d) => { d.rows = d.rows.filter((r) => r.from !== '雾'); }, '雾'],
  ['行和不归一（晴行 多云 30→31）', (d) => { d.rows[0].to['多云'] = 31; }, '归一'],
  ['缺一格（晴行删掉 风暴）', (d) => { delete d.rows[0].to['风暴']; }, '晴→风暴'],
  ['新造名字（雨行加「冰雹」列）', (d) => { d.rows[2].to['冰雹'] = 1; }, '冰雹'],
  ['_meta.status 丢了', (d) => { delete d._meta.status; }, 'status'],
  ['行缺理由 why', (d) => { delete d.rows[3].why; }, '理由'],
];
const negLines = [];
for (const [label, mutate, mustMention] of badCases) {
  const doc = structuredClone(base);
  mutate(doc);
  const file = join(badDir, 'bad.json');
  writeFileSync(file, JSON.stringify(doc), 'utf8');
  let err = null;
  try { loadWeatherMarkov(file); } catch (error) { err = error; }
  const message = err === null ? '' : err.message;
  const ok = err !== null && message.includes(mustMention);
  negLines.push(`- ${ok ? 'PASS' : 'FAIL'} ⑤ ${label} ⇒ ${err === null ? '**没有抛**（判据失效）' : `抛并点名「${mustMention}」：${message}`}`);
  check('⑤', `坏件必须抛且点名：${label}`, ok, err === null ? '没有抛' : message.slice(0, 200));
}
/* 反证：好件不抛（证明上一条不是「反正抛」） */
let goodOk = true;
try { loadWeatherMarkov(join(ROOT, WEATHER_MARKOV_FILE)); } catch { goodOk = false; }
negLines.push(`- ${goodOk ? 'PASS' : 'FAIL'} ⑤ 反证：原数据件装载**不抛**`);
check('⑤', '反证：原数据件装载不抛', goodOk, goodOk ? 'ok' : '原件也抛 ⇒ 判据无意义');

/* ───────────────────────── ① 确定性 ───────────────────────── */
const SEED_A = 'r77-seed-A';
const SEED_B = 'r77-seed-B';
const START = daypartStepOf(Date.UTC(2026, 10, 20, 4, 0, 0) / 1000); // 2026-11-20T12:00+08 ⇒ 中午
const seqA1 = weatherSequenceAt(table, SEED_A, START, 500);
const seqA2 = weatherSequenceAt(table, SEED_A, START, 500);
const seqB = weatherSequenceAt(table, SEED_B, START, 500);
const sameA = seqA1.join('|') === seqA2.join('|');
const diffB = seqA1.join('|') !== seqB.join('|');
check('①', '同一 seed 同一时段序列跑两次逐位相同', sameA, `N=500，逐位相同=${String(sameA)}；前 12 段＝${seqA1.slice(0, 12).join('→')}`);
check('①', '换 seed ⇒ 序列变（不是常量表）', diffB, `A 前 12＝${seqA1.slice(0, 12).join('→')}｜B 前 12＝${seqB.slice(0, 12).join('→')}`);

/* 时间步：八段边界各推进一步 */
const day0 = Date.UTC(2026, 10, 20, 0, 0, 0) / 1000; // 本地 08:00 ⇒ 上午
const steps = [];
for (let k = 0; k < 10; k += 1) {
  const hour = 8 + k * 3; // 只是取样；边界另测
  steps.push(hour);
}
const boundary = [];
// 本地（UTC+8）2026-11-20 00:00 的 epoch 秒：八段边界＝本地那天每个起始整点减 8 小时
const localMidnight = Date.UTC(2026, 10, 19, 16, 0, 0) / 1000;
for (const [index, startHour] of [0, 5, 8, 11, 14, 17, 19, 22].entries()) {
  const at = localMidnight + startHour * 3600;
  boundary.push({ daypart: daypartOf(at), step: daypartStepOf(at), index });
}
const stepDelta = boundary.map((row, i) => (i === 0 ? null : row.step - boundary[i - 1].step)).slice(1);
const stepOk = stepDelta.every((d) => d === 1) && boundary.map((r) => r.daypart).join('|') === DAYPART_NAMES.join('|');
check('①', '时间步：八段边界各推进 +1（一天 8 步，跨日续 1）', stepOk, `边界步号＝${boundary.map((r) => String(r.step)).join(',')}｜步长＝${stepDelta.join(',')}｜段名＝${boundary.map((r) => r.daypart).join('→')}`);

/* ───────────────────────── ② 马尔可夫性 ───────────────────────── */
const sameMarkov = seqA1.slice(1).filter((w, i) => w === seqA1[i]).length / (seqA1.length - 1);
const indepSame = WEATHER_NAMES.reduce((acc, name) => acc + stationary[name] ** 2, 0);
const ratio = sameMarkov / indepSame;
// 二项检验的 z（H0：相邻独立，p=indepSame）
const nAdj = seqA1.length - 1;
const z = (sameMarkov - indepSame) / Math.sqrt((indepSame * (1 - indepSame)) / nAdj);
check('②', '相邻时段「天气相同」显著高于独立抽样', ratio > 1.2 && z > 5, `马尔可夫 ${(sameMarkov * 100).toFixed(1)}% ／ 独立 ${(indepSame * 100).toFixed(1)}% ⇒ ${ratio.toFixed(2)} 倍；z=${z.toFixed(1)}（N=${String(nAdj)} 个相邻对）`);

/* ───────────────────────── ③／④ 世界行两模式 ───────────────────────── */
const FIXED_NOW = 1_797_000_000; // 固定钟（读数可复算）
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: FIXED_NOW }) };
const work = join(OUT, 'work');
const cacheRoot = join(work, 'cache');
rmSync(work, { recursive: true, force: true });
mkdirSync(cacheRoot, { recursive: true });
// 状态文件：复制既有产品件，再按两种模式各写一份（只动 `world.sync` 与种子）
const stateSrc = 'app/data/prompt-demo-state-a.json';
const stateOn = join(work, 'state-sync.json');
const stateOff = join(work, 'state-offline.json');
for (const [file, sync] of [[stateOn, true], [stateOff, false]]) {
  const doc = readJson(stateSrc);
  doc.world = { ...(doc.world ?? {}), seed: SEED_A, seedSource: 'user', sync };
  writeFileSync(file, JSON.stringify(doc, null, 1), 'utf8');
}
// 现实记录：城市＝杭州、天气＝雨（自家钟给的 observedAt）
const wxRecord = {
  version: 'wx-reality/1', source: '现实', observedAt: FIXED_NOW - 30,
  location: { lat: 30.27, lon: 120.15, city: '杭州', regionName: '浙江', timezone: 'Asia/Shanghai' },
  code: 63, weather: '雨', temperatureC: 17.2, reason: null,
};
writeFileSync(join(cacheRoot, 'wx-reality.json'), JSON.stringify(wxRecord), 'utf8');
const onReading = turnWorldLineOf({ clock, cacheRoot, statePath: stateOn });
const offReading = turnWorldLineOf({ clock, cacheRoot, statePath: stateOff });
check('③', '同步=是：世界行出现城市名与天气', onReading.line !== null && onReading.line.text.includes('杭州') && onReading.line.text.includes(onReading.weather), `${onReading.line?.text ?? '(无)'}｜来源 ${onReading.weatherSource}｜observedAt=${String(onReading.observedAt)}｜城市 ${String(onReading.city)}`);
check('③', 'observedAt 来自自家钟（＝固定钟 − 30，不是 API 的 time）', onReading.observedAt === FIXED_NOW - 30, `observedAt=${String(onReading.observedAt)}，自家钟 now=${String(FIXED_NOW)}`);
check('④', '同步=否：世界行不含任何地名', offReading.line !== null && !offReading.line.text.includes('杭州') && offReading.line.text === `用户的天气：${offReading.weather}；现在：${offReading.daypart}`, `${offReading.line?.text ?? '(无)'}｜来源 ${offReading.weatherSource}`);
check('④', '同步=否：读数里 city＝null（不虚构位置）', offReading.city === null, `city=${String(offReading.city)}`);

/* 自家钟的正身：syncOnce 的 observedAt 只取 clock（同一断言，落在现实同步那一件上） */
const THROWAWAY = {
  fetchText: async (url) => ({
    status: 200,
    text: async () => (url.includes('ip-api')
      ? JSON.stringify({ status: 'success', lat: 30.27, lon: 120.15, city: '杭州', regionName: '浙江', timezone: 'Asia/Shanghai' })
      : JSON.stringify({ current: { time: '2026-11-20T11:00', interval: 900, weather_code: 63, temperature_2m: 17.2 } })),
  }),
  clock,
  timeoutMs: 1000,
  endpointGeo: 'http://ip-api.com/json/',
  endpointWx: 'https://api.open-meteo.com/v1/forecast',
  fallback: () => ({ weather: '晴', reason: '夹具' }),
};
const synced = await syncOnce(null, THROWAWAY);
check('③', 'syncOnce 的 observedAt＝自家钟（不读 API 的 current.time）', synced.observedAt === FIXED_NOW && synced.weather === '雨', `observedAt=${String(synced.observedAt)}（API 的 time＝2026-11-20T11:00）｜weather=${String(synced.weather)}｜source=${synced.source}`);

/* ───────────────────────── ③ 进提示词：真跑一轮 runSnapshotTurn ───────────────────────── */
const num = await import(dist('core/numeric/mem-approved.js'));
const built = num.buildApprovedMemoryConfig(readJson('app/data/approved-values-memory.json'));
const numerics = num.compileMemoryNumerics(built.value);
const c1 = readJson('app/data/s4-defaults.json').rows.filter((row) => row.classId === 'C1');
const emoValues = Object.fromEntries(c1.filter((row) => row.paramId.startsWith('emo_')).map((row) => [row.paramId, row.value]));
const stage3 = new Map(readJson('app/data/approved-values-stage3.json').values.map((entry) => [entry.id, entry.value]));
const decayRate = Object.fromEntries([...stage3.keys()].filter((id) => id.startsWith('emo.decay_rate.')).map((id) => [id.slice('emo.decay_rate.'.length), stage3.get(id)]));
const archive = readJson('app/data/archive-d1-standardized.persona.json');
const state = readJson('app/data/connect-state-initial.json');
const blocks = {
  appraisal: { dims: { appr_pleasantness: 0.6, appr_expectancy: 0.2, appr_agency: 0.5, appr_controllability: 0.5, appr_coping: 0.5, appr_importance: 0.6 }, importance: 0.6 },
  emotion: { resting: emoValues, current: emoValues, bounds: Object.fromEntries(c1.filter((row) => row.paramId.startsWith('emo_')).map((row) => [row.paramId, [row.low, row.high]])), decayRate, beta: stage3.get('inertia.beta_emo'), gain: stage3.get('inertia.push_gain_k') },
  affection: { emotion: emoValues, resting: emoValues },
  derived: { slots: c1.map((row) => ({ index: row.index, id: row.paramId, value: row.value, low: row.low, high: row.high })), inputs: { vad: { weights: { emo_joy: 1, emo_acceptance: 1, emo_sadness: 1, emo_disgust: 1, emo_fear: 1, emo_anger: 1 }, loads: { emo_fear: 0.1, emo_anger: 0.1, emo_surprise: 0.1, emo_joy: 0.1, emo_disgust: 0.1, emo_sadness: 0.1, emo_acceptance: 0.1 } } } },
  retrieval: { retrievalThreshold: 1, activationDecayExponent: 0.5, usageBoost: 0.2 },
};
const snapshotSrc = join(ROOT, 'app/runtime/snapshot.json');
const turnSections = {};
for (const [label, statePath, expect] of [['sync', stateOn, '杭州'], ['offline', stateOff, null]]) {
  const snapshotFile = join(work, `snapshot-${label}.json`);
  copyFileSync(snapshotSrc, snapshotFile);
  const at = FIXED_NOW;
  const run = await runSnapshotTurn(
    {
      clock, snapshotFile,
      // 与产品 `/turn` 同一条 act 档（否则轮末 turn-cache 的写入校验会缺情绪十维字段而抛，与本单无关）
      actDelta: true, actData: actDataOf(ROOT), impulseTable: impulseTableOf(join(ROOT, 'app/data/affection-impulse.json')),
      worldLine: () => { const r = turnWorldLineOf({ clock, cacheRoot, statePath }); return r.line === null ? null : r.line.text; },
    },
    {
      ...blocks, archive, state, sentence: '今天风大。', constraint: '只输出台词',
      deadline: { __kind: 'timestamp', epochSeconds: at + 600 },
      observation: { index: 0, atEpochSeconds: at, elapsedSeconds: 0, weather: '晴', events: [] },
      memory: { id: `r77-${label}`, atEpochSeconds: at, emotionStrength: 4.8, cacheAttention: 0.6, aMin: numerics.value.aMin, span: numerics.value.span },
      recall: { library: [], atEpochSeconds: at },
    },
  );
  const s12 = run.result.readings['s12'];
  const section = s12?.status === 'produced' ? s12.value.section : null;
  turnSections[label] = section;
  if (expect === '杭州') {
    check('③', '/turn 的 s12 世界段（进提示词第七段）含城市名与天气', typeof section === 'string' && section.includes('杭州') && section.includes('雨'), `${String(section)}（s12=${String(s12?.status)}）`);
  } else {
    const hasCity = typeof section === 'string' && /杭州|浙江|城市：/.test(section);
    check('④', '/turn 的 s12 世界段（同步=否）不含任何地名', typeof section === 'string' && section.startsWith('用户的天气：') && !hasCity, `${String(section)}（s12=${String(s12?.status)}）`);
  }
}
/* ⑥ 旧设定清除：产品提示词 grep 山地／孤居＝0（L0 两种模式 ＋ 世界事实行 ＋ /turn 第七段） */
const l0Sync = renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(FIXED_NOW * 1000),
  world: { sync: true, city: '杭州', weather: '雨', daypart: '中午' },
});
const l0Offline = renderL0({
  self: { name: '林昭', sex: '女', bornAt: '2026-01-01', ageAtBirth: 20, identity: '住在这个城市里的人' },
  user: null, relation: '', now: new Date(FIXED_NOW * 1000),
  world: { sync: false, city: null, weather: '多云', daypart: '中午' },
});
const factLine = worldBriefOf({ nature: '山地', civ: '孤居', seed: SEED_A, atEpochSeconds: FIXED_NOW, weatherWeights: weatherStaticWeights() });
const promptCorpus = [l0Sync, l0Offline, factLine.section, turnSections.sync ?? '', turnSections.offline ?? ''];
const hits = (needle) => promptCorpus.filter((text) => text.includes(needle)).length;
check('⑥', '产品提示词 grep「山地」＝0', hits('山地') === 0, `命中 ${String(hits('山地'))} 次（语料 5 段：L0×2＋世界事实行＋/turn 第七段×2）`);
check('⑥', '产品提示词 grep「孤居」＝0', hits('孤居') === 0, `命中 ${String(hits('孤居'))} 次`);
check('⑥', '世界事实行不再带「自然＝／人文＝／它像＝／她的日子＝」', !/自然＝|人文＝|它像＝|她的日子＝/.test(factLine.section), `世界事实行＝${factLine.section}`);
check('③', 'L0「你们所在的地方」＝两模式原文', l0Sync.includes('你们所在的地方：用户的位置：杭州；用户的天气：雨；现在：中午') && l0Offline.includes('你们所在的地方：用户的天气：多云；现在：中午'), `同步=是：${(l0Sync.split('\n').find((line) => line.startsWith('你们所在的地方')) ?? '(缺)')}｜同步=否：${(l0Offline.split('\n').find((line) => line.startsWith('你们所在的地方')) ?? '(缺)')}`);

/* ───────────────────────── ⑧ 建档页 ───────────────────────── */
const pageHtml = worldSectionHtml();
const natHits = (pageHtml.match(/env_nature/g) ?? []).length;
const civHits = (pageHtml.match(/env_civ/g) ?? []).length;
const radioHits = (pageHtml.match(/name="world_sync"/g) ?? []).length;
check('⑧', '建档页世界区：自然／人文下拉 0 命中', natHits === 0 && civHits === 0, `env_nature=${String(natHits)}、env_civ=${String(civHits)}（<select> 计数＝${String((pageHtml.match(/<select/g) ?? []).length)}）`);
check('⑧', '建档页世界区：只有「与现实同步 是／否」两个单选', radioHits === 2 && pageHtml.includes('与现实同步') && (pageHtml.match(/<select/g) ?? []).length === 0, `radio=${String(radioHits)}；section 标记=${pageHtml.includes('data-dsh-world-section="1"')}；废止标记=${pageHtml.includes('data-dsh-world-shape-retired="1"')}`);
const { mobilePageHtml } = await import(dist('adapters/ui-api-mobile.js'));
const fullPage = mobilePageHtml({ serviceId: 'dsh-local-service', hosts: [], protocolVersion: 'v0.1' });
check('⑧', '整张手机页 HTML：env_nature／env_civ 0 命中', !fullPage.includes('env_nature') && !fullPage.includes('env_civ') && (fullPage.match(/<select/g) ?? []).length === 0, `页 ${String(fullPage.length)} B；env_nature=${String((fullPage.match(/env_nature/g) ?? []).length)}、env_civ=${String((fullPage.match(/env_civ/g) ?? []).length)}；<select> ${String((fullPage.match(/<select/g) ?? []).length)} 个；world_sync 出现 ${String((fullPage.match(/world_sync/g) ?? []).length)} 次（两个单选 ＋ 页脚本一处取值）`);
const mobileSrc = readFileSync(join(ROOT, 'app/src/adapters/ui-api-mobile.ts'), 'utf8');
check('⑧', '页面脚本不再读 env_nature／env_civ', !/getElementById\('env_nature'\)|getElementById\('env_civ'\)/.test(mobileSrc), `页脚本里 env_nature/env_civ 的取值读点＝0`);

/* ───────────────────────── 写四份读数 ───────────────────────── */
const pct = (value) => `${(value * 100).toFixed(2)}%`;
const markovMd = [
  '# R77 · 马尔可夫链读数（_tmp/r77/markov.md；脚本 `app/scripts/r77-world-strip.mjs`）',
  '',
  `- 数据件：\`${WEATHER_MARKOV_FILE}\`（status＝${table.status}；行序＝${WEATHER_NAMES.join('｜')}）`,
  `- 时间步：一时段一步（\`daypartStepOf\`：本地日序号×8＋八段序号）；八段边界各推进 **+1** ⇒ ${stepOk ? 'PASS' : 'FAIL'}（步长＝${stepDelta.join(',')}）`,
  `- 冷启动：**平稳分布抽样**（power iteration 现算；初值＝均匀）——不用「最常出现的天气」：那会让同一 seed 的首格恒落在 ${MARKOV_POPULAR} 上，序列带人为偏置`,
  '',
  '## ① 同一 seed 同一时段序列跑两次（N=500）',
  '',
  '| 判据 | 读数 | 结论 |',
  '|---|---|---|',
  `| 逐位相同 | ${sameA ? '两次 500 段逐字相同' : '**不同**'} | ${sameA ? '确定性成立' : '红'} |`,
  `| 换 seed | A／B 首 12 段：${seqA1.slice(0, 12).join('→')} ／ ${seqB.slice(0, 12).join('→')} | ${diffB ? '随种子变' : '红'} |`,
  '',
  '## ② 马尔可夫性（N=500 时段）',
  '',
  '| 量 | 值 |',
  '|---|---|',
  `| 相邻时段「天气相同」的比例（马尔可夫链） | **${pct(sameMarkov)}**（${String(seqA1.slice(1).filter((w, i) => w === seqA1[i]).length)}/${String(nAdj)}） |`,
  `| 独立抽样（同一平稳分布，Σp²） | **${pct(indepSame)}** |`,
  `| **倍数** | **${ratio.toFixed(2)}×** |`,
  `| 二项 z（H0＝独立） | ${z.toFixed(1)} |`,
  '',
  '## 平稳分布（冷启动的抽样分布，也是 ② 的对照组）',
  '',
  '| 天气 | 平稳分布 |',
  '|---|---|',
  ...WEATHER_NAMES.map((name) => `| ${name} | ${pct(stationary[name])} |`),
  `| 最常出现 | ${MARKOV_POPULAR} |`,
  '',
  '## 转移表（数据件原文；每行一句理由见 `app/data/weather-markov.json`）',
  '',
  `| 行＼列 | ${WEATHER_NAMES.join(' | ')} |`,
  `|---|${WEATHER_NAMES.map(() => '---').join('|')}|`,
  ...WEATHER_NAMES.map((from) => `| **${from}** | ${WEATHER_NAMES.map((to) => String(table.rows[from][to])).join(' | ')} |`),
  '',
  `⑦ 与 \`adapters/weather-inertia.ts\` 的 H75 矩阵逐格比对：${diffs.length === 0 ? '49/49 格相同' : diffs.join('；')}`,
  '',
].join('\n');
writeFileSync(join(OUT, 'markov.md'), markovMd, 'utf8');

const lineMd = [
  '# R77 · 世界行两模式原文（_tmp/r77/line.md）',
  '',
  '固定钟 `now=1797000000`（北京 2026-12-16 前后，中午）；种子 `r77-seed-A`；现实记录：城市＝杭州、天气＝雨、observedAt＝now−30。',
  '',
  '| 模式 | 世界行原文 | 来源 | 城市 |',
  '|---|---|---|---|',
  `| 同步=是（状态文件 \`world.sync:true\` ＋ 盘上有现实记录） | **${onReading.line?.text ?? '(无)'}** | weatherSource=${onReading.weatherSource}／syncSource=${onReading.syncSource} | ${String(onReading.city)} |`,
  `| 同步=否（\`world.sync:false\`） | **${offReading.line?.text ?? '(无)'}** | weatherSource=${offReading.weatherSource}／syncSource=${offReading.syncSource} | ${String(offReading.city)} |`,
  '| L0 表达层（同步=是） | `你们所在的地方：用户的位置：杭州；用户的天气：雨；现在：中午` | `core/prompt/l0.ts:renderL0` | 杭州 |',
  '| L0 表达层（同步=否） | `你们所在的地方：用户的天气：多云；现在：中午` | 同上 | — |',
  '',
  '## 进提示词第七段（真跑 `runSnapshotTurn`，`deps.worldLine` 交回同一行）',
  '',
  '| 模式 | `readings.s12.section` | s12 状态 |',
  '|---|---|---|',
  `| 同步=是 | **${turnSections.sync ?? '(无)'}** | produced |`,
  `| 同步=否 | **${turnSections.offline ?? '(无)'}** | produced |`,
  '',
  `③ 的一句：世界行里的天气用了盘上那条现实记录（\`weatherSource=reality\`），\`observedAt=${String(onReading.observedAt)}\`＝自家钟（固定钟）给的，不是 open-meteo 的 \`current.time\`（那条在夹具里是 \`2026-11-20T11:00\`，见 neg.md 的正身断言）。`,
  '',
  '④ 的一句：同步=否那一行**只有**用户那两段（`用户的天气：<天气>；现在：<时段>`，无位置段），`city=null`、正文里「杭州／浙江／城市：」0 次。',
  '',
  '〔R116／R117〕措辞改后（`DECISIONS-xinyun.md` #54 ＋ R117 人称）：世界行只描述**用户**（第三人称逐段标注），改前那种「她所处」的措辞已删；',
  '本件是 R77 的读数件，断言已随口径更新（见 `_tmp/r77/line.md`、`_tmp/r116/line.md` 与 `app/reports/REVIEW-R117-thirdperson.md`）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'line.md'), lineMd, 'utf8');

const pageMd = [
  '# R77 · 建档页改动（_tmp/r77/page.md）',
  '',
  '改的是 **一个构件**：`app/src/adapters/ui-api-mobile-form.ts:worldSectionHtml()`（手机页与 PC 壳共用同一份）。',
  '',
  '- 改前：自然环境 4 选 1 ＋ 人文环境 4 选 1（两个 `<select>`，两维**强制必选**）＋ 可选描述 ＋ 拒绝语行',
  '- 改后：**只留「与现实同步 是／否」一个单选组**（`name="world_sync"`，缺省「是」）；两个下拉与它们的拒绝语行一并删掉',
  '- 数据键位：`env_nature`／`env_civ` **保留**在 `app/data/parameters.json`，两条各加 `status:"废止"` ＋ `abolishedWhy`（引 §41 原话）',
  '',
  '## 机读判据（脚本打印的原文）',
  '',
  '```',
  `片段：env_nature 命中=${String(natHits)}  env_civ 命中=${String(civHits)}  <select> ${String((pageHtml.match(/<select/g) ?? []).length)} 个  name="world_sync" ${String(radioHits)} 个`,
  `整页：${String(fullPage.length)} B  env_nature 命中=${String((fullPage.match(/env_nature/g) ?? []).length)}  env_civ 命中=${String((fullPage.match(/env_civ/g) ?? []).length)}  <select> ${String((fullPage.match(/<select/g) ?? []).length)} 个  world_sync 出现 ${String((fullPage.match(/world_sync/g) ?? []).length)} 次`,
  '```',
  '',
  '## 页面片段原文（`worldSectionHtml()`）',
  '',
  '```html',
  pageHtml,
  '```',
  '',
  '## 截图',
  '',
  '本单**没有浏览器截图**：建档页是服务端渲染的 HTML 片段（无构建、无前端路由），本机也没有起浏览器；',
  '上面贴的是**渲染函数的逐字产物**＋机读计数。要看真页面：`node app/dist/cli/serve.js` 后打开建档页（本单未起服务）。',
  '',
  '## 已知漂移（如实登记）',
  '',
  '- `app/data/ui-shell-view.html`／`ui-shell-session.json` 是 `cli/ui-shell.ts` 的**产物**，里面还留着旧的两维下拉与读数（那是上一次实跑的快照）。',
  '  重新生成要跑整个壳（起本地服务＋真模型口），本单没跑 ⇒ **这两份读数文件比源码旧**，不冒充已更新。',
  '',
].join('\n');
writeFileSync(join(OUT, 'page.md'), pageMd, 'utf8');

const negMd = [
  '# R77 · 负控制与旧设定清除（_tmp/r77/neg.md）',
  '',
  '## ⑤ 转移表坏件必须装载期抛错并点名（不许默认均分）',
  '',
  ...negLines,
  '',
  '## ⑥ 产品提示词 grep「山地」「孤居」＝0',
  '',
  '语料（5 段，全部是**产品会送给模型的文本**）：',
  '1. `renderL0`（同步=是，带城市）',
  '2. `renderL0`（同步=否，无城市）',
  '3. `worldBriefOf(...).section`（世界事实行；**故意喂 nature=山地／civ=孤居** 看它进不进文本）',
  '4. `runSnapshotTurn` 的 `readings.s12.section`（同步=是）',
  '5. `runSnapshotTurn` 的 `readings.s12.section`（同步=否）',
  '',
  `| 词 | 命中段数 |`,
  `|---|---|`,
  `| 山地 | ${String(hits('山地'))} |`,
  `| 孤居 | ${String(hits('孤居'))} |`,
  `| 自然＝／人文＝／它像＝／她的日子＝ | ${String(promptCorpus.filter((text) => /自然＝|人文＝|它像＝|她的日子＝/.test(text)).length)} |`,
  '',
  '第 3 段是本条的**正身**：喂进去的两维是「山地×孤居」，而产出的世界事实行里一个字都不出现——',
  '即「两维不再进表达层与提示词」不是靠不喂，是靠**代码不拼**。',
  '',
  '## ③ 的正身：`observedAt` 只取自家钟（不读 API 的 `time`）',
  '',
  '`syncOnce` 注入固定钟（`1797000000`）＋夹具响应（`current.time = "2026-11-20T11:00"`）：',
  '',
  `- 记录 \`observedAt\`＝**${String(synced.observedAt)}**（＝固定钟），\`weather\`＝${String(synced.weather)}，\`source\`＝${synced.source}`,
  '- 若拿 API 的 `time` 当观测时刻，值会是 `2026-11-20T11:00` 对应的 epoch（与 1797000000 不同）⇒ 本条能区分。',
  '',
  '## ⑦ 与 H75 惯性矩阵逐格相同',
  '',
  `- ${diffs.length === 0 ? '49/49 格相同（数据件 `app/data/weather-markov.json` ＝ `adapters/weather-inertia.ts:WEATHER_TRANSITION_MATRIX`）' : diffs.join('；')}`,
  '',
  '## 未有负控制的两条（如实登记）',
  '',
  '- 建档页「是／否」开关**没有做端到端**（要起服务＋走 `/init/archive`→`/init/confirm`→`/turn`）；本单只核到「页面产物里两个下拉 0 命中、两个单选在、页脚本不再读两维」＋「状态文件 `world.sync` 被 `turnWorldLineOf` 读到并改变世界行」（line.md 两种模式）。',
  '',
].join('\n');
writeFileSync(join(OUT, 'neg.md'), negMd, 'utf8');

writeFileSync(join(OUT, 'readings.json'), JSON.stringify({ failed, rows: rowsOut, sameMarkov, indepSame, ratio, z, stationary, turnSections }, null, 1), 'utf8');
console.log(`\nR77 CHECK: ${String(rowsOut.filter((row) => row.ok).length)} PASS / ${String(rowsOut.filter((row) => !row.ok).length)} FAIL`);
process.exit(failed === 0 ? 0 : 1);
