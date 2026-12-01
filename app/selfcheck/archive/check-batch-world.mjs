#!/usr/bin/env node
/**
 * app/selfcheck/check-batch-world.mjs —— 「成批推进 · world」的**只读机检**（判据即脚本）
 *
 * ## 覆盖的条目（`app/reports/design-code-pending-master.md` L78／L81）
 * - W1 `WP L57`／`L83` 字段表（`nature_id`+`name` 七行 ／ `dwell_id`+`name` 五行）
 * - W2 `WP L63`／`L87` 事件清单 ＋ `WT L14·L300` 权重区间（1–5）
 * - W3 `WP L58` climate 七维 ＋ `WT L12` 未归一化／按行归一
 * - W4 `WP L57`／`L83` 身份对（标识符 ＋ 给用户看的名字）
 * - W5 `WT L264·L269~L286` 十六格全写（逐格与资产行**逐字**对账）
 * - W6 `WT L271~L274` 组合次序（每个自然维内：孤居→城市→乡镇→府邸）
 * - W7 `WP L133` h₀ 双输入（用户起始时刻 ＋ `season_hint`，缺一即抛）
 *
 * ## 口径
 * - **只读**：不写盘；被测对象＝`app/dist/` 构建产物。**基准一律取自资产原文**，不取被测模块的字面量。
 * - `--root <app 目录>`（负控制用沙盒副本）／`--assets <目录>`（含两份 `.md`；默认＝`<root>/..`）。
 * - 读数走 stdout（`PASS/FAIL <判据号> — <细节>`）；退出码 0 全过 · 1 有不过 · 2 前置不满足。
 * - 负控制见 `app/reports/batch-world.md` §4（沙盒副本上必须真报错）。
 */

import { readFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const appDir = fileURLToPath(new URL('../../', import.meta.url));
const argOf = (flag) => {
  const i = process.argv.indexOf(flag);
  return i === -1 ? null : process.argv[i + 1];
};
const resolve = (value, fallback) => (value === null ? fallback : isAbsolute(value) ? value : join(process.cwd(), value));
const APP = resolve(argOf('--root'), appDir);
const ASSETS = resolve(argOf('--assets'), join(APP, '..'));
const DIST = join(APP, 'dist', 'core', 'world');
const load = (file) => import(pathToFileURL(join(DIST, file)).href);
const lines = (file) => readFileSync(join(ASSETS, file), 'utf8').split(/\r?\n/u);

let failed = 0;
const check = (ok, id, detail) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${id} — ${detail}`);
  if (!ok) failed += 1;
};
const cells = (line) => line.split('|').map((s) => s.trim());
const plain = (text) => text.replaceAll('**', '').trim();

try {
  // ───────── W1 字段表：条数与首列名逐字 ─────────
  const fields = await load('preset-fields.js');
  const wp = lines('世界预设库.md');
  const tableRows = (startText, count) => {
    const start = wp.findIndex((l) => l.includes(startText));
    return wp.slice(start, start + count + 3).filter((l) => /^\|\s*[一二三四五六七]\s*\|/u.test(l));
  };
  const natureRows = tableRows('**一个自然标签的字段:**', 8);
  const civRows = tableRows('**一个人文标签的字段:**', 6);
  const natureCol = natureRows.map((l) => plain(cells(l)[2]));
  const civCol = civRows.map((l) => plain(cells(l)[2]));
  check(natureRows.length === 7 && fields.NATURE_FIELD_COUNT === 7, 'W1a', `自然标签字段行＝7（资产 ${String(natureRows.length)} 行／模块 ${String(fields.NATURE_FIELD_COUNT)}）`);
  check(civRows.length === 5 && fields.CIV_FIELD_COUNT === 5, 'W1b', `人文标签字段行＝5（资产 ${String(civRows.length)} 行／模块 ${String(fields.CIV_FIELD_COUNT)}）`);
  check(JSON.stringify([...fields.NATURE_FIELD_NAMES]) === JSON.stringify(natureCol), 'W1c', `自然字段名逐字同序（${natureCol.join('·')}）`);
  check(JSON.stringify([...fields.CIV_FIELD_NAMES]) === JSON.stringify(civCol), 'W1d', `人文字段名逐字同序（${civCol.join('·')}）`);

  // ───────── W2 事件清单 ＋ 权重区间（区间从资产 L14 现读，不取模块常量） ─────────
  const wt = lines('世界标签库.md');
  const wtLine = wt.find((l) => l.includes('事件带权重') && /\((\d+)[–-](\d+)\)/u.test(l)) ?? '';
  const bounds = /\((\d+)[–-](\d+)\)/u.exec(wtLine);
  const lo = Number(bounds?.[1]);
  const hi = Number(bounds?.[2]);
  check(bounds !== null && fields.EVENT_WEIGHT_MIN === lo && fields.EVENT_WEIGHT_MAX === hi, 'W2a', `权重区间取自资产（${String(lo)}–${String(hi)}／模块 ${String(fields.EVENT_WEIGHT_MIN)}–${String(fields.EVENT_WEIGHT_MAX)}）`);
  const accepts = (w) => { try { fields.assertPresetEvent({ name: '涨潮', desc: '海面起来一点', weight: w }); return true; } catch { return false; } };
  check(accepts(lo) && accepts(hi) && accepts((lo + hi) / 2), 'W2b', `区间内（${String(lo)}／${String((lo + hi) / 2)}／${String(hi)}）放行`);
  check(!accepts(lo - 1) && !accepts(hi + 1) && !accepts(Number.NaN), 'W2c', `越界与 NaN（${String(lo - 1)}／${String(hi + 1)}）真抛`);
  const rejects = (list) => { try { fields.assertEventCatalog(list); return false; } catch { return true; } };
  check(rejects([]) && rejects([{ name: '涨潮', desc: '海面起来一点', weight: hi + 1 }])
    && rejects([{ name: '涨潮', desc: 'tide', weight: lo }]), 'W2d', '空表／越界／描述非人话 三种坏清单真抛');
  check(rejects([{ name: '涨潮', desc: '海面起来一点', weight: lo }, { name: '涨潮', desc: '再来一次', weight: lo }]), 'W2e', '重名清单真抛');

  // ───────── W3 climate 七维：未归一化合法 ＋ 按行归一 ─────────
  const weather = await load('weather.js');
  const names = weather.WEATHER_NAMES;
  const raw = names.map((name, i) => ({ name, weight: (i + 1) * 10 }));
  let okRaw = true;
  try { fields.assertClimateWeights(raw); } catch { okRaw = false; }
  const sum = raw.reduce((a, e) => a + e.weight, 0);
  check(okRaw && sum !== 1, 'W3a', `未归一化七维放行（合计 ${String(sum)} ≠ 1；WT L12）`);
  const norm = fields.normalizeClimateRow(raw);
  const nsum = norm.reduce((a, e) => a + e.weight, 0);
  const ratioKept = norm.every((e, i) => Math.abs(e.weight / norm[0].weight - raw[i].weight / raw[0].weight) < 1e-12);
  check(Math.abs(nsum - 1) < 1e-12 && ratioKept && raw[6].weight === 70, 'W3b', `按行归一：合计＝${String(nsum)}、比值不变、入参未被改（末项仍 ${String(raw[6].weight)}）`);
  const bad = (list) => { try { fields.assertClimateWeights(list); return false; } catch { return true; } };
  check(bad(names.slice(0, 6).map((name) => ({ name, weight: 1 }))) && bad(names.map((name) => ({ name, weight: 0 })))
    && bad(names.map((name, i) => ({ name, weight: i === 0 ? -1 : 1 }))), 'W3c', '六维／零和／负权重 三种坏 climate 真抛');

  // ───────── W4 身份对（id 与 name 不许互换） ─────────
  const compile = await import(pathToFileURL(join(APP, 'dist', 'core', 'compile', 'world.js')).href);
  const goodId = compile.WORLD_NATURE_IDS[0];
  const goodName = compile.WORLD_NATURE_TYPES[0];
  let idOk = true;
  try { fields.assertPresetIdentity(goodId, goodName, 'nat'); } catch { idOk = false; }
  const idBad = (id, name, prefix) => { try { fields.assertPresetIdentity(id, name, prefix); return false; } catch { return true; } };
  check(idOk, 'W4a', `资产身份对放行（${String(goodId)}／${String(goodName)}）`);
  check(idBad(goodName, goodName, 'nat') && idBad(goodId, goodId, 'nat') && idBad('dwell_city', goodName, 'nat'), 'W4b', '中文名当 id／slug 当 name／前缀不符 三种坏对真抛');

  // ───────── W5 十六格逐字对账 ＋ W6 组合次序 ─────────
  const combo = await load('combo-table.js');
  const head = wt.findIndex((l) => l.startsWith('| # | 自然 × 人文 | 它像哪 |'));
  const assetCells = wt.slice(head + 2, head + 18).map((l) => cells(l)).filter((c) => /^\d+$/u.test(c[1] ?? ''));
  check(assetCells.length === 16 && combo.COMBO_TABLE.length === 16 && compile.WORLD_COMBO_COUNT === 16, 'W5a', `十六格（资产 ${String(assetCells.length)}／模块 ${String(combo.COMBO_TABLE.length)}／组合数 ${String(compile.WORLD_COMBO_COUNT)}）`);
  const diffs = [];
  combo.COMBO_TABLE.forEach((cell, i) => {
    const [, no, pair, like, day] = assetCells[i] ?? [];
    const [nat, civ] = plain(pair ?? '').split('×').map((s) => s.trim());
    if (Number(no) !== cell.no || nat !== cell.nature || civ !== cell.civ || like !== cell.like || day !== cell.dayNature) {
      diffs.push(`#${String(i + 1)} 资产「${String(no)}｜${String(pair)}｜${String(like)}｜${String(day)}」vs 模块「${String(cell.no)}｜${cell.nature}×${cell.civ}｜${cell.like}｜${cell.dayNature}」`);
    }
  });
  check(diffs.length === 0, 'W5b', diffs.length === 0 ? '十六格逐格逐字对账一致（资产 L271–L286）' : diffs.join('；'));
  let fullOk = true;
  try { combo.assertComboTableFull(combo.COMBO_TABLE, { natures: compile.WORLD_NATURE_TYPES, civs: compile.WORLD_CIV_TYPES }); } catch { fullOk = false; }
  const partial = (table, dims) => { try { combo.assertComboTableFull(table, dims); return false; } catch { return true; } };
  const dims = { natures: compile.WORLD_NATURE_TYPES, civs: compile.WORLD_CIV_TYPES };
  check(fullOk && partial(combo.COMBO_TABLE.slice(0, 15), dims)
    && partial([{ ...combo.COMBO_TABLE[0], like: '' }, ...combo.COMBO_TABLE.slice(1)], dims)
    && partial([{ ...combo.COMBO_TABLE[0], civ: '城市' }, ...combo.COMBO_TABLE.slice(1)], dims), 'W5c', '全表放行；少一格／一格无话／一格重复 三种坏表真抛');
  const order = combo.CIV_ORDER_PER_NATURE.join('|');
  const assetOrder = assetCells.slice(0, 4).map((c) => plain(c[2]).split('×')[1].trim()).join('|');
  check(order === assetOrder, 'W6a', `次序＝资产首四行所显（${order}）`);
  const blocksOk = compile.WORLD_NATURE_TYPES.every((nature) => combo.COMBO_TABLE.filter((c) => c.nature === nature).map((c) => c.civ).join('|') === order);
  check(blocksOk && combo.comboOf('海洋性', '孤居').like === combo.COMBO_TABLE[0].like, 'W6b', '每个自然维内四格次序一致；按组合键可取格');
  let miss = false;
  try { combo.comboOf('海洋性', '乡镇'); } catch { miss = true; }
  check(miss === false, 'W6c', '存在的组合可取（海洋性×乡镇）');

  // ───────── W7 h₀ 双输入 ─────────
  const h0Bad = (t, s) => { try { fields.assertH0Inputs(t, s); return false; } catch { return true; } };
  let h0Ok = true;
  try { fields.assertH0Inputs(1_700_000_000_000, '四季分明'); } catch { h0Ok = false; }
  check(h0Ok && h0Bad(Number.NaN, '四季分明') && h0Bad(1_700_000_000_000, '') && h0Bad(1_700_000_000_000, '四季如春'), 'W7a', '两件齐→放行；缺时刻／缺倾向／四值之外→真抛');
  check(wp.some((l) => l.includes('用户选的起始时刻 + `season_hint` 共同定')), 'W7b', '资产原样句在场（世界预设库.md L133）');
  check(wt.some((l) => l.includes('`climate` 是七维权重(**未归一化,使用时按行归一**)')), 'W7c', '资产原样句在场（世界标签库.md L12）');
  check(wt.some((l) => l.includes('**任何一格写不出人话,就说明那一对标签有问题')), 'W7d', '资产原样句在场（世界标签库.md L267）');
} catch (error) {
  console.log(`FAIL 前置 — 载入/读取失败：${String(error?.message ?? error)}`);
  process.exit(2);
}

console.log(failed === 0 ? '全部通过' : `不过 ${String(failed)} 条`);
process.exit(failed === 0 ? 0 : 1);
