#!/usr/bin/env node
/**
 * app/scripts/fingerprint.mjs —— 缓存片区的**两层指纹**比较器（H39-E 仪器，收编自 `_tmp/h39E/fingerprint.mjs`）
 *
 * ## 出处与收编
 * 原件 `_tmp/h39E/fingerprint.mjs`（sha256 前 12＝`acb914a2e609`），H39-E 审计现场用它判
 * 「同一 (锚点, now) 算两遍，`data` 指纹逐字相同」。本件**逐字保留算法**，只改三处注释性文字
 * （文件名／用法行／出处），不改判据、不加开关。
 *
 * 用途：比较**两条隔离副本**的缓存落点（各含 `runtime/cache/*.json`），给出
 *   - `whole`   ＝ 整份片区文件字节的 sha256（含 `trace`／`created`）
 *   - `payload` ＝ 每个 entry **去掉 `trace` 与 `created`** 后、键名排序的规范 JSON 的 sha256（含 `owner`／`data`）
 * 判据用的是 **`payload` 层**：`created` 是「条目落盘时刻」（`core/cache/types.ts` 的字段语义注释），
 * 活墙钟下逐轮变化，**不参与幂等比较**；`payload` 层不同则**点名第一个不同的键路径**（深度遍历，先到先报）。
 *
 * ## 用法
 *   node app/scripts/fingerprint.mjs <runA 目录> <runB 目录> [--latest]
 *   每个参数是**运行根**（下面取 `<dir>/runtime/cache/*.json`）；`--latest` 只比末条 entry。
 * 退出码：全部同 ⇒ 0；任一处不同 ⇒ 1；比较不出／读不动 ⇒ 2。
 * 本件**只读**两个目录，不写盘。
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const short = (hex) => hex.slice(0, 12);

function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value).sort()) out[key] = canonical(value[key]);
    return out;
  }
  return value;
}

function payloadOf(file, latestOnly) {
  const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(parsed.entries)) throw new Error(`${file} 的 entries 不是数组`);
  const source = latestOnly ? parsed.entries.slice(-1) : parsed.entries;
  const stripped = source.map((entry) => {
    const copy = { ...entry };
    delete copy.trace;
    delete copy.created;
    return copy;
  });
  return stripped;
}

/** 深度找第一处不同；返回 ['entries[0].data.at', aVal, bVal] 或 null。 */
function firstDiff(a, b, prefix) {
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.min(a.length, b.length);
    for (let i = 0; i < n; i += 1) {
      const hit = firstDiff(a[i], b[i], `${prefix}[${i}]`);
      if (hit !== null) return hit;
    }
    if (a.length !== b.length) return [`${prefix}.length`, a.length, b.length];
    return null;
  }
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
    for (const key of keys) {
      const hit = firstDiff(a[key], b[key], `${prefix}.${key}`);
      if (hit !== null) return hit;
    }
    return null;
  }
  if (JSON.stringify(a) !== JSON.stringify(b)) return [prefix, a, b];
  return null;
}

function main() {
  const argv = process.argv.slice(2);
  const latestOnly = argv.includes('--latest');
  const [dirA, dirB] = argv.filter((item) => item !== '--latest');
  if (dirA === undefined || dirB === undefined) {
    console.error('用法：node app/scripts/fingerprint.mjs <runA 目录> <runB 目录> [--latest]');
    process.exit(2);
  }
  const cacheOf = (dir) => path.join(dir, 'runtime', 'cache');
  let filesA;
  let filesB;
  try {
    filesA = fs.readdirSync(cacheOf(dirA)).filter((name) => name.endsWith('.json')).sort();
    filesB = fs.readdirSync(cacheOf(dirB)).filter((name) => name.endsWith('.json')).sort();
  } catch (error) {
    console.error(`读不动缓存目录（要 <dir>/runtime/cache）：${error instanceof Error ? error.message : String(error)}`);
    process.exit(2);
  }
  if (filesA.join(',') !== filesB.join(',')) {
    console.error(`片区清单不同：${filesA.join(',')} ≠ ${filesB.join(',')}`);
    process.exit(1);
  }

  let different = 0;
  const rows = [];
  for (const name of filesA) {
    const fileA = path.join(cacheOf(dirA), name);
    const fileB = path.join(cacheOf(dirB), name);
    const rawA = fs.readFileSync(fileA);
    const rawB = fs.readFileSync(fileB);
    const wholeA = sha(rawA);
    const wholeB = sha(rawB);
    const payloadA = JSON.stringify(canonical(payloadOf(fileA, latestOnly)));
    const payloadB = JSON.stringify(canonical(payloadOf(fileB, latestOnly)));
    const pA = sha(payloadA);
    const pB = sha(payloadB);
    const payloadSame = pA === pB;
    let diffPath = null;
    if (!payloadSame) diffPath = firstDiff(payloadOf(fileA, latestOnly), payloadOf(fileB, latestOnly), 'entries');
    if (!payloadSame || wholeA !== wholeB) different += 1;
    rows.push({
      file: name,
      whole: wholeA === wholeB ? `同 ${short(wholeA)}` : `不同 ${short(wholeA)}/${short(wholeB)}`,
      payload: payloadSame ? `同 ${short(pA)}` : `不同 ${short(pA)}/${short(pB)}`,
      firstDiff: diffPath === null ? '-' : `${diffPath[0]}（A=${JSON.stringify(diffPath[1])} B=${JSON.stringify(diffPath[2])}）`,
    });
  }

  console.log(`A=${dirA}`);
  console.log(`B=${dirB}`);
  for (const row of rows) console.log(`| ${row.file} | ${row.whole} | ${row.payload} | ${row.firstDiff} |`);
  console.log(`FILES=${rows.length} DIFFERENT=${different}`);
  process.exit(different === 0 ? 0 : 1);
}

main();
