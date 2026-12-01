#!/usr/bin/env node
/**
 * app/selfcheck/check-partial-2.mjs —— C 类「部分实现」第 2 条（后果四:焦虑调衰减／回避调表达）机检
 * 单进程、零 spawn、只读。被测＝`app/dist/core/numeric/attachment-modulation.js`
 * （源 `app/src/core/numeric/attachment-modulation.ts`；资产 `定义层.md` L515–L522／L527–L530）。
 *
 * ## 判据（逐条对齐 `app/reports/impl-partial-2.md`）
 * - **M1** 通路恰两条；起点＝`aff_attach_anx`／`aff_attach_avo` 各一条；终点逐字＝`衰减速度`／`表达通道`。
 * - **M2** 每行带资产行号（L521／L522）＋「表现为」引文非空 ⇒ 可锚回主表。
 * - **M3** 真表过校验（`modulationViolation` 返 `null`、`assert` 不抛）。
 * ## 负控制（NC1..NC4；坏样本**必须真抛错**，不抛 ⇒ 本文件判 FAIL；NC5＝负控制的负控制）
 */

import { fileURLToPath } from 'node:url';

const DIST = new URL('../../dist/', import.meta.url);
const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

let mod;
try {
  mod = await import(new URL('core/numeric/attachment-modulation.js', DIST).href);
} catch (error) {
  console.error(`[check-partial-2] 前置不满足：无法加载 dist（${String(error?.message ?? error)}）；先跑 tsc -p app/tsconfig.build.json`);
  process.exit(2);
}

const { ATTACHMENT_MODULATION_ROWS, MODULATION_CHANNEL_READING, modulationViolation, assertAttachmentModulation } = mod;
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
const row = (variable, label, face, sourceLine) => ({ variable, label, face, manifestation: 'x', sourceLine });

const ROWS = ATTACHMENT_MODULATION_ROWS ?? [];
const byVar = new Map(ROWS.map((spec) => [spec.variable, spec]));

// ─────────── M1 · 通路两端 ───────────
check('M1 通路恰两条', ROWS.length === 2, `条数=${String(ROWS.length)}`);
check('M1 焦虑 → 衰减速度（L521）', byVar.get('aff_attach_anx')?.face === '衰减速度', String(byVar.get('aff_attach_anx')?.face));
check('M1 回避 → 表达通道（L522）', byVar.get('aff_attach_avo')?.face === '表达通道', String(byVar.get('aff_attach_avo')?.face));
check('M1 起点恰两个变量（不是同一个变量的两层，L537）', byVar.size === 2 && !byVar.has(undefined), `变量=${JSON.stringify([...byVar.keys()])}`);

// ─────────── M2 · 可锚回资产 ───────────
check('M2 行号逐行落 L521／L522', ROWS.every((spec) => ['L521', 'L522'].includes(spec.sourceLine)), JSON.stringify(ROWS.map((spec) => spec.sourceLine)));
check('M2 「表现为」引文非空', ROWS.every((spec) => typeof spec.manifestation === 'string' && spec.manifestation.length > 0));
check('M2 读法：两条独立通路＋不许当成一条（L529／L540）', MODULATION_CHANNEL_READING?.independentPaths === true && typeof MODULATION_CHANNEL_READING?.doNotMerge === 'string' && MODULATION_CHANNEL_READING.doNotMerge.length > 0, JSON.stringify(MODULATION_CHANNEL_READING));

// ─────────── M3 · 真表过校验 ───────────
check('M3 真表 modulationViolation 返 null', modulationViolation(ROWS) === null, String(modulationViolation(ROWS)));
check('M3 真表 assert 不抛', throws(() => assertAttachmentModulation(ROWS)) === null);
void SRC;

// ─────────── 负控制：坏样本必须真抛错，且报错落到自己的判据上 ───────────
const nc1 = throws(() => assertAttachmentModulation([row('aff_attach_anx', '焦虑高', '表达通道', 'L521'), ROWS[1]]));
check('NC1 焦虑调「表达通道」必须报错且点 L521', nc1 !== null && nc1.includes('L521'), String(nc1));
const nc2 = throws(() => assertAttachmentModulation([ROWS[0], row('aff_attach_avo', '回避高', '衰减速度', 'L522')]));
check('NC2 回避调「衰减速度」必须报错且点 L522', nc2 !== null && nc2.includes('L522'), String(nc2));
const nc3 = throws(() => assertAttachmentModulation([ROWS[0]]));
check('NC3 少一条通路必须报错且点「独立的通路」', nc3 !== null && nc3.includes('独立的通路'), String(nc3));
const nc4 = throws(() => assertAttachmentModulation([row('aff_attach_anx', '焦虑高', '衰减速度', '')]));
check('NC4 有通路无资产行号必须报错且点「trace 断开」', nc4 !== null && nc4.includes('trace 断开'), String(nc4));
const nc5 = modulationViolation([row('aff_attach_anx', '焦虑高', '衰减速度', 'L521'), row('aff_attach_avo', '回避高', '表达通道', 'L522')]);
check('NC5 合法两行不得误报（负控制的负控制）', nc5 === null, String(nc5));

for (const entry of results) console.log(`${entry.ok ? 'PASS' : 'FAIL'} ${entry.name}${entry.detail === undefined ? '' : ` ⇒ ${entry.detail}`}`);
const failed = results.filter((entry) => !entry.ok);
console.log(`\n[check-partial-2] ${results.length - failed.length}/${results.length} 通过${failed.length === 0 ? '' : `；FAIL=${failed.map((entry) => entry.name).join('｜')}`}`);
process.exit(failed.length === 0 ? 0 : 1);
