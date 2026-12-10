/**
 * core/cache/index.ts —— **共享缓存层出口**（A2 新件；五个面：条目格式／原子写／片区／过期丢弃／小抄重建）
 *
 * 口径与依据见各分件文件头：`types.ts`（条目四键）、`atomic.ts`（`.tmp`→`rename`＋回读校验）、
 * `partition.ts`（owner 越界抛、按年龄丢弃、读-改-写走 `lock.ts` 的跨进程锁）、
 * `slip-rebuild.ts`（从 `turns/` 重建小抄）、
 * `disk-port.ts`（P1：把上面几件接成 main 的缓存端口，真落盘到 `app/runtime/cache/<owner>.json`）。
 * 本件只做转出，不含逻辑、不含数值。
 */

export { CACHE_ROOT, CACHE_MAX_AGE_SECONDS, createDiskCachePort } from './disk-port.js';
export type { CacheSweep, DiskCacheDeps, DiskCachePort } from './disk-port.js';
export { CACHE_ENTRY_SCHEMA, CACHE_FILE_SCHEMA, assertEntry, cacheFail, entryOf } from './types.js';
export type { CacheEntry, CachePartitionFile, CacheTrace } from './types.js';
export { NODE_IO, readJsonFile, writeJsonAtomic } from './atomic.js';
export type { AtomicIo, AtomicWrite } from './atomic.js';
export { CacheError, CacheOwnerError, openPartition, partitionFile, readPartition } from './partition.js';
export type { CachePartition, DropResult } from './partition.js';
export { acquireFileLock, withFileLock } from './lock.js';
export type { FileLock } from './lock.js';
export { rebuildAtomsFromTurns } from './slip-rebuild.js';
export type { SlipRebuild } from './slip-rebuild.js';
