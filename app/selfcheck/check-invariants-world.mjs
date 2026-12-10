#!/usr/bin/env node
/**
 * app/selfcheck/check-invariants-world.mjs —— **世界/时间侧机械不变量** 机检（task inv-impl-world；单进程；只读）
 * 依据：`app/reports/god-block-invariants-v2.md`「机械可判」档里的世界侧那些（条文原文见 v1 `app/reports/god-block-invariants.md`）；
 * 口径：`team/spec-god-behavior.md`。口径：**违反 ⇒ 只报告不修**（不写盘、不改 `app/src/**`、不 spawn）；
 * 每条判据配**负控制**（弄坏 ⇒ 必须红）。前置：`<node> app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json`
 * （实跑判据取 dist；与 src 是否同代由 `check-dist-sync` 核，本件不声称）。退出码 0 通过 · 1 有断言不过／前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { buildImportGraph, classify, specifierTarget } from './lib/import-graph.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FILES = { prng: 'app/src/core/shared/prng.ts', weather: 'app/src/core/shared/weather.ts', world: 'app/src/core/world/world.ts', time: 'app/src/core/time.ts', tshape: 'app/src/types/time.ts' };
const NO_RANDOM = `${'Math'}\\.random\\s*\\(`;
const NO_CLOCK = `setTimeout|setInterval|${'Date'}\\.now|performance\\.now`;
const NO_TICK = 'TICK_SECONDS|每小时一格|按步|stepIndex';
const grep = (palette, rels, pattern) => rels.flatMap((rel) => palette(rel).split('\n').flatMap((line, index) => (new RegExp(pattern, 'u').test(line) ? [`${rel}:${String(index + 1)} ${line.trim().slice(0, 70)}`] : [])));

/** 判据求值：调色板 `palette(rel)` 给源件文本、`impl` 给被测实现（两者都可被负控制换掉）。 */
function evaluate(mark, palette, impl, fixture) {
  const row = [];
  const p = (inv, name, ok, detail) => row.push({ inv, name: mark ? `${mark} · ${name}` : name, ok: Boolean(ok), detail: String(detail) });
  const ran = () => impl.runWorld({ ...fixture, anchor: { ...fixture.anchor, seed: 'seed-audit-A' } });
  const once = impl.runWorld ? [JSON.stringify(ran()), JSON.stringify(ran())] : null;
  const seeds = impl.runWorld ? ['seed-audit-A', 'seed-audit-B'].map((seed) => JSON.stringify(impl.runWorld({ ...fixture, anchor: { ...fixture.anchor, seed } }))) : null;
  const stream = impl.createPrng ? (() => { const a = impl.createPrng('seed-audit-A'); const b = impl.createPrng('seed-audit-A'); return [0, 1, 2, 3, 4].every(() => a.nextFloat() === b.nextFloat()); })() : null;
  const world = impl.runWorld ? ran() : null;
  const norm = (list) => list.map((f) => f.split('\\').join('/'));
  const graph = { ...impl.graph, worldToModel: norm(impl.graph.worldToModel) };
  // 世界被谁消费：扫依赖图全部边（**按 target 分类**，与 platform 分隔符无关）
  const consumers = impl.graph.edges.map((e) => e.split(' -> ')).flatMap(([from, spec]) => {
    try { const target = specifierTarget(from, spec); return target && target !== 'bare' && classify(target) === 'world' && classify(from) !== 'world' ? [`${norm([from])[0]} -> ${norm([target])[0]}`] : []; } catch { return []; }
  });
  const stran = consumers.filter((e) => !e.startsWith('core/perception/') && !/^(?:adapters|cli)\//u.test(e));
  const dts = impl.elapsedBetweenMarks ? (() => { try { return impl.elapsedBetweenMarks({ base: 'turn', at: { __kind: 'timestamp', epochSeconds: 100 } }, { base: 'step', at: { __kind: 'timestamp', epochSeconds: 160 } }).seconds; } catch { return null; } })() : null;
  p('INV-031／042', '同种子＋同事件序 ⇒ 两次跑逐字节相同（世界状态＝纯函数，可重放）', once !== null && once[0] === once[1], once === null ? 'dist 不可读 ⇒ 未跑' : `长度 ${String(once[0].length)}／${String(once[1].length)}，相同=${String(once[0] === once[1])}`);
  p('INV-032', '随机源＝每世界种子（⊕ 段序号）：换种子 ⇒ 产出随种子变', seeds !== null && seeds[0] !== seeds[1], seeds === null ? 'dist 不可读 ⇒ 未跑' : `种子 A／B 产出相同=${String(seeds[0] === seeds[1])}`);
  p('INV-032', '同种子流的第 n 项稳定（同进程重复取 5 项逐位相同）', stream === true, stream === null ? 'dist 不可读 ⇒ 未跑' : `逐位相同=${String(stream)}`);
  p('INV-032', '不许直调运行时随机：world／weather／prng 源件无 `Math.random(`', grep(palette, [FILES.prng, FILES.weather, FILES.world], NO_RANDOM).length === 0, JSON.stringify(grep(palette, [FILES.prng, FILES.weather, FILES.world], NO_RANDOM)));
  p('INV-033', '天气生成零 token／不调模型：世界层只回显模型计数＋静态图上世界侧无模型边', world !== null && world.modelCallCount === fixture.modelCallCount && graph.worldToModel.length === 0, `回显=${String(world?.modelCallCount)}（输入 ${String(fixture.modelCallCount)}）;世界→模型边=${JSON.stringify(graph.worldToModel)}`);
  p('INV-040', '顺序确定性：产出按到达次序逐位记下（index＝序、条数＝输入条数）', world !== null && world.observations.length === fixture.events.length && world.observations.every((o, i) => o.index === i), `产出条数=${String(world?.observations?.length)}／输入 ${String(fixture.events.length)}`);
  p('INV-034／035', '读取边只有一条：只有感知层读世界（除托管侧 cli／adapters 外无人 import `core/world`；世界可读 `core/shared/**` 纯件，shared 不算角色侧）', stran.length === 0 && consumers.some((e) => e.startsWith('core/perception/')) && graph.worldToRole.length === 0, `世界被消费于=${JSON.stringify(consumers)};非感知层／非托管侧=${JSON.stringify(stran)};世界→角色=${JSON.stringify(graph.worldToRole)}`);
  const tick = grep(palette, [FILES.prng, FILES.weather, FILES.world], NO_TICK);
  p('INV-018', '状态更新不锚在「步」上：world／weather／prng 无 tick／每小时一格／按步常数', tick.length === 0, tick.length === 0 ? '（无命中）' : JSON.stringify(tick));
  const clock = [...grep(palette, [FILES.time, FILES.tshape, FILES.prng, FILES.weather, FILES.world], NO_CLOCK), ...grep(palette, [FILES.time], NO_RANDOM)];
  p('INV-017', '时间只前进：world／time 不读真实钟、不排定时器、不掷真随机', clock.length === 0, clock.length === 0 ? '（无命中）' : JSON.stringify(clock));
  p('INV-017', 'Δt 由两时刻相减得出（160−100＝60 秒；刻度名不参与折算）', dts === 60, dts === null ? 'dist 不可读 ⇒ 未跑' : `Δt=${String(dts)}`);
  return row;
}

const impl = { graph: buildImportGraph({ root: join(ROOT, 'app/src') }) };
try { Object.assign(impl, await import(new URL('../dist/core/world/world.js', import.meta.url).href)); impl.elapsedBetweenMarks = (await import(new URL('../dist/core/time.js', import.meta.url).href)).elapsedBetweenMarks; } catch (error) { impl.error = String(error?.message ?? error); }
const fixture = { anchor: { seed: 'seed-audit-A' }, events: [{ atEpochSeconds: 1_000_000, elapsedSeconds: 0 }, { atEpochSeconds: 1_000_600, elapsedSeconds: 600 }, { atEpochSeconds: 1_003_600, elapsedSeconds: 3000 }], weatherWeights: impl.runWorld ? impl.weatherStaticWeights() : [], eventWeights: impl.runWorld ? impl.weatherStaticWeights() : [], anchorSha256: '审计夹具 · 非产品数据', modelCallCount: 0 };

// ── 负控制：① 静态件「弄坏」（改内存文本，真文件零改动）；② 实跑件换成掷真随机的实现；③ 依赖图换成空图 ──
const src = Object.fromEntries(Object.entries(FILES).map(([key, rel]) => [key, readFileSync(join(ROOT, rel), 'utf8')]));
const broken = {
  [FILES.prng]: src.prng.replace(/    state \^= \(state << 13\)[\s\S]*?    return state;/u, `    state = ${'Math'}.floor(${'Math'}.random() * 0xffffffff);\n    return state;`),
  [FILES.weather]: src.weather.replace('    if (threshold < 0) {', '    if (threshold < 0 || uniform === 0.5) {'),
  [FILES.world]: src.world.replace('const weather = selectWeather(rng.nextFloat(), inputs.weatherWeights);', 'const weather = selectWeather((rng.nextFloat() + index * 0.125) % 1, inputs.weatherWeights);').replace('function advanceToEvent(', 'const stepIndex = 0;\nfunction advanceToEvent('),
};
const palette = (patches) => (rel) => {
  const raw = rel in patches ? patches[rel] : readFileSync(join(ROOT, rel), 'utf8');
  return raw.replace(/\r\n/gu, '\n').replace(/\/\*[\s\S]*?\*\//gu, '').split('\n').map((line) => line.split('//')[0]).join('\n');
};
const brokenImpl = { ...impl, graph: { ...impl.graph, roleToWorld: [], worldFiles: [], worldToRole: [], worldToModel: [], edges: [...impl.graph.edges, 'core/safety/probe.ts -> ../../world/index.js'] }, runWorld: impl.runWorld ? (input) => ({ ...impl.runWorld(input), observations: [...impl.runWorld(input).observations].slice().reverse() }) : undefined };
const real = evaluate('', palette({}), impl, fixture);
const fake = evaluate('负控制', palette(broken), brokenImpl, fixture);

/* ── INV-034／035 专项负控（`TASK-CHECKER-HYGIENE` H1）：三条「按图注入」的假边，走**同一判据**。
 *  为什么另做：通用负控只改静态件与实跑件，改不到依赖图，于是 INV-034 一直是「没报红 ⇒ 不得当已证」。
 *  三条分别打：角色→世界、世界→角色、世界没有感知层消费者。 */
const invRowOf = (rows) => rows.find((row) => row.inv === 'INV-034／035');
const graphOf = (mutate) => {
  const graph = { ...impl.graph, edges: [...impl.graph.edges] };
  mutate(graph);
  return graph;
};
const invNegative = [
  ['角色→世界（core/memory/inject.ts → ../world/world.js）', evaluate('负控', palette({}), { ...impl, graph: graphOf((g) => { g.edges.push('core/memory/inject.ts -> ../world/world.js'); }) }, fixture)],
  ['世界→角色（core/world/world.ts → ../memory/inject.js）', evaluate('负控', palette({}), { ...impl, graph: graphOf((g) => { g.worldToRole = ['core/world/world.ts -> ../memory/inject.js']; }) }, fixture)],
  ['世界没有任何感知层消费者', evaluate('负控', palette({}), { ...impl, graph: graphOf((g) => { g.edges = g.edges.filter((edge) => !edge.replace(/\\/gu, '/').startsWith('core/perception/')); }) }, fixture)],
].map(([label, rows]) => ({ label, red: invRowOf(rows)?.ok === false, detail: String(invRowOf(rows)?.detail ?? '') }));
for (const row of invNegative) {
  console.log(`[check-invariants-world] INV-034 负控「${row.label}」⇒ ${row.red ? '红（有效）' : '**没报红 ⇒ 无效**'}`);
}
const injected = { 'prng 掷真随机': broken[FILES.prng] !== src.prng && new RegExp(NO_RANDOM, 'u').test(broken[FILES.prng]), 'weather 取到 uniform 就报错': broken[FILES.weather] !== src.weather, 'world 按事件序＋按步常数': broken[FILES.world] !== src.world && new RegExp(NO_TICK, 'u').test(broken[FILES.world]), '真文件一字未改': Object.entries(FILES).every(([key, rel]) => readFileSync(join(ROOT, rel), 'utf8') === src[key]) };
for (const e of real) console.log(`${e.ok ? 'PASS' : 'FAIL'}  [${e.inv}] ${e.name}  —  ${e.detail}`);
const failed = real.filter((e) => !e.ok);
const red = fake.filter((e) => !e.ok);
const silent = fake.filter((e) => e.ok);
console.log(`[check-invariants-world] 前置：${impl.runWorld === undefined ? `**dist 不可读 ⇒ 实跑判据未跑：${String(impl.error)}**` : 'dist 可读（与 src 是否同代另核）'}`);
console.log(`[check-invariants-world] 判据：${String(real.length - failed.length)}/${String(real.length)} 通过；覆盖 INV＝${JSON.stringify([...new Set(real.map((e) => e.inv))])}（${String(new Set(real.map((e) => e.inv)).size)} 个）；failed=${String(failed.length)}`);
console.log(`[check-invariants-world] 负控制注入：${JSON.stringify(injected)}`);
console.log(`[check-invariants-world] 负控制报红 ${String(red.length)}/${String(fake.length)}：${JSON.stringify(red.map((e) => e.name))}`);
console.log(`[check-invariants-world] 负控制**没报红**（这些判据对本类违反无效 ⇒ 不得当已证）：${JSON.stringify(silent.map((e) => e.name))}`);
const invNegativeOk = invNegative.every((row) => row.red);
console.log(`[check-invariants-world] INV-034 负控汇总：${String(invNegative.filter((row) => row.red).length)}/3 真红`);
process.exitCode = failed.length === 0 && impl.runWorld && invNegativeOk ? 0 : 1;
