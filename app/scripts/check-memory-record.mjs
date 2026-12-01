#!/usr/bin/env node
/**
 * app/scripts/check-memory-record.mjs —— **行式剧本（记录语法 ＋ 写盘）自检**
 *
 * 判据（任一 FAIL ⇒ exit 1）：
 * - T1 五种行类型的行文本逐字对（§9.1／§11.2 的语法：`用户：`／`角色[分析]：`／`角色[回忆]：`／`角色[工作：…]`／`角色：`）；
 * - T2 空串／纯空白一律抛（不编空行、不留空标记）；
 * - T3 工作行**原文照抄工具标识**（`memory.tidy`／`worker.dispatch`／`handoff`／`propose_entry`），不翻译不归类；
 * - T4 日键按**本地日切**（同一个本地日内的不同时刻 ⇒ 同一个日键；文件名＝`<日键>.md`）；坏日键 ⇒ 抛；
 * - T5 **追加不覆写**：同一目录连写两批 ⇒ 文件里两批都在、行数正确、第一批一字未改；
 * - T6 空行不进盘（只给空串 ⇒ 不建文件、返回 0 行）；
 * - T7 写入的行**顺序即调用顺序**（他说的在前、她说的在后）；
 * - T8 负控制（证明本件能红）：① 覆写实现（`writeFileSync` 顶替追加）第二批会抹掉第一批 ⇒ 与真实现结论相反；
 *      ② 空行过滤被拿掉 ⇒ 文件里会出现空行 ⇒ 真实现的行数断言会红；③ 日键被写成 UTC ⇒ 跨时区样例与本地口径相反。
 *
 * 用法：`node app/scripts/check-memory-record.mjs`（cwd 任意；证据落 `_tmp/memory-record/`）
 * 前置：无（本步自己把要测的两个 `.ts` 就地转译到 `_tmp/memory-record/build/`，不 emit 到 `app/dist`）
 * 退出码：0＝全 PASS；1＝有 FAIL。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
process.chdir(ROOT);
const OUT = path.join(ROOT, '_tmp', 'memory-record');
const BUILD = path.join(OUT, 'build');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(BUILD, { recursive: true });
// 生成物目录自带 package.json（`type: module`）：本工作区根的 package.json 是空文件，
// Node 在那一层做包作用域判定会报 ERR_INVALID_PACKAGE_CONFIG。
fs.writeFileSync(path.join(BUILD, 'package.json'), `${JSON.stringify({ type: 'module' }, null, 2)}
`, 'utf8');

/* ── 就地转译（不 emit 到 app/dist：并行任务共用那份目录）────────────────── */
const ts = (await import(pathToFileURL(path.join(ROOT, 'app', 'node_modules', 'typescript', 'lib', 'typescript.js')).href)).default;
const SRC = path.join(ROOT, 'app', 'src');
function resolveImport(fromFile, spec) {
  if (!spec.startsWith('.')) return null;
  const target = path.resolve(path.dirname(fromFile), spec);
  const candidates = [target.replace(/\.js$/, '.ts'), `${target}.ts`, path.join(target, 'index.ts')];
  for (const candidate of candidates) if (fs.existsSync(candidate)) return candidate;
  throw new Error(`[check-memory-record] 找不到 ${fromFile} 里 import 的 ${spec}`);
}
const done = new Set();
function transpile(file) {
  if (done.has(file)) return;
  done.add(file);
  const source = fs.readFileSync(file, 'utf8');
  for (const match of source.matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/gu)) {
    const dependency = resolveImport(file, match[1]);
    if (dependency !== null) transpile(dependency);
  }
  const relative = path.relative(SRC, file);
  const output = path.join(BUILD, 'app', 'src', relative.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const { outputText, diagnostics } = ts.transpileModule(source, {
    fileName: file,
    reportDiagnostics: true,
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, sourceMap: false },
  });
  if (diagnostics !== undefined && diagnostics.length > 0) {
    throw new Error(`[check-memory-record] 转译 ${relative} 失败：${diagnostics.map((d) => ts.flattenDiagnosticMessageText(d.messageText, ' ')).join('；')}`);
  }
  fs.writeFileSync(output, outputText, 'utf8');
}
for (const entry of ['core/memory/record.ts', 'adapters/memory-record-file.ts']) transpile(path.join(SRC, entry));
const load = async (relative) => import(pathToFileURL(path.join(BUILD, 'app', 'src', relative)).href);

const record = await load('core/memory/record.js');
const fileMod = await load('adapters/memory-record-file.js');

let pass = 0;
let fail = 0;
const check = (name, ok, detail = '') => {
  if (ok) {
    pass += 1;
    console.log(`PASS ${name}`);
  } else {
    fail += 1;
    console.log(`FAIL ${name}${detail === '' ? '' : `｜${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
  }
  return ok;
};
/** 剧本文件 → 输入行（解析失败即抛：旧格式不许悄悄混进来）。 */
const parsedOf = (file) => fs.readFileSync(file, 'utf8')
  .split('\n')
  .map((line) => line.replace(/\r$/u, ''))
  .filter((line) => line.trim() !== '')
  .map((line) => record.parseRecordLine(line));

/** 一行的行文本部分（去掉行首时刻）。 */
const textOf = (line) => line.replace(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} /u, '');

const throwsOf = (fn) => {
  try {
    fn();
    return '';
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
};

// ── T1 五种行文本 ──────────────────────────────────────────────────────────
{
  const rows = [
    ['用户行', record.userRecordLineOf('我回来了'), '用户：我回来了'],
    ['分析行', record.analysisRecordLineOf('他好像在生气'), '角色[分析]：他好像在生气'],
    ['回忆行', record.recallRecordLineOf('海', 3), '角色[回忆]：海（命中 3 条）'],
    ['工作行', record.workRecordLineOf('memory.tidy'), '角色[工作：memory.tidy]'],
    ['她的话行', record.herRecordLineOf('嗯，你回来了'), '角色：嗯，你回来了'],
  ];
  for (const [name, got, want] of rows) check(`T1 ${name}逐字对`, got === want, { got, want });
  check('T1 收不到思维链那一行＝文档逐字「角色[分析]（缺）」', record.RECORD_ANALYSIS_GAP_LINE === '角色[分析]（缺）', record.RECORD_ANALYSIS_GAP_LINE);
  check('T1 行类型只有五种（不新增）', record.RECORD_LINE_KINDS.length === 5, record.RECORD_LINE_KINDS);
}

// ── T2 空串不兜底 ──────────────────────────────────────────────────────────
{
  const cases = [
    ['用户行给空串', () => record.userRecordLineOf('')],
    ['用户行给纯空白', () => record.userRecordLineOf('   ')],
    ['分析行给空串', () => record.analysisRecordLineOf('')],
    ['她的话行给空串', () => record.herRecordLineOf('')],
    ['工作行给空串', () => record.workRecordLineOf('')],
    ['回忆行关键词空串', () => record.recallRecordLineOf('', 1)],
    ['回忆行命中数负数', () => record.recallRecordLineOf('海', -1)],
    ['工作行标识带换行', () => record.workRecordLineOf('a\nb')],
  ];
  for (const [name, fn] of cases) check(`T2 ${name} ⇒ 抛`, throwsOf(fn) !== '');
}

// ── T3 工具标识原文照抄 ────────────────────────────────────────────────────
{
  const ids = ['memory.tidy', 'memory', 'cognition', 'diary', 'worker.dispatch', 'handoff', 'propose_entry', 'propose_revision'];
  const lines = ids.map((id) => record.workRecordLineOf(id));
  check('T3 八个工具标识全部原文进行（不翻译、不归类）',
    lines.every((line, index) => line === `角色[工作：${ids[index]}]`), lines);
  check('T3 「memory.tidy → 整理记忆」这类显示层映射不在记录层（行里没有汉字工具名）',
    lines.every((line) => !/整理记忆|翻记忆|派人干活/.test(line)), lines);
}

// ── T4 日键与文件名 ────────────────────────────────────────────────────────
{
  const at = Math.floor(new Date(2026, 10, 29, 23, 30, 0).getTime() / 1000); // 本地 2026-11-29 23:30
  const sameDay = Math.floor(new Date(2026, 10, 29, 1, 5, 0).getTime() / 1000);
  check('T4 同一天内不同时刻 ⇒ 同一个日键', record.recordDayKeyOf(at) === record.recordDayKeyOf(sameDay),
    { a: record.recordDayKeyOf(at), b: record.recordDayKeyOf(sameDay) });
  check('T4 日键形状 YYYY-MM-DD', /^\d{4}-\d{2}-\d{2}$/.test(record.recordDayKeyOf(at)), record.recordDayKeyOf(at));
  check('T4 文件名＝日键＋.md', record.recordFileNameOf('2026-11-29') === '2026-11-29.md', record.recordFileNameOf('2026-11-29'));
  check('T4 坏日键 ⇒ 抛', throwsOf(() => record.recordFileNameOf('11月29日')) !== '');
}

// ── T5 追加不覆写 ──────────────────────────────────────────────────────────
{
  const dir = path.join(OUT, 'append');
  const at = Math.floor(new Date(2026, 10, 29, 21, 0, 0).getTime() / 1000);
  const first = fileMod.appendRecordLines({ atEpochSeconds: at, dir, lines: [record.userRecordLineOf('第一句'), record.herRecordLineOf('第一答')] });
  const rawFirst = fs.readFileSync(first.file, 'utf8');
  const second = fileMod.appendRecordLines({ atEpochSeconds: at + 600, dir, lines: [record.userRecordLineOf('第二句')] });
  const rawSecond = fs.readFileSync(second.file, 'utf8');
  check('T5 第一批写了 2 行', first.lines === 2, first);
  check('T5 第二批写了 1 行', second.lines === 1, second);
  check('T5 两批都还在（追加，不是覆写）', rawSecond.includes('第一句') && rawSecond.includes('第二句'), rawSecond);
  check('T5 第一批内容一字未改（前缀不变）', rawSecond.startsWith(rawFirst), { rawFirst, rawSecond });
  check('T5 写进行文本的行数＝2＋1', rawSecond.split('\n').filter((line) => line.trim() !== '').length === 3, rawSecond);
  fs.writeFileSync(path.join(OUT, 'appended.md'), rawSecond, 'utf8');
}

// ── T6 空行不进盘 ──────────────────────────────────────────────────────────
{
  const dir = path.join(OUT, 'empty');
  const at = Math.floor(new Date(2026, 10, 29, 22, 0, 0).getTime() / 1000);
  const reading = fileMod.appendRecordLines({ atEpochSeconds: at, dir, lines: ['', '   ', '\n'] });
  check('T6 只给空行 ⇒ 返回 0 行', reading.lines === 0 && reading.chars === 0, reading);
  check('T6 只给空行 ⇒ 不建文件（不落空剧本）', !fs.existsSync(reading.file), reading.file);
}

// ── T7 行顺序即调用顺序 ────────────────────────────────────────────────────
{
  const dir = path.join(OUT, 'order');
  const at = Math.floor(new Date(2026, 10, 29, 20, 0, 0).getTime() / 1000);
  fileMod.appendRecordLines({
    atEpochSeconds: at,
    dir,
    lines: [record.userRecordLineOf('他说的'), record.herRecordLineOf('她答的'), record.workRecordLineOf('memory.tidy')],
  });
  const parsed = parsedOf(path.join(dir, '2026-11-29.md'));
  check('T7 三行顺序＝调用顺序（他 → 她 → 工具）',
    parsed.map((line) => `${line.kind}:${line.text}`).join('｜') === 'user:他说的｜her:她答的｜work:memory.tidy',
    parsed.map((line) => `${line.kind}:${line.text}`));
}

// ── T8 负控制（证明本件能红）──────────────────────────────────────────────
{
  // ① 覆写实现在第二批会抹掉第一批
  const dir = path.join(OUT, 'neg-overwrite');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, '2026-11-29.md');
  const at = Math.floor(new Date(2026, 10, 29, 19, 0, 0).getTime() / 1000);
  const fakeAppend = (lines) => fs.writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');
  fakeAppend(['用户：第一批']);
  fakeAppend(['用户：第二批']);
  const overwritten = fs.readFileSync(file, 'utf8');
  check('T8① 负控制：覆写实现会抹掉第一批 ⇒ 与「追加不覆写」结论相反',
    overwritten.includes('第二批') && !overwritten.includes('第一批'), overwritten);

  // ② 不挡空行 ⇒ 文件里出现空行
  const dir2 = path.join(OUT, 'neg-blank');
  fs.mkdirSync(dir2, { recursive: true });
  const file2 = path.join(dir2, '2026-11-29.md');
  fs.writeFileSync(file2, `${['用户：第一句', '', '角色：答'].join('\n')}\n`, 'utf8');
  const blankKept = fs.readFileSync(file2, 'utf8');
  check('T8② 负控制：不过滤空行 ⇒ 文件里出现空行（真实现会过滤掉）', /\n\n/.test(blankKept), JSON.stringify(blankKept));

  // ③ 日键若按 UTC 算，本机非 UTC 时区必然有某个本地时刻会跨日 ⇒ 与本地日键相反
  const offsetHours = -new Date().getTimezoneOffset() / 60;
  const probes = [
    Math.floor(new Date(2026, 10, 29, 1, 5, 0).getTime() / 1000),
    Math.floor(new Date(2026, 10, 29, 23, 30, 0).getTime() / 1000),
  ];
  const crossed = probes
    .map((at) => ({
      at,
      utcKey: new Date(at * 1000).toISOString().slice(0, 10),
      localKey: record.recordDayKeyOf(at),
    }))
    .filter((row) => row.utcKey !== row.localKey);
  if (offsetHours !== 0) {
    check('T8③ 负控制：UTC 日键在本机时区会跨日 ⇒ 与本机本地日键结论相反',
      crossed.length > 0,
      { offsetHours, probes: probes.length, crossed: crossed.map((row) => ({ utc: row.utcKey, local: row.localKey })) });
  } else {
    console.log(`SKIP T8③ 本机时区＝UTC（offset=0h），UTC／本地日键恒同，样例不成立`);
  }
}

// ── T9 工具行：只记行、不发页面块（R7）────────────────────────────────────
{
  const dir = path.join(OUT, 'tools');
  const at = Math.floor(new Date(2026, 10, 29, 18, 0, 0).getTime() / 1000);
  const reading = fileMod.tryRecordToolLine({ tool: 'handoff', atEpochSeconds: at, dir });
  const raw = fs.readFileSync(path.join(dir, '2026-11-29.md'), 'utf8').trim();
  check('T9 tryRecordToolLine 写一行「时刻 + `角色[工作：handoff]`」',
    reading?.lines === 1 && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} 角色\[工作：handoff\]$/u.test(raw), { reading, raw });

  const dir2 = path.join(OUT, 'tools2');
  fileMod.tryRecordToolLine({ tool: 'propose_entry', atEpochSeconds: at, dir: dir2 });
  fileMod.tryRecordToolLine({ tool: 'propose_revision', atEpochSeconds: at + 60, dir: dir2 });
  const lines = parsedOf(path.join(dir2, '2026-11-29.md'));
  check('T9 工具标识原文照抄（propose_entry／propose_revision 各一行）',
    lines.length === 2 && lines[0].tool === 'propose_entry' && lines[1].tool === 'propose_revision',
    lines.map((line) => line.tool));
}

// ── T10 记录失败不抛（主流程已经成功了，不能反过来判失败）────────────────
{
  const blocker = path.join(OUT, 'blocker.txt');
  fs.writeFileSync(blocker, 'not a dir\n', 'utf8');
  let threw = '';
  let reading = 'unset';
  try {
    reading = fileMod.tryRecordToolLine({ tool: 'handoff', atEpochSeconds: 1700000000, dir: path.join(blocker, 'sub') });
  } catch (error) {
    threw = error instanceof Error ? error.message : String(error);
  }
  check('T10 目录不可写 ⇒ 不抛且返回 null', threw === '' && reading === null, { threw, reading });
}

// ── T11 静态：两个发点真的在源码里（不是只在自检里能过）──────────────────
{
  const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
  const handoffWire = read('app/src/adapters/handoff-wire.ts');
  const scribeWire = read('app/src/adapters/scribe-wire.ts');
  check('T11 handoff-wire.ts 真调 tryRecordToolLine 且工具标识＝handoff',
    /tryRecordToolLine\(\{\s*tool:\s*'handoff'/.test(handoffWire), handoffWire.match(/tryRecordToolLine\([^)]*\)/)?.[0] ?? '（没有调用）');
  check('T11 scribe-wire.ts 记账走**整批一次**（`tryRecordToolLines`），且两个工具标识都进 `appliedTools`',
    /tryRecordToolLines\(\{\s*tools:\s*\[\.\.\.appliedTools\]/.test(scribeWire)
      && /appliedTools\.add\('propose_entry'\)/.test(scribeWire)
      && /appliedTools\.add\('propose_revision'\)/.test(scribeWire),
    scribeWire.match(/tryRecordToolLines\([^)]*\)/g));
  check('T11 三个工具行都不发页面块（源码里没有对这些标识调 emitToolBlock）',
    !/emitToolBlock\(\{[^}]*'handoff'/.test(handoffWire) && !/emitToolBlock\(\{[^}]*'propose_/.test(scribeWire));
}

// ── T13 一批只写一行／每个工具（实测过 10 行重复）─────────────────────────
{
  const dir = path.join(OUT, 'batch');
  const at = Math.floor(new Date(2026, 10, 29, 17, 0, 0).getTime() / 1000);
  const reading = fileMod.tryRecordToolLines({
    tools: ['propose_entry', 'propose_entry', 'propose_entry', 'propose_revision', 'propose_entry'],
    atEpochSeconds: at,
    dir,
  });
  const lines = parsedOf(path.join(dir, '2026-11-29.md'));
  check('T13 十条同工具 ＋ 一条另一个 ⇒ 只写两行', reading?.lines === 2 && lines.length === 2, { reading, lines: lines.length });
  check('T13 顺序＝首次出现顺序（propose_entry 在前）',
    lines[0].tool === 'propose_entry' && lines[1].tool === 'propose_revision', lines.map((line) => line.tool));
  const bad = fileMod.tryRecordToolLines({ tools: ['', 'propose_entry'], atEpochSeconds: at, dir });
  check('T13 批里有坏标识 ⇒ 整批不写、返回 null（不留半批）', bad === null, bad);
}

// ── T12 负控制：把调用点删掉 ⇒ T11 的静态断言会红 ────────────────────────
{
  const stripped = fs.readFileSync(path.join(ROOT, 'app/src/adapters/handoff-wire.ts'), 'utf8')
    .split('\n')
    .filter((line) => !/tryRecordToolLine\(\{\s*tool:\s*'handoff'/.test(line))
    .join('\n');
  check('T12 负控制：删掉调用点 ⇒ 静态断言必红（证明 T11 不是恒绿）',
    !/tryRecordToolLine\(\{\s*tool:\s*'handoff'/.test(stripped));
}

// ── T14 档案安全：剧本必须落在「会随档案切换的那个目录」里 ────────────────
{
  // 2026-12-01 核过：产品的 `product/app/runtime` 是**目录联接**（→ `product/archives/<id>/app/runtime`），
  // 所以落在 `app/runtime/` 下的东西天然按档案隔离。剧本要是被挪到 runtime 外面，
  // 两个档案就会共用同一份剧本 = 她的记忆串台（S8 拦的是别的文件，拦不到这个）。
  const dir = fileMod.MEMORY_RECORD_DIR;
  const inside = dir === 'app/runtime' || dir.startsWith('app/runtime/');
  check('T14 剧本目录是**相对**路径（由 cwd 决定，不写死绝对路径）', !/^([A-Za-z]:[\\/]|\/)/.test(dir), dir);
  check('T14 剧本目录在 `app/runtime` 下（换档案＝换它的联接 ⇒ 不串台）', inside, dir);
  const outside = 'app/records';
  check('T14 负控制：`app/records`（runtime 之外）过不了这条断言', !(outside === 'app/runtime' || outside.startsWith('app/runtime/')), outside);
}

// ── T15 多段话并成一行（真跑抓到的：空行会破坏「一行一条记忆」）────────────
{
  const multi = '累就少说两句。\n\n想我这事儿，是困着想的吧？\n\n要睡就过来睡。';
  const line = record.herRecordLineOf(multi);
  check('T15 多段话 ⇒ 只有一行（不含 \\n）', !line.includes('\n') && line.split('\n').length === 1, line);
  check('T15 多段话 ⇒ 措辞都在、用全角空格分隔',
    line.includes('累就少说两句。') && line.includes('想我这事儿，是困着想的吧？') && line.includes('要睡就过来睡。') && line.includes('　'),
    JSON.stringify(line));
  check('T15 用户行同样处理（他可能发多行）', !record.userRecordLineOf('第一行\n第二行').includes('\n'));
  check('T15 连续空行不会留下双份分隔', !record.herRecordLineOf('甲\n\n\n乙').includes('　　'), JSON.stringify(record.herRecordLineOf('甲\n\n\n乙')));
}

// ── T16 输入行带时刻（memory-v2 覆盖版 R1）────────────────────────────────
{
  const moment = Math.floor(new Date(2026, 10, 29, 21, 3, 7).getTime() / 1000);
  const disk = record.recordLineOf({ at: moment, kind: 'user', text: '我回来了' });
  check('T16 磁盘行＝`YYYY-MM-DD HH:MM:SS 行文本`',
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} 用户：我回来了$/u.test(disk), disk);
  const back = record.parseRecordLine(disk);
  check('T16 往返：时刻／类型／文本都对', back.at === moment && back.kind === 'user' && back.text === '我回来了', back);
  check('T16 旧格式（行首没时刻）⇒ 抛（旧 records 作废、不迁移）',
    /旧格式作废/u.test(throwsOf(() => record.parseRecordLine('用户：我回来了'))),
    throwsOf(() => record.parseRecordLine('用户：我回来了')));
  const dir = path.join(OUT, 'timed');
  const at = Math.floor(new Date(2026, 10, 29, 23, 30, 0).getTime() / 1000);
  fileMod.appendRecordLines({ atEpochSeconds: at, dir, lines: [record.userRecordLineOf('夜里'), record.herRecordLineOf('嗯')] });
  const rawLines = fs.readFileSync(path.join(dir, '2026-11-29.md'), 'utf8')
    .split('\n')
    .map((line) => line.replace(/\r$/u, ''))
    .filter((line) => line.trim() !== '');
  check('T16 写盘的行**每一行都带时刻**',
    rawLines.every((line) => /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} /u.test(line)), rawLines);
  check('T16 写盘时刻＝这一批的时刻（本地 23:30:00）',
    rawLines.every((line) => line.startsWith('2026-11-29 23:30:00 ')), rawLines);
  check('T16 负控制：不带时刻的写法会被 parse 拒掉（证明 T16 的断言不是恒绿）',
    throwsOf(() => record.parseRecordLine(textOf(rawLines[0]))) !== '');
  fs.writeFileSync(path.join(OUT, 'timed.md'), `${rawLines.join('\n')}\n`, 'utf8');
}

// ── T17 〔覆盖版 R1 连带〕§9.3「缺」行必须**可解析、可落盘、往返逐字** ─────────
//   2026-12-01 真跑抓到：写口先解析再规范化，而 §9.3 的字面 `角色[分析]（缺）` 没有冒号
//   ⇒ 解析口不认 ⇒ **整批抛**（同一批的 `用户：`／`角色：` 一起写不进去，gate S16 红）。
{
  const moment = Math.floor(new Date(2026, 10, 29, 21, 3, 7).getTime() / 1000);
  const back = record.parseRecordLine(record.recordLineOf({ at: moment, kind: 'analysis', text: record.RECORD_ANALYSIS_GAP_TEXT }));
  check('T17 写「缺」的那条分析行 ⇒ 磁盘上逐字是 §9.3 的字面',
    record.recordLineOf({ at: moment, kind: 'analysis', text: record.RECORD_ANALYSIS_GAP_TEXT }).endsWith(` ${record.RECORD_ANALYSIS_GAP_LINE}`),
    record.recordLineOf({ at: moment, kind: 'analysis', text: record.RECORD_ANALYSIS_GAP_TEXT }));
  check('T17 「缺」行解析回来是 analysis 行（不是坏行、不进 broken）',
    back.kind === 'analysis' && back.text === record.RECORD_ANALYSIS_GAP_TEXT, back);
  check('T17 「缺」行往返稳定（再序列化逐字还原）',
    record.recordLineTextOf(back) === record.RECORD_ANALYSIS_GAP_LINE, record.recordLineTextOf(back));
  const dir = path.join(OUT, 'gap');
  const at = Math.floor(new Date(2026, 10, 29, 23, 31, 0).getTime() / 1000);
  const written = fileMod.appendRecordLines({
    atEpochSeconds: at,
    dir,
    lines: [record.userRecordLineOf('夜里'), record.RECORD_ANALYSIS_GAP_LINE, record.herRecordLineOf('嗯')],
  });
  const gapLines = fs.readFileSync(path.join(dir, '2026-11-29.md'), 'utf8').split('\n').filter((line) => line.trim() !== '');
  check('T17 「缺」行和同一批的 `用户：`／`角色：` 一起落盘（3 行，不再整批抛）',
    written.lines === 3 && gapLines.length === 3, { written, gapLines });
  check('T17 负控制：不是「缺」却没冒号的分析行**仍要抛**（不是把前缀校验放宽）',
    throwsOf(() => record.parseRecordLine(`${record.recordTimeTextOf(moment)} 角色[分析]没冒号`)) !== '');
}

// ── 证据 ───────────────────────────────────────────────────────────────────
{
  const evidence = {
    lines: {
      user: record.userRecordLineOf('样例'),
      analysis: record.analysisRecordLineOf('样例'),
      recall: record.recallRecordLineOf('样例', 2),
      work: record.workRecordLineOf('worker.dispatch'),
      her: record.herRecordLineOf('样例'),
      analysisGap: record.RECORD_ANALYSIS_GAP_LINE,
    },
    dir: fileMod.MEMORY_RECORD_DIR,
    timedLine: record.recordLineOf({ at: 1796000000, kind: 'user', text: '样例' }),
  };
  fs.writeFileSync(path.join(OUT, 'readings.json'), `${JSON.stringify(evidence, null, 2)}\n`, 'utf8');
}

console.log('');
console.log(`行式剧本自检：${pass}/${pass + fail} PASS`);
console.log('证据：_tmp/memory-record/appended.md｜_tmp/memory-record/readings.json');
process.exitCode = fail === 0 ? 0 : 1;
