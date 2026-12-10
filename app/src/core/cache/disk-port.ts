/**
 * core/cache/disk-port.ts —— **把 A2 缓存层接成 main 的 `CachePort`，并且真落盘**（P1 新件）
 *
 * ## 出处（口径不是本文件自拟）
 * - 批任务 P1：「每信号后落盘缓存（原子写）；模块产出只进片区；持久层只写断面/记忆库/归档；超 7 天清」。
 * - A2 既有件：`types.ts`（条目四键 `{trace,owner,created,data}`）、`atomic.ts`（`.tmp`→`rename`＋回读校验）、
 *   `partition.ts`（`<root>/<owner>.json`、owner 越界抛、`now - created > maxAge` 丢弃）。
 *
 * ## 落点（产品路径，工作区根相对）
 * `<root>/<owner>.json`，`root` 缺省 `app/runtime/cache`（见 `CACHE_ROOT`）；一个模块＝一个片区文件。
 * 条目形状**不另立**：一律 `entryOf(...)`（A2 四键），`trace` 来自信号 trace（谁触发／何时／同刻序号），
 * `created` 取**同一条 `trace.at`**（〔H39·FB·B3〕改前是端口再读一次钟，见下）。
 *
 * ## 〔H39·FB·B3〕一条记录只有一个时刻
 * 改前：`created = deps.now()`（`disk-port.ts:124`）——`trace.at` 由 main 给、`created` 是端口**再读一口钟**，
 *   于是同一条条目上出现两个时刻（审计 `h39-B.md` B3 实盘读数：`at=1793266988 / created=1793266989`）。
 * 改后：`created = trace.at`（与 `adapters/ui-api-wired.ts` 的盘上端口同一写法）——
 *   「时间戳只由 main 给」在落盘面上成立；`deps.now` 这一格因此删掉（清过期的 `now` 由调用方在 `expire(now)` 里给）。
 *
 * ## 〔H39·FE〕`created` 与 `data.at` 是**两个格**（不是同一个时刻的两种写法）
 * 审计 `h39-E.md` ②-3 点的是「`created` 与 `data.at` 同源于注入钟」这件事要怎么交代。本件的口径：
 * - `created`（本条目的字段）＝**条目落盘时刻**，恒取 `trace.at`（信号时刻）；它只服务于「这条记录什么时候落下来的」，
 *   是留痕读数；
 * - `data.at`（各片区负载里的那一格）＝**业务时刻**，由段体按 main 给的 `now` 写进 `data`
 *   （`core/modules/turn-chain.ts` 的 `at: now`）；它参与业务读数，是**判据要读的时间**；
 * - 两个值在固定钟下会相等，在活墙钟下会分叉（`now` 与 `trace.at` 分别来自两次取值）⇒ **不许互相顶替**，
 *   也不许拿 `created` 去补 `data.at`（缺就是缺，见段体的 `missing` 回交）；
 * - 幂等判据**只比 `data` 层**（`app/scripts/fingerprint.mjs` 的 `payload`）；`created` 随钟走，
 *   整份文件哈希在真实运行下**不可复用**。字段语义同文写在 `core/cache/types.ts` 的 `CacheEntry` 注释里
 *   （一处定义、别处只引用）。
 * 本段**只写语义**：写入路径、落盘内容、`created` 的取值一字未动（改的就是「两格别混」这条口径）。
 *
 * ## 〔H39·FB·B7〕读侧按 `trace.seq` 取，不拿「文件末条」
 * 改前：`read` 取 `all[all.length - 1]`——追加序与信号序没有契约，重放／乱序写都会让读数漂移。
 * 改后：取该片区里 `trace.seq` **最大**的那一条（同 seq 取追加序末条＝后写的为准）；
 *   `trace.seq=0` 的片区（无信号期，例：`prompts`）全体同号 ⇒ 末条胜出，与改前逐字相同。
 *
 * ## 「每信号后落盘」怎么保证
 * `write()` 一返回到达时，该片区已经 `.tmp`→`rename` 落盘并回读校验过（A2 `writeJsonAtomic`）——
 * 不存在「攒在内存里等 flush」的中间态；因此 main 写队列一 drain，盘上就是本轮的样子。
 *
 * ## 过期丢弃（〔H39·FD·D-1〕改：**只清已申报的派生态，证据不退**）
 * - 判据只有一条（沿用 `partition.dropExpired`）：`now - created > maxAge`（**严格大于**）；
 * - `maxAge` 缺省＝`CACHE_MAX_AGE_SECONDS`（7 天，来自 P1 简报；单位＝调用方统一的 epoch 秒）；
 * - **作用域**：只有 {@link DERIVED_PARTITIONS} 里**申报过**的片区才按龄清；其余一律 `'evidence'`（按龄不删）。
 *   改前：`expire(now)` 遍历目录下**全部** `*.json` 逐个 `dropExpired` ⇒ `trace-turn` 里每条轮档的真实时刻锚点 7 天后被删
 *   （审计 `h39-D.md` D-1 实跑 T3 `dropped=1`），与判据③「时间锚点只追加、不删除」冲突。
 * - **申报表当前为空**：仓内没有一处能证明「丢了可从别处重算」（审计 `h39-D.md` ③ 连带 A 已写明后果＝
 *   `app/runtime/cache/*` 只增不减）。要清哪个片区，就在 {@link DERIVED_PARTITIONS} 里**申报它是可重建派生态**
 *   并写明重建路径；本件不替任何片区作这个声明，也不发明新的上限。
 * - 只增的代价用**读数**交代而不是新阈值：`CacheSweep.exempt[]` 给每个被豁免片区的 `entries`／`chars`（容量读数）；
 * - `expire(now)` 仍扫**整个缓存目录**（不只本轮写过的片区），一轮一份，读数照样回交。
 * - ⚠️ `expire` 是**本端口**的能力：`core/main.ts` 只在端口实现了它时才用端口的；端口没有（产品入口自带的那个端口
 *   就只有 `read/write`）时由 main **自扫**（本件的 `expire` 被 main 复用为自扫器）。两条路都写进
 *   `PumpReport.sweeps`，谁清的一目了然。
 *
 * ## 并发写
 * `put`／`dropExpired` 的「读整文件 → 改 → 整体重写」都包在 `lock.ts` 的跨进程锁里：
 * 另一活进程持锁 ⇒ `[cache] 并发写被拒：…` 真报错（单进程独占），不静默丢条目。
 *
 * ## 数值纪律
 * 本文件唯一数值是「7 天」（简报所载），写成 `7 * 24 * 60 * 60` 秒；不设重试次数、不设超时、不取 `Date.now()`。
 */

import { NODE_IO, type AtomicIo } from './atomic.js';
import type { CachePartition, DropResult, PartitionNature } from './partition.js';
import { openPartition, partitionFile, readPartition } from './partition.js';
import { cacheFail, entryOf, type CacheEntry, type CacheTrace } from './types.js';
import type { CachePort } from '../main.js';

/** 缓存片区目录（产品路径，工作区根相对）。 */
export const CACHE_ROOT = 'app/runtime/cache';

/** 缓存条目最长存活：**7 天**（批任务 P1 简报「超 7 天清」；单位＝epoch 秒，与 `ClockSource` 同一口径）。 */
export const CACHE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/**
 * 〔H39·FD·D-1〕**申报为「可重建派生态」的片区**（只有这些片区允许按龄清）。
 *
 * 申报条件（两条都满足才可入表，缺一条就留在 `'evidence'` 侧）：
 * 1. 条目是**派生态**：丢了能从盘上别处的既有事实**重算**出来（不是只此一份）；
 * 2. 申报方能在报告里写出**重建路径**（从哪个件、按哪个算式重算）。
 *
 * **当前为空**：仓内没有任何片区满足这两条（`trace-turn`／`diary`／`lifecycle` 等承载真实时刻与台账，是证据；
 * `emotion`／`appraisal` 等段落产物是模型当轮的输出，重算＝重跑模型，不是「可重建派生态」）。
 * 审计 `h39-D.md` ③ 连带 A 已写明这一后果：**`app/runtime/cache/*` 只增不减**，用 `CacheSweep.exempt[]`
 * 的容量读数交代，而不是发明一个新上限。
 */
export const DERIVED_PARTITIONS: readonly string[] = [];

/**
 * 〔R78〕**与片区同目录、但不属片区**的兄弟件（各自带 `version`，不是条目数组）。
 *
 * 为什么必须显式列出来：`expire(now)` 扫**整个缓存目录**的 `*.json` 且一律当片区读
 * （`partition.ts:readPartitionFile` 要求顶层 `schema === 'cache-partition/v1'`）⇒ 兄弟件一存在，
 * 下一次清理就抛 `片区 schema 不符（…/wx-reality.json）：undefined`，**整泵失败**（`/turn`／`/app/open` 500）。
 * 实测：R78 把「抓取」接到 `/turn` 之后，第一轮就撞上（`_tmp/r78/neg.md` 的 ⑤ 之前那段日志）。
 *
 * 在册的两件（写者都在 `adapters/`）：
 * - `wx-reality.json`：`adapters/weather-reality-store.ts`（H74 的现实天气记录，顶层 `wx-reality/1`）；
 * - `wx-inertia.json`：`adapters/weather-inertia.ts`（H75 的惯性状态）。
 *
 * 口径：清理时**跳过**并把文件名进 `CacheSweep.foreign`（**不静默**：读数里点名）。
 * **不改成「读不懂就当不是片区」**——那会把真坏掉的片区也一起放过（判据就失效了）。
 */
export const FOREIGN_CACHE_FILES: readonly string[] = ['wx-reality.json', 'wx-inertia.json'];

/** 一次过期扫描的读数（供报告／日志；不自证「清干净了」，只报数）。 */
export interface CacheSweep {
  /** 扫到的片区名（＝缓存目录下的 `*.json` 文件名去后缀）。 */
  readonly owners: readonly string[];
  /** 被丢掉的条目数（全部片区合计）。 */
  readonly dropped: number;
  /** 实际重写过的片区文件（一条没丢的片区不写盘，故不在此列）。 */
  readonly written: readonly string[];
  /**
   * 〔H39·FD·D-1〕按性质**免于按龄删除**的片区及**容量读数**（不是阈值）：
   * `entries`＝盘上条数、`chars`＝片区文件字符数。缺这条，`dropped=0` 会被读成「清过了、没到期」。
   */
  readonly exempt: readonly { readonly owner: string; readonly entries: number; readonly chars: number }[];
  /**
   * 〔R78〕同目录里**不是片区**的兄弟件文件名（{@link FOREIGN_CACHE_FILES} 在册的那些，清理时跳过）。
   * 报出来是为了「跳过」这件事可核：`owners` 里没有它们，这里要点名，别让读的人以为目录里只有片区。
   */
  readonly foreign: readonly string[];
}

export interface DiskCacheDeps {
  /** 片区目录（缺省 `CACHE_ROOT`）。 */
  readonly root?: string;
  /**
   * 〔H39·FB·B3〕**本件不再需要钟**：条目的 `created` 与 `trace.at` 同源（都用信号那条的时刻），
   * 清过期的 `now` 由调用方在 `expire(now)` 的入参里给。`now` 这一格因此删掉（留着就是第二口钟）。
   */
  /** 过期阈值（缺省 `CACHE_MAX_AGE_SECONDS`；自测可换小值，不在产品路径上）。 */
  readonly maxAge?: number;
  /** fs 口子（A2 的可测缝；缺省真 fs）。 */
  readonly io?: AtomicIo;
}

/** 落盘缓存的端口：形状与 `core/main.ts` 的 `CachePort` 同体（多了查询与清过期的读口）。 */
export interface DiskCachePort extends CachePort {
  /** 片区目录。 */
  readonly root: string;
  /** 过期阈值（epoch 秒）。 */
  readonly maxAge: number;
  /** 某片区文件路径（报告里给绝对/相对路径用）。 */
  readonly fileOf: (owner: string) => string;
  /** 某片区盘上全部条目（追加序；无文件 ⇒ 空数组）。 */
  readonly entries: (owner: string) => readonly CacheEntry[];
  /** 目录下现有片区名（`*.json` 去后缀）。 */
  readonly owners: () => readonly string[];
  /** 扫整个目录按年龄清（`now - created > maxAge`），返回读数。 */
  readonly expire: (now: number) => CacheSweep;
}

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** 〔H39·FB·B7〕读侧挑条：`trace.seq` 最大者；同 seq 取追加序末条（`>=`）。全域同号 ⇒ 与「末条」逐字相同。 */
function latestBySeq(all: readonly CacheEntry[]): CacheEntry {
  let best = all[0] as CacheEntry;
  for (const entry of all) if (entry.trace.seq >= best.trace.seq) best = entry;
  return best;
}

/** 目录里的片区名（目录不存在 ⇒ 空数组＝还没写过任何片区，不是错误）。锁文件（`*.lock.<pid>`）不以 `.json` 结尾，此处自然排除。 */
function listOwners(root: string, io: AtomicIo): readonly string[] {
  if (!io.existsSync(root)) return [];
  const names: string[] = [];
  for (const name of io.readdirSync(root)) {
    if (!name.endsWith('.json')) continue;
    // 〔R78〕兄弟件（`FOREIGN_CACHE_FILES`）不是片区：跳过（否则当片区读 ⇒ schema 不符 ⇒ 整泵失败）
    if (FOREIGN_CACHE_FILES.includes(name)) continue;
    names.push(name.slice(0, -'.json'.length));
  }
  return names.sort();
}

/** 〔R78〕同目录里在册的**兄弟件**（不是片区；清理时跳过，读数里点名）。 */
function listForeign(root: string, io: AtomicIo): readonly string[] {
  if (!io.existsSync(root)) return [];
  const names: string[] = [];
  for (const name of io.readdirSync(root)) {
    if (FOREIGN_CACHE_FILES.includes(name)) names.push(name);
  }
  return names.sort();
}

/**
 * 造**落盘缓存端口**：`write` 立刻原子落盘（A2 `openPartition(root, owner).put`），
 * `read` 取该片区**本信号那条**（`trace.seq` 最大者，见 `latestBySeq`）的 `data`；
 * 无片区／无条目 ⇒ `null`（空片区与没写过不是一回事）。
 */
export function createDiskCachePort(deps: DiskCacheDeps): DiskCachePort {
  const root = deps.root ?? CACHE_ROOT;
  const maxAge = deps.maxAge ?? CACHE_MAX_AGE_SECONDS;
  const io = deps.io ?? NODE_IO;
  if (typeof maxAge !== 'number' || !Number.isFinite(maxAge) || maxAge < 0) {
    cacheFail(`maxAge 须为有限非负数：${JSON.stringify(maxAge)}`);
  }

  const entriesOf = (owner: string): readonly CacheEntry[] => readPartition(root, owner, io);
  /** 〔H39·FD·D-1〕片区性质：**申报过**才是 `'cache'`（可按龄清），否则一律 `'evidence'`（不退）。 */
  const natureOf = (owner: string): PartitionNature => (DERIVED_PARTITIONS.includes(owner) ? 'cache' : 'evidence');
  const partitionOf = (owner: string): CachePartition => openPartition(root, owner, io, natureOf(owner));

  const read = (owner: string): Readonly<Record<string, unknown>> | null => {
    const all = entriesOf(owner);
    if (all.length === 0) return null;
    // 〔H39·FB·B7〕按 `trace.seq` 取（不是「文件末条」）：追加序与信号序无契约，重放会让末条漂移
    const data = latestBySeq(all).data;
    // 片区的 data 恒为对象（main 的 patch.data 已是对象；此处只做读侧守门，不改写别人的值）
    if (!isPlainObject(data)) cacheFail(`片区 ${JSON.stringify(owner)} 的末条 data 不是对象：${JSON.stringify(data)}`);
    return data;
  };

  const write = (owner: string, data: Readonly<Record<string, unknown>>, trace: CacheTrace): void => {
    if (!isPlainObject(data)) cacheFail(`片区 ${JSON.stringify(owner)} 待写 data 不是对象：${JSON.stringify(data)}`);
    // 〔H39·FB·B3〕`created` 与 `trace.at` **同源**：一条记录只有一个时刻（改前是 `deps.now()` 再读一口钟）
    const created = trace.at;
    if (typeof created !== 'number' || !Number.isFinite(created)) cacheFail(`片区 ${JSON.stringify(owner)} 的 trace.at 须为有限数：${JSON.stringify(created)}`);
    const entry = entryOf({ trigger: trace.trigger, at: trace.at, seq: trace.seq, owner, created, data });
    const partition = partitionOf(owner);
    partition.put(entry, io);
    // 顺手清本片区（**只对申报过的派生态**；证据片区按性质不退，见 D-1）
    if (partition.nature === 'cache') partition.dropExpired({ now: created, maxAge, io });
  };

  const expire = (now: number): CacheSweep => {
    const owners = listOwners(root, io);
    const foreign = listForeign(root, io);
    const written: string[] = [];
    const exempt: { readonly owner: string; readonly entries: number; readonly chars: number }[] = [];
    let dropped = 0;
    for (const owner of owners) {
      const partition = partitionOf(owner);
      if (partition.nature === 'evidence') {
        // 〔H39·FD·D-1〕证据／锚点类片区：**不删**，只报容量读数（entries／chars），不发明上限
        const all = partition.entries();
        exempt.push({ owner, entries: all.length, chars: io.readFileSync(partition.file, 'utf8').length });
        continue;
      }
      let result: DropResult;
      try {
        result = partition.dropExpired({ now, maxAge, io });
      } catch (error) {
        throw new Error(`[cache] 过期扫描失败（${partitionFile(root, owner)}）：${error instanceof Error ? error.message : String(error)}`);
      }
      dropped += result.dropped.length;
      if (result.write !== null) written.push(result.write.path);
    }
    return { owners, dropped, written, exempt, foreign };
  };

  return {
    root,
    maxAge,
    read,
    write,
    fileOf: (owner) => partitionFile(root, owner),
    entries: entriesOf,
    owners: () => listOwners(root, io),
    expire,
  };
}
