#!/usr/bin/env node
/**
 * product/desktop/migrate-archives.mjs —— 一次性迁移的**命令行入口**
 *
 * 真正的迁移逻辑在 `archive-switch.mjs:migrateToArchiveRoots`（启动器开机时也调它），
 * 本件只做两件事：**先把计划说清楚**、`--apply` 时**转手给那一份实现**（不复制第二套逻辑，免得两边走样）。
 *
 * ```
 * <node> product/desktop/migrate-archives.mjs            # 只看计划（一个字节不动）
 * <node> product/desktop/migrate-archives.mjs --apply    # 真迁（含备份与指纹对账）
 * ```
 */
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { archiveRuntimeOf, isMigrated, migrateToArchiveRoots, readLayout } from './archive-switch.mjs';

const APPLY = process.argv.includes('--apply');
const PRODUCT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/u, '')), '..');
const RUNTIME = path.join(PRODUCT, 'app', 'runtime');
const INDEX_FILE = path.join(PRODUCT, 'archives', 'index.json');
const EXCLUDE = new Set(['ui-profile']);

const say = (line) => console.log(line);
const sha256Of = (file) => {
  try { return createHash('sha256').update(readFileSync(file)).digest('hex'); } catch { return null; }
};
const statsOf = (dir) => {
  let files = 0;
  let bytes = 0;
  if (!existsSync(dir)) return { files, bytes };
  const walk = (at) => {
    for (const entry of readdirSync(at, { withFileTypes: true })) {
      if (EXCLUDE.has(entry.name)) continue;
      const full = path.join(at, entry.name);
      if (entry.isDirectory()) walk(full);
      else { files += 1; bytes += statSync(full).size; }
    }
  };
  walk(dir);
  return { files, bytes };
};

const layout = readLayout(PRODUCT);
const index = JSON.parse(readFileSync(INDEX_FILE, 'utf8').replace(/^\uFEFF/u, ''));
const current = String(index.current ?? '');
const target = current === '' ? '' : archiveRuntimeOf(PRODUCT, current);
const src = statsOf(RUNTIME);

say('== 迁移计划（D 方案：每档案一个产品根 + 目录联接）==');
say(`  当前档案       ${current}`);
say(`  已经迁过？     ${layout === null ? '没有（这次要迁）' : `是（${layout.current}）`}`);
say(`  源             ${RUNTIME}（${String(src.files)} 个文件／${String(src.bytes)} 字节；不含 ui-profile）`);
say(`  目标           ${target}`);
for (const name of ['chat-log.json', 'snapshot.json']) {
  say(`  指纹 ${name.padEnd(14)} ${sha256Of(path.join(RUNTIME, name)) ?? '（没有这个文件）'}`);
}

if (!APPLY) {
  say('\n（dry-run：一个字节都没动。要真迁就加 --apply；启动器开机时也会自动迁）');
  process.exit(0);
}

const result = migrateToArchiveRoots(PRODUCT);
if (result.migrated) {
  say(`\n[MIGRATE OK] app/runtime → ${result.target}`);
  say(`  备份：${result.backup}（回滚＝把备份拷回 ${RUNTIME}，再删 state/archive-layout.json）`);
  say(`  校验：通过联接读回的 chat-log/snapshot 指纹与备份逐位相同`);
} else {
  say(`\n[MIGRATE SKIP] 已经迁过（当前 ${result.id} → ${result.target}）；一个字节没动`);
}
say(`  迁后状态：${isMigrated(PRODUCT) ? 'D 布局（换档案不重启）' : '**仍是老布局**'}`);
