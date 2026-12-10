/**
 * core/trace/step-trace.ts —— **逐步 trace**（`h27` S3）：一条信号上**每一段**都在盘上留一行
 *
 * ## 这一层做什么
 * 把「谁跑了、跑了多久、写了几个片区、有没有抛」变成**可读的行**，落在
 * `app/runtime/trace/steps.jsonl`（追加，一行一步）。行形状（口径见本单判据，不多不少**八个**键；
 * `at` 是〔H39·FD〕按审计 `h39-D.md` ②-6「留痕补口」补的，改前七个键）：
 *
 * ```
 * { "seq": 39, "signal": "turn.open", "at": 1793274269, "module": "appraisal", "step": "handle", "ms": 0.83, "wrote": 0, "error": null }
 * ```
 *
 * | 键 | 读法 |
 * |---|---|
 * | `seq` | 信号序号（与 `PumpReport.processed[].seq`、游标同一套号） |
 * | `signal` | 信号 id（`turn.open` 等）；**外部事件原名**（`user.said`）在 `payload.event`／`trace.trigger` 上，本条不改口径 |
 * | `at` | 〔H39·FD·D-4/留痕补口〕本步所属信号的**真实时刻**（epoch 秒，＝`signal.trace.at`）。`null`＝这一行没有时间戳（**改前的旧行**：本键是后加的，读侧兼容老行、不判红，但也不假装它有时间） |
 * | `module` | 模块 id（就是它的片区名）；结算步＝runner id（`diary-write` …）；结算整体步＝`due-settlement` |
 * | `step` | `handle`＝模块的一次 handle；`settle`＝本条信号**派发之前**的到期结算（`h27` S2 的挂载点） |
 * | `ms` | 本步墙钟耗时（毫秒，`Date.now()` 差值；整数，短步可能是 `0` —— 这是**读数**，不是阈值） |
 * | `wrote` | 本步写出的缓存片数；`null`＝这一步不写片区（结算步） |
 * | `error` | 抛错原话（原样，不改写）；`null`＝没抛 |
 *
 * ## 写入纪律
 * - **追加**：一行一次 `appendFileSync`（`O_APPEND`，整行一次 write 调用），**不重写整文件**、不并发拼行；
 * - **原子**：单次 write 落整行；盘上出现半行 ⇒ 本件读侧（`readStepTrace`）识别为坏行并计数，
 *   **不静默丢**（`badLines`）；
 * - **永不打断泵**：`record()` 自己吞 I/O 错误并计数（`failures()`）——trace 是观测，不是业务；
 * - 目录在第一次写时按需建（`mkdir -p`），不预建空目录。
 *
 * ## 本层不做什么
 * - 不判任何业务、不设保留天数／轮转（保留期无登记依据 ⇒ 如实登记为未决，见 `app/reports/h27-trace.md`）；
 * - 不替模块计时内部子步：一行＝一次 handle（或一次结算）。
 *
 * ## 〔H39·FE〕**重算时落点**：`steps.jsonl` 是只追加的日志面，重算不许落在产品这份上
 * 审计 `h39-E.md` ②-4 点的就是这一格：判据「同一 (锚点, now) 算两遍」若两遍都走缺省 recorder，
 * 第二遍**无论如何多一行**（本件没有「按 seq 覆盖／删行」的口，也不该有——删行＝改历史）。
 * 所以重算的落点只有两条，二者必居其一（装配方的责任，见 `core/main.ts` 文件头「重算口径」）：
 * 1. `stepTrace: null`（**不记**）——幂等核对只看缓存片区时的缺省选择；
 * 2. 传自己的 recorder（`createStepTrace({ file })`）落到**副本目录**——要留痕时必须与缓存副本同根。
 * ⚠️ 只 `chdir` 到副本根**不够**：{@link STEP_TRACE_FILE} 是工作区根相对路径不假，但装配点若把
 * `deps.stepTrace` 留空，`createMain` 用的就是这条产品相对路径；副本跑法必须显式给 `null` 或自己的 `file`。
 * 本件**不加**「按 seq 去重」的写入口（那会把「第二遍被跳过」伪装成「第二遍没跑」）。
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';

/** 原子写要用的 `appendFileSync`：`adapters/node-builtins.d.ts` 未声明（同 `core/main.ts` 对 `renameSync` 的补声明）。 */
declare module 'node:fs' {
  export function appendFileSync(path: string, data: string, encoding: 'utf8'): void;
}

/** trace 的落盘路径（**工作区根相对**，与 `app/runtime/cache`／`app/runtime/signals` 同一套相对口径）。
 *  门禁／自跑脚本都会 `chdir` 到副本根 ⇒ 同一串相对路径落在副本里，不写真实运行态。 */
export const STEP_TRACE_FILE = 'app/runtime/trace/steps.jsonl';

/** 一步的 `step` 取值（只有这两种；新增子步要在这里登记，别在调用点写裸串）。 */
export const STEP_KINDS = ['handle', 'settle'] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** 一行 trace（**八个键**，顺序即落盘顺序）。 */
export interface StepRow {
  readonly seq: number;
  readonly signal: string;
  /**
   * 〔H39·FD〕本步所属信号的**真实时刻**（epoch 秒，＝`signal.trace.at`）。
   * `null`＝**这一行没有时间戳**：本键是后加的，改前落在盘上的旧行没有它；读侧照样收下（不判红），
   * 但也不拿 `seq`／`ms` 之类去冒充时刻（「没有时刻的变化不存在」的反面就是「不许编一个时刻」）。
   */
  readonly at: number | null;
  readonly module: string;
  readonly step: StepKind;
  readonly ms: number;
  /** 本步写出的缓存片数；`null`＝这步不写片区（结算步）。 */
  readonly wrote: number | null;
  readonly error: string | null;
}

/** recorder：`record` 从不抛（I/O 失败记进 `failures`），`rows`＝本进程写成功的行数。 */
export interface StepTrace {
  readonly file: string;
  readonly record: (row: StepRow) => void;
  readonly rows: () => number;
  readonly failures: () => readonly string[];
}

const dirOf = (file: string): string => {
  const cut = Math.max(file.lastIndexOf('/'), file.lastIndexOf('\\'));
  return cut <= 0 ? '.' : file.slice(0, cut);
};

/**
 * 造一个 recorder。`file` 缺省＝{@link STEP_TRACE_FILE}（产品口径）。
 * 一条 trace 一行：`JSON.stringify(row)` ＋ `\n`，单次 `appendFileSync`（O_APPEND）落地。
 */
export function createStepTrace(options: { readonly file?: string } = {}): StepTrace {
  const file = options.file ?? STEP_TRACE_FILE;
  let rows = 0;
  const failures: string[] = [];
  let dirReady = false;
  const record = (row: StepRow): void => {
    try {
      if (!dirReady) {
        const dir = dirOf(file);
        if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
        dirReady = true;
      }
      // 逐键重建一次（顺序固定、不多带字段）；值原样，不做四舍五入等「口径动作」。
      const line = JSON.stringify({
        seq: row.seq,
        signal: row.signal,
        at: row.at,
        module: row.module,
        step: row.step,
        ms: row.ms,
        wrote: row.wrote,
        error: row.error,
      });
      appendFileSync(file, `${line}\n`, 'utf8');
      rows += 1;
    } catch (error) {
      failures.push(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  return { file, record, rows: () => rows, failures: () => [...failures] };
}

/** 读侧的一行坏账：第几行（1 起）、原文、问题。 */
export interface BadTraceLine {
  readonly line: number;
  readonly text: string;
  readonly problem: string;
}

export interface StepTraceRead {
  readonly file: string;
  readonly exists: boolean;
  readonly bytes: number;
  readonly rows: readonly StepRow[];
  /** 坏行（半行／非 JSON／缺键／类型不对）；空＝整份可解析。 */
  readonly badLines: readonly BadTraceLine[];
}

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 一行的形状问题清单（空＝合口径）。**八键必须齐、类型必须对**；多带的键不判红（只读本单这八个）。 */
export function stepRowProblems(row: unknown): readonly string[] {
  if (!isObj(row)) return ['不是对象'];
  const problems: string[] = [];
  if (typeof row['seq'] !== 'number' || !Number.isFinite(row['seq'])) problems.push('seq 不是有限数');
  if (typeof row['signal'] !== 'string' || row['signal'] === '') problems.push('signal 不是非空串');
  // 〔H39·FD〕`at`：实数或 null（null＝改前的旧行没有这一格）；`undefined`（键整个缺）也按 null 读，不算坏行
  const at = row['at'] === undefined ? null : row['at'];
  if (!(at === null || (typeof at === 'number' && Number.isFinite(at)))) problems.push('at 不是有限数或 null');
  if (typeof row['module'] !== 'string' || row['module'] === '') problems.push('module 不是非空串');
  if (typeof row['step'] !== 'string' || !(STEP_KINDS as readonly string[]).includes(row['step'])) problems.push(`step 不在 ${STEP_KINDS.join('／')}`);
  if (typeof row['ms'] !== 'number' || !Number.isFinite(row['ms']) || row['ms'] < 0) problems.push('ms 不是非负有限数');
  const wrote = row['wrote'];
  if (!(wrote === null || (typeof wrote === 'number' && Number.isInteger(wrote) && wrote >= 0))) problems.push('wrote 不是非负整数或 null');
  const error = row['error'];
  if (!(error === null || typeof error === 'string')) problems.push('error 不是字符串或 null');
  return problems;
}

/** 读一整份 trace：逐行解析，坏行不猜、不丢（进 `badLines`）。文件不在 ⇒ `exists:false`、空行集。 */
export function readStepTrace(file: string = STEP_TRACE_FILE): StepTraceRead {
  if (!existsSync(file)) return { file, exists: false, bytes: 0, rows: [], badLines: [] };
  const text = readFileSync(file, 'utf8');
  const rows: StepRow[] = [];
  const badLines: BadTraceLine[] = [];
  const lines = text.split('\n');
  // 尾行是空串＝上一行以 \n 收尾（正常），不算坏行；其余空行算坏行（不该出现）。
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]!;
    if (raw === '') {
      if (i === lines.length - 1) break;
      badLines.push({ line: i + 1, text: '', problem: '空行（中间不该出现空行）' });
      continue;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      badLines.push({ line: i + 1, text: raw, problem: '不是合法 JSON（半行＝写入被打断）' });
      continue;
    }
    const problems = stepRowProblems(parsed);
    if (problems.length > 0) {
      badLines.push({ line: i + 1, text: raw, problem: problems.join('；') });
      continue;
    }
    const row = parsed as StepRow;
    rows.push({ ...row, at: row.at === undefined ? null : row.at });
  }
  return { file, exists: true, bytes: text.length, rows, badLines };
}

/** 一次调用（同一 `seq`）的行走廊：按落盘序原样给出（不排序、不去重）。 */
export function rowsOfSeq(read: StepTraceRead, seq: number): readonly StepRow[] {
  return read.rows.filter((row) => row.seq === seq);
}

/** 一条信号上的**模块执行序**（只取 `step='handle'`，按落盘序＝真实执行序）。 */
export function modulesOfSeq(read: StepTraceRead, seq: number): readonly string[] {
  return rowsOfSeq(read, seq).filter((row) => row.step === 'handle').map((row) => row.module);
}

/**
 * **结算步 → trace 行**：把到期结算回交的 report 按 `steps[]`／`drivers[]` 拆成行。
 * - 五个 runner（`diary-write`／`consolidate`／`merge`／`erosion`／`hibernate`）各一行：`step='settle'`、
 *   `wrote=null`（runner 不写缓存片区）；
 * - 两个驱动步（`jobs.timer`＝日历档／`jobs.beat`＝心跳档）各一行：`module='jobs.timer'`／`'jobs.beat'`。
 *   〔H39·FA〕kind 名由 `'tick'` 改 `'beat'`（`tick` 不再当时间用）；`'timer'` 保留（日历定时）。
 *
 * `error` 的口径（**定义写在这里，别处不另定**）：`null`＝这步做成了或按口径没到点（`produced`／`skipped`／`run`）；
 * 非 `null`＝这步**没跑成**（缺入参 `missing`），内容是它自己回交的 `reason` 原话。
 * ⚠️ runner **真抛错的**那条被 S2 折成 `status='skipped'`＋`reason`（「runner「…」失败」）——本层**不靠
 * 匹配话术**去还原它，故这类失败在本 trace 里表现为 `error:null`；它的原话留在结算自己的
 * `steps.jsonl`（`app/reports/h27-runners.md` §4 的读数来源）。这是**已知边界**，不假装能区分。
 *
 * 入参是**未知形状**（`unknown`）：只按字段名与类型取，形状不对 ⇒ 一行不产（不猜、不拿 `0` 顶）。
 */
export function settlementStepRows(input: {
  readonly seq: number;
  readonly signal: string;
  /** 〔H39·FD〕本步所属信号的**真实时刻**（`signal.trace.at`）；结算步与派发用的是同一条信号 ⇒ 同一格。 */
  readonly at: number | null;
  readonly report: unknown;
}): readonly StepRow[] {
  const { seq, signal, at, report } = input;
  if (!isObj(report)) return [];
  const rows: StepRow[] = [];
  const reasonWhenMissing = (status: unknown, reason: unknown): string | null =>
    (status === 'missing' && typeof reason === 'string' && reason !== '' ? reason : null);
  const steps = report['steps'];
  if (Array.isArray(steps)) {
    for (const step of steps) {
      if (!isObj(step)) continue;
      const runner = step['runner'];
      const ms = step['ms'];
      if (typeof runner !== 'string' || runner === '') continue;
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) continue;
      rows.push({ seq, signal, at, module: runner, step: 'settle', ms, wrote: null, error: reasonWhenMissing(step['status'], step['reason']) });
    }
  }
  const drivers = report['drivers'];
  if (Array.isArray(drivers)) {
    for (const driver of drivers) {
      if (!isObj(driver)) continue;
      const kind = driver['driver'];
      const ms = driver['ms'];
      if (kind !== 'timer' && kind !== 'beat') continue;
      if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) continue;
      rows.push({
        seq,
        signal,
        at,
        module: `jobs.${kind}`,
        step: 'settle',
        ms,
        wrote: null,
        error: reasonWhenMissing(driver['status'], driver['reason']),
      });
    }
  }
  return rows;
}
