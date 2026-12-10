#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-9.mjs —— C 类「部分实现」第 9 条（`刺激与接口.md` §2 两条结构检查）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/stimulus/guide-self-containment.js`。
 * 资产：`刺激与接口.md` L107（节标题）／L109／L111／L112（检查一）／L114／L116／L117（检查二）／L119（两条同时验什么）。
 * 主表：`app/reports/design-code-pending-master.md` 行内锚 `L107~L119︱N｜两条结构检查（指导不引用材料／删材料指导仍完整）`。
 * 判据＝`_tmp/partial-9/criteria-frozen.md` J1–J9 的可执行形态：P1–P7；负控制 NC1..NC12（NC12＝反空跑）。
 */
const DIST = new URL('../../dist/', import.meta.url);
const ROOT = new URL('../../', import.meta.url);
const SRC = new URL('../../src/', import.meta.url);
const { readFileSync } = await import('node:fs');

let mod;
try {
  mod = await import(new URL('core/stimulus/guide-self-containment.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-9] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}
const { SECTION_TITLE, MUTUAL_EMBEDDING_QUOTE, MATERIAL_KINDS, STRUCTURAL_CHECKS, materialLeaks, structuralViolations, assertStructuralChecks, quoteViolations, assertCheckTable } = mod;

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => {
  try {
    fn();
    return null;
  } catch (error) {
    return String(error?.message ?? error);
  }
};
const clone = (rows) => rows.map((r) => ({ ...r, quotes: r.quotes.map((q) => ({ ...q })) }));

const asset = readFileSync(new URL('../刺激与接口.md', ROOT), 'utf8').split(/\r?\n/);
const assetLine = (n) => (asset[n - 1] ?? '').trim();

// ── P1 恰 2 条 ＋ id 同序 ─────────────────────────────────────
check('P1 恰 2 条结构检查', STRUCTURAL_CHECKS.length === 2, `len=${STRUCTURAL_CHECKS.length}`);
check('P1 id 同序 一→二', STRUCTURAL_CHECKS.map((r) => r.id).join('') === '一二', STRUCTURAL_CHECKS.map((r) => r.id).join(''));
check('P1 L107 逐字含「两条」', assetLine(107).includes('两条'), assetLine(107));

// ── P2 引文整行全等 ＋ 行号互异有序 ──────────────────────────
const PAIRS = [[0, 'L109'], [0, 'L111'], [0, 'L112'], [1, 'L114'], [1, 'L116'], [1, 'L117']];
for (const [i, line] of PAIRS) {
  const n = Number(line.slice(1));
  const row = STRUCTURAL_CHECKS[i];
  const own = line === row.titleLine ? row.title : row.quotes.find((q) => q.line === line)?.text;
  check(`P2 引文整行全等 ${line}`, own === assetLine(n) && assetLine(n).length > 0, `row=${own}|asset=${assetLine(n)}`);
}
check('P2 行号互异有序', STRUCTURAL_CHECKS.flatMap((r) => [r.titleLine, ...r.quotes.map((q) => q.line)]).join(',') === 'L109,L111,L112,L114,L116,L117', STRUCTURAL_CHECKS.flatMap((r) => [r.titleLine, ...r.quotes.map((q) => q.line)]).join(','));
check('P2 名册违例 0 条', quoteViolations(STRUCTURAL_CHECKS, asset).length === 0, JSON.stringify(quoteViolations(STRUCTURAL_CHECKS, asset)));
check('P2 assertCheckTable 不抛', throws(() => assertCheckTable(STRUCTURAL_CHECKS, asset)) === null, 'no-throw');

// ── P3 L107／L119 逐字 ＋ 主表锚可检索 ───────────────────────
check('P3 L107 节标题整行全等', SECTION_TITLE === assetLine(107), SECTION_TITLE);
check('P3 L119 整行全等', MUTUAL_EMBEDDING_QUOTE === assetLine(119), MUTUAL_EMBEDDING_QUOTE);
const master = readFileSync(new URL('reports/design-code-pending-master.md', ROOT), 'utf8');
check('P3 主表锚行可检索', master.includes('L107~L119︱N｜两条结构检查（指导不引用材料／删材料指导仍完整）'), 'master-hit');

// ── P4 材料三类逐字（L111） ─────────────────────────────────
check('P4 材料恰三类且同序', MATERIAL_KINDS.join('/') === '环境/记忆/用户说过的话', MATERIAL_KINDS.join('/'));
check('P4 三类都在 L111 里', MATERIAL_KINDS.every((k) => assetLine(111).includes(k)), MATERIAL_KINDS.join(','));

// ── P5 行为①：指导引材料 ⇒ 违例；干净 ⇒ 0 ──────────────────
const clean = { guide: '语气放软,句子短一点,别替她把话说满', materials: { environment: ['窗外在下雨'], memory: ['她上周说过怕冷'], userSaid: ['你还好吗'] } };
const dirty = { guide: '窗外在下雨,所以语气放软', materials: clean.materials };
check('P5 干净上下文违例 0 条', structuralViolations(clean).length === 0, JSON.stringify(structuralViolations(clean)));
check('P5 引材料的环境片段被点名', materialLeaks(dirty).some((l) => l.kind === '环境' && l.span === '窗外在下雨'), JSON.stringify(materialLeaks(dirty)));
check('P5 空片段不算材料命中', materialLeaks({ guide: '随便说点什么', materials: { environment: [''], memory: [], userSaid: [] } }).length === 0, 'empty-span');

// ── P6 行为②：删材料后两侧缺一边 ────────────────────────────
check('P6 只留指导为空 ⇒ 违例', structuralViolations({ ...clean, guide: '   ' }).some((m) => m.includes('只留指导')), JSON.stringify(structuralViolations({ ...clean, guide: '   ' })));
check('P6 只留材料为空 ⇒ 违例', structuralViolations({ guide: clean.guide, materials: { environment: [], memory: [], userSaid: [] } }).some((m) => m.includes('只留材料')), 'empty-materials');

// ── P7 写入口仍恰 5 条 ＋ 新件写盘符号 0 ────────────────────
const uiApi = readFileSync(new URL('adapters/ui-api.ts', SRC), 'utf8');
const writeActions = /^export const WRITE_ACTIONS.*?=\s*\[([^\n]*)\]/m.exec(uiApi);
const writeCount = writeActions === null ? -1 : (writeActions[1].match(/'POST /g) ?? []).length;
check('P7 写入口仍恰 5 条', writeCount === 5, `写入口=${String(writeCount)}`);
const mine = readFileSync(new URL('core/stimulus/guide-self-containment.ts', SRC), 'utf8');
check('P7 新件写盘符号 0', !/node:fs|writeFileSync|appendFileSync|mkdirSync/.test(mine), 'no-write');

// ── 负控制（必须真抛错，且点中该条） ───────────────────────
const nc1 = throws(() => assertStructuralChecks(dirty));
check('NC1 指导引用环境 ⇒ 抛且点「一：指导引用了环境」', nc1 !== null && nc1.includes('一：指导引用了环境'), `msg=${nc1}`);
const nc2 = throws(() => assertStructuralChecks({ guide: '她上周说过怕冷,所以语气放软', materials: clean.materials }));
check('NC2 指导引用记忆 ⇒ 抛且点「一：指导引用了记忆」', nc2 !== null && nc2.includes('一：指导引用了记忆'), `msg=${nc2}`);
const nc3 = throws(() => assertStructuralChecks({ guide: '你还好吗?我先不问了', materials: clean.materials }));
check('NC3 指导引用用户原话 ⇒ 抛且点「一：指导引用了用户说过的话」', nc3 !== null && nc3.includes('一：指导引用了用户说过的话'), `msg=${nc3}`);
const nc4 = throws(() => assertStructuralChecks({ ...clean, guide: '' }));
check('NC4 只留指导为空 ⇒ 抛且点「只留指导」', nc4 !== null && nc4.includes('二：只留指导时「该怎么表达」缺失'), `msg=${nc4}`);
const nc5 = throws(() => assertStructuralChecks({ guide: clean.guide, materials: { environment: [], memory: [], userSaid: [] } }));
check('NC5 只留材料为空 ⇒ 抛且点「只留材料」', nc5 !== null && nc5.includes('二：只留材料时「在说什么」缺失'), `msg=${nc5}`);
const nc6 = throws(() => assertCheckTable(clone(STRUCTURAL_CHECKS).slice(0, 1), asset));
check('NC6 砍成 1 条 ⇒ 抛且点「恰 2 条」', nc6 !== null && nc6.includes('恰 2 条'), `msg=${nc6}`);
const nc7 = throws(() => { const rows = clone(STRUCTURAL_CHECKS); [rows[0], rows[1]] = [rows[1], rows[0]]; assertCheckTable(rows, asset); });
check('NC7 次序对调 ⇒ 抛且点「id 必须是」', nc7 !== null && nc7.includes('「一」「二」同序'), `msg=${nc7}`);
const nc8 = throws(() => { const rows = clone(STRUCTURAL_CHECKS); rows[0].quotes[0].text = `${assetLine(111)}${assetLine(112)}`; assertCheckTable(rows, asset); });
check('NC8 引文拼接（非整行） ⇒ 抛且点「引文跨行」', nc8 !== null && nc8.includes('引文跨行或改动'), `msg=${nc8}`);
const nc9 = throws(() => { const rows = clone(STRUCTURAL_CHECKS); rows[1].quotes[1].line = 'L99999'; assertCheckTable(rows, asset); });
check('NC9 行号 L99999（超出资产） ⇒ 抛且点「trace 断开」', nc9 !== null && nc9.includes('trace 断开'), `msg=${nc9}`);
const nc10 = throws(() => { const rows = clone(STRUCTURAL_CHECKS); rows[1].quotes[1].line = 'L112'; rows[1].quotes[1].text = assetLine(112); assertCheckTable(rows, asset); });
check('NC10 行号重复 ⇒ 抛且点「trace 重复」', nc10 !== null && nc10.includes('trace 重复'), `msg=${nc10}`);
const nc11 = throws(() => assertStructuralChecks({ guide: '', materials: { environment: [], memory: [], userSaid: [] } }));
check('NC11 双违例（指导与材料都空） ⇒ 抛且同时点两处', nc11 !== null && nc11.includes('只留指导') && nc11.includes('只留材料'), `msg=${nc11}`);

// ── NC12 负控制的负控制：合法样本必须零违例（防「一律报错」假阳性） ──
check('NC12 合法样本违例必须为 0（反空跑）', structuralViolations(clean).length === 0 && quoteViolations(clone(STRUCTURAL_CHECKS), asset).length === 0, 'both-0');

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} —— ${r.detail}`);
const messages = [nc1, nc2, nc3, nc4, nc5, nc6, nc7, nc8, nc9, nc10, nc11];
console.log(`[check-partial-9] 负控制报错文本种类=${String(new Set(messages).size)}/11`);
console.log(`[check-partial-9] ${results.length - failed.length}/${results.length} 通过`);
process.exit(failed.length === 0 ? 0 : 1);
