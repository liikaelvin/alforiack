#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-expr.mjs —— **未见211·表达 三条结构实现**的机检（单进程、零 spawn、只读）
 *
 * 依据：`app/reports/spec-expression-derivation.md` §2（全局约束）
 *      ＋ `app/reports/qa-expr-framework-rounds.md` §2.1（现行清单 F1／F2／F6）／§3（「可用且现行」表）。
 * 只取「**可用且现行**」项，**只用现行框架**（不引 §3 草案＝团队构造、不引**待裁**的 §2 第 3 条）。
 *
 * ## 三条（每条：原样句 · 位点 → 可检面）
 * - **EX-1｜形状**：`施工决策.md` **L701–706**「**`表达六维` 不是六个数**」＝
 *   「**五个连续量 + 一个「句长」区间 + 一个「称呼」三路选择器**」 ⇒ 分组表**六行**、
 *   计数 **5 标量／1 区间／1 选择器**；类型层**同时**声明三种数（`ScalarDimension`／
 *   `SentenceLengthInterval`／`AddressFormChoice`）。
 * - **EX-2｜不是有序档位**：`术语表.md` **L273**「**`exp_address_form` 不是有序档位。**」＋
 *   `定义层.md` **L646**「**不是一个从远到近的标量,而是一个三路选择器。**」 ⇒ 选项**恰三名**、
 *   渲染结果**落在三名之内**、且**不出现数值/序数**形态。
 * - **EX-3｜渲染出口**：`theory-ledger.md` **L531–539**（L-15 键名与顺序）＋ **L617–618**（L-19
 *   「不携带任何定性解释或「高/低」标签」）⇒ 输出**恰 1 行块名 ＋ 6 维行**、每行＝`编号 键名＝值`、
 *   行内**无「高/低」**；且本模块**不新增写入口**。
 *
 * ## 负控制（**弄坏实现**，要求同一条判据转 FAIL；不为变绿放宽）
 * A 把第 2 维 kind 改成 `interval` ⇒ EX-1 FAIL；B 把选项表改成序数 `['1','2','3']` ⇒ EX-2 FAIL；
 * C 往模块里插一条 `export function writeExpression` ⇒ EX-3 FAIL。
 *
 * 判据只扫**自己要的文件面**（`FILE_FACES`），负控制复用**同一函数**（只是喂坏文本）。
 * 退出码：0 全过 · 1 有断言失败／负控制未报错 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** 本单写域内的两件（判据只扫自己要的面）。 */
const CORE = 'src/core/expression.ts';
/** `fix-lines`（400 行红线）：形状表/基线表按职责分去了同目录的 `expression-dimensions.ts`
 *  ⇒ 判据的**文本面**＝两件合读（**同一段实现文本**；判据本身不变）。 */
const CORE_DIMENSIONS = 'src/core/expression-dimensions.ts';
const TYPES = 'src/types/expression.ts';
const FILE_FACES = [CORE, CORE_DIMENSIONS, TYPES];

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const squash = (s) => String(s).replace(/\s+/gu, ' ').trim().slice(0, 300);
/** 逐个匹配取第一捕获组（不反解源码里的正则字面量，避免二次转义坑）。 */
const first = (text, re) => {
  const m = re.exec(text);
  return m === null ? null : m[1];
};

/** 分组表行：`['标量', '动作密度'],` 形态。 */
const GROUP_ROW_RE = /\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/gu;
const lines=(t)=>t.split('\n');
/** 从**模块文本**现算六行 `[分组, 键名]`（与实现同口径：kind → 分组名）。 */
const KIND_TO_GROUP = { interval: '区间', scalar: '标量', selector: '选择器' };
const rowsOf = (core) => {
  const decl = /export const DIMENSION_GROUPS[^\n]*\n([^\n]*)\n/u.exec(core);
  const dimNames = [...core.matchAll(/\{\s*index:\s*(\d+),\s*name:\s*'([^']+)',\s*kind:\s*'([^']+)'/gu)]
    .map((m) => [m[3], m[2], m[1]]);
  const derivesFromDimensions = /DIMENSION_GROUPS[\s\S]{0,200}?EXPRESSION_DIMENSIONS\.map/u.test(core);
  return {
    kindToGroup: KIND_TO_GROUP,
    dimensionRows: dimNames, // [kind, name, index]
    derivesFromDimensions,
    hasDecl: decl !== null,
  };
};

/** ── 判据表：每条对（core, types）两份文本求值 ⇒ 负控制复用同一判据 ── */
const RULES = [
  ['EX-1', '①形状：六维在代码口径＝4 标量＋1 区间＋1 选择器（＝3 类数）；资产口径＝5 连续量＋1 选择器',
    (core, types) => {
      const { dimensionRows, derivesFromDimensions } = rowsOf(core);
      const groups = { 标量: 0, 区间: 0, 选择器: 0 };
      let unknown = 0;
      for (const row of dimensionRows) {
        const group = KIND_TO_GROUP[row[0]];
        if (group === undefined) unknown += 1;
        else groups[group] += 1;
      }
      const shapeOk = dimensionRows.length === 6 && groups.标量 === 4 && groups.区间 === 1 && groups.选择器 === 1 && unknown === 0;
      const rows = dimensionRows.map(([kind, name, index]) => `${index}:${name}:${KIND_TO_GROUP[kind] ?? '?'}`).join(' ');
      // 「连续量」＝非选择器维（资产口径,`施工决策.md` L703）。区间维在资产里**另计**,在 kind 口径里**不叫标量**。
      const continuous = dimensionRows.filter(([kind]) => kind !== 'selector').length;
      const typesOk = /export type ScalarDimension = number/u.test(types) &&
        /export interface SentenceLengthInterval/u.test(types) &&
        /export type AddressFormChoice =/u.test(types);
      const runnerUp = /export const EXPRESSION_DIMENSION_COUNT = EXPRESSION_DIMENSIONS.length/u.test(core);
      const ok = shapeOk && derivesFromDimensions && typesOk && runnerUp;
      return [ok, `维数=${String(dimensionRows.length)}[${rows}];kind 口径计数=${JSON.stringify(groups)};连续量(非选择器)=${String(continuous)};未识形状=${String(unknown)};分组表自维度表现算=${String(derivesFromDimensions)};类型层三种数=${String(typesOk)};计数钉在表长上=${String(runnerUp)}`];
    }],
  ['EX-2', '②称呼＝三路选择器、**不是有序档位**（术语表 L273／定义层 L646）',
    (core) => {
      const list = first(core, /export const ADDRESS_FORM_CHOICES[^=]*=\s*\[([^\]]*)\]/u);
      if (list === null) return [false, '读不到 ADDRESS_FORM_CHOICES（判据前置不满足）'];
      const options = [...list.matchAll(/'([^']*)'/gu)].map((m) => m[1]);
      const three = options.length === 3 && new Set(options).size === 3;
      const named = options.every((o) => !/^\d+$/u.test(o));
      const kindSelector = /name: '称呼', kind: 'selector'/u.test(core);
      const guard = /退化成有序档位/u.test(core);
      const ok = three && named && kindSelector && guard;
      return [ok, `选项=[${options.join(',')}];恰三名且互异=${String(three)};无数值形态=${String(named)};第6维kind=selector:${String(kindSelector)};反例守卫在场=${String(guard)}`];
    }],
  ['EX-3', '③渲染出口：恰 1 块名＋6 维行、行＝`编号 键名＝值`、无「高/低」；本模块不新增写入口',
    (core) => {
      const writeEntries = [...core.matchAll(/^export (?:async )?function\s+(\w*(?:write|save|commit|update|set|put|append|create|delete|remove)\w*)/gmu)].map((m) => m[1]);
      const form = /const lines = EXPRESSION_DIMENSIONS\.map\(/u.test(core) && /\$\{dimension\.index\} \$\{dimension\.name\}=\$\{dimension\.render\(profile\)\}/u.test(core);
      const oneBlock = /return \[EXPRESSION_BLOCK_LABEL, \.\.\.lines\]\.join\('\\n'\)/u.test(core);
      const noLabels = !/dimension\.render\(profile\)\}.*(?:高|低)/u.test(core) && /validateRenderedForm/u.test(core);
      const ok = writeEntries.length === 0 && form && oneBlock && noLabels;
      return [ok, `写入口=${writeEntries.length}${writeEntries.length > 0 ? `(${writeEntries.join(',')})` : ''};行模板=${String(form)};单块名拼装=${String(oneBlock)};定性词守卫在场=${String(noLabels)}`];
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
  console.error(`[check-miss-expr] 前置不满足：读不到 ${FILE_FACES.join(' ／ ')} — ${String(error?.message ?? error)}`);
  process.exit(2);
}

const official = runAll(base[CORE], base[TYPES]);

/** 负控制：弄坏实现（只改文本）⇒ 对应判据必须 FAIL。 */
const breaks = {
  'A 第 2 维 kind 改 interval ⇒ EX-1':
    { core: base[CORE].replace("{ index: 2, name: '动作密度', kind: 'scalar'", "{ index: 2, name: '动作密度', kind: 'interval'"), types: base[TYPES], id: 'EX-1' },
  'B 选项表改序数 1/2/3 ⇒ EX-2':
    { core: base[CORE].replace(/export const ADDRESS_FORM_CHOICES[^\]]*\]/u, "export const ADDRESS_FORM_CHOICES = ['1', '2', '3']"), types: base[TYPES], id: 'EX-2' },
  'C 插入写入口 writeExpression ⇒ EX-3':
    { core: `${base[CORE]}\nexport function writeExpression(): void {}\n`, types: base[TYPES], id: 'EX-3' },
};

const results = [];
for (const item of official) results.push({ label: item.id, ok: item.ok, detail: `${item.name} — ${item.detail}` });
for (const [label, spec] of Object.entries(breaks)) {
  const hit = runAll(spec.core, spec.types).find((item) => item.id === spec.id);
  const changed = spec.core !== base[CORE];
  results.push({
    label: `负控制 ${label}`,
    ok: changed && hit !== undefined && hit.ok === false,
    detail: `坏文本已改动=${String(changed)};该判据=${hit === undefined ? '(缺)' : hit.ok ? '仍 PASS(负控制无效)' : 'FAIL(有效)'}`,
  });
}

/** ── 负控制 D／E：**跑真实现的真函数**（不是扫文本）——`renderExpression` 每次都过形状校验 ── */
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
{
  const profile = {
    sentenceLength: { min: 0, max: 0 },
    actionDensity: 0,
    metaphorTemperature: 0,
    selfDisclosure: 0,
    initiative: 0,
    addressForm: '默认',
  };
  const good = dist === null ? null : thrower(() => dist.renderExpression(profile));
  const brokenShape = dist === null ? null
    : thrower(() => dist.validateDimensionGroups([...dist.EXPRESSION_DIMENSIONS].slice(0, 5)));
  const brokenOrder = dist === null ? null
    : thrower(() => dist.validateDimensionGroups([...dist.EXPRESSION_DIMENSIONS].reverse()));
  const shape = dist === null ? null : thrower(() => dist.validateDimensionGroups(dist.EXPRESSION_DIMENSIONS));
  const selector = dist === null ? null : thrower(() => dist.validateAddressSelector());
  const renderedForm = dist === null ? null : thrower(() => dist.validateRenderedForm(profile));
  const lines = dist === null ? 0 : dist.renderExpression(profile).split('\n').length;
  const groups = dist === null ? '' : JSON.stringify(dist.DIMENSION_GROUPS);
  results.push({
    label: 'D 真实现·形状校验：正常不抛、缺一维/乱序必抛（renderExpression 每次过检）',
    ok: dist === null ? false : good === null && shape === null && brokenShape === 'ExpressionShapeError' && brokenOrder === 'ExpressionShapeError' && lines === 7,
    detail: dist === null ? distNote
      : `渲染不抛=${String(good === null)};现表通过=${String(shape === null)};缺一维=${String(brokenShape)};乱序=${String(brokenOrder)};输出行数=${String(lines)}(应为 7);分组表=${groups}`,
  });
  results.push({
    label: 'E 真实现·选择器与出口校验：正常不抛（三选项名／无定性词）',
    ok: dist === null ? false : selector === null && renderedForm === null && groups.includes('"选择器","称呼"'),
    detail: dist === null ? distNote : `选择器校验=${String(selector === null)};出口校验=${String(renderedForm === null)};分组表含[,]称呼=${String(groups.includes('"选择器","称呼"'))}`,
  });
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.label} — ${squash(item.detail)}`);
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-expr] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
