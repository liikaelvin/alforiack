#!/usr/bin/env node
/** app/scripts/migrate-slim-snapshot.mjs —— **旧断面 → 瘦断面**一次性迁移（真盘 `app/runtime/snapshot.json`）
 *
 * 口径来源（只搬不发明）：`app/src/core/derive/slim.ts`
 *   - `DERIVED_SNAPSHOT_BLOCKS`＝11 个派生块（53 条叶子）**不落盘**；派生值一律由
 *     `core/derive/snapshot-view.ts:deriveSnapshotView` **现算**，本脚本不写任何数字、不改任何数字。
 *
 * 投影口径（本版**补**：只摘清单里的派生块，其余键**一个不动**）：
 *   旧版用 `slimSnapshotOf()` 重建（只留 `INPUT_STATE_PATHS`）⇒ 会顺手删掉 `gates`／`character.derived`／
 *   `character.appraisal`／`character.proactive` 等**不在派生清单里**的真实状态键 —— 那超出「清派生块」的授权。
 *   本版改为：深拷贝原断面 → 逐条 `deletePath(DERIVED_SNAPSHOT_BLOCKS)` → 其余键（含键序）原样保留。
 *
 * 流程（顺序固定，先算后写）：
 *   ① 读盘 → 已是瘦断面（11 个派生块全缺）⇒ 打印「已是瘦断面」、**不写盘**、退出 0（幂等）。
 *   ② 先算三重判据（任一不过 ⇒ **不落盘**、退出 1）：
 *      (a) **视图不变**：`deriveSnapshotView(inputsOfSnapshot(删前))` 与 `deriveSnapshotView(inputsOfSnapshot(删后))`
 *          的 53 条叶子逐条逐字相同 ⇒ 差异必须为 0（这就是「删后现算与删前逐字相同」）。
 *      (b) **非派生键一项不丢不改**：删前断面里所有非派生叶子路径，删后必须仍在且值逐字相同；也不许凭空新增。
 *      (c) **输入/状态路径值不变**：`INPUT_STATE_PATHS` 逐条 `===` 比。
 *      另报**参考读数**（不参与判据）：盘上旧派生值 vs 现算值的差异条数 `staleDiskDiffs`
 *      —— 盘上旧值可能是旧版本代码/旧回合写的，本脚本**只报数、不拿它当闸门、绝不改数值**。
 *   ③ 备份：`app/runtime/_backup/snapshot.preslim.<时间戳>.json`（写后回读 sha256 对账，不同则不进 ④）。
 *   ④ 原子写：同目录临时件 → rename 覆盖 `snapshot.json`。
 *   ⑤ 回读复核：从盘上重读 ⇒ 派生块必须 0 条残留；再算一次视图，与 ②(a) 的叶子逐条比，必须仍为 0 差异。
 *   ⑥ 任一步失败 ⇒ 从备份逐字节恢复并报错（退出 1）。
 *
 * 用法：`node app/scripts/migrate-slim-snapshot.mjs`（可选 `--dry-run`：只算不写，含备份也不写）。
 * 三个显式测试开关（只用于自验，不影响真盘默认路径）：
 *   `--snapshot <path>`              对指定断面文件跑同一套流程（临时副本上验「差异>0 不落盘」）。
 *   `--inject-failure-after-write`   写盘后立即抛一次，用来验「失败即回滚」把字节还原（配 --snapshot 用）。
 *   `--simulate-drop <a.b>`          从**删后**对象里额外删一条路径（可重复），只用于证明 ②(b)/(a) 判据会真报错。
 * 退出码：0＝成功或已是瘦断面；1＝失败（已回滚）。
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const argOf = (name) => {
  const index = process.argv.indexOf(name);
  return index >= 0 && index + 1 < process.argv.length ? process.argv[index + 1] : null;
};
const argAll = (name) => process.argv.flatMap((arg, index) => (arg === name && index + 1 < process.argv.length ? [process.argv[index + 1]] : []));
const SNAPSHOT = argOf('--snapshot') ?? join(ROOT, 'app/runtime/snapshot.json');
const BACKUP_DIR = join(dirname(SNAPSHOT), '_backup');
const DRY_RUN = process.argv.includes('--dry-run');
const INJECT_FAILURE_AFTER_WRITE = process.argv.includes('--inject-failure-after-write');
const SIMULATE_DROPS = argAll('--simulate-drop');
const TOLERANCE = 1e-12; // 任务书给定：「允许浮点 1e-12」
const DIST_ENTRY = pathToFileURL(join(ROOT, 'app/dist/core/snapshot.js')).href;

const { deriveSnapshotView, derivedLeafPaths, inputsOfSnapshot, DERIVED_SNAPSHOT_BLOCKS, INPUT_STATE_PATHS } =
  await import(DIST_ENTRY);

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
const j = (value) => JSON.stringify(value);

/** 按断面路径取值；缺 ⇒ MISSING（与「值为 undefined」分开）。 */
const MISSING = Symbol('missing');
function at(root, path) {
  let node = root;
  for (const key of path.split('.')) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return MISSING;
    if (!Object.prototype.hasOwnProperty.call(node, key)) return MISSING;
    node = node[key];
  }
  return node;
}

/** 删一条路径（父块不在 ⇒ 什么都不做；不建块、不补值）。 */
function deletePath(root, path) {
  const keys = path.split('.');
  let node = root;
  for (const key of keys.slice(0, -1)) {
    if (typeof node !== 'object' || node === null || Array.isArray(node)) return;
    if (!Object.prototype.hasOwnProperty.call(node, key)) return;
    node = node[key];
  }
  if (typeof node === 'object' && node !== null && !Array.isArray(node)) delete node[keys[keys.length - 1]];
}

/** 值比较：数值按逐字（必要时 |Δ| ≤ 1e-12）；数组/对象递归；其余 ===。 */
function sameValue(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a === b || Math.abs(a - b) <= TOLERANCE;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => sameValue(item, b[index]));
  }
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    const ak = Object.keys(a), bk = Object.keys(b);
    if (ak.length !== bk.length) return false;
    return ak.every((key) => Object.prototype.hasOwnProperty.call(b, key) && sameValue(a[key], b[key]));
  }
  return a === b;
}

/** 判某叶子路径是否落在派生块内（块本身或其子路径）。 */
const inDerivedBlock = (path) => DERIVED_SNAPSHOT_BLOCKS.some((block) => path === block || path.startsWith(`${block}.`));

/** 拍平叶子路径（数组整体算一条叶子，与 derivedLeafPaths 同一粒度）。 */
function leafPathsOf(node, prefix = '') {
  if (typeof node !== 'object' || node === null || Array.isArray(node)) return prefix ? [prefix] : [];
  const keys = Object.keys(node);
  if (keys.length === 0) return prefix ? [prefix] : [];
  return keys.flatMap((key) => leafPathsOf(node[key], prefix ? `${prefix}.${key}` : key));
}

/** 视图 53 条叶子逐条比（按序列对：同输入必同序；长度或任一条不同 ⇒ 记差异）。 */
function viewLeafDiffs(left, right) {
  const diffs = [];
  const n = Math.max(left.length, right.length);
  for (let i = 0; i < n; i += 1) {
    const a = left[i], b = right[i];
    if (a === undefined || b === undefined) diffs.push({ i, path: a?.path ?? b?.path, why: '一条视图缺该叶子' });
    else if (a.path !== b.path) diffs.push({ i, path: `${a.path} vs ${b.path}`, why: '叶子顺序/路径不同' });
    else if (!sameValue(a.value, b.value)) diffs.push({ path: a.path, why: '逐字不同', before: j(a.value), after: j(b.value) });
  }
  return diffs;
}

/** 盘上旧派生值 vs 现算值（只报数，不做闸门、不改值）。 */
function staleDiskDiffsOf(raw, viewLeaves, presentBlocks) {
  const diffs = [];
  for (const { path, value } of viewLeaves) {
    if (!presentBlocks.some((block) => path === block || path.startsWith(`${block}.`))) continue;
    const diskValue = at(raw, path);
    if (diskValue === MISSING) diffs.push({ path, why: '旧断面缺该路径', view: j(value) });
    else if (!sameValue(diskValue, value)) diffs.push({ path, why: '逐字不同', disk: j(diskValue), view: j(value) });
  }
  return diffs;
}

/** 备份文件名的时间戳（本地时间，秒级；同秒重复执行加序号，不覆盖既有备份）。 */
function backupPath() {
  const d = new Date();
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  let candidate = join(BACKUP_DIR, `snapshot.preslim.${stamp}.json`);
  for (let n = 2; existsSync(candidate); n += 1) candidate = join(BACKUP_DIR, `snapshot.preslim.${stamp}-${n}.json`);
  return candidate;
}

const report = { at: new Date().toISOString(), snapshot: SNAPSHOT, dryRun: DRY_RUN, tolerance: TOLERANCE, simulateDrops: SIMULATE_DROPS };
let backup = null;
let originalText = '';
let wrote = false;

try {
  originalText = readFileSync(SNAPSHOT, 'utf8');
  const raw = JSON.parse(originalText.replace(/^\uFEFF/u, ''));
  report.sha256Before = sha256(originalText);
  report.bytesBefore = Buffer.byteLength(originalText);

  const topBefore = Object.keys(raw).length;
  const charBefore = typeof raw.character === 'object' && raw.character !== null ? Object.keys(raw.character).length : 0;
  const derivedPresent = DERIVED_SNAPSHOT_BLOCKS.filter((path) => at(raw, path) !== MISSING);

  // ① 幂等：11 个派生块全缺 ⇒ 已是瘦断面，不动文件。
  if (derivedPresent.length === 0 && SIMULATE_DROPS.length === 0) {
    report.status = 'already-slim';
    report.topLevelFields = topBefore;
    report.characterFields = charBefore;
    report.removedBlocks = [];
    report.viewDiffs = 0;
    report.sha256After = report.sha256Before;
    console.log(`已是瘦断面：${SNAPSHOT}`);
    console.log(`  顶层字段 ${topBefore}／character 字段 ${charBefore}；派生块残留 0／${DERIVED_SNAPSHOT_BLOCKS.length}`);
    console.log(`  sha256=${report.sha256Before}（未写盘，mtime 未变）`);
    console.log(j({ status: report.status, wrote: false }));
    process.exitCode = 0;
    throw { __done: true };
  }

  // ② 投影：深拷贝后逐条摘派生块（其余键原样保留）。
  const slim = JSON.parse(JSON.stringify(raw));
  const removed = [];
  for (const path of derivedPresent) { deletePath(slim, path); removed.push(path); }
  for (const extra of SIMULATE_DROPS) if (at(slim, extra) !== MISSING) deletePath(slim, extra);

  const derivedLeft = DERIVED_SNAPSHOT_BLOCKS.filter((path) => at(slim, path) !== MISSING);

  // ②(a) 视图不变：删前/删后的 53 条现算叶子必须逐条逐字相同。
  const viewBefore = deriveSnapshotView(inputsOfSnapshot(raw));
  const viewAfter = deriveSnapshotView(inputsOfSnapshot(slim));
  const leavesBefore = derivedLeafPaths(viewBefore);
  const leavesAfter = derivedLeafPaths(viewAfter);
  const viewDiffs = viewLeafDiffs(leavesBefore, leavesAfter);

  // ②(b) 非派生键一项不丢不改、也不许新增。
  const keptRawLeaves = leafPathsOf(raw).filter((path) => !inDerivedBlock(path));
  const lostLeaves = keptRawLeaves.filter((path) => at(slim, path) === MISSING);
  const changedLeaves = keptRawLeaves.filter((path) => at(slim, path) !== MISSING && !sameValue(at(raw, path), at(slim, path)));
  const addedLeaves = leafPathsOf(slim).filter((path) => at(raw, path) === MISSING);

  // ②(c) 输入/状态路径值不变。
  const inputChanged = INPUT_STATE_PATHS.filter((path) => {
    const before = at(raw, path), after = at(slim, path);
    if (before === MISSING && after === MISSING) return false;
    return !sameValue(before, after);
  });

  // 参考读数（不参与闸门）：盘上旧派生值 vs 现算。
  const staleDiskDiffs = staleDiskDiffsOf(raw, leavesBefore, derivedPresent);

  report.topLevelFields = { before: topBefore, after: Object.keys(slim).length };
  report.characterFields = { before: charBefore, after: typeof slim.character === 'object' && slim.character !== null ? Object.keys(slim.character).length : 0 };
  report.removedBlocks = removed;
  report.derivedBlocksLeftInSlim = derivedLeft;
  report.viewLeaves = leavesBefore.length;
  report.viewDiffs = viewDiffs.length;
  report.viewDiffsList = viewDiffs;
  report.keptPaths = { raw: keptRawLeaves.length, lost: lostLeaves, changed: [], added: addedLeaves };
  report.changedLeaves = changedLeaves;
  report.inputPathsChanged = inputChanged;
  report.staleDiskDiffs = { count: staleDiskDiffs.length, list: staleDiskDiffs };
  report.derivedLeafCountRemoved = leafPathsOf(raw).filter((path) => inDerivedBlock(path)).length;

  if (derivedLeft.length > 0) throw new Error(`瘦身后仍有派生块残留：${j(derivedLeft)}`);
  if (viewDiffs.length > 0) throw new Error(`删后现算视图与删前不逐字相同（差异 ${viewDiffs.length} 条，不落盘）：${j(viewDiffs.slice(0, 5))}`);
  if (lostLeaves.length > 0) throw new Error(`非派生键被删掉（不落盘）：${j(lostLeaves.slice(0, 8))}`);
  if (changedLeaves.length > 0) throw new Error(`非派生键值被改动（不落盘）：${j(changedLeaves.slice(0, 8))}`);
  if (addedLeaves.length > 0) throw new Error(`找不到来源的新增键（不落盘）：${j(addedLeaves.slice(0, 8))}`);
  if (inputChanged.length > 0) throw new Error(`输入/状态值被改动：${j(inputChanged)}`);
  // 叶子条数**不钉死常量**：`slim.ts` 头注按 26＋9＋6＋5＋5＋1＋1＝53 登记，而当前代码的静息值是 10 维
  // （`emo_surprise` 已进 `presetOf`）⇒ 现算 54 条。此处只**报数**，闸门是「删前删后逐条逐字相同」。

  if (DRY_RUN) {
    report.status = 'dry-run-ok';
    console.log(`[dry-run] 可迁移：删派生块 ${removed.length}（${removed.join('／')}）／视图差异 ${viewDiffs.length}／非派生键丢失 ${lostLeaves.length}`);
    console.log(`[dry-run] 参考：盘上旧派生值 vs 现算差异 ${staleDiskDiffs.length} 条（只报数，不改）`);
    throw { __done: true };
  }

  // ③ 备份（写后回读 sha256 对账；不同则不继续）。
  mkdirSync(BACKUP_DIR, { recursive: true });
  backup = backupPath();
  copyFileSync(SNAPSHOT, backup);
  const backupText = readFileSync(backup, 'utf8');
  if (sha256(backupText) !== report.sha256Before) throw new Error(`备份回读 sha256 不符：${backup}`);
  report.backup = backup;
  report.backupBytes = statSync(backup).size;

  // ④ 原子写：同目录临时件 → rename 覆盖。
  const nextText = `${JSON.stringify(slim, null, 2)}\n`;
  const tempPath = `${SNAPSHOT}.migrating.tmp`;
  writeFileSync(tempPath, nextText, 'utf8');
  try {
    renameSync(tempPath, SNAPSHOT);
  } catch (error) {
    try { unlinkSync(tempPath); } catch { /* 临时件可能已被 rename 消费 */ }
    throw error;
  }
  wrote = true;

  if (INJECT_FAILURE_AFTER_WRITE) throw new Error('测试注入失败（--inject-failure-after-write）：验证回滚');

  // ⑤ 回读复核：盘上派生块 0 条；盘上断面再算一次视图，与删前的 53 条叶子逐条比。
  const afterText = readFileSync(SNAPSHOT, 'utf8');
  const afterRaw = JSON.parse(afterText.replace(/^\uFEFF/u, ''));
  report.sha256After = sha256(afterText);
  report.bytesAfter = Buffer.byteLength(afterText);
  const rereadDerived = DERIVED_SNAPSHOT_BLOCKS.filter((path) => at(afterRaw, path) !== MISSING);
  const rereadViewDiffs = viewLeafDiffs(leavesBefore, derivedLeafPaths(deriveSnapshotView(inputsOfSnapshot(afterRaw))));
  report.rereadDerivedBlocks = rereadDerived.length;
  report.rereadViewDiffs = rereadViewDiffs.length;
  report.rereadViewDiffsList = rereadViewDiffs;
  if (!sameValue(afterRaw, slim)) throw new Error('回读断面与投影对象不一致');
  if (rereadDerived.length > 0) throw new Error(`回读：盘上仍有派生块 ${j(rereadDerived)}`);
  if (rereadViewDiffs.length > 0) throw new Error(`回读复核：现算视图差异 ${rereadViewDiffs.length} 条：${j(rereadViewDiffs.slice(0, 5))}`);

  report.status = 'migrated';
  console.log(`迁移完成：${SNAPSHOT}`);
  console.log(`  备份 ${backup}（${report.backupBytes} B，sha256=${report.sha256Before}）`);
  console.log(`  顶层字段 ${topBefore}→${report.topLevelFields.after}／character 字段 ${charBefore}→${report.characterFields.after}／删派生叶子 ${report.derivedLeafCountRemoved}`);
  console.log(`  派生块删除 ${removed.length}：${j(removed)}`);
  console.log(`  删后现算视图 ${leavesBefore.length} 条 vs 删前：差异 ${viewDiffs.length} 条（回读复核差异 ${rereadViewDiffs.length} 条）`);
  console.log(`  非派生键：丢失 ${lostLeaves.length}／改动 ${changedLeaves.length}／新增 ${addedLeaves.length}`);
  console.log(`  参考（不改值）：盘上旧派生值 vs 现算差异 ${staleDiskDiffs.length} 条`);
  console.log(`  sha256 ${report.sha256Before} → ${report.sha256After}`);
  console.log(j({ status: report.status, wrote: true, removed: removed.length, viewDiffs: report.viewDiffs, rereadViewDiffs: report.rereadViewDiffs, staleDiskDiffs: report.staleDiskDiffs.count }));
} catch (error) {
  if (error && error.__done) {
    // 幂等／dry-run 的正常出口。
  } else {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`迁移失败：${message}`);
    if (backup !== null) {
      try {
        copyFileSync(backup, SNAPSHOT);
        const restored = sha256(readFileSync(SNAPSHOT));
        console.error(`已从备份恢复：${backup} → sha256=${restored}${restored === report.sha256Before ? '（与迁移前一致）' : '（⚠ 与迁移前不一致）'}`);
      } catch (restoreError) {
        console.error(`回滚失败：${restoreError instanceof Error ? restoreError.message : String(restoreError)}`);
      }
    } else if (wrote) {
      console.error('⚠ 已写盘但无备份可用：需人工处置');
    } else {
      console.error('未写盘（失败发生在落盘之前）');
    }
    console.error(j({ status: 'failed', wrote, backup: backup ?? null }));
    process.exitCode = 1;
  }
}
