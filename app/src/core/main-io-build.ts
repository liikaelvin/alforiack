/**
 * core/main-io-build.ts —— **main 的落盘口**（`MainIo`）的装配：五类持久件的唯一写手。
 * 排队口只入队、由泵的最后一步统一 `drain()` 按入队序原子写；同步口给「写失败必须当场报错」的写链。
 */
import { appendShardedLine, appendShardedText, utcDayKey } from './sharded-log.js';
import type { MainDeps } from './main-deps.js';
import {
  MissingMainInjectionError,
  MISSING_INJECTION_MARK,
  requireInjected,
} from './main-errors.js';
import type { MainArtifacts, MainIo, MainIoKind, MainIoPaths, MainIoReceipt } from './main-io-types.js';
import { appendRawAtomic, writeTextAtomic } from './main-io-atomic.js';

/** 单一落盘队列的运行态（拆件前是 `createMain` 里的 `ioQueue`／`ioEntries`／`ioSeq`／`ioDayKey` 四格）。 */
export interface MainIoState {
  readonly queue: (() => MainIoReceipt)[];
  readonly entries: MainIoReceipt[];
  seq: number | null;
  dayKey: string;
}

/** 造 `MainIo` 要的注入面（落点由装配给；时间只从本轮 `roundAt` 来）。 */
export interface MainIoHost {
  readonly deps: MainDeps;
  readonly cursorFile: string;
  readonly cacheRoot: string;
  /** 取本轮 `roundAt`；不在泵里 ⇒ 抛并点名（`MainIo 分片日键`）。 */
  readonly requireRoundAt: (where: string) => number;
  readonly state: MainIoState;
}

/** 产物落点：**用时就取**，缺一格当场抛并点名（不拖到 drain、不兜底）。 */
function artifactsNow(host: MainIoHost): MainArtifacts {
  return {
    root: requireInjected(host.deps.artifacts?.root, 'MainDeps.artifacts.root'),
    turnsDir: requireInjected(host.deps.artifacts?.turnsDir, 'MainDeps.artifacts.turnsDir'),
    diaryDir: requireInjected(host.deps.artifacts?.diaryDir, 'MainDeps.artifacts.diaryDir'),
  };
}

const jsonText = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

/**
 * 〔R45·G1〕结算账本 `steps.jsonl` 的路径（＝`<artifacts.root>/steps.jsonl`，与 `due-settlement` 的
 * `stepsFile` 同一格）。本层用它判断「这次 append 是不是那条巨型只增日志」——只对它分片。
 */
const settlementStepsPathOf = (host: MainIoHost): string => `${artifactsNow(host).root}/steps.jsonl`;

const slashNorm = (path: string): string => path.split('\\').join('/');

const isSettlementStepsPath = (host: MainIoHost, path: string): boolean =>
  slashNorm(path) === slashNorm(settlementStepsPathOf(host));

/**
 * 分片日期标签：信号期用本轮 `roundAt`；不在信号期 ⇒ 建片这一刻取本轮 `roundAt` 并记住。
 * 〔B-30〕**不读钟**：`roundAt` 不在（`pump` 之外）⇒ 抛并点名（不拿系统日期顶）。
 */
function shardDayOf(host: MainIoHost): string {
  if (host.state.dayKey === '') host.state.dayKey = utcDayKey(host.requireRoundAt('MainIo 分片日键'));
  return host.state.dayKey;
}

/** 入队一件（同步返回）；`job` 在 drain 时按入队序执行。 */
export function enqueueIo(state: MainIoState, job: () => MainIoReceipt): void {
  state.queue.push(job);
}

/** 排空：按入队序逐件原子写，读数列进 `entries`；某件抛 ⇒ 原样上抛（后面的不再写）。 */
export function drainIo(state: MainIoState): readonly MainIoReceipt[] {
  const fresh: MainIoReceipt[] = [];
  while (state.queue.length > 0) {
    const receipt = state.queue.shift()!();
    fresh.push(receipt);
    state.entries.push(receipt);
  }
  return fresh;
}

const ioWrite = (state: MainIoState, kind: MainIoKind, path: string, text: string): MainIoReceipt =>
  ({ kind, path, chars: writeTextAtomic(path, text), seq: state.seq });

/** 五类落点的实际路径（缺 `artifacts` 注入 ⇒ 抛并点名）。 */
function ioPathsOf(host: MainIoHost): MainIoPaths {
  const artifacts = artifactsNow(host);
  return {
    cursorFile: host.cursorFile,
    cacheRoot: host.cacheRoot,
    root: artifacts.root,
    turnsDir: artifacts.turnsDir,
    diaryDir: artifacts.diaryDir,
  };
}

/**
 * 〔H36·T1〕**同步原子写**（**不入队**）：不排队、当场原子写、当场回执（潜意识层四件的唯一落盘口）。
 * 与排队口同一套写实现 ⇒「`.tmp`→`rename`→回读校验」只有一份；失败原样抛（调用方这一轮即报错）。
 */
function writeTextNow(host: MainIoHost, kind: MainIoKind, path: string, text: string, mode?: 'overwrite' | 'append'): MainIoReceipt {
  if (typeof path !== 'string' || path === '') {
    throw new MissingMainInjectionError(
      MISSING_INJECTION_MARK + 'MainIo.writeText.path：写入路径由装配点注入的写链给定（模块不拼路径）⇒ '
        + '空路径不写半步（点名即止）',
      'MainIo.writeText.path',
    );
  }
  // 〔R45·G1〕结算账本的 append 走**分片写口**（同一份原子写实现；`path` 回交的是真正写进去的那个分片）。
  // 其余 append 面（潜意识链日志／`time-trace.jsonl`／倒流证据）仍是单文件 `appendRawAtomic`，一字不动。
  if (mode === 'append' && isSettlementStepsPath(host, path)) {
    const written = appendShardedText(path, text, { day: shardDayOf(host) });
    const sharded: MainIoReceipt = { kind, path: written.path === '' ? path : written.path, chars: written.chars, seq: host.state.seq };
    host.state.entries.push(sharded);
    return sharded;
  }
  const chars = mode === 'append' ? appendRawAtomic(path, text) : writeTextAtomic(path, text);
  const receipt: MainIoReceipt = { kind, path, chars, seq: host.state.seq };
  host.state.entries.push(receipt);
  return receipt;
}

/**
 * 造落盘口：只排队、由 main 在一条信号的最后一步统一 `drain()`。
 * 每一格都先解析注入根：**缺注入 ⇒ 入队时当场抛并点名**（不拖到 drain、不静默丢）。
 */
export function createMainIo(host: MainIoHost): MainIo {
  const state = host.state;
  return {
    paths: () => ioPathsOf(host),
    writeState: (value) => {
      const root = artifactsNow(host).root;
      enqueueIo(state, () => ioWrite(state, 'state', `${root}/state.json`, jsonText(value)));
    },
    appendStep: (row) => {
      const file = settlementStepsPathOf(host);
      // 〔R45·G1〕结算步只增日志：**按大小分片**（8 MiB/片），写口仍是「读当前分片＋整份原子重写＋回读校验」。
      enqueueIo(state, () => {
        const written = appendShardedLine(file, JSON.stringify(row), { day: shardDayOf(host) });
        return { kind: 'step', path: written.path, chars: written.chars, seq: state.seq };
      });
    },
    writeDiaryLedger: (day, value) => {
      const dir = `${artifactsNow(host).root}/diary`;
      enqueueIo(state, () => ioWrite(state, 'diary', `${dir}/${day}.json`, jsonText(value)));
    },
    writeDiaryText: (day, text) => {
      const dir = artifactsNow(host).diaryDir;
      enqueueIo(state, () => ioWrite(state, 'diary', `${dir}/${day}.md`, text.endsWith('\n') ? text : `${text}\n`));
    },
    writeTurn: (turn, value) => {
      const dir = artifactsNow(host).turnsDir;
      enqueueIo(state, () => ioWrite(state, 'turn', `${dir}/${String(turn)}.json`, jsonText(value)));
    },
    writeText: (kind, path, text, mode) => writeTextNow(host, kind, path, text, mode),
    pending: () => state.queue.length,
    drain: () => drainIo(state),
    entries: () => [...state.entries],
    // 〔H39·FB·B2〕当前信号号（不在信号期 ⇒ null）：轮档片区条目据此填 `trace.seq`，不许拿轮号顶
    seqOf: () => state.seq,
  };
}
