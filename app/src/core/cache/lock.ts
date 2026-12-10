/**
 * core/cache/lock.ts —— **片区／游标的进程级互斥**（P1 补件）
 *
 * ## 为什么需要（口径来源：核验方退单，不是我方自设）
 * `partition.put`／`dropExpired` 是「读整文件 → 追加或筛 → 整体重写」，**无互斥**：
 *   - 两个进程同时写同一片区 ⇒ **静默丢条目**（核验读数：同一文件 `entries` 由 4 变 2，13/14/15/16 消失）；
 *   - 游标同理会被后来者**踩回去**（核验读数：`cursor.json` seq 由 16 之后回退到 10）。
 * 本件把「一次读-改-写」包进一把**跨进程**锁：拿到锁才能动文件；拿不到就**真报错**，
 * 既不静默双写，也不阻塞等待（同步 fs 里等＝空转，本件不做）。
 *
 * ## 协议：先建后扫（不留「建了还没写 pid」的空窗）
 * 锁＝同目录下一个**把 pid 写进文件名**的文件 `<target>.lock.<pid>`（文件名原子可见，无需写内容）：
 *   1. 先建自己的锁文件（`open` 用 `wx`，目标已存在即失败 ⇒ 这次不看）；
 *   2. 再扫同目录的 `<target>.lock.*`：除自己外——
 *      - 持有者 **pid 还活着** ⇒ 删自己的锁、**抛 `CacheError`**（这就是「单进程独占」的拒绝口径）；
 *      - 持有者 **pid 已死** ⇒ 删掉那条陈锁（陈锁判定只靠 pid 存活，**不需要超时阈值**）；
 *   3. 活干完（含抛错）删自己的锁文件。
 * 两个进程都「先建后扫」⇒ 至少一方会看到另一方并让路，不会双双写进同一个文件。
 *
 * ## 数值纪律
 * 本件**没有任何数值阈值**：不设等待时长、不设重试次数、不设陈锁超时；也不取钟。
 * 唯一判据是「文件是否存在」与「pid 是否存活」。
 */

import { openSync, closeSync, rmSync, writeSync } from 'node:fs';
import { NODE_IO, type AtomicIo } from './atomic.js';
import { cacheFail } from './types.js';

// `app/` 无 `@types/node`：按同仓写法就地补声明（同 `main.ts` 的 `renameSync`、`atomic.ts` 的 `readdirSync`）。
declare module 'node:fs' {
  export function openSync(path: string, flags: 'wx'): number;
  export function writeSync(fd: number, text: string, encoding: 'utf8'): void;
  export function closeSync(fd: number): void;
}

/** 全局 `process`（Node 自带；`adapters/node-builtins.d.ts` 未声明本件用到的两样，故本件自declare）。 */
declare const process: {
  readonly pid: number;
  readonly kill: (pid: number, signal: number) => boolean;
};

/** 一个已持有的锁（`path` 为锁文件路径；`release` 幂等）。 */
export interface FileLock {
  readonly path: string;
  readonly released: () => boolean;
  readonly release: () => void;
}

/** 锁文件后缀前缀：`<target>.lock.<pid>`（`pid` 直接进文件名，创建即"声明持有者"）。 */
const LOCK_PREFIX = '.lock.';

const parentOf = (file: string): string => {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut > 0 ? file.slice(0, cut) : '';
};

const baseOf = (file: string): string => {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut >= 0 ? file.slice(cut + 1) : file;
};

/** pid 是否还活着（`kill(pid, 0)`：ESRCH＝已死；EPERM＝活着但无权限）。 */
function isAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    const code = (error as { readonly code?: unknown }).code;
    return code !== 'ESRCH';
  }
}

/** 从锁文件名里取 pid（`<base>.lock.<pid>`）；取不出 ⇒ `null`（当作无法判定的陈锁）。 */
function pidOfLock(name: string, base: string): number | null {
  const head = `${base}${LOCK_PREFIX}`;
  if (!name.startsWith(head)) return null;
  const text = name.slice(head.length);
  if (!/^[0-9]+$/u.test(text)) return null;
  const pid = Number.parseInt(text, 10);
  return Number.isSafeInteger(pid) && pid > 0 ? pid : null;
}

/** 本进程已持有的目标（同一个目标被嵌套取用时不再建第二把锁，直接给一个空放行）。 */
const heldDepth = new Map<string, number>();

/**
 * 取锁：**建自己的锁文件 → 扫同目录竞争锁 → 别人的 pid 活着就抛**。
 * 抛出的错原文以 `[cache] 并发写被拒：` 起头（调用方与核验方都按这段原文判「拒绝」而不是「静默丢了」）。
 */
export function acquireFileLock(target: string, io: AtomicIo = NODE_IO): FileLock {
  const depth = heldDepth.get(target) ?? 0;
  if (depth > 0) {
    // 同一进程、同一目标的重入：本进程已经持有，直接放行（释放由最外层负责）
    heldDepth.set(target, depth + 1);
    return {
      path: `${target}${LOCK_PREFIX}${String(process.pid)}`,
      released: () => true,
      release: () => {
        const now = heldDepth.get(target) ?? 1;
        if (now <= 1) heldDepth.delete(target); else heldDepth.set(target, now - 1);
      },
    };
  }

  const parent = parentOf(target);
  if (parent !== '' && !io.existsSync(parent)) io.mkdirSync(parent, { recursive: true });
  const lockPath = `${target}${LOCK_PREFIX}${String(process.pid)}`;
  // 先建：文件名里带 pid ⇒ "谁持有"在创建那一刻就是可见的，没有「有文件但空内容」的空窗
  const fd = openSync(lockPath, 'wx');
  try {
    writeSync(fd, `${String(process.pid)}\n`, 'utf8');
  } finally {
    closeSync(fd);
  }

  let released = false;
  const release = (): void => {
    if (released) return;
    released = true;
    heldDepth.delete(target);
    try { io.rmSync(lockPath, { force: true }); } catch { /* 释放失败不掩盖调用方的原始结果 */ }
  };

  // 后扫：同目录里除自己外的 `<base>.lock.*` 都是竞争者
  const base = baseOf(target);
  let rivals: readonly string[] = [];
  try {
    rivals = io.readdirSync(parent === '' ? '.' : parent);
  } catch (error) {
    release();
    throw new Error(`[cache] 取锁失败（扫目录 ${parent}）：${error instanceof Error ? error.message : String(error)}`);
  }
  for (const name of rivals) {
    if (!name.startsWith(`${base}${LOCK_PREFIX}`)) continue;
    if (name === baseOf(lockPath)) continue;
    const pid = pidOfLock(name, base);
    const rivalPath = `${parent === '' ? '.' : parent}/${name}`;
    if (pid === null) {
      // 名字里取不出 pid：无法判定持有者是否还活着 ⇒ 当陈锁删掉（本件自己的锁永远带 pid，取不出即非本件所建）
      try { io.rmSync(rivalPath, { force: true }); } catch { /* 删不掉就让后面的写入自己报错 */ }
      continue;
    }
    if (isAlive(pid)) {
      release();
      cacheFail(`并发写被拒：${base} 正被 pid ${String(pid)} 持有（唯一通道＝单进程独占：不同进程不许同写一份缓存／游标；本次不写、不等待）`);
    }
    // pid 已死：陈锁，删掉后继续
    try { io.rmSync(rivalPath, { force: true }); } catch { /* 同上 */ }
  }

  heldDepth.set(target, 1);
  return { path: lockPath, released: () => released, release };
}

/** 持锁执行一段同步读-改-写；无论抛不抛都释放（异常原样上抛，不吞）。 */
export function withFileLock<T>(target: string, run: () => T, io: AtomicIo = NODE_IO): T {
  const lock = acquireFileLock(target, io);
  try {
    return run();
  } finally {
    lock.release();
  }
}
