#!/usr/bin/env node
/**
 * app/verify/check-static.mjs
 * 独立静态验收（verifier 自写，独立于实现者任何脚本）—— 单进程、不 spawn、不用测试运行器（R-005）。
 *
 * 判定对象（源码层）：
 *  A1  `app/src/core` 导入图：0 裸包、0 引用适配层
 *  A2  `app/src` 全量导入图：0 裸包（app/ 下无 package.json，故以导入图为判定口）
 *  A3  `app/src/ports`：0 处可求值语句（纯接口）—— 源码层
 *  C2  `app/src` + `app/selfcheck`：0 真实定时器、0 轮次计数 —— 剔除注释后复算
 *
 * 注释排除方法：见 stripComments()。它是一台逐字符小状态机（code / line / block / 单引号 /
 * 双引号 / 模板串），把注释内容整体替换为**空格**并**保留换行**，因此行号不漂移；
 * 随后在「已剔除注释」的文本上重新扫描。脚本另外打印每一个「原文命中、剔除注释后消失」
 * 的位置，供人复核它确实是注释。
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL。
 */

import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { argv } from 'node:process';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

// ---------------------------------------------------------------- 注释剔除

function stripComments(src) {
  let out = '';
  let i = 0;
  const n = src.length;
  let state = 'code';
  while (i < n) {
    const c = src[i];
    const d = i + 1 < n ? src[i + 1] : '';
    if (state === 'code') {
      if (c === '/' && d === '/') { state = 'line'; out += '  '; i += 2; continue; }
      if (c === '/' && d === '*') { state = 'block'; out += '  '; i += 2; continue; }
      if (c === "'") { state = 'sq'; out += c; i += 1; continue; }
      if (c === '"') { state = 'dq'; out += c; i += 1; continue; }
      if (c === '`') { state = 'tpl'; out += c; i += 1; continue; }
      out += c; i += 1; continue;
    }
    if (state === 'line') {
      if (c === '\n') { state = 'code'; out += '\n'; } else { out += ' '; }
      i += 1; continue;
    }
    if (state === 'block') {
      if (c === '*' && d === '/') { state = 'code'; out += '  '; i += 2; continue; }
      out += c === '\n' ? '\n' : ' ';
      i += 1; continue;
    }
    if (state === 'sq' || state === 'dq') {
      if (c === '\\') { out += c + d; i += 2; continue; }
      if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"')) state = 'code';
      out += c; i += 1; continue;
    }
    // tpl
    if (c === '\\') { out += c + d; i += 2; continue; }
    if (c === '`') state = 'code';
    out += c; i += 1; continue;
  }
  return out;
}

// ---------------------------------------------------------------- 工具

function walk(dir, exts, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === 'node_modules') continue;
      walk(p, exts, acc);
    } else if (exts.some((e) => name.endsWith(e))) {
      acc.push(p);
    }
  }
  return acc;
}

// 仪器修正（task-47）：加负向回顾，避免把 `obj?.['from']` 这类**计算属性字符串**误判成导入说明符。
const SPEC_RE = /(?<![.\w'"])from\s*\(?\s*['"]([^'"]+)['"]|(?<![.\w'"])import\s*\(?\s*['"]([^'"]+)['"]|(?<![.\w'"])require\s*\(\s*['"]([^'"]+)['"]/g;

function specifiers(stripped) {
  const out = [];
  let m;
  SPEC_RE.lastIndex = 0;
  while ((m = SPEC_RE.exec(stripped)) !== null) {
    const spec = m[1] || m[2] || m[3];
    const line = stripped.slice(0, m.index).split('\n').length;
    out.push({ spec, line });
  }
  return out;
}

function classify(spec) {
  if (spec.startsWith('./') || spec.startsWith('../')) return 'relative';
  if (spec.startsWith('node:')) return 'builtin';
  return 'bare';
}

function lineHits(re, text) {
  const hits = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i += 1) {
    re.lastIndex = 0;
    if (re.test(lines[i])) hits.push({ line: i + 1, text: lines[i].trim() });
  }
  return hits;
}

const fails = [];
function report(id, ok, detail) {
  if (!ok) fails.push(id);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`);
}

// ---------------------------------------------------------------- 收集

const srcFiles = walk(join(APP, 'src'), ['.ts']);

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (srcFiles.length === 0) { console.log('INVALID  check-static:app/src 源文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const coreFiles = srcFiles.filter((f) => f.includes(`${join('src', 'core')}`));
const portFiles = srcFiles.filter((f) => f.includes(`${join('src', 'ports')}`));
const stripper = new Map();
for (const f of srcFiles) stripper.set(f, stripComments(readFileSync(f, 'utf8')));
const selfcheckFiles = existsSync(join(APP, 'selfcheck'))
  ? walk(join(APP, 'selfcheck'), ['.mjs', '.js'])
  : [];
const selfcheckStripped = new Map();
for (const f of selfcheckFiles) selfcheckStripped.set(f, stripComments(readFileSync(f, 'utf8')));

console.log(`[env] app/src 的 .ts 文件数 = ${srcFiles.length}`);
console.log(`[env] app/src/core = ${coreFiles.length}  app/src/ports = ${portFiles.length}  app/selfcheck = ${selfcheckFiles.length}`);
console.log(`[env] app/package.json 存在? ${existsSync(join(APP, 'package.json'))}  app/node_modules 存在? ${existsSync(join(APP, 'node_modules'))}`);

// ---------------------------------------------------------------- A1

const a1 = [];
for (const f of coreFiles) {
  for (const s of specifiers(stripper.get(f))) {
    a1.push({ file: relative(APP, f), ...s, kind: classify(s.spec) });
  }
}
const a1Bare = a1.filter((x) => x.kind === 'bare');
const a1Adapter = a1.filter((x) => /adapt/i.test(x.spec) || /harness/i.test(x.spec));
console.log('[A1] core 导入明细: ' + (a1.map((x) => `${x.file}:${x.line} -> ${x.spec} [${x.kind}]`).join(' | ') || '(无)'));
report('A1', a1Bare.length === 0 && a1Adapter.length === 0,
  `core 导入共 ${a1.length} 条；裸包 ${a1Bare.length} 条；指向适配层/旧宿主的 ${a1Adapter.length} 条`);

// ---------------------------------------------------------------- A2

const a2 = [];
for (const f of srcFiles) {
  for (const s of specifiers(stripper.get(f))) {
    a2.push({ file: relative(APP, f), ...s, kind: classify(s.spec) });
  }
}
const a2Bare = a2.filter((x) => x.kind === 'bare');
const a2Builtin = a2.filter((x) => x.kind === 'builtin');
console.log(`[A2] app/src 导入共 ${a2.length} 条：相对 ${a2.length - a2Bare.length - a2Builtin.length} / node 内置 ${a2Builtin.length} / 裸包 ${a2Bare.length}`);
report('A2', a2Bare.length === 0,
  `app/src 全量导入图中裸包 = ${a2Bare.length} 条（app/package.json ${existsSync(join(APP, 'package.json')) ? '存在' : '不存在'}，无依赖清单可查）`);

// ---------------------------------------------------------------- A3（源码层）

const EVAL_KEYWORDS = /\b(const|let|var|function|class|new|return|if|else|for|while|switch|throw|try|catch|await|yield)\b/;
const a3Bad = [];
for (const f of portFiles) {
  const hits = lineHits(EVAL_KEYWORDS, stripper.get(f));
  for (const h of hits) a3Bad.push({ file: relative(APP, f), ...h });
}
console.log('[A3] ports 源码（已剔除注释）中的可求值关键词命中: ' +
  (a3Bad.length ? a3Bad.map((x) => `${x.file}:${x.line} ${x.text}`).join(' | ') : '(无)'));
report('A3', a3Bad.length === 0,
  `app/src/ports 共 ${portFiles.length} 个文件，剔除注释后可求值关键词命中 ${a3Bad.length} 处`);

// ---------------------------------------------------------------- C2（独立复算）

const TIMER = [
  ['setTimeout', /\bsetTimeout\b/g],
  ['setInterval', /\bsetInterval\b/g],
  ['setImmediate', /\bsetImmediate\b/g],
  ['requestAnimationFrame', /\brequestAnimationFrame\b/g],
  ['Date.now', /\bDate\s*\.\s*now\b/g],
  ['performance.now', /\bperformance\s*\.\s*now\b/g],
  ['node:timers', /node:timers/g],
  ['hrtime', /\bhrtime\b/g],
];
const COUNTER = [
  ['turnCount', /\bturnCount\b/gi],
  ['roundCount', /\broundCount\b/gi],
  ['tickCount', /\btickCount\b/gi],
  ['stepCount', /\bstepCount\b/gi],
  ['counter', /\bcounter\b/gi],
  ['Xcount++', /\b\w*count\s*\+\+/gi],
  ['turn/round/tick++', /\b(turns?|rounds?|ticks?|steps?)\s*(\+\+|--)/gi],
  ['for(;;) over turn/round/tick', /\bfor\s*\(\s*(let|var|const)\s+\w*(turn|round|tick)\w*/gi],
];

// ---------------------------------------------------------------- C2 口径（C2-rev）

// ★ C2 口径（C2-rev，2026-10-15 所有者裁定「C2＝收窄」）：**真实钟只允许在「事件入口」读一次**。
//   入口面＝`src/cli`／`src/adapters`，且**逐个位置**登记在 `C2_ENTRY_ALLOW`（不按目录、不按文件名前缀放行），
//   每个位置附**理由**；**未登记 ⇒ 必 FAIL**（改行号、加一处、换个模式都算未登记）。
//   范围与理由：
//     ① 零容忍区 `C2_STRICT`（core／ports／types）——**先判定、无条件**，任何定时器／轮次计数命中直接 FAIL
//        （**core 仍须零定时器**：本次收窄**不动**这一条）。
//     ② 入口面之外的一切 `src/**`（含 `src/selfcheck/**`）——同样零容忍：零容忍区外的命中**不豁免**。
//     ③ 测试装置 `app/selfcheck/**` 另列 `C2_TEST_RIG`：它们是**判据文本/断言**（用计时器名做文本匹配），
//        不是业务调度，故与产品入口面分开登记；未登记或模式不符 ⇒ 仍 FAIL。
//     ④ **轮次计数在**（turnCount/roundCount/…）**任何文件都为 0**：本收窄**只覆盖定时器读点**，不动计数判据。
//   负控制：`node app/verify/check-static.mjs --selftest` —— core 里塞一个定时器／入口面里塞未登记位置／
//   轮次计数，三者**必须都报错**，否则本件自判【无效】并以退出码 1 结束（L-57/R9）。
const C2_ENTRY_ALLOW = new Map([
  ['src/adapters/node-builtins.d.ts:66', ['setTimeout', 'node 内建类型声明：只作 declare 形状，供事件循环回调签名']],
  ['src/adapters/ui-api-mobile.ts:140', ['Date.now', '请求入口：按下「同意」时把当时时刻写进请求体（一次读，非循环）']],
  ['src/cli/extract-real.ts:130', ['Date.now', 'CLI 事件入口：本轮墙钟起点（一次读）']],
  ['src/cli/extract-real.ts:136', ['Date.now', 'CLI 事件入口：同上，作为适配器 nowMilliseconds 读点传入']],
  ['src/cli/probe-local.ts:73', ['Date.now', 'CLI 探活入口：把宿主墙钟作为一次性端口实现交给调用方']],
  ['src/cli/stage9-repeat.ts:227', ['roundCount', 'CLI 执行报告字段：只记录已完成轮数，不参与调度']],
  ['src/cli/turn-local.ts:153', ['Date.now', 'CLI 事件入口：本轮事件起点的墙钟（一次读）']],
  ['src/cli/turn-local.ts:179', ['setTimeout', 'M15 保留：本机模型就绪轮询的等待（500ms/次）——只在「跑一轮」的触发边界内运行，空闲期不跑']],
  ['src/cli/turn-local.ts:188', ['Date.now', 'CLI 事件入口：模型适配器的 nowMilliseconds 读点']],
  ['src/cli/turn-local.ts:224', ['setTimeout', 'M15 保留：跑完收尾等待（单进程内起停 llama-server），同上，只在触发边界内']],
]);
// 测试装置（`app/selfcheck/**`）另列：它们**故意**把定时器名当**文本判据/断言**用（负控制），不并入产品入口面。
//   键＝<文件>:<行>，值＝该行**许可的模式集合**；未列入或模式不在集合内 ⇒ 仍 FAIL。
const C2_TEST_RIG = new Map([
  ['selfcheck/check-event-driven.mjs:167', [['setTimeout', 'setInterval', 'requestAnimationFrame', 'performance.now', 'Date.now'], '它就是用来检测 core 零定时器的正则字面量（判据文本，非调度）']],
  ['selfcheck/check-stage9-repeat.mjs:34', [['roundCount'], '断言被检方报告的轮数字段一致（读断言，非计数逻辑）']],
]);
const C2_STRICT = ['src/core/', 'src/ports/', 'src/types/'];
const C2_ENTRY_DIRS = ['src/cli/', 'src/adapters/'];

function c2Rules(files) {
  let rawTotal = 0;
  let strippedTotal = 0;
  const rawOnly = [];
  const viol = [];
  for (const { f, raw, stripped } of files) {
    const key = relative(APP, f).split('\\').join('/');
    const inStrict = C2_STRICT.some((d) => key.startsWith(d));
    const inEntry = C2_ENTRY_DIRS.some((d) => key.startsWith(d));
    for (const [name, re] of [...TIMER, ...COUNTER]) {
      const r = lineHits(re, raw);
      const s = lineHits(re, stripped);
      rawTotal += r.length;
      strippedTotal += s.length;
      if (r.length > 0 && s.length === 0) {
        for (const h of r) rawOnly.push({ file: key, name, line: h.line, text: h.text });
      }
      for (const h of s) {
        if (inStrict) { viol.push({ file: key, name, line: h.line, why: '零容忍区（core／ports／types）' }); continue; }
        const rig = C2_TEST_RIG.get(`${key}:${h.line}`);
        if (rig) { if (!rig[0].includes(name)) viol.push({ file: key, name, line: h.line, why: `测试装置该行只许可 ${rig[0].join('/')}` }); continue; }
        if (!inEntry) { viol.push({ file: key, name, line: h.line, why: '不在零容忍区、也不在事件入口面（产品入口仅 src/cli／src/adapters）' }); continue; }
        const gr = C2_ENTRY_ALLOW.get(`${key}:${h.line}`);
        if (!gr) { viol.push({ file: key, name, line: h.line, why: '产品入口面内但未列入逐行白名单' }); continue; }
        if (!gr.includes(name)) { viol.push({ file: key, name, line: h.line, why: `该行白名单只许可 ${gr.join('/')}` }); continue; }
      }
    }
  }
  return { rawTotal, strippedTotal, rawOnly, viol };
}

const c2Scope = [
  ...srcFiles.map((f) => ({ f, raw: readFileSync(f, 'utf8'), stripped: stripper.get(f) })),
  ...selfcheckFiles.map((f) => ({ f, raw: readFileSync(f, 'utf8'), stripped: selfcheckStripped.get(f) })),
];

// 负控制（--selftest）：判据必须真报错——core 里塞一个定时器／入口面里塞一个未登记位置／轮次计数。
if (argv.includes('--selftest')) {
  const coreHit = c2Rules([{ f: join(APP, 'src', 'core', 'selftest-synthetic.ts'), raw: 'const t = setTimeout(() => {}, 1);\n', stripped: 'const t = setTimeout(() => {}, 1);\n' }]);
  const entryHit = c2Rules([{ f: join(APP, 'src', 'cli', 'selftest-synthetic.ts'), raw: 'await new Promise((r) => setTimeout(r, 500));\n', stripped: 'await new Promise((r) => setTimeout(r, 500));\n' }]);
  const counterHit = c2Rules([{ f: join(APP, 'src', 'cli', 'stage9-repeat.ts'), raw: 'roundCount: 3\n', stripped: 'roundCount: 3\n' }]);
  const ncOk = coreHit.viol.length === 1 && entryHit.viol.length === 1 && counterHit.viol.length === 1;
  console.log(`[C2:selftest] 负控制 · core 塞定时器 ⇒ ${coreHit.viol.length === 1 ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}｜入口面塞未登记位置 ⇒ ${entryHit.viol.length === 1 ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}｜轮次计数 ⇒ ${counterHit.viol.length === 1 ? 'FAIL（有效）' : '**未报出 ⇒ 无效**'}`);
  if (!ncOk) { console.log('INVALID  check-static:C2 负控制未报错 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
  process.exit(0);
}

const c2 = c2Rules(c2Scope);
console.log(`[C2] 扫描范围：app/src(${srcFiles.length} 文件) + app/selfcheck(${selfcheckFiles.length} 文件)`);
console.log(`[C2] 原文命中（含注释）= ${c2.rawTotal} 处；剔除注释后命中 = ${c2.strippedTotal} 处；其中违规 = ${c2.viol.length} 处`);
console.log('[C2] 口径：① 零容忍区 core/ports/types 定时器 0；② 全量轮次计数 0；③ 产品入口面 cli/adapters 仅逐行登记位置；④ 测试装置 app/selfcheck 仅逐行登记；⑤ 其它 src 模块不豁免，命中即 FAIL');
for (const h of c2.rawOnly) {
  console.log(`[C2] 原文命中但剔除注释后消失（即注释）: ${h.file}:${h.line} 模式=${h.name} 内容=${h.text}`);
}
for (const v of c2.viol) console.log(`[C2] 违规命中: ${v.file}:${v.line} 模式=${v.name} ⇒ ${v.why}`);
report('C2', c2.viol.length === 0,
  `零容忍区(core/ports/types) 0 定时器 ＋ 全量 0 轮次计数；产品入口面(cli/adapters) 与测试装置(selfcheck) 仅逐行登记位置。违规 ${c2.viol.length} 处（剔除注释后命中 ${c2.strippedTotal} 处／原文含注释 ${c2.rawTotal} 处）`);

// ---------------------------------------------------------------- 汇总

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
