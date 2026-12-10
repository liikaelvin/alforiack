#!/usr/bin/env node
/**
 * app/scripts/migrate-settlement-shards.mjs —— **结算账本 `steps.jsonl` 一次性切成按大小分片**（R45·G1 迁移）
 *
 * ## 它做什么（只做一次、可回滚）
 * 把**单文件** `<root>/steps.jsonl`（R45 前的写法：每次追加＝读整份＋整份原子重写）切成
 * `steps.0001.<日>.jsonl`、`steps.0002.<日>.jsonl`…（**每片 ≤ `SHARD_MAX_BYTES`＝8 MiB**），
 * 然后把原件改名保留为 `steps.jsonl.migrated`（**不删**）。
 *
 * ## 判据（任一不成立 ⇒ exit 1，且**不改原件**）
 * 1. **只认单文件 + 无分片的干净状态**：原件在、分片不在 ⇒ 迁移；分片在、原件不在 ⇒ 已迁移（幂等，什么都不做）；
 *    两者都在 ⇒ **不猜**（可能是回滚没做完），拒绝并点名（`--rollback` 或人工处置）。
 * 2. **逐字节等价**：迁移后按序拼接的分片文本与原件**逐字节相同** ⇒ 总字节、总行数、首行 md5、末行 md5 四项都必须相等。
 *    前两项相等但拼接不等（例如行内被改写）也判红。
 * 3. **可见性**：改名前先在副本上验证（分片写在同目录的 `.migrating` 临时目录？**不**——分片必须与逻辑路径同目录
 *    才能被 `listShards` 认出来；故做法是：写分片 → 读拼校验 → 通过才 rename 原件 → 再读一遍拼校验）。
 *    校验不通过 ⇒ 删掉本次写的分片、原件一字不动。
 * 4. **不劈行**：一行就是一个 JSONL 行；单行本身 > 8 MiB ⇒ 该行独占一片（不切开，切开就不是 JSONL 了）。
 * 5. **幂等**：重复调用第二次只报「已迁移，未改动」（不产生空分片、不动分片、不动 `.migrated`）。
 *
 * ## 回滚（`--rollback`）
 * 由分片按序拼回单文件 → 原子写回 `<root>/steps.jsonl` → 校验 md5 与 `.migrated` 相等 → 分片改名成
 * `<片名>.rolledback`（**不删**）。`.migrated` 保留不动（它是最后的底）。
 *
 * ## 用法
 *   node app/scripts/migrate-settlement-shards.mjs                 # 迁移真实运行态（app/runtime/settlement/steps.jsonl）
 *   node app/scripts/migrate-settlement-shards.mjs --dry-run       # 只算切成几片、每片多少字节，不写盘
 *   node app/scripts/migrate-settlement-shards.mjs --verify-only   # 只校验现状（不改盘）
 *   node app/scripts/migrate-settlement-shards.mjs --rollback      # 退回单文件
 *   node app/scripts/migrate-settlement-shards.mjs --file <path>   # 换目标（排障／副本上用）
 *   node app/scripts/migrate-settlement-shards.mjs --root <dir>
 * 退出码：0＝符合预期（迁移成功／已迁移／校验通过）；1＝判据不成立（原件未改）；2＝用法错。
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = (() => {
  const at = process.argv.indexOf('--root');
  return at === -1 ? fileURLToPath(new URL('../../', import.meta.url)) : process.argv[at + 1];
})();
const argOf = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 || process.argv[at + 1] === undefined ? fallback : process.argv[at + 1];
};
const hasFlag = (name) => process.argv.includes(`--${name}`);

const LOGICAL = (() => {
  const file = argOf('file', 'app/runtime/settlement/steps.jsonl');
  return file.startsWith('/') || /^[A-Za-z]:/.test(file) ? file : join(ROOT, file);
})();
const DIST = (file) => pathToFileURL(join(ROOT, 'app/dist', file)).href;

const md5 = (text) => createHash('md5').update(text, 'utf8').digest('hex');
const sha256 = (text) => createHash('sha256').update(text, 'utf8').digest('hex');
const bytesOf = (text) => Buffer.byteLength(text, 'utf8');
const rel = (p) => relative(ROOT, p).split('\\').join('/');

/** 行的切分：**保留每行自己的换行**（末行可能没有换行，照实保留 ⇒ 拼接才逐字节等价）。 */
function splitKeepEnds(text) {
  if (text === '') return [];
  const rows = [];
  let from = 0;
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\n') {
      rows.push(text.slice(from, i + 1));
      from = i + 1;
    }
  }
  if (from < text.length) rows.push(text.slice(from));
  return rows;
}

const linesOf = (text) => text.split('\n').filter((line) => line !== '');

/** 一份文本的读数（四项判据都从这里出）。 */
function statsOf(text) {
  const lines = linesOf(text);
  return {
    bytes: bytesOf(text),
    lines: lines.length,
    firstLineMd5: lines.length === 0 ? null : md5(lines[0]),
    lastLineMd5: lines.length === 0 ? null : md5(lines[lines.length - 1]),
    wholeMd5: md5(text),
    sha256: sha256(text),
  };
}

/** 原子写（`.tmp` → `rename` → 回读逐字校验）：与产品写口同一手法。 */
function writeTextAtomic(file, text) {
  const parent = dirname(file);
  if (!existsSync(parent)) mkdirSync(parent, { recursive: true });
  const tmp = `${file}.tmp`;
  try {
    writeFileSync(tmp, text, 'utf8');
    renameSync(tmp, file);
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp); } catch { /* 清理失败不掩盖原始错误 */ }
    throw new Error(`原子写失败（${file}）：${error instanceof Error ? error.message : String(error)}`);
  }
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`写后校验不一致（${file}）：落盘 ${String(bytesOf(back))} B ≠ 待写 ${String(bytesOf(text))} B`);
  return bytesOf(text);
}

/** 把全部分片按序号拼起来（**不经** `readShardedText`：迁移时原件还在，那个口会把原件也拼进来）。 */
const concatShards = (shards) => shards.map((shard) => readFileSync(shard.path, 'utf8')).join('');

function planShards(text, maxBytes) {
  const rows = splitKeepEnds(text);
  const plan = [];
  let current = { rows: [], bytes: 0 };
  for (const row of rows) {
    const rowBytes = bytesOf(row);
    // 当前片放不下这一行（且当前片非空）⇒ 收片、开新片。单行本身超上限 ⇒ 独占一片（不劈行）。
    if (current.rows.length > 0 && current.bytes + rowBytes > maxBytes) {
      plan.push(current);
      current = { rows: [], bytes: 0 };
    }
    current.rows.push(row);
    current.bytes += rowBytes;
  }
  if (current.rows.length > 0) plan.push(current);
  return plan.map((shard, index) => ({ seq: index + 1, text: shard.rows.join(''), bytes: shard.bytes, rows: shard.rows.length }));
}

function printHeader(mode) {
  console.log(`[migrate] mode=${mode}`);
  console.log(`[migrate] root=${ROOT}`);
  console.log(`[migrate] logical=${LOGICAL}（${rel(LOGICAL)}）`);
}

async function main() {
  const { SHARD_MAX_BYTES, SHARD_LEGACY_SUFFIX, listShards, readShardedText, shardFileName, utcDayKey } = await import(DIST('core/sharded-log.js'));
  const maxBytes = Number(argOf('max-bytes', String(SHARD_MAX_BYTES)));
  if (!(maxBytes > 0)) {
    console.error(`[migrate] --max-bytes 必须是正数：${String(argOf('max-bytes'))}`);
    return 2;
  }
  const legacyPath = LOGICAL;
  const backupPath = `${LOGICAL}${SHARD_LEGACY_SUFFIX}`;
  const mode = hasFlag('rollback') ? 'rollback' : hasFlag('verify-only') ? 'verify-only' : hasFlag('dry-run') ? 'dry-run' : 'migrate';
  printHeader(mode);
  console.log(`[migrate] 分片上限=${String(maxBytes)} B（${(maxBytes / 1024 / 1024).toFixed(2)} MiB）｜分片名=<基名>.<序号4位>.<YYYY-MM-DD>.jsonl｜备份后缀=${SHARD_LEGACY_SUFFIX}`);

  const hasLegacy = existsSync(legacyPath);
  const shards = listShards(legacyPath);
  console.log(`[migrate] 现状：单文件 ${hasLegacy ? `在（${String(statSync(legacyPath).size)} B）` : '不在'}；分片 ${String(shards.length)} 个${shards.length === 0 ? '' : `（${shards.map((shard) => `${basename(shard.path)}=${String(shard.bytes)}B`).join(' ')}）`}；备份 ${existsSync(backupPath) ? `在（${String(statSync(backupPath).size)} B）` : '不在'}`);

  /* ── 回滚：分片拼回单文件，校验 md5 与 .migrated 相等，分片改名 .rolledback ── */
  if (mode === 'rollback') {
    if (shards.length === 0) {
      console.error('[migrate] 回滚：没有分片 ⇒ 无从回滚（单文件已是回滚后状态？）');
      return hasLegacy ? 0 : 1;
    }
    if (hasLegacy) {
      console.error(`[migrate] 回滚：${rel(legacyPath)} 已存在 ⇒ 不覆盖（先人工确认哪一份是准的）`);
      return 1;
    }
    const joined = concatShards(shards);
    const joinedStats = statsOf(joined);
    console.log(`[migrate] 分片拼接：${String(joinedStats.bytes)} B／${String(joinedStats.lines)} 行／wholeMd5=${joinedStats.wholeMd5}`);
    if (existsSync(backupPath)) {
      const backupStats = statsOf(readFileSync(backupPath, 'utf8'));
      console.log(`[migrate] 备份读数：${String(backupStats.bytes)} B／${String(backupStats.lines)} 行／wholeMd5=${backupStats.wholeMd5}`);
      if (backupStats.wholeMd5 !== joinedStats.wholeMd5) {
        console.error('[migrate] 回滚：分片拼接与 .migrated **不是同一份内容** ⇒ 不写（不拿脏数据覆盖）');
        return 1;
      }
      console.log('[migrate] 校验：分片拼接 ≡ .migrated（wholeMd5 相等）');
    } else {
      console.log('[migrate] 注意：没有 .migrated 备份（分片就是唯一副本）⇒ 用分片拼接重建');
    }
    writeTextAtomic(legacyPath, joined);
    const restored = statsOf(readFileSync(legacyPath, 'utf8'));
    if (restored.wholeMd5 !== joinedStats.wholeMd5) {
      console.error('[migrate] 回滚后校验失败（单文件 md5 ≠ 分片拼接 md5）');
      return 1;
    }
    for (const shard of shards) renameSync(shard.path, `${shard.path}.rolledback`);
    console.log(`[migrate] 已回滚：${rel(legacyPath)} ${String(restored.bytes)} B／${String(restored.lines)} 行；分片 ${String(shards.length)} 个改名 *.rolledback（未删）`);
    console.log('MIGRATE ROLLBACK PASS');
    return 0;
  }

  /* ── verify-only：只校验现状（单文件或分片拼接），不改盘 ── */
  if (mode === 'verify-only' || (mode === 'migrate' && !hasLegacy && shards.length > 0)) {
    if (hasLegacy && shards.length > 0) {
      console.error('[migrate] 单文件与分片**同时存在** ⇒ 不猜哪一份是准的（回滚没做完？）；请人工确认后清掉其中一份');
      return 1;
    }
    if (!hasLegacy && shards.length === 0) {
      console.log('[migrate] 既没有单文件也没有分片（该账本还没有一行）⇒ 无需迁移');
      console.log('MIGRATE VERIFY PASS（空账本）');
      return 0;
    }
    if (hasLegacy) {
      const stats = statsOf(readFileSync(legacyPath, 'utf8'));
      console.log(`[migrate] 现状＝单文件：${String(stats.bytes)} B／${String(stats.lines)} 行／wholeMd5=${stats.wholeMd5}`);
      console.log('MIGRATE VERIFY PASS（尚未迁移）');
      return 0;
    }
    const joined = concatShards(shards);
    const stats = statsOf(joined);
    const viaPort = readShardedText(legacyPath);
    const portSame = md5(viaPort) === stats.wholeMd5;
    console.log(`[migrate] 现状＝分片：${String(shards.length)} 片；拼接 ${String(stats.bytes)} B／${String(stats.lines)} 行／wholeMd5=${stats.wholeMd5}`);
    console.log(`[migrate] 读口一致性（readShardedText ≡ 分片拼接）：${portSame ? '一致' : '**不一致**'}`);
    if (existsSync(backupPath)) {
      const backupStats = statsOf(readFileSync(backupPath, 'utf8'));
      const same = backupStats.wholeMd5 === stats.wholeMd5;
      console.log(`[migrate] 与备份 .migrated 逐字节等价：${same ? '是' : `**否**（备份 ${String(backupStats.bytes)} B／${String(backupStats.lines)} 行，分片拼接在迁移后已有新增行属正常；等价判定只在迁移当刻）`}`);
    } else {
      console.log('[migrate] 没有 .migrated 备份（分片是唯一副本）');
    }
    const ok = portSame;
    console.log(ok ? 'MIGRATE VERIFY PASS（分片）' : 'MIGRATE VERIFY FAIL（读口与分片拼接不一致）');
    return ok ? 0 : 1;
  }

  /* ── migrate ── */
  if (shards.length > 0) {
    console.error('[migrate] 单文件与分片同时存在 ⇒ 不猜（回滚没做完？）；先 --rollback 或人工处置');
    return 1;
  }
  if (!hasLegacy) {
    console.log('[migrate] 没有单文件 ⇒ 无需迁移（幂等：不建空分片）');
    console.log('MIGRATE NOOP（无单文件）');
    return 0;
  }
  const original = readFileSync(legacyPath, 'utf8');
  const before = statsOf(original);
  console.log(`[migrate] 迁移前（原件）：${String(before.bytes)} B／${String(before.lines)} 行／firstMd5=${String(before.firstLineMd5)}／lastMd5=${String(before.lastLineMd5)}／wholeMd5=${before.wholeMd5}`);
  if (original !== '' && !original.endsWith('\n')) {
    console.log('[migrate] 注意：原件末行没有换行符（照原样保留；分片写入时也不补）');
  }
  const plan = planShards(original, maxBytes);
  const day = utcDayKey(Math.floor(Date.now() / 1000));
  const baseName = basename(LOGICAL).endsWith('.jsonl') ? basename(LOGICAL).slice(0, -'.jsonl'.length) : basename(LOGICAL);
  const targetDir = dirname(LOGICAL);
  console.log(`[migrate] 切分计划：${String(plan.length)} 片（日期标签 ${day}＝迁移当天 UTC 日；序号定读序）`);
  for (const shard of plan) {
    console.log(`[migrate]   ${shardFileName(baseName, shard.seq, day)}  ${String(shard.bytes)} B  ${String(shard.rows)} 行  sha256=${sha256(shard.text).slice(0, 16)}…`);
  }
  if (mode === 'dry-run') {
    const sum = plan.reduce((acc, shard) => acc + shard.bytes, 0);
    const joined = plan.map((shard) => shard.text).join('');
    const sameAsOriginal = joined === original;
    console.log(`[migrate] dry-run：片子节合计=${String(sum)} B（原件 ${String(before.bytes)} B）｜拼接≡原件：${sameAsOriginal ? '是' : '**否**'}`);
    console.log(sameAsOriginal && sum === before.bytes ? 'MIGRATE DRY-RUN PASS' : 'MIGRATE DRY-RUN FAIL');
    return sameAsOriginal && sum === before.bytes ? 0 : 1;
  }

  // 1) 写分片（逐片原子写；写完先在**不改名前**读拼校验）
  const written = [];
  try {
    for (const shard of plan) {
      const path = join(targetDir, shardFileName(baseName, shard.seq, day));
      writeTextAtomic(path, shard.text);
      written.push({ path, seq: shard.seq, bytes: shard.bytes, rows: shard.rows });
    }
  } catch (error) {
    for (const w of written) { try { rmSync(w.path, { force: true }); } catch { /* 清理失败不掩盖原始错误 */ } }
    console.error(`[migrate] 写分片失败 ⇒ 已回删本次写的分片、原件未动：${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
  const listedAfterWrite = listShards(LOGICAL);
  const joinedBeforeRename = concatShards(listedAfterWrite);
  const midStats = statsOf(joinedBeforeRename);
  console.log(`[migrate] 写完 ${String(written.length)} 片、未改名前读拼：${String(midStats.bytes)} B／${String(midStats.lines)} 行／wholeMd5=${midStats.wholeMd5}`);
  if (joinedBeforeRename !== original) {
    for (const w of written) { try { rmSync(w.path, { force: true }); } catch { /* 同上 */ } }
    console.error('[migrate] 读拼 ≠ 原件 ⇒ 判据 R2 不成立；已回删本次写的分片、原件一字未动');
    return 1;
  }
  console.log('[migrate] 读拼 ≡ 原件（逐字节）⇒ 允许改名原件');

  // 2) 原件留成备份 `.migrated`（**不删内容**）
  //    - 备份不在 ⇒ 原件改名成备份（迁移前状态）；
  //    - 备份在且与原件**逐字节相同** ⇒ 抹掉原件名（内容已在备份里，也已在分片里）——这是「回滚过一次、
  //      又要再迁移」的合法路径，不制造第二份文件名；
  //    - 备份在且内容不同 ⇒ **不猜**（哪份是准的说不清），回删分片、原件不动。
  if (existsSync(backupPath)) {
    const backupText = readFileSync(backupPath, 'utf8');
    if (backupText !== original) {
      for (const w of written) { try { rmSync(w.path, { force: true }); } catch { /* 同上 */ } }
      console.error(`[migrate] ${rel(backupPath)} 已存在且与原件**不同** ⇒ 不覆盖、不猜（先人工确认哪份是准的）；已回删本次写的分片`);
      return 1;
    }
    rmSync(legacyPath, { force: true });
    console.log(`[migrate] 备份已存在且与原件逐字节相同 ⇒ 抹掉原件名（内容仍在 ${rel(backupPath)} 与分片里）`);
  } else {
    renameSync(legacyPath, backupPath);
    console.log(`[migrate] 原件已改名保留：${rel(backupPath)}（${String(statSync(backupPath).size)} B）`);
  }

  // 3) 改名后经**唯一读口**再核一遍（此时 readShardedText 只会拼分片）
  const viaPort = readShardedText(LOGICAL);
  const after = statsOf(viaPort);
  console.log(`[migrate] 迁移后（读口 readShardedText）：${String(after.bytes)} B／${String(after.lines)} 行／firstMd5=${String(after.firstLineMd5)}／lastMd5=${String(after.lastLineMd5)}／wholeMd5=${after.wholeMd5}`);
  const rows = [
    ['总字节', before.bytes, after.bytes],
    ['总行数', before.lines, after.lines],
    ['首行 md5', before.firstLineMd5, after.firstLineMd5],
    ['末行 md5', before.lastLineMd5, after.lastLineMd5],
    ['全文 md5', before.wholeMd5, after.wholeMd5],
  ];
  let ok = true;
  console.log('[migrate] ── 判据 ├ 迁移前 │ 迁移后 ──');
  for (const [name, a, b] of rows) {
    const same = a === b;
    ok = ok && same;
    console.log(`[migrate]   ${same ? 'ok ' : 'RED'} ${String(name).padEnd(8)} ├ ${String(a)} │ ${String(b)}`);
  }
  if (!ok) {
    console.error('[migrate] 判断失败：迁移前后读数不等（原件在于 .migrated，可按 rollback.md 退回）');
    console.error('MIGRATE FAIL');
    return 1;
  }
  const sizes = listShards(LOGICAL).map((shard) => ({ name: basename(shard.path), bytes: shard.bytes }));
  const maxShard = sizes.reduce((acc, s) => Math.max(acc, s.bytes), 0);
  console.log(`[migrate] 分片清单：${sizes.map((s) => `${s.name}=${String(s.bytes)}B`).join('  ')}`);
  console.log(`[migrate] 单片上限 ${String(maxBytes)} B；实际最大片 ${String(maxShard)} B（${(maxShard / 1024 / 1024).toFixed(2)} MiB）⇒ ${maxShard <= maxBytes ? '未越界' : '**越界**'}`);
  console.log(`MIGRATE PASS ${String(plan.length)} 片／${String(after.lines)} 行／${String(after.bytes)} B`);
  return ok && maxShard <= maxBytes ? 0 : 1;
}

main().then((code) => process.exit(code)).catch((error) => {
  console.error(`[migrate] 抛错：${error instanceof Error ? `${error.message}\n${error.stack ?? ''}` : String(error)}`);
  process.exit(1);
});
