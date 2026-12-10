#!/usr/bin/env node
/**
 * app/scripts/check-no-derived-read.cases.mjs —— **F3 判据的负／正控制台**
 *
 * 目的：判据（`check-no-derived-read.ts`）不能自证绿。本文件在 `_tmp/f3d/cases/` 下**造若干棵假树**，
 * 每棵树只放一种形状的代码，逐棵跑判据并断言退出码与输出——**该红的必须红、该绿的必须绿**。
 * 跑法（仓根为工作目录）：`node app/scripts/check-no-derived-read.cases.mjs`
 * 退出码：0 全部控制符合预期 · 1 有控制不符合预期（逐条打印实际读数）。
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..', '..');
const CHECK = join(REPO_ROOT, 'app', 'scripts', 'check-no-derived-read.ts');
const CASES_ROOT = join(REPO_ROOT, '_tmp', 'f3d', 'cases');

const BLOCKS = join(REPO_ROOT, 'app', 'src', 'core', 'derive', 'slim.ts');

/** 每个控制＝一棵假树＋期望退出码＋必须出现在输出里的子串。 */
const CASES = [
  {
    name: 'P1 正控：现算入口赋值给**任意变量名**后读派生块（`compiled`，不叫 view）',
    expect: 0,
    mustMention: [],
    files: {
      'core/x.ts': [
        "import { deriveSnapshotView, inputsOfSnapshot } from './derive/x.js';",
        'export function read(raw: Record<string, unknown>): unknown {',
        '  const compiled = deriveSnapshotView(inputsOfSnapshot(raw));',
        '  return [compiled.character.expression, compiled.preset.values, compiled.world.weather];',
        '}',
      ].join('\n'),
    },
  },
  {
    name: 'P2 正控：`applySnapshotView(raw)` 就地读派生块（E1）',
    expect: 0,
    mustMention: [],
    files: {
      'core/y.ts': [
        "import { applySnapshotView } from './derive/x.js';",
        'export const valuesOf = (raw: Record<string, unknown>): unknown => applySnapshotView(raw).preset.values;',
      ].join('\n'),
    },
  },
  {
    name: 'P3 正控：`const filled = applySnapshotView(raw)` 后读派生块（E2，任意变量名）',
    expect: 0,
    mustMention: [],
    files: {
      'core/z.ts': [
        "import { applySnapshotView } from './derive/x.js';",
        'export function gapsOf(raw: Record<string, unknown>): unknown {',
        '  const filled = applySnapshotView(raw);',
        '  return filled.gaps;',
        '}',
      ].join('\n'),
    },
  },
  {
    name: 'P4 正控：形参标注 `SnapshotView` 的类型变量读派生块（E3）',
    expect: 0,
    mustMention: [],
    files: {
      'core/w.ts': [
        "import type { SnapshotView } from './derive/x.js';",
        'export const weatherOf = (view: SnapshotView): string => view.world.weather;',
      ].join('\n'),
    },
  },
  {
    name: 'N1 负控：`turn.archive.persona`（f-turn500 的原形状）',
    expect: 1,
    mustMention: ['turn.archive.persona'],
    files: {
      'core/n1.ts': [
        'export const personaOf = (turn: { archive: Record<string, unknown> }): unknown => ({',
        '  text: turn.archive.persona,',
        '});',
      ].join('\n'),
    },
  },
  {
    name: 'N2 负控：`getSnapshot().archive.persona`（基底是**普通函数调用**，E1 不得豁免）',
    expect: 1,
    mustMention: ['archive.persona'],
    files: {
      'core/n2.ts': [
        'declare function getSnapshot(): { archive: Record<string, unknown> };',
        'export const personaOf = (): unknown => getSnapshot().archive.persona;',
      ].join('\n'),
    },
  },
  {
    name: 'N3 负控：字符串下标 `snap[\'archive\'][\'persona\']`',
    expect: 1,
    mustMention: ['archive.persona'],
    files: {
      'core/n3.ts': [
        'export const personaOf = (snap: Record<string, Record<string, unknown>>): unknown => snap["archive"]["persona"];',
      ].join('\n'),
    },
  },
  {
    name: 'N4 负控：可选链 `snap?.character?.emotionResting`',
    expect: 1,
    mustMention: ['character.emotionResting'],
    files: {
      'core/n4.ts': [
        'export const restOf = (snap: { character?: { emotionResting?: unknown } }): unknown => snap?.character?.emotionResting;',
      ].join('\n'),
    },
  },
  {
    name: 'N5 负控：`slim.world.weatherWeights`（世界派生字段）',
    expect: 1,
    mustMention: ['world.weatherWeights'],
    files: {
      'core/n5.ts': [
        'export const weightsOf = (slim: { world: Record<string, unknown> }): unknown => slim.world.weatherWeights;',
      ].join('\n'),
    },
  },
  {
    name: 'N6 负控：`archive.persona` 走另一条链形状 `filled.preset.values`（preset 派生）',
    expect: 1,
    mustMention: ['preset.values'],
    files: {
      'core/n6.ts': [
        'export const valuesOf = (filled: { preset: Record<string, unknown> }): unknown => filled.preset.values;',
      ].join('\n'),
    },
  },
  {
    name: 'N7 负控：谎报类型 `(raw as SnapshotView).character.expression`（`as` 不能洗白直读）',
    expect: 1,
    mustMention: ['character.expression'],
    files: {
      'core/n7.ts': [
        "import type { SnapshotView } from './derive/x.js';",
        'export const expressionOf = (raw: Record<string, unknown>): unknown => (raw as SnapshotView).character.expression;',
      ].join('\n'),
    },
  },
  {
    name: 'N8 负控：普通函数返回断面后直读 `read().archive.persona`（非现算入口的函数不豁免）',
    expect: 1,
    mustMention: ['archive.persona'],
    files: {
      'core/n8.ts': [
        'export function read(): { archive: Record<string, unknown> } { return { archive: {} }; }',
        'export const personaOf = (): unknown => read().archive.persona;',
      ].join('\n'),
    },
  },
  {
    name: 'B1 收债模式正控：基线内那一条不改 ⇒ exit 0',
    mode: 'baseline',
    expect: 0,
    mustMention: [],
    reference: {
      'core/b1.ts': [
        'export function passThrough(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
      ].join('\n'),
    },
    files: {
      'core/b1.ts': [
        'export function passThrough(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
      ].join('\n'),
    },
  },
  {
    name: 'B2 收债模式负控：**同一函数同一链再加一处**直读（次数 1⇒2）⇒ exit 1',
    mode: 'baseline',
    expect: 1,
    mustMention: ['×2', 'archive.persona'],
    reference: {
      'core/b2.ts': [
        'export function passThrough(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
      ].join('\n'),
    },
    files: {
      'core/b2.ts': [
        'export function passThrough(snap: { archive: Record<string, unknown> }): unknown {',
        '  const a = snap.archive.persona;',
        '  return [a, snap.archive.persona];',
        '}',
      ].join('\n'),
    },
  },
  {
    name: 'B3 收债模式负控：**换到另一个函数**再读同一链（声明链变）⇒ exit 1',
    mode: 'baseline',
    expect: 1,
    mustMention: ['otherUser', 'archive.persona'],
    reference: {
      'core/b3.ts': [
        'export function firstUser(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
      ].join('\n'),
    },
    files: {
      'core/b3.ts': [
        'export function firstUser(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
        'export function otherUser(snap: { archive: Record<string, unknown> }): unknown {',
        '  return snap.archive.persona;',
        '}',
      ].join('\n'),
    },
  },
];

const run = (args) => spawnSync(process.execPath, args, { cwd: REPO_ROOT, encoding: 'utf8' });

function prepare(name, files) {
  const dir = join(CASES_ROOT, name.replace(/[^\w-]+/g, '_'));
  rmSync(dir, { recursive: true, force: true });
  for (const [rel, content] of Object.entries(files)) {
    const target = join(dir, 'src', rel);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, `${content}\n`, 'utf8');
  }
  return dir;
}

let failed = 0;
const rows = [];
for (const testCase of CASES) {
  const dir = prepare(testCase.name, testCase.mode === 'baseline' ? (testCase.reference ?? testCase.files) : testCase.files);
  const src = join(dir, 'src');
  let exitCode;
  let output;
  if (testCase.mode === 'baseline') {
    // 基线放在树**外面**：被测树会被重新铺一遍（rm -rf 重建），基线不能跟着被删。
    const baseline = `${dir}.baseline.json`;
    // 基线只从「单处直读」的参照树记一次；随后把被测树换成加了量／换了位置的那棵。
    const written = run([CHECK, '--src', src, '--blocks', BLOCKS, '--baseline', baseline, '--write-baseline']);
    if (written.status !== 0) {
      failed += 1;
      rows.push({ name: testCase.name, expected: testCase.expect, actual: written.status, ok: false, note: `--write-baseline 失败：${written.stderr.trim()}` });
      continue;
    }
    prepare(testCase.name, testCase.files);
    const result = run([CHECK, '--src', src, '--blocks', BLOCKS, '--baseline', baseline]);
    exitCode = result.status;
    output = `${result.stdout}${result.stderr}`;
  } else {
    const result = run([CHECK, '--src', src, '--blocks', BLOCKS]);
    exitCode = result.status;
    output = `${result.stdout}${result.stderr}`;
  }
  const missing = testCase.mustMention.filter((needle) => !output.includes(needle));
  const ok = exitCode === testCase.expect && missing.length === 0;
  if (!ok) failed += 1;
  rows.push({
    name: testCase.name,
    expected: testCase.expect,
    actual: exitCode,
    ok,
    note: missing.length > 0 ? `输出里没有：${missing.join('、')}` : (output.trim().split('\n').at(-1) ?? ''),
  });
}

// —— 真实树探针：把 `app/src` 整棵拷到 `_tmp/f3d/cases/_realtree/`，在**真代码**上验一次
//    「F1 若回退（`reply.ts` 又直读 `turn.archive.persona`）⇒ 收债模式也会红」。
//    （真仓的 `app/src/**` 是别的单的写域，不动；只在副本上探。）
{
  const real = join(CASES_ROOT, '_realtree');
  rmSync(real, { recursive: true, force: true });
  cpSync(join(REPO_ROOT, 'app', 'src'), join(real, 'src'), { recursive: true });
  const baseline = `${real}.baseline.json`;
  const name = '真实树副本：收债模式（基线＝副本自身现状，不加料）';
  const written = run([CHECK, '--src', join(real, 'src'), '--blocks', BLOCKS, '--baseline', baseline, '--write-baseline']);
  if (written.status !== 0) {
    failed += 1;
    rows.push({ name, expected: 0, actual: written.status ?? -1, ok: false, note: `--write-baseline 失败：${written.stderr.trim()}` });
  } else {
    const clean = run([CHECK, '--src', join(real, 'src'), '--blocks', BLOCKS, '--baseline', baseline]);
    const cleanOk = clean.status === 0;
    if (!cleanOk) failed += 1;
    rows.push({ name, expected: 0, actual: clean.status ?? -1, ok: cleanOk, note: clean.stdout.trim().split('\n').at(-1) ?? '' });

    appendFileSync(join(real, 'src', 'core', 'reply.ts'), '\nexport const f3LeakProbe = (turn: { archive: Record<string, unknown> }): unknown => turn.archive.persona;\n', 'utf8');
    const leaked = run([CHECK, '--src', join(real, 'src'), '--blocks', BLOCKS, '--baseline', baseline]);
    const out = `${leaked.stdout}${leaked.stderr}`;
    const ok = leaked.status === 1 && out.includes('turn.archive.persona') && out.includes('reply.ts');
    if (!ok) failed += 1;
    rows.push({
      name: '真实树副本：**F1 回退探针**——`core/reply.ts` 里再加一处 `turn.archive.persona` 直读（该链已不在基线）⇒ 收债模式也必红',
      expected: 1,
      actual: leaked.status ?? -1,
      ok,
      note: out.trim().split('\n').filter((line) => line.includes('✗')).join(' | '),
    });
  }
}

for (const row of rows) {
  process.stdout.write(`${row.ok ? 'PASS' : 'FAIL'}  exit=${String(row.actual)}（期望 ${String(row.expected)}）  ${row.name}\n`);
  if (!row.ok) process.stdout.write(`      读数：${row.note}\n`);
}
process.stdout.write(`\n[check-no-derived-read.cases] ${String(rows.length - failed)}/${String(rows.length)} 条控制符合预期\n`);
process.exit(failed === 0 ? 0 : 1);
