#!/usr/bin/env node
/**
 * app/selfcheck/check-scheduler-boundary.mjs —— **两个调度器的边界机检**（本单 S4）
 *
 * 文档：`team/spec-scheduler-boundary.md`。本件只读源码（不启动服务、不调模型、不写产品态）。
 *
 * ## 判据
 * 1. **作业 id 集合不相交**：
 *    - `core/scheduler.ts` 的 `JOB_IDS`（四件作业）；
 *    - `core/charter/memory-*.ts` 的 `*_STEP_IDS`（各章程步骤表）。
 *    两边**扫不到** ⇒ 真红并点名文件（不真空通过）；交集非空 ⇒ 点名全部同名作业。
 * 2. **`MEMORY_RUNTIME` 两条分支同一进程互斥**（静态核）：
 *    - `cli/serve.ts` 里 `createCharterRuntime` 构造点**恰 1 处**，位于
 *      `memoryRuntimeGate.mode === 'charter'` 的三元真分支，另一分支为 `null`；
 *    - `adapters/ui-api-wired.ts` 里不得有第二处构造。
 * 3. **负控制（仪器内部复用同一判据）**：造「两边同名作业」「双构造」「缺 JOB_IDS」三个假样本 ⇒ 必须红；
 *    任一条不红 ⇒ 本件自身 FAIL（证明判据不是恒绿）。
 *
 * 用法：`node app/selfcheck/check-scheduler-boundary.mjs`；末行 `SCHEDULER-BOUNDARY PASS/FAIL`；exit 0/1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readWiredSource } from '../scripts/ui-api-wired-source.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAIN_SCHEDULER = 'app/src/core/scheduler.ts';
const CHARTER_DIR = 'app/src/core/charter';
const SERVE = 'app/src/cli/serve.ts';
const WIRED = 'app/src/adapters/ui-api-wired.ts';

const read = (relPath) => {
  try {
    return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
  } catch {
    return null;
  }
};
const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/** 从 `core/scheduler.ts` 扫 `JOB_IDS`；扫不到／为空 ⇒ 抛（带文件名）。 */
function jobIdsOfScheduler(text, file) {
  const match = /export const JOB_IDS\s*=\s*\[([\s\S]*?)\]\s*as const/u.exec(text);
  if (match === null) throw new Error(`扫不到 JOB_IDS：${file}（机检不能真空通过）`);
  const ids = [...match[1].matchAll(/'([^']+)'/gu)].map((item) => item[1]);
  if (ids.length === 0) throw new Error(`JOB_IDS 为空：${file}`);
  return ids;
}

/** 从章程源码扫 `*_STEP_IDS`；扫不到／为空 ⇒ 抛（带文件名）。 */
function charterStepIdsOfText(text, file) {
  const ids = [];
  for (const block of text.matchAll(/export const \w*STEP_IDS\s*=\s*Object\.freeze\(\{([\s\S]*?)\}\s*as const\)/gu)) {
    for (const item of block[1].matchAll(/:\s*'([^']+)'/gu)) ids.push(item[1]);
  }
  if (ids.length === 0) throw new Error(`扫不到章程步骤表（*_STEP_IDS）：${file}`);
  return ids;
}

/** 扫整个章程目录（逐个文件点名称呼，缺文件也点名）。 */
function charterStepIdsOfDir(dirRel) {
  const abs = path.join(ROOT, dirRel);
  let names;
  try {
    names = fs.readdirSync(abs).filter((name) => name.endsWith('.ts') && !name.endsWith('.d.ts'));
  } catch {
    throw new Error(`读不到章程目录：${dirRel}`);
  }
  if (names.length === 0) throw new Error(`章程目录为空：${dirRel}`);
  const ids = [];
  for (const name of names.sort()) {
    const relPath = `${dirRel}/${name}`;
    try {
      ids.push(...charterStepIdsOfText(fs.readFileSync(path.join(ROOT, relPath), 'utf8'), relPath));
    } catch (error) {
      // 多数文件没有步骤表（ledger／contract…）⇒ 只在**全目录**都扫不到时点名；单个文件缺表不算错。
      if (name.startsWith('memory-')) throw error;
    }
  }
  if (ids.length === 0) throw new Error(`章程目录里扫不到任何步骤表：${dirRel}`);
  return ids;
}

/** 两边同名作业（同一判据：集合相等，不是子串）。 */
function overlapOf(mainIds, stepIds) {
  const steps = new Set(stepIds);
  return [...new Set(mainIds.filter((id) => steps.has(id)))];
}

/** `MEMORY_RUNTIME` 分支互斥的静态判据；返回缺口表（空＝通过）。 */
function branchIssuesOf(serveText, serveFile, wiredText, wiredFile) {
  const issues = [];
  if (serveText === null) return [`读不到 ${serveFile}`];
  const calls = [...serveText.matchAll(/createCharterRuntime\s*\(/gu)];
  if (calls.length !== 1) issues.push(`${serveFile} 里 createCharterRuntime 构造点 ${calls.length} 处（要求恰 1：单一分支）`);
  if (calls.length === 1) {
    const at = calls[0].index;
    const before = serveText.slice(Math.max(0, at - 400), at);
    const after = serveText.slice(at, at + 400);
    if (!/memoryRuntimeGate\.mode\s*===\s*'charter'/u.test(before)) {
      issues.push(`${serveFile}:${lineOf(serveText, at)} 的 createCharterRuntime 不在 MEMORY_RUNTIME=charter 分支`);
    }
    if (!/\?\s*$/u.test(before)) {
      issues.push(`${serveFile}:${lineOf(serveText, at)} 的 createCharterRuntime 不是三元真分支（问号不在调用前）`);
    }
    if (!/:\s*null/u.test(after)) {
      issues.push(`${serveFile}:${lineOf(serveText, at)} 的另一分支不是 null（可能是双构造）`);
    }
  }
  if (wiredText === null) {
    issues.push(`读不到 ${wiredFile}`);
  } else {
    const second = [...wiredText.matchAll(/createCharterRuntime\s*\(/gu)].length;
    if (second !== 0) issues.push(`${wiredFile} 里也构造了 charter scheduler（${second} 处）⇒ 可能同进程双构造`);
  }
  return issues;
}

const issues = [];
let mainIds = [];
let stepIds = [];
let branchIssues = [];

// ── 正样本：真实源码 ──
const mainText = read(MAIN_SCHEDULER);
if (mainText === null) issues.push(`读不到 ${MAIN_SCHEDULER}`);
else {
  try {
    mainIds = jobIdsOfScheduler(mainText, MAIN_SCHEDULER);
  } catch (error) {
    issues.push(error instanceof Error ? error.message : String(error));
  }
}
try {
  stepIds = charterStepIdsOfDir(CHARTER_DIR);
} catch (error) {
  issues.push(error instanceof Error ? error.message : String(error));
}
const overlap = overlapOf(mainIds, stepIds);
if (overlap.length > 0) issues.push(`同名作业在两边各有一份：${overlap.join('、')}（同一件活会被跑两遍）`);
branchIssues = branchIssuesOf(read(SERVE), SERVE, readWiredSource(path.join(ROOT, 'app', 'src')), WIRED);
issues.push(...branchIssues);

// ── 负控制：仪器内部复用同一判据，必须真红 ──
const nc = [];
const negative = (label, run) => {
  try {
    const result = run();
    const red = result.red === true;
    nc.push({ label, ok: red, detail: result.detail });
    if (!red) issues.push(`负控制「${label}」没有变红（判据可能恒绿）：${result.detail}`);
  } catch (error) {
    nc.push({ label, ok: false, detail: '判据本身抛了' });
    issues.push(`负控制「${label}」抛了（判据本身坏了）：${error instanceof Error ? error.message : String(error)}`);
  }
};
negative('两边同名作业 settle', () => {
  const both = overlapOf(
    jobIdsOfScheduler("export const JOB_IDS = ['settle', 'compress'] as const;", 'fake:scheduler'),
    charterStepIdsOfText("export const X_STEP_IDS = Object.freeze({ a: 'settle', b: 'chain.expire' } as const);", 'fake:charter'),
  );
  return { red: both.length > 0, detail: both.length > 0 ? `同名作业在两边各有一份：${both.join('、')}` : '（无交集）' };
});
negative('serve 双构造', () => {
  const bad = branchIssuesOf(
    "const gate = memoryRuntimeGateOf();\nconst runtime = gate.mode === 'charter' ? createCharterRuntime({}) : createCharterRuntime({});",
    'fake:serve',
    '',
    'fake:wired',
  );
  return { red: bad.length > 0, detail: bad.join('；') };
});
negative('缺 JOB_IDS', () => {
  try {
    jobIdsOfScheduler('const nothing = 1;', 'fake:missing');
    return { red: false, detail: '（没有抛）' };
  } catch (error) {
    const text = String(error instanceof Error ? error.message : error);
    return { red: text.includes('fake:missing'), detail: text };
  }
});

// ── 读数与结论 ──
console.log(`[boundary] main 作业（${MAIN_SCHEDULER}）= ${mainIds.join(',') || '（扫不到）'}`);
console.log(`[boundary] 章程步骤（${CHARTER_DIR}/memory-*.ts）= ${stepIds.join(',') || '（扫不到）'}`);
console.log(`[boundary] 交集 = ${overlap.length === 0 ? '（空）' : overlap.join(',')}`);
console.log(`[boundary] MEMORY_RUNTIME 分支 = ${branchIssues.length === 0 ? '恰 1 处构造，真分支 charter／假分支 null，wired 无第二处' : branchIssues.join('；')}`);
console.log(`[boundary] 负控制 = ${nc.map((item) => `${item.label}:${item.ok ? '红' : '未红'}`).join('；')}`);
for (const item of nc) console.log(`[boundary] 负控制样本「${item.label}」⇒ ${item.ok ? '红' : '未红'}：${item.detail}`);
if (issues.length > 0) for (const issue of issues) console.error(`[boundary] FAIL ${issue}`);
console.log(issues.length === 0 ? 'SCHEDULER-BOUNDARY PASS' : 'SCHEDULER-BOUNDARY FAIL');
process.exitCode = issues.length === 0 ? 0 : 1;
