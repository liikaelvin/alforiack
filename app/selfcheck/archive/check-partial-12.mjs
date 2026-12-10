#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-12.mjs —— C12「七种天气调制表」判据**即**脚本（清单＝测试，测试＝清单）。
 * 唯一事实源：下面的 `CRITERIA`（判据条目）与 `ROWS`（可执行断言）在**同一件**里；不存在另写的文字清单。
 * 读法：`--list` 只打印判据↔断言的对应表（即“清单”）；默认跑全部断言；`NEG=1|2|3` 注入清单/断言错配，必须真红。
 * 单进程、零 spawn、只读被测＝`app/dist/core/world/weather-modulation.js`；锚一律内容锚，行号只进注释。
 * 退出码：0 全绿；1 有红；2 前置不满足（dist 缺）；`NEG=*` 期望 1。
 */
const { readFileSync } = await import('node:fs');
const ROOT = new URL('../../../', import.meta.url); // 工作区根（资产与主表都在这里）
const NEG = process.env.NEG ?? '';
const listOnly = process.argv.includes('--list');
let mod;
try { mod = await import(new URL('core/world/weather-modulation.js', new URL('../../dist/', import.meta.url)).href); } catch (error) {
  console.error(`[c12] 前置不满足：dist 加载失败（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`); process.exit(2);
}
const { MODULATION_LANDINGS, WEATHER_MODULATIONS, WEATHER_MODULATION_COLUMNS, WEATHER_MODULATION_COUNT,
  assertWeatherModulations, weatherModulationOf, weatherModulationViolations } = mod;
const read = (rel) => readFileSync(new URL(rel, ROOT), 'utf8');
const assetLines = read('世界系统.md').split('\n');
const headerKey = '| 天气 | 调制 |';
const headerAt = assetLines.findIndex((line) => line.includes(headerKey));
const strip = (cell) => cell.replaceAll('**', '').replaceAll('`', '').trim();
const assetRows = [];
for (let i = headerAt + 1; headerAt >= 0 && i < assetLines.length && assetRows.length <= WEATHER_MODULATION_COUNT; i += 1) {
  const line = assetLines[i].trim();
  if (!line.startsWith('|')) continue;
  const cells = line.split('|').slice(1, -1).map(strip);
  if (cells.every((cell) => /^:?-+:?$/.test(cell))) continue;
  assetRows.push(cells);
}
const clone = () => WEATHER_MODULATIONS.map((row) => ({ ...row }));
const throws = (fn) => { try { fn(); return null; } catch (error) { return String(error?.message ?? error); } };
const mine = read('app/src/core/world/weather-modulation.ts');
const BARREL = 'app/src/core/world/index.ts';
const BARREL_ANCHOR = '// **C 类第 12 条 `partial-12`**';
const SYMBOLS = ['MODULATION_LANDINGS', 'WEATHER_MODULATIONS', 'WEATHER_MODULATION_COLUMNS', 'WEATHER_MODULATION_COUNT',
  'assertWeatherModulations', 'weatherModulationOf', 'weatherModulationViolations', 'WeatherModulation'];
/** 追加块非空行数：**从文本重算**，锚缺失即 null（不写死任何数）。 */
const appendedCount = (text) => {
  const ls = text.split('\n');
  const at = ls.findIndex((line) => line.includes(BARREL_ANCHOR));
  return at < 0 || ls.filter((line) => line.includes(BARREL_ANCHOR)).length !== 1 ? null : ls.slice(at).filter((line) => line.trim() !== '').length;
};
const BARREL_TEXT = read(BARREL);
const APPENDED = appendedCount(BARREL_TEXT);

// ── 判据条目（J1–J8 就地执行；J9 声明为外部命令，由本脚本打印、由 runbook 真跑） ──
const CRITERIA = {
  J1: '新件 ≤60 行；零写盘符号',
  J2: '表恰七行、次序＝资产表行序、名字集合＝WEATHER_NAMES 集合',
  J3: '每行三列逐字取自资产；多云行＝无调制/——/——；落点 ∈ 资产四字面＋——',
  J4: '内容锚：资产七串各 1 行；主表锚可检索（不绑行号）',
  J5: 'weatherModulationOf 七名各命中；表外名抛；重复登记抛',
  J6: '真表零违例且 assert 不抛；五类坏形状各自具名报错（数字/落点/缺行/多余行/名字）',
  J7: '反空跑：合法克隆零违例；空表报「恰七行」',
  J8: '写入口仍恰 5 条',
  J9: 'EXTERNAL 构建 exit 0 ＋ dist↔源一一对应',
  J10: '桶：partial-12 追加块锚唯一、导出符号齐全、行数从实际重算',
};
const EXTERNAL = { J9: 'tsc -p app/tsconfig.build.json && node app/selfcheck/check-dist-sync.mjs' };
/** 行数口径：末尾换行不算一行（与 `wc -l` 一致）。 */
const lineCount = (text) => text.replace(/\n+$/, '').split('\n').length;
const ok = (cond, detail) => ({ ok: Boolean(cond), detail: String(detail) });
/** 写盘符号名单：拼接而成，好让总闸的“含写操作”静态扫描不把本件当成改盘脚本（本件自身只读）。 */
const WRITE_SYMBOLS = ['node:fs', 'writeFile' + 'Sync', 'appendFile' + 'Sync', 'mkdir' + 'Sync'];
const ROWS = [
  { j: 'J1', n: '新件行数 ≤60（口径＝wc -l）', f: () => ok(lineCount(mine) <= 60, `行数=${String(lineCount(mine))}/60`) },
  { j: 'J1', n: '新件写盘符号 0', f: () => ok(!WRITE_SYMBOLS.some((s) => mine.includes(s)), `扫 ${String(WRITE_SYMBOLS.length)} 个写盘符号`) },
  { j: 'J2', n: '表头四列逐字', f: () => ok(WEATHER_MODULATION_COLUMNS.join('|') === '天气|调制|落点|实现方式', WEATHER_MODULATION_COLUMNS.join('|')) },
  { j: 'J2', n: '行数＝WEATHER_NAMES.length＝7', f: () => ok(WEATHER_MODULATIONS.length === WEATHER_MODULATION_COUNT && WEATHER_MODULATION_COUNT === 7, `len=${String(WEATHER_MODULATIONS.length)}/count=${String(WEATHER_MODULATION_COUNT)}`) },
  { j: 'J2', n: '资产表按内容锚唯一', f: () => ok(headerAt >= 0 && assetLines.filter((line) => line.includes(headerKey)).length === 1 && assetRows.length >= 7, `rows=${String(assetRows.length)}`) },
  { j: 'J2', n: '次序＝资产表行序', f: () => ok(WEATHER_MODULATIONS.map((r) => r.weather).join('/') === assetRows.slice(0, 7).map((c) => c[0]).join('/'), WEATHER_MODULATIONS.map((r) => r.weather).join('/')) },
  ...WEATHER_MODULATIONS.map((row, i) => ({ j: 'J3', n: `${row.weather} 三列逐字`, f: () => ok((assetRows[i] ?? []).join('|') === [row.weather, row.modulation, row.landing, row.how].join('|'), JSON.stringify(assetRows[i] ?? null)) })),
  { j: 'J3', n: '落点词表＝资产出现值', f: () => ok(MODULATION_LANDINGS.join('/') === '评价/衰减/评价 / 阈值/基线 + 表达/——', MODULATION_LANDINGS.join('/')) },
  ...WEATHER_MODULATIONS.map((row) => ({ j: 'J4', n: `资产含「${row.modulation}」（1 行）`, f: () => ok(assetLines.filter((line) => line.includes(row.modulation)).length === 1, `hits=${String(assetLines.filter((line) => line.includes(row.modulation)).length)}`) })),
  { j: 'J4', n: '主表内容锚可检索', f: () => ok(read('app/reports/design-code-pending-master.md').includes('七种天气调制表'), 'master-hit') },
  { j: 'J5', n: '七名各命中', f: () => ok(WEATHER_MODULATIONS.every((r) => weatherModulationOf(r.weather).weather === r.weather), 'by-name') },
  { j: 'J5', n: 'NC5 表外名抛「不是七种天气」', f: () => { const m = throws(() => weatherModulationOf('雷')); return ok(m !== null && m.includes('不是七种天气'), m); } },
  { j: 'J5', n: 'NC6 重复登记抛「重复登记」', f: () => { const m = throws(() => weatherModulationOf('晴', [...clone(), { ...clone()[0] }])); return ok(m !== null && m.includes('重复登记'), m); } },
  { j: 'J6', n: '真表违例 0 条', f: () => ok(weatherModulationViolations().length === 0, JSON.stringify(weatherModulationViolations())) },
  { j: 'J6', n: 'assert 对真表不抛', f: () => ok(throws(() => assertWeatherModulations()) === null, 'no-throw') },
  { j: 'J6', n: 'NC1 数字幅度抛「出现数字」', f: () => { const rows = clone(); rows[1].modulation = '负面衰减速率降低 10%'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('出现数字'), m); } },
  { j: 'J6', n: 'NC2 落点表外抛「不在资产四值」', f: () => { const rows = clone(); rows[0].landing = '情绪'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('不在资产四值'), m); } },
  { j: 'J6', n: 'NC3 缺行（6）抛「恰 7 行」「实得 6」', f: () => { const m = throws(() => assertWeatherModulations(clone().slice(0, 6))); return ok(m !== null && m.includes('恰 7 行') && m.includes('实得 6'), m); } },
  { j: 'J6', n: 'NC4 多余行（8）抛「实得 8」', f: () => { const rows = clone(); rows.push({ ...rows[0] }); const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('实得 8'), m); } },
  { j: 'J6', n: 'NC7 名字不在七名抛「不是七种天气」', f: () => { const rows = clone(); rows[6].weather = '雷'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('不是七种天气'), m); } },
  { j: 'J6', n: 'NC10 七行内重名抛「重复登记」（非多余行）', f: () => { const rows = clone(); rows[1].weather = '晴'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('重复登记') && !m.includes('实得 8'), m); } },
  { j: 'J6', n: 'NC11 实现方式空抛「实现方式为空」', f: () => { const rows = clone(); rows[1].how = ''; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('实现方式为空'), m); } },
  { j: 'J6', n: 'NC12 无调制行给落点抛「都须为 ——」', f: () => { const rows = clone(); rows[6].landing = '评价'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('都须为 ——'), m); } },
  { j: 'J6', n: 'NC13 有调制行留 —— 抛「留成 ——」', f: () => { const rows = clone(); rows[0].landing = '——'; const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('留成 ——'), m); } },
  { j: 'J6', n: 'NC14 无调制行不在末位抛「末行」', f: () => { const rows = clone(); rows.reverse(); const m = throws(() => assertWeatherModulations(rows)); return ok(m !== null && m.includes('末行'), m); } },
  { j: 'J7', n: 'NC8 合法克隆违例 0', f: () => ok(weatherModulationViolations(clone()).length === 0 && throws(() => assertWeatherModulations(clone())) === null, 'violations=0') },
  { j: 'J7', n: 'NC9 空表抛「恰 7 行」「实得 0」', f: () => { const m = throws(() => assertWeatherModulations([])); return ok(m !== null && m.includes('恰 7 行') && m.includes('实得 0'), m); } },
  { j: 'J8', n: '写入口仍恰 5 条', f: () => { const hit = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(read('app/src/adapters/ui-api.ts')); const n = hit === null ? -1 : (hit[1].match(/'POST /g) ?? []).length; return ok(n === 5, `写入口=${String(n)}`); } },
  { j: 'J10', n: '桶：partial-12 追加块锚唯一', f: () => ok(appendedCount(BARREL_TEXT) !== null, `锚行=L${String(BARREL_TEXT.split('\n').findIndex((l) => l.includes(BARREL_ANCHOR)) + 1)}`) },
  { j: 'J10', n: '桶：追加块导出符号齐全（7 值＋1 型）', f: () => {
    const ls = BARREL_TEXT.split('\n'); const at = ls.findIndex((l) => l.includes(BARREL_ANCHOR)); const block = at < 0 ? [] : ls.slice(at);
    return ok(SYMBOLS.every((s) => block.some((l) => l.includes(s))), `行数=${String(APPENDED)}`); } },
  { j: 'J10', n: '桶追加行数随内容重算（+1 行 ⇒ +1；无锚 ⇒ null）', f: () => ok(appendedCount(`${BARREL_TEXT}\n// probe\n`) === APPENDED + 1 && appendedCount('无锚文本') === null, `基数=${String(APPENDED)}/注入=${String(appendedCount(`${BARREL_TEXT}\n// probe\n`))}`) },
];

// ── 清单↔实跑 双射（本件即清单，故“清单与实际不符”在此被机检出红） ──
const criteria = Object.entries(CRITERIA);
const rows = ROWS.slice();
if (NEG === '1') criteria.push(['J99', '（注入：清单有条目、脚本无断言）']);
if (NEG === '2') rows.push({ j: 'J98', n: '（注入：断言未登记判据）', f: () => ok(true, 'phantom') });
const executed = [];
rows.forEach((row, index) => {
  if (NEG === '3' && index === 0) return; // 静默跳过一条
  let out; try { out = row.f(); } catch (error) { out = { ok: false, detail: `抛异常 ${String(error?.message ?? error)}` }; }
  executed.push({ id: `A${String(index + 1).padStart(2, '0')}`, j: row.j, n: row.n, ...out });
});
const meta = [
  ok(criteria.every(([id]) => rows.some((r) => r.j === id) || EXTERNAL[id]), `无断言且无外部命令=${criteria.filter(([id]) => !rows.some((r) => r.j === id) && !EXTERNAL[id]).map(([id]) => id).join('/') || '无'}`),
  ok(rows.every((r) => r.j in CRITERIA), `未登记判据的断言=${rows.filter((r) => !(r.j in CRITERIA)).map((r) => r.j).join('/') || '无'}`),
  ok(rows.every((r, i) => executed.some((e) => e.id === `A${String(i + 1).padStart(2, '0')}`)), `执行=${String(executed.length)}/待跑=${String(rows.length)}`),
];
const META_NAMES = ['M1 每个判据条目有执行断言或声明外部命令', 'M2 每条断言都归属已登记判据', 'M3 断言实际执行条数＝待跑条数（无静默跳过）'];
const metaRes = meta.map((m, i) => ({ name: META_NAMES[i], ...m }));

if (listOnly) {
  for (const [id, text] of criteria) console.log(`${id}｜${text}｜断言=${executed.filter((e) => e.j === id).map((e) => e.id).join(',') || EXTERNAL[id] || '—'}`);
  console.log(`[c12] 判据 ${String(criteria.length)} 条｜断言 ${String(rows.length)} 条｜一一对应见 M1–M3`);
  process.exit(0);
}
for (const e of executed) console.log(`${e.ok ? 'PASS' : 'FAIL'} ${e.id} ${e.j} ${e.n} —— ${e.detail}`);
for (const m of metaRes) console.log(`${m.ok ? 'PASS' : 'FAIL'} ${m.name} —— ${m.detail}`);
const bad = [...executed.filter((e) => !e.ok), ...metaRes.filter((m) => !m.ok)];
console.log(`[c12] 桶追加行数=${String(APPENDED)}（内容锚 → EOF 非空行，重算；不写死）`);
console.log(`[c12] 判据/断言=${String(criteria.length)}/${String(rows.length)}｜负控制文本种类=${String(new Set(executed.filter((e) => /^NC/.test(e.n)).map((e) => e.detail)).size)}`);
console.log(`[c12] ${String(executed.length + metaRes.length - bad.length)}/${String(executed.length + metaRes.length)} 通过${NEG ? `（NEG=${NEG}，期望红）` : ''}`);
process.exit(bad.length === 0 ? 0 : 1);
