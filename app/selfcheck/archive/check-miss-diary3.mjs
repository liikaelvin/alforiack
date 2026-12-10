#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary3.mjs —— 日记「未见 211」**第三组**三条结构落地的**只读机检**
 *
 * 被测对象＝`app/src/core/diary/library.ts`（**直接 import 源文件**；Node 24 type stripping，口径抄
 * `check-miss-diary2.mjs`；**不读 `dist`**，免得改源码没重建时验到旧产物）。
 * 判据（动手前冻结；依据＝`日记系统.md`／`参数清单.md` 正文，**不取被测文件自己的字面量**）：
 * - D7 封存＝**合取**（L280 表行；L284–285「"低强度"指的是**重读那一刻重新评出的强度**,不是当初落盘时的强度」；
 *   `参数清单.md` #75 **L378**／**L678**）⇒ 两项都真才封存；拿**落盘时**的强度来判 ⇒ 真报错。
 *   （原注写作 L354／L654，两处均指错行：L354＝「65 全局种子」行、L654＝`编码权重 = min(...)` 代码块；
 *    本档更正为 L378／L678，并由 C1「引文对齐」逐行机检，不再只是注释。）
 * - D8 销毁＝**主动、不可逆、只有她能执行**（L281；L692「销毁日记｜只有她｜那一篇没有了」）⇒ 非她真报错；删了就不在。
 * - D9 Step 7 `self_concept`：**只有她能改**（L366／L411）、形态＝一组陈述＋每条一个确信度（L367／L365）。
 *
 * ## 负控制（≥2；**在内存变异体上必须真报错／或必须变静默**，不写盘、不起子进程）
 * 变异体走 **data: URL** 动态 `import()`（本件零写操作 ⇒ `check-all` 不会把它当写者跳过）。
 * 读数走 stdout；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const LIB_TS = fileURLToPath(new URL('../../src/core/diary/library.ts', import.meta.url));

let libText;
try {
  libText = readFileSync(LIB_TS, 'utf8');
} catch (error) {
  console.error(`[check-miss-diary3] 前置不满足：读不到 src/core/diary/library.ts（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源文件指纹（读数要带指纹）。 */
const fp = createHash('sha256').update(libText).digest('hex').slice(0, 16);

/** 资产正文在**工作区根**（＝`app/selfcheck/` 的上两级）。 */
const ASSETS = fileURLToPath(new URL('../../../', import.meta.url));
/** 读资产一行（1-based，越界 ⇒ 空串）。 */
const lineOf = (file, n) => readFileSync(`${ASSETS}/${file}`, 'utf8').split(/\r?\n/)[n - 1] ?? '';

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

let ts;
try {
  const { createRequire } = await import('node:module');
  ts = createRequire(import.meta.url)('typescript');
} catch (error) {
  console.error(`[check-miss-diary3] 前置不满足：读不到 typescript（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}
const stripTypes = (source) =>
  ts.transpileModule(source, {
    fileName: 'library.ts',
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, isolatedModules: true },
  }).outputText;
const loadVariant = (text, tag) =>
  import(`data:text/javascript;base64,${Buffer.from(stripTypes(text), 'utf8').toString('base64')}#${tag}`);

// 只在**变异体**里用的原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const ANCHOR_D7 = "if ('strengthAtWrite' in conjuncts) {";
const ANCHOR_D8 = "if (actor !== '她') {";
const ANCHOR_D9 = 'if (rows.length === 0) {';

/** 夹具:一条「有内容」的日记（**不是产品数值**）。 */
const entryOf = (date, text = '') => ({
  date, state: text.trim() === '' ? '空白日' : '有内容', author: '她', text,
  trace: '', inferred: false, backfilled: false,
});
const throwsOf = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};

try {
  const real = await loadVariant(libText, 'real');

  // ─────────── D7 封存＝合取（L280／L284–285；参数清单 #75 L378／L678） ───────────
  const both = real.sealVerdict({ longUnread: true, strengthAtRereadLow: true });
  const one = [real.sealVerdict({ longUnread: false, strengthAtRereadLow: true }),
    real.sealVerdict({ longUnread: true, strengthAtRereadLow: false })];
  check('D7a 正控 两项都真才封存；任一项不真 ⇒ 不封存（合取）',
    both.sealed === true && one.every((v) => v.sealed === false),
    `两项都真=${String(both.code)}；各缺一项=${one.map((v) => String(v.code)).join(' / ')}`);

  const writeStrengthThrew = throwsOf(() => real.sealVerdict({ longUnread: true, strengthAtRereadLow: true, strengthAtWrite: 0.1 }));
  check('D7b 用**落盘时**的强度参与判据 ⇒ **真报错**（L285 明写不是那一次的强度）',
    writeStrengthThrew !== null,
    writeStrengthThrew === null ? '**静默通过**' : `报错（${String(writeStrengthThrew).slice(0, 40)}）`);

  const missingThrew = throwsOf(() => real.sealVerdict({ longUnread: true }));
  check('D7c 合取项没显式给（未载即拒，不设默认值）⇒ **真报错**', missingThrew !== null,
    missingThrew === null ? '**静默通过**' : `报错（${String(missingThrew).slice(0, 40)}）`);

  const lib3 = [entryOf('2030-05-01', 'A'), entryOf('2030-05-02', 'B'), entryOf('2030-05-03', 'C')];
  const searchable = real.searchableEntries(lib3, ['2030-05-02']);
  check('D7d 封存后「仍在系统中，但不再被主动检索」（L280 括注）⇒ 只从检索面摘掉，库本体 3 条不动',
    searchable.length === 2 && lib3.length === 3 && searchable.some((e) => e.date === '2030-05-01'),
    `检索面=${String(searchable.length)}；库本体=${String(lib3.length)}`);

  // 负控制①：把 D7 的守卫改成 `if (false) {` ⇒ 拿落盘时强度来判必须变成**静默通过**。
  const noD7 = libText.replace(ANCHOR_D7, 'if (false) {');
  if (noD7 === libText) {
    check('负控制① 删掉 D7 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D7}\``);
  } else {
    const mutated = await loadVariant(noD7, 'd7');
    const threw = throwsOf(() => mutated.sealVerdict({ longUnread: true, strengthAtRereadLow: true, strengthAtWrite: 0.1 }));
    check('负控制① 删掉 D7 守卫后「落盘时强度」必须变成静默通过（否则 D7b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D7b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D8 销毁：只有她、且不可逆（L281／L692） ───────────
  const lib8 = [entryOf('2030-06-01', 'A'), entryOf('2030-06-02', 'B')];
  let destroyOk = false;
  let destroyDetail = '';
  try {
    const out = real.destroyEntry(lib8, '2030-06-01', '她');
    destroyOk = out.library.length === 1 && out.library[0].date === '2030-06-02'
      && out.destroyedDate === '2030-06-01' && lib8.length === 2;
    destroyDetail = `剩=${out.library.map((e) => e.date).join(',')}；入参库仍=${String(lib8.length)} 条；destroiedDate=${out.destroyedDate}`;
  } catch (error) {
    destroyDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  check('D8a 正控 她销毁 ⇒ 那一篇**从库里去掉**（L199「划掉」是标记，L281 销毁是删除）；入参不动', destroyOk, destroyDetail);

  const notHer = ['用户', '飞升者'].map((actor) => throwsOf(() => real.destroyEntry(lib8, '2030-06-01', actor)));
  check('D8b 用户／飞升者销毁 ⇒ **真报错**（L281「只有她能执行」／L692「销毁日记｜只有她」）',
    notHer.every((message) => message !== null),
    `用户=${notHer[0] === null ? '**静默通过**' : '报错'}；飞升者=${notHer[1] === null ? '**静默通过**' : '报错'}`);

  const againThrew = throwsOf(() => real.destroyEntry(real.destroyEntry(lib8, '2030-06-01', '她').library, '2030-06-01', '她'));
  check('D8c 销毁后**再销毁同一天** ⇒ **真报错**（不可逆：没有第二个可销毁的对象，也没有恢复入口）',
    againThrew !== null, againThrew === null ? '**静默通过**' : `报错（${String(againThrew).slice(0, 34)}）`);

  // 负控制②：把 D8 的「只有她」守卫改成 `if (false) {` ⇒ 用户销毁必须变成静默通过。
  const noD8 = libText.replace(ANCHOR_D8, 'if (false) {');
  if (noD8 === libText) {
    check('负控制② 删掉 D8 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D8}\``);
  } else {
    const mutated = await loadVariant(noD8, 'd8');
    const threw = throwsOf(() => mutated.destroyEntry(lib8, '2030-06-01', '用户'));
    check('负控制② 删掉 D8 守卫后「用户销毁」必须变成静默通过（否则 D8b 抓不住越权）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D8b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D9 Step 7 self_concept：只有她能改；陈述＋确信度（L366／L367／L411） ───────────
  const author = real.selfConceptWriteVerdict('她');
  const others = ['用户', '飞升者'].map((actor) => real.selfConceptWriteVerdict(actor));
  check('D9a 只有她能改自我认知；用户／飞升者 ⇒ 明拒（L366「只有她能改——她是作者」）',
    author.allowed === true && others.every((v) => v.allowed === false),
    `她=${String(author.code)}；用户=${String(others[0].code)}；飞升者=${String(others[1].code)}`);

  const good = [{ statement: '我害怕被丢下', confidence: 0.7 }];
  const badRows = [
    throwsOf(() => real.assertSelfConceptStatements([])),
    throwsOf(() => real.assertSelfConceptStatements([{ statement: '   ', confidence: 0.5 }])),
    throwsOf(() => real.assertSelfConceptStatements([{ statement: '我在', confidence: Number.NaN }])),
  ];
  check('D9b 一组陈述＋每条一个确信度：正控通过；空表／空陈述／确信度非有限数 ⇒ 三种都**真报错**（L367）',
    real.assertSelfConceptStatements(good).length === 1 && badRows.every((m) => m !== null),
    `正控条数=1；三种坏输入=${badRows.map((m) => (m === null ? '**静默通过**' : '报错')).join('/')}`);

  // 负控制③：把 D9 的空表守卫改成 `if (false) {` ⇒ 空表必须变成静默通过。
  const noD9 = libText.replace(ANCHOR_D9, 'if (false) {');
  if (noD9 === libText) {
    check('负控制③ 删掉 D9 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D9}\``);
  } else {
    const mutated = await loadVariant(noD9, 'd9');
    const threw = throwsOf(() => mutated.assertSelfConceptStatements([]));
    check('负控制③ 删掉 D9 守卫后「空表」必须变成静默通过（否则 D9b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D9b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── C1 引文对齐：本档引用的行号＋原样串逐行核（读不到资产 ⇒ FAIL，不静默跳过） ───────────
  const CITES = [
    ['日记系统.md', 280, '可封存'], ['日记系统.md', 280, '长期未被重读'],
    ['日记系统.md', 281, '主动的、不可逆的删除'], ['日记系统.md', 284, '同一个合取条件'],
    ['日记系统.md', 285, '重读那一刻重新评出的强度'], ['日记系统.md', 285, '不是当初落盘时的强度'],
    ['日记系统.md', 366, '只有她能改'], ['日记系统.md', 367, '确信度'],
    ['日记系统.md', 411, '只有她能改'], ['日记系统.md', 692, '只有她'],
    ['参数清单.md', 378, '封存判据'], ['参数清单.md', 378, '合取'],
    ['参数清单.md', 678, '日记封存'], ['参数清单.md', 678, '长期未重读'],
  ];
  const citeBad = [];
  let citeErr = '';
  try {
    for (const [file, n, text] of CITES) if (!lineOf(file, n).includes(text)) citeBad.push(`${file}:${String(n)}「${text}」`);
  } catch (error) { citeErr = error instanceof Error ? error.message : String(error); }
  check(`C1 引文对齐 本档 ${String(CITES.length)} 处「文件:行号＋原样串」逐行对上（读不到资产 ⇒ FAIL）`,
    citeErr === '' && citeBad.length === 0,
    citeErr !== '' ? `读不到资产：${citeErr}`
      : citeBad.length === 0
        ? `${String(CITES.length)}/${String(CITES.length)} 对齐（日记系统 L280／L281／L284／L285／L366／L367／L411／L692；参数清单 L378／L678）`
        : `对不上：${citeBad.join('、')}`);

  console.log(`[check-miss-diary3] 源码指纹 sha256_16=${fp}（app/src/core/diary/library.ts）`);
} catch (error) {
  console.error(`[check-miss-diary3] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary3] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
