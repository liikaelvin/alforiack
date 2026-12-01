#!/usr/bin/env node
/**
 * app/selfcheck/check-miss-expr3.mjs —— **未见211·表达（第三组）三条**的机检（单进程、零 spawn、只读）
 *
 * 依据：`app/reports/spec-expression-derivation.md` §2（全局约束）＋
 *      `app/reports/qa-expr-framework-rounds.md`（「可用且现行」口径：§2 约束 4／5 可用；§3 草案＝团队构造，不引）。
 * **不引**待裁的 §2 第 3 条（下压优先，C1）。
 *
 * ## 三条（每条：原样句 · 位点 → 可检面）
 * - **EX-7｜熔断期间六维＝基线**：`理论总纲.md` **L585**「| **表达六维** | 由情绪 + 感情调制 | **等于基线值** |」／
 *   **L631**「> **熔断期间,注入的表达六维必须等于基线值。**」／**L632**「> 允许噪声,不允许状态调制。」
 *   ＋ `刺激与接口.md` **L904**「**写者是表达层自己,不是安全层。**」
 *   ⇒ 熔断真 ⇒ 渲染结果**逐字等于**基线渲染结果；熔断假 ⇒ 等于当前断面；写值方式＝`覆盖`；执行者＝表达层自己。
 * - **EX-8｜读表＝六类上游**：`刺激与接口.md` **L868**「| **熔断标志**(缓存) | 缓存(她这一侧) | **`safe_breaker` 为真时,六维覆盖为基线** |」
 *   ＋ 读表 L859–L866（情绪十维／感情六维／派生量／评价／实际底色）；**L879**「> **它不再读任何"模式"。**」
 *   ⇒ 读表**恰六类**、无重名、不含数字与上游量键名、三类在名、**不出现「模式」**。
 * - **EX-9｜调制 ≠ 覆盖（外界只调制、不写值）**：`刺激与接口.md` **L166**「| 日记的**新增** | 表达维度(**只能调制**) |」／
 *   **L177**「**调制改倾向,覆盖写值**,两者不是一回事。」⇒ 两个模式名各有其义、**两态不同形**、且覆盖者只有一处。
 *
 * ## 负控制（**弄坏实现**，要求同一条判据转 FAIL；不为变绿放宽）
 * A 熔断写值方式 `'覆盖'` 改 `'调制'` ⇒ EX-7 FAIL；B 读表删掉「熔断标志」⇒ EX-8 FAIL；
 * C 模式含义 `'覆盖', '写值'` 改 `'覆盖', '改倾向'` ⇒ EX-9 FAIL。
 * D–F 另跑 **dist 里的真函数**（喂坏表／坏断面必须抛 `ExpressionShapeError`）。
 *
 * 判据只扫**自己要的文件面**（`CORE`／`TYPES`），负控制复用**同一函数**（只是喂坏文本）。
 * 退出码：0 全过 · 1 有断言失败／负控制未报错 · 2 前置不满足。
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CORE = 'src/core/expression.ts';
const TYPES = 'src/types/expression.ts';

const read = (path) => readFileSync(join(ROOT, path), 'utf8');
const squash = (s) => String(s).replace(/\s+/gu, ' ').trim().slice(0, 320);
const regionOf = (core, marker) => {
  const start = core.indexOf(marker);
  if (start === -1) return '';
  const end = core.indexOf('\n];', start);
  return end === -1 ? '' : core.slice(start, end);
};

/** 熔断覆盖（未见·表达 ⑦）的文本面。 */
const fuseFace = (core) => {
  const behavior = /export const EXPRESSION_FUSE_BEHAVIOR = '([^']*)'/u.exec(core);
  const mode = /export const EXPRESSION_FUSE_WRITE_MODE[^=]*=\s*'([^']*)'/u.exec(core);
  const writer = /export const EXPRESSION_FUSE_WRITER = '([^']*)'/u.exec(core);
  const fn = /export function validateFuseOverride\(([\s\S]{0,400}?)\): true \{([\s\S]*?)\n\}/u.exec(core);
  const body = fn === null ? '' : fn[2];
  return {
    behavior: behavior === null ? null : behavior[1],
    mode: mode === null ? null : mode[1],
    writer: writer === null ? null : writer[1],
    fn: fn !== null,
    params: fn === null ? null : fn[1].replace(/\s+/gu, ' ').trim(),
    refsBaseline: /renderExpression\(fuseActive \? baseline : profile\)/u.test(body),
    refsProfile: /renderExpression\(fuseActive \? profile : baseline\)/u.test(body),
    distinguishable: /want === have/u.test(body),
  };
};

/** 读表（未见·表达 ⑧）的文本面。 */
const readFace = (core) => {
  const region = regionOf(core, 'export const EXPRESSION_UPSTREAM_INPUTS');
  const rows = [...region.matchAll(/'([^']+)'/gu)].map((m) => m[1]);
  return { rows, validator: /export function auditUpstreamReadFace/u.test(core) };
};

/** 调制/覆盖（未见·表达 ⑨）的文本面。 */
const modeFace = (core, types) => {
  const region = regionOf(core, 'export const EXPRESSION_WRITE_MODE_MEANINGS');
  const rows = [...region.matchAll(/\['([^']+)', '([^']+)'\]/gu)].map((m) => [m[1], m[2]]);
  const fuseWriter = /export const EXPRESSION_FUSE_WRITER = '([^']*)'/u.exec(core);
  return {
    rows,
    validator: /export function validateModulationIsNotOverride/u.test(core),
    typed: /export type ExpressionWriteMode = '调制' \| '覆盖'/u.test(types),
    fuseWriter: fuseWriter === null ? null : fuseWriter[1],
  };
};

const RULES = [
  ['EX-7', '⑦熔断覆盖：行为＝等于基线·写值方式＝覆盖·执行者＝表达层自己·两态可分辨',
    (core) => {
      const face = fuseFace(core);
      const ok = face.fn && face.behavior === '等于基线' && face.mode === '覆盖' && face.writer === '表达层自己'
        && face.refsBaseline && face.refsProfile && face.distinguishable;
      return [ok, `行为=${String(face.behavior)};写值方式=${String(face.mode)};执行者=${String(face.writer)};判据函数在场=${String(face.fn)};形参=${String(face.params)};熔断取基线=${String(face.refsBaseline)};非熔断取断面=${String(face.refsProfile)};可分辨断言=${String(face.distinguishable)}`];
    }],
  ['EX-8', '⑧读表六类：恰六类·无重名·不含数字与驱动键名·三类在名·不读「模式」',
    (core) => {
      const face = readFace(core);
      const rows = face.rows;
      const six = rows.length === 6;
      const uniq = new Set(rows).size === rows.length;
      const noDigits = rows.every((row) => row.trim() !== '' && !/\d/u.test(row));
      const noDriver = rows.every((row) => !/(?:emo|aff|appr)_[a-z_]+/u.test(row));
      const required = ['评价', '实际底色', '熔断标志'].every((need) => rows.some((row) => row.includes(need)));
      const noMode = !rows.some((row) => row.includes('模式'));
      const ok = six && uniq && noDigits && noDriver && required && noMode && face.validator;
      return [ok, `行数=${String(rows.length)}[${rows.join(' / ')}];无重名=${String(uniq)};无数字=${String(noDigits)};无驱动键名=${String(noDriver)};三类在名=${String(required)};不读模式=${String(noMode)};校验函数在场=${String(face.validator)}`];
    }],
  ['EX-9', '⑨调制≠覆盖：两个模式名各一义·两态不同形·覆盖者只有表达层自己·类型层两值',
    (core, types) => {
      const face = modeFace(core, types);
      const byName = new Map(face.rows);
      const twoNames = byName.has('调制') && byName.has('覆盖');
      const meanings = face.rows.map(([, meaning]) => meaning);
      const distinct = byName.get('调制') === '改倾向' && byName.get('覆盖') === '写值' && new Set(meanings).size === 2;
      const ok = twoNames && distinct && face.validator && face.typed && face.fuseWriter === '表达层自己';
      return [ok, `模式行=${JSON.stringify(face.rows)};两名在场=${String(twoNames)};含义各一=${String(distinct)};校验函数在场=${String(face.validator)};类型层两值=${String(face.typed)};覆盖者=${String(face.fuseWriter)}`];
    }],
];

const runAll = (core, types) => RULES.map(([id, name, fn]) => {
  const [ok, detail] = fn(core, types);
  return { id, name, ok: Boolean(ok), detail };
});

let base;
try {
  base = { [CORE]: read(CORE), [TYPES]: read(TYPES) };
} catch (error) {
  console.error(`[check-miss-expr3] 前置不满足：读不到 ${CORE} ／ ${TYPES} — ${String(error?.message ?? error)}`);
  process.exit(2);
}

const results = [];
for (const item of runAll(base[CORE], base[TYPES])) {
  results.push({ label: item.id, ok: item.ok, detail: `${item.name} — ${item.detail}` });
}

/** 负控制 A/B/C：只改文本 ⇒ 对应判据必须 FAIL。 */
const breaks = {
  "A 熔断写值方式 '覆盖' 改 '调制' ⇒ EX-7": {
    text: base[CORE].replace("EXPRESSION_FUSE_WRITE_MODE: ExpressionWriteMode = '覆盖'", "EXPRESSION_FUSE_WRITE_MODE: ExpressionWriteMode = '调制'"),
    id: 'EX-7',
  },
  'B 读表删掉「熔断标志」⇒ EX-8': {
    text: base[CORE].replace("  '熔断标志',\n", ''),
    id: 'EX-8',
  },
  "C 模式含义 '覆盖','写值' 改 '覆盖','改倾向' ⇒ EX-9": {
    text: base[CORE].replace("['覆盖', '写值'],", "['覆盖', '改倾向'],"),
    id: 'EX-9',
  },
};
for (const [label, spec] of Object.entries(breaks)) {
  const hit = runAll(spec.text, base[TYPES]).find((item) => item.id === spec.id);
  results.push({
    label: `负控制 ${label}`,
    ok: spec.text !== base[CORE] && hit !== undefined && hit.ok === false,
    detail: `坏文本已改动=${String(spec.text !== base[CORE])};该判据=${hit === undefined ? '(缺)' : hit.ok ? '仍 PASS(负控制无效)' : 'FAIL(有效)'}`,
  });
}

/** ── 负控制 D–F：**跑 dist 里的真实现**（不是扫文本） ── */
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
console.log(`[check-miss-expr3] ${distNote}`);

const P = (fill) => ({
  sentenceLength: { min: fill, max: fill + 1 },
  actionDensity: fill,
  metaphorTemperature: fill,
  selfDisclosure: fill,
  initiative: fill,
  addressForm: '默认',
});

if (dist === null) {
  results.push({ label: '负控制 D 真实现·熔断覆盖', ok: false, detail: distNote });
  results.push({ label: '负控制 E 真实现·读表', ok: false, detail: distNote });
  results.push({ label: '负控制 F 真实现·调制≠覆盖', ok: false, detail: distNote });
} else {
  const profile = P(0.25);
  const baseline = P(0.75);
  const fuseOn = thrower(() => dist.validateFuseOverride(true, profile, baseline));
  const fuseOff = thrower(() => dist.validateFuseOverride(false, profile, baseline));
  const sameState = thrower(() => dist.validateFuseOverride(true, profile, profile));
  results.push({
    label: '负控制 D 真实现·熔断覆盖：两态不同形通过；熔断与基线同形必须抛',
    ok: fuseOn === null && fuseOff === null && sameState === 'ExpressionShapeError',
    detail: `熔断真=${String(fuseOn)};熔断假=${String(fuseOff)};基线≡断面=${String(sameState)};熔断渲染=${JSON.stringify(dist.renderExpression(baseline).split('\n')[1])}`,
  });

  const rows = [...dist.EXPRESSION_UPSTREAM_INPUTS];
  const okRead = thrower(() => dist.auditUpstreamReadFace());
  const shortRead = thrower(() => dist.auditUpstreamReadFace(rows.slice(0, 5)));
  const modeRow = thrower(() => dist.auditUpstreamReadFace([...rows, '模式（双形态）']));
  results.push({
    label: '负控制 E 真实现·读表：现表通过；缺一类／含「模式」必须抛',
    ok: okRead === null && shortRead === 'ExpressionShapeError' && modeRow === 'ExpressionShapeError',
    detail: `现表=${String(okRead === null)};缺一类=${String(shortRead)};含模式=${String(modeRow)};表=${JSON.stringify(rows)}`,
  });

  const okModes = thrower(() => dist.validateModulationIsNotOverride(profile, baseline));
  const sameProfile = thrower(() => dist.validateModulationIsNotOverride(profile, profile));
  results.push({
    label: '负控制 F 真实现·调制≠覆盖：两态不同形通过；两态同形必须抛',
    ok: okModes === null && sameProfile === 'ExpressionShapeError',
    detail: `两态不同形=${String(okModes)};两态同形=${String(sameProfile)};两渲染行数=${String(dist.renderExpression(profile).split('\n').length)}／${String(dist.renderExpression(baseline).split('\n').length)}`,
  });
}

for (const item of results) console.log(`${item.ok ? 'PASS' : 'FAIL'} ${item.label} — ${squash(item.detail)}`);
const failed = results.filter((item) => !item.ok).length;
console.log(`[check-miss-expr3] ${String(results.length - failed)}/${String(results.length)} passed`);
process.exit(failed === 0 ? 0 : 1);
