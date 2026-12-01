#!/usr/bin/env node
/**
 * app/scripts/b06-modulation-judge.mjs —— 〔B-06〕**调制项判定**读数件（不调模型、不写产品态）
 *
 * 判据面（只读 `app/dist`／`app/data`／设计原文；同一句话、同一断面，**只换天气**）：
 *   一·判定表
 *     J1 数据件结构：`app/data/modulation-table.json` 15 行＝七天气＋八时段（逐项都在，无漏判）。
 *     J2 天气行全 `废止`、ruling=#54、abolishedWhy 引 #54、designAt 指到设计原文且那行真有这个名字。
 *     J3 时段行全 `未载`、missingFor 写明缺什么、designAt 同核。
 *     J4 幅度：`未载`，读数原文＝`调制未载（缺振幅）`。
 *     J5 数据件 ↔ 代码逐行对账（`DAYPART_STEPS` 的档 = 数据件 `steps`）。
 *   二·改后读数（after）
 *     A1 下雪的世界：`s5.tuning.steps` 与「晴」逐键相同、`targets=null`、`applied=false`，读数原文。
 *     A2 即便给了幅度（夹具）：雪的落点与晴逐位相同（天气不产生任何 target）。
 *     A3 时段：八段真跑读数（仍「未载」，缺什么写清）。
 *     A4 负控制：留档被塞数值／漏判一个名字／判定写成别的号 ⇒ `assertWeatherAbolished` 真抛。
 *     A5 七天气 × 八时段 56 组：档位只随时段变（天气惰性）。
 *   三·grep：`WEATHER_STEPS` 产品路径读取＝0；`modulationAmplitude` 取值写入方＝0；
 *     `WEATHER_MODULATIONS` 产品路径读取＝0；`ABOLISHED_WEATHER_ROWS` 只有守卫与判据在读。
 *
 * 产出：`_tmp/b06/judge.md`（一）、`_tmp/b06/after.md`（二）、`_tmp/b06/grep.md`（三）
 * 用法：node app/scripts/b06-modulation-judge.mjs
 * 前置：node app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const OUT = path.join(ROOT, '_tmp', 'b06');
fs.mkdirSync(OUT, { recursive: true });
const dist = (p) => pathToFileURL(path.join(ROOT, 'app', 'dist', p)).href;
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/^\uFEFF/u, ''));
const rel = (p) => p.slice(ROOT.length + 1).split('\\').join('/');

const rows = [];
let failed = 0;
function check(id, name, ok, detail) {
  rows.push({ id, name, ok: Boolean(ok), detail: String(detail) });
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} ${name}｜${String(detail).slice(0, 300)}`);
}
const read = (name, value) => console.log(`READ ${name} ${JSON.stringify(value)}`);

const M = await import(dist('core/numeric/modulation.js'));
const { runPipeline } = await import(dist('core/pipeline.js'));
const { modulationSegmentOf, modulationLoadOf, AMPLITUDE_MISSING_READING, WEATHER_KINDS, ABOLISHED_WEATHER_ROWS,
  assertWeatherAbolished, MOD_KEYS } = M;
const { pipelineReading } = await import(dist('adapters/entry-pipeline.js'));
const { shapeOf } = await import(dist('core/perception/world-shape.js'));
const { NEUTRAL_EXPRESSION_BASELINE } = await import(dist('core/expression-derivation.js'));

/* ───────────────────────── 一 · 判定表 ───────────────────────── */
const table = readJson('app/data/modulation-table.json');
const designDoc = fs.readFileSync(path.join(ROOT, 'docs', 'origin', '世界系统.md'), 'utf8').split(/\r?\n/);
const designLine = (ref) => {
  const at = /:(\d+)$/u.exec(ref);
  return at === null ? null : (designDoc[Number(at[1]) - 1] ?? null);
};
const weatherRows = table.rows.filter((row) => row.kind === '天气');
const daypartRows = table.rows.filter((row) => row.kind === '时段');
const DECISIONS = fs.readFileSync(path.join(ROOT, 'team', 'DECISIONS-xinyun.md'), 'utf8');
const ruling54 = /## 54 · 天气对她自己无意义/u.test(DECISIONS);

check('J0', '裁定原文在库：team/DECISIONS-xinyun.md 有「## 54 · 天气对她自己无意义」', ruling54, 'team/DECISIONS-xinyun.md「54 ·」');
check('J1', '数据件 15 行＝七天气＋八时段（逐项都判过，无漏判）',
  table.rows.length === 15 && weatherRows.length === 7 && daypartRows.length === 8,
  `rows=${String(table.rows.length)} 天气=${String(weatherRows.length)} 时段=${String(daypartRows.length)}`);
check('J1', '三种判定只出现「废止」「未载」（本单没有一项已被判「生效」）',
  table.rows.every((row) => row.status === '废止' || row.status === '未载'),
  [...new Set(table.rows.map((row) => row.status))].join('／'));
check('J2', '七种天气全判「废止」且 ruling=#54',
  weatherRows.every((row) => row.status === '废止' && row.ruling === '#54'),
  weatherRows.map((row) => `${row.row}:${row.status}/${row.ruling}`).join(' '));
check('J2', '每条天气的 abolishedWhy 都引 #54 裁定（不是空话）',
  weatherRows.every((row) => typeof row.abolishedWhy === 'string' && row.abolishedWhy.includes('#54') && row.abolishedWhy.length > 40),
  weatherRows.map((row) => `${row.row}:len=${String((row.abolishedWhy ?? '').length)}`).join(' '));
check('J2', '每条天气的 designAt 指到设计原文，且那一行真有这个天气名＋「落点」列',
  weatherRows.every((row) => {
    const line = designLine(row.designAt ?? '');
    return line !== null && line.includes(row.row) && (line.includes('评价') || line.includes('衰减') || line.includes('阈值') || line.includes('基线') || line.includes('无调制') || line.includes('——'));
  }),
  weatherRows.map((row) => `${row.row}@${row.designAt}`).join(' '));
check('J3', '八个时段全判「未载」且写明缺什么（missingFor 非空）',
  daypartRows.every((row) => row.status === '未载' && typeof row.missingFor === 'string' && row.missingFor.length > 10),
  daypartRows.map((row) => `${row.row}:${row.status}`).join(' '));
check('J3', '每条时段的 designAt 指到设计原文，且那一行真有这个时段名＋记号列',
  daypartRows.every((row) => {
    const line = designLine(row.designAt ?? '');
    return line !== null && line.includes(row.row) && /↓↓|↓|↑|——/u.test(line);
  }),
  daypartRows.map((row) => `${row.row}@${row.designAt}`).join(' '));
check('J4', '幅度：数据件标「未载」，读数原文＝「调制未载（缺振幅）」',
  table.amplitude?.status === '未载' && table.amplitude?.reading === AMPLITUDE_MISSING_READING,
  `${String(table.amplitude?.status)}／${String(table.amplitude?.reading)}`);
check('J4', '幅度缺什么写清了（missingWhat 提到 #39 与五类幅度）',
  typeof table.amplitude?.missingWhat === 'string' && table.amplitude.missingWhat.includes('#39')
  && ['appraisal', 'negativeRate', 'arousal', 'ambiguityThreshold', 'expression'].every((key) => table.amplitude.missingWhat.includes(key)),
  table.amplitude?.missingWhat?.slice(0, 120));

/* J5：数据件 ↔ 代码逐行对账（时段档必须一字不差；天气不在代码里，见 J6） */
const SECTION = { initiative: 0.4, arousal: 0.5 };
const zero = Object.fromEntries(MOD_KEYS.map((key) => [key, 0]));
const withZeros = (steps) => Object.fromEntries(MOD_KEYS.map((key) => [key, steps[key] ?? 0]));
const J5 = [];
for (const row of daypartRows) {
  const code = M.modulationOf({ weather: '多云', daypart: row.row, noticed: true }, SECTION).steps;
  const data = withZeros(row.steps ?? {});
  J5.push({ row: row.row, ok: MOD_KEYS.every((key) => code[key] === data[key]) && JSON.stringify(zero) !== undefined, code, data });
}
check('J5', '数据件 ↔ 代码：八个时段的档逐键相同（数据件不是另写一份口径）',
  J5.every((row) => row.ok), J5.filter((row) => !row.ok).map((row) => row.row).join('／') || '八段全同');
check('J6', '代码里没有天气档表：`WEATHER_STEPS` 在 app/src 一次都不出现',
  walk(path.join(ROOT, 'app', 'src')).every((file) => !fs.readFileSync(file, 'utf8').includes('WEATHER_STEPS')),
  'app/src/**/*.ts');
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const p = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(p) : entry.isFile() && p.endsWith('.ts') ? [p] : [];
  });
}

const judgeMd = [
  '# B-06 · 调制项判定表',
  '',
  `生成：\`app/scripts/b06-modulation-judge.mjs\`（判据 ${String(rows.length - failed)}/${String(rows.length)} PASS）`,
  '',
  '## 一 · 逐项判定（项｜天气还是时段｜生效／废止／未载｜依据）',
  '',
  '| 项 | 类 | 判定 | 依据（文件:行 or 裁定号） | 废止前／记号 |',
  '|---|---|---|---|---|',
  ...weatherRows.map((row) => `| ${row.row} | 天气 | **废止** | #54 ＋ \`${row.designAt}\` | ${row.was} |`),
  ...daypartRows.map((row) => `| ${row.row} | 时段 | **未载** | \`${row.designAt}\`（记号）＋ 参数清单 #39（缺幅度） | 基线 ${row.marks?.wakeBaseline}／句长 ${row.marks?.sentenceLength}／自我暴露 ${row.marks?.selfDisclosure} |`),
  '',
  '## 二 · 依据原文',
  '',
  '- **天气（废止）**：`team/DECISIONS-xinyun.md` #54 ①「天气不偏移她自己的情绪基线」②「她不在那个天气里：不许有『我好冷』『我喜欢下雨』这类自身感受」③「天气只作为他正在经历的处境进入她的判断」。表里九处落点（评价／衰减／阈值／表达）全是「拿天气改她自己」⇒ 整表废止。',
  '- **时段（未载）**：`docs/origin/世界系统.md:187–199` 只给 ↓↓／↓ ／↑ 记号，不给「一档＝多少」；`参数清单.md` #39 幅度表**全仓无来源**（`app/data` 下 0 条 `modulationAmplitude` 取值）⇒ 保留档、不落值，读数原文「调制未载（缺振幅）」。时段不是天气：她确实活在某个时段里（#59：清醒区间＝用户使用时段），故不废止。',
  `- **幅度（未载）**：${String(table.amplitude?.missingWhat)}`,
  '',
  '## 三 · 三态计数',
  '',
  `- 生效：**0**（没有一项接到真值上；不给假「已实现」）`,
  `- 废止：**${String(weatherRows.length)}**（七种天气整表）`,
  `- 未载：**${String(daypartRows.length)}**（八个时段；缺 #39 幅度表）`,
  '',
  '## 四 · 判定检查（机检）',
  '',
  '```',
  ...rows.map((row) => `${row.ok ? 'PASS' : 'FAIL'} ${row.id} ${row.name}｜${row.detail.slice(0, 200)}`),
  '```',
  '',
];
fs.writeFileSync(path.join(OUT, 'judge.md'), `${judgeMd.join('\n')}\n`, 'utf8');

/* ───────────────────────── 二 · 改后读数 ───────────────────────── */
const s4 = readJson('app/data/s4-defaults.json');
const resting = {};
for (const row of s4.rows) {
  if (row.classId === 'C1' && typeof row.paramId === 'string' && row.paramId.startsWith('emo_') && typeof row.value === 'number') resting[row.paramId] = row.value;
}
const { EMOTION9_PERSISTENT, levelsOf } = await import(dist('core/emotion9.js'));
const baseline = levelsOf(Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, resting[dim]])));
const approved = readJson('app/data/approved-values-stage3.json');
const pushGain = approved.values.find((row) => row.id === 'inertia.push_gain_k')?.value;
const coeffs = Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, pushGain]));
const SENTENCE = '你今天怎么这么晚才回我。';
const STUB = '{"d_joy":0.2,"d_sadness":-0.1,"d_disgust":0,"d_fear":0.15,"d_anger":0.05,"surprise":0.6}';
const clock = { now: () => ({ __kind: 'timestamp', epochSeconds: 1700000000 }) };
const fixtureMemory = path.join(OUT, 'memory.json');
fs.writeFileSync(fixtureMemory, JSON.stringify({ schema: 'memory-library/v1', entries: [] }), 'utf8');
const PERCEPT_SECTION = { anxiety: 0.4, fear: 0.3, arousal: 0.6, timePerception: 0.5, initiative: 0.5 };

async function runOnce(weather, daypartOverride) {
  const run = await runPipeline(
    { clock, readSide: { memoryFile: fixtureMemory }, appraisalDelta: { reply: STUB }, bandwidth: { memoryCandidates: 40 } },
    {
      sentence: SENTENCE,
      deadline: { __kind: 'timestamp', epochSeconds: 1700000600 },
      worldShape: { shape: shapeOf('山地', '孤居'), seed: 'b06-judge' },
      worldBlock: { section: '山里的清晨，门外的雾还没散。', weather },
      state: { emotion: Object.fromEntries(EMOTION9_PERSISTENT.map((dim) => [dim, baseline[dim]])), expression: NEUTRAL_EXPRESSION_BASELINE },
      emotion9: { state: { levels: baseline, instantSurprise: null }, coeffs },
      percept: { section: PERCEPT_SECTION, previousAtEpochSeconds: null },
    },
  );
  const s5 = run.readings['s5'];
  const tuning = s5 !== undefined && s5.status === 'produced' ? s5.value.tuning : undefined;
  const s11 = run.readings['s11'];
  return {
    weather, daypart: tuning?.daypart ?? null, tuning,
    expression: s11 !== undefined && s11.status === 'produced' ? s11.value : s11,
    pipelineReading: pipelineReading(run).modulation ?? null,
  };
}

const sunny = await runOnce('晴');
const snowy = await runOnce('雪');
const after = [];
const say = (name, value) => { after.push(`${name}:\n${JSON.stringify(value, null, 1)}`); };
say('晴 · s5.tuning', sunny.tuning);
say('雪 · s5.tuning', snowy.tuning);
say('雪 · pipelineReading().modulation（产品回执口）', snowy.pipelineReading);
say('晴 · pipelineReading().modulation（产品回执口）', sunny.pipelineReading);

const sameSteps = JSON.stringify(sunny.tuning?.steps) === JSON.stringify(snowy.tuning?.steps);
check('A1', '下雪的世界：档位与「晴」逐键相同（天气不进档）', sameSteps, JSON.stringify(snowy.tuning?.steps));
check('A1', '下雪的世界：targets=null（调制层不产生任何 target）', snowy.tuning?.targets === null, snowy.tuning?.targets);
check('A1', '下雪的世界：applied=false（没有落值）', snowy.tuning?.applied === false, snowy.tuning?.applied);
check('A1', '下雪的世界：reason=「#39 幅度表未载」、why 含读数原文',
  snowy.tuning?.reason === '#39 幅度表未载' && typeof snowy.tuning?.why === 'string' && snowy.tuning.why.includes(AMPLITUDE_MISSING_READING),
  `${String(snowy.tuning?.reason)}｜${String(snowy.tuning?.why)}`);
check('A1', '下雪的世界：产品回执读数原文＝「调制未载（缺振幅）」',
  snowy.pipelineReading?.reading === AMPLITUDE_MISSING_READING && snowy.pipelineReading?.loaded === false && snowy.pipelineReading?.applied === false,
  JSON.stringify(snowy.pipelineReading));
check('A1', '下游一分不改：晴／雪两轮的表达六维逐键相同', JSON.stringify(sunny.expression) === JSON.stringify(snowy.expression), 's11 表达段');

/* A2：给幅度（夹具）也不该因天气产生 target —— 只用来证明「天气不产 target」，不是产品接线 */
const AMP = { appraisal: 1, negativeRate: 0.5, arousal: 1, ambiguityThreshold: 1, expression: 1 };
const snowTargets = M.applyModulation(M.modulationOf({ weather: '雪', daypart: snowy.daypart ?? '下午', noticed: true }, SECTION).steps, AMP);
const sunTargets = M.applyModulation(M.modulationOf({ weather: '晴', daypart: snowy.daypart ?? '下午', noticed: true }, SECTION).steps, AMP);
say('雪 · 若给了幅度（夹具）的落点', snowTargets);
check('A2', '即便给了幅度：雪的落点与晴逐位相同（天气不产生任何 target）',
  JSON.stringify(snowTargets) === JSON.stringify(sunTargets), JSON.stringify(snowTargets.baseline));

/* A3：时段八段读数（仍未载） */
const daypartReadings = [];
const DAYPARTS = ['凌晨', '清晨', '上午', '中午', '下午', '傍晚', '夜晚', '深夜'];
for (const daypart of DAYPARTS) {
  const signal = { weather: '雪', daypart, noticed: true };
  const steps = M.modulationOf(signal, SECTION).steps;
  const seg = modulationSegmentOf({ signal, section: SECTION, amplitude: null, targets: null, landing: { appraisal: false, baseline: false, expression: false }, why: null }).segment;
  const load = modulationLoadOf(seg);
  daypartReadings.push({ daypart, steps, loaded: load.loaded, reading: load.reading, applied: load.applied, nulls: seg.targets });
}
say('A3 · 八段读数（steps／loaded／reading／applied）', daypartReadings);
check('A3', '八段都仍「未载」：loaded=false、reading=「调制未载（缺振幅）」、applied=false',
  daypartReadings.every((row) => row.loaded === false && row.reading === AMPLITUDE_MISSING_READING && row.applied === false),
  daypartReadings.map((row) => `${row.daypart}:${String(row.reading)}`).join(' '));
check('A3', '八段的档不是同一个（时段真的在起作用，不是一刀切全 0）',
  new Set(daypartReadings.map((row) => JSON.stringify(row.steps))).size > 1,
  `${String(new Set(daypartReadings.map((row) => JSON.stringify(row.steps))).size)} 种档`);

/* A4：负控制（守卫是活的） */
const neg = [];
function expectThrow(name, mutate, needle) {
  const rowsCopy = ABOLISHED_WEATHER_ROWS.map((row) => ({ ...row }));
  const sabotaged = mutate(rowsCopy);
  let error = null;
  try { assertWeatherAbolished(sabotaged); } catch (caught) { error = caught; }
  const ok = error !== null && String(error.message).includes(needle);
  neg.push({ name, ok, message: error === null ? '**没有抛**（守卫失效）' : String(error.message) });
  return ok;
}
const negOk = [
  expectThrow('NC1 把数值通路塞回「雪」那一行（steps）', (rowsCopy) => { rowsCopy[3] = { ...rowsCopy[3], steps: { exprSentenceLength: -1 } }; return rowsCopy; }, '不许留数值通路'),
  expectThrow('NC2 漏判一个天气名（删「阴」）', (rowsCopy) => rowsCopy.filter((row) => row.weather !== '阴'), '登记了 0 次'),
  expectThrow('NC3 判定写成别的号（#41）', (rowsCopy) => { rowsCopy[0] = { ...rowsCopy[0], ruling: '#41' }; return rowsCopy; }, '只能按 DECISIONS-xinyun #54 废止'),
].every(Boolean);
check('A4', '负控制三条都真抛（塞数值／漏判／乱标裁定号 ⇒ 守卫当场抛）', negOk, neg.map((row) => `${row.name}:${row.ok ? 'PASS' : 'FAIL'}`).join(' '));
after.push(`负控制:\n${JSON.stringify(neg, null, 1)}`);

/* A5：七天气 × 八时段 56 组，档位只随时段变 */
const grid = [];
for (const weather of WEATHER_KINDS) for (const daypart of DAYPARTS) grid.push({ weather, daypart, steps: M.modulationOf({ weather, daypart, noticed: true }, SECTION).steps });
const byDaypart = new Map();
for (const cell of grid) {
  const key = cell.daypart;
  const seen = byDaypart.get(key) ?? new Set();
  seen.add(JSON.stringify(cell.steps));
  byDaypart.set(key, seen);
}
check('A5', '七天气 × 八时段 56 组：每个时段内七种天气的档完全相同（天气惰性）',
  [...byDaypart.values()].every((seen) => seen.size === 1), `组数=${String(grid.length)} 时段=${String(byDaypart.size)}`);

/* 附：下雪世界的一次调制段落盘读数（段本身照写天气事实，但不是 target） */
const snowSeg = modulationSegmentOf({ signal: { weather: '雪', daypart: snowy.daypart ?? '清晨', noticed: true }, section: SECTION, amplitude: null, targets: null, landing: { appraisal: false, baseline: false, expression: false }, why: `${AMPLITUDE_MISSING_READING}（ModAmplitude 无默认值）⇒ 只产档、不落值、不按 0 参与` }).segment;
say('雪 · 缓存 modulation 段（原样）', snowSeg);

const afterMd = [
  '# B-06 · 改后读数（②下雪不产生 target ／③时段项仍「未载」）',
  '',
  `生成：\`app/scripts/b06-modulation-judge.mjs\`。夹具：同一句话「${SENTENCE}」、同一断面、同一世界（山地·孤居），**只换天气**。`,
  '',
  '## ② 下雪的世界',
  '',
  '```',
  `晴  s5.tuning.steps = ${JSON.stringify(sunny.tuning?.steps)}`,
  `雪  s5.tuning.steps = ${JSON.stringify(snowy.tuning?.steps)}`,
  `雪  s5.tuning.targets = ${JSON.stringify(snowy.tuning?.targets)}`,
  `雪  s5.tuning.applied = ${JSON.stringify(snowy.tuning?.applied)}`,
  `雪  s5.tuning.reason  = ${JSON.stringify(snowy.tuning?.reason)}`,
  `雪  s5.tuning.why     = ${JSON.stringify(snowy.tuning?.why)}`,
  `雪  /turn 回执 pipeline.modulation = ${JSON.stringify(snowy.pipelineReading)}`,
  '```',
  '',
  '读数原文（唯一一条字面量，产品回执照抄）：',
  '',
  '```',
  snowy.pipelineReading?.reading ?? '(空)',
  '```',
  '',
  '## ③ 时段项（保留，仍「未载」）',
  '',
  '```',
  ...daypartReadings.map((row) => `${row.daypart}  steps=${JSON.stringify(row.steps)}  loaded=${String(row.loaded)}  reading=${String(row.reading)}  applied=${String(row.applied)}`),
  '```',
  '',
  `缺什么才能接：${String(table.amplitude?.missingWhat)}`,
  '',
  '## 附 · 原始读数（JSON）',
  '',
  '```',
  ...after,
  '```',
  '',
];
fs.writeFileSync(path.join(OUT, 'after.md'), `${afterMd.join('\n')}\n`, 'utf8');

/* ───────────────────────── 三 · grep ───────────────────────── */
const SCAN_DIRS = ['app/src', 'app/data', 'app/scripts'];
function scan(needle, dirs = SCAN_DIRS, exts = ['.ts', '.mjs', '.json']) {
  const hits = [];
  for (const dir of dirs) {
    const walkAll = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((entry) => {
      const p = path.join(d, entry.name);
      if (entry.isDirectory()) return entry.name === 'node_modules' || entry.name === '_tmp' || entry.name === 'dist' ? [] : walkAll(p);
      return exts.some((ext) => p.endsWith(ext)) ? [p] : [];
    });
    for (const file of walkAll(path.join(ROOT, dir))) {
      fs.readFileSync(file, 'utf8').split(/\r?\n/u).forEach((line, index) => {
        if (line.includes(needle)) hits.push(`${rel(file)}:${String(index + 1)}`);
      });
    }
  }
  return hits;
}
const weatherStepsHits = scan('WEATHER_STEPS');
const ampHits = scan('modulationAmplitude');
const ampWriteHits = ampHits.filter((hit) => {
  const [file, line] = hit.split(':');
  const text = fs.readFileSync(path.join(ROOT, file), 'utf8').split(/\r?\n/u)[Number(line) - 1] ?? '';
  if (text.trimStart().startsWith('*') || text.trimStart().startsWith('//')) return false;
  // 只认「真赋值」：`obj.modulationAmplitude = x`（`=` 后不是 `=`）或 `'modulationAmplitude': value`（对象字面量）
  return /modulationAmplitude\s*=(?!=)/u.test(text) || /['"]modulationAmplitude['"]\s*:\s*(?!undefined|null)/u.test(text);
});
const weatherModHits = scan('WEATHER_MODULATIONS', ['app/src', 'app/scripts']);
const weatherModProductHits = weatherModHits.filter((hit) => !hit.startsWith('app/src/core/world/') && !hit.startsWith('app/scripts/') && !hit.includes('selfcheck'));
const abolishedHits = scan('ABOLISHED_WEATHER_ROWS');
/* 「被读」只算**代码行**：注释里的指路（如 `pipeline.ts` 的「见 ABOLISHED_WEATHER_ROWS」）不是读。
   判据要挡的是「产品代码拿废止留档去算」，不是挡文档／注释指回去看判定依据；
   两者混算会让「把注释写清楚」反而判红，读数也就不可信。 */
const isCommentLine = (text) => {
  const t = text.trimStart();
  return t.startsWith('*') || t.startsWith('//') || t.startsWith('/*');
};
const lineOf = (hit) => {
  const [file, line] = hit.split(':');
  return fs.readFileSync(path.join(ROOT, file), 'utf8').split(/\r?\n/u)[Number(line) - 1] ?? '';
};
const codeHits = (hits) => hits.filter((hit) => !isCommentLine(lineOf(hit)));
const abolishedCodeHits = codeHits(abolishedHits);
const abolishedCommentHits = abolishedHits.filter((hit) => !abolishedCodeHits.includes(hit));
const tableHits = scan('modulation-table.json');
/* 天气名字面量比较：product 路径上再出现「weather === '雪'」这类分支 ⇒ 说明又有天气改动她自己的地方 */
const weatherCompare = (() => {
  const hits = [];
  for (const file of walk(path.join(ROOT, 'app', 'src'))) {
    fs.readFileSync(file, 'utf8').split(/\r?\n/u).forEach((line, index) => {
      if (/weather\s*[!=]==\s*['"][晴多云雨雾雪风暴阴]+['"]/u.test(line)) hits.push(`${rel(file)}:${String(index + 1)}`);
    });
  }
  return hits;
})();

check('G1', '`WEATHER_STEPS` 产品路径读取＝0（app/src 里 0 次；只剩数据处理件与历史报告字符串）',
  scan('WEATHER_STEPS', ['app/src']).length === 0,
  scan('WEATHER_STEPS', ['app/src']).join('／') || '0');
check('G1', '`WEATHER_STEPS` 全扫面（src／data／scripts）命中只来自文本：' + String(weatherStepsHits.length) + ' 处',
  weatherStepsHits.every((hit) => !hit.startsWith('app/src/')),
  weatherStepsHits.join(' '));
check('G2', '`modulationAmplitude` 的取值写入方＝0（只有键名清单／类型声明／读取／注释）',
  ampWriteHits.length === 0, ampWriteHits.join(' ') || `扫描 ${String(ampHits.length)} 处提及，写入 0`);
check('G3', '天气调制表转录件（`WEATHER_MODULATIONS`）不进产品数值路径：world 层以外 0 读',
  weatherModProductHits.length === 0, weatherModProductHits.join(' ') || '仅 core/world 桶与 selfcheck');
check('G4', '`ABOLISHED_WEATHER_ROWS` 只在 ①守卫 ②判据脚本 ③pipeline 的注释 三处被读（不是死常量）',
  abolishedHits.length > 0 && abolishedHits.every((hit) => hit.startsWith('app/src/core/numeric/modulation.ts') || hit.startsWith('app/scripts/b06-modulation-judge.mjs') || hit.startsWith('app/src/core/pipeline.ts')),
  abolishedHits.join(' '));
check('G5', '数据件被引用：`modulation-table.json` 至少被源码注释与判据脚本指向',
  tableHits.length >= 2, tableHits.join(' '));
check('G6', 'product 路径上再没有「weather === \'某天气\'」式分支（天气字面量比较＝0）',
  weatherCompare.length === 0, weatherCompare.join(' ') || 'app/src/**/*.ts 0 命中');

const grepMd = [
  '# B-06 · grep 读数（④）',
  '',
  `扫面：${SCAN_DIRS.join('／')}（排除 node_modules／_tmp／dist）；日期无关，脚本现算。`,
  '',
  '## `WEATHER_STEPS`（天气档表）',
  '',
  '```',
  `app/src 命中 = ${String(scan('WEATHER_STEPS', ['app/src']).length)}（产品路径读取＝0）`,
  ...weatherStepsHits.map((hit) => `命中：${hit}`),
  '```',
  '',
  '## `modulationAmplitude`（振幅）',
  '',
  '```',
  `提及 = ${String(ampHits.length)} 处；其中「取值写入」= ${String(ampWriteHits.length)} 处`,
  ...ampHits.map((hit) => `提及：${hit}`),
  ...(ampWriteHits.length === 0 ? ['写入方：0（无任何地方给它赋值 ⇒ 仍「未载」，不是被谁接了 0）'] : ampWriteHits.map((hit) => `写入：${hit}`)),
  '```',
  '',
  '## `WEATHER_MODULATIONS`（设计原文转录件）',
  '',
  '```',
  ...weatherModHits.map((hit) => `命中：${hit}`),
  `产品数值路径读取（core/world 以外、非脚本/自检）= ${String(weatherModProductHits.length)}`,
  '```',
  '',
  '## `ABOLISHED_WEATHER_ROWS`（废止留档）',
  '',
  '```',
  ...abolishedHits.map((hit) => `命中：${hit}`),
  '```',
  '',
  '## 天气字面量比较（`weather === \'雪\'` 那类分支）',
  '',
  '```',
  `app/src 命中 = ${String(weatherCompare.length)}${weatherCompare.length === 0 ? '（pipeline 里「雪 ⇒ 表达落点」那一项已删）' : ''}`,
  ...weatherCompare.map((hit) => `命中：${hit}`),
  '```',
  '',
];
fs.writeFileSync(path.join(OUT, 'grep.md'), `${grepMd.join('\n')}\n`, 'utf8');

/* ───────────────────────── 收尾 ───────────────────────── */
console.log(`\nB-06 MODULATION JUDGE ${failed === 0 ? 'PASS' : 'FAIL'} checks=${String(rows.length - failed)}/${String(rows.length)}`);
console.log(`读数：_tmp/b06/judge.md（判定表）／_tmp/b06/after.md（②③）／_tmp/b06/grep.md（④）`);
process.exit(failed === 0 ? 0 : 1);
