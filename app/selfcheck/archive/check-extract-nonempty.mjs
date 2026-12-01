#!/usr/bin/env node
/**
 * app/selfcheck/check-extract-nonempty.mjs —— **「②抽取产出非空且为真」的机检**（`task-57`；单进程；R-005）
 *
 * ## 判据（动手前冻结；D1–D5 为团队构造 · 文档未载）
 * | 编号 | 判据 | 口径 |
 * |---|---|---|
 * | **D1** | **入口可复现** | 留档内 `producedBy` 非空，且**指向的文件存在**（相对工作区根解析）；手写 JSON 无此字段 ⇒ FAIL |
 * | **D2** | **带入口与时间戳** | `producedAt` 非空且可解析为时间 |
 * | **D3** | **与样例明确区分** | 文件名**不含** `sample`；`extractor.kind` 属于 {`external-local-endpoint`,`teammate-as-model`}；`extractor.model` 非空；`revision` 为 `null` 时**必须**带「更细版本号不可见」的说明（L-18） |
 * | **D4** | **产出非空** | `entries.length ≥ 1` 且至少 1 条 `kind === 'support'` |
 * | **D5** | **负控制（必须报出）** | 在**内存里**构造两个坏样本——(a) `entries` 置空、(b) 删 `producedBy` ⇒ 同一套判据**必须报 FAIL**；不报 ⇒ 本检查**判无效** |
 *
 * ## 三态
 * 通过／不通过如上；**本检查不判"抽取稳定"**（那是 `G-010`：N 与阈值未载），**也不判**产出内容好不好。
 *
 * 用法：`node app/selfcheck/check-extract-nonempty.mjs [--record <留档.json>]`
 * 退出码：0 通过 · 1 有断言不通过 · 2 找不到留档／前置不满足。
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url));
const dataDir = fileURLToPath(new URL('../data/', import.meta.url));

const recordIndex = process.argv.indexOf('--record');
const explicit = recordIndex === -1 ? undefined : process.argv[recordIndex + 1];
let recordPath = explicit;
if (recordPath === undefined) {
  const candidates = readdirSync(dataDir)
    .filter((name) => name.startsWith('extraction.real-') && name.endsWith('.json'))
    .sort();
  if (candidates.length === 0) {
    console.error('[check-extract-nonempty] 前置不满足：app/data 下没有 extraction.real-*.json（先跑 extract-real）');
    process.exit(2);
  }
  recordPath = join(dataDir, candidates[candidates.length - 1]);
}

/** 判据本体：对**任意一条留档对象**求值（负控制复用同一函数）。 */
function evaluate(record, fileName) {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: Boolean(ok), detail });

  // D1
  const producedBy = typeof record?.producedBy === 'string' && record.producedBy !== '' ? record.producedBy : null;
  const entryExists = producedBy !== null && existsSync(join(workspaceRoot, producedBy));
  check('D1 入口可复现（producedBy 非空且指向存在的文件）', producedBy !== null && entryExists, `producedBy=${String(producedBy)};exists=${String(entryExists)}`);

  // D2
  const producedAt = typeof record?.producedAt === 'string' && record.producedAt !== '' ? record.producedAt : null;
  const parsedAt = producedAt === null ? Number.NaN : Date.parse(producedAt);
  check('D2 带入口与时间戳（producedAt 可解析）', producedAt !== null && Number.isFinite(parsedAt), `producedAt=${String(producedAt)}`);

  // D3
  const extractor = record?.extractor ?? {};
  const kind = typeof extractor.kind === 'string' ? extractor.kind : '';
  const model = typeof extractor.model === 'string' ? extractor.model : '';
  const revision = extractor.revision ?? null;
  const revisionNote = `${String(extractor.credentialNote ?? '')}${String(extractor.revisionNote ?? '')}`;
  const revisionOk = revision !== null && revision !== undefined ? true : /不可见|not visible/iu.test(revisionNote);
  check('D3 与样例明确区分（文件名不含 sample ＋ kind/model 在场 ＋ revision 或"不可见"说明）', !/sample/iu.test(fileName) && ['external-local-endpoint', 'teammate-as-model'].includes(kind) && model !== '' && revisionOk, `file=${fileName};kind=${kind};model=${model};revision=${String(revision)}`);

  // D4
  const entries = Array.isArray(record?.entries) ? record.entries : [];
  const supports = entries.filter((entry) => entry?.kind === 'support');
  check('D4 产出非空（entries ≥ 1 且至少 1 条 support）', entries.length >= 1 && supports.length >= 1, `entries=${String(entries.length)};support=${String(supports.length)}`);

  return results;
}

const raw = readFileSync(recordPath, 'utf8');
const record = JSON.parse(raw);
const fileName = relative(dataDir, recordPath).replace(/\\/gu, '/');
const results = evaluate(record, fileName);

// ─────────── D5 负控制：坏样本必须报 FAIL ───────────
const emptyRecord = { ...record, entries: [] };
const noEntryRecord = { ...record };
delete noEntryRecord.producedBy;
const ncEmpty = evaluate(emptyRecord, fileName);
const ncNoEntry = evaluate(noEntryRecord, fileName);
const ncEmptyFails = ncEmpty.some((r) => !r.ok);
const ncNoEntryFails = ncNoEntry.some((r) => !r.ok);
const negativeControlValid = ncEmptyFails && ncNoEntryFails;

for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}  —  ${r.detail}`);
console.log(`[check-extract-nonempty] D1–D4：${String(results.filter((r) => r.ok).length)}/${String(results.length)} 通过`);
console.log(
  `[check-extract-nonempty] D5 负控制：entries 置空 ⇒ ${ncEmptyFails ? '报出 FAIL（有效）' : '**未报出 ⇒ 检查无效**'}；` +
    `删 producedBy ⇒ ${ncNoEntryFails ? '报出 FAIL（有效）' : '**未报出 ⇒ 检查无效**'}`,
);
console.log(`[check-extract-nonempty] 被检留档=${recordPath}`);
console.log(`[check-extract-nonempty] 读数随附:留档 SHA-256=${createHash('sha256').update(raw, 'utf8').digest('hex')}`);

const failed = results.filter((r) => !r.ok).length;
process.exitCode = failed === 0 && negativeControlValid ? 0 : 1;
