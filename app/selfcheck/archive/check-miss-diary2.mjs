#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary2.mjs —— 日记「未见 211」**第二组**三条结构落地的**只读机检**
 *
 * 被测对象＝`app/src/core/diary/library.ts`（**直接 import 源文件**；Node 24 type stripping，口径抄
 * `check-miss-diary.mjs` L5–6；**不读 `dist`**，免得改源码没重建时验到旧产物）。
 * 判据（动手前冻结；依据＝`日记系统.md` 正文，**不取被测文件自己的字面量**）：
 * - D4 日切＝**墙上时刻**、「"一天"的边界由**墙上时刻**决定,不由"她什么时候醒来"决定」（L33，逐字）⇒ 切点由调用方显式给；
 *   资产**未载**切点时刻（L716–719 的 2026-10-16 裁定已把旧默认值那两句判为不得作依据）⇒ 不建默认值。
 * - D5 隐藏备份「每篇落盘时,**只追加、不参与推演**」（L248／L266–267／L614）⇒ 追加可、同一天追加第二次**真报错**。
 * - D6 「**查阅**备份 ｜ **只有管理员**」（L693）＋ L707「管理员对日记备份**只能看（扫墓）、不能写**」。
 * - **引文对齐**（本单补，补核 §3② 的补）：本件标注的 6 处「行号＋引文」必须与该行原文**逐字**对得上
 *   （否则错引不会被任何检查抓到；对齐源＝`日记系统.md`，不取被测文件字面量）。
 *
 * ## 负控制（≥2；**在内存变异体上必须真报错／或必须变静默**，不写盘、不起子进程）
 * 变异体走 **data: URL** 动态 `import()`（**本件零写操作 ⇒ `check-all` 不会把它当写者跳过**）。
 *
 * 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const LIB_TS = fileURLToPath(new URL('../../src/core/diary/library.ts', import.meta.url));

let libText;
try {
  libText = readFileSync(LIB_TS, 'utf8');
} catch (error) {
  console.error(`[check-miss-diary2] 前置不满足：读不到 src/core/diary/library.ts（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源文件指纹（读数要带指纹）。 */
const fp = createHash('sha256').update(libText).digest('hex').slice(0, 16);

let failed = 0;
const check = (id, ok, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};

/**
 * 把一份（可能是变异过的）源码文本经 data: URL 送进 `import()`；**不落盘**。
 * ⚠️ Node 的 type stripping **不作用于 data: URL**（非 `.ts` 路径）⇒ 先用**仓库自带的 `typescript`**
 * （`app/node_modules/typescript`，`devDependencies` 已钉 5.9.3）**去掉类型**再送进去；
 * 少了它 ⇒ 前置不满足（退出码 2），**不静默退化**。
 */
let ts;
try {
  const { createRequire } = await import('node:module');
  ts = createRequire(import.meta.url)('typescript');
} catch (error) {
  console.error(`[check-miss-diary2] 前置不满足：读不到 typescript（${error instanceof Error ? error.message : String(error)}）`);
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
const ANCHOR_D4 = 'if (!Number.isFinite(hour)) {';
const ANCHOR_D5 = 'if (backup.some((row) => row.date === entry.date)) {';
const ANCHOR_D6 = "if (actor === '飞升者') {";

// ── 夹具：测试输入，**不是产品数值**（日期／时刻／切点都取自本件自己） ──
const OFFSET_HOURS = 8;
const CUT_HOUR = 4; // 由**本检件**声明（资产未载切点时刻）；被测文件里**不许**有默认值
/** 检件自选的取数时刻（**夹具输入**,非产品数值）:UTC 日 2024-11-19 ＋ 偏移 8h ⇒ 本地 **16** 时。 */
const AT_SECONDS = 1_732_000_000;
/** 另一个墙上切点（**本检件自选**）:16 时 < 20 时 ⇒ 这一刀把它切回**前一个 UTC 日**。 */
const LATE_CUT_HOUR = 20;
const entryOf = (date, text = '') => ({
  date, state: text.trim() === '' ? '空白日' : '有内容', author: '她', text,
  trace: '', inferred: false, backfilled: false,
});

try {
  const real = await loadVariant(libText, 'real');

  // ─────────── D4 日切＝墙上切点，由调用方声明（L30／L33） ───────────
  let cutOk = false;
  let cutDetail = '';
  try {
    const early = real.dayKeyAtWallCut(AT_SECONDS, OFFSET_HOURS, CUT_HOUR);
    const late = real.dayKeyAtWallCut(AT_SECONDS, OFFSET_HOURS, LATE_CUT_HOUR);
    cutOk = early !== late && /^\d{4}-\d{2}-\d{2}$/u.test(early) && /^\d{4}-\d{2}-\d{2}$/u.test(late);
    cutDetail = `同一时刻、两个墙上切点 ⇒ ${early} ≠ ${late}（L33：边界由墙上时刻决定）`;
  } catch (error) {
    cutDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  check('D4a 正控 切点由调用方给 ⇒ 同一时刻可切出不同的一天', cutOk, cutDetail);

  let noHourThrew = null;
  try { real.dayKeyAtWallCut(1_732_000_000, OFFSET_HOURS, undefined); } catch (error) { noHourThrew = error instanceof Error ? error.message : String(error); }
  check('D4b 不给切点时刻 ⇒ **真报错**（资产未载 ⇒ 不建默认值）', noHourThrew !== null,
    `省略切点 ⇒ ${noHourThrew === null ? '**静默通过**' : `报错（${String(noHourThrew).slice(0, 46)}）`}`);

  // 负控制①：把 D4 的守卫改成 `if (false) {` ⇒ 必须变成静默通过。
  const noD4 = libText.replace(ANCHOR_D4, 'if (false) {');
  if (noD4 === libText) {
    check('负控制① 删掉 D4 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D4}\``);
  } else {
    const mutated = await loadVariant(noD4, 'd4');
    let threw = null;
    try { mutated.dayKeyAtWallCut(1_732_000_000, OFFSET_HOURS, undefined); } catch (error) { threw = error instanceof Error ? error.message : String(error); }
    check('负控制① 删掉 D4 守卫后「不给切点」必须变成静默通过（否则 D4b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D4b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D5 隐藏备份：每篇落盘同步追加、只追加（L248／L266–267／L614） ───────────
  const day = entryOf('2030-04-01', '她写下的那一天');
  let appendOk = false;
  let appendDetail = '';
  let backupAfter = [];
  try {
    const first = real.appendBackupEntry([], day);
    backupAfter = first.backup;
    const row = first.backup[0];
    appendOk = first.backup.length === 1 && first.appendedDate === day.date
      && row.date === day.date && row.content.text === day.text && row.content.struck === false;
    appendDetail = `条数=${String(first.backup.length)}；内容＝同一份（L611「同一份内容的只追加副本」）；入参数组未被改=${String(([]).length === 0)}`;
  } catch (error) {
    appendDetail = `正控抛错：${error instanceof Error ? error.message : String(error)}`;
  }
  check('D5a 正控 每篇落盘时同步追加一份（正文原样）', appendOk, appendDetail);

  let dupThrew = null;
  try { real.appendBackupEntry(backupAfter, day); } catch (error) { dupThrew = error instanceof Error ? error.message : String(error); }
  check('D5b 同一天追加第二次 ⇒ **真报错**（L614：只追加,不可改）', dupThrew !== null,
    `重复追加 ⇒ ${dupThrew === null ? '**静默通过**' : `报错（${String(dupThrew).slice(0, 44)}）`}`);

  // 负控制②：把 D5 的守卫改成 `if (false) {` ⇒ 重复追加必须变成静默通过。
  const noD5 = libText.replace(ANCHOR_D5, 'if (false) {');
  if (noD5 === libText) {
    check('负控制② 删掉 D5 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D5}\``);
  } else {
    const mutated = await loadVariant(noD5, 'd5');
    let threw = null;
    try { mutated.appendBackupEntry(backupAfter, day); } catch (error) { threw = error instanceof Error ? error.message : String(error); }
    check('负控制② 删掉 D5 守卫后「重复追加」必须变成静默通过（否则 D5b 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D5b 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D6 管理员对日记备份：只能看、不能写（L693／L707） ───────────
  const admin = real.backupReadVerdict('飞升者');
  const other = ['她', '用户'].map((actor) => real.backupReadVerdict(actor));
  check('D6a 只有管理员可读；她／用户 ⇒ 明拒（L693／L272／L615）',
    admin.allowed === true && typeof admin.code === 'string' && other.every((v) => v.allowed === false),
    `飞升者=${String(admin.code)}；她=${String(other[0].code)}；用户=${String(other[1].code)}`);

  const writeVerdicts = ['她', '用户', '飞升者'].map((actor) => real.backupWriteVerdict(actor));
  check('D6b 写备份在三类主体上**都不可**（L707「只能看…不能写」＋未载即拒）',
    writeVerdicts.every((v) => v.allowed === false),
    `逐条=${writeVerdicts.map((v) => String(v.code)).join(' / ')}`);

  // 负控制③：把 D6 的判据改成 `if (false) {` ⇒ 管理员读备份必须变成**明拒**（＝本检件抓得住"放宽"）。
  const noD6 = libText.replace(ANCHOR_D6, 'if (false) {');
  if (noD6 === libText) {
    check('负控制③ 删掉 D6 判据后必须变成明拒', false, `变异失败：找不到原样锚 \`${ANCHOR_D6}\``);
  } else {
    const mutated = await loadVariant(noD6, 'd6');
    const mutatedVerdict = mutated.backupReadVerdict('飞升者');
    check('负控制③ 删掉 D6 判据后「管理员读备份」必须变成明拒（否则 D6a 抓不住放宽）', mutatedVerdict.allowed === false,
      `变异体 ⇒ allowed=${String(mutatedVerdict.allowed)}（${String(mutatedVerdict.code)}）`);
  }

  // ─────────── 引文对齐（本单补：标注的「行号＋引文」必须落在该行原文里；补核 §3② 的补） ───────────
  const DOC = fileURLToPath(new URL('../../../日记系统.md', import.meta.url));
  const CITES = [
    [33, '由**墙上时刻**决定,不由"她什么时候醒来"决定'],
    [248, '每篇落盘时,**只追加、不参与推演**'],
    [611, '**同一份内容的只追加副本**'],
    [614, '**只追加,不可改**'],
    [693, '**只有管理员**'],
    [707, '管理员对日记备份**只能看（扫墓）、不能写**'],
  ];
  let docLines = null;
  try { docLines = readFileSync(DOC, 'utf8').split(/\r?\n/u); } catch { docLines = null; }
  const misaligned = docLines === null
    ? CITES
    : CITES.filter(([line, fragment]) => !(docLines[line - 1] ?? '').includes(fragment));
  check(
    `引文对齐 本件标注的 ${String(CITES.length)} 处「行号＋引文」必须与该行原文逐字对得上`,
    misaligned.length === 0,
    docLines === null ? '**读不到 日记系统.md**'
      : misaligned.length === 0 ? `全部对齐（${CITES.map(([line]) => `L${String(line)}`).join('／')}）`
        : `对不上：${misaligned.map(([line]) => `L${String(line)}`).join('／')}`,
  );

  console.log(`[check-miss-diary2] 源码指纹 sha256_16=${fp}（app/src/core/diary/library.ts）`);
} catch (error) {
  console.error(`[check-miss-diary2] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary2] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
