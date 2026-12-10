#!/usr/bin/env node
/**
 * app/selfcheck/check-diary-ui-partial.mjs —— **C 类第三批（日记／UI 部分实现修正）的机检**
 *
 * 覆盖 `app/reports/impl-diary-ui-partial.md` 的三条「修代码」（**均不取新值**）。
 * 判定口径：**每条既有正控（改后成立），也有负控制（把改后的东西还原 ⇒ 必须真的失败）**。
 *
 * ## 为什么直接加载 `app/src/**.ts`（R-005 单进程；**不依赖 dist 重建**）
 * 本检件只验 `src/core/diary/library.ts` 与 `src/adapters/ui-api.ts` 两侧。
 * 若改源码而没重建 `app/dist/**`，按 `dist` 加载会**验到旧产物而真空通过**。
 * ⇒ 用本机 Node 的 **type stripping**（实测 v24.21.0：`import()` 一个 `.ts` 可直接跑；
 *   **注意 data: URL 不享受此待遇**，实测报 `Unexpected token ':'`）直接 `import()` 源文件本身。
 *   `dist/**` 的重建与 `check-dist-sync` 属**构建侧**，不在本检件口径内（见报告 §构建边界）。
 *
 * 运行：`node app/selfcheck/check-diary-ui-partial.mjs`
 * 退出码：0 全通过 · 1 有断言不通过 · 2 前置条件不满足（无法加载源码）。
 * ⚠️ 本检件**含写操作**（负控制需要在 `_tmp/c-batch3/**` 落临时变体）⇒ `check-all` 会按既有口径**跳过**它，
 *    按 R-005 **单跑**取读数。
 */

import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const LIB_TS = fileURLToPath(new URL('../src/core/diary/library.ts', import.meta.url));
const UI_TS = fileURLToPath(new URL('../src/adapters/ui-api.ts', import.meta.url));
const SELF_TS = fileURLToPath(new URL('../src/adapters/ui-api-self.ts', import.meta.url));
const TMP = fileURLToPath(new URL('../../../_tmp/c-batch3/check-diary-ui-partial/', import.meta.url));

let libText;
let uiText;
let selfText;
try {
  libText = readFileSync(LIB_TS, 'utf8');
  uiText = readFileSync(UI_TS, 'utf8');
  selfText = readFileSync(SELF_TS, 'utf8');
} catch (error) {
  console.error(`[diary-ui-partial] 前置条件不满足：读不到源文件（${error instanceof Error ? error.message : String(error)}）`);
  process.exit(2);
}

/** 源文件指纹（读数要带指纹）。 */
const fingerprint = createHash('sha256').update(libText).update(uiText).digest('hex').slice(0, 16);

const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

/**
 * 把一份（可能是变异过的）`library.ts` 文本落成临时 `.ts` 再 `import()`。
 * 写盘落在 `_tmp/c-batch3/check-diary-ui-partial/`（**本检件不碰 `app/src`、不碰 `app/dist`**）。
 */
async function loadLibrary(variantText, tag) {
  mkdirSync(TMP, { recursive: true });
  const file = `${TMP}library.${tag}.ts`;
  writeFileSync(file, variantText, 'utf8');
  return import(`${pathToFileURL(file).href}?v=${String(Date.now())}`);
}

// 只在**临时变体**里用的两条原样锚（找不到 ⇒ 前置不满足，不静默跳过）。
const GUARD_ANCHOR = "if (target.state !== '断档') {";
const SIGNATURE_ANCHOR = 'export function dayKey(epochSeconds: number, offsetHours: number, splitHour = 0): string {';
const BODY_ANCHOR = 'const shifted = new Date((epochSeconds + offsetHours * 3600 - splitHour * 3600) * 1000);';

try {
  rmSync(TMP, { recursive: true, force: true });
  const real = await loadLibrary(libText, 'real');

  // ─────────── 改动① dayKey：墙上切点小时（结构；**不设默认值**） ───────────
  const at = 1_729_872_000; // 固定 epoch 秒（**测试输入，非产品数值**）：本地 UTC+8 恰好 00:00 ⇒ 切点 4 把它算作**前一天**（实测 10-26 vs 10-25）
  const offset = 8; // 夹具式时区偏移（同上）
  try {
    const split0 = real.dayKey(at, offset, 0);
    const split4 = real.dayKey(at, offset, 4);
    const next0 = real.dayKey(at + 86_400, offset, 0);
    const next4 = real.dayKey(at + 86_400, offset, 4);
    // 形状判据：切点 0 与切点 4 在**跨过 24h 边界**前后各成一段；0≠4，且各自与其次日相差 1 天。
    const shapeOk =
      split0 !== next0 &&
      split4 !== next4 &&
      split0 === real.dayKey(at, offset, 0) &&
      split0 !== split4;
    check(
      '改动① `dayKey` 可取「墙上切点小时」（结构：无默认值；传 0 不等于传 4）',
      shapeOk,
      `splitHour=0「${split0}」/次日「${next0}」；splitHour=4「${split4}」/次日「${next4}」；三次同参同值＝${String(split0 === real.dayKey(at, offset, 0))}`,
    );
  } catch (error) {
    check('改动① `dayKey` 可取「墙上切点小时」（结构：无默认值；传 0 不等于传 4）', false, `调用抛错：${error instanceof Error ? error.message : String(error)}`);
  }

  // ─────────── 改动② backfill：只受理「断档」日（正文不可改） ───────────
  const gapDay = { date: '2030-01-01', state: '断档', author: '系统', text: '', trace: '痕迹', inferred: true, backfilled: false };
  const doneDay = { date: '2030-01-02', state: '有内容', author: '她', text: '她写好的那一天', trace: '', inferred: false, backfilled: false };
  let oversawThrew = null;
  try {
    real.backfill([gapDay, doneDay], '2030-01-02', '替她改写');
  } catch (error) {
    oversawThrew = error instanceof Error ? error.message : String(error);
  }
  check('改动② 覆写「有内容」日必须真报错（正文不可改）', oversawThrew !== null, `覆写「有内容」日 ⇒ ${oversawThrew === null ? '**静默通过**' : '报错'}：${String(oversawThrew)}`);

  let gapOk = false;
  let gapDetail = '';
  try {
    const next = real.backfill([gapDay, doneDay], '2030-01-01', '补写那天的断档');
    const row = next.find((entry) => entry.date === '2030-01-01');
    gapOk = row !== undefined && row.state === '有内容' && row.backfilled === true && row.author === '她';
    gapDetail = `补写断档日 ⇒ state=${String(row?.state)}；backfilled=${String(row?.backfilled)}；author=${String(row?.author)}`;
  } catch (error) {
    gapDetail = `正控抛错（断档日本该可补）：${error instanceof Error ? error.message : String(error)}`;
  }
  check('改动②正控 断档日照旧可补写（trace 仍在）', gapOk, gapDetail);

  // ─────────── 负控制（≥2；探针均在**临时变体**上，改完即删） ───────────
  // 负控①：把守卫条件改成 `if (false)` ⇒ 覆写必须变成"静默通过"（＝证明探针真能构出违例）。
  const noGuard = libText.replace(GUARD_ANCHOR, 'if (false) {');
  // 负控①自检：**未变异**的文本必须仍抛错（否则探针无效）。
  check('负控制①自检 探针前提成立：守卫原样锚存在且未变异文本必抛错', oversawThrew !== null, `未变异覆写＝${oversawThrew === null ? '静默通过（探针无效）' : '报错（探针前提成立）'}`);
  if (noGuard === libText) {
    check('负控制① 删掉守卫后覆写必须变成静默通过（否则本检件抓不住违例）', false, `变异失败：找不到守卫原样锚 \`${GUARD_ANCHOR}\``);
  } else {
    const mutated = await loadLibrary(noGuard, 'noguard');
    let mutatedThrew = null;
    try {
      mutated.backfill([gapDay, doneDay], '2030-01-02', '替她改写');
    } catch (error) {
      mutatedThrew = error instanceof Error ? error.message : String(error);
    }
    check(
      '负控制① 删掉守卫后覆写必须变成静默通过（否则本检件抓不住违例）',
      mutatedThrew === null,
      `变异体（if (false)）覆写结果＝${mutatedThrew === null ? '静默通过 ⇒ 改动② 这条断言**确实会失败**' : `仍然报错 ⇒ 该断言抓不住违例：${mutatedThrew}`}`,
    );
  }

  // 负控②：把改动① **整条还原**（签名第三参＋`− splitHour` 那一项都去掉）⇒ 源码里那段签名锚必须消失（探针前提）。
  const restoredSig = libText
    .replace(SIGNATURE_ANCHOR, 'export function dayKey(epochSeconds: number, offsetHours: number): string {')
    .replace(BODY_ANCHOR, '  const shifted = new Date((epochSeconds + offsetHours * 3600) * 1000);');
  check(
    '负控制②自检 探针前提成立：改动① 的签名原样锚存在（能构出改前版本）',
    restoredSig !== libText && libText.includes(SIGNATURE_ANCHOR),
    `原文含带切点签名＝${String(libText.includes(SIGNATURE_ANCHOR))}；还原文本与原文不同＝${String(restoredSig !== libText)}`,
  );
  if (restoredSig !== libText) {
    const restoredMod = await loadLibrary(restoredSig, 'nosplit');
    // 改前签名**忽略第三个实参** ⇒ 切点 0 与切点 4 得出**同一个**日期键（这正是"没有切点"的可判形式，
    // 也正是改动① 那条断言会失败的原因；JS 不抛"多余实参"错）。
    const sameKey = restoredMod.dayKey(at, offset, 0) === restoredMod.dayKey(at, offset, 4);
    check(
      '负控制② 还原成改前签名后：切点 0 与切点 4 得到同一个日期键（改动① 的判据因此会失败）',
      sameKey,
      `还原体 dayKey(at, off, 0)＝${restoredMod.dayKey(at, offset, 0)} vs (at, off, 4)＝${restoredMod.dayKey(at, offset, 4)} ⇒ 同键＝${String(sameKey)}（多余实参被 JS 忽略，不抛错）`,
    );
  }

  // ─────────── 改动③ ui-api.ts：摘掉未使用的日记读入口 ───────────
  // 判据只看**非注释正文**（摘掉的说明里会**引用**那句导入的原样文本，不能被当成残留）。
  const uiCode = uiText
    .replace(/\/\*[^]*?\*\//gu, '')
    .split('\n')
    .filter((line) => !line.trim().startsWith('//'))
    .join('\n');
  const staleImport = /import\s*\{\s*diarySummary\s*\}\s*from\s*'\.\.\/core\/diary\/library\.js';/u.test(uiCode);
  const staleUse = /diarySummary\s*\(/u.test(uiCode);
  const markerNote = uiText.includes('【C 类第三批 · 改动③】');
  check(
    '改动③ `ui-api.ts` 不再挂未使用的 `diarySummary` 导入／调用（日记读入口在 `ui-api-self.ts`）',
    staleImport === false && staleUse === false && markerNote,
    `正文残留导入＝${String(staleImport)}；正文残留调用＝${String(staleUse)}；带改动③原样说明＝${String(markerNote)}`,
  );
  const selfLands = /diarySummary\(config\.diaryLibrary\)/u.test(selfText);
  check('改动③负控制 该导入确实**另有**落点（摘掉不是"无处可读"）', selfLands, `\`/self/diary\` 落点＝\`ui-api-self.ts\` 的 \`diarySummary(config.diaryLibrary)\`：${String(selfLands)}`);
} finally {
  rmSync(TMP, { recursive: true, force: true });
}

const failed = results.filter((row) => !row.ok);
for (const row of results) console.log(`${row.ok ? 'PASS' : 'FAIL'} · ${row.name}\n        ${row.detail}`);
console.log(`[diary-ui-partial] 源指纹=${fingerprint}；${String(results.length - failed.length)}/${String(results.length)} 通过；失败 ${String(failed.length)}`);
process.exitCode = failed.length === 0 ? 0 : 1;
