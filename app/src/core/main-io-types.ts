/**
 * core/main-io-types.ts —— main 落盘口的**类型面**（产物落点／实际路径／落盘分类／回执／排队口）。
 */

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔H35·F1〕**落盘收口**：五类持久件由 main 写（原子写 · 单一写队列）
 *
 * ## 为什么收在 main（口径，不是本件自定）
 * 之前「谁写的谁自己找路径」：`core/trace-store.ts` 直接写 `app/runtime/turns/*`、
 * `core/memory/diary-write.ts` 直接写 `app/runtime/diary/*`、`core/modules/due-settlement.ts` 直接写
 * `root/state.json`／`root/steps.jsonl`／`root/diary/*`，`main.ts` 自己 `?? CURSOR_FILE`／`?? CACHE_ROOT`。
 * 于是「一条信号到底落了哪些盘」没有单一收口点，游标前移也证明不了「数据已经在盘上」。
 * 现在：**落点由装配注入 → 写入排进 main 的单队列 → 一条信号的最后一步统一 drain**。
 *
 * ## 队列语义（可判据）
 * - `io.write*(...)` **只入队**（同步返回，不落盘）；`io.drain()` 按入队序执行、逐件原子写、回交 `MainIoReceipt`；
 * - 写失败 ⇒ **原样上抛**（由 `pump` 折成 `stopped='error'`，游标不前移）；已写成的件不回滚、不假装没写；
 * - `steps.jsonl` 是**追加语义**：主会把旧文读完再整份原子重写（单写手 ⇒ 不存在并发追加丢行；见 `appendLineAtomic`）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/**
 * 〔H35·F1〕main 的**产物落点**（`root/state.json`、`root/steps.jsonl`、`root/diary/<day>.json`、
 * `<turnsDir>/<turn>.json`、`<diaryDir>/<day>.md`）。三格都**必注入**（缺 ⇒ 抛并点名）。
 */
export interface MainArtifacts {
  /** 结算账本根：`<root>/state.json`、`<root>/steps.jsonl`、`<root>/diary/<day>.json`。 */
  readonly root: string;
  /** 轮档目录：`<turnsDir>/<turn>.json`（`turn` 由调用方给，本件不发明编号）。 */
  readonly turnsDir: string;
  /** 日记正文目录：`<diaryDir>/<day>.md`。 */
  readonly diaryDir: string;
}

/** 〔H35·F1〕五类落点的**实际路径**（由注入的根拼出；读口给判据核「到底写哪」）。 */
export interface MainIoPaths {
  readonly cursorFile: string;
  readonly cacheRoot: string;
  readonly root: string;
  readonly turnsDir: string;
  readonly diaryDir: string;
}

/**
 * 一次落盘属于哪一类（`cursor` 只有 main 自己写；其余可由装配点经 `main.io` 排进来）。
 *
 * 〔H36·T1〕**新扩三类**（内部落盘分类，**不是**产品写入口——`WRITE_ACTIONS` 仍恰 5 条）：
 * - `'memory'`：潜意识层状态文件 `state.json`（整份原子写；原直写在 `subconscious/state-file.ts`）；
 * - `'wire-log'`：回合末接线审计日志 `wire.log`（一行一笔，追加语义）；
 * - `'shadow-log'`：影子读取日志（一行一轮，追加语义）。
 * 三类都走 `MainIo.writeText`（**同步**：写失败当场抛，调用方这一轮就报错，不拖到 drain）。
 *
 * 〔H39·FC〕**再扩一类**：`'snapshot'`＝断面文件 `app/runtime/snapshot.json`（`/turn` 那一轮的持久层写盘）。
 * 改前它由 `core/snapshot.ts:126-128` 自己 `writeFileSync`／`renameSync`（审计 `h39-C.md:33` 反例①），
 * 现改由**装配点**把这一格接到 `main.io.writeText` ⇒ 断面与其余持久件共用同一个原子写实现（`.tmp`→`rename`→回读校验）。
 * 分类只是**内部落盘读数**，不是产品写入口（`WRITE_ACTIONS` 仍恰 5 条）。
 */
export type MainIoKind = 'cursor' | 'cursor-rollback' | 'state' | 'step' | 'diary' | 'turn' | 'memory' | 'wire-log' | 'shadow-log' | 'snapshot';

/** 一次落盘的读数（`chars`＝落盘字符数；`seq`＝这次写发生在第几条信号上，`null`＝非信号期）。 */
export interface MainIoReceipt {
  readonly kind: MainIoKind;
  readonly path: string;
  readonly chars: number;
  readonly seq: number | null;
}

/**
 * 〔H35·F1〕**main 的落盘口**：只排队、由 main 在一条信号的最后一步统一 `drain()`。
 * - `writeState` → `<root>/state.json`（整份原子写）
 * - `appendStep` → `<root>/steps.jsonl`（追加一行；实际是「读旧文＋追加」后整份原子写）
 * - `writeDiaryLedger` → `<root>/diary/<day>.json`（结算账本，一天一篇）
 * - `writeDiaryText` → `<diaryDir>/<day>.md`（日记正文）
 * - `writeTurn` → `<turnsDir>/<turn>.json`（轮档）
 * - 〔H36·T1〕`writeText(kind, path, text, mode?)` → **同步**原子写（`memory`／`wire-log`／`shadow-log` 三类
 *   由潜意识层的注入写口调用；不排队，写失败当场抛）
 * 每一格都先解析注入根：**缺注入 ⇒ 入队时当场抛并点名**（不拖到 drain、不静默丢）。
 */
export interface MainIo {
  /** 五类落点的实际路径（缺 `artifacts` 注入 ⇒ 抛并点名）。 */
  readonly paths: () => MainIoPaths;
  readonly writeState: (value: unknown) => void;
  readonly appendStep: (row: unknown) => void;
  readonly writeDiaryLedger: (day: string, value: unknown) => void;
  readonly writeDiaryText: (day: string, text: string) => void;
  readonly writeTurn: (turn: number | string, value: unknown) => void;
  /**
   * 〔H36·T1〕**同步原子写**（**不入队**）：给「写失败必须当场让这一轮报错」的写链（潜意识层四件）用。
   * - 与排队口共用同一个原子写实现（`writeTextAtomic`：`.tmp` → `rename` → 回读逐字校验），失败 ⇒ 抛；
   * - `mode='append'`：读旧文＋追加原文后整份原子重写（单写手 ⇒ 不并发追加；调用方给的 `text` 原样追加，不补换行）；
   * - 回执即读数（`kind`／`path`／`chars`／`seq`），并计入 `entries()`（与排队落盘的读数同一本账）。
   * - `path` 由**装配点注入的写链**给定（本件不发明路径）；空串 ⇒ 抛并点名。
   */
  readonly writeText: (kind: MainIoKind, path: string, text: string, mode?: 'overwrite' | 'append') => MainIoReceipt;
  /** 队列里还排着几件没落。 */
  readonly pending: () => number;
  /**
   * 〔H39·FB·B2〕**当前正在处理的信号号**（不在信号期 ⇒ `null`）。
   * 给「要把信号号写进缓存条目 `trace.seq`」的件用（`core/trace-store.ts` 的落盘端口）；
   * `null` 明确表示「此刻不属于任何信号」——调用方不许拿轮号之类顶上去。
   */
  readonly seqOf: () => number | null;
  /** 排空队列（按入队序、逐件原子写）；返回**本次**新落的件（历史全部在 `entries()` 里）。 */
  readonly drain: () => readonly MainIoReceipt[];
  /** 累计落盘清单（只读副本；判据/仪器读这个）。 */
  readonly entries: () => readonly MainIoReceipt[];
}
