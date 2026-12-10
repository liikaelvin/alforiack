/**
 * core/sharded-log.ts —— **只增行日志的按大小分片**（G1／R45）
 *
 * ## 它挡什么
 * 「一份 `steps.jsonl` 长到 20.2 MiB，而每次追加都是『读整份 → 拼一行 → 整份原子重写 → 回读校验』」
 * ⇒ 单行写成本线性于文件体积，闸门里一轮结算要把整份文件重写几百遍，跑到门禁看门狗超时都没完。
 *
 * ## 口径（**决定：按大小分片**，见 `app/reports/REVIEW-R45-gate-shard.md`）
 * - **单文件封顶 `SHARD_MAX_BYTES`（8 MiB）**；下一行放不下就**滚动**到下一个分片。
 * - **崩溃安全不变**：仍是「读当前分片全文 ＋ 接上这一行 → `.tmp` → `rename` → 回读逐字校验」，
 *   只是把「全文」从整份日志降到**当前分片**。已封存的分片（序号更小）按不变量**只读不写**。
 * - **分片名**：`<逻辑名去 .jsonl>.<序号 4 位>.<YYYY-MM-DD>.jsonl`，例：`steps.0001.2026-11-20.jsonl`。
 *   序号定**读序**（不靠文件名排序／日期排序）；日期段只是「建片那天」的标签（UTC 日），不参与排序。
 * - **读取口唯一**：`readShardedText()` —— 旧单文件（若还在）在前，其后按序号拼全部分片。
 *   任何消费该日志的地方（迁移校验、`scripts/soak.mjs` 的尾巴读数）都走这一个口，不许各读各的。
 * - **幂等**：分片只在「真要写一行」的同一动作里创建，绝不先建空片；重复调用不会留下空分片。
 *
 * ## 为什么写入只读当前分片（而不是"跨分片读全再拼"）
 * 分片的**不变量**是「序号更小的分片已封存、不再写」⇒ 追加只可能落在最后一个分片。
 * 若追加时也把历史分片读进来重写，就把 O(总量) 的成本又搬回来了 —— 那正是本件要挡的病。
 * 「读全」由 `readShardedText()` 负责（消费侧）；写入侧读**当前分片**（生产侧）。两边是同一份分片集合。
 *
 * ## 边界（照实登记）
 * - 单行本身 > `SHARD_MAX_BYTES` ⇒ 该行独占一个分片（不劈行：劈了就不是 JSONL 了）；此后再写滚动到下一片。
 * - 旧单文件 `<逻辑名>.jsonl` 若仍在（迁移前／回滚后）⇒ 写入仍落在旧单文件上（不自动分片）：
 *   分片要从**迁移脚本**一次性切开（`app/scripts/migrate-settlement-shards.mjs`），避免"写一半才切"的裂缝。
 * - `SHARD_MAX_BYTES` 是**分片上限**，不是判据阈值；改它只影响滚动点，不影响行内容。
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, basename } from 'node:path';

// 本仓 `node:fs`／`node:path` 的类型声明是**按需就地补**的（先例：`core/cache/slip-rebuild.ts` 补
// `readdirSync(path: string)`、`adapters/draft-store.ts` 补 `renameSync`）——`adapters/node-builtins.d.ts` 只声明
// 「实际用到的形状」，`statSync`／`basename`／不带 `withFileTypes` 的 `readdirSync` 都不在其中。
// 本件**不改公共 d.ts**（那是别的单的写域），只在自己这一格补齐要用的三个形状。
declare module 'node:fs' {
  export interface ShardStat { readonly size: number; isFile(): boolean }
  export function statSync(path: string): ShardStat;
  export function readdirSync(path: string): readonly string[];
}
declare module 'node:path' {
  export function basename(path: string): string;
}

/**
 * **UTF-8 字节数**（不引 `Buffer`：`tsconfig` 的 `types: []` 里没有 `@types/node`，
 * 同仓先例 `core/init/vault-init.ts`「不引 `Buffer`」）。
 * 分片上限按**字节**算（不是字符数）：这一格必须与落盘字节一致，否则 8 MiB 封顶不成立。
 */
export function utf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      // 代理对（增补平面字符）：一个字符 4 字节，占两个 UTF-16 单元
      bytes += 4;
      i += 1;
    } else bytes += 3;
  }
  return bytes;
}

/** 单个分片的上限（8 MiB）。 */
export const SHARD_MAX_BYTES = 8 * 1024 * 1024;
/** 迁移时旧单文件改名保留的后缀（原件备份）。 */
export const SHARD_LEGACY_SUFFIX = '.migrated';

/** 逻辑路径（`…/steps.jsonl`）→ 分片基名（`…/steps`）。 */
function shardBaseOf(logicalPath: string): string {
  return logicalPath.endsWith('.jsonl') ? logicalPath.slice(0, -'.jsonl'.length) : logicalPath;
}

/** 分片文件名（不含目录）：`steps.0001.2026-11-20.jsonl`。 */
export function shardFileName(baseName: string, seq: number, day: string): string {
  return `${baseName}.${String(seq).padStart(4, '0')}.${day}.jsonl`;
}

/** epoch 秒 → UTC 日键 `YYYY-MM-DD`（**只作分片名标签**，不是日切口径 `dayKeyAt`）。 */
export function utcDayKey(epochSeconds: number): string {
  return new Date(epochSeconds * 1000).toISOString().slice(0, 10);
}

export interface ShardEntry {
  /** 绝对/相对路径（与逻辑路径同目录）。 */
  readonly path: string;
  /** 序号（读序：越小越早）。 */
  readonly seq: number;
  /** 名字里的日期段（建片那天的 UTC 日；只是标签）。 */
  readonly day: string;
  readonly bytes: number;
}

/** 该逻辑日志的全部分片（按序号升序）。不存在 ⇒ 空数组（不抛）。 */
export function listShards(logicalPath: string): readonly ShardEntry[] {
  const base = shardBaseOf(logicalPath);
  const dir = dirname(logicalPath);
  const prefix = `${basename(base)}.`;
  let names: readonly string[];
  try {
    names = readdirSync(dir);
  } catch {
    return [];
  }
  const rows: ShardEntry[] = [];
  for (const name of names) {
    if (!name.startsWith(prefix) || !name.endsWith('.jsonl')) continue;
    const middle = name.slice(prefix.length, name.length - '.jsonl'.length);
    const parts = middle.split('.');
    if (parts.length !== 2) continue;
    const [seqText, day] = parts;
    if (!/^\d{4}$/.test(seqText ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(day ?? '')) continue;
    const path = `${dir === '' ? '' : `${dir}/`}${name}`;
    let bytes = 0;
    try {
      bytes = statSync(path).size;
    } catch {
      continue;
    }
    rows.push({ path, seq: Number(seqText), day: day as string, bytes });
  }
  rows.sort((a, b) => a.seq - b.seq);
  return rows;
}

/** 当前（最后一个）分片；没有 ⇒ `null`。 */
export function currentShard(logicalPath: string): ShardEntry | null {
  const shards = listShards(logicalPath);
  return shards.length === 0 ? null : shards[shards.length - 1]!;
}

/** 旧单文件是否还在（迁移前／回滚后 / 从未分片）。 */
export function hasLegacyFile(logicalPath: string): boolean {
  return existsSync(logicalPath) && statSync(logicalPath).isFile();
}

/**
 * **读口**：旧单文件（若在）在前 ＋ 全部分片按序号拼全。
 * 不存在任何分片也没有旧单文件 ⇒ `''`（不抛：只增日志的"还没有一行"是合法状态）。
 */
export function readShardedText(logicalPath: string): string {
  const chunks: string[] = [];
  if (hasLegacyFile(logicalPath)) chunks.push(readFileSync(logicalPath, 'utf8'));
  for (const shard of listShards(logicalPath)) chunks.push(readFileSync(shard.path, 'utf8'));
  return chunks.join('');
}

/** 读数：分片清单（名字／序号／字节）。给报告与迁移校验用，不参与判定。 */
export function shardSummary(logicalPath: string): readonly { readonly name: string; readonly seq: number; readonly day: string; readonly bytes: number }[] {
  return listShards(logicalPath).map((shard) => ({ name: basename(shard.path), seq: shard.seq, day: shard.day, bytes: shard.bytes }));
}

/**
 * 原子写文本（与 `core/main.ts:writeTextAtomic` **同一手法**：`.tmp`→`rename`→回读逐字校验）。
 * 分层约束（`check-layers` L-R5）不许 core 库 import 装配层 `main.ts` ⇒ 这里保留同一份实现（两份逐字同算法）。
 * 失败：清掉 `.tmp` 后原样上抛（不吞）。
 */
function writeTextAtomicLocal(file: string, text: string): number {
  const parent = dirname(file);
  if (parent !== '' && parent !== '.' && !existsSync(parent)) mkdirSync(parent, { recursive: true });
  const tmp = `${file}.tmp`;
  try {
    writeFileSync(tmp, text, 'utf8');
    renameSync(tmp, file);
  } catch (error) {
    try { if (existsSync(tmp)) rmSync(tmp); } catch { /* 清理失败不掩盖原始错误 */ }
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`[sharded-log] 原子写失败（${file}）：${message}`);
  }
  const back = readFileSync(file, 'utf8');
  if (back !== text) throw new Error(`[sharded-log] 写后校验不一致（${file}）：落盘 ${String(back.length)} 字符 ≠ 待写 ${String(text.length)} 字符`);
  return text.length;
}

export interface AppendShardOptions {
  /** 分片上限；缺省 `SHARD_MAX_BYTES`。 */
  readonly maxBytes?: number;
  /** 建新片写的日期标签（`YYYY-MM-DD`）；缺省取 `nowEpochSeconds` 的 UTC 日。 */
  readonly day?: string;
  /** 建新片时的时刻（用于日期标签）；缺省 `0`（⇒ `1970-01-01`，不静默取墙钟：调用方必须给依据）。 */
  readonly nowEpochSeconds?: number;
}

/**
 * **追加一行**到该逻辑日志的当前分片；当前分片放不下这一行 ⇒ 先滚动到下一个分片。
 * 返回 `{ path, chars, shardSeq, rolled }`（`path` ＝ 真正写进去的那个分片；`chars` ＝ **该分片**的落盘字符数，
 * 与 `writeTextAtomic` 同口径；不再是整份日志的长度）。
 *
 * 幂等：不 append 就不建片；分片切换本身只是"选目标"，重复调用同一行仍是重复追加（append 语义，不改）。
 */
export function appendShardedLine(logicalPath: string, line: string, options: AppendShardOptions = {}): { readonly path: string; readonly chars: number; readonly shardSeq: number; readonly rolled: boolean; readonly shardBytes: number } {
  const maxBytes = options.maxBytes ?? SHARD_MAX_BYTES;
  if (!(maxBytes > 0) || !Number.isFinite(maxBytes)) throw new Error(`[sharded-log] maxBytes 必须是正有限数：${String(maxBytes)}`);
  if (line.includes('\n')) throw new Error('[sharded-log] appendShardedLine 只接受"一行"（行内不许有换行）');
  const day = options.day ?? utcDayKey(options.nowEpochSeconds ?? 0);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw new Error(`[sharded-log] day 必须是 YYYY-MM-DD：${JSON.stringify(day)}`);

  const payload = `${line}\n`;
  const payloadBytes = utf8Bytes(payload);
  const base = shardBaseOf(logicalPath);
  const dir = dirname(logicalPath);
  const baseName = basename(base);

  const legacyOnly = hasLegacyFile(logicalPath) && listShards(logicalPath).length === 0;
  if (legacyOnly) {
    // 迁移前的单文件：写入仍落在它身上（不自动分片 —— 切分只由迁移脚本一次性做，避免"写一半才切"的裂缝）。
    const previous = readFileSync(logicalPath, 'utf8');
    const chars = writeTextAtomicLocal(logicalPath, `${previous}${payload}`);
    return { path: logicalPath, chars, shardSeq: 0, rolled: false, shardBytes: utf8Bytes(`${previous}${payload}`) };
  }

  let target = currentShard(logicalPath);
  let rolled = false;
  if (target !== null) {
    // 当前分片非空且"再放一行就超上限" ⇒ 滚动（空片不滚：不制造空分片）
    if (target.bytes > 0 && target.bytes + payloadBytes > maxBytes) {
      const nextSeq = target.seq + 1;
      target = { path: `${dir === '' ? '' : `${dir}/`}${shardFileName(baseName, nextSeq, day)}`, seq: nextSeq, day, bytes: 0 };
      rolled = true;
    }
  } else {
    const nextSeq = 1;
    target = { path: `${dir === '' ? '' : `${dir}/`}${shardFileName(baseName, nextSeq, day)}`, seq: nextSeq, day, bytes: 0 };
    rolled = true;
  }

  // 崩溃安全：读**当前分片**全文 → 接上这一行 → 原子整份重写（旧行字节不变）
  const previous = existsSync(target.path) ? readFileSync(target.path, 'utf8') : '';
  const chars = writeTextAtomicLocal(target.path, `${previous}${payload}`);
  return { path: target.path, chars, shardSeq: target.seq, rolled, shardBytes: utf8Bytes(`${previous}${payload}`) };
}

/**
 * **追加一段原文**（可多行，行尾由调用方保证）到当前分片；每行单独过滚动判定。
 * 给「写口一次给一段」的调用点用（`MainIo.writeText(mode='append')` 的 text 自带 `\n`）。
 */
export function appendShardedText(logicalPath: string, text: string, options: AppendShardOptions = {}): { readonly path: string; readonly chars: number; readonly shardSeq: number; readonly rolled: boolean; readonly shardBytes: number } {
  if (text === '') {
    // 空串：不写盘、不建片（幂等），回交当前分片的读数（没有片就回 `path=''`）
    const current = currentShard(logicalPath);
    return { path: current?.path ?? '', chars: 0, shardSeq: current?.seq ?? 0, rolled: false, shardBytes: current?.bytes ?? 0 };
  }
  const lines = text.endsWith('\n') ? text.slice(0, -1).split('\n') : text.split('\n');
  let last = { path: '', chars: 0, shardSeq: 0, rolled: false, shardBytes: 0 };
  for (const line of lines) last = appendShardedLine(logicalPath, line, options);
  return last;
}
