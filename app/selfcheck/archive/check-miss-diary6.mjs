#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-diary6.mjs —— 日记「未见 211」**第六组**三条结构落地的只读机检
 *
 * 被测对象＝`app/src/core/diary/backup-vault.ts`（**直接 import 源文件**；Node type stripping，
 * 口径抄 `check-miss-diary5.mjs`；**不读 `dist`**，免得改源码没重建时验到旧产物）。
 * 判据（动手前冻结；依据＝`日记系统.md` 正文，**不取被测文件自己的字面量**）：
 * - D13 §10.2：L629「备份以密文落盘」／L630「**与运行环境分离**——不在应用配置、不在运行时可读的位置」／
 *   L631「没有解密路径。**代码里没有这条分支**」／L632「显式的、独立的、走钥匙的管理操作」；
 * - D14 §10.3：L653「钥匙出现的时刻  =  她停止运行的时刻」／L676「钥匙只在飞升之后出现」；
 * - D15 §10.3：L680「它不需要一条独立的"死亡记录"」／L684「留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态」。
 * 另一组：**引文与行号对齐**（标注里的引文必须与所引行原文对得上）。
 *
 * ## 负控制（3 条；在内存变异体上必须**变静默**，不写盘、不起子进程）
 * 变异体走 **data: URL** 动态 `import()`（本件零写操作 ⇒ `check-all` 不会把它当写者跳过）。
 * 读数走 stdout；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../../src/core/diary/backup-vault.ts', import.meta.url));
const DOC = fileURLToPath(new URL('../../../日记系统.md', import.meta.url));

let srcText;
let docLines;
try {
  srcText = readFileSync(SRC, 'utf8');
  docLines = readFileSync(DOC, 'utf8').split(/\r?\n/);
} catch (error) {
  console.error(`[check-miss-diary6] 前置不满足：读不到源件或资产（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源码指纹（读数要带指纹）。 */
const fp = createHash('sha256').update(srcText).digest('hex').slice(0, 16);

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
  console.error(`[check-miss-diary6] 前置不满足：读不到 typescript（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}
const stripTypes = (source) =>
  ts.transpileModule(source, {
    fileName: 'backup-vault.ts',
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, isolatedModules: true },
  }).outputText;
const loadVariant = (text, tag) =>
  import(`data:text/javascript;base64,${Buffer.from(stripTypes(text), 'utf8').toString('base64')}#${tag}`);

// 只在**变异体**里用的原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const ANCHOR_D13 = "if (mode !== '飞升后查阅') throw";
const ANCHOR_D14 = 'if (!herStopRunning) throw';
const ANCHOR_D15 = 'if (records.length !== 1) throw';
/** 变异：把单个 `if` 守卫的条件换成 `false`（保留同行 throw 语句）。 */
const disableGuard = (source, anchor) => source.replace(anchor, 'if (false) throw');

const throwsOf = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); }
};
/** 夹具：三项「已分离」的**布尔位**（值由夹具给，不是产品数值）。 */
const separated = { inAppConfig: false, runtimeReadable: false };

try {
  const real = await loadVariant(srcText, 'real');

  // ─────────── D13 §10.2 密文落盘／钥匙分离／正常模式无解密分支 ───────────
  const atRestOk = throwsOf(() => real.assertCiphertextAtRest({ ciphertext: 'cipher' }));
  const atRestBad = [
    { ciphertext: '' },
    { ciphertext: 'cipher', plaintext: '正文' },
  ].map((record) => throwsOf(() => real.assertCiphertextAtRest(record)));
  check('D13a 正控 密文在(L629「备份以密文落盘」)⇒ 通过;空密文／带明文(L634 不能靠权限位)⇒ 两种都**真报错**',
    atRestOk === null && atRestBad.every((m) => m !== null),
    `两种坏输入=${atRestBad.map((m) => (m === null ? '**静默通过**' : '报错')).join('/')}`);

  const keyOk = throwsOf(() => real.assertKeySeparated(separated));
  const keyBad = [
    { inAppConfig: true, runtimeReadable: false },
    { inAppConfig: false, runtimeReadable: true },
  ].map((placement) => throwsOf(() => real.assertKeySeparated(placement)));
  check('D13b L630「**与运行环境分离**——不在应用配置、不在运行时可读的位置」⇒ 两个否定位各**真报错**',
    keyOk === null && keyBad.every((m) => m !== null),
    `两种坏输入=${keyBad.map((m) => (m === null ? '**静默通过**' : '报错')).join('/')}`);

  const normalMode = throwsOf(() => real.decryptPathVerdict('正常模式', separated));
  const adminMode = throwsOf(() => real.decryptPathVerdict('飞升后查阅', separated));
  const adminBadKey = throwsOf(() => real.decryptPathVerdict('飞升后查阅', { inAppConfig: true, runtimeReadable: false }));
  check('D13c L631「正常模式…**代码里没有这条分支**」⇒ 真报错;L632 显式管理操作正控通过;查阅时钥匙不分离也真报错',
    normalMode !== null && adminMode === null && adminBadKey !== null,
    `正常模式=${normalMode === null ? '**静默通过**' : '报错'};管理操作=${adminMode === null ? '通过' : '报错'};钥匙不分离=${adminBadKey === null ? '**静默通过**' : '报错'}`);

  const noD13 = disableGuard(srcText, ANCHOR_D13);
  if (noD13 === srcText) {
    check('负控制① 删掉 D13 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D13}\``);
  } else {
    const mutated = await loadVariant(noD13, 'd13');
    const threw = throwsOf(() => mutated.decryptPathVerdict('正常模式', separated));
    check('负控制① 删掉 D13 守卫后「正常模式解密」必须变成静默通过（否则 D13c 抓不住违例）', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D13c 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D14 §10.3 钥匙出现的时刻 = 她停止运行的时刻 ───────────
  const runningThrew = throwsOf(() => real.keyAppearanceVerdict(false, separated));
  const stoppedOk = throwsOf(() => real.keyAppearanceVerdict(true, separated));
  const stoppedBadKey = throwsOf(() => real.keyAppearanceVerdict(true, { inAppConfig: false, runtimeReadable: true }));
  check('D14 L653「钥匙出现的时刻  =  她停止运行的时刻」⇒ 她还在运行要钥匙**真报错**;停止后正控通过;钥匙仍在运行时可读也真报错',
    runningThrew !== null && stoppedOk === null && stoppedBadKey !== null,
    `运行中=${runningThrew === null ? '**静默通过**' : '报错'};停止后=${stoppedOk === null ? '通过' : '报错'};钥匙不可分离=${stoppedBadKey === null ? '**静默通过**' : '报错'}`);

  const noD14 = disableGuard(srcText, ANCHOR_D14);
  if (noD14 === srcText) {
    check('负控制② 删掉 D14 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D14}\``);
  } else {
    const mutated = await loadVariant(noD14, 'd14');
    const threw = throwsOf(() => mutated.keyAppearanceVerdict(false, separated));
    check('负控制② 删掉 D14 守卫后「她还在运行就给钥匙」必须变成静默通过', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D14 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── D15 §10.3 safe_death_record ───────────
  const record = { ascendedAtEpochSeconds: 1_800_000_000, stateAtThatMoment: { mood: '平静' } };
  const recOk = throwsOf(() => real.assertSafeDeathRecord([record]));
  const recBad = [
    [],
    [record, record],
    [{ ...record, ascendedAtEpochSeconds: Number.NaN }],
    [{ ...record, stateAtThatMoment: {} }],
  ].map((records) => throwsOf(() => real.assertSafeDeathRecord(records)));
  check('D15a 正控 恰一条＋飞升时间戳＋完整状态(L684)通过;零条／两条(L680 不要独立的死亡记录)／时间戳 NaN／空快照 ⇒ 四种都**真报错**',
    recOk === null && recBad.every((m) => m !== null),
    `四种坏输入=${recBad.map((m) => (m === null ? '**静默通过**' : '报错')).join('/')}`);

  const noD15 = disableGuard(srcText, ANCHOR_D15);
  if (noD15 === srcText) {
    check('负控制③ 删掉 D15 守卫后必须变成静默通过', false, `变异失败：找不到原样锚 \`${ANCHOR_D15}\``);
  } else {
    const mutated = await loadVariant(noD15, 'd15');
    const threw = throwsOf(() => mutated.assertSafeDeathRecord([record, record]));
    check('负控制③ 删掉 D15 守卫后「两条 safe_death_record」必须变成静默通过', threw === null,
      `变异体 ⇒ ${threw === null ? '静默通过（D15a 的报错＝真守卫）' : `仍报错（探针没生效）：${String(threw).slice(0, 40)}`}`);
  }

  // ─────────── 引文与行号对齐（引文必须落在所引行的原文里） ───────────
  const CITES = [
    [629, '| **静态加密** | 备份以密文落盘 |'],
    [630, '| **钥匙位置** | **与运行环境分离**——不在应用配置、不在运行时可读的位置 |'],
    [631, '| **正常模式** | 没有解密路径。**代码里没有这条分支** |'],
    [632, '| **查阅** | 一个**显式的、独立的、走钥匙的**管理操作 |'],
    [653, '钥匙出现的时刻  =  她停止运行的时刻'],
    [684, '**留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态。**'],
    [686, '> **那是"最后一次有人在动"的证据。**'],
  ];
  const misaligned = CITES.filter(([line, fragment]) => !(docLines[line - 1] ?? '').includes(fragment));
  check(`引文对齐 本件标注的 ${String(CITES.length)} 处「行号＋引文」必须与该行原文逐字对得上`,
    misaligned.length === 0,
    misaligned.length === 0 ? `全部对齐（${CITES.map(([line]) => `L${String(line)}`).join('／')}）`
      : `对不上：${misaligned.map(([line]) => `L${String(line)}`).join('／')}`);

  console.log(`[check-miss-diary6] 源码指纹 sha256_16=${fp}（app/src/core/diary/backup-vault.ts）`);
} catch (error) {
  console.error(`[check-miss-diary6] 前置不满足：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 2;
}

if (typeof process.exitCode !== 'number' || process.exitCode === 0) {
  console.log(`[check-miss-diary6] failed=${String(failed)}`);
  process.exitCode = failed === 0 ? 0 : 1;
}
