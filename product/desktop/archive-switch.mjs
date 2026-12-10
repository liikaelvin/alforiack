/**
 * archive-switch.mjs —— **换档案不重启、不搬文件**（D 方案；`docs/archive-switch-d.md`）
 *
 * ## 一句话
 * `product/app/runtime` 是一个**目录联接（junction）**；换档案只是把它的指向换到
 * `product/archives/<id>/app/runtime`。引擎里的路径全是相对的（`app/runtime/…`），
 * ⇒ **65 处常量一字不改、后端进程不重启、文件一个不搬**。
 *
 * ## 为什么这件事在启动器里做（而不是后端）
 * 它只动文件系统（换链接 + 写 index.json），与"谁在跑"无关；后端每轮现读文件，链接一换，
 * 下一轮自然落在新档案里。启动器本来就在管档案（建/改/切），放这里最省事、也不需要给后端加写路由。
 *
 * ## 顺序（失败不留半截态）
 * 1. 先校验目标档案真有 `app/runtime`；
 * 2. 再换链接（临时名 → 旧链接挪开 → 新链接就位 → 删旧链接）；
 * 3. 最后写 `archives/index.json` 的 `current`。
 * ⇒ 中途失败时索引仍指旧档案，不会出现"索引说 B、文件还在 A"。
 */
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const runtimeLinkOf = (productDir) => join(productDir, 'app', 'runtime');
export const archiveRuntimeOf = (productDir, id) => join(productDir, 'archives', id, 'app', 'runtime');

/**
 * ⚠️ Windows 上 Node **认不出 junction**：`lstat().isSymbolicLink()` 是 false、
 * `readlinkSync` 报 EINVAL、`realpathSync` 也只回它自己的路径。
 * ⇒ 不猜链接类型，改用**一枚显式标记**：`product/state/archive-layout.json`。
 */
const LAYOUT_FILE = (productDir) => join(productDir, 'state', 'archive-layout.json');

/** 读布局标记（不在／坏 ⇒ null；“没迁移”是常态，不抛）。 */
export function readLayout(productDir) {
  try {
    const parsed = JSON.parse(readFileSync(LAYOUT_FILE(productDir), 'utf8').replace(/^\uFEFF/u, ''));
    if (parsed?.mode !== 'junction' || typeof parsed?.current !== 'string' || parsed.current.trim() === '') return null;
    return { mode: 'junction', current: parsed.current.trim() };
  } catch {
    return null;
  }
}

/** 写布局标记（原子写；只在迁移成功或换档成功后调用）。 */
export function writeLayout(productDir, current) {
  const file = LAYOUT_FILE(productDir);
  mkdirSync(join(productDir, 'state'), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ schema: 'xinyun-archive-layout/v1', mode: 'junction', current }, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
}

/** 产品现在是否已经迁到 D 的布局。 */
export function isMigrated(productDir) {
  return readLayout(productDir) !== null;
}

/**
 * 把 `app/runtime` 指向 `archives/<id>/app/runtime`。
 *
 * 返回 `{ id, switched, target }`；已指向它 ⇒ `switched:false`（幂等，不折腾）。
 * 任一前置条件不满足都**抛**（调用方据此不写 index、把原因回给页面）。
 */
export function switchRuntimeLink(productDir, id) {
  const target = archiveRuntimeOf(productDir, String(id ?? '').trim());
  if (!existsSync(target)) throw new Error(`档案 ${id} 没有 app/runtime（${target} 不在）⇒ 不当场造空档案`);
  const layout = readLayout(productDir);
  if (layout === null) {
    throw new Error('还没迁移到「每档案一个产品根」⇒ 先跑 product/desktop/migrate-archives.mjs --apply（一次就好）');
  }
  if (layout.current === String(id).trim()) return { id, switched: false, target };
  const link = runtimeLinkOf(productDir);
  const temp = `${link}.new-${String(Date.now())}`;
  rmSync(temp, { recursive: true, force: true });
  symlinkSync(target, temp, 'junction');
  const old = `${link}.old-${String(Date.now())}`;
  renameSync(link, old);
  renameSync(temp, link);
  try { rmdirSync(old); } catch { rmSync(old, { force: true }); }
  writeLayout(productDir, String(id).trim());
  return { id, switched: true, target };
}

/** `archives/index.json` 里把 `current` 改成它（只改这一格，其余原样；原子写）。 */
export function setCurrentArchive(indexFile, id) {
  const parsed = JSON.parse(readFileSync(indexFile, 'utf8').replace(/^\uFEFF/u, ''));
  if (parsed === null || typeof parsed !== 'object' || !Array.isArray(parsed.list)) {
    throw new Error(`档案索引形状不对（缺 list）：${indexFile}`);
  }
  if (!parsed.list.some((item) => item !== null && typeof item === 'object' && item.id === id)) {
    throw new Error(`档案索引里没有 ${id} ⇒ 不写 current`);
  }
  const tmp = `${indexFile}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ ...parsed, current: id }, null, 2)}\n`, 'utf8');
  renameSync(tmp, indexFile);
}

/** 指纹（迁移前后用它证明“东西一个字节没变”）。 */
const fingerprintOf = (file) => {
  try { return createHash('sha256').update(readFileSync(file)).digest('hex'); } catch { return null; }
};

/**
 * **一次性迁移**：把老式真目录 `app/runtime` 变成指向 `archives/<current>/app/runtime` 的目录联接。
 *
 * 启动器在起后端之前调它；已经迁过 ⇒ `migrated:false`（幂等，一个字节不动）。
 * 迁移五步：备份 → 搬到档案根 → 清空旧 runtime → 建联接 → 通过联接读回指纹对账。
 * 任一步失败都**抛**（宁可开不了机，也不要“一半迁移”的状态继续跑）。
 */
export function migrateToArchiveRoots(productDir, options = {}) {
  const indexFile = join(productDir, 'archives', 'index.json');
  if (!existsSync(indexFile)) throw new Error(`没有档案索引：${indexFile}`);
  const index = JSON.parse(readFileSync(indexFile, 'utf8').replace(/^\uFEFF/u, ''));
  const current = typeof index?.current === 'string' ? index.current.trim() : '';
  if (current === '') throw new Error('档案索引没有 current（不知道该迁哪个档案）');
  const link = runtimeLinkOf(productDir);
  if (readLayout(productDir) !== null) return { migrated: false, id: current, target: archiveRuntimeOf(productDir, current) };
  if (!existsSync(link)) throw new Error(`运行时目录不在：${link}`);

  const target = archiveRuntimeOf(productDir, current);
  const stamp = new Date().toISOString().replace(/[:.]/gu, '-').slice(0, 19);
  const backup = join(productDir, 'app', `runtime.bak-${stamp}`);

  const before = {};
  for (const name of ['chat-log.json', 'snapshot.json']) before[name] = fingerprintOf(join(link, name));

  cpSync(link, backup, { recursive: true });
  mkdirSync(target, { recursive: true });
  // 全搬（**包括 ui-profile**）：它是 Electron 的用户档案，可能是联接、也可能被占着；
  // 用 rename（同盘、瞬时、不复制内容），失败再退化复制。绝不删它、也不跨到 state 去重建。
  for (const entry of readdirSync(link)) {
    const from = join(link, entry);
    const to = join(target, entry);
    if (existsSync(to)) { rmSync(to, { recursive: true, force: true }); }
    try { renameSync(from, to); } catch { cpSync(from, to, { recursive: true }); rmSync(from, { recursive: true, force: true }); }
  }
  rmdirSync(link);
  symlinkSync(target, link, 'junction');

  const mismatched = [];
  for (const [name, digest] of Object.entries(before)) {
    const after = fingerprintOf(join(link, name));
    if (digest !== null && digest !== after) mismatched.push(name);
  }
  if (mismatched.length > 0) {
    throw new Error(`迁移后指纹不一致（${mismatched.join('、')}）⇒ 备份在 ${backup}，不要当成功`);
  }
  writeLayout(productDir, current);
  return { migrated: true, id: current, target, backup };
}
