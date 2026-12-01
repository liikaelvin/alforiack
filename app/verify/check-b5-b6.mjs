#!/usr/bin/env node
/**
 * app/verify/check-b5-b6.mjs
 * verifier 自写的**结构性**交叉检查（单进程、不 spawn、不用测试运行器；R-005）。
 *
 * B5：三种时基是同一条轴上的刻度，换算**只能**经时间戳相减。
 *     机械判定口：
 *       (1) `TimeBaseKind` 只出现在「类型声明」与「刻度承载字段」位置，不出现在任何算式里；
 *       (2) 全 `app/src` 不存在「步数/轮数/tick 数 × 常数 ⇒ 秒」这类第二换算入口；
 *       (3) 唯一把两个刻度换成 Δt 的函数是 `elapsedBetweenMarks`，其实现只调用 `DeltaT.between`。
 * B6：相位不是时基。机械判定口：`core/phase.ts`（剔除注释后）不出现 `TimeBaseKind` /
 *      `IntervalRule` / `DeltaT` / `seconds`，即相位不参与任何时基或"多久一次"的换算。
 *
 * 退出码：0 = 全部 PASS；1 = 有 FAIL。
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve, relative } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '..');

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
    if (state === 'line') { if (c === '\n') { state = 'code'; out += '\n'; } else out += ' '; i += 1; continue; }
    if (state === 'block') { if (c === '*' && d === '/') { state = 'code'; out += '  '; i += 2; continue; } out += c === '\n' ? '\n' : ' '; i += 1; continue; }
    if (state === 'sq' || state === 'dq') { if (c === '\\') { out += c + d; i += 2; continue; } if ((state === 'sq' && c === "'") || (state === 'dq' && c === '"')) state = 'code'; out += c; i += 1; continue; }
    if (c === '\\') { out += c + d; i += 2; continue; }
    if (c === '`') state = 'code';
    out += c; i += 1; continue;
  }
  return out;
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (name !== 'node_modules') walk(p, acc); }
    else if (name.endsWith('.ts')) acc.push(p);
  }
  return acc;
}

const files = walk(join(APP, 'src'));

// L-57/R9 护栏：解析／扫描出 0 条 ⇒ 该轮判定为【无效】（空集合会让所有「每一条」式断言真空通过）
if (files.length === 0) { console.log('INVALID  check-b5-b6:app/src 源文件 — 解析/扫描出 0 条 ⇒ 该轮判定为【无效】(L-57/R9)'); process.exit(1); }
const S = new Map(files.map((f) => [f, stripComments(readFileSync(f, 'utf8'))]));

const fails = [];
const report = (id, ok, detail) => { if (!ok) fails.push(id); console.log(`${ok ? 'PASS' : 'FAIL'}  ${id}  —  ${detail}`); };

// ---- B5(1)：TimeBaseKind 的出现位置 ----
const tbLines = [];
for (const f of files) {
  S.get(f).split('\n').forEach((line, idx) => {
    if (/\bTimeBaseKind\b/.test(line)) tbLines.push(`${relative(APP, f)}:${idx + 1}  ${line.trim()}`);
  });
}
console.log('[B5] TimeBaseKind 出现位置：');
for (const l of tbLines) console.log('      ' + l);
const tbIllegal = tbLines.filter((l) => /[*+/\-]\s*\d|\d\s*[*+]/.test(l));

// ---- B5(2)：不存在「步/轮/tick 数 × 常数 ⇒ 秒」的第二换算入口 ----
const SECOND_ENTRY = [
  ['stepCount * const', /(steps?|rounds?|ticks?)\s*\w*\s*\*\s*\d/gi],
  ['SECONDS * count', /SECONDS?\w*\s*\*\s*\w*(steps?|rounds?|ticks?|count)/gi],
  ['stepsPerSecond/turnsToSeconds 之类', /\w*(steps?ToSeconds|turns?ToSeconds|ticks?ToSeconds|secondsPer|perSecond)\w*/gi],
];
const secondHits = [];
for (const f of files) {
  for (const [name, re] of SECOND_ENTRY) {
    S.get(f).split('\n').forEach((line, idx) => {
      re.lastIndex = 0;
      if (re.test(line)) secondHits.push(`${relative(APP, f)}:${idx + 1} [${name}] ${line.trim()}`);
    });
  }
}
console.log('[B5] 第二换算入口候选命中：' + (secondHits.length ? '\n      ' + secondHits.join('\n      ') : '(无)'));

// ---- B5(3)：唯一换算函数 elapsedBetweenMarks 的实现只走 DeltaT.between ----
const coreTime = [...S.entries()].find(([f]) => f.endsWith(join('core', 'time.ts')));
const body = coreTime[1].match(/function elapsedBetweenMarks[\s\S]*?\n\}/);
const onlyBetween = Boolean(body) && /DeltaT\.between\(/.test(body[0]) && !/epochSeconds\s*[-+*/]/.test(body[0].replace(/from\.at[\s\S]*?to\.at/, ''));
console.log('[B5] elapsedBetweenMarks 函数体：' + (body ? body[0].replace(/\s+/g, ' ').trim() : '(未找到)'));

report('B5', tbIllegal.length === 0 && secondHits.length === 0 && onlyBetween,
  `TimeBaseKind 命中 ${tbLines.length} 处、其中出现在算式里的 ${tbIllegal.length} 处；第二换算入口 ${secondHits.length} 处；唯一换算函数只走 DeltaT.between = ${onlyBetween}`);

// ---- B6：相位不参与时基 ----
const phaseFile = [...S.entries()].find(([f]) => f.endsWith(join('core', 'phase.ts')));
const forbidden = ['TimeBaseKind', 'IntervalRule', 'DeltaT', 'seconds'];
const b6Bad = [];
for (const tok of forbidden) {
  const re = new RegExp(`\\b${tok}\\b`);
  phaseFile[1].split('\n').forEach((line, idx) => {
    if (re.test(line)) b6Bad.push(`${relative(APP, phaseFile[0])}:${idx + 1} 含 ${tok}`);
  });
}
console.log('[B6] core/phase.ts 中的时基/Δt 词元命中：' + (b6Bad.length ? '\n      ' + b6Bad.join('\n      ') : '(无)'));
report('B6', b6Bad.length === 0,
  `core/phase.ts 剔除注释后 ${forbidden.join(' / ')} 命中 ${b6Bad.length} 处`);

console.log(`[summary] FAIL 项 = ${fails.length === 0 ? '无' : fails.join(',')}`);
process.exitCode = fails.length === 0 ? 0 : 1;
