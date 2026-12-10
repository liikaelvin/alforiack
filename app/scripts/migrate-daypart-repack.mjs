#!/usr/bin/env node
/**
 * migrate-daypart-repack.mjs —— 〔B 方案·一次性〕时段名换代后**重打包**块链
 *
 * 背景：`app/data/dayparts.json` 在 2026-12-05 从旧七段改成新八段（19–22 夜晚），
 * 旧名 `晚上／睡前／熬夜` 退场。于是历史块 `2026-12-05#晚上` 与新整理的段名
 * `2026-12-05#夜晚` 对不上 —— 打包找不到行 ⇒ 挂桩无 ref ⇒ 索引无 peg ⇒ 期待不判 ⇒ 信念空转。
 *
 * 所有者 2026-12-08 裁定：**历史数据没有实际意义**，不采用「推进边界跳过旧段」（属隐患），
 * 直接重打包对齐。
 *
 * 做什么（只碰这三样，其余原样）：
 * 1. 备份 `topic-store.json` / `memory-index.json`（同目录 `.bak-<时刻>`）；
 * 2. 清空 `blocks`（块链是追加不可改的哈希链，改名只能重建）；
 * 3. 清空索引 `entries`（旧 ref 带旧段名，清掉由打包重记；索引里本来也没有挂桩）；
 * 4. 按 `records/` 里**实际出现过**的时刻算新段名，逐段 `packDaypartSegment` 重打包。
 *
 * 用法：
 *   node app/scripts/migrate-daypart-repack.mjs [runtime目录]      # 缺省 app/runtime
 *   node app/scripts/migrate-daypart-repack.mjs _tmp/x/runtime --dry-run   # 只看要打哪几段
 */
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const runtime = process.argv[2] ?? 'app/runtime';
const dryRun = process.argv.includes('--dry-run');
const storeFile = join(runtime, 'topic-store.json');
const indexFile = join(runtime, 'memory-index.json');
const recordsDir = join(runtime, 'records');
const tableFile = 'app/data/dayparts.json';

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8');

/** `"00–05 凌晨"` ⇒ `{ from: 0, to: 5, name: '凌晨' }`（槽表是唯一事实源，不硬编码段名）。 */
function slotsOf(table) {
  const slots = [];
  for (const text of table.slots ?? []) {
    const match = /^(\d{2})[–\-~](\d{2})\s+(.+)$/u.exec(String(text));
    if (match === null) throw new Error(`日段表槽位格式不认识：${JSON.stringify(text)}`);
    slots.push({ from: Number(match[1]), to: Number(match[2]), name: match[3] });
  }
  return slots;
}

function daypartOf(hour, slots) {
  for (const slot of slots) {
    const inRange = slot.from <= slot.to
      ? hour >= slot.from && hour < slot.to
      : hour >= slot.from || hour < slot.to;
    if (inRange) return slot.name;
  }
  return null;
}

/** 扫剧本：每个 `YYYY-MM-DD.md` 里出现过的 (dayKey, daypart)。行首必须是 `YYYY-MM-DD HH:MM[:SS]`。 */
function segmentsOf(recordsDir, slots) {
  const found = new Map();
  for (const name of readdirSync(recordsDir)) {
    const match = /^(\d{4}-\d{2}-\d{2})\.md$/u.exec(name);
    if (match === null) continue;
    const dayKey = match[1];
    for (const line of readFileSync(join(recordsDir, name), 'utf8').split('\n')) {
      const head = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/u.exec(line);
      if (head === null || head[1] !== dayKey) continue;
      const daypart = daypartOf(Number(head[2]), slots);
      if (daypart === null) throw new Error(`时刻 ${line.slice(0, 16)} 落不到任何时段（日段表有洞）`);
      const seg = `${dayKey}#${daypart}`;
      found.set(seg, { seg, dayKey, daypart, count: (found.get(seg)?.count ?? 0) + 1 });
    }
  }
  return [...found.values()].sort((a, b) => (a.dayKey < b.dayKey ? -1 : a.dayKey > b.dayKey ? 1 : 0));
}

async function main() {
  for (const file of [storeFile, indexFile, recordsDir]) {
    if (!existsSync(file)) throw new Error(`缺件：${file}（不给迁移，避免在错误目录上动数据）`);
  }
  const slots = slotsOf(readJson(tableFile));
  const segments = segmentsOf(recordsDir, slots);
  if (segments.length === 0) throw new Error('剧本里一个段都没有（无事可做）');

  const before = readJson(storeFile);
  const oldSegs = (before.blocks ?? []).map((block) => String(block.seg));
  console.log(`[repack] 迁移前块：${String(oldSegs.length)} 个 —— ${oldSegs.join('、') || '（无）'}`);
  console.log(`[repack] 按剧本算出要重打的段：${segments.map((s) => `${s.seg}(${String(s.count)} 行)`).join('、')}`);
  if (dryRun) {
    console.log('[repack] --dry-run：不写盘');
    return;
  }

  const stamp = new Date().toISOString().replace(/[:.]/gu, '-');
  copyFileSync(storeFile, `${storeFile}.bak-${stamp}`);
  copyFileSync(indexFile, `${indexFile}.bak-${stamp}`);
  console.log(`[repack] 已备份：${storeFile}.bak-${stamp} ／ ${indexFile}.bak-${stamp}`);

  /* 块链是追加不可改的哈希链 ⇒ 重建；索引里的旧 ref 带旧段名 ⇒ 清空由打包重记（本来也没有挂桩）。 */
  writeJson(storeFile, { ...before, blocks: [] });
  writeJson(indexFile, { ...readJson(indexFile), entries: [] });

  const { packDaypartSegment } = await import(pathToFileURL(join(process.cwd(), 'app/dist/adapters/pack-wire.js')).href);
  for (const segment of segments) {
    const reading = packDaypartSegment({
      dayKey: segment.dayKey,
      daypart: segment.daypart,
      recordsDir,
      storeFile,
      indexFile,
    });
    const why = reading.reason === '' ? `落块 ${String(reading.entryCount)} 条` : `没落：${reading.reason}`;
    console.log(`[repack] ${reading.seg} ⇒ ${why}（剧本 ${String(reading.lines)} 行／旧格式 ${String(reading.legacy)}／坏行 ${String(reading.broken)}）`);
    if (reading.block === null) throw new Error(`段 ${reading.seg} 没打出块（${reading.reason}）——不继续，免得留下半套`);
  }

  const after = readJson(storeFile);
  const segs = (after.blocks ?? []).map((block) => `${String(block.seg)}(${String((block.entries ?? []).length)} 条)`);
  console.log(`[repack] 迁移后块：${String(segs.length)} 个 —— ${segs.join('、')}`);
}

main().catch((error) => {
  console.error(`[repack] 失败：${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
