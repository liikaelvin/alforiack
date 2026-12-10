#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-expr2.mjs —— **未见211·表达（第二组）三条**的机检（单进程、零 spawn、只读）
 *
 * 依据：`app/reports/spec-expression-derivation.md` §2（全局约束）＋
 *      `app/reports/qa-expr-framework-rounds.md` §3（「可用且现行」表：§2 约束 1–2、4–7 可用）。
 * 只取「**可用且现行**」项：**不引** §3 草案（＝团队构造）、**不引**待裁的 §2 第 3 条（下压优先，C1）。
 *
 * ## 三条（每条：原样句 · 位点 → 可检面）
 * - **EX-4｜基线分两类**：`变量关系表.md` **L83**「| 句长基线 | **D** | 公式 |」（L84–L87 同栏同为 `D`）
 *   ＋ **L89**「| **称呼三阈值** | **I** | 无(阈值是**判定分界**,不是从别处算出的量) |」
 *   ⇒ 来源类表**六行**（`D` 五 ＋ `I` 一）、`I` 只落在**选择器**维；类型层有 `BaselineSourceKind`。
 * - **EX-5｜五标量基线的驱动源**：`变量关系表.md` **L446**「| 自我暴露基线 | **D** —— 驱动源是 `aff_attach_avo`(I) |」／
 *   **L447**「| 句长基线 | **D** —— 驱动源是唤醒静息值(本身是 D) |」／**L449**「| 比喻温度基线 | **D** —— 驱动源是效价基线(D) |」／
 *   **L450**「| 主动行为基线 | **D** —— 驱动源是 `aff_attach_avo` + `aff_intimacy` |」
 *   ⇒ 驱动源表**恰五行**（＝非选择器维）、同序同名、每行非空、**一个数字都不含**、**称呼缺席**。
 * - **EX-6｜驱动表不进上下文**：`变量定义.md` **L580**「**驱动表从来不该出现在给模型的上下文里。**」
 *   ⇒ 渲染出口**不得出现上游量键名**（`emo_*`／`aff_*`／`appr_*`），且 `renderExpression` **每次渲染都调用该守卫**。
 *
 * ## 负控制（**弄坏实现**，要求同一条判据转 FAIL；不为变绿放宽）
 * A 来源分类表 `selector: 'I'` 改 `'D'` ⇒ EX-4 FAIL；B 删掉驱动源表「主动」行 ⇒ EX-5 FAIL；
 * C 往维度表塞 `emo_arousal` ⇒ EX-6 FAIL。D–F 另跑 **dist 里的真函数**（喂坏表／坏文本必须抛）。
 *
 * 判据只扫**自己要的文件面**（`CORE`／`TYPES`），负控制复用**同一函数**（只是喂坏文本）。
 * 退出码：0 全过 · 1 有断言失败／负控制未报错 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** 本单写域内的两件（判据只扫自己要的面）。 */
const CORE = 'src/core/expression.ts';
/** `fix-lines`（400 行红线）：维度表/来源类/驱动源表分去了同目录的 `expression-dimensions.ts`
 *  ⇒ 判据的**文本面**＝两件合读（**同一段实现文本**；判据本身不变）。 */
const CORE_DIMENSIONS = 'src/core/expression-dimensions.ts';
const TYPES = 'src/types/expression.ts';

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const squash = (s) => String(s).replace(/\s+/gu, ' ').trim().slice(0, 300);

/** 从模块文本现算维度行（`[kind, name, index]`）——与实现同口径。 */
const dimRowsOf = (core) =>
  [...core.matchAll(/\{\s*index:\s*(\d+),\s*name:\s*'([^']+)',\s*kind:\s*'([^']+)'/gu)].map((m) => [m[3], m[2], m[1]]);

/** 取某段字面量数组的region（从声明处到随后的 `\n];`）。 */
const regionOf = (core, marker) => {
  const start = core.indexOf(marker);
  if (start === -1) return '';
  const end = core.indexOf('\n];', start);
  return end === -1 ? '' : core.slice(start, end);
};

/** 来源分类表（未见·表达 ④）的文本面。 */
const sourceKindFace = (core, types) => {
  const mapNode = /const SOURCE_KIND_OF_KIND[^=]*=\s*\{([^}]*)\}/u.exec(core);
  const pairs = mapNode === null ? [] : [...mapNode[1].matchAll(/(\w+):\s*'([DI])'/gu)].map((m) => [m[1], m[2]]);
  const byKind = Object.fromEntries(pairs);
  const dimensions = dimRowsOf(core);
  const derives = /BASELINE_SOURCE_KINDS[\s\S]{0,300}?EXPRESSION_DIMENSIONS\.map/u.test(core);
  const validator = /export function validateBaselineSourceKinds/u.test(core);
  const rows = dimensions.map(([kind, name]) => [byKind[kind], name]);
  return { byKind, dimensions, rows, derives, validator, typed: /export type BaselineSourceKind = 'D' \| 'I'/u.test(types) };
};

/** 驱动源表（未见·表达 ⑤）的文本面。 */
const driverFace = (core) => {
  const region = regionOf(core, 'export const BASELINE_DRIVER_NAMES');
  const rows = [...region.matchAll(/\['([^']+)',\s*\[([^\]]*)\]\],?/gu)].map((m) => [
    m[1],
    [...m[2].matchAll(/'([^']*)'/gu)].map((x) => x[1]),
  ]);
  return {
    rows,
    validator: /export function validateBaselineDrivers/u.test(core),
    scalarNames: dimRowsOf(core).filter(([kind]) => kind !== 'selector').map(([, name]) => name),
    selectorNames: dimRowsOf(core).filter(([kind]) => kind === 'selector').map(([, name]) => name),
  };
};

/** 驱动表泄漏面（未见·表达 ⑥）。 */
const leakFace = (core) => {
  const dimRegion = regionOf(core, 'export const EXPRESSION_DIMENSIONS');
  return {
    pattern: /const DRIVER_TOKEN_PATTERN = /u.test(core),
    guard: /export function validateNoDriverLeak\(/u.test(core),
    wired: /lines\.forEach\(validateNoDriverLeak\)/u.test(core),
    leakInDimensions: /(?:emo|aff|appr)_[a-z_]+/u.test(dimRegion),
  };
};

const DRIVER_TOKEN_RE = /(?:emo|aff|appr)_[a-z_]+/u;

/** ── 判据表：每条对（core, types）两份文本求值 ⇒ 负控制复用同一判据 ── */
const RULES = [
  ['EX-4', '④基线分两类：五标量＝D（编译期冻结）／称呼三阈值＝I（人格参数）',
    (core, types) => {
      const face = sourceKindFace(core, types);
      const counted = { D: 0, I: 0, '?': 0 };
      let iRowName = null;
      for (const [sourceKind, name] of face.rows) {
        if (sourceKind === undefined) counted['?'] += 1;
        else counted[sourceKind] += 1;
        if (sourceKind === 'I') iRowName = name;
      }
      const six = face.rows.length === 6;
      const split = counted.D === 5 && counted.I === 1;
      const onSelector = iRowName !== null && face.dimensions.filter(([k]) => k === 'selector').map(([, n]) => n).includes(iRowName);
      const ok = six && split && onSelector && face.derives && face.validator && face.typed;
      const rows = face.rows.map(([k, n]) => `${String(n)}:${String(k)}`).join(' ');
      return [ok, `行数=${String(face.rows.length)}[${rows}];来源类计数=${JSON.stringify(counted)};I 落在选择器维=${String(onSelector)};表自维度表现算=${String(face.derives)};校验函数在场=${String(face.validator)};类型层两类名=${String(face.typed)}`];
    }],
  ['EX-5', '⑤五标量基线的驱动源（表恰五行·同序同名·不含数字·称呼缺席）',
    (core) => {
      const face = driverFace(core);
      const names = face.rows.map(([name]) => name);
      const aligned = names.length === face.scalarNames.length && names.every((name, i) => name === face.scalarNames[i]);
      const nonEmpty = face.rows.every(([, drivers]) => drivers.length > 0 && drivers.every((d) => d.trim() !== ''));
      const noDigits = face.rows.every(([, drivers]) => drivers.every((d) => !/\d/u.test(d)));
      const selectorAbsent = !names.some((name) => face.selectorNames.includes(name));
      const ok = face.rows.length === 5 && aligned && nonEmpty && noDigits && selectorAbsent && face.validator;
      const shown = face.rows.map(([n, ds]) => `${n}←${ds.join('+')}`).join(' ');
      return [ok, `行数=${String(face.rows.length)}[${shown}];与非选择器维同序同名=${String(aligned)};每行非空=${String(nonEmpty)};不含数字=${String(noDigits)};称呼缺席=${String(selectorAbsent)};校验函数在场=${String(face.validator)};应有名=[${face.scalarNames.join(',')}]`];
    }],
  ['EX-6', '⑥驱动表不进上下文：渲染出口无上游量键名（`变量定义.md` L580），且渲染时调用守卫',
    (core) => {
      const face = leakFace(core);
      const labelValue = /export const EXPRESSION_BLOCK_LABEL = '([^']*)'/u.exec(core);
      const labelClean = labelValue !== null && !DRIVER_TOKEN_RE.test(labelValue[1]);
      const ok = face.pattern && face.guard && face.wired && !face.leakInDimensions && labelClean;
      return [ok, `键名形态在场=${String(face.pattern)};守卫在场=${String(face.guard)};渲染时调用守卫=${String(face.wired)};维度表内出现驱动键名=${String(face.leakInDimensions)};块名常量干净=${String(labelClean)}`];
    }],
];

/** ── 跑判据（同一函数，喂不同文本） ── */
const runAll = (core, types) => RULES.map(([id, name, fn]) => {
  const [ok, detail] = fn(core, types);
  return { id, name, ok: Boolean(ok), detail };
});

let base;
try {
  base = { [CORE]: `${read(CORE)}\n${read(CORE_DIMENSIONS)}`, [TYPES]: read(TYPES) };
} catch (error) {
  console.error(`[check-miss-expr2] 前置不满足：读不到 ${CORE} ／ ${TYPES} — ${String(error?.message ?? error)}`);
  process.exit(2);
}

const results = [];
for (const item of runAll(base[CORE], base[TYPES])) {
  results.push({ label: item.id, ok: item.ok, detail: `${item.name} — ${item.detail}` });
}

/** 负控制 A/B/C：弄坏实现文本（只改文本）⇒ 对应判据必须 FAIL。 */
const breaks = {
  "A 来源分类表 selector: 'I' 改 'D' ⇒ EX-4":
    { text: base[CORE].replace("selector: 'I',", "selector: 'D',"), types: base[TYPES], id: 'EX-4' },
  'B 删掉驱动源表「主动」行 ⇒ EX-5':
    { text: base[CORE].replace("  ['主动', ['aff_attach_avo 的实际底色那一版', 'aff_intimacy 的实际底色那一版']],\n", ''), types: base[TYPES], id: 'EX-5' },
  "C 往维度表塞 emo_arousal ⇒ EX-6":
    { text: base[CORE].replace("name: '动作密度',", "name: '动作密度 emo_arousal',"), types: base[TYPES], id: 'EX-6' },
};
for (const [label, spec] of Object.entries(breaks)) {
  const hit = runAll(spec.text, spec.types).find((item) => item.id === spec.id);
  results.push({
    label: `负控制 ${label}`,
    ok: spec.text !== base[CORE] && hit !== undefined && hit.ok === false,
    detail: `坏文本已改动=${String(spec.text !== base[CORE])};该判据=${hit === undefined ? '(缺)' : hit.ok ? '仍 PASS(负控制无效)' : 'FAIL(有效)'}`,
  });
}

/** ── 负控制 D–F：**跑 dist 里的真实现**（不是扫文本）——喂坏表／坏文本必须抛 ── */
const thrower = (fn) => {
  try { fn(); return null; } catch (error) { return error instanceof Error ? error.name : '(非 Error)'; }
};
let dist = null;
let distNote;
try {
  dist = await import(new URL('../../dist/core/expression.js', import.meta.url).href);
  distNote = 'dist 在场';
} catch (error) {
  distNote = `dist 缺席（先跑 tsc -p app/tsconfig.build.json）: ${String(error?.message ?? error).slice(0, 60)}`;
}

if (dist === null) {
  results.push({ label: '负控制 D 真实现·来源分类表', ok: false, detail: distNote });
  results.push({ label: '负控制 E 真实现·驱动源表', ok: false, detail: distNote });
  results.push({ label: '负控制 F 真实现·驱动表泄漏守卫', ok: false, detail: distNote });
} else {
  const profile = {
    sentenceLength: { min: 0, max: 0 },
    actionDensity: 0,
    metaphorTemperature: 0,
    selfDisclosure: 0,
    initiative: 0,
    addressForm: '默认',
  };
  const sourceRows = [...dist.BASELINE_SOURCE_KINDS];
  const okSource = thrower(() => dist.validateBaselineSourceKinds());
  const badSource = thrower(() => dist.validateBaselineSourceKinds(sourceRows.map((row, i) => (i === 5 ? ['D', row[1]] : row))));
  results.push({
    label: '负控制 D 真实现·来源分类表：现表通过；把「称呼」行改成 D 必须抛',
    ok: okSource === null && badSource === 'ExpressionShapeError',
    detail: `现表=${String(okSource === null)};改成 D 后=${String(badSource)};表=${JSON.stringify(sourceRows)}`,
  });

  const okDrivers = thrower(() => dist.validateBaselineDrivers());
  const badDrivers = thrower(() => dist.validateBaselineDrivers([...dist.BASELINE_DRIVER_NAMES].slice(0, 4)));
  const digitRow = thrower(() => dist.validateBaselineDrivers([...[...dist.BASELINE_DRIVER_NAMES].slice(0, 4), ['主动', ['0.4']]]));
  results.push({
    label: '负控制 E 真实现·驱动源表：现表通过；缺一行／驱动源含数字 必须抛',
    ok: okDrivers === null && badDrivers === 'ExpressionShapeError' && digitRow === 'ExpressionShapeError',
    detail: `现表=${String(okDrivers === null)};缺一行=${String(badDrivers)};含数字=${String(digitRow)};表=${JSON.stringify([...dist.BASELINE_DRIVER_NAMES])}`,
  });

  const clean = thrower(() => dist.validateNoDriverLeak('表达六维:\n1 句长=[0, 0]'));
  const leak = thrower(() => dist.validateNoDriverLeak('2 动作密度=0.4 # emo_arousal'));
  const rendered = thrower(() => dist.renderExpression(profile));
  const lineCount = dist.renderExpression(profile).split('\n').length;
  results.push({
    label: '负控制 F 真实现·驱动表泄漏守卫：干净文本通过；含 `emo_arousal` 必须抛；真渲染仍七行',
    ok: clean === null && leak === 'ExpressionShapeError' && rendered === null && lineCount === 7,
    detail: `干净文本=${String(clean === null)};含键名=${String(leak)};真渲染不抛=${String(rendered === null)};行数=${String(lineCount)}(应为 7)`,
  });
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.label} — ${squash(item.detail)}`);
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-expr2] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
