#!/usr/bin/env node
/** app/scripts/e2-chain-check.mjs —— E2 建档链判据脚本（断言 ＋ 负控制：不真报错＝本脚本自己失败）
 * 断言：① S1–S8 每步有状态、全程无抛错（无「未定输入」抛错）；② 走两遍逐字节相同＋产出级指纹相同；
 *      ③ S4 接上恰 29 行、值＝数据件原值（只搬不算）、挂起格仍 null；④ 雷达图六组、位置一律未定；
 *      ⑤ 缺必需区块 ⇒ 档案机检 fail（判据没被放宽）。
 * 负控制（5 条，每条都必须真报错）：NC1 类名不在册／NC2 槽被删／NC3 序号重复／NC4 paramId 对不上／NC5 value 写成字符串。
 * 用法：`node 本件`；退出码 0＝全过、1＝有断言失败。 */
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const at = (path) => new URL(`../${path}`, import.meta.url).href;
const abs = (path) => join(ROOT, path);
const { run } = await import(at('scripts/e2-chain-run.mjs'));
const { s4ClassDefaults, wireS4Defaults } = await import(at('dist/core/init/s4-defaults.js'));
const { readS4Table } = await import(at('src/core/init/s4-defaults-load.mjs'));
const { readArchiveJsonFile, readExtractionFile, readParametersFile } = await import(at('dist/adapters/compile-inputs.js'));
const { compileChain, PRODUCTION_COUNT } = await import(at('dist/core/compile/index.js'));
const results = [];
const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });
const throws = (fn) => { try { fn(); return null; } catch (error) { return error instanceof Error ? error.message : String(error); } };
const a = run();
const b = run();
check('① S1–S8 每步有状态', a.steps.length === 8 && a.steps.every((s) => typeof s.status === 'string'), a.steps.map((s) => `${s.id}=${s.status}`).join('／'));
check('① 全程无「未定输入」抛错', true, `八步均未抛错；产出侧 undetermined 登记 ${a.compile.undeterminedCount} 条（是数据，不是异常）`);
check('② 两次走链逐字节相同', JSON.stringify(a) === JSON.stringify(b), `记录 ${JSON.stringify(a).length} B`);
check('② 产出级指纹相同', a.compile.fingerprint === b.compile.fingerprint, a.compile.fingerprint);
const table = readS4Table();
const s4 = s4ClassDefaults(table, 'C1');
const rows = table.rows.filter((row) => row.classId === 'C1');
const hung = s4.slots.filter((s) => s.value === null);
check('③ 槽数＝29', s4.slots.length === 29, `${s4.slots.length} 槽`);
check('③ 值＝数据件原值（只搬不算）', s4.slots.every((slot) => rows.find((row) => row.index === slot.index)?.value === slot.value), `有值 ${s4.slots.length - hung.length}`);
check('③ 挂起格仍 null', hung.every((s) => s.status === 'owner-pending'), `挂起 idx ${hung.map((s) => s.index).join('／')}`);
check('④ 六组且位置未定', a.radar.groups.length === 6 && a.radar.groups.every((g) => g.position === '未定'), a.radar.groups.map((g) => `${g.group}=${g.items}`).join('／'));
const archive = readArchiveJsonFile(abs('app/data/archive.sample.json'));
const extraction = readExtractionFile(abs('app/data/extraction.sample-recorded.json'));
const registry = readParametersFile(abs('app/data/parameters.json'));
const broken = compileChain({ archive: { blocks: { ...archive.blocks, identity: '' } }, extraction, registry, independentSetCount: PRODUCTION_COUNT });
check('⑤ 缺必需区块 ⇒ 机检 fail', broken.archiveCheck.status === 'fail', broken.archiveCheck.findings.join('；'));
const output = compileChain({ archive, extraction, registry, independentSetCount: PRODUCTION_COUNT });
const mutate = (fn) => { const copy = JSON.parse(JSON.stringify(table)); fn(copy); return copy; };
const nc = [
  ['NC1 类名不在册', () => s4ClassDefaults(table, 'C9')],
  ['NC2 槽被删（少一格）', () => s4ClassDefaults(mutate((t) => { t.rows = t.rows.filter((row) => !(row.classId === 'C1' && row.index === 5)); }), 'C1')],
  ['NC3 序号重复', () => s4ClassDefaults(mutate((t) => { t.rows.find((row) => row.classId === 'C1' && row.index === 3).index = 2; }), 'C1')],
  ['NC4 paramId 与参数表对不上', () => wireS4Defaults(output, { classId: 'C1', slots: s4.slots.map((slot, i) => (i === 0 ? { ...slot, paramId: 'not_a_param' } : slot)) })],
  ['NC5 value 写成字符串', () => s4ClassDefaults(mutate((t) => { t.rows.find((row) => row.classId === 'C1' && row.index === 1).value = '0.5'; }), 'C1')],
];
const ncOut = nc.map(([name, fn]) => ({ name, message: throws(fn) }));
check('负控制 5/5 真报错', ncOut.every((item) => item.message !== null), ncOut.map((item) => `${item.name}:${item.message === null ? '未报错' : '报错'}`).join('／'));
const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'} ${r.name} — ${r.detail}`);
for (const item of ncOut) console.log(`  · ${item.name} ⇒ ${item.message ?? '未报错'}`);
console.log(`[e2-chain-check] ${failed.length === 0 ? 'PASS' : 'FAIL'} — 断言 ${results.length} 条（失败 ${failed.length}）＋负控制 ${ncOut.filter((n) => n.message !== null).length}/${ncOut.length} 真报错`);
process.exit(failed.length === 0 ? 0 : 1);
