/**
 * core/cache/partition.ts —— **片区归属与过期丢弃**（A2 新件）
 *
 * ## 出处
 * - 批任务 A2：「**只有 owner 能写自己片区**（越界抛）；按年龄丢弃过期条目」。
 * - `app/reports/d6-init-audit.md` §5 末栏：应进缓存片区的真状态（`character.emotion` 当前值、
 *   `character.affection` 当前值、`at`、`turn`、`memory.json` 条目本体、`world.seed`、`character.archive`）
 *   —— 片区名**由调用方给**（本件不预设片区清单，也不预设片区名，避免把我方推演写成口径）。
 *
 * ## 形状
 * 一个片区＝一个文件 `<root>/<owner>.json`，内容 `{ "schema": "cache-partition/v1", "owner": "<owner>", "entries": [条目…] }`。
 * `owner` 同时是文件名 ⇒ 只许 `[A-Za-z0-9_.-]`（禁路径分隔符、禁 `.`／`..`），越界抛。
 *
 * ## 越界写的判据（**团队构造**）
 * 片区对象由 `openPartition(root, owner)` 绑定**一个** owner；`put(entry)` 要求 `entry.owner === 该 owner`，
 *   否则抛 `CacheOwnerError`（**不静默改写条目 owner**、不落盘）。
 *   读别人的片区不设限（`readPartition`），只有**写**分归属。
 *
 * ## 数值纪律
 * 本件不含任何数值：`now`／`maxAge` 必由调用方给，**本件不给默认值**（不设 TTL 常数）；
 *   过期判据只有一条：`now - created > maxAge`（严格大于），`now`／`created`／`maxAge` 同单位、只做差值；
 *   **且只对 `nature='cache'` 的片区生效**（`'evidence'` 一条不删，见下 D-1）。
 *
 * ## 〔H39·FD·D-1〕**按龄删除只作用于「可重建派生态」，证据／时间锚点不退**
 * 改前：`dropExpired` 一律「`now - created > maxAge` ⇒ 删」——片区里躺着的是什么它不看
 *   （审计 `h39-D.md` D-1：`trace-turn` 每条轮档的 `at` 就是真实时刻锚点，7 天后被删；实跑 T3 负控制 `dropped=1`）。
 *   「按时间删时间证据」与判据③「时间锚点只追加、不覆盖、不删除、不改写」正面冲突。
 * 改后：片区带**性质**（{@link PartitionNature}）：
 * - `'evidence'`（**缺省**）＝时间锚点／证据：`dropExpired` **一条不删**，回 `exempt: true`（不是「恰好都没过期」）；
 * - `'cache'`＝**已申报为可重建的派生态**：才按 `now - created > maxAge` 删。
 * 缺省取保守侧（`'evidence'`）：漏申报的代价是「只增不减」（容量读数看得见），错的代价是「证据被删」（不可逆）。
 * **本件仍不预设片区清单**：哪个片区是派生态，由知道该片区语义的调用方在 `openPartition(…, nature)` 里申报。
 *
 * ## 〔H39·FB·B7〕**同信号重放不追加第二条**
 * 改前：`put` 无条件 `[...read(), entry]`（审计 `h39-B.md` B7，`partition.ts:106`）——
 *   同一 `seq` 失败后重放一次，片区里就留**两条同 seq** 的条目，读侧按「末条」取 ⇒ 读数随追加序漂移。
 * 改后：`trace.seq` 是信号的身份证；同片区里**已有同 `trace.seq`** 的条目 ⇒ **原地替换那一条**（条数不增、位置不动、
 *   更早的历史一字不改），否则追加。**只按 `trace.seq` 判**，不按 `data` 内容猜。
 * `trace.seq === 0` ＝「无信号期」的既有写法（`INITIAL_CURSOR.seq=0` 是起点，不是业务号；
 *   `core/prompt/call.ts` 的记录恒用 `0`）⇒ `0` 不是身份证、认不出重放，按**追加**处理
 *   （否则无信号期的多条记录会被压成一条）。
 *
 * ## 〔H39·FE〕这条 upsert 就是「同轮重算」的落盘侧（审计 `h39-E.md` ②-2）
 * 审计问的是「同一 `seq` 重算即覆盖，还是 append-only」。现状（〔H39·FB·B7〕）＝**按 `trace.seq` 覆盖**：
 * - 同 `seq` ⇒ 原地替换那一条 ⇒ 同一轮重算两遍，片区里**不会留两代记录**，条数／位置／更早历史都不动；
 * - 没有「按 `data` 内容去重」：`data` 变了就是变了，重算的差别照实落盘（判据要能看见差异）；
 * - `trace.seq=0`（无信号期）**认不出重放** ⇒ 追加，这是本件对幂等的**边界**（无号即无身份）。
 * ⚠️ 落盘侧的幂等**不等于**判据通过：判据「同一 (锚点, now) 算两遍，`data` 指纹逐字相同」还要
 *   **隔离副本＋固定钟＋`stepTrace: null`**（同一 main 上旧号会被 `pump` 跳过，见 `core/main.ts` 文件头
 *   「重算口径」）。比较器＝`app/scripts/fingerprint.mjs`（`payload` 层）。
 * 本条只写口径：`put` 的实现是 〔H39·FB·B7〕 落的，本排**未改代码**。
 */

import { CACHE_FILE_SCHEMA, type CachePartitionFile } from './types.js';
import { assertEntry, cacheFail, type CacheEntry } from './types.js';
import { NODE_IO, readJsonFile, writeJsonAtomic, type AtomicIo, type AtomicWrite } from './atomic.js';
import { withFileLock } from './lock.js';

/** 片区名 → 文件名用的合法字符集（禁路径分隔符与 `..`）。 */
const OWNER_PATTERN = /^[A-Za-z0-9_.-]+$/;

/** 缓存层错误基类（消息统一以 `[cache]` 起头）。 */
export class CacheError extends Error {}
/** 越界写：拿到的条目 owner 与片区 owner 不符。 */
export class CacheOwnerError extends CacheError {}

/** 片区文件路径（`<root>/<owner>.json`）；owner 不合法 ⇒ 抛。 */
export function partitionFile(root: string, owner: string): string {
  if (!OWNER_PATTERN.test(owner) || owner === '.' || owner === '..') throw new CacheError(`片区名不合法：${JSON.stringify(owner)}`);
  const base = root.replace(/[\\/]+$/, '');
  return `${base}/${owner}.json`;
}

/**
 * 片区性质（〔H39·FD·D-1〕）：
 * - `'evidence'`＝**时间锚点／证据**（缺省）：条目里的 `at`／`created` 就是真实时刻，只增；**按龄不删**；
 * - `'cache'`＝**已申报为可重建的派生态**：丢了能从别处重算出来，才允许按龄清。
 */
export type PartitionNature = 'cache' | 'evidence';

/** 一次过期丢弃的结果：`kept` 留下、`dropped` 丢弃、`write` 落盘回执（无变更时 `null`＝不写盘）。 */
export interface DropResult {
  readonly kept: readonly CacheEntry[];
  readonly dropped: readonly CacheEntry[];
  readonly write: AtomicWrite | null;
  /**
   * `true`＝该片区按性质**免于按龄删除**（`'evidence'`），一条没删**不是因为都没到龄**。
   * 缺这条读数，报告里「`dropped=0`」会被读成「清过了、没到期」（审计 `h39-D.md` ③「不自证」同口径）。
   */
  readonly exempt: boolean;
}

/** 打开的片区（写者视角）。 */
export interface CachePartition {
  readonly root: string;
  readonly owner: string;
  readonly file: string;
  /** 片区性质（`'evidence'`＝按龄不删；见文件头 D-1）。 */
  readonly nature: PartitionNature;
  /** 盘上条目（按文件顺序＝追加序）；无文件 ⇒ 空数组。 */
  entries: () => readonly CacheEntry[];
  /** 最新一条（追加序末条）；空 ⇒ `null`。 */
  latest: () => CacheEntry | null;
  /**
   * 写一条（**只许自己片区**；越界 ⇒ `CacheOwnerError`）。
   * 〔H39·FB·B7〕同 `trace.seq` 的条目已在 ⇒ **原地替换**（重放不追加）；`trace.seq=0` ⇒ 按追加。
   */
  put: (entry: CacheEntry, io?: AtomicIo) => CacheEntry;
  /**
   * 按年龄丢弃：**只对 `nature='cache'` 生效**（`now - created > maxAge` 的条目删掉并原子写回；一条没丢 ⇒ 不写盘）。
   * `nature='evidence'` ⇒ 一条不删、不写盘、`exempt: true`（D-1）。
   */
  dropExpired: (options: { readonly now: number; readonly maxAge: number; readonly io?: AtomicIo }) => DropResult;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 读片区文件并**逐条校验**（顶层 schema／owner 对不上 ⇒ 抛；坏条目 ⇒ 抛，不静默跳过）。 */
function readPartitionFile(file: string, owner: string, io: AtomicIo): CacheEntry[] {
  const raw = readJsonFile(file, io);
  if (raw === null) return [];
  if (!isRecord(raw)) throw new CacheError(`片区不是 JSON 对象（${file}）`);
  if (raw['schema'] !== CACHE_FILE_SCHEMA) throw new CacheError(`片区 schema 不符（${file}）：${JSON.stringify(raw['schema'])}`);
  if (raw['owner'] !== owner) throw new CacheError(`片区 owner 不符（${file}）：文件 ${JSON.stringify(raw['owner'])} ≠ 请求 ${JSON.stringify(owner)}`);
  const entries = raw['entries'];
  if (!Array.isArray(entries)) throw new CacheError(`片区 entries 不是数组（${file}）`);
  for (const entry of entries) {
    assertEntry(entry);
    if (entry.owner !== owner) throw new CacheError(`片区 ${owner} 里混入他人条目（owner=${JSON.stringify(entry.owner)}）`);
  }
  return entries as CacheEntry[];
}

const fileOfRaw = (owner: string, entries: readonly CacheEntry[]): CachePartitionFile => ({ schema: CACHE_FILE_SCHEMA, owner, entries });

/** 读某片区（**只读**口，供别的模块看别人的片区；无文件 ⇒ 空数组）。 */
export function readPartition(root: string, owner: string, io: AtomicIo = NODE_IO): readonly CacheEntry[] {
  return readPartitionFile(partitionFile(root, owner), owner, io);
}

/**
 * 打开片区（写者视角；不预建目录，首次 `put` 时才建）。
 * `nature` 缺省 `'evidence'`（**按龄不删**）——要按龄清，必须由调用方申报这个片区是**可重建派生态**（D-1）。
 */
export function openPartition(root: string, owner: string, io: AtomicIo = NODE_IO, nature: PartitionNature = 'evidence'): CachePartition {
  if (!(nature === 'cache' || nature === 'evidence')) cacheFail(`片区性质只能是 'cache' 或 'evidence'：${JSON.stringify(nature)}`);
  const file = partitionFile(root, owner);
  const read = (): readonly CacheEntry[] => readPartitionFile(file, owner, io);
  const partition: CachePartition = {
    root,
    owner,
    file,
    nature,
    entries: read,
    latest: () => { const all = read(); return all.length === 0 ? null : all[all.length - 1]; },
    put: (entry, writeIo = io) => {
      assertEntry(entry); // 先判形状（坏形状不落到归属判断）
      if (entry.owner !== owner) throw new CacheOwnerError(`越界写：片区 ${JSON.stringify(owner)} 无权写 owner=${JSON.stringify(entry.owner)} 的条目`);
      // 「读整文件 → 追加 → 整体重写」必须互斥：否则两个进程同写会静默丢条目（见 `lock.ts` 文件头）
      withFileLock(file, () => {
        const all = read();
        // 〔H39·FB·B7〕同 `trace.seq`（同一信号重放）⇒ 原地替换；`seq=0`（无信号期）⇒ 追加（见文件头）
        const hit = entry.trace.seq === 0 ? -1 : all.findIndex((old) => old.trace.seq === entry.trace.seq);
        const next = hit < 0 ? [...all, entry] : all.map((old, index) => (index === hit ? entry : old));
        writeJsonAtomic(file, fileOfRaw(owner, next), writeIo);
      }, writeIo);
      return entry;
    },
    dropExpired: ({ now, maxAge, io: dropIo = io }) => {
      if (typeof now !== 'number' || !Number.isFinite(now)) cacheFail(`dropExpired 需要有限数 now：${JSON.stringify(now)}`);
      if (typeof maxAge !== 'number' || !Number.isFinite(maxAge) || maxAge < 0) cacheFail(`dropExpired 需要有限非负 maxAge：${JSON.stringify(maxAge)}`);
      // 〔H39·FD·D-1〕证据／锚点类片区：**一条不删**（判据③「时间锚点只追加、不删除」）。
      // 连读盘都不必：`exempt=true` 说明「没删是因为不许删」，不给「恰好都没到龄」的读法留口子。
      if (nature === 'evidence') return { kept: [], dropped: [], write: null, exempt: true };
      // 清过期同样是「读 → 筛 → 重写」，与 put 争同一个文件 ⇒ 走同一把锁
      return withFileLock(file, () => {
        const all = read();
        const kept: CacheEntry[] = [];
        const dropped: CacheEntry[] = [];
        for (const entry of all) (now - entry.created > maxAge ? dropped : kept).push(entry);
        if (dropped.length === 0) return { kept: all, dropped, write: null, exempt: false };
        const write = writeJsonAtomic(file, fileOfRaw(owner, kept), dropIo);
        return { kept, dropped, write, exempt: false };
      }, dropIo);
    },
  };
  return partition;
}
