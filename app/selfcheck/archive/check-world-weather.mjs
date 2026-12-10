#!/usr/bin/env node
/**
 * app/selfcheck/check-world-weather.mjs —— **世界与天气：七名／静态概率／两维 id／守卫**的只读机检
 *
 * ## 判据来源
 * `app/reports/spec-fix-world.md` §4 的 **P1–P8**（动手前冻结）；本文件是**另写的仪器**，
 * 自带冻结基准字面量（**不靠被测文件自己的字面量自证**），并在 **P7 直读资产行**对账。
 * 负控制 NC-1～NC-4 见 `app/reports/fix-world-impl.md`（在 `_tmp/fix-world/` 沙盒副本上跑本脚本，**必须真报错**）。
 *
 * ## 本批订正（详见 `app/reports/fix-check-world-weather.md`）
 * - **P9 新增（事件驱动口径）**：tick 已删 ⇒ 改由**事件入口**（`core/event/anchor.js` 的 `advanceEventChain`）
 *   算出**真实 Δt** 再喂 `runWorld`，断言**每格时刻与 Δt 与入口链逐值相同**＋窗口总 Δt＝末事件−初始锚点。
 * - **P4 标签订正**：原写「4 坏全抛」，与 `guardRun`（好表放行）自相矛盾 ⇒ 改成逐字相符。
 * - **P7 位点订正（不删断言、不放宽断言）**：spec §1 记的是 `世界系统.md` L454–460，现盘分隔行占了 L454、
 *   数据在 **L455–461**（同 `impl-event-driven.md` L39／`impl-safety-dimwall.md` L82–83 的复现）；本件不改资产
 *   （不在写域）⇒ 改为**按语义锚点定位**＋**位置金丝雀**（须落在 L455–461）；定位失败／行数≠7／任一格不符 ⇒ **仍 FAIL**。
 *
 * ## 口径
 * - **只读**：本文件不写盘（`check-all` 总闸只跑只读脚本 ⇒ 本脚本必须保持"零写操作"）。
 * - 被测对象＝**`app/dist/` 的构建产物**（与运行同源），源码另有行数／指纹读数。
 * - `--root <dir>`：换被测根（**`app/` 目录本身**；负控制用沙盒副本）；默认＝本脚本所在的 `app/`。
 * - 读数走 **stdout**（`PASS/FAIL <判据号> — <细节>` 一行一条）；负控制方自行读 stdout 判定。
 * - 退出码：0 全过 · 1 有判据不过 · 2 前置不满足（dist 未构建／基准文件读不到）。
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../', import.meta.url));

const argOf = (flag) => {
  const index = process.argv.indexOf(flag);
  return index === -1 ? null : process.argv[index + 1];
};
const rootArg = argOf('--root');
/** 被测根＝**`app/` 目录本身**（默认＝本脚本所在的 app/；负控制传沙盒副本里的 app/）。 */
const APP = rootArg === null ? appDir : isAbsolute(rootArg) ? rootArg : join(process.cwd(), rootArg);
const ROOT = APP;

// ─────────── 冻结基准（动手前冻结；不取自被测文件） ───────────
/** P1／P7：`世界系统.md` L454–460 首列，逐行。 */
const CANON_NAMES = ['晴', '多云', '雨', '雾', '雪', '风暴', '阴'];
/** P2／P7：`世界系统.md` L454–460 第二列（`参数清单.md` L330 · #66 同值）。 */
const CANON_PERCENT = [35, 25, 15, 10, 5, 5, 5];
/** P3：七行之和（`世界系统.md` 表内常数）。 */
const CANON_SUM = 100;
/** P5／P7：`世界标签库.md` L20／L50／L79／L107；L155／L191／L215／L240。 */
const CANON_NATURE_IDS = ['nat_coast', 'nat_inland', 'nat_boreal', 'nat_alpine'];
const CANON_CIV_IDS = ['dwell_city', 'dwell_town', 'dwell_solitary', 'dwell_manor'];
/** P5：中文名（`世界标签库.md` 各节 `name`；**本批一字未改**）。 */
const CANON_NATURE_TYPES = ['海洋性', '内陆平原', '高纬', '山地'];
const CANON_CIV_TYPES = ['城市', '乡镇', '孤居', '府邸'];
/** P7：资产位点（行号 → 该行**原样句**的判定用；行号取自 spec §1／§2）。 */
const ASSET_SYSTEM = join(ROOT, '..', '世界系统.md');
const ASSET_TAGS = join(ROOT, '..', '世界标签库.md');
/** P7：spec §1 冻结的资产位点（`[起, 止]`，仅用于读数对比；定位不靠行号）。 */
const SYSTEM_WEATHER_ROWS = [454, 460];
/** P7：现盘上数据行的实际位点（读盘实测；与冻结位点差 1 行 ⇒ 读数里两位点都打印）。 */
const SYSTEM_WEATHER_ROWS_ACTUAL = [455, 461];
/** P7：语义锚点——`世界系统.md` L453 表头逐字句（用于定位，不靠绝对行号）。 */
const WEATHER_TABLE_HEADER = ['天气', '概率', '环境描述'];
const TAG_ID_ROWS = [20, 50, 79, 107, 155, 191, 215, 240];
/** P8：参数表冻结口径（`check-param-ranges.mjs` L3–12）。 */
const PARAM_COUNT = 31;
const PARAM_IDS_EXPECTED = ['env_nature', 'env_civ'];

const results = [];
const check = (id, ok, detail) => {
  results.push({ id, ok: Boolean(ok), detail });
};

const distFile = (...parts) => join(APP, 'dist', ...parts);
/** 资产切分（去 BOM、CRLF→LF）；`assetLine` 与定位器共用同一份。 */
const assetLines = (path) =>
  readFileSync(path, 'utf8')
    .replace(/\r\n/gu, '\n')
    .replace(/^\uFEFF/u, '')
    .split('\n');
const assetLine = (path, line) => assetLines(path)[line - 1] ?? '';
const sha256 = (path) => createHash('sha256').update(readFileSync(path, 'utf8'), 'utf8').digest('hex');

/** P9：事件驱动的窗口声明夹具（**测试输入 · 非产品数值**；12 个真实事件时刻）。 */
const FIXTURE = new URL('./fixtures/world-window.json', import.meta.url);

// ─────────── 前置 ───────────
const required = [
  distFile('core', 'world', 'index.js'),
  distFile('core', 'event', 'anchor.js'),
  join(APP, 'src', 'core', 'world', 'weather.ts'),
  ASSET_SYSTEM,
  ASSET_TAGS,
  join(APP, 'data', 'parameters.json'),
];
const missing = required.filter((path) => !existsSync(path));
if (missing.length > 0) {
  console.error(`[check-world-weather] 前置不满足：缺 ${missing.join(', ')}`);
  process.exit(2);
}

const mod = await import(pathToFileURL(distFile('core', 'world', 'index.js')).href);
const compileMod = await import(pathToFileURL(distFile('core', 'compile', 'world.js')).href);
const anchorMod = await import(pathToFileURL(distFile('core', 'event', 'anchor.js')).href);
const timeMod = await import(pathToFileURL(distFile('core', 'time.js')).href);
if (missing.length === 0 && (mod === null || typeof mod !== 'object')) {
  console.error('[check-world-weather] 前置不满足：core/world 桶未导出对象');
  process.exit(2);
}

const fingerprints = {
  'src/core/world/weather.ts': sha256(join(APP, 'src', 'core', 'world', 'weather.ts')),
  'src/core/world/world.ts': sha256(join(APP, 'src', 'core', 'world', 'world.ts')),
  'src/core/compile/world.ts': sha256(join(APP, 'src', 'core', 'compile', 'world.ts')),
  'dist/core/world/weather.js': sha256(distFile('core', 'world', 'weather.js')),
  'dist/core/compile/world.js': sha256(distFile('core', 'compile', 'world.js')),
  'dist/core/event/anchor.js': sha256(distFile('core', 'event', 'anchor.js')),
};

// ─────────── 事件驱动口径的输入（**夹具＝测试输入 · 非产品数值**；P4 与 P9 共用） ───────────
const fixture = JSON.parse(readFileSync(fileURLToPath(FIXTURE), 'utf8'));
/** 事件入口（`advanceEventChain`）算出的**真实 Δt 链**——世界侧只许照用，不许重算。 */
const chain = anchorMod.advanceEventChain(fixture.initialEpochSeconds, fixture.eventEpochSeconds);

// ─────────── P1 七名逐字逐位 ───────────
{
  const names = mod.WEATHER_NAMES;
  const ok = Array.isArray(names) && names.length === CANON_NAMES.length && CANON_NAMES.every((name, i) => names[i] === name);
  check('P1 七名逐字逐位', ok, `实测=${JSON.stringify(names)}／基准=${JSON.stringify(CANON_NAMES)}`);
}

// ─────────── P2 静态概率逐键全等（非「和为 100 即过」） ───────────
{
  const table = mod.WEATHER_STATIC_PERCENT;
  const keys = table === undefined ? [] : Object.keys(table);
  const perKey = CANON_NAMES.map((name) => `${name}=${String(table?.[name])}`);
  const ok =
    table !== undefined &&
    keys.length === CANON_NAMES.length &&
    CANON_NAMES.every((name, i) => table[name] === CANON_PERCENT[i]);
  check('P2 静态概率 7 键逐一全等', ok, `${perKey.join(' ')}（键序=${JSON.stringify(keys)}）`);
}

// ─────────── P3 合计＋静态权重表序 ───────────
{
  const sum = CANON_NAMES.reduce((acc, name) => acc + (mod.WEATHER_STATIC_PERCENT?.[name] ?? Number.NaN), 0);
  const weights = typeof mod.weatherStaticWeights === 'function' ? mod.weatherStaticWeights() : [];
  const weightNames = weights.map((entry) => entry.name);
  const weightValues = weights.map((entry) => entry.weight);
  const ok =
    sum === CANON_SUM &&
    mod.WEATHER_PERCENT_SUM === CANON_SUM &&
    mod.WEATHER_SET_SIZE === CANON_NAMES.length &&
    JSON.stringify(weightNames) === JSON.stringify(CANON_NAMES) &&
    JSON.stringify(weightValues) === JSON.stringify(CANON_PERCENT);
  check(
    'P3 合计=100=WEATHER_PERCENT_SUM，静态权重表序/值对齐',
    ok,
    `Σ=${String(sum)}；WEATHER_PERCENT_SUM=${String(mod.WEATHER_PERCENT_SUM)}；WEATHER_SET_SIZE=${String(mod.WEATHER_SET_SIZE)}；weights=${JSON.stringify(weights)}`,
  );
}

// ─────────── P4 守卫真在生效（四坏一好；坏样本必须抛，且文本含「不许增删」） ───────────
{
  const goodWeights = CANON_NAMES.map((name, i) => ({ name, weight: CANON_PERCENT[i] }));
  const bad = [
    ['6 名（去阴）', goodWeights.slice(0, 6)],
    ['8 名（多一名）', [...goodWeights, { name: '雨夹雪', weight: 1 }]],
    ['7 名乱序', [...goodWeights].reverse()],
    ['晴 尾空格', goodWeights.map((entry, i) => (i === 0 ? { name: '晴 ', weight: entry.weight } : entry))],
  ];
  const guard = mod.assertWeatherVocabulary;
  /**
   * 跑一次守卫：**不是**「静默返回」才算过；抛了就把原样消息带出来。
   * 先查 `typeof guard === 'function'`（**不能省**）：NC-1 变异体把守卫整段删掉 ⇒
   * 少了这一查会把整份机检**崩掉**（0 条 FAIL）而不是报 FAIL。
   */
  const tryIt = (fn) => {
    try {
      fn();
      return { threw: false, message: '（静默返回 ⇒ 空壳）' };
    } catch (error) {
      return { threw: true, message: error instanceof Error ? error.message : String(error) };
    }
  };
  const guardRun = typeof guard === 'function' ? tryIt(() => guard(goodWeights)) : { threw: false, message: '（assertWeatherVocabulary 未从桶导出）' };
  const guardBad = bad.map(([label, weights]) => ({ label, ...tryIt(() => guard(weights)) }));
  // 真调用链：世界侧 `runWorld` 也必须拒（守卫挂在 `advanceToEvent` 上）。
  // 原为 `windowTicks: 3`、现为事件驱动（2026-10-15 所有者裁定）⇒ 改给事件序（时刻＋Δt，取自夹具）。
  const chainProbe =
    typeof mod.runWorld === 'function'
      ? tryIt(() =>
          mod.runWorld({
            anchor: { seed: 'spec-fix-world-p4', opaque: {} },
            events: chain.slice(0, 2),
            weatherWeights: bad[0][1],
            eventWeights: fixture.eventWeights,
            anchorSha256: 'p4',
            modelCallCount: 0,
          }),
        )
      : { threw: false, message: '（runWorld 未从桶导出）' };
  const ok = guardBad.every((entry) => entry.threw && entry.message.includes('不许增删')) && guardRun.threw === false && chainProbe.threw && chainProbe.message.includes('不许增删');
  check(
    'P4 守卫挂进调用链（4 坏样本全抛＋文本含「不许增删」；7 名好表放行）',
    ok,
    `好表=${guardRun.threw ? `抛(${guardRun.message})` : '放行'}；坏表=${JSON.stringify(guardBad)}；runWorld=${chainProbe.threw ? `抛(${chainProbe.message})` : '静默'}`,
  );
}

// ─────────── P5 两维 id 枚举＋8 中文名一字未改 ───────────
{
  const natureIds = compileMod.WORLD_NATURE_IDS;
  const civIds = compileMod.WORLD_CIV_IDS;
  const natureNames = compileMod.WORLD_NATURE_TYPES;
  const civNames = compileMod.WORLD_CIV_TYPES;
  const eq = (actual, expected) => Array.isArray(actual) && JSON.stringify(actual) === JSON.stringify(expected);
  const ok =
    eq(natureIds, CANON_NATURE_IDS) && eq(civIds, CANON_CIV_IDS) && eq(natureNames, CANON_NATURE_TYPES) && eq(civNames, CANON_CIV_TYPES);
  check(
    'P5 两维 id 枚举全等＋8 中文名一字未改',
    ok,
    `nature_ids=${JSON.stringify(natureIds)}；civ_ids=${JSON.stringify(civIds)}；nature_names=${JSON.stringify(natureNames)}；civ_names=${JSON.stringify(civNames)}`,
  );
}

// ─────────── P6 id↔name 一一对应、无重复、不与参数 id 混写 ───────────
{
  const natureIds = compileMod.WORLD_NATURE_IDS ?? [];
  const civIds = compileMod.WORLD_CIV_IDS ?? [];
  const unique = (list) => new Set(list).size === list.length;
  const idOf = compileMod.worldIdOf;
  const idOfOk =
    typeof idOf === 'function' &&
    CANON_NATURE_IDS.every((id, i) => idOf('nature', i) === id) &&
    CANON_CIV_IDS.every((id, i) => idOf('civ', i) === id);
  const paramIds = compileMod.WORLD_PARAM_IDS ?? [];
  const mixed = [...natureIds, ...civIds].filter((id) => paramIds.includes(id));
  const ok =
    natureIds.length === CANON_NATURE_IDS.length &&
    civIds.length === CANON_CIV_IDS.length &&
    unique(natureIds) &&
    unique(civIds) &&
    idOfOk &&
    mixed.length === 0;
  check(
    'P6 id↔name 一一对应（4＋4）、无重复、env_nature/env_civ 未混写',
    ok,
    `唯一性=${String(unique(natureIds))}/${String(unique(civIds))}；worldIdOf=${String(idOfOk)}；混写=${JSON.stringify(mixed)}`,
  );
}

// ─────────── P7 资产对账（直读资产行；**按语义锚点定位**，不靠绝对行号） ───────────
/** 单元格切分（表行 `| a | b | c |` → `['a','b','c']`）。 */
const cells = (text) => text.split('|').map((part) => part.trim());
/** 数据行判定：首列是冻结七名之一。 */
const isCanonRow = (text) => CANON_NAMES.includes(cells(text)[1]);
/** 表头判定：三列表头逐字等于 `天气|概率|环境描述`。 */
const isWeatherHeader = (text) => JSON.stringify(cells(text).slice(1, 4)) === JSON.stringify(WEATHER_TABLE_HEADER);
/**
 * 定位天气表：表头 → **跳过表头后第一行**（分隔行）→ **紧跟的连续数据行**。
 * 返回 `{from,to,rows}`：`from`／`to` 都是 **1-based 行号**（与资产位点报告同一坐标）；
 * 行数≠7 ⇒ 由断言体抓（此处不静默截断）。
 */
function locateWeatherTable(lineTexts) {
  const start = lineTexts.findIndex(isWeatherHeader);
  if (start === -1) return { from: 0, to: 0, rows: [] };
  const rows = [];
  for (let i = start + 2; i < lineTexts.length && isCanonRow(lineTexts[i]); i += 1) rows.push(lineTexts[i]);
  return { from: start + 3, to: start + 2 + rows.length, rows };
}
/** **断言体**（负控制直接喂篡改文本给它，**必须返回 false**）。 */
function weatherTableVerdict(rows) {
  if (rows.length !== CANON_NAMES.length) return false;
  return rows.every((text, i) => {
    const c = cells(text);
    return c[1] === CANON_NAMES[i] && c[2] === `${String(CANON_PERCENT[i])}%`;
  });
}

/** P7 定位结果与 P9 事件链：**模块级**（NC-A 负控制要复用同一份真盘文本/定位）。 */
const located = locateWeatherTable(assetLines(ASSET_SYSTEM));
{
  const tagRows = TAG_ID_ROWS.map((line) => ({ line, text: assetLine(ASSET_TAGS, line) }));
  const namesOk = weatherTableVerdict(located.rows);
  /** **位置金丝雀**：定位链必须落在读盘实测行（现盘＝455–461）；整体再漂 ⇒ FAIL，不静默。 */
  const posOk =
    located.from === SYSTEM_WEATHER_ROWS_ACTUAL[0] && located.to === SYSTEM_WEATHER_ROWS_ACTUAL[1];
  const idsFromAsset = tagRows.map((row) => cells(row.text)[2].replace(/`/gu, ''));
  const idsOk = JSON.stringify(idsFromAsset) === JSON.stringify([...CANON_NATURE_IDS, ...CANON_CIV_IDS]);
  const ok = namesOk && posOk && idsOk;
  check(
    'P7 资产对账（世界系统.md 天气表按锚点定位 ／ 世界标签库.md L20…L240 按冻结行号）',
    ok,
    `冻结位点=${String(SYSTEM_WEATHER_ROWS[0])}–${String(SYSTEM_WEATHER_ROWS[1])}；定位位点=${String(located.from)}–${String(located.to)}（与实测位点全等=${String(posOk)}）；` +
      `天气行=${JSON.stringify(located.rows.map((text) => cells(text).slice(1, 3).join('/')))}；id 行=${JSON.stringify(idsFromAsset)}`,
  );
}

// ─────────── P8 参数表本批未动 ───────────
{
  const raw = JSON.parse(readFileSync(join(APP, 'data', 'parameters.json'), 'utf8').replace(/^\uFEFF/u, ''));
  const items = Array.isArray(raw?.parameters) ? raw.parameters : [];
  const ids = items.map((item) => item.id);
  const missingIds = PARAM_IDS_EXPECTED.filter((id) => !ids.includes(id));
  const weatherNamed = items.filter((item) => CANON_NAMES.some((name) => String(item.name).includes(name)));
  const ok = items.length === PARAM_COUNT && missingIds.length === 0 && weatherNamed.length === 0;
  check(
    'P8 参数表未动（31 项／env_nature・env_civ 仍在／无天气键）',
    ok,
    `行数=${String(items.length)}（基准 ${String(PARAM_COUNT)}）；缺 id=${JSON.stringify(missingIds)}；天气键=${JSON.stringify(weatherNamed.map((item) => item.id))}`,
  );
}

// ─────────── P9 事件驱动口径：**事件入口算真实 Δt → 世界逐值照用**（旧口径在 P4 只查守卫） ───────────
{
  // `runWorld` 必须**包在 try 里**：负控制 NC-1 的变异体（七名删成 6）会让 P9 这一步抛 ⇒
  // 不包则整份机检**崩掉**（0 条 FAIL），包了才如实变成一条 FAIL。
  let record = null;
  let p9Thrown = null;
  try {
    record = mod.runWorld({
      anchor: { seed: 'spec-cww-p9', opaque: {} },
      events: chain,
      weatherWeights: fixture.weatherWeights,
      eventWeights: fixture.eventWeights,
      anchorSha256: 'p9',
      modelCallCount: 0,
    });
  } catch (error) {
    p9Thrown = error instanceof Error ? error.message : String(error);
  }
  const obs = record?.observations ?? [];
  const lastAt = chain[chain.length - 1].atEpochSeconds;
  const atOk = obs.length === chain.length && obs.every((o, i) => o.atEpochSeconds === chain[i].atEpochSeconds);
  const dtOk = obs.length === chain.length && obs.every((o, i) => o.elapsedSeconds === chain[i].elapsedSeconds);
  const countOk = record?.eventCount === chain.length && obs.length === chain.length;
  const windowOk = record?.elapsedWindowSeconds === lastAt - fixture.initialEpochSeconds;
  const declOk =
    typeof record?.windowDeclaration === 'string' &&
    record.windowDeclaration.includes(`事件条数 = ${String(chain.length)}`) &&
    record.windowDeclaration.includes(`窗口总 Δt = ${String(record.elapsedWindowSeconds)} 秒`) &&
    record.windowDeclaration.includes('tick 已删');
  const monotone = chain.every((step, i) => i === 0 || step.atEpochSeconds >= chain[i - 1].atEpochSeconds);
  check(
    'P9 事件驱动：观测的时刻/Δt 与事件入口链逐值相同＋窗口总 Δt＝末事件−初始锚点（无 tick）',
    p9Thrown === null && atOk && dtOk && countOk && windowOk && declOk && monotone,
    p9Thrown === null
      ? `事件条数=${String(chain.length)}；逐格时刻全等=${String(atOk)}／Δt 全等=${String(dtOk)}；窗口总 Δt 实测=${String(record.elapsedWindowSeconds)}／入口链推算=${String(lastAt - fixture.initialEpochSeconds)}；声明=${JSON.stringify(record.windowDeclaration)}；锚点只增=${String(monotone)}`
      : `runWorld 抛=${p9Thrown}`,
  );
}

// ─────────── NC-A 负控制：**篡改资产文本 ⇒ P7 断言体必须返回 false**（真报错，不是静默通过） ───────────
/** 篡改对照：① 末行改数（阴 5%→6%，行数仍 7）② 去末行（少一档，行数 6）。 */
const tamperedRows = [
  [...located.rows.slice(0, 6), located.rows[6].replace('5%', '6%')],
  located.rows.slice(0, 6),
];
const tamperVerdicts = tamperedRows.map((rows) => `n=${String(rows.length)}→${String(weatherTableVerdict(rows))}`);
check(
  'NC-A 负控制：篡改资产文本 ⇒ P7 断言体必须报 false',
  weatherTableVerdict(located.rows) === true && tamperedRows.every((rows) => weatherTableVerdict(rows) === false),
  `真盘判真=${String(weatherTableVerdict(located.rows))}；篡改后=${JSON.stringify(tamperVerdicts)}`,
);

// ─────────── NC-B 负控制：**事件驱动路径不得「不接线也静默通过」**（见证值全部取自夹具，不自定数值） ───────────
{
  /** 跑一把并取签名；**抛也算一种签名**（`…__threw:<msg>`）⇒ 变异体里 runWorld 拒单格事件也不会崩机检。 */
  const sigma = (events) => {
    try {
      return JSON.stringify(
        mod.runWorld({ anchor: { seed: 'nc-b', opaque: {} }, events, weatherWeights: fixture.weatherWeights, eventWeights: fixture.eventWeights, anchorSha256: 'nc-b', modelCallCount: 0 }).observations.map((o) => [o.index, o.atEpochSeconds, o.elapsedSeconds, o.weather]),
      );
    } catch (error) {
      return `__threw:${error instanceof Error ? error.message : String(error)}`;
    }
  };
  const e0 = fixture.eventEpochSeconds;
  // ① 把第 2 个事件时刻后移 1s（仍只增）⇒ 该格时刻与下一格 Δt 必须随之改变（Δt 真由时刻相减而来）
  const moved = anchorMod.advanceEventChain(fixture.initialEpochSeconds, [e0[0], e0[1] + 1, ...e0.slice(2)]);
  const dtMoved = sigma(chain) !== sigma(moved);
  // ② 事件格数变了 ⇒ 产出必须变（1 格 vs 2 格）；③ 链首 Δt＝首时刻−初始锚点（δ 与时刻不是同一把刻度）
  const countMoved = sigma([chain[0]]) !== sigma(chain.slice(0, 2));
  const entryOk = chain[0].elapsedSeconds === e0[0] - fixture.initialEpochSeconds;
  const emptyOutcome = sigma([]).startsWith('__threw:') ? `抛(${sigma([]).replace('__threw:', '')})` : '静默返回（空壳）';
  const ok = dtMoved && countMoved && entryOk && emptyOutcome.startsWith('抛(');
  check(
    'NC-B 负控制：挪一个事件时刻／改事件格数 ⇒ 产出必变（不接线＝空壳会露）＋空事件必抛',
    ok,
    `挪第 2 个时刻 1s⇒签名改变=${String(dtMoved)}；格数 1→2⇒签名改变=${String(countMoved)}；链首 Δt＝首时刻−初始锚点=${String(entryOk)}；空事件=${emptyOutcome}`,
  );
}

// ─────────── 汇总 ───────────
const failed = results.filter((result) => !result.ok);
for (const result of results) console.log(`${result.ok ? 'PASS' : 'FAIL'}  ${result.id}  —  ${result.detail}`);
console.log(`[check-world-weather] 判据＝${String(results.length)} 条（P1–P9 ＋ NC-A／NC-B 负控制）；通过 ${String(results.length - failed.length)}／失败 ${String(failed.length)}；被测根=${ROOT}`);
console.log(`[check-world-weather] 指纹 src/core/world/weather.ts=${fingerprints['src/core/world/weather.ts'].slice(0, 12)}… dist/core/world/weather.js=${fingerprints['dist/core/world/weather.js'].slice(0, 12)}…`);
process.exitCode = failed.length === 0 ? 0 : 1;
